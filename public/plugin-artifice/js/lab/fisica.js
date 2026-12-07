/*
 * Laboratório de Física: mesa 2D em escala real (metros), motor próprio (fisica-motor.js),
 * fórmulas com os números substituídos em balões ao lado de cada corpo.
 */
import { iniciarLab, aviso, marcarAlterado, menuContexto, pedirTexto, pedirCor, pedirDetalhes, mostrarFicha, fecharFicha, somenteLeitura, PALETA } from 'lab-comum';
import { Mundo, TIPOS, construir, serializar, geometria, massa, atualizar, contem, pontoMundo, tangentes, soloAbaixo, baseDe, novoId, reservarId, RHO_AR, KC } from './fisica-motor.js';
import { CENARIOS, TOPICOS } from './fisica-dados.js';
import { instalarPreencher } from './fisica-preencher.js';

const DT = 1 / 240;
const GRAUS = 180 / Math.PI;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ehVinc = (o) => o && !o.forma;
const GRAVIDADES = { terra: 9.81, lua: 1.62, marte: 3.71, zero: 0 };
const COR_V = '#4de2c5', COR_A = '#ffb547', COR_F = '#ff5d73';

/* ---------------- números ---------------- */
const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
function num(n, s = 3) {
    if (!Number.isFinite(n)) return n > 0 ? '∞' : '—';
    const a = Math.abs(n);
    if (a < 5e-10) return '0';
    if (a >= 1e5 || a < 1e-3) {
        const e = Math.floor(Math.log10(a)), m = n / 10 ** e;
        return num(m, s) + '·10' + String(e).split('').map((c) => SUP[c] || c).join('');
    }
    return Number(n.toPrecision(s)).toLocaleString('pt-BR', { maximumFractionDigits: 6, useGrouping: false }).replace('-', '−');
}
function un(n, u, s = 3) {
    const a = Math.abs(n);
    if (['J', 'N', 'W'].includes(u)) { if (a >= 1e6) return num(n / 1e6, s) + ' M' + u; if (a >= 1e4) return num(n / 1e3, s) + ' k' + u; }
    return num(n, s) + ' ' + u;
}
const ang = (x, y) => Math.atan2(y, x) * GRAUS;

/* ---------------- estado ---------------- */
const palco = $('palco');
const canvas = document.createElement('canvas');
canvas.tabIndex = 0;
palco.prepend(canvas);
const ctx = canvas.getContext('2d');
let W = 800, H = 600, DPR = 1;

const mundo = new Mundo();
const cam = { x: 0, y: 6, s: 32, alvo: 32, ancora: null };
let rodando = false, ritmo = 1, acumulado = 0, snapshot = null;
let sel = null, seguir = null, ferramenta = 'mover', area = null;
let mira = null, arraste = null, pan = null, modoMover = null, clipe = null;
let colisoes = [], historico = [], serie = 'y', ultHist = -1;
let eRef = null, eDiss = 0, eUlt = null;
let gSel = 'terra', topoUI = 0;
const opc = { vetores: true, rastro: true, grade: true, formulas: 'todas' };
let preencher = null; // modo preencher (montado no fim)

/* ---------------- câmera ---------------- */
const tela = (x, y) => [W / 2 + (x - cam.x) * cam.s, H / 2 - (y - cam.y) * cam.s];
const doMundo = (sx, sy) => [cam.x + (sx - W / 2) / cam.s, cam.y - (sy - H / 2) / cam.s];
function evPos(e) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

function redimensionar() {
    const r = palco.getBoundingClientRect();
    DPR = (window.artificeDPR || 1);
    W = Math.max(50, r.width); H = Math.max(50, r.height);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
}
new ResizeObserver(redimensionar).observe(palco);
redimensionar();

function enquadrar() {
    const cs = mundo.corpos.filter((b) => b.tipo !== 'chao' || mundo.corpos.length === 1);
    if (!cs.length) { cam.x = 0; cam.y = 6; cam.alvo = cam.s = 32; return; }
    let x0 = Infinity, y0 = 0, x1 = -Infinity, y1 = -Infinity;
    for (const b of cs) { x0 = Math.min(x0, b.min.x); x1 = Math.max(x1, b.max.x); y0 = Math.min(y0, b.min.y); y1 = Math.max(y1, b.max.y); }
    for (const b of cs) if (b.invM && b.vy > 0 && mundo.g > 0) y1 = Math.max(y1, b.y + b.vy * b.vy / (2 * mundo.g) + 1);
    const s = Math.max(4, Math.min(300, Math.min(W / (x1 - x0 + 4), H / (y1 - y0 + 3))));
    cam.x = (x0 + x1) / 2; cam.y = (y0 + y1) / 2; cam.s = cam.alvo = s; cam.ancora = null;
}

canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [sx, sy] = evPos(e), [wx, wy] = doMundo(sx, sy);
    cam.voar = null;
    cam.alvo = Math.max(3, Math.min(600, cam.alvo * Math.exp(-e.deltaY * 0.0015 * (e.deltaMode === 1 ? 16 : 1))));
    cam.ancora = { sx, sy, wx, wy };
}, { passive: false });

/* ---------------- energia ---------------- */
function rebase() {
    const E = mundo.energia().total;
    if (eRef !== null && eUlt !== null) eDiss += eRef - eUlt;
    eRef = E; eUlt = E;
}
function zerarEnergia() { eDiss = 0; eRef = mundo.energia().total; eUlt = eRef; }

/* ---------------- criação ---------------- */
const BIBLIOTECA = [
    ['caixa', 'Caixa'], ['bola', 'Bola'], ['carro', 'Carro'], ['pessoa', 'Pessoa'], ['pedra', 'Pedra'], ['carga', 'Carga elétrica'],
    ['plataforma', 'Chão / plataforma'], ['rampa', 'Rampa'], ['parede', 'Parede'], ['mola', 'Mola (massa-mola)'], ['corda', 'Corda (pêndulo)'],
    ['roldana', 'Roldana (Atwood)'], ['alvo', 'Alvo'],
];

function adicionar(spec) { const b = construir(spec); mundo.corpos.push(b); return b; }
function apoiar(b) { // coloca a base sobre o que estiver embaixo
    const solo = soloAbaixo(mundo, b.x, b.y + 50, b);
    const yS = Number.isFinite(solo) ? solo : 0;
    if (baseDe(b) < yS) { b.y += yS - baseDe(b); atualizar(b); }
}

function criar(tipo, x, y) {
    if (somenteLeitura) return;
    let b = null;
    if (tipo === 'mola') {
        const s = adicionar({ tipo: 'suporte', x, y });
        b = adicionar({ tipo: 'caixa', nome: 'Massa', m: 1, p: { l: 0.4, h: 0.4 }, x, y: y - 0.06 - 1.5 - 0.3 - 0.2, travaRot: true });
        mundo.vinculos.push({ id: novoId(), tipo: 'mola', nome: 'Mola', a: s.id, pa: { x: 0, y: -0.06 }, b: b.id, pb: { x: 0, y: 0.2 }, k: 40, L0: 1.5, c: 0 });
    } else if (tipo === 'corda') {
        const s = adicionar({ tipo: 'suporte', x, y }), L = 2, t = 20 / GRAUS;
        b = adicionar({ tipo: 'bola', nome: 'Pêndulo', m: 1, p: { r: 0.15 }, x: x + L * Math.sin(t), y: y - L * Math.cos(t) });
        mundo.vinculos.push({ id: novoId(), tipo: 'corda', nome: 'Corda', a: s.id, pa: { x: 0, y: 0 }, b: b.id, L });
    } else if (tipo === 'roldana') {
        const r = adicionar({ tipo: 'roldana', x, y });
        const A = adicionar({ tipo: 'caixa', nome: 'm₁', m: 2, p: { l: 0.4, h: 0.4 }, x: x - r.r, y: y - 2.5, travaRot: true });
        b = adicionar({ tipo: 'caixa', nome: 'm₂', m: 3, cor: '#4de2c5', p: { l: 0.45, h: 0.45 }, x: x + r.r, y: y - 2.5, travaRot: true });
        mundo.vinculos.push({ id: novoId(), tipo: 'roldana', nome: 'Fio da roldana', roda: r.id, a: A.id, b: b.id, L: 5 });
    } else if (tipo === 'plataforma') {
        b = adicionar({ tipo: 'chao', nome: 'Plataforma', p: { l: 4, h: 0.3 }, x, y });
    } else if (tipo === 'rampa') {
        b = adicionar({ tipo: 'rampa', x, y }); apoiar(b);
    } else {
        b = adicionar({ tipo, x, y });
        if (tipo !== 'alvo') apoiar(b);
    }
    selecionar(b);
    mudou();
}

function duplicar(b) {
    const s = serializar(b); delete s.id;
    const n = adicionar({ ...s, x: b.x + (b.raio || 0.5) * 1.2 + 0.2, y: b.y + 0.2, det: b.det ? structuredClone(b.det) : null });
    if (n.tipo === 'pedra') { n.p.sem = Math.floor(Math.random() * 1e6); geometria(n); }
    selecionar(n); mudou();
}

function excluir(o) {
    if (!o) return;
    if (ehVinc(o)) mundo.vinculos = mundo.vinculos.filter((j) => j !== o);
    else {
        mundo.corpos = mundo.corpos.filter((b) => b !== o);
        mundo.vinculos = mundo.vinculos.filter((j) => j.a !== o.id && j.b !== o.id && j.roda !== o.id);
        if (seguir === o) seguir = null;
    }
    if (sel === o) selecionar(null);
    fecharFicha();
    mudou();
}

function escalar(b, f) {
    const base = baseDe(b);
    for (const k of ['l', 'h', 'r', 's', 'b']) if (typeof b.p[k] === 'number' && !(b.tipo === 'chao' && k === 'l' && b.p.l > 50)) b.p[k] *= f;
    if (b.invM || !b.estatico) b.m = +(b.m * f ** 3).toPrecision(4);
    geometria(b);
    b.y += base - baseDe(b); atualizar(b);
    mudou(); montarEditor();
}

/* ---------------- serialização ---------------- */
function serVinc(j) {
    const o = { id: j.id, tipo: j.tipo, nome: j.nome, a: j.a, b: j.b };
    for (const k of ['pa', 'pb', 'k', 'L0', 'c', 'L', 'roda', 'det']) if (j[k] !== undefined && j[k] !== null) o[k] = j[k];
    return o;
}
function estado() { return { corpos: mundo.corpos.map(serializar), vinculos: mundo.vinculos.map(serVinc) }; }
function restaurar(e) {
    const idSel = sel?.id;
    mundo.corpos = [];
    for (const s of e.corpos || []) {
        try {
            const b = construir(s);
            if (s.apoiar) { b.y -= baseDe(b); atualizar(b); }
            mundo.corpos.push(b);
        } catch (err) { console.warn('corpo ignorado', err); }
    }
    mundo.vinculos = (e.vinculos || []).filter((j) => j && ['mola', 'corda', 'roldana'].includes(j.tipo)).map((j) => {
        reservarId(j.id || 0);
        return { ...structuredClone(j), id: j.id || novoId(), nome: j.nome || { mola: 'Mola', corda: 'Corda', roldana: 'Fio da roldana' }[j.tipo] };
    });
    mundo.cache = new Map();
    colisoes = []; historico = [];
    const novo = mundo.corpos.find((b) => b.id === idSel) || mundo.vinculos.find((j) => j.id === idSel);
    sel = novo || null;
    if (seguir) seguir = mundo.corpo(seguir.id);
}

function mudou() {
    marcarAlterado();
    // a mesa está sempre rodando: o que o usuário muda vira o novo ponto de "Início"
    snapshot = rodando ? estado() : null;
    rebase();
    listarCorpos();
}

/* ---------------- tempo ---------------- */
function play(ligar = !rodando) {
    if (ligar && !snapshot) {
        snapshot = estado();
        mundo.t = 0; historico = []; colisoes = []; ultHist = -1;
        for (const b of mundo.corpos) {
            b.rastro = []; b.impacto = null; b.voo = null;
            if (b.invM && Math.hypot(b.vx, b.vy) > 0.05) b.voo = novoVoo(b, 'inicial');
        }
        zerarEnergia();
    }
    if (ligar && mundo.t === 0) for (const b of mundo.corpos) if (b.invM && !b.voo && Math.hypot(b.vx, b.vy) > 0.05) b.voo = novoVoo(b, 'inicial');
    rodando = ligar;
    $('fis-play').textContent = rodando ? '❚❚ Pausa' : '▶ Play';
    $('fis-play').classList.toggle('ativo', rodando);
}
function reiniciar() {
    if (!snapshot) { aviso('Nada para voltar: dê play primeiro.'); return; }
    const s = snapshot;
    restaurar(s);
    mundo.t = 0; snapshot = s;
    for (const b of mundo.corpos) { b.rastro = []; b.voo = null; b.impacto = null; }
    play(false);
    snapshot = s;
    zerarEnergia();
    montarEditor(); listarCorpos();
}

function novoVoo(b, origem) {
    return { t0: mundo.t, x0: b.x, y0: b.y, vx0: b.vx, vy0: b.vy, yMax: b.y, apice: null, origem };
}

