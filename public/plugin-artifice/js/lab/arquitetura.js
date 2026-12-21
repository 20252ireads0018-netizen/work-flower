/*
 * Laboratório de Arquitetura: planta baixa 2D (paredes, portas, janelas, móveis, cômodos com área)
 * e maquete 3D gerada da planta. Unidades em centímetros; y da planta vira z no 3D.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { iniciarLab, aviso, baixar, marcarAlterado, nomeProjeto, somenteLeitura, pedirTexto } from 'lab-comum';

const el = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const MOVEIS = {
    cama: { nome: 'Cama casal', w: 140, d: 190, h: 50, cor: '#8fb3ff' },
    sofa: { nome: 'Sofá', w: 200, d: 85, h: 80, cor: '#a78bfa' },
    mesa: { nome: 'Mesa', w: 120, d: 80, h: 75, cor: '#c08a5b' },
    pia: { nome: 'Pia', w: 150, d: 60, h: 90, cor: '#cbd5e1' },
    fogao: { nome: 'Fogão', w: 60, d: 60, h: 90, cor: '#94a3b8' },
    geladeira: { nome: 'Geladeira', w: 70, d: 70, h: 180, cor: '#e6e7eb' },
    vaso: { nome: 'Vaso', w: 40, d: 65, h: 40, cor: '#f8fafc' },
    chuveiro: { nome: 'Box', w: 90, d: 90, h: 200, cor: '#4de2c5' },
    armario: { nome: 'Armário', w: 160, d: 60, h: 220, cor: '#b07a4f' },
    tv: { nome: 'Rack e TV', w: 180, d: 45, h: 60, cor: '#3b3f4c' },
    escrivaninha: { nome: 'Escrivaninha', w: 120, d: 60, h: 75, cor: '#c08a5b' },
    coluna: { nome: 'Coluna', w: 30, d: 30, h: 0, cor: '#cbd5e1' },
    escada: { nome: 'Escada', w: 90, d: 300, h: 280, cor: '#b07a4f' },
    planta: { nome: 'Vaso de planta', w: 45, d: 45, h: 120, cor: '#7bd88f' },
    livre: { nome: 'Elemento livre', w: 100, d: 100, h: 100, cor: '#f59e0b' },
};
/** medidas do item: o que foi editado nele, senão o padrão do tipo (coluna vai até o teto) */
export function dims(m) {
    const M = MOVEIS[m.tipo] || MOVEIS.livre;
    return { w: m.w ?? M.w, d: m.d ?? M.d, h: m.h ?? (M.h || est.alt), cor: m.cor ?? M.cor, nome: m.nome ?? M.nome };
}
const ABERT = { porta: { larg: 80, base: 0, topo: 210 }, janela: { larg: 120, base: 100, topo: 210 } };

let est = novo();
function novo() { return { grade: 50, esp: 15, alt: 280, paredes: [], aberturas: [], moveis: [], comodos: [] }; }
const historico = [];
function guardar() { historico.push(JSON.stringify(est)); if (historico.length > 80) historico.shift(); }
function mudou() { marcarAlterado(); atualizarComodos(); desenhar(); if (vista === '3d') montar3D(); }

/* ---------------- planta 2D ---------------- */
const tela = el('arq-planta');
const cx = tela.getContext('2d');
let vis = { x: -100, y: -100, z: 0.5 }; // z = px por cm
let ferr = 'parede', inicio = null, mouse = null, arrasto = null, vista = 'planta', sel = null, puxar = null;

const paraTela = (x, y) => [(x - vis.x) * vis.z, (y - vis.y) * vis.z];
const paraMundo = (px, py) => [px / vis.z + vis.x, py / vis.z + vis.y];
const ajustar = (v) => Math.round(v / est.grade) * est.grade;

function tamanho() {
    const r = tela.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    tela.width = Math.max(1, r.width * d); tela.height = Math.max(1, r.height * d);
    cx.setTransform(d, 0, 0, d, 0, 0);
    desenhar();
}
new ResizeObserver(tamanho).observe(tela);

function distSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
    return { d: Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy), t };
}
function paredeProxima(p, lim = 30 / vis.z) {
    let m = null;
    est.paredes.forEach((w, i) => { const r = distSeg(p, w.a, w.b); if (r.d < lim && (!m || r.d < m.d)) m = { i, ...r }; });
    return m;
}
function pontoAbertura(o) { const w = est.paredes[o.p]; return [w.a[0] + (w.b[0] - w.a[0]) * o.t, w.a[1] + (w.b[1] - w.a[1]) * o.t]; }