/** Afasta a câmera se o topo previsto do lançamento sairia da tela. */
function caberTrajetoria(b, vx, vy) {
    const g = mundo.g; if (g <= 0 || seguir) return;
    const topo = b.y + Math.max(0, vy) ** 2 / (2 * g) + 1.5, [, sy] = tela(b.x, topo);
    if (sy > topoUI + 20) return;
    const base = Math.min(baseDe(b), 0) - 2, s = Math.max(3, Math.min(cam.s, (H - topoUI - 50) / (topo - base)));
    cam.voar = { x: cam.x, y: base + (H / 2 - 24) / s, s }; cam.ancora = null;
}

function lancar(b, vx, vy) {
    b.vx = vx; b.vy = vy; b.w = 0;
    b.voo = novoVoo(b, 'lancado'); b.impacto = null;
    colisoes = colisoes.filter((c) => c.A !== b && c.B !== b);
    caberTrajetoria(b, vx, vy);
    mudou();
    if (!rodando) play(true);
    else rebase();
}

/* ---------------- passo da simulação ---------------- */
function passo() {
    const externo = arraste?.b?.cinematico || mundo.corpos.some((b) => b.empurrao || (b.forca && mundo.t < b.forca.ate));
    const eAntes = externo ? mundo.energia().total : 0;
    if (arraste?.b?.cinematico) {
        const b = arraste.b, k = 12;
        let vx = (arraste.tx - b.x) * k, vy = (arraste.ty - b.y) * k; const v = Math.hypot(vx, vy);
        if (v > 40) { vx *= 40 / v; vy *= 40 / v; }
        b.cinematico = { vx, vy };
    }
    mundo.passo(DT);
    if (externo) { eDiss += eRef - eAntes; eRef = mundo.energia().total; }
    const t = mundo.t;
    for (const ev of mundo.eventos) {
        if (ev.tipo === 'colisao') {
            colisoes.push({ ...ev, da: { x: ev.A.vx, y: ev.A.vy }, db: { x: ev.B.vx, y: ev.B.vy } });
            if (colisoes.length > 30) colisoes.shift();
        } else if (ev.tipo === 'alvo') {
            const a = ev.alvo;
            if (!a.acerto || t - a.acerto.t > 1.5) {
                a.acerto = { t, nome: ev.corpo.nome, v: Math.hypot(ev.corpo.vx, ev.corpo.vy), dx: ev.corpo.voo ? ev.corpo.x - ev.corpo.voo.x0 : null };
                aviso(`Alvo atingido por ${ev.corpo.nome} a ${num(a.acerto.v)} m/s!`);
            }
        }
    }
    mundo.eventos = [];
    const presos = new Set();
    for (const j of mundo.vinculos) { presos.add(j.b); if (j.tipo === 'roldana') presos.add(j.a); else { const A = mundo.corpo(j.a); if (A?.invM) presos.add(j.a); } }
    for (const b of mundo.corpos) if (b.invM || b.cinematico) rastrear(b, presos.has(b.id), t);
    for (const j of mundo.vinculos) medirPeriodo(j, t);
}

function rastrear(b, preso, t) {
    if (!b.ultR || t - b.ultR > 1 / 30) {
        b.ultR = t;
        const u = b.rastro[b.rastro.length - 1];
        if (!u || Math.abs(u.x - b.x) + Math.abs(u.y - b.y) > 0.005) { b.rastro.push({ x: b.x, y: b.y }); if (b.rastro.length > 900) b.rastro.shift(); }
    }
    const cont = b.contatos.length > 0;
    const noAr = !cont && !preso && !b.cinematico;
    if (noAr) {
        if (!b.voo) b.voo = { t0: t - DT, x0: b.x - b.vx * DT, y0: b.y - b.vy * DT, vx0: b.vAntX, vy0: b.vAntY, yMax: b.y, apice: null, origem: 'solto' };
        const v = b.voo;
        if (b.y > v.yMax) v.yMax = b.y;
        if (!v.apice && v.vy0 > 0 && b.vAntY > 0 && b.vy <= 0) v.apice = { t, x: b.x, y: b.y };
        b.noAr = true;
    } else {
        if (b.noAr && b.voo && cont && t - b.voo.t0 > 0.05) {
            const v = b.voo, v0 = Math.hypot(v.vx0, v.vy0);
            b.impacto = { t, v: Math.hypot(b.vAntX, b.vAntY), v0, dh: v.y0 - b.y, apice: v.apice, y0: v.y0, vy0: v.vy0, dx: b.x - v.x0, obliquo: Math.abs(v.vx0) > 0.05 * Math.max(v0, 0.1) + 0.02 };
            b.voo = null;
        } else if (b.voo && !b.noAr && t - b.voo.t0 > 0.15) b.voo = null;
        if (preso) b.voo = null;
        b.noAr = false;
    }
}

function medirPeriodo(j, t) {
    const A = mundo.corpo(j.tipo === 'roldana' ? j.roda : j.a), B = mundo.corpo(j.b);
    if (!A || !B || j.tipo === 'roldana') return;
    const pa = pontoMundo(A, j.pa), rx = B.x - pa.x, ry = B.y - pa.y;
    const sinal = j.tipo === 'corda' ? Math.sign(rx * B.vy - ry * B.vx) : Math.sign((rx * (B.vx - A.vx) + ry * (B.vy - A.vy)));
    if (!sinal) return;
    if (j.sinal && sinal !== j.sinal && Math.hypot(B.vx, B.vy) < 5e3) {
        if (j.tVira !== undefined) {
            const meio = t - j.tVira;
            if (meio > 0.02) { j.meios = [...(j.meios || []).slice(-1), meio]; j.Tmed = 2 * j.meios.reduce((s, x) => s + x, 0) / j.meios.length; }
        }
        j.tVira = t;
    }
    j.sinal = sinal;
}

/* ---------------- fórmulas ---------------- */
function contatoPrincipal(b) {
    let c = null;
    for (const k of b.contatos) if (!c || k.jn > c.jn) c = k;
    return c && c.jn > 1e-9 ? c : (b.contatos[0] || null);
}

function formulasMira(b, vx, vy) {
    const g = mundo.g, m = b.m, v0 = Math.hypot(vx, vy), th = ang(vx, vy), L = [];
    L.push(`v₀ = ${num(v0)} m/s · θ = ${num(th)}°`);
    L.push(`!E = ½mv₀² = ½·${num(m, 4)}·${num(v0)}² = ${un(0.5 * m * v0 * v0, 'J')}`);
    if (g > 0 && Math.abs(th - 90) < 2.5) {
        const H = v0 * v0 / (2 * g);
        L.push(`!hₘₐₓ = v₀²/(2g) = ${num(v0)}²/(2·${num(g)}) = ${num(H)} m`);
        L.push(`t_sub = v₀/g = ${num(v0)}/${num(g)} = ${num(v0 / g)} s`);
        L.push(`Ep(topo) = mghₘₐₓ = ${un(m * g * H, 'J')}`);
    } else if (g > 0) {
        L.push(`vₓ = v₀cosθ = ${num(vx)} m/s   vᵧ = v₀senθ = ${num(vy)} m/s`);
        if (vy > 0) {
            L.push(`!hₘₐₓ = vᵧ²/(2g) = ${num(vy * vy / (2 * g))} m`);
            L.push(`!A = v₀²·sen2θ/g = ${num(v0 * v0 * Math.sin(2 * th / GRAUS) / g)} m (mesmo nível)`);
        }
    } else L.push('g = 0: segue em linha reta (MRU)');
    L.push(`~impulso J = m·v₀ = ${un(m * v0, 'N·s')}`);
    return { titulo: 'Energia para o lançamento', linhas: L };
}

function formulasColisao(c) {
    const { A, B, nx, ny } = c, m1 = A.m, m2 = B.m;
    const v1 = c.va.x * nx + c.va.y * ny, v2 = c.vb.x * nx + c.vb.y * ny, u1 = c.da.x * nx + c.da.y * ny, u2 = c.db.x * nx + c.db.y * ny;
    const pA = m1 * v1 + m2 * v2, pD = m1 * u1 + m2 * u2;
    const e = Math.abs(v1 - v2) > 1e-6 ? (u2 - u1) / (v1 - v2) : 0;
    const ecA = 0.5 * m1 * (c.va.x ** 2 + c.va.y ** 2) + 0.5 * m2 * (c.vb.x ** 2 + c.vb.y ** 2);
    const ecD = 0.5 * m1 * (c.da.x ** 2 + c.da.y ** 2) + 0.5 * m2 * (c.db.x ** 2 + c.db.y ** 2);
    const tipo = e > 0.97 ? 'elástica' : e < 0.03 ? 'perfeitamente inelástica' : 'parcialmente inelástica';
    return {
        titulo: `Colisão: ${A.nome} × ${B.nome}`,
        linhas: [
            'p = m₁v₁ + m₂v₂ (eixo do choque)',
            `antes: ${num(m1, 4)}·${num(v1)} + ${num(m2, 4)}·${num(v2)} = ${num(pA)} kg·m/s`,
            `!depois: ${num(m1, 4)}·${num(u1)} + ${num(m2, 4)}·${num(u2)} = ${num(pD)} kg·m/s`,
            `!e = (v₂′ − v₁′)/(v₁ − v₂) = ${num(e)} → ${tipo}`,
            `Ec: ${un(ecA, 'J')} → ${un(ecD, 'J')}`,
            `~energia perdida: ${un(Math.max(0, ecA - ecD), 'J')} (${num(ecA > 0 ? Math.max(0, ecA - ecD) / ecA * 100 : 0, 2)}%)`,
        ],
    };
}

function formulasVinculo(b, j) {
    const g = mundo.g, m = b.m;
    if (j.tipo === 'mola') {
        const A = mundo.corpo(j.a), B = mundo.corpo(j.b); if (!A || !B) return null;
        const pa = pontoMundo(A, j.pa), pb = pontoMundo(B, j.pb), L = Math.hypot(pb.x - pa.x, pb.y - pa.y), x = L - j.L0;
        const T = 2 * Math.PI * Math.sqrt(m / j.k);
        const linhas = [
            `x = L − L₀ = ${num(L)} − ${num(j.L0)} = ${num(x)} m`,
            `!F = −k·x = −${num(j.k)}·${num(x)} = ${un(-j.k * x, 'N')}`,
            `!Epel = ½kx² = ½·${num(j.k)}·${num(x)}² = ${un(0.5 * j.k * x * x, 'J')}`,
            `!T = 2π√(m/k) = 2π√(${num(m, 4)}/${num(j.k)}) = ${num(T)} s`,
        ];
        if (Math.abs(pb.x - pa.x) < 0.3 * L && g > 0) linhas.push(`equilíbrio: x_eq = mg/k = ${num(m * g / j.k)} m`);
        linhas.push(`~Ec = ½mv² = ${un(0.5 * m * (b.vx ** 2 + b.vy ** 2), 'J')}` + (j.Tmed ? ` · T medido = ${num(j.Tmed)} s` : ''));
        return { titulo: 'Mola (lei de Hooke · MHS)', linhas };
    }
    if (j.tipo === 'corda') {
        const A = mundo.corpo(j.a); if (!A) return null;
        const pa = pontoMundo(A, j.pa), rx = b.x - pa.x, ry = b.y - pa.y, th = Math.atan2(rx, -ry), v = Math.hypot(b.vx, b.vy);
        if (A.invM) return { titulo: 'Corda', linhas: [`L = ${num(j.L)} m · tração = ${un(j.tensao || 0, 'N')}`] };
        const linhas = [];
        if (g > 0) {
            linhas.push(`!T = 2π√(L/g) = 2π√(${num(j.L)}/${num(g)}) = ${num(2 * Math.PI * Math.sqrt(j.L / g))} s`);
            linhas.push(`θ = ${num(th * GRAUS)}° · v = ${num(v)} m/s`);
            linhas.push(`Ep = mgL(1 − cosθ) = ${un(m * g * j.L * (1 - Math.cos(th)), 'J')} · Ec = ${un(0.5 * m * v * v, 'J')}`);
            linhas.push(`Fₜ = mg·cosθ + mv²/L = ${un(m * g * Math.cos(th) + m * v * v / j.L, 'N')}`);
            linhas.push('~vale para ângulos pequenos (até ~15°)' + (j.Tmed ? ` · T medido = ${num(j.Tmed)} s` : ''));
        } else linhas.push('g = 0: sem peso, o pêndulo não oscila', `Fₜ = mv²/L = ${un(m * v * v / j.L, 'N')} (centrípeta)`);
        return { titulo: `Pêndulo simples · L = ${num(j.L)} m`, linhas };
    }
    if (j.tipo === 'roldana') {
        const A = mundo.corpo(j.a), B = mundo.corpo(j.b); if (!A || !B) return null;
        const m1 = A.m, m2 = B.m, a = (m2 - m1) * g / (m1 + m2), T = 2 * m1 * m2 * g / (m1 + m2);
        return {
            titulo: 'Máquina de Atwood',
            linhas: [
                `!a = (m₂ − m₁)g/(m₁ + m₂) = (${num(m2, 4)} − ${num(m1, 4)})·${num(g)}/${num(m1 + m2, 4)} = ${num(a)} m/s²`,
                `!T = 2m₁m₂g/(m₁ + m₂) = ${un(T, 'N')}`,
                `ΣF = m·a → ${b === A ? 'T − m₁g' : 'm₂g − T'} = ${un(b === A ? T - m1 * g : m2 * g - T, 'N')}`,
                `~medido: a = ${num(b === A ? b.ay : -b.ay)} m/s² · tração = ${un(j.tensao || 0, 'N')}`,
            ],
        };
    }
    return null;
}

function formulasVoo(b) {
    const g = mundo.g, m = b.m, t = mundo.t, v = b.voo, tv = t - v.t0, v0 = Math.hypot(v.vx0, v.vy0);
    if (g < 1e-6) {
        const F = Math.hypot(b.fx, b.fy);
        if (F > 1e-9) return { titulo: 'Sem gravidade: 2ª lei', linhas: [`ΣF = ${un(F, 'N')} · ângulo ${num(ang(b.fx, b.fy))}°`, `!a = F/m = ${num(F)}/${num(m, 4)} = ${num(F / m)} m/s²`, `v = ${num(Math.hypot(b.vx, b.vy))} m/s · Ec = ${un(0.5 * m * (b.vx ** 2 + b.vy ** 2), 'J')}`] };
        return { titulo: 'Sem gravidade: MRU', linhas: ['1ª lei: ΣF = 0 → v constante', `v = ${num(Math.hypot(b.vx, b.vy))} m/s · θ = ${num(ang(b.vx, b.vy))}°`, `x = x₀ + v·t = ${num(v.x0)} + ${num(v.vx0)}·${num(tv)} = ${num(v.x0 + v.vx0 * tv)} m`] };
    }
    const vertical = Math.abs(v.vx0) < 0.05 * Math.max(v0, 0.1) + 0.02;
    if (vertical && v.vy0 > 0.05 && !v.apice) {
        const H = v.vy0 ** 2 / (2 * g);
        return {
            titulo: 'Lançamento vertical — subindo',
            linhas: [
                `!E = ½mv₀² = ½·${num(m, 4)}·${num(v.vy0)}² = ${un(0.5 * m * v.vy0 ** 2, 'J')}`,
                `!hₘₐₓ = v₀²/(2g) = ${num(v.vy0)}²/(2·${num(g)}) = ${num(H)} m`,
                `t_sub = v₀/g = ${num(v.vy0)}/${num(g)} = ${num(v.vy0 / g)} s`,
                `v = v₀ − g·t = ${num(v.vy0)} − ${num(g)}·${num(tv)} = ${num(v.vy0 - g * tv)} m/s`,
                `Ep(topo) = mghₘₐₓ = ${un(m * g * H, 'J')} (= E)`,
                `~agora: h = ${num(b.y - v.y0)} m · v = ${num(b.vy)} m/s`,
            ],
        };
    }
    const solo = soloAbaixo(mundo, b.x, b.y, b), folga = Number.isFinite(solo) ? baseDe(b) - solo : NaN;
    if (vertical) {
        const ini = v.apice || { t: v.t0, y: v.y0 }, v1 = v.apice ? 0 : Math.max(0, -v.vy0), tq = t - ini.t, dh = ini.y - b.y;
        const vAgora = Math.abs(b.vy), linhas = [`a = g = ${num(g)} m/s² (para baixo)`];
        linhas.push(v1 < 0.05 ? `!v = g·t = ${num(g)}·${num(tq)} = ${num(g * tq)} m/s` : `!v = v₀ + g·t = ${num(v1)} + ${num(g)}·${num(tq)} = ${num(v1 + g * tq)} m/s`);
        linhas.push(v1 < 0.05 ? `Δh = ½gt² = ½·${num(g)}·${num(tq)}² = ${num(0.5 * g * tq * tq)} m` : `Δh = v₀t + ½gt² = ${num(v1 * tq + 0.5 * g * tq * tq)} m`);
        linhas.push(`Ep → Ec: mgΔh = ${un(m * g * dh, 'J')} → ½mv² = ${un(0.5 * m * vAgora * vAgora, 'J')}`);
        if (Number.isFinite(folga)) {
            const Ht = dh + folga;
            linhas.push(v1 < 0.05 ? `!v_impacto = √(2gh) = √(2·${num(g)}·${num(Ht)}) = ${num(Math.sqrt(2 * g * Ht))} m/s`
                : `!v_impacto = √(v₀² + 2gh) = ${num(Math.sqrt(v1 * v1 + 2 * g * Ht))} m/s`);
        }
        if (v.apice) linhas.push(`~hₘₐₓ medida = ${num(v.apice.y - v.y0)} m (prevista ${num(v.vy0 ** 2 / (2 * g))} m)`);
        linhas.push(`~agora: v = ${num(vAgora)} m/s · caiu ${num(dh)} m`);
        return { titulo: v.apice ? 'Queda livre (depois do topo)' : 'Queda livre', linhas };
    }
    const th = ang(v.vx0, v.vy0), linhas = [];
    linhas.push(`vₓ = v₀cosθ = ${num(v0)}·cos${num(th)}° = ${num(v.vx0)} m/s (constante)`);
    linhas.push(`!vᵧ = v₀senθ − g·t = ${num(v.vy0)} − ${num(g)}·${num(tv)} = ${num(v.vy0 - g * tv)} m/s`);
    if (v.vy0 > 0.05) {
        linhas.push(`!hₘₐₓ = (v₀senθ)²/(2g) = ${num(v.vy0 ** 2 / (2 * g))} m`);
        linhas.push(`!A = v₀²·sen2θ/g = ${num(v0)}²·sen${num(2 * th)}°/${num(g)} = ${num(v0 * v0 * Math.sin(2 * th / GRAUS) / g)} m`);
    } else if (Number.isFinite(folga)) {
        const hq = Math.max(0, (v.y0 - b.y) + folga), tq = (v.vy0 + Math.sqrt(v.vy0 ** 2 + 2 * g * hq)) / g;
        linhas.push(`t_queda = √(2h/g) = √(2·${num(hq)}/${num(g)}) = ${num(tq)} s · A = vₓ·t = ${num(v.vx0 * tq)} m`);
    }
    linhas.push(`E = ½mv₀² = ${un(0.5 * m * v0 * v0, 'J')}`);
    linhas.push(`~agora: Δx = ${num(b.x - v.x0)} m · Δy = ${num(b.y - v.y0)} m · t = ${num(tv)} s`);
    return { titulo: Math.abs(th) < 1.5 ? 'Lançamento horizontal' : `Lançamento oblíquo · θ = ${num(th)}°`, linhas };
}

function formulasImpacto(b) {
    const i = b.impacto, g = mundo.g, m = b.m;
    const prev = Math.sqrt(Math.max(0, i.v0 * i.v0 + 2 * g * i.dh)), erro = prev > 0 ? Math.abs(i.v - prev) / prev * 100 : 0;
    const linhas = [i.v0 < 0.05 ? `v = √(2gh) = √(2·${num(g)}·${num(i.dh)}) = ${num(prev)} m/s` : `v = √(v₀² + 2gΔh) = √(${num(i.v0)}² + 2·${num(g)}·${num(i.dh)}) = ${num(prev)} m/s`,
        `!medido: v = ${num(i.v)} m/s (diferença ${num(erro, 2)}%)`,
        `Ec = ½mv² = ${un(0.5 * m * i.v * i.v, 'J')} · p = m·v = ${un(m * i.v, 'kg·m/s')}`];
    if (i.obliquo) linhas.push(`!alcance medido = ${num(i.dx)} m`);
    if (i.apice) linhas.push(`hₘₐₓ medida = ${num(i.apice.y - i.y0)} m · prevista v₀²/(2g) = ${num(i.vy0 ** 2 / (2 * g))} m`);
    if (mundo.ar) linhas.push('~com ar: valores reais menores que os ideais');
    return { titulo: 'Impacto', linhas };
}

function formulasContato(b, detalhado) {
    const c = contatoPrincipal(b); if (!c) return null;
    const g = mundo.g, m = b.m, mu = c.mu, v = Math.hypot(b.vx, b.vy);
    if (c.ny < 0.2) return detalhado ? { titulo: `Encostado em ${c.outro.nome}`, linhas: [`N = ${un(c.jn / DT, 'N')}`] } : null;
    const th = Math.acos(Math.min(1, c.ny)) * GRAUS;
    if (th > 1.5) {
        const s = Math.sin(th / GRAUS), co = Math.cos(th / GRAUS);
        let tx = c.ny, ty = -c.nx; if (ty > 0) { tx = -tx; ty = -ty; }
        const vt = b.vx * tx + b.vy * ty, at = b.ax * tx + b.ay * ty;
        const linhas = [
            `P∥ = mg·senθ = ${num(m, 4)}·${num(g)}·sen${num(th)}° = ${un(m * g * s, 'N')}`,
            `N = mg·cosθ = ${un(m * g * co, 'N')}`,
            `Fat = μN = ${num(mu)}·${num(m * g * co)} = ${un(mu * m * g * co, 'N')}`,
        ];
        if (b.forma === 'circulo' && mu >= Math.tan(th / GRAUS) / 3) linhas.push(`!rolando: a = ⅔·g·senθ = ${num(2 / 3 * g * s)} m/s²`);
        else if (Math.abs(vt) > 0.03) linhas.push(vt > 0 ? `!a = g(senθ − μcosθ) = ${num(g)}(${num(s)} − ${num(mu)}·${num(co)}) = ${num(g * (s - mu * co))} m/s²`
            : `!subindo: a = −g(senθ + μcosθ) = ${num(-g * (s + mu * co))} m/s²`);
        else linhas.push(Math.tan(th / GRAUS) <= mu ? `!repouso: tgθ = ${num(Math.tan(th / GRAUS))} ≤ μ → Fat = P∥` : `!tgθ = ${num(Math.tan(th / GRAUS))} > μ → vai deslizar`);
        linhas.push(`~medido: a = ${num(at)} m/s² · v = ${num(vt)} m/s`);
        return { titulo: `Plano inclinado · θ = ${num(th)}°`, linhas };
    }
    if (v > 0.03) {
        if (b.forma === 'circulo' && Math.abs(Math.abs(b.w * b.r) - Math.abs(b.vx)) < 0.15 * Math.abs(b.vx) + 0.02) {
            return { titulo: 'Rolando', linhas: [`v = ω·r = ${num(Math.abs(b.w))}·${num(b.r)} = ${num(Math.abs(b.w * b.r))} m/s`, `Ec = ½mv² + ½Iω² = ${un(0.5 * m * v * v + 0.5 * b.I * b.w * b.w, 'J')}`, '~rolamento ideal: quase sem perda'] };
        }
        if (mu > 1e-4) return {
            titulo: 'Atrito no plano',
            linhas: [
                `N = mg = ${num(m, 4)}·${num(g)} = ${un(m * g, 'N')}`,
                `!Fat = μN = ${num(mu)}·${num(m * g)} = ${un(mu * m * g, 'N')}`,
                `!a = −μg = −${num(mu)}·${num(g)} = −${num(mu * g)} m/s²`,
                `d = v²/(2μg) = ${num(v)}²/(2·${num(mu)}·${num(g)}) = ${num(v * v / (2 * mu * g))} m até parar`,
                `~medido: a = ${num(b.ax * Math.sign(b.vx || 1))} m/s² · v = ${num(v)} m/s`,
            ],
        };
        return { titulo: 'Sem atrito', linhas: ['1ª lei: ΣF = 0 → v constante', `!v = ${num(v)} m/s · p = mv = ${un(m * v, 'kg·m/s')}`, `Ec = ½mv² = ${un(0.5 * m * v * v, 'J')}`] };
    }
    if (!detalhado) return null;
    return { titulo: 'Em repouso', linhas: [`N = P = mg = ${num(m, 4)}·${num(g)} = ${un(m * g, 'N')}`, 'ΣF = 0 (1ª lei de Newton)', `Ep = mgy = ${un(m * g * b.y, 'J')} (ref. y = 0)`] };
}

function formulasForca(b) {
    const f = b.empurrao || b.forca, F = Math.hypot(f.fx, f.fy), m = b.m, g = mundo.g;
    const linhas = [`F = ${un(F, 'N')} · ângulo ${num(ang(f.fx, f.fy))}°`];
    const c = contatoPrincipal(b);
    if (c && c.ny > 0.95 && Math.abs(f.fx) > Math.abs(f.fy)) {
        const N = Math.max(0, m * g - f.fy), fat = c.mu * N;
        linhas.push(`Fat = μN = ${num(c.mu)}·${num(N)} = ${un(fat, 'N')}`);
        linhas.push(Math.abs(f.fx) > fat ? `!a = (F − Fat)/m = (${num(Math.abs(f.fx))} − ${num(fat)})/${num(m, 4)} = ${num((Math.abs(f.fx) - fat) / m)} m/s²` : '!F ≤ μN: o atrito segura (a = 0)');
    } else linhas.push(`!a = F/m = ${num(F)}/${num(m, 4)} = ${num(F / m)} m/s²` + (g > 0 ? ' (+ g para baixo)' : ''));
    linhas.push(`~medido: a = ${num(Math.hypot(b.ax, b.ay))} m/s²`);
    return { titulo: '2ª lei de Newton: F = m·a', linhas };
}