function desenhar() {
    const W = tela.clientWidth, H = tela.clientHeight;
    cx.clearRect(0, 0, W, H);
    // grade
    const g = est.grade * vis.z;
    if (g > 6) {
        cx.strokeStyle = '#1a2030'; cx.lineWidth = 1; cx.beginPath();
        const [x0, y0] = paraTela(Math.floor(vis.x / est.grade) * est.grade, Math.floor(vis.y / est.grade) * est.grade);
        for (let x = x0; x < W; x += g) { cx.moveTo(x, 0); cx.lineTo(x, H); }
        for (let y = y0; y < H; y += g) { cx.moveTo(0, y); cx.lineTo(W, y); }
        cx.stroke();
    }
    // áreas dos cômodos
    for (const c of est.comodos) {
        if (!c._celulas) continue;
        cx.fillStyle = 'rgba(245,158,11,.08)';
        for (const [x, y] of c._celulas) { const [px, py] = paraTela(x, y); cx.fillRect(px, py, RES * vis.z + .5, RES * vis.z + .5); }
    }
    // móveis
    for (const m of est.moveis) {
        const M = dims(m);
        cx.save(); const [px, py] = paraTela(m.x, m.y); cx.translate(px, py); cx.rotate(m.rot * Math.PI / 180);
        cx.fillStyle = M.cor + '55'; cx.strokeStyle = M.cor; cx.lineWidth = 1.5;
        cx.fillRect(-M.w / 2 * vis.z, -M.d / 2 * vis.z, M.w * vis.z, M.d * vis.z); cx.strokeRect(-M.w / 2 * vis.z, -M.d / 2 * vis.z, M.w * vis.z, M.d * vis.z);
        cx.fillStyle = '#e6e7eb'; cx.font = `${Math.max(9, 11 * Math.min(1.5, vis.z * 2))}px sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.fillText(M.nome, 0, 0); cx.restore();
    }
    // paredes
    cx.lineCap = 'square';
    for (const w of est.paredes) {
        const [ax, ay] = paraTela(...w.a), [bx, by] = paraTela(...w.b);
        cx.strokeStyle = '#e6e7eb'; cx.lineWidth = Math.max(2, (w.esp || est.esp) * vis.z);
        cx.beginPath(); cx.moveTo(ax, ay); cx.lineTo(bx, by); cx.stroke();
    }
    // aberturas
    for (const o of est.aberturas) {
        const w = est.paredes[o.p]; if (!w) continue;
        const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, ux = (w.b[0] - w.a[0]) / L, uy = (w.b[1] - w.a[1]) / L;
        const c = pontoAbertura(o), h = o.larg / 2;
        const [ax, ay] = paraTela(c[0] - ux * h, c[1] - uy * h), [bx, by] = paraTela(c[0] + ux * h, c[1] + uy * h);
        cx.strokeStyle = '#0d1018'; cx.lineWidth = Math.max(3, (w.esp || est.esp) * vis.z + 2); cx.lineCap = 'butt';
        cx.beginPath(); cx.moveTo(ax, ay); cx.lineTo(bx, by); cx.stroke();
        if (o.tipo === 'janela') {
            cx.strokeStyle = '#4de2c5'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(ax, ay); cx.lineTo(bx, by); cx.stroke();
        } else {
            // folha da porta e arco de abertura
            const r = o.larg * vis.z, ang = Math.atan2(uy, ux);
            cx.strokeStyle = '#ffb547'; cx.lineWidth = 1.5;
            cx.beginPath(); cx.moveTo(ax, ay); cx.lineTo(ax + Math.cos(ang - Math.PI / 2) * r, ay + Math.sin(ang - Math.PI / 2) * r); cx.stroke();
            cx.setLineDash([4, 3]); cx.beginPath(); cx.arc(ax, ay, r, ang - Math.PI / 2, ang); cx.stroke(); cx.setLineDash([]);
        }
    }
    // cotas
    if (el('arq-cotas')?.checked) {
        cx.fillStyle = '#8fb3ff'; cx.font = '11px ui-monospace, monospace'; cx.textAlign = 'center'; cx.textBaseline = 'bottom';
        for (const w of est.paredes) {
            const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L * vis.z < 40) continue;
            const [mx, my] = paraTela((w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2);
            const ang = Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]);
            cx.save(); cx.translate(mx, my); let a = ang; if (a > Math.PI / 2 || a < -Math.PI / 2) a += Math.PI; cx.rotate(a);
            cx.fillText((L / 100).toFixed(2).replace('.', ',') + ' m', 0, -((w.esp || est.esp) * vis.z) / 2 - 3); cx.restore();
        }
    }
    // nomes dos cômodos
    for (const c of est.comodos) {
        const [px, py] = paraTela(c.x, c.y);
        cx.fillStyle = '#ffd166'; cx.font = 'bold 13px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.fillText(c.nome, px, py - 8);
        cx.font = '11px ui-monospace, monospace'; cx.fillText(c.area ? c.area.toFixed(2).replace('.', ',') + ' m²' : 'aberto', px, py + 8);
    }
    // seleção
    if (sel) {
        cx.strokeStyle = '#f59e0b'; cx.lineWidth = 2; cx.setLineDash([5, 4]);
        if (sel.t === 'parede' && est.paredes[sel.i]) {
            const w = est.paredes[sel.i], [ax, ay] = paraTela(...w.a), [bx, by] = paraTela(...w.b);
            cx.beginPath(); cx.moveTo(ax, ay); cx.lineTo(bx, by); cx.stroke(); cx.setLineDash([]);
            cx.fillStyle = '#f59e0b'; for (const [x, y] of [[ax, ay], [bx, by]]) { cx.beginPath(); cx.arc(x, y, 6, 0, 7); cx.fill(); }
        } else if (sel.t === 'movel' && est.moveis[sel.i]) {
            const m = est.moveis[sel.i], M = dims(m); cx.save(); const [px, py] = paraTela(m.x, m.y); cx.translate(px, py); cx.rotate(m.rot * Math.PI / 180);
            cx.strokeRect(-M.w / 2 * vis.z - 4, -M.d / 2 * vis.z - 4, M.w * vis.z + 8, M.d * vis.z + 8); cx.restore();
        } else if (sel.t === 'abertura' && est.aberturas[sel.i]) {
            const [px, py] = paraTela(...pontoAbertura(est.aberturas[sel.i])); cx.beginPath(); cx.arc(px, py, est.aberturas[sel.i].larg / 2 * vis.z + 6, 0, 7); cx.stroke();
        } else if (sel.t === 'comodo' && est.comodos[sel.i]) {
            const [px, py] = paraTela(est.comodos[sel.i].x, est.comodos[sel.i].y); cx.strokeRect(px - 50, py - 22, 100, 44);
        }
        cx.setLineDash([]);
    }
    // parede sendo desenhada
    if (ferr === 'espaco' && inicio && mouse) {
        const [ax, ay] = paraTela(...inicio), [bx, by] = paraTela(...mouse); cx.strokeStyle = '#f59e0b'; cx.setLineDash([6, 4]); cx.lineWidth = 2;
        cx.strokeRect(ax, ay, bx - ax, by - ay); cx.setLineDash([]); cx.fillStyle = '#f59e0b'; cx.font = '12px ui-monospace, monospace';
        cx.fillText(`${(Math.abs(mouse[0] - inicio[0]) / 100).toFixed(2)} × ${(Math.abs(mouse[1] - inicio[1]) / 100).toFixed(2)} m`, bx + 10, by - 10);
    }
    if (ferr === 'parede' && inicio && mouse) {
        const [ax, ay] = paraTela(...inicio), [bx, by] = paraTela(...mouse);
        cx.strokeStyle = '#f59e0b'; cx.lineWidth = Math.max(2, est.esp * vis.z); cx.globalAlpha = .7;
        cx.beginPath(); cx.moveTo(ax, ay); cx.lineTo(bx, by); cx.stroke(); cx.globalAlpha = 1;
        cx.fillStyle = '#f59e0b'; cx.font = '12px ui-monospace, monospace';
        cx.fillText((Math.hypot(mouse[0] - inicio[0], mouse[1] - inicio[1]) / 100).toFixed(2).replace('.', ',') + ' m', bx + 10, by - 10);
    }
    if (mouse && (ferr === 'parede')) { const [px, py] = paraTela(...mouse); cx.fillStyle = '#f59e0b'; cx.beginPath(); cx.arc(px, py, 4, 0, 7); cx.fill(); }
}

/* ---------------- cômodos: área por preenchimento numa malha de 5 cm ---------------- */
const RES = 5;
function areaDe(px, py) {
    if (!est.paredes.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const w of est.paredes) for (const p of [w.a, w.b]) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    x0 -= 20; y0 -= 20; x1 += 20; y1 += 20;
    if (px <= x0 || px >= x1 || py <= y0 || py >= y1) return null;
    const nx = Math.ceil((x1 - x0) / RES), ny = Math.ceil((y1 - y0) / RES);
    if (nx * ny > 4e6) return null;
    const bloq = new Uint8Array(nx * ny);
    for (const w of est.paredes) {
        const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), passos = Math.ceil(L / (RES / 2)) + 1, r = Math.max(RES, (w.esp || est.esp) / 2);
        for (let k = 0; k <= passos; k++) {
            const x = w.a[0] + (w.b[0] - w.a[0]) * k / passos, y = w.a[1] + (w.b[1] - w.a[1]) * k / passos;
            for (let dx = -r; dx <= r; dx += RES) for (let dy = -r; dy <= r; dy += RES) {
                const i = Math.floor((x + dx - x0) / RES), j = Math.floor((y + dy - y0) / RES);
                if (i >= 0 && j >= 0 && i < nx && j < ny) bloq[j * nx + i] = 1;
            }
        }
    }
    const si = Math.floor((px - x0) / RES), sj = Math.floor((py - y0) / RES);
    if (bloq[sj * nx + si]) return null;
    const visto = new Uint8Array(nx * ny), fila = [sj * nx + si], cel = []; visto[fila[0]] = 1;
    while (fila.length) {
        const k = fila.pop(), i = k % nx, j = (k / nx) | 0;
        if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) return { aberto: true };
        cel.push(k);
        for (const v of [k - 1, k + 1, k - nx, k + nx]) if (!visto[v] && !bloq[v]) { visto[v] = 1; fila.push(v); }
    }
    // as paredes ocupam metade da espessura de cada lado: a área útil é o que sobrou
    return { area: cel.length * RES * RES / 1e4, celulas: cel.map((k) => [x0 + (k % nx) * RES, y0 + ((k / nx) | 0) * RES]) };
}
function atualizarComodos() {
    let total = 0;
    for (const c of est.comodos) { const r = areaDe(c.x, c.y); c.area = r?.area || 0; Object.defineProperty(c, '_celulas', { value: r?.celulas || null, enumerable: false, configurable: true, writable: true }); total += c.area; }
    const ul = el('arq-comodos');
    ul.innerHTML = est.comodos.length ? est.comodos.map((c) => `<li><b>${esc(c.nome)}</b>: ${c.area ? c.area.toFixed(2).replace('.', ',') + ' m²' : 'ambiente não fechado'}</li>`).join('') : '<li class="nota">Feche um ambiente com paredes e use 🏷 Cômodo dentro dele.</li>';
    el('arq-total').textContent = est.comodos.length ? `Área útil total: ${total.toFixed(2).replace('.', ',')} m² · ${est.paredes.length} paredes` : '';
}

/* ---------------- interação ---------------- */
function posEvento(e) { const r = tela.getBoundingClientRect(); return paraMundo(e.clientX - r.left, e.clientY - r.top); }
tela.addEventListener('contextmenu', (e) => e.preventDefault());
tela.addEventListener('pointerdown', async (e) => {
    if (e.button === 2 || e.button === 1) { arrasto = { x: e.clientX, y: e.clientY, vx: vis.x, vy: vis.y }; tela.setPointerCapture(e.pointerId); return; }
    if (somenteLeitura) return;
    const p = posEvento(e), q = [ajustar(p[0]), ajustar(p[1])];
    if (ferr === 'parede') {
        if (!inicio) { inicio = q; return; }
        if (q[0] === inicio[0] && q[1] === inicio[1]) { inicio = null; desenhar(); return; }
        if (e.shiftKey) { q[0] = p[0]; q[1] = p[1]; } // Shift: ângulo e ponto livres, fora da grade
        guardar(); est.paredes.push({ a: inicio, b: q, esp: est.esp }); inicio = q; mudou(); return;
    }
    if (ferr === 'porta' || ferr === 'janela') {
        const w = paredeProxima(p); if (!w) return aviso('Clique sobre uma parede.', 'erro');
        guardar(); est.aberturas.push({ p: w.i, t: w.t, tipo: ferr, larg: ABERT[ferr].larg }); mudou(); return;
    }
    if (ferr === 'movel') { guardar(); est.moveis.push({ tipo: el('arq-movel').value, x: q[0], y: q[1], rot: 0 }); mudou(); return; }
    if (ferr === 'espaco') { // espaço retangular: 4 paredes já com o cômodo nomeado
        if (!inicio) { inicio = q; return; }
        if (q[0] === inicio[0] || q[1] === inicio[1]) return aviso('Arraste um retângulo (largura e profundidade).', 'erro');
        const nome = await pedirTexto({ titulo: 'Nome do espaço', valor: 'Novo espaço' }); const [x0, y0] = inicio; inicio = null;
        if (!nome) return desenhar();
        guardar(); for (const [a, b] of [[[x0, y0], [q[0], y0]], [[q[0], y0], q], [q, [x0, q[1]]], [[x0, q[1]], [x0, y0]]]) est.paredes.push({ a, b, esp: est.esp });
        est.comodos.push({ nome, x: (x0 + q[0]) / 2, y: (y0 + q[1]) / 2 }); mudou(); return;
    }
    if (ferr === 'comodo') {
        const nome = await pedirTexto({ titulo: 'Nome do cômodo', valor: ['Sala', 'Quarto', 'Cozinha', 'Banheiro', 'Área de serviço'][est.comodos.length % 5] });
        if (!nome) return; guardar(); est.comodos.push({ nome, x: p[0], y: p[1] }); mudou(); return;
    }
    if (ferr === 'apagar') apagarEm(p);
    if (ferr === 'mover') {
        sel = acharEm(p);
        if (sel) { guardar(); puxar = { ini: p, copia: JSON.parse(JSON.stringify(est)), ponta: sel.ponta }; tela.setPointerCapture(e.pointerId); }
        mostrarProps(); desenhar();
    }
});
function movelEm(p) {
    for (let i = est.moveis.length - 1; i >= 0; i--) {
        const m = est.moveis[i], M = dims(m), r = -m.rot * Math.PI / 180, dx = p[0] - m.x, dy = p[1] - m.y;
        const lx = dx * Math.cos(r) - dy * Math.sin(r), ly = dx * Math.sin(r) + dy * Math.cos(r);
        if (Math.abs(lx) <= M.w / 2 && Math.abs(ly) <= M.d / 2) return i;
    }
    return -1;
}
function acharEm(p) {
    const lim = 12 / vis.z;
    for (let i = 0; i < est.paredes.length; i++) for (const ponta of ['a', 'b']) {
        const q = est.paredes[i][ponta]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < lim) return { t: 'parede', i, ponta };
    }
    let i = est.comodos.findIndex((c) => Math.abs(c.x - p[0]) < 50 / vis.z && Math.abs(c.y - p[1]) < 22 / vis.z);
    if (i >= 0) return { t: 'comodo', i };
    i = est.aberturas.findIndex((o) => est.paredes[o.p] && Math.hypot(...pontoAbertura(o).map((v, k) => v - p[k])) < Math.max(lim, o.larg / 2));
    if (i >= 0) return { t: 'abertura', i };
    i = movelEm(p); if (i >= 0) return { t: 'movel', i };
    const w = paredeProxima(p); if (w) return { t: 'parede', i: w.i };
    return null;
}
function arrastarSel(p, solto) {
    const c = puxar.copia, dx = solto ? p[0] - puxar.ini[0] : ajustar(p[0] - puxar.ini[0]), dy = solto ? p[1] - puxar.ini[1] : ajustar(p[1] - puxar.ini[1]);
    if (sel.t === 'parede') {
        const w0 = c.paredes[sel.i];
        // as pontas ligadas (mesma coordenada) andam juntas para a parede não descolar
        const mover = puxar.ponta ? [w0[puxar.ponta]] : [w0.a, w0.b];
        est.paredes.forEach((w, j) => { for (const k of ['a', 'b']) { const o = c.paredes[j][k]; if (mover.some((q) => q[0] === o[0] && q[1] === o[1])) w[k] = [o[0] + dx, o[1] + dy]; } });
    } else if (sel.t === 'movel') { const o = c.moveis[sel.i]; est.moveis[sel.i].x = o.x + dx; est.moveis[sel.i].y = o.y + dy; }
    else if (sel.t === 'comodo') { const o = c.comodos[sel.i]; est.comodos[sel.i].x = o.x + dx; est.comodos[sel.i].y = o.y + dy; }
    else if (sel.t === 'abertura') {
        const o = est.aberturas[sel.i], w = est.paredes[o.p]; const r = distSeg(p, w.a, w.b);
        const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, m = o.larg / 2 / L; o.t = Math.max(m, Math.min(1 - m, r.t));
    }
    desenhar();
}
tela.addEventListener('pointermove', (e) => {
    if (arrasto) { vis.x = arrasto.vx - (e.clientX - arrasto.x) / vis.z; vis.y = arrasto.vy - (e.clientY - arrasto.y) / vis.z; desenhar(); return; }
    const p = posEvento(e); mouse = [ajustar(p[0]), ajustar(p[1])];
    if (puxar && sel) return arrastarSel(p, e.shiftKey);
    if (inicio && ferr === 'parede' && !e.shiftKey) { // trava em 0°/90° perto do eixo
        if (Math.abs(mouse[0] - inicio[0]) < Math.abs(mouse[1] - inicio[1]) * 0.15) mouse[0] = inicio[0];
        else if (Math.abs(mouse[1] - inicio[1]) < Math.abs(mouse[0] - inicio[0]) * 0.15) mouse[1] = inicio[1];
    }
    desenhar();
});
tela.addEventListener('pointerup', () => {
    arrasto = null;
    if (puxar) { const mexeu = JSON.stringify(puxar.copia) !== JSON.stringify(est); if (!mexeu) historico.pop(); puxar = null; if (mexeu) mudou(); mostrarProps(); }
});
tela.addEventListener('wheel', (e) => {
    e.preventDefault(); const r = tela.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const [wx, wy] = paraMundo(mx, my); vis.z = Math.max(0.05, Math.min(5, vis.z * Math.exp(-e.deltaY * 0.0015)));
    vis.x = wx - mx / vis.z; vis.y = wy - my / vis.z; desenhar();
}, { passive: false });

function apagarEm(p) {
    const lim = 25 / vis.z;
    let i = est.comodos.findIndex((c) => Math.hypot(c.x - p[0], c.y - p[1]) < Math.max(lim, 40));
    if (i >= 0) { guardar(); est.comodos.splice(i, 1); return mudou(); }
    i = est.aberturas.findIndex((o) => { const c = pontoAbertura(o); return Math.hypot(c[0] - p[0], c[1] - p[1]) < Math.max(lim, o.larg / 2); });
    if (i >= 0) { guardar(); est.aberturas.splice(i, 1); return mudou(); }
    i = movelEm(p);
    if (i >= 0) { guardar(); est.moveis.splice(i, 1); return mudou(); }
    const w = paredeProxima(p);
    if (w) { guardar(); est.paredes.splice(w.i, 1); est.aberturas = est.aberturas.filter((o) => o.p !== w.i).map((o) => ({ ...o, p: o.p > w.i ? o.p - 1 : o.p })); mudou(); }
}

/* ---------------- propriedades do item selecionado ---------------- */
const CORES = ['#e6e7eb', '#f5f0e6', '#d6c4a8', '#c08a5b', '#8fb3ff', '#4de2c5', '#7bd88f', '#ffd166', '#ff8a5b', '#ff5d73', '#a78bfa', '#3b3f4c'];
function campo(rot, chave, valor, tipo = 'number', extra = '') {
    if (tipo === 'color') return `<label class="arq-campo">${rot} <input type="color" data-k="${chave}" value="${esc(valor)}"></label>`;
    if (tipo === 'text') return `<label class="arq-campo">${rot} <input type="text" data-k="${chave}" value="${esc(valor)}" maxlength="40"></label>`;
    return `<label class="arq-campo">${rot} <input type="number" data-k="${chave}" value="${Math.round(valor * 10) / 10}" ${extra}></label>`;
}
function mostrarProps() {
    const caixa = el('arq-props'); if (!caixa) return;
    if (!sel) { caixa.innerHTML = '<p class="nota">Use ✥ Selecionar e clique numa parede, ponta, porta, janela, elemento ou cômodo para editar. Arraste para mover (Shift solta da grade).</p>'; return; }
    let h = '';
    if (sel.t === 'parede') {
        const w = est.paredes[sel.i]; if (!w) { sel = null; return mostrarProps(); }
        const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), ang = Math.atan2(-(w.b[1] - w.a[1]), w.b[0] - w.a[0]) * 180 / Math.PI;
        h = '<b>Parede</b>' + campo('Comprimento (cm)', 'L', L, 'number', 'min="10" max="5000"') + campo('Ângulo (°)', 'ang', ang, 'number', 'step="1"')
            + campo('Espessura (cm)', 'esp', w.esp || est.esp, 'number', 'min="5" max="100"') + campo('Altura (cm)', 'alt', w.alt || est.alt, 'number', 'min="20" max="1200"')
            + campo('Cor', 'cor', w.cor || '#e6e7eb', 'color');
    } else if (sel.t === 'abertura') {
        const o = est.aberturas[sel.i], A = ABERT[o.tipo];
        h = `<b>${o.tipo === 'porta' ? 'Porta' : 'Janela'}</b><label class="arq-campo">Tipo <select data-k="tipo"><option value="porta"${o.tipo === 'porta' ? ' selected' : ''}>Porta</option><option value="janela"${o.tipo === 'janela' ? ' selected' : ''}>Janela</option></select></label>`
            + campo('Largura (cm)', 'larg', o.larg, 'number', 'min="30" max="800"') + campo('Peitoril (cm)', 'base', o.base ?? A.base, 'number', 'min="0" max="400"') + campo('Topo (cm)', 'topo', o.topo ?? A.topo, 'number', 'min="50" max="1200"');
    } else if (sel.t === 'movel') {
        const m = est.moveis[sel.i], M = dims(m);
        h = `<b>Elemento</b><label class="arq-campo">Tipo <select data-k="tipo">${Object.entries(MOVEIS).map(([k, v]) => `<option value="${k}"${k === m.tipo ? ' selected' : ''}>${v.nome}</option>`).join('')}</select></label>`
            + campo('Nome', 'nome', M.nome, 'text') + campo('Largura (cm)', 'w', M.w, 'number', 'min="5" max="3000"') + campo('Profundidade (cm)', 'd', M.d, 'number', 'min="5" max="3000"')
            + campo('Altura (cm)', 'h', M.h, 'number', 'min="1" max="1200"') + campo('Rotação (°)', 'rot', m.rot, 'number', 'step="15"') + campo('Cor', 'cor', M.cor, 'color');
    } else if (sel.t === 'comodo') {
        const c = est.comodos[sel.i];
        h = '<b>Cômodo / espaço</b>' + campo('Nome', 'nome', c.nome, 'text') + campo('Cor do piso', 'cor', c.cor || '#c9b08a', 'color')
            + `<p class="nota">${c.area ? c.area.toFixed(2).replace('.', ',') + ' m² de área útil' : 'Ambiente ainda não fechado por paredes.'}</p>`;
    }
    h += `<div class="lab-linha" style="margin-top:6px"><button class="botao botao-fantasma botao-pequeno" id="arq-dup" type="button">Duplicar</button><button class="botao botao-fantasma botao-pequeno" id="arq-del" type="button">Apagar</button></div>`;
    caixa.innerHTML = h;
    caixa.querySelectorAll('[data-k]').forEach((inp) => inp.addEventListener('change', () => editarProp(inp.dataset.k, inp.type === 'number' ? +inp.value : inp.value)));
    el('arq-del').onclick = () => { guardar(); const lista = { parede: 'paredes', abertura: 'aberturas', movel: 'moveis', comodo: 'comodos' }[sel.t];
        if (sel.t === 'parede') est.aberturas = est.aberturas.filter((o) => o.p !== sel.i).map((o) => ({ ...o, p: o.p > sel.i ? o.p - 1 : o.p }));
        est[lista].splice(sel.i, 1); sel = null; mudou(); mostrarProps(); };
    el('arq-dup').onclick = () => { guardar(); const lista = { parede: 'paredes', abertura: 'aberturas', movel: 'moveis', comodo: 'comodos' }[sel.t];
        const c = JSON.parse(JSON.stringify(est[lista][sel.i]));
        if (c.a) { c.a = [c.a[0] + est.grade, c.a[1] + est.grade]; c.b = [c.b[0] + est.grade, c.b[1] + est.grade]; } else if (lista === 'aberturas') c.t = Math.min(.9, c.t + .15); else { c.x += est.grade; c.y += est.grade; }
        est[lista].push(c); sel = { t: sel.t, i: est[lista].length - 1 }; mudou(); mostrarProps(); };
}
function editarProp(k, v) {
    if (typeof v === 'number' && !Number.isFinite(v)) return;
    guardar();
    if (sel.t === 'parede') {
        const w = est.paredes[sel.i];
        if (k === 'L' || k === 'ang') {
            const L0 = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), a0 = Math.atan2(-(w.b[1] - w.a[1]), w.b[0] - w.a[0]);
            const L = k === 'L' ? Math.max(10, v) : L0, a = k === 'ang' ? v * Math.PI / 180 : a0, velho = [...w.b];
            w.b = [Math.round(w.a[0] + Math.cos(a) * L), Math.round(w.a[1] - Math.sin(a) * L)];
            for (const o of est.paredes) for (const q of ['a', 'b']) if (o !== w && o[q][0] === velho[0] && o[q][1] === velho[1]) o[q] = [...w.b];
        } else w[k] = v;
    } else if (sel.t === 'abertura') est.aberturas[sel.i][k] = v;
    else if (sel.t === 'movel') { const m = est.moveis[sel.i]; if (k === 'tipo') { m.tipo = v; delete m.w; delete m.d; delete m.h; delete m.cor; delete m.nome; } else m[k] = v; }
    else if (sel.t === 'comodo') est.comodos[sel.i][k] = v;
    mudou(); mostrarProps();
}

function escolherFerr(f) {
    ferr = f; inicio = null; if (f !== 'mover') { sel = null; mostrarProps(); }
    document.querySelectorAll('#arq-ferr [data-f]').forEach((b) => b.classList.toggle('on', b.dataset.f === f));
    el('arq-dica').textContent = {
        mover: 'clique para selecionar e editar · arraste para mover · Shift solta da grade', parede: 'clique para começar a parede · Esc termina · Shift solta a trava de ângulo', porta: 'clique numa parede para pôr a porta (80 cm)',
        janela: 'clique numa parede para pôr a janela (120 cm, peitoril 1 m)', movel: 'clique para colocar · R gira o último móvel',
        comodo: 'clique dentro de um ambiente fechado para nomear e medir', apagar: 'clique no item para apagar',
    }[f];
    desenhar();
}
document.querySelectorAll('#arq-ferr [data-f]').forEach((b) => b.addEventListener('click', () => escolherFerr(b.dataset.f)));
document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'Escape') { inicio = null; desenhar(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); desfazer(); }
    else if (e.key.toLowerCase() === 'r' && est.moveis.length) { guardar(); const m = est.moveis[est.moveis.length - 1]; m.rot = (m.rot + 90) % 360; mudou(); }
    else { const f = { v: 'mover', e: 'espaco', p: 'parede', o: 'porta', j: 'janela', m: 'movel', c: 'comodo', delete: 'apagar' }[e.key.toLowerCase()]; if (f) escolherFerr(f); }
});
function desfazer() { const s = historico.pop(); if (!s) return; est = JSON.parse(s); sel = null; sincronizarCampos(); mudou(); mostrarProps(); }
el('arq-desfazer').addEventListener('click', desfazer);
el('arq-centro').addEventListener('click', enquadrar);
el('arq-cotas').addEventListener('change', desenhar);
el('arq-grade').addEventListener('change', (e) => { est.grade = +e.target.value; mudou(); });
el('arq-esp').addEventListener('change', (e) => { est.esp = Math.max(5, Math.min(60, +e.target.value || 15)); marcarAlterado(); });
el('arq-alt').addEventListener('change', (e) => { est.alt = Math.max(200, Math.min(600, +e.target.value || 280)); mudou(); });
function sincronizarCampos() { el('arq-grade').value = String(est.grade); el('arq-esp').value = est.esp; el('arq-alt').value = est.alt; }

function enquadrar() {
    const pts = est.paredes.flatMap((w) => [w.a, w.b]);
    const W = tela.clientWidth || 800, H = tela.clientHeight || 600;
    if (!pts.length) { vis = { x: -100, y: -100, z: 0.5 }; return desenhar(); }
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    vis.z = Math.min((W - 120) / Math.max(100, x1 - x0), (H - 120) / Math.max(100, y1 - y0));
    vis.x = (x0 + x1) / 2 - W / 2 / vis.z; vis.y = (y0 + y1) / 2 - H / 2 / vis.z;
    desenhar(); if (vista === '3d') montar3D();
}

/* ---------------- modelos (arquitetura-modelos.js) ---------------- */
import { PLANTAS as MODELOS_ARQ } from './arquitetura-modelos.js';
function carregarModelo(f) { guardar(); est = f(); sel = null; montar3D.ja = false; sincronizarCampos(); mudou(); enquadrar(); mostrarProps(); }
el('arq-modelo-casa').addEventListener('click', () => carregarModelo(MODELOS_ARQ.casa));
el('arq-modelo-kit').addEventListener('click', () => carregarModelo(MODELOS_ARQ.quitinete));
el('arq-limpar').addEventListener('click', () => { guardar(); est = { ...novo(), grade: est.grade, esp: est.esp, alt: est.alt }; mudou(); });

/* ---------------- exportar ---------------- */
el('arq-png').addEventListener('click', () => tela.toBlob((b) => baixar(nomeProjeto() + '-planta.png', b, 'image/png')));
el('arq-svg').addEventListener('click', () => {
    const pts = est.paredes.flatMap((w) => [w.a, w.b]); if (!pts.length) return aviso('Desenhe alguma parede antes.', 'erro');
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs) - 60, y0 = Math.min(...ys) - 60, w = Math.max(...xs) - x0 + 60, h = Math.max(...ys) - y0 + 60;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="${w}" height="${h}"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#fff"/>`;
    for (const m of est.moveis) { const M = dims(m); s += `<g transform="translate(${m.x} ${m.y}) rotate(${m.rot})"><rect x="${-M.w / 2}" y="${-M.d / 2}" width="${M.w}" height="${M.d}" fill="none" stroke="#888"/><text font-size="14" text-anchor="middle" dy="5">${esc(M.nome)}</text></g>`; }
    for (const p of est.paredes) s += `<line x1="${p.a[0]}" y1="${p.a[1]}" x2="${p.b[0]}" y2="${p.b[1]}" stroke="#111" stroke-width="${p.esp || est.esp}" stroke-linecap="square"/>`;
    for (const o of est.aberturas) {
        const w2 = est.paredes[o.p]; if (!w2) continue; const L = Math.hypot(w2.b[0] - w2.a[0], w2.b[1] - w2.a[1]) || 1, ux = (w2.b[0] - w2.a[0]) / L, uy = (w2.b[1] - w2.a[1]) / L, c = pontoAbertura(o);
        s += `<line x1="${c[0] - ux * o.larg / 2}" y1="${c[1] - uy * o.larg / 2}" x2="${c[0] + ux * o.larg / 2}" y2="${c[1] + uy * o.larg / 2}" stroke="${o.tipo === 'janela' ? '#0aa' : '#fff'}" stroke-width="${(w2.esp || est.esp) + 2}"/>`;
    }
    for (const c of est.comodos) s += `<text x="${c.x}" y="${c.y}" font-size="22" font-family="sans-serif" text-anchor="middle">${esc(c.nome)}</text><text x="${c.x}" y="${c.y + 24}" font-size="16" font-family="sans-serif" text-anchor="middle">${(c.area || 0).toFixed(2).replace('.', ',')} m²</text>`;
    baixar(nomeProjeto() + '-planta.svg', s + '</svg>', 'image/svg+xml');
});