function extras(b, info) {
    const linhas = info ? info.linhas : [];
    if (b.q) {
        let melhor = null;
        for (const o of mundo.corpos) if (o !== b && o.q) { const r = Math.hypot(o.x - b.x, o.y - b.y); if (!melhor || r < melhor.r) melhor = { o, r }; }
        if (melhor) {
            const r = Math.max(0.05, melhor.r), qq = b.q * melhor.o.q, F = KC * Math.abs(qq) * 1e-12 / (r * r);
            linhas.push(`!Fₑ = k|q₁q₂|/r² = 8,99·10⁹·${num(Math.abs(qq))}·10⁻¹²/${num(r)}² = ${un(F, 'N')} (${qq > 0 ? 'repulsão' : 'atração'})`);
        }
    }
    if (mundo.ar && b.arrasto > 1e-6) {
        const D = TIPOS[b.tipo], k = 0.5 * RHO_AR * D.cd * D.area(b.p);
        linhas.push(`F_ar = ½ρC_dAv² = ${un(b.arrasto, 'N')}` + (mundo.g > 0 ? ` · v_t = √(2mg/(ρC_dA)) = ${num(Math.sqrt(b.m * mundo.g / k))} m/s` : ''));
    }
    if (!info && linhas.length) return { titulo: b.q ? 'Força elétrica (Coulomb)' : 'Resistência do ar', linhas };
    return info;
}

function formulas(b, detalhado) {
    if (!b.invM && !b.cinematico) {
        if (b.tipo === 'alvo' && b.acerto && mundo.t - b.acerto.t < 4) return { titulo: 'Alvo atingido!', linhas: [`por ${b.acerto.nome} a ${num(b.acerto.v)} m/s`].concat(b.acerto.dx != null ? [`alcance: ${num(b.acerto.dx)} m`] : []) };
        if (b.tipo === 'rampa' && detalhado) {
            const t = b.p.ang / GRAUS;
            return { titulo: `Rampa · θ = ${num(b.p.ang)}°`, linhas: [`tgθ = ${num(Math.tan(t))} (desliza se tgθ > μₑ)`, `bloco sem atrito: a = g·senθ = ${num(mundo.g * Math.sin(t))} m/s²`, `altura = base·tgθ = ${num(b.p.b * Math.tan(t))} m`] };
        }
        return null;
    }
    if (b.cinematico) return null;
    const t = mundo.t;
    if (mira && mira.b === b) return formulasMira(b, mira.vx, mira.vy);
    const col = [...colisoes].reverse().find((c) => (c.A === b || c.B === b) && t - c.t < 2.5);
    if (col) {
        const p1 = col.A.m * Math.hypot(col.va.x, col.va.y), p2 = col.B.m * Math.hypot(col.vb.x, col.vb.y);
        if ((p1 >= p2 ? col.A : col.B) === b || detalhado) return formulasColisao(col);
    }
    let info = null;
    const j = mundo.vinculos.find((j) => j.b === b.id || (j.tipo !== 'corda' && j.a === b.id));
    if (j) info = formulasVinculo(b, j);
    else if (b.empurrao || (b.forca && t < b.forca.ate)) info = formulasForca(b);
    else if (b.voo && b.noAr) info = formulasVoo(b);
    else if (b.impacto && t - b.impacto.t < 3) info = formulasImpacto(b);
    else if (b.contatos.length) info = formulasContato(b, detalhado);
    else if (b.voo && !b.noAr && mira === null) info = null;
    return extras(b, info);
}

/* ---------------- desenho ---------------- */
function corpoPath(b) {
    ctx.beginPath();
    if (b.forma === 'circulo') ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    else { b.verts.forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y))); ctx.closePath(); }
}

function hachura(x0, y0, x1, y1, passo, cor) {
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
    ctx.strokeStyle = cor; ctx.lineWidth = 1 / cam.s; ctx.beginPath();
    for (let x = x0 - (y1 - y0); x < x1; x += passo) { ctx.moveTo(x, y0); ctx.lineTo(x + (y1 - y0), y1); }
    ctx.stroke(); ctx.restore();
}

let rotulosNaTela = [];
function desenharCorpo(b) {
    const [sx, sy] = tela(b.x, b.y), px = 1 / cam.s;
    if (sx + b.raio * cam.s < -50 || sx - b.raio * cam.s > W + 50 || sy + b.raio * cam.s < -50 || sy - b.raio * cam.s > H + 50) return;
    ctx.save();
    ctx.translate(sx, sy); ctx.scale(cam.s, -cam.s); ctx.rotate(b.a);
    ctx.lineJoin = 'round';
    const T = b.tipo;
    if (T === 'carro') {
        corpoPath(b); ctx.fillStyle = b.cor; ctx.fill(); ctx.lineWidth = 1.5 * px; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke();
        const s = b.p.s, d = b.desl;
        ctx.translate(-d.x, -d.y);
        ctx.fillStyle = 'rgba(10,14,24,.75)';
        ctx.beginPath(); ctx.moveTo(-1.0 * s, 0.2 * s); ctx.lineTo(1.15 * s, 0.2 * s); ctx.lineTo(0.88 * s, 0.6 * s); ctx.lineTo(-1.0 * s, 0.6 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = b.cor; ctx.fillRect(0.02 * s, 0.2 * s, 0.07 * s, 0.4 * s);
        ctx.fillStyle = '#ffd166'; ctx.fillRect(1.95 * s, -0.25 * s, 0.15 * s, 0.18 * s);
        ctx.fillStyle = '#ff5d73'; ctx.fillRect(-2.1 * s, -0.25 * s, 0.1 * s, 0.18 * s);
        for (const wx of [-1.3, 1.3]) {
            ctx.beginPath(); ctx.arc(wx * s, -0.42 * s, 0.33 * s, 0, Math.PI * 2); ctx.fillStyle = '#16181f'; ctx.fill();
            ctx.beginPath(); ctx.arc(wx * s, -0.42 * s, 0.15 * s, 0, Math.PI * 2); ctx.fillStyle = '#a2a6b3'; ctx.fill();
        }
    } else if (T === 'pessoa') {
        const h = b.p.h;
        ctx.strokeStyle = '#d7dae3'; ctx.lineWidth = 0.05 * h; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -0.05 * h); ctx.lineTo(-0.08 * h, -0.48 * h); ctx.moveTo(0, -0.05 * h); ctx.lineTo(0.08 * h, -0.48 * h); ctx.stroke();
        ctx.fillStyle = b.cor; ctx.beginPath(); ctx.roundRect(-0.1 * h, -0.07 * h, 0.2 * h, 0.36 * h, 0.04 * h); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-0.09 * h, 0.25 * h); ctx.lineTo(-0.12 * h, 0.0); ctx.moveTo(0.09 * h, 0.25 * h); ctx.lineTo(0.12 * h, 0.0); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0.39 * h, 0.095 * h, 0, Math.PI * 2); ctx.fillStyle = '#f1c7a5'; ctx.fill();
    } else if (T === 'chao' || T === 'parede' || T === 'suporte') {
        corpoPath(b); ctx.fillStyle = b.cor; ctx.fill();
        const v = b.verts; hachura(v[0].x, v[0].y, v[2].x, v[2].y, 0.25, 'rgba(255,255,255,.07)');
        ctx.beginPath(); ctx.moveTo(v[3].x, v[3].y); ctx.lineTo(v[2].x, v[2].y); ctx.lineWidth = 2 * px; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke();
    } else if (T === 'rampa') {
        corpoPath(b); ctx.fillStyle = b.cor; ctx.fill(); ctx.lineWidth = 1.5 * px; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke();
    } else if (T === 'roldana') {
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fillStyle = '#2a2e3a'; ctx.fill(); ctx.lineWidth = 3 * px; ctx.strokeStyle = b.cor; ctx.stroke();
        ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.moveTo(Math.cos(a) * b.r, Math.sin(a) * b.r); ctx.lineTo(-Math.cos(a) * b.r, -Math.sin(a) * b.r); } ctx.lineWidth = 1.5 * px; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.18, 0, Math.PI * 2); ctx.fillStyle = b.cor; ctx.fill();
    } else if (T === 'alvo') {
        for (let i = 4; i >= 1; i--) { ctx.beginPath(); ctx.arc(0, 0, b.r * i / 4, 0, Math.PI * 2); ctx.fillStyle = i % 2 ? b.cor : '#f4f4f6'; ctx.globalAlpha = 0.85; ctx.fill(); }
        ctx.globalAlpha = 1;
    } else {
        corpoPath(b); ctx.fillStyle = b.cor; ctx.fill(); ctx.lineWidth = 1.5 * px; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke();
        if (T === 'caixa') {
            const v = b.verts; ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y); ctx.lineTo(v[2].x, v[2].y); ctx.moveTo(v[1].x, v[1].y); ctx.lineTo(v[3].x, v[3].y);
            ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.stroke();
        } else if (b.forma === 'circulo') {
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b.r, 0); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 2 * px; ctx.stroke();
        }
    }
    if (b.estatico && !TIPOS[T].estatico) { corpoPath(b); ctx.setLineDash([4 * px, 3 * px]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * px; ctx.stroke(); ctx.setLineDash([]); }
    if (sel === b || modoMover === b) { corpoPath(b); ctx.lineWidth = 3 * px; ctx.strokeStyle = '#8fb3ff'; ctx.stroke(); }
    ctx.restore();
    // rótulos em coordenadas de tela
    if (T === 'carga' && b.q) { ctx.fillStyle = '#0a0b0f'; ctx.font = `700 ${Math.max(10, b.r * cam.s)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.q > 0 ? '+' : '−', sx, sy + 1); }
    if (T === 'rampa' && b.p.ang) {
        // vértice agudo da base (o mais distante do lado alto)
        const v = b.wv; let ag = v[0], melhor = Infinity;
        for (const q of v) { const xx = b.p.esp ? -q.x : q.x; if (Math.abs(q.y - b.min.y) < 1e-6 && xx < melhor) { melhor = xx; ag = q; } }
        const [qx, qy] = tela(ag.x, ag.y), dir = b.p.esp ? -1 : 1, r = 34;
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.2; ctx.beginPath();
        const a0 = b.p.esp ? Math.PI : 0, a1 = b.p.esp ? Math.PI + b.p.ang / GRAUS : -b.p.ang / GRAUS;
        ctx.arc(qx, qy, r, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
        ctx.fillStyle = '#e6e7eb'; ctx.font = '12px "JetBrains Mono", monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(`θ = ${num(b.p.ang)}°`, qx + dir * (r + 6) - (dir < 0 ? 56 : 0), qy - 10);
    }
    if (b.det?.subtitulo || (b.nome && b.nome !== TIPOS[T].nome && T !== 'chao')) {
        ctx.fillStyle = 'rgba(230,231,235,.75)'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const [, by] = tela(b.x, b.min.y);
        const texto = b.det?.subtitulo || b.nome, tw = ctx.measureText(texto).width, ty = Math.min(by + 4, H - 16);
        // nomes de corpos encostados não se sobrepõem: o que bateria em outro rótulo fica oculto
        const bate = rotulosNaTela.some((r) => Math.abs(r.x - sx) < (r.w + tw) / 2 + 4 && Math.abs(r.y - ty) < 13);
        if (by < H - 4 && !bate) { ctx.fillText(texto, sx, ty); rotulosNaTela.push({ x: sx, y: ty, w: tw }); }
    }
}

function seta(x0, y0, x1, y1, cor, rotulo) {
    const d = Math.hypot(x1 - x0, y1 - y0); if (d < 3) return;
    const ux = (x1 - x0) / d, uy = (y1 - y0) / d, c = Math.min(10, d * 0.4);
    ctx.strokeStyle = cor; ctx.fillStyle = cor; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * c * 0.8, y1 - uy * c * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - ux * c - uy * c * 0.5, y1 - uy * c + ux * c * 0.5); ctx.lineTo(x1 - ux * c + uy * c * 0.5, y1 - uy * c - ux * c * 0.5); ctx.closePath(); ctx.fill();
    if (rotulo) { ctx.font = '600 11px "JetBrains Mono", monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(rotulo, x1 + 5, y1); }
}

function desenharVinculos() {
    for (const j of mundo.vinculos) {
        const B = mundo.corpo(j.b); if (!B) continue;
        const ativo = sel === j;
        if (j.tipo === 'roldana') {
            const R = mundo.corpo(j.roda), A = mundo.corpo(j.a); if (!R || !A) continue;
            const [tl, tr] = tangentes(R);
            ctx.strokeStyle = ativo ? '#8fb3ff' : '#d7dae3'; ctx.lineWidth = ativo ? 2.5 : 1.5;
            ctx.beginPath(); ctx.moveTo(...tela(A.x, A.y)); ctx.lineTo(...tela(tl.x, tl.y));
            const [cx, cy] = tela(R.x, R.y); ctx.arc(cx, cy, R.r * cam.s, Math.PI, 0);
            ctx.lineTo(...tela(B.x, B.y)); ctx.stroke();
            continue;
        }
        const A = mundo.corpo(j.a); if (!A) continue;
        const pa = pontoMundo(A, j.pa), pb = pontoMundo(B, j.pb), [x0, y0] = tela(pa.x, pa.y), [x1, y1] = tela(pb.x, pb.y);
        ctx.strokeStyle = ativo ? '#8fb3ff' : '#d7dae3'; ctx.lineWidth = ativo ? 2.5 : 1.5;
        if (j.tipo === 'corda') { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
        else {
            const d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d, n = 14, larg = Math.max(5, Math.min(12, 0.12 * cam.s)), ponta = Math.min(10, d * 0.1);
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + ux * ponta, y0 + uy * ponta);
            for (let i = 0; i <= n; i++) {
                const t = ponta + (d - 2 * ponta) * i / n, lado = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * larg;
                ctx.lineTo(x0 + ux * t - uy * lado, y0 + uy * t + ux * lado);
            }
            ctx.lineTo(x1, y1); ctx.stroke();
        }
        ctx.fillStyle = '#d7dae3'; ctx.beginPath(); ctx.arc(x0, y0, 3, 0, Math.PI * 2); ctx.fill();
    }
}

function passoGrade() {
    const alvo = 70 / cam.s, e = Math.floor(Math.log10(alvo)), base = 10 ** e;
    for (const m of [1, 2, 5, 10]) if (m * base >= alvo) return m * base;
    return 10 * base;
}

function desenharGrade() {
    const p = passoGrade(), [x0, y1] = doMundo(0, 0), [x1, y0] = doMundo(W, H);
    ctx.lineWidth = 1;
    const sub = p / 5;
    if (sub * cam.s > 9) {
        ctx.strokeStyle = 'rgba(255,255,255,.025)'; ctx.beginPath();
        for (let x = Math.floor(x0 / sub) * sub; x <= x1; x += sub) { const [sx] = tela(x, 0); ctx.moveTo(Math.round(sx) + 0.5, 0); ctx.lineTo(Math.round(sx) + 0.5, H); }
        for (let y = Math.floor(y0 / sub) * sub; y <= y1; y += sub) { const [, sy] = tela(0, y); ctx.moveTo(0, Math.round(sy) + 0.5); ctx.lineTo(W, Math.round(sy) + 0.5); }
        ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.beginPath();
    for (let x = Math.floor(x0 / p) * p; x <= x1; x += p) { const [sx] = tela(x, 0); ctx.moveTo(Math.round(sx) + 0.5, 0); ctx.lineTo(Math.round(sx) + 0.5, H); }
    for (let y = Math.floor(y0 / p) * p; y <= y1; y += p) { const [, sy] = tela(0, y); ctx.moveTo(0, Math.round(sy) + 0.5); ctx.lineTo(W, Math.round(sy) + 0.5); }
    ctx.stroke();
    // eixo y = 0
    const [, s0] = tela(0, 0); ctx.strokeStyle = 'rgba(143,179,255,.25)'; ctx.beginPath(); ctx.moveTo(0, s0); ctx.lineTo(W, s0); ctx.stroke();
}

function desenharReguas() {
    const p = passoGrade(), [x0, y1] = doMundo(0, 0), [x1, y0] = doMundo(W, H);
    ctx.font = '10px "JetBrains Mono", monospace'; ctx.fillStyle = 'rgba(162,166,179,.8)';
    ctx.fillStyle = 'rgba(10,11,15,.7)'; ctx.fillRect(0, 0, 44, H); ctx.fillRect(0, H - 18, W, 18);
    ctx.fillStyle = 'rgba(162,166,179,.85)'; ctx.strokeStyle = 'rgba(162,166,179,.5)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    for (let x = Math.ceil(x0 / p) * p; x <= x1; x += p) { const [sx] = tela(x, 0); if (sx < 50) continue; ctx.fillText(num(x, 4), sx, H - 3); ctx.beginPath(); ctx.moveTo(sx, H - 18); ctx.lineTo(sx, H - 14); ctx.stroke(); }
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let y = Math.ceil(y0 / p) * p; y <= y1; y += p) { const [, sy] = tela(0, y); if (sy > H - 24) continue; ctx.fillText(num(y, 4), 40, sy); }
    ctx.textAlign = 'left'; ctx.fillText('m', 4, 10);
    // barra de escala
    const L = p * cam.s, bx = W - L - 24, by = H - 34;
    ctx.fillStyle = 'rgba(10,11,15,.75)'; ctx.fillRect(bx - 8, by - 16, L + 16, 26);
    ctx.strokeStyle = '#e6e7eb'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx, by - 4); ctx.lineTo(bx, by + 4); ctx.moveTo(bx, by); ctx.lineTo(bx + L, by); ctx.moveTo(bx + L, by - 4); ctx.lineTo(bx + L, by + 4); ctx.stroke();
    ctx.fillStyle = '#e6e7eb'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(`${num(p, 4)} m`, bx + L / 2, by - 4);
}

function balao(b, info, ocupados, doca = false) {
    const linhas = info.linhas;
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    let w = ctx.measureText(info.titulo).width;
    ctx.font = '11.5px "JetBrains Mono", Consolas, monospace';
    for (const l of linhas) w = Math.max(w, ctx.measureText(l.replace(/^[!~]/, '')).width);
    w += 20; const h = 26 + linhas.length * 16;
    const [sx, sy] = tela(b.x, b.y), [rx, ry] = tela(b.max.x, b.max.y), [lx] = tela(b.min.x, 0);
    let x = rx + 16, y = ry - h - 6;
    if (x + w > W - 8) x = lx - w - 16;
    if (x < 50) x = Math.min(W - w - 8, Math.max(50, sx - w / 2));
    y = Math.max(topoUI + 6, Math.min(H - h - 26, y));
    if (doca) {
        // balões secundários ficam empilhados na lateral direita, longe da cena
        x = W - w - 12;
        y = topoUI + 6;
        for (const o of ocupados) if (o.doca) y = Math.max(y, o.y + o.h + 8);
        if (y + h > H - 20) return false;
    }
    for (let k = 0; k < 12 && !doca; k++) {
        const bate = ocupados.find((o) => x < o.x + o.w + 6 && x + w + 6 > o.x && y < o.y + o.h + 6 && y + h + 6 > o.y);
        if (!bate) break;
        y = bate.y + bate.h + 8;
        if (y + h > H - 20) { y = topoUI + 6; x = Math.max(50, bate.x - w - 10); }
    }
    ocupados.push({ x, y, w, h, doca });
    ctx.strokeStyle = b.cor; ctx.globalAlpha = 0.6; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(Math.max(x, Math.min(x + w, sx)), Math.max(y, Math.min(y + h, sy))); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(12,13,18,.92)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = b.cor; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = b.cor; ctx.fillRect(x, y + 8, 3, h - 16);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '600 12px Inter, system-ui, sans-serif'; ctx.fillStyle = '#e6e7eb'; ctx.fillText(info.titulo, x + 11, y + 7);
    ctx.font = '11.5px "JetBrains Mono", Consolas, monospace';
    linhas.forEach((l, i) => {
        ctx.fillStyle = l[0] === '!' ? '#7ee8d2' : l[0] === '~' ? '#8a8fa0' : '#c9ccd6';
        ctx.fillText(l.replace(/^[!~]/, ''), x + 11, y + 25 + i * 16);
    });
}

function trajetoriaPrevista(b, vx, vy) {
    const g = mundo.g; if (g <= 0) return;
    const dBase = b.y - baseDe(b);
    ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(126,232,210,.7)'; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(...tela(b.x, b.y));
    let topo = null;
    for (let t = 0.02; t < 40; t += 0.02) {
        const x = b.x + vx * t, y = b.y + vy * t - 0.5 * g * t * t;
        if (!topo && vy - g * t <= 0 && vy > 0) topo = [x, y];
        ctx.lineTo(...tela(x, y));
        if (vy - g * t < 0) { const s = soloAbaixo(mundo, x, y + 0.01, b); if (Number.isFinite(s) && y - dBase <= s) break; if (y < -200) break; }
    }
    ctx.stroke(); ctx.setLineDash([]);
    if (topo) {
        const [tx, ty] = tela(...topo);
        ctx.strokeStyle = 'rgba(126,232,210,.5)'; ctx.beginPath(); ctx.moveTo(tx - 30, ty); ctx.lineTo(tx + 30, ty); ctx.stroke();
        ctx.fillStyle = '#7ee8d2'; ctx.font = '11px "JetBrains Mono", monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillText(`hₘₐₓ = ${num(vy * vy / (2 * g))} m`, tx + 34, ty + 5);
    }
}

function desenhar() {
    const tp = document.querySelector('.fis-topo');
    topoUI = tp ? tp.getBoundingClientRect().bottom - palco.getBoundingClientRect().top : 0;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#0a0c12'; ctx.fillRect(0, 0, W, H);
    rotulosNaTela = [];
    if (opc.grade) desenharGrade();
    if (opc.rastro) for (const b of mundo.corpos) {
        if (b.rastro.length < 2) continue;
        ctx.strokeStyle = b.cor; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5; ctx.beginPath();
        b.rastro.forEach((p, i) => { const [x, y] = tela(p.x, p.y); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.lineTo(...tela(b.x, b.y)); ctx.stroke(); ctx.globalAlpha = 1;
        if (b.voo?.apice) { const [x, y] = tela(b.voo.apice.x, b.voo.apice.y); ctx.fillStyle = b.cor; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
    }
    for (const b of mundo.corpos) if (!b.invM) desenharCorpo(b);
    desenharVinculos();
    for (const b of mundo.corpos) if (b.invM) desenharCorpo(b);
    if (opc.vetores) for (const b of mundo.corpos) {
        if (!b.invM) continue;
        const [sx, sy] = tela(b.x, b.y), v = Math.hypot(b.vx, b.vy), a = Math.hypot(b.ax, b.ay);
        if (v > 0.05) { const k = Math.min(160, v * 6) / v; seta(sx, sy, sx + b.vx * k, sy - b.vy * k, COR_V, `v ${num(v)} m/s`); }
        if (a > 0.1 && rodando) { const k = Math.min(110, a * 5) / a; seta(sx, sy, sx + b.ax * k, sy - b.ay * k, COR_A, `a ${num(a)} m/s²`); }
        const f = b.empurrao || (b.forca && mundo.t < b.forca.ate ? b.forca : null);
        if (f) { const F = Math.hypot(f.fx, f.fy), k = Math.min(140, 40 + Math.log10(1 + F) * 25) / F; seta(sx - f.fx * k, sy + f.fy * k, sx, sy, COR_F, ''); }
    }
    if (mira) {
        const b = mira.b, [sx, sy] = tela(b.x, b.y);
        trajetoriaPrevista(b, mira.vx, mira.vy);
        ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(mira.mx, mira.my); ctx.stroke(); ctx.setLineDash([]);
        seta(sx, sy, sx + (sx - mira.mx), sy + (sy - mira.my), COR_V, `v₀ = ${num(Math.hypot(mira.vx, mira.vy))} m/s · ${num(ang(mira.vx, mira.vy))}°`);
    }
    if (arraste?.empurrar) {
        const b = arraste.b, [sx, sy] = tela(b.x, b.y);
        seta(sx, sy, arraste.sx, arraste.sy, COR_F, `F = ${un(Math.hypot(b.empurrao?.fx || 0, b.empurrao?.fy || 0), 'N')}`);
    }
    // balões de fórmulas
    if (opc.formulas !== 'nenhuma') {
        const ocupados = [], lista = [], vistos = new Set();
        const cand = opc.formulas === 'sel' ? [sel].filter((b) => b && !ehVinc(b)) : [sel && !ehVinc(sel) ? sel : null, ...mundo.corpos.filter((b) => b !== sel)].filter(Boolean);
        let colisoesNaTela = 0;
        for (const b of cand) {
            if (lista.length >= 3) break;
            const principal = b === sel || (mira && mira.b === b);
            let info = formulas(b, principal);
            if (!info || !info.linhas.length) continue;
            // não repete o mesmo tipo de balão (ex.: pêndulo de Newton com várias esferas iguais)
            const tipo = info.titulo.split(/[:·]/)[0].trim();
            const ehColisao = info.titulo.startsWith('Colisão');
            if (!principal) {
                if (vistos.has(tipo)) continue;
                if (ehColisao && colisoesNaTela >= 1) continue;
                // versão compacta: sem as linhas de rodapé, no máximo 4 linhas
                info = { titulo: info.titulo, linhas: info.linhas.filter((l) => l[0] !== '~').slice(0, 4) };
            }
            vistos.add(tipo);
            if (ehColisao) colisoesNaTela++;
            if (window.artificeAprender?.ativo()) info = window.artificeAprender.simplificar(info);
            lista.push([b, info, principal]);
        }
        // o balão principal fica junto do corpo; os demais vão para a lateral direita
        lista.forEach(([b, info, principal], k) => balao(b, info, ocupados, k > 0 || (!principal && lista.length > 1)));
    }
    desenharReguas();
    preencher?.desenhar(ctx);
    $('fis-t').textContent = `t = ${num(mundo.t, 4)} s`;
}

/* ---------------- interação ---------------- */
function acharEm(sx, sy) {
    const [x, y] = doMundo(sx, sy), folga = 4 / cam.s;
    for (let i = mundo.corpos.length - 1; i >= 0; i--) { const b = mundo.corpos[i]; if (b.invM && contem(b, x, y, folga)) return b; }
    for (const j of mundo.vinculos) {
        const B = mundo.corpo(j.b), A = mundo.corpo(j.tipo === 'roldana' ? j.a : j.a); if (!A || !B) continue;
        const pa = j.tipo === 'roldana' ? tangentes(mundo.corpo(j.roda) || A)[1] : pontoMundo(A, j.pa), pb = j.tipo === 'roldana' ? { x: B.x, y: B.y } : pontoMundo(B, j.pb);
        const ex = pb.x - pa.x, ey = pb.y - pa.y, t = Math.max(0, Math.min(1, ((x - pa.x) * ex + (y - pa.y) * ey) / (ex * ex + ey * ey || 1)));
        if (Math.hypot(x - pa.x - t * ex, y - pa.y - t * ey) < 6 / cam.s && t > 0.05 && t < 0.95) return j;
    }
    for (let i = mundo.corpos.length - 1; i >= 0; i--) { const b = mundo.corpos[i]; if (!b.invM && contem(b, x, y, folga)) return b; }
    return null;
}

function cordaFixa(b) {
    const j = mundo.vinculos.find((j) => j.tipo === 'corda' && j.b === b.id);
    if (!j) return null;
    const A = mundo.corpo(j.a); return A && !A.invM ? { j, p: pontoMundo(A, j.pa) } : null;
}

function moverPara(b, x, y) {
    const c = cordaFixa(b);
    if (c) { const dx = x - c.p.x, dy = y - c.p.y, d = Math.hypot(dx, dy) || 1; x = c.p.x + dx / d * c.j.L; y = c.p.y + dy / d * c.j.L; }
    b.x = x; b.y = y; atualizar(b);
    for (const j of mundo.vinculos) if (j.tipo === 'roldana' && (j.a === b.id || j.b === b.id)) {
        const R = mundo.corpo(j.roda), A = mundo.corpo(j.a), B = mundo.corpo(j.b); if (!R || !A || !B) continue;
        const [tl, tr] = tangentes(R); j.L = Math.hypot(A.x - tl.x, A.y - tl.y) + Math.hypot(B.x - tr.x, B.y - tr.y);
    }
}

canvas.addEventListener('pointerdown', (e) => {
    canvas.focus({ preventScroll: true });
    const [sx, sy] = evPos(e);
    if (e.button === 1 || (e.button === 0 && e.shiftKey && !ferramentaEspecial(e))) { pan = { sx, sy, cx: cam.x, cy: cam.y }; canvas.setPointerCapture(e.pointerId); e.preventDefault(); return; }
    if (e.button !== 0) return;
    if (modoMover) { modoMover = null; mudou(); return; }
    const o = acharEm(sx, sy);
    if (preencher?.clicar(e, o)) return; // modo preencher: clicar num elemento pergunta sobre ele (no soltar)
    canvas.setPointerCapture(e.pointerId);
    const ferr = e.ctrlKey || e.altKey ? 'lancar' : ferramenta;
    if (o && !ehVinc(o)) {
        const [wx, wy] = doMundo(sx, sy);
        if ((ferr === 'lancar') && o.invM) { arraste = { b: o, sx0: sx, sy0: sy, lancar: true, moveu: false }; return; }
        if (ferr === 'empurrar' && o.invM) { arraste = { b: o, sx0: sx, sy0: sy, sx, sy, empurrar: true, moveu: false }; return; }
        arraste = { b: o, sx0: sx, sy0: sy, dx: o.x - wx, dy: o.y - wy, mover: !somenteLeitura, moveu: false };
        return;
    }
    arraste = { vazio: true, sx0: sx, sy0: sy, cx: cam.x, cy: cam.y, alvo: o, moveu: false };
});
function ferramentaEspecial() { return false; }

canvas.addEventListener('pointermove', (e) => {
    const [sx, sy] = evPos(e);
    if (pan) { cam.x = pan.cx - (sx - pan.sx) / cam.s; cam.y = pan.cy + (sy - pan.sy) / cam.s; cam.ancora = null; cam.voar = null; seguir = null; return; }
    if (modoMover) { const [x, y] = doMundo(sx, sy); moverPara(modoMover, x, y); return; }
    if (!arraste) { const o = acharEm(sx, sy); canvas.style.cursor = o ? (ferramenta === 'mover' ? 'grab' : 'crosshair') : 'default'; return; }
    const d = Math.hypot(sx - arraste.sx0, sy - arraste.sy0);
    if (d > 4) arraste.moveu = true;
    if (!arraste.moveu) return;
    const b = arraste.b;
    if (arraste.vazio) { cam.x = arraste.cx - (sx - arraste.sx0) / cam.s; cam.y = arraste.cy + (sy - arraste.sy0) / cam.s; cam.ancora = null; cam.voar = null; seguir = null; return; }
    if (arraste.lancar) {
        // estilingue: 0,12 m/s por pixel puxado; ângulo em graus inteiros (gruda em 0/90/180 a menos de 3°)
        const dx = arraste.sx0 - sx, dy = sy - arraste.sy0, k = 0.12;
        const v = Math.round(Math.hypot(dx, dy) * k * 10) / 10;
        let a = Math.round(Math.atan2(dy, dx) * GRAUS);
        for (const s of [0, 90, 180, -90, -180]) if (Math.abs(a - s) <= 3) a = s;
        const [bx, by] = tela(b.x, b.y);
        mira = { b, mx: bx - dx, my: by + dy, vx: v * Math.cos(a / GRAUS), vy: v * Math.sin(a / GRAUS) };
        return;
    }
    if (arraste.empurrar) {
        const [bx, by] = tela(b.x, b.y); arraste.sx = sx; arraste.sy = sy;
        const k = 0.06 * b.m; // N por pixel (≈ 0,06 m/s² por pixel)
        b.empurrao = { fx: (sx - bx) * k, fy: -(sy - by) * k };
        if (!rodando) play(true);
        return;
    }
    if (arraste.mover) {
        const [x, y] = doMundo(sx, sy), tx = x + arraste.dx, ty = y + arraste.dy;
        if (rodando && b.invM) { b.cinematico = b.cinematico || { vx: 0, vy: 0 }; arraste.tx = tx; arraste.ty = ty; b.voo = null; }
        else moverPara(b, tx, ty);
        canvas.style.cursor = 'grabbing';
    }
});

function soltar(e) {
    if (pan) { pan = null; return; }
    if (preencher?.soltar(e)) return;
    const a = arraste; arraste = null;
    if (!a) return;
    const [sx, sy] = evPos(e);
    if (!a.moveu) {
        mira = null;
        if (a.b) { delete a.b.empurrao; selecionar(a.b); abrirFicha(a.b, e.clientX, e.clientY); }
        else if (a.alvo) { selecionar(a.alvo); fecharFicha(); }
        else { selecionar(null); fecharFicha(); }
        return;
    }
    const b = a.b;
    if (a.lancar && mira) {
        const { vx, vy } = mira; mira = null;
        if (Math.hypot(vx, vy) > 0.1) { selecionar(b); lancar(b, vx, vy); }
        return;
    }
    if (a.empurrar) { delete b.empurrao; rebase(); return; }
    if (a.mover && b) {
        if (b.cinematico) {
            b.cinematico = null;
            const v = Math.hypot(b.vx, b.vy); if (v > 25) { b.vx *= 25 / v; b.vy *= 25 / v; }
            rebase();
        } else { b.vx = b.vx || 0; mudou(); if (!somenteLeitura) play(true); }
        selecionar(b);
    }
    void sx; void sy;
}
canvas.addEventListener('pointerup', soltar);
canvas.addEventListener('pointercancel', () => { if (arraste?.b) { delete arraste.b.empurrao; if (arraste.b.cinematico) arraste.b.cinematico = null; } arraste = null; pan = null; mira = null; });
canvas.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });

document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable]') || document.querySelector('.janela-fundo')) return;
    const k = e.key.toLowerCase();
    if (e.key === ' ') { e.preventDefault(); play(); }
    else if (e.key === 'Escape') { modoMover = null; mira = null; seguir = null; }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !somenteLeitura) { e.preventDefault(); excluir(sel); }
    else if ((e.ctrlKey || e.metaKey) && k === 'd' && sel && !ehVinc(sel) && !somenteLeitura) { e.preventDefault(); duplicar(sel); }
    else if ((e.ctrlKey || e.metaKey) && k === 'c' && sel && !ehVinc(sel)) { clipe = serializar(sel); aviso('Copiado.'); }
    else if ((e.ctrlKey || e.metaKey) && k === 'v' && clipe && !somenteLeitura) { colar(cam.x, cam.y); }
    else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (k === 'f') enquadrar();
        else if (k === 'm' && !somenteLeitura) definirFerramenta('mover');
        else if (k === 'l') definirFerramenta('lancar');
        else if (k === 'e') definirFerramenta('empurrar');
        else if (k === 'r') reiniciar();
        else if (k === '.') passoUnico();
    }
});

function colar(x, y) {
    if (!clipe) return;
    const s = { ...structuredClone(clipe), x, y }; delete s.id;
    const b = adicionar(s); apoiar(b); selecionar(b); mudou();
}

function definirFerramenta(f) {
    if (somenteLeitura && f === 'mover') f = 'lancar';
    ferramenta = f;
    document.querySelectorAll('[data-ferramenta]').forEach((b) => b.classList.toggle('ativo', b.dataset.ferramenta === f));
}

/* ---------------- menu de contexto ---------------- */
async function definirVelocidade(b) {
    const v = Math.hypot(b.vx, b.vy);
    const r = await pedirTexto({ titulo: 'Definir velocidade', rotulo: 'Módulo (m/s) e ângulo (graus, 90 = para cima). Ex.: 20 90', valor: `${num(v)} ${num(v > 0.01 ? ang(b.vx, b.vy) : 90)}` });
    if (r === null) return;
    const [m, a] = r.replace(/,/g, '.').match(/-?\d+(\.\d+)?/g)?.map(Number) || [];
    if (!Number.isFinite(m)) return aviso('Escreva o módulo e o ângulo, ex.: 20 90', 'erro');
    const t = (Number.isFinite(a) ? a : 90) / GRAUS;
    if (b.estatico) { b.estatico = false; massa(b); }
    lancar(b, m * Math.cos(t), m * Math.sin(t));
}
async function aplicarForca(b) {
    const r = await pedirTexto({ titulo: 'Aplicar força', rotulo: 'Força (N), ângulo (graus) e duração (s). Ex.: 500 0 2', valor: `${num(b.m * 5, 3)} 0 2` });
    if (r === null) return;
    const [F, a, d] = r.replace(/,/g, '.').match(/-?\d+(\.\d+)?/g)?.map(Number) || [];
    if (!Number.isFinite(F)) return aviso('Escreva força, ângulo e duração, ex.: 500 0 2', 'erro');
    const t = (Number.isFinite(a) ? a : 0) / GRAUS;
    b.forca = { fx: F * Math.cos(t), fy: F * Math.sin(t), ate: mundo.t + (Number.isFinite(d) ? d : 1) };
    if (!rodando) play(true);
    aviso(`Força de ${un(F, 'N')} aplicada por ${num(Number.isFinite(d) ? d : 1)} s.`);
}

async function detalhar(o) {
    const d = await pedirDetalhes({ titulo: 'Detalhes · ' + o.nome, nome: o.det?.nome || o.nome, subtitulo: o.det?.subtitulo || '', nota: o.det?.nota || '', campos: o.det?.campos || [] });
    if (!d) return;
    o.det = d; if (d.nome) o.nome = d.nome;
    mudou(); montarEditor();
}
async function renomear(o) {
    const n = await pedirTexto({ titulo: 'Nome / título', valor: o.nome, rotulo: 'Nome mostrado no objeto' });
    if (n === null || !n) return;
    o.nome = n; if (o.det) o.det.nome = n;
    mudou(); montarEditor();
}
async function colorir(b) {
    const c = await pedirCor(b.cor); if (!c) return;
    b.cor = c; mudou(); montarEditor();
}

function itensCriar(x, y) {
    return BIBLIOTECA.map(([t, n]) => ({ rotulo: n, cor: TIPOS[t]?.cor, acao: () => criar(t, x, y) }));
}

menuContexto(canvas, (e) => {
    const [sx, sy] = evPos(e), [x, y] = doMundo(sx, sy), o = acharEm(sx, sy);
    arraste = null; pan = null;
    if (preencher?.ativo()) {
        return [{ titulo: 'Modo preencher' }, { rotulo: 'Perguntar sobre este elemento', desativado: !o, acao: () => preencher.perguntar(o) },
            { rotulo: 'Enquadrar', atalho: 'F', acao: enquadrar }, '-', { rotulo: 'Sair do modo preencher', acao: () => preencher.sair() }];
    }
    if (o && ehVinc(o)) {
        selecionar(o);
        return [{ titulo: o.nome }, { rotulo: 'Detalhar…', acao: () => detalhar(o), desativado: somenteLeitura }, { rotulo: 'Renomear…', acao: () => renomear(o), desativado: somenteLeitura },
            '-', { rotulo: 'Excluir', perigo: true, acao: () => excluir(o), desativado: somenteLeitura }];
    }
    if (o) {
        selecionar(o);
        const ro = somenteLeitura;
        return [
            { titulo: o.nome },
            { rotulo: 'Ver ficha', acao: () => abrirFicha(o, e.clientX, e.clientY) },
            ro ? null : { rotulo: 'Detalhar…', acao: () => detalhar(o) },
            ro ? null : { rotulo: 'Renomear / título…', atalho: 'F2', acao: () => renomear(o) },
            ro ? null : { rotulo: 'Colorir', itens: [...PALETA.map((c) => ({ rotulo: c, cor: c, acao: () => { o.cor = c; mudou(); montarEditor(); } })), '-', { rotulo: 'Personalizada…', acao: () => colorir(o) }] },
            ro ? null : { rotulo: 'Aumentar 25%', acao: () => escalar(o, 1.25) },
            ro ? null : { rotulo: 'Reduzir 20%', acao: () => escalar(o, 0.8) },
            ro ? null : { rotulo: 'Mover (clique para soltar)', acao: () => { modoMover = o; aviso('Mova o mouse e clique para soltar.'); } },
            '-',
            o.invM || !TIPOS[o.tipo].estatico ? { rotulo: 'Definir velocidade…', acao: () => definirVelocidade(o) } : null,
            o.invM ? { rotulo: 'Aplicar força…', acao: () => aplicarForca(o) } : null,
            ro || TIPOS[o.tipo].estatico ? null : { rotulo: o.estatico ? 'Soltar (dinâmico)' : 'Fixar (estático)', acao: () => { o.estatico = !o.estatico; o.vx = o.vy = o.w = 0; massa(o); mudou(); montarEditor(); } },
            ro ? null : { rotulo: 'Duplicar', atalho: 'Ctrl+D', acao: () => duplicar(o) },
            { rotulo: 'Copiar', atalho: 'Ctrl+C', acao: () => { clipe = serializar(o); aviso('Copiado.'); } },
            { rotulo: seguir === o ? 'Parar de seguir' : 'Seguir com a câmera', acao: () => { seguir = seguir === o ? null : o; } },
            '-',
            ro ? null : { rotulo: 'Excluir', atalho: 'Del', perigo: true, acao: () => excluir(o) },
        ];
    }
    return [
        somenteLeitura ? null : { rotulo: 'Criar aqui', itens: itensCriar(x, y) },
        somenteLeitura ? null : { rotulo: 'Colar', atalho: 'Ctrl+V', desativado: !clipe, acao: () => colar(x, y) },
        '-',
        { rotulo: 'Enquadrar', atalho: 'F', acao: enquadrar },
        { rotulo: rodando ? 'Pausar' : 'Play', atalho: 'Espaço', acao: () => play() },
        { rotulo: 'Voltar ao início', atalho: 'R', acao: reiniciar, desativado: !snapshot },
        { rotulo: 'Modo preencher', atalho: 'elementos', acao: () => preencher.iniciar() },
    ];
});

/* ---------------- ficha ---------------- */
function abrirFicha(o, x, y) {
    if (ehVinc(o)) {
        const linhas = [['Tipo', o.tipo]];
        if (o.k) linhas.push(['k', `${num(o.k)} N/m`], ['L₀', `${num(o.L0)} m`]);
        if (o.L) linhas.push(['L', `${num(o.L)} m`]);
        if (o.Tmed) linhas.push(['T medido', `${num(o.Tmed)} s`]);
        for (const c of o.det?.campos || []) linhas.push([c.chave, c.valor]);
        mostrarFicha(x, y, { titulo: o.nome, subtitulo: o.det?.subtitulo || 'vínculo', linhas, texto: o.det?.nota || '' });
        return;
    }
    const b = o, g = mundo.g, v = Math.hypot(b.vx, b.vy), linhas = [['Tipo', TIPOS[b.tipo].nome + (b.estatico ? ' (fixo)' : '')]];
    if (b.invM) {
        linhas.push(['Massa', `${num(b.m, 4)} kg`], ['Peso P = mg', un(b.m * g, 'N')], ['Posição', `x = ${num(b.x)} m · y = ${num(b.y)} m`],
            ['Velocidade', `${num(v)} m/s · ${num(v > 1e-3 ? ang(b.vx, b.vy) : 0)}°`], ['Aceleração', `${num(Math.hypot(b.ax, b.ay))} m/s²`],
            ['Ec = ½mv²', un(0.5 * b.m * v * v, 'J')], ['Ep = mgy', un(b.m * g * b.y, 'J')], ['p = mv', un(b.m * v, 'kg·m/s')],
            ['Restituição e', num(b.e)], ['Atrito μ', num(b.mu)]);
        if (b.q) linhas.push(['Carga q', `${num(b.q)} μC`]);
    } else {
        linhas.push(['Posição', `x = ${num(b.x)} m · y = ${num(b.y)} m`], ['Atrito μ', num(b.mu)]);
        if (b.tipo === 'rampa') linhas.push(['Ângulo θ', `${num(b.p.ang)}°`], ['Base', `${num(b.p.b)} m`], ['Altura', `${num(b.p.b * Math.tan(b.p.ang / GRAUS))} m`]);
    }
    for (const c of b.det?.campos || []) linhas.push([c.chave || '—', c.valor]);
    const acoes = [];
    if (!somenteLeitura) acoes.push({ rotulo: 'Detalhar', acao: () => { fecharFicha(); detalhar(b); } });
    if (b.invM) acoes.push({ rotulo: 'Definir velocidade', acao: () => { fecharFicha(); definirVelocidade(b); } });
    acoes.push({ rotulo: seguir === b ? 'Parar de seguir' : 'Seguir', acao: () => { seguir = seguir === b ? null : b; fecharFicha(); } });
    mostrarFicha(x, y, { titulo: b.nome, subtitulo: b.det?.subtitulo || '', linhas, texto: b.det?.nota || '', acoes });
}

/* ---------------- painel ---------------- */
function selecionar(o) {
    if (sel !== o) { historico = []; ultHist = -1; }
    sel = o;
    montarEditor();
    listarCorpos();
}

function listarCorpos() {
    const ul = $('fis-lista'); if (!ul) return;
    const itens = mundo.corpos.filter((b) => b.tipo !== 'chao' || b.nome !== 'Chão');
    ul.innerHTML = itens.length ? itens.map((b) => `<li data-id="${b.id}" class="${sel === b ? 'ativo' : ''}"><span><i class="fis-ponto" style="background:${esc(b.cor)}"></i>${esc(b.nome)}</span><span class="mono pequeno">${b.invM ? num(b.m, 4) + ' kg' : 'fixo'}</span></li>`).join('')
        : '<li class="nota">Nada na mesa. Use “Criar elemento” ou o botão direito.</li>';
}
$('fis-lista')?.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-id]'); if (!li) return;
    const b = mundo.corpo(+li.dataset.id); if (b) { selecionar(b); const [x, y] = tela(b.x, b.y); const r = canvas.getBoundingClientRect(); abrirFicha(b, r.left + x, r.top + y); }
});

const CAMPOS_P = {
    caixa: [['p.l', 'Largura (m)'], ['p.h', 'Altura (m)']], bola: [['p.r', 'Raio (m)']], carga: [['p.r', 'Raio (m)']], pedra: [['p.r', 'Raio (m)']],
    roldana: [['p.r', 'Raio (m)']], alvo: [['p.r', 'Raio (m)']], carro: [['p.s', 'Escala']], pessoa: [['p.h', 'Altura (m)']],
    chao: [['p.l', 'Largura (m)'], ['p.h', 'Espessura (m)']], parede: [['p.l', 'Largura (m)'], ['p.h', 'Altura (m)']],
    rampa: [['p.b', 'Base (m)'], ['p.ang', 'Ângulo θ (°)']], suporte: [['p.l', 'Largura (m)']],
};

function montarEditor() {
    const box = $('fis-editor'); if (!box) return;
    const o = sel, dis = somenteLeitura ? 'disabled' : '';
    if (!o) { box.innerHTML = '<p class="nota">Clique num objeto para ver e editar massa, tamanho, atrito e restituição. Arraste para mover; use a ferramenta “Lançar” para atirar.</p>'; return; }
    const campo = (k, rot, val, passo = 'any') => `<label class="lab-campo">${rot}<input type="number" step="${passo}" data-k="${k}" value="${val}" ${dis}></label>`;
    let h = `<div class="fis-ed-cab"><i class="fis-ponto" style="background:${esc(o.cor || '#d7dae3')}"></i><strong>${esc(o.nome)}</strong><span class="pequeno">${esc(ehVinc(o) ? o.tipo : TIPOS[o.tipo].nome)}</span></div>
        <label class="lab-campo">Nome <input data-k="nome" maxlength="60" value="${esc(o.nome)}" ${dis}></label>`;
    if (ehVinc(o)) {
        h += '<div class="fis-grade2">';
        if (o.tipo === 'mola') h += campo('k', 'k (N/m)', o.k) + campo('L0', 'L₀ (m)', o.L0) + campo('c', 'Amortecimento (N·s/m)', o.c || 0);
        else h += campo('L', 'Comprimento L (m)', +o.L.toFixed(4));
        h += '</div>';
    } else {
        h += '<div class="fis-grade2">';
        for (const [k, rot] of CAMPOS_P[o.tipo] || []) h += campo(k, rot, +(+o.p[k.slice(2)]).toFixed(4));
        if (!TIPOS[o.tipo].estatico || !o.estatico) h += campo('m', 'Massa (kg)', o.m);
        if (o.invM) h += campo('e', 'Restituição e', o.e, 0.05);
        if (!o.sensor) h += campo('mu', 'Atrito μ', o.mu, 0.05);
        if (o.invM) h += campo('q', 'Carga q (μC)', o.q || 0);
        h += campo('rot', 'Rotação (°)', +(o.a * GRAUS).toFixed(2), 1);
        h += `<label class="lab-campo">Cor <input type="color" data-k="cor" value="${esc(/^#[0-9a-f]{6}$/i.test(o.cor) ? o.cor : '#8fb3ff')}" ${dis}></label></div>`;
        if (o.tipo === 'rampa') h += `<label class="fis-caixa"><input type="checkbox" data-k="esp" ${o.p.esp ? 'checked' : ''} ${dis}> Espelhar (subir para a esquerda)</label>`;
        if (!TIPOS[o.tipo].estatico) h += `<label class="fis-caixa"><input type="checkbox" data-k="estatico" ${o.estatico ? 'checked' : ''} ${dis}> Fixo (estático)</label>`;
        h += '<p class="mono pequeno" id="fis-ao-vivo"></p>';
        h += '<div class="lab-linha">';
        if (o.invM) h += '<button class="botao botao-fantasma botao-pequeno" type="button" data-acao="vel">Velocidade…</button><button class="botao botao-fantasma botao-pequeno" type="button" data-acao="forca">Força…</button>';
        if (!somenteLeitura) h += '<button class="botao botao-fantasma botao-pequeno" type="button" data-acao="det">Detalhar…</button><button class="botao botao-fantasma botao-pequeno" type="button" data-acao="dup">Duplicar</button>';
        h += '</div>';
    }
    if (o.det?.nota || o.det?.campos?.length) h += `<div class="fis-det">${o.det.nota ? `<p>${esc(o.det.nota)}</p>` : ''}${(o.det.campos || []).map((c) => `<p class="mono pequeno">${esc(c.chave)}: ${esc(c.valor)}</p>`).join('')}</div>`;
    if (!somenteLeitura) h += '<button class="botao botao-fantasma botao-pequeno lab-perigo" type="button" data-acao="del">Excluir</button>';
    box.innerHTML = h;
}

$('fis-editor')?.addEventListener('change', (e) => {
    const inp = e.target.closest('[data-k]'), o = sel; if (!inp || !o || somenteLeitura) return;
    const k = inp.dataset.k, v = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? parseFloat(inp.value) : inp.value;
    if (inp.type === 'number' && !Number.isFinite(v)) return;
    if (k === 'nome') { o.nome = v || o.nome; if (o.det) o.det.nome = o.nome; }
    else if (ehVinc(o)) { o[k] = Math.max(k === 'c' ? 0 : 0.01, v); }
    else if (k.startsWith('p.') || k === 'esp') {
        const base = baseDe(o), xmin = o.min.x;
        if (k === 'esp') o.p.esp = v; else o.p[k.slice(2)] = Math.max(0.02, v);
        geometria(o);
        o.y += base - baseDe(o); if (o.tipo === 'rampa') o.x += xmin - o.min.x; atualizar(o);
    } else if (k === 'm') { o.m = Math.max(1e-3, v); massa(o); }
    else if (k === 'e') o.e = Math.max(0, Math.min(1, v));
    else if (k === 'mu') o.mu = Math.max(0, v);
    else if (k === 'q') o.q = v;
    else if (k === 'rot') { o.a = v / GRAUS; atualizar(o); }
    else if (k === 'cor') o.cor = v;
    else if (k === 'estatico') { o.estatico = v; o.vx = o.vy = o.w = 0; massa(o); }
    mudou();
    if (k !== 'nome' && k !== 'cor') montarEditor();
    else { const c = document.querySelector('.fis-ed-cab'); if (c) { c.querySelector('strong').textContent = o.nome; c.querySelector('.fis-ponto').style.background = o.cor; } }
});
$('fis-editor')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-acao]'); if (!b || !sel) return;
    const a = b.dataset.acao;
    if (a === 'vel') definirVelocidade(sel); else if (a === 'forca') aplicarForca(sel);
    else if (a === 'det') detalhar(sel); else if (a === 'dup') duplicar(sel); else if (a === 'del') excluir(sel);
});

function atualizarPaineis() {
    const viv = $('fis-ao-vivo');
    if (viv && sel && !ehVinc(sel) && sel.invM) {
        const b = sel, v = Math.hypot(b.vx, b.vy);
        viv.textContent = `v = ${num(v)} m/s · a = ${num(Math.hypot(b.ax, b.ay))} m/s² · Ec = ${un(0.5 * b.m * v * v, 'J')} · y = ${num(b.y)} m`;
    }
    const E = mundo.energia(), diss = Math.max(0, eRef === null ? 0 : eDiss + eRef - E.total);
    const itens = [['Cinética Ec', E.ec, COR_V], ['Potencial grav. Ep', E.ep - E.ee, '#8fb3ff'], ['Elástica Epel', E.epel, '#e879f9']];
    if (Math.abs(E.ee) > 1e-9) itens.push(['Elétrica Uₑ', E.ee, '#ffd166']);
    itens.push(['Dissipada', diss, COR_F]);
    const max = Math.max(1e-9, ...itens.map((i) => Math.abs(i[1])));
    $('fis-energia').innerHTML = itens.map(([n, v, c]) => `<div class="fis-barra-e"><span>${n}</span><div><i style="width:${Math.abs(v) / max * 100}%;background:${c}"></i></div><b class="mono">${un(v, 'J')}</b></div>`).join('')
        + `<p class="mono pequeno">Mecânica Ec + Ep + Epel = ${un(E.total, 'J')}${mundo.g ? ' · Ep com referência em y = 0' : ''}</p>`;
}

function registrarHistorico() {
    const b = sel && !ehVinc(sel) && sel.invM ? sel : null;
    if (!b || !rodando) return;
    if (mundo.t - ultHist < 1 / 30) return;
    ultHist = mundo.t;
    const v = Math.hypot(b.vx, b.vy), ec = 0.5 * b.m * v * v, ep = b.m * mundo.g * b.y;
    historico.push({ t: mundo.t, y: b.y, x: b.x, v, ec, ep });
    if (historico.length > 900) historico.shift();
}

function desenharGrafico() {
    const c = $('fis-grafico'); if (!c) return;
    const g = c.getContext('2d'), w = c.clientWidth, h = c.clientHeight, d = (window.artificeDPR || 1);
    if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    g.font = '10px "JetBrains Mono", monospace'; g.fillStyle = '#6b7080';
    if (historico.length < 2) { g.textAlign = 'center'; g.fillText(sel && !ehVinc(sel) && sel.invM ? 'Dê play para registrar.' : 'Selecione um corpo móvel.', w / 2, h / 2); return; }
    const series = serie === 'y' ? [['y', 'y (m)', '#8fb3ff']] : serie === 'v' ? [['v', '|v| (m/s)', COR_V]] : [['ec', 'Ec', COR_V], ['ep', 'Ep', '#8fb3ff'], ['em', 'Ec+Ep', '#e6e7eb']];
    const pts = historico.map((p) => ({ ...p, em: p.ec + p.ep }));
    let mn = Infinity, mx = -Infinity;
    for (const [k] of series) for (const p of pts) { mn = Math.min(mn, p[k]); mx = Math.max(mx, p[k]); }
    if (mx - mn < 1e-6) { mx += 1; mn -= 1; }
    const t0 = pts[0].t, t1 = pts[pts.length - 1].t, L = 40, B = 16;
    const X = (t) => L + (t - t0) / (t1 - t0 || 1) * (w - L - 6), Y = (v) => h - B - (v - mn) / (mx - mn) * (h - B - 8);
    g.strokeStyle = '#22252f'; g.beginPath(); g.moveTo(L, 4); g.lineTo(L, h - B); g.lineTo(w - 4, h - B); g.stroke();
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(serie === 'e' ? un(mx, 'J', 2) : num(mx, 3), L - 3, 9); g.fillText(serie === 'e' ? un(mn, 'J', 2) : num(mn, 3), L - 3, h - B - 2);
    g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(`t = ${num(t0, 3)}…${num(t1, 3)} s`, (L + w) / 2, h);
    series.forEach(([k, rot, cor], i) => {
        g.strokeStyle = cor; g.lineWidth = 1.5; g.beginPath();
        pts.forEach((p, j) => (j ? g.lineTo(X(p.t), Y(p[k])) : g.moveTo(X(p.t), Y(p[k]))));
        g.stroke(); g.fillStyle = cor; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(rot, L + 6 + i * 52, 4);
    });
}

/* ---------------- laço ---------------- */
let ultimo = performance.now(), ultPainel = 0;
function passoUnico() { if (rodando) play(false); if (!snapshot) play(true), play(false); for (let i = 0; i < 4; i++) passo(); medirAceleracao(4); }
function medirAceleracao(n) {
    for (const b of mundo.corpos) {
        if (!b.invM) continue;
        const ax = (b.vx - (b.fvx ?? b.vx)) / (n * DT), ay = (b.vy - (b.fvy ?? b.vy)) / (n * DT);
        b.ax = b.ax * 0.5 + ax * 0.5; b.ay = b.ay * 0.5 + ay * 0.5;
    }
}
function quadro(agora) {
    const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
    // zoom suave
    if (Math.abs(cam.alvo - cam.s) > cam.s * 1e-4) {
        cam.s += (cam.alvo - cam.s) * 0.18;
        if (cam.ancora) { const a = cam.ancora; cam.x = a.wx - (a.sx - W / 2) / cam.s; cam.y = a.wy + (a.sy - H / 2) / cam.s; }
    } else cam.s = cam.alvo;
    if (cam.voar) {
        const v = cam.voar;
        cam.x += (v.x - cam.x) * 0.08; cam.y += (v.y - cam.y) * 0.08; cam.s += (v.s - cam.s) * 0.08; cam.alvo = cam.s;
        if (Math.abs(v.s - cam.s) < v.s * 0.002 && Math.abs(v.y - cam.y) < 0.02) cam.voar = null;
    }
    if (seguir) { cam.x += (seguir.x - cam.x) * 0.12; cam.y += (seguir.y - cam.y) * 0.12; }
    if (rodando) {
        for (const b of mundo.corpos) { b.fvx = b.vx; b.fvy = b.vy; }
        acumulado += dt * ritmo;
        let n = 0;
        while (acumulado >= DT && n < 400) { passo(); acumulado -= DT; n++; }
        if (n >= 400) acumulado = 0;
        if (n) medirAceleracao(n);
        registrarHistorico();
    }
    desenhar();
    if (agora - ultPainel > 120) { ultPainel = agora; atualizarPaineis(); desenharGrafico(); eUlt = mundo.energia().total; }
    requestAnimationFrame(quadro);
}

/* ---------------- montagem do painel ---------------- */
function montarPainel() {
    $('fis-biblioteca').innerHTML = BIBLIOTECA.map(([t, n]) => `<button class="lab-chip" type="button" data-criar="${t}"><i class="fis-ponto" style="background:${TIPOS[t]?.cor || '#d7dae3'}"></i>${n}</button>`).join('');
    $('fis-biblioteca').addEventListener('click', (e) => {
        const b = e.target.closest('[data-criar]'); if (!b) return;
        const t = b.dataset.criar, [, yTopo] = doMundo(0, H * 0.25);
        const y = ['mola', 'corda', 'roldana'].includes(t) ? Math.max(4, Math.min(yTopo, 9)) : ['alvo', 'plataforma'].includes(t) ? cam.y : cam.y + 2;
        criar(t, cam.x + (Math.random() - 0.5) * 2, y);
    });
    $('fis-cenarios').innerHTML = CENARIOS.map((c) => `<button class="lab-chip" type="button" data-cen="${c.id}">${c.nome}</button>`).join('');
    $('fis-cenarios').addEventListener('click', (e) => {
        const b = e.target.closest('[data-cen]'); if (!b) return;
        carregarCenario(b.dataset.cen);
        if (!somenteLeitura) marcarAlterado();
    });
    $('fis-conteudo').innerHTML = TOPICOS.map((t) => `<details class="fis-topico"><summary>${esc(t.nome)}</summary><p>${esc(t.texto)}</p>
        <ul class="fis-formulas">${t.formulas.map((f) => `<li class="mono">${esc(f)}</li>`).join('')}</ul><p class="pequeno">Referência: ${esc(t.ref)}</p></details>`).join('');
    document.querySelectorAll('[data-ferramenta]').forEach((b) => b.addEventListener('click', () => definirFerramenta(b.dataset.ferramenta)));
    $('fis-play').addEventListener('click', () => play());
    $('fis-passo').addEventListener('click', passoUnico);
    $('fis-reiniciar').addEventListener('click', reiniciar);
    $('fis-enquadrar').addEventListener('click', enquadrar);
    $('fis-vel').addEventListener('input', (e) => { ritmo = +e.target.value; $('fis-vel-txt').textContent = num(ritmo, 2) + '×'; });
    $('fis-g').addEventListener('change', (e) => {
        gSel = e.target.value;
        $('fis-g-valor').hidden = gSel !== 'pers';
        if (gSel !== 'pers') mundo.g = GRAVIDADES[gSel]; else mundo.g = Math.max(0, parseFloat($('fis-g-valor').value) || 9.81);
        mudou();
    });
    $('fis-g-valor').addEventListener('change', (e) => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (Number.isFinite(v)) { mundo.g = Math.max(0, Math.min(1000, v)); mudou(); } });
    $('fis-ar').addEventListener('change', (e) => { mundo.ar = e.target.checked; mudou(); });
    for (const k of ['vetores', 'rastro', 'grade']) $('fis-' + k).addEventListener('change', (e) => { opc[k] = e.target.checked; });
    $('fis-formulas').addEventListener('change', (e) => { opc.formulas = e.target.value; });
    $('fis-limpar-rastro').addEventListener('click', () => { for (const b of mundo.corpos) b.rastro = []; });
    $('fis-serie').addEventListener('click', (e) => {
        const b = e.target.closest('[data-serie]'); if (!b) return;
        serie = b.dataset.serie; document.querySelectorAll('[data-serie]').forEach((x) => x.classList.toggle('ativo', x === b));
    });
    if (somenteLeitura) { $('fis-criar-secao').hidden = true; document.querySelector('[data-ferramenta="mover"]').hidden = true; definirFerramenta('lancar'); }
}

function sincronizarMundoUI() {
    $('fis-g').value = gSel; $('fis-g-valor').hidden = gSel !== 'pers'; $('fis-g-valor').value = num(mundo.g, 4);
    $('fis-ar').checked = mundo.ar;
    for (const k of ['vetores', 'rastro', 'grade']) $('fis-' + k).checked = opc[k];
    $('fis-formulas').value = opc.formulas;
}

function carregarCenario(id) {
    const c = CENARIOS.find((x) => x.id === id); if (!c) return;
    preencher?.sair();
    const d = c.construir ? c.construir() : { corpos: c.corpos, vinculos: c.vinculos };
    play(false); snapshot = null; seguir = null; sel = null;
    mundo.g = c.g ?? 9.81; gSel = Object.entries(GRAVIDADES).find(([, v]) => v === mundo.g)?.[0] || 'pers';
    mundo.ar = !!c.ar;
    // renumera para não colidir com ids já usados
    const mapa = new Map(), corpos = d.corpos.map((s) => { const n = novoId(); mapa.set(s.id, n); return { ...structuredClone(s), id: n }; });
    const vinculos = (d.vinculos || []).map((j) => ({ ...structuredClone(j), id: novoId(), a: mapa.get(j.a), b: mapa.get(j.b), roda: j.roda !== undefined ? mapa.get(j.roda) : undefined }));
    restaurar({ corpos, vinculos });
    mundo.t = 0;
    Object.assign(cam, c.cam || {}); cam.alvo = cam.s; cam.ancora = null;
    sincronizarMundoUI(); zerarEnergia(); selecionar(mundo.corpos.find((b) => b.invM) || null); listarCorpos();
    play(true);
    aviso(`Cenário: ${c.nome}. Espaço pausa e retoma.`);
}

/* ---------------- projeto (salvar/abrir) ---------------- */
function limpar() {
    play(false); snapshot = null; seguir = null; sel = null; mira = null; arraste = null; modoMover = null;
    mundo.g = 9.81; gSel = 'terra'; mundo.ar = false; mundo.t = 0;
    restaurar({ corpos: [{ id: novoId(), tipo: 'chao', x: 0, y: -0.5 }, { id: novoId(), tipo: 'carro', x: -3, y: 0, apoiar: true }, { id: novoId(), tipo: 'pessoa', x: 2, y: 0.875 }], vinculos: [] });
    Object.assign(cam, { x: 0, y: 6, s: 34, alvo: 34, ancora: null });
    sincronizarMundoUI(); zerarEnergia(); selecionar(null); listarCorpos();
    play(true); // a física age desde o começo: o que sobe, cai
}

function obterDados() {
    const e = snapshot || estado();
    return { versao: 1, g: mundo.g, gSel, ar: mundo.ar, opc: { ...opc, ...(preencher?.opcOriginais() || {}) }, cam: { x: +cam.x.toFixed(3), y: +cam.y.toFixed(3), s: +cam.s.toFixed(3) }, corpos: e.corpos, vinculos: e.vinculos };
}

function aplicarDados(d) {
    if (!d || !Array.isArray(d.corpos)) return;
    play(false); snapshot = null;
    mundo.g = Number.isFinite(+d.g) ? +d.g : 9.81; gSel = d.gSel || 'terra'; mundo.ar = !!d.ar;
    Object.assign(opc, d.opc || {});
    restaurar(d);
    mundo.t = 0;
    if (d.cam && Number.isFinite(+d.cam.s)) { cam.x = +d.cam.x || 0; cam.y = +d.cam.y || 0; cam.s = cam.alvo = Math.max(3, Math.min(600, +d.cam.s)); cam.ancora = null; } else enquadrar();
    sincronizarMundoUI(); zerarEnergia(); selecionar(null); listarCorpos();
    play(true);
}

montarPainel();
limpar();
/* modo preencher: nomear elementos e calcular grandezas do movimento (pausa e volta como estava) */
preencher = instalarPreencher({
    mundo, TIPOS, tela, num, opc, palcoBody: document.body,
    rodando: () => rodando, play, selecionar, fecharFicha,
});
$('fis-preencher').addEventListener('click', () => preencher.iniciar());
iniciarLab({
    obterDados,
    aplicarDados: (d) => { preencher.sair(); aplicarDados(d); },
    limpar: () => { preencher.sair(); limpar(); },
});
requestAnimationFrame(quadro);

// atalho para testes no console
window.fisicaLab = { mundo, play, reiniciar, carregarCenario, lancar, formulas: (b) => formulas(b, true), passo };