/* ---------------- maquete 3D ---------------- */
let r3 = null;
function iniciar3D() {
    if (r3) return r3;
    const caixa = el('arq-3d-caixa');
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(window.artificeDPR || 1); renderer.domElement.id = 'arq-3d'; caixa.appendChild(renderer.domElement);
    const cena = new THREE.Scene(); cena.background = new THREE.Color(0x0d1018);
    const camera = new THREE.PerspectiveCamera(50, 1, 5, 20000);
    const ctl = new OrbitControls(camera, renderer.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * 0.49;
    cena.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.1));
    const sol = new THREE.DirectionalLight(0xffffff, 1.4); sol.position.set(600, 1200, 400); cena.add(sol);
    const grupo = new THREE.Group(); cena.add(grupo);
    const redim = () => { const w = caixa.clientWidth || 1, h = caixa.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    new ResizeObserver(redim).observe(caixa);
    const laco = () => { if (vista === '3d') { ctl.update(); renderer.render(cena, camera); } requestAnimationFrame(laco); };
    requestAnimationFrame(laco);
    r3 = { renderer, cena, camera, ctl, grupo, redim };
    return r3;
}
function caixa3(w, h, d, cor, x, y, z, rotY = 0, opac = 1) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: cor, roughness: .8, transparent: opac < 1, opacity: opac }));
    m.position.set(x, y, z); m.rotation.y = rotY; return m;
}
function montar3D() {
    const { grupo, camera, ctl, redim } = iniciar3D(); redim();
    grupo.children.slice().forEach((c) => { grupo.remove(c); c.geometry?.dispose(); c.material?.map?.dispose(); c.material?.dispose(); });
    est.paredes.forEach((w, i) => {
        const alt = w.alt || est.alt, corP = new THREE.Color(w.cor || '#e6e7eb').getHex(), meia = (w.esp || est.esp) / 2;
        const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L < 1) return;
        const ang = -Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]), esp = w.esp || est.esp;
        const ux = (w.b[0] - w.a[0]) / L, uy = (w.b[1] - w.a[1]) / L;
        const peca = (s0, s1, y0, y1, cor = corP, opac = 1) => {
            if (s1 - s0 < 0.5 || y1 - y0 < 0.5) return; const sm = (s0 + s1) / 2;
            grupo.add(caixa3(s1 - s0, y1 - y0, opac === 1 ? esp : esp * 0.3, cor, w.a[0] + ux * sm, (y0 + y1) / 2, w.a[1] + uy * sm, ang, opac));
        };
        const abs = est.aberturas.filter((o) => o.p === i).map((o) => ({ ...o, s0: Math.max(0, o.t * L - o.larg / 2), s1: Math.min(L, o.t * L + o.larg / 2) })).sort((a, b) => a.s0 - b.s0);
        let s = -meia; // a parede passa meia espessura das pontas e fecha os cantos
        for (const o of abs) {
            const A = ABERT[o.tipo], base = o.base ?? A.base, topo = Math.min(alt, o.topo ?? A.topo);
            if (o.s0 < s) continue; // sobreposta a outra abertura
            peca(s, o.s0, 0, alt);
            peca(o.s0, o.s1, topo, alt); // verga
            if (base > 0) { peca(o.s0, o.s1, 0, base); peca(o.s0, o.s1, base, topo, 0x7dd3fc, 0.35); } // peitoril e vidro
            s = o.s1;
        }
        peca(s, L + meia, 0, alt);
    });
    for (const m of est.moveis) {
        const M = dims(m), r = -m.rot * Math.PI / 180;
        if (m.tipo === 'escada') { // degraus de ~18 cm subindo no sentido da profundidade
            const n = Math.max(2, Math.round(M.h / 18)), pd = M.d / n, c = Math.cos(r), sn = Math.sin(r);
            for (let k = 0; k < n; k++) { const off = -M.d / 2 + pd * (k + .5), hh = M.h * (k + 1) / n; grupo.add(caixa3(M.w, hh, pd, M.cor, m.x + sn * off, hh / 2, m.y + c * off, r)); }
        } else grupo.add(caixa3(M.w, M.h, M.d, M.cor, m.x, M.h / 2, m.y, r));
    }
    const pts = est.paredes.flatMap((w) => [w.a, w.b]);
    const xs = pts.length ? pts.map((p) => p[0]) : [0, 500], zs = pts.length ? pts.map((p) => p[1]) : [0, 500];
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2, tam = Math.max(x1 - x0, z1 - z0, 300);
    const lado = tam + 400, px0 = cxm - lado / 2, pz0 = czm - lado / 2;
    const tx = document.createElement('canvas'); tx.width = tx.height = 1024; const tg = tx.getContext('2d');
    tg.fillStyle = '#3b3f4c'; tg.fillRect(0, 0, 1024, 1024);
    const k = 1024 / lado;
    for (const c of est.comodos) {
        if (!c._celulas) continue; tg.fillStyle = c.cor || '#c9b08a';
        for (const [x, y] of c._celulas) tg.fillRect((x - px0) * k, (y - pz0) * k, RES * k + 1, RES * k + 1);
    }
    const textura = new THREE.CanvasTexture(tx); textura.colorSpace = THREE.SRGBColorSpace;
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(lado, lado), new THREE.MeshStandardMaterial({ map: textura, roughness: 1 }));
    piso.rotation.x = -Math.PI / 2; piso.position.set(cxm, 0, czm); grupo.add(piso);
    if (!montar3D.ja) { camera.position.set(cxm + tam * 0.6, tam * 0.9, czm + tam * 1.0); ctl.target.set(cxm, 0, czm); camera.far = tam * 20; camera.updateProjectionMatrix(); montar3D.ja = true; }
    ctl.update();
}
function trocarVista(v) {
    vista = v;
    document.querySelectorAll('#arq-vistas [data-vista]').forEach((b) => b.classList.toggle('on', b.dataset.vista === v));
    tela.classList.toggle('arq-oculto', v !== 'planta'); el('arq-3d-caixa').classList.toggle('arq-oculto', v !== '3d');
    el('arq-ferr').style.display = v === 'planta' ? '' : 'none';
    el('arq-dica').textContent = v === '3d' ? 'arraste para girar · roda = zoom · botão direito move' : 'clique para desenhar paredes';
    if (v === '3d') montar3D(); else tamanho();
}
document.querySelectorAll('#arq-vistas [data-vista]').forEach((b) => b.addEventListener('click', () => trocarVista(b.dataset.vista)));

/* ---------------- projeto ---------------- */
iniciarLab({
    obterDados: () => JSON.parse(JSON.stringify(est)),
    aplicarDados: (d) => { est = { ...novo(), ...d }; sel = null; montar3D.ja = false; sincronizarCampos(); atualizarComodos(); enquadrar(); mostrarProps(); },
    limpar: () => { est = novo(); historico.length = 0; inicio = null; },
});
atualizarComodos(); tamanho(); mostrarProps();

window.arquiteturaLab = { est: () => est, paraTela, sel: () => sel, areaDe, montar3D, trocarVista, carregar: (n) => carregarModelo(MODELOS_ARQ[n]) };
