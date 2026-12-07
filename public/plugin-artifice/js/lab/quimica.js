/*
 * Laboratório de engenharia química: mesas (bancadas) com vidrarias em 3D, reagentes reais,
 * misturas com equação balanceada, estequiometria, pH, termoquímica e nível molecular.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import {
    iniciarLab, aviso, marcarAlterado, menuContexto, pedirTexto, pedirCor, pedirDetalhes,
    mostrarFicha, fecharFicha, abrirMenu, somenteLeitura, zoomSuave, PALETA,
} from 'lab-comum';
import {
    ELEMENTOS, NOMES_FAMILIA, SUBSTANCIAS, SOLUCOES, INDICADORES, especie, fmtFormula, num, sig, lerNumero,
    massaMolar, composicao, configuracao, IONS, analisarFormula, compor,
} from './quimica-dados.js';
import {
    Pool, analisar, analisarFases, estabilizar, separarPorcao, juntar, temperaturaMistura,
    itensDeQuantidade, itensDeSolucao, itensDeGotas, fmtEsp, capacidadeCalorifica, VAPORIZACAO,
} from './quimica-motor.js';
import { criarVisualizador, animarZoom, MOLECULAS_EXTRA, modeloDe } from './quimica-moleculas.js';
import { TOPICOS, montarCalculadoras } from './quimica-conteudo.js';
import { instalarPreencher } from './quimica-preencher.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);

/* ================= vidrarias ================= */

function esferaPerfil(R, yc, rPescoco, n = 18) {
    const pts = [];
    const fim = Math.acos(rPescoco / R);
    for (let i = 0; i <= n; i++) {
        const phi = -Math.PI / 2 + 0.02 + ((fim + Math.PI / 2 - 0.02) * i) / n;
        pts.push([Math.max(0.05, R * Math.cos(phi)), yc + R * Math.sin(phi)]);
    }
    return pts;
}
const VIDRARIAS = {
    bequer: { nome: 'Béquer', cap: 250, perfil: [[3.3, 0.25], [3.4, 9.8]], marcas: true },
    erlenmeyer: { nome: 'Erlenmeyer', cap: 250, perfil: [[4.1, 0.25], [4.1, 0.8], [1.5, 9.0], [1.4, 13.5]] },
    balao: { nome: 'Balão volumétrico', cap: 100, perfil: [...esferaPerfil(2.9, 3.15, 0.7), [0.7, 17]], marcaUnica: true },
    proveta: { nome: 'Proveta', cap: 100, perfil: [[1.4, 0.6], [1.4, 18.5]], marcas: true, pe: true },
    tubo: { nome: 'Tubo de ensaio', cap: 20, perfil: [...esferaPerfil(0.95, 1.05, 0.94, 8), [0.95, 13]], suporte: true },
    bureta: { nome: 'Bureta', cap: 50, perfil: [[0.08, 0.2], [0.08, 3.2], [0.55, 5.6], [0.55, 61]], elevacao: 17, marcas: true },
    frasco: { nome: 'Frasco de reagente', cap: 500, perfil: [[3.9, 0.3], [3.9, 10], [1.3, 12.4], [1.2, 15]], tampa: true },
};

function raioEm(pts, y) {
    if (y <= pts[0][1]) return pts[0][0];
    for (let i = 1; i < pts.length; i++) {
        if (y <= pts[i][1]) {
            const t = (y - pts[i - 1][1]) / (pts[i][1] - pts[i - 1][1] || 1);
            return pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t;
        }
    }
    return pts[pts.length - 1][0];
}
const tabelas = new Map();
function tabelaVolume(tipo, escala) {
    const chave = tipo + ':' + escala;
    if (tabelas.has(chave)) return tabelas.get(chave);
    const pts = VIDRARIAS[tipo].perfil.map(([r, y]) => [r * escala, y * escala]);
    const y0 = pts[0][1], y1 = pts[pts.length - 1][1];
    const N = 800, hs = [y0], vs = [0];
    let V = 0;
    for (let i = 1; i <= N; i++) {
        const ya = y0 + ((y1 - y0) * (i - 1)) / N, yb = y0 + ((y1 - y0) * i) / N;
        const r = raioEm(pts, (ya + yb) / 2);
        V += Math.PI * r * r * (yb - ya);
        hs.push(yb); vs.push(V);
    }
    const t = { pts, hs, vs, y0, y1, Vmax: V };
    tabelas.set(chave, t);
    return t;
}
function alturaDoVolume(t, V) {
    if (V <= 0) return t.y0;
    if (V >= t.Vmax) return t.y1;
    let lo = 0, hi = t.vs.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t.vs[m] < V) lo = m; else hi = m; }
    const f = (V - t.vs[lo]) / (t.vs[hi] - t.vs[lo] || 1);
    return t.hs[lo] + (t.hs[hi] - t.hs[lo]) * f;
}

/* ================= estado ================= */

let mesas = [];
let ativa = 0;
let selecionado = null;
let copiado = null;
let preencher = null; // modo preencher (montado no fim)
const mesa = () => mesas[ativa];
const recPorId = (id) => mesa()?.recs.find((r) => r.id === id);

function novoRec(tipo, x = 0, z = 0, extra = {}) {
    const v = VIDRARIAS[tipo];
    const n = mesa() ? mesa().recs.filter((r) => r.tipo === tipo).length + 1 : 1;
    return { id: uid(), tipo, nome: `${v.nome} ${n}`, x, z, escala: 1, T: 25, chama: false, itens: [], cor: null, det: null, curva: null, ...extra };
}
const capDe = (rec) => VIDRARIAS[rec.tipo].cap * rec.escala ** 3;

function mesaPadrao() {
    const m = { id: uid(), nome: 'Mesa 1', recs: [], log: [] };
    mesas = [m];
    ativa = 0;
    const er = novoRec('erlenmeyer', 0, 6, { nome: 'Erlenmeyer · HCl 0,1 mol/L' });
    er.itens = juntar(itensDeSolucao('HCl', 0.1, 25), itensDeGotas('C20H14O4', 2));
    const bu = novoRec('bureta', 2, 6, { nome: 'Bureta · NaOH 0,1 mol/L' });
    bu.itens = juntar([], itensDeSolucao('NaOH', 0.1, 50));
    const be = novoRec('bequer', -26, 2, { nome: 'Água destilada' });
    be.itens = [{ k: 'H2O', fase: 'l', n: (100 * 0.997) / 18.015 }];
    const t1 = novoRec('tubo', 24, 10, { nome: 'AgNO₃ 0,1 mol/L' });
    t1.itens = juntar([], itensDeSolucao('AgNO3', 0.1, 5));
    const t2 = novoRec('tubo', 38, 10, { nome: 'NaCl 0,1 mol/L' });
    t2.itens = juntar([], itensDeSolucao('NaCl', 0.1, 5));
    m.recs.push(er, bu, be, t1, t2);
    for (const r of m.recs) r.itens = estabilizar(r.itens, 25).pool.serializar();
}

/* ================= cena 3D ================= */

const palco = $('#palco');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio((window.artificeDPR || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
palco.prepend(renderer.domElement);
const cena = new THREE.Scene();
cena.background = new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue('--fundo').trim() || '#0a0b0f');
cena.fog = new THREE.Fog(cena.background, 260, 520);
const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 2000);
camera.position.set(0, 62, 125);
cena.add(new THREE.HemisphereLight(0xdde8ff, 0x1a1e28, 1.15));
const sol = new THREE.DirectionalLight(0xffffff, 1.5);
sol.position.set(40, 110, 60);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 10, far: 300 });
cena.add(sol);
const luz2 = new THREE.PointLight(0x8fb3ff, 0.6, 300);
luz2.position.set(-60, 50, -40);
cena.add(luz2);

// bancada
(() => {
    const tc = document.createElement('canvas');
    tc.width = tc.height = 256;
    const g = tc.getContext('2d');
    g.fillStyle = '#1c212c'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
    const tex = new THREE.CanvasTexture(tc);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 4.5);
    tex.colorSpace = THREE.SRGBColorSpace;
    const tampo = new THREE.Mesh(new THREE.BoxGeometry(180, 4, 90), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0.05 }));
    tampo.position.y = -2;
    tampo.receiveShadow = true;
    cena.add(tampo);
    const borda = new THREE.Mesh(new THREE.BoxGeometry(181, 1.2, 91), new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.6 }));
    borda.position.y = -4.4;
    cena.add(borda);
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: 0x0c0e13, roughness: 1 }));
    piso.rotation.x = -Math.PI / 2;
    piso.position.y = -80;
    cena.add(piso);
})();

const controles = (() => {
    renderer.domElement.addEventListener('pointerdown', aoPressionar);
    const c = new OrbitControls(camera, renderer.domElement);
    c.target.set(0, 16, 0);
    c.mouseButtons.RIGHT = null;
    c.maxPolarAngle = Math.PI * 0.49;
    return c;
})();
zoomSuave(controles, camera, { min: 25, max: 420 });
window.addEventListener('keydown', (e) => { if (e.key === 'Shift') controles.mouseButtons.LEFT = THREE.MOUSE.PAN; });
window.addEventListener('keyup', (e) => { if (e.key === 'Shift') controles.mouseButtons.LEFT = THREE.MOUSE.ROTATE; });

const camadaRotulos = $('#qmc-rotulos');
const objetos = new Map(); // rec.id → {grupo, liquido, rotulo, anel, chama, bolhas, chaveVisual}

const matVidro = new THREE.MeshPhysicalMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.2, roughness: 0.06, metalness: 0, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 });
const matMetal = new THREE.MeshStandardMaterial({ color: 0x8a909c, roughness: 0.35, metalness: 0.8 });
const matEscuro = new THREE.MeshStandardMaterial({ color: 0x2b2f38, roughness: 0.7 });

function casca(pts, t) {
    const ext = pts.map(([r, y]) => new THREE.Vector2(r + t, y));
    const base = new THREE.Vector2(0, Math.max(0, pts[0][1] - t * 1.5));
    const topo = pts[pts.length - 1];
    const int = pts.slice().reverse().map(([r, y]) => new THREE.Vector2(Math.max(0.02, r), y));
    return [base, new THREE.Vector2(pts[0][0] + t, base.y), ...ext, new THREE.Vector2(topo[0] + t * 0.5, topo[1] + 0.05), ...int, new THREE.Vector2(0.01, pts[0][1])];
}

function construir(rec) {
    const v = VIDRARIAS[rec.tipo];
    const e = rec.escala;
    const tab = tabelaVolume(rec.tipo, e);
    const grupo = new THREE.Group();
    grupo.userData.rid = rec.id;
    const corpo = new THREE.Group();
    corpo.position.y = (v.elevacao || 0) * e;
    grupo.add(corpo);
    const vidro = new THREE.Mesh(new THREE.LatheGeometry(casca(tab.pts, 0.16 * Math.max(0.7, e)), 56), matVidro.clone());
    vidro.renderOrder = 3;
    if (rec.cor) vidro.material.color.set(rec.cor), vidro.material.opacity = 0.3;
    corpo.add(vidro);
    const topo = tab.pts[tab.pts.length - 1];
    const aro = new THREE.Mesh(new THREE.TorusGeometry(topo[0] + 0.16, 0.09 * Math.max(1, e), 8, 48), matVidro.clone());
    aro.material.opacity = 0.45;
    aro.rotation.x = Math.PI / 2;
    aro.position.y = topo[1];
    corpo.add(aro);
    // marcas de graduação
    const capY = alturaDoVolume(tab, capDe(rec));
    const marcaMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
    if (v.marcas || v.marcaUnica) {
        const n = v.marcaUnica ? 1 : rec.tipo === 'bureta' ? 10 : 5;
        for (let i = 1; i <= n; i++) {
            const y = v.marcaUnica ? capY : alturaDoVolume(tab, (capDe(rec) * i) / n);
            const r = raioEm(tab.pts, y) + 0.17;
            const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 4, 40, v.marcaUnica ? Math.PI * 2 : Math.PI * 0.6), marcaMat);
            m.rotation.x = Math.PI / 2;
            m.rotation.z = Math.PI * 0.2;
            m.position.y = y;
            corpo.add(m);
        }
    }
    if (v.pe) {
        const pe = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * e, 3.4 * e, 0.6, 6), matVidro.clone());
        pe.material.opacity = 0.35;
        pe.position.y = 0.3;
        corpo.add(pe);
    }
    if (v.tampa) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(1.5 * e, 1.5 * e, 1.6 * e, 24), matEscuro);
        t.position.y = topo[1] + 0.6 * e;
        t.castShadow = true;
        corpo.add(t);
    }
    if (v.suporte) {
        const s = new THREE.Group();
        const placa = (y, furo) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(3.6 * e, 0.4, 3.6 * e), new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.8 }));
            m.position.y = y;
            m.castShadow = true;
            return m;
        };
        s.add(placa(0.2), placa(7 * e));
        for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 7 * e, 6), new THREE.MeshStandardMaterial({ color: 0x6b4f35 }));
            p.position.set(x * e, 3.5 * e, z * e);
            s.add(p);
        }
        grupo.add(s);
        corpo.position.y = 0.6;
    }
    if (rec.tipo === 'bureta') {
        const suporte = new THREE.Group();
        const base = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 9), matEscuro);
        base.position.set(-6, 0.6, 0);
        base.castShadow = base.receiveShadow = true;
        const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 82, 12), matMetal);
        haste.position.set(-9, 41, 0);
        haste.castShadow = true;
        const garra = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.8, 1.2), matMetal);
        garra.position.set(-4.5, 17 + 45, 0);
        const garra2 = garra.clone();
        garra2.position.y = 17 + 20;
        const torneira = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0x3a6fd8, roughness: 0.4 }));
        torneira.rotation.z = Math.PI / 2;
        torneira.position.set(0, 17 + 3.0, 0);
        suporte.add(base, haste, garra, garra2, torneira);
        suporte.traverse((o) => { o.userData.suporte = true; });
        grupo.add(suporte);
    }
    // alvo invisível mais largo para facilitar o clique em vidrarias finas
    {
        const rMax = Math.max(...tab.pts.map((p) => p[0]));
        const hAlvo = topo[1];
        const alvo = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(1.8, rMax + 0.6), Math.max(1.8, rMax + 0.6), hAlvo, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
        alvo.position.y = hAlvo / 2;
        corpo.add(alvo);
    }
    const liquido = new THREE.Group();
    corpo.add(liquido);
    const anel = new THREE.Mesh(new THREE.RingGeometry(Math.max(2, tab.pts[0][0] + 0.8), Math.max(2.5, tab.pts[0][0] + 1.4) + 0.4, 48), new THREE.MeshBasicMaterial({ color: 0x8fb3ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    anel.rotation.x = -Math.PI / 2;
    anel.position.y = 0.05;
    anel.visible = false;
    grupo.add(anel);
    // bico de Bunsen + tripé (aparece com a chama)
    const fogo = new THREE.Group();
    const tripe = new THREE.Mesh(new THREE.TorusGeometry(Math.max(3.4, tab.pts[0][0] + 0.6), 0.25, 6, 32), matMetal);
    tripe.rotation.x = Math.PI / 2;
    tripe.position.y = 12;
    fogo.add(tripe);
    for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 12.4, 6), matMetal);
        const R = Math.max(3.4, tab.pts[0][0] + 0.6);
        p.position.set(Math.cos(a) * R * 1.15, 6, Math.sin(a) * R * 1.15);
        fogo.add(p);
    }
    const bico = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.4, 6, 16), matMetal);
    bico.position.y = 3.6;
    const chamaMesh = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.2, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x5aa0ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    chamaMesh.position.y = 8.8;
    const nucleo = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    nucleo.position.y = 7.8;
    fogo.add(bico, chamaMesh, nucleo);
    fogo.userData.chama = chamaMesh;
    fogo.visible = false;
    grupo.add(fogo);
    grupo.traverse((o) => { if (o.isMesh && o !== anel) { o.castShadow = !o.material.transparent; o.userData.rid = rec.id; } });
    cena.add(grupo);
    const rotulo = document.createElement('div');
    rotulo.className = 'lab-rotulo3d qmc-rotulo';
    camadaRotulos.appendChild(rotulo);
    const obj = { grupo, corpo, liquido, rotulo, anel, fogo, tab, bolhas: [], chaveVisual: '', alturaTopo: topo[1] + (v.elevacao || 0) * e };
    objetos.set(rec.id, obj);
    return obj;
}

function destruirObj(id) {
    const o = objetos.get(id);
    if (!o) return;
    cena.remove(o.grupo);
    o.grupo.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material && x.material !== matMetal && x.material !== matEscuro) x.material.dispose?.(); });
    o.rotulo.remove();
    objetos.delete(id);
}

const cssCor = (rgb, a = 1) => `rgba(${rgb.map((v) => Math.round(v)).join(',')},${a})`;

function fatiaLathe(pts, y0, y1, encolhe = 0.97) {
    if (y1 - y0 < 0.02) y1 = y0 + 0.02;
    const v = [new THREE.Vector2(0, y0), new THREE.Vector2(raioEm(pts, y0) * encolhe, y0)];
    for (const [r, y] of pts) if (y > y0 && y < y1) v.push(new THREE.Vector2(r * encolhe, y));
    v.push(new THREE.Vector2(raioEm(pts, y1) * encolhe, y1), new THREE.Vector2(0, y1));
    return new THREE.LatheGeometry(v, 40);
}

/** Atualiza líquido, sólidos, rótulo e posição de um recipiente. */
function atualizarVisual(rec, forcar = false) {
    let o = objetos.get(rec.id);
    const chaveForma = rec.tipo + ':' + rec.escala + ':' + (rec.cor || '');
    if (o && o.chaveForma !== chaveForma) { destruirObj(rec.id); o = null; }
    if (!o) { o = construir(rec); o.chaveForma = chaveForma; forcar = true; }
    o.grupo.position.set(rec.x, rec.chama ? 12.4 : 0, rec.z);
    if (rec.chama) { o.fogo.position.y = -12.4; }
    o.fogo.visible = !!rec.chama;
    const an = analisar(rec.itens, rec.T);
    rec._an = an;
    const chave = JSON.stringify(rec.itens) + rec.T.toFixed(1);
    if (forcar || chave !== o.chaveVisual) {
        o.chaveVisual = chave;
        o.liquido.children.slice().forEach((c) => { o.liquido.remove(c); c.geometry.dispose(); c.material.dispose(); });
        const camadas = [];
        const Vs = an.solidos.reduce((a, s) => a + s.V, 0) * 1.7;
        let base = 0;
        if (Vs > 0) {
            // corpo de fundo / precipitado: cor ponderada por massa
            let cor = [0, 0, 0], mt = 0;
            for (const s of an.solidos) { const c = new THREE.Color(s.cor); cor = cor.map((v, i) => v + [c.r, c.g, c.b][i] * s.m); mt += s.m; }
            camadas.push({ v0: 0, v1: Math.max(Vs, o.tab.Vmax * 0.004), cor: new THREE.Color(cor[0] / mt, cor[1] / mt, cor[2] / mt), alfa: 1, solido: true });
            base = Math.max(Vs, o.tab.Vmax * 0.004);
        }
        const fases = [];
        if (an.aq.V > 0.001) fases.push({ V: an.aq.V, dens: an.aq.dens || 1, cor: an.corAq, alfa: an.alfaAq });
        if (an.org.V > 0.001) fases.push({ V: an.org.V, dens: an.org.dens || 0.8, cor: an.corOrg, alfa: an.alfaOrg });
        fases.sort((a, b) => b.dens - a.dens);
        for (const f of fases) {
            camadas.push({ v0: base, v1: base + f.V, cor: new THREE.Color(`rgb(${f.cor.map(Math.round).join(',')})`), alfa: Math.min(0.92, 0.35 + f.alfa * 0.7) });
            base += f.V;
        }
        for (const c of camadas) {
            const y0 = alturaDoVolume(o.tab, c.v0), y1 = alturaDoVolume(o.tab, Math.min(c.v1, o.tab.Vmax));
            const m = new THREE.Mesh(fatiaLathe(o.tab.pts, Math.max(o.tab.y0, y0), y1, c.solido ? 0.96 : 0.975),
                c.solido ? new THREE.MeshStandardMaterial({ color: c.cor, roughness: 0.95 })
                    : new THREE.MeshPhysicalMaterial({ color: c.cor, transparent: true, opacity: c.alfa, roughness: 0.15, depthWrite: false, side: THREE.DoubleSide }));
            m.renderOrder = c.solido ? 0 : 1;
            m.userData.rid = rec.id;
            o.liquido.add(m);
        }
    }
    // rótulo
    const v = an.Vliq;
    const partes = [];
    if (rec.tipo === 'bureta') partes.push(`leitura ${sig(Math.max(0, capDe(rec) - v), 4)} mL`);
    else if (v > 0) partes.push(`${sig(v, 3)} mL`);
    if (an.pH) partes.push(`pH ${an.pH.pH.toFixed(2).replace('.', ',')}`);
    if (Math.abs(rec.T - 25) > 0.4) partes.push(`${rec.T.toFixed(1).replace('.', ',')} °C`);
    if (!v && an.solidos.length) partes.push(an.solidos.map((s) => fmtFormula(s.k)).join(' + ') + '(s)');
    o.rotulo.innerHTML = `<strong>${esc(rec.nome)}</strong>${partes.length ? `<span>${esc(partes.join(' · '))}</span>` : ''}`;
    o.rotulo.style.borderColor = rec.cor || '';
    o.anel.visible = selecionado === rec.id;
    return an;
}

function sincronizarCena() {
    const ids = new Set(mesa().recs.map((r) => r.id));
    for (const id of [...objetos.keys()]) if (!ids.has(id)) destruirObj(id);
    for (const r of mesa().recs) atualizarVisual(r);
}

/* bolhas de gás */
const geoBolha = new THREE.SphereGeometry(0.22, 8, 6);
const matBolha = new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.7 });
function soltarBolhas(rec, quantidade = 40) {
    const o = objetos.get(rec.id);
    if (!o) return;
    const an = rec._an || analisar(rec.itens);
    const topo = alturaDoVolume(o.tab, an.Vliq + (an.solidos.reduce((a, s) => a + s.V, 0) * 1.7));
    for (let i = 0; i < quantidade; i++) {
        const b = new THREE.Mesh(geoBolha, matBolha);
        const r = raioEm(o.tab.pts, o.tab.y0 + 0.5) * 0.7 * Math.sqrt(Math.random());
        const a = Math.random() * 6.28;
        b.position.set(Math.cos(a) * r, o.tab.y0 + 0.3 + Math.random() * 0.5, Math.sin(a) * r);
        b.userData = { v: 0.04 + Math.random() * 0.08, topo, atraso: Math.random() * 90 };
        o.corpo.add(b);
        o.bolhas.push(b);
    }
}

/* ================= laço de desenho ================= */

const vtmp = new THREE.Vector3();
function ajustarTamanho() {
    const w = palco.clientWidth, h = palco.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
}
new ResizeObserver(ajustarTamanho).observe(palco);
ajustarTamanho();

let tempo = 0;
function animar() {
    requestAnimationFrame(animar);
    tempo += 1;
    controles.update();
    const w = palco.clientWidth, h = palco.clientHeight;
    for (const r of mesa()?.recs || []) {
        const o = objetos.get(r.id);
        if (!o) continue;
        vtmp.set(r.x, (r.chama ? 12.4 : 0) + o.alturaTopo + 2.5, r.z).project(camera);
        const vis = vtmp.z < 1 && vtmp.x > -1.2 && vtmp.x < 1.2 && vtmp.y > -1.2 && vtmp.y < 1.2;
        o.rotulo.style.display = vis ? '' : 'none';
        if (vis) o.rotulo.style.transform = `translate(${((vtmp.x + 1) / 2) * w}px, ${((1 - vtmp.y) / 2) * h}px) translate(-50%, -100%)`;
        if (r.chama) {
            const c = o.fogo.userData.chama;
            c.scale.set(1 + Math.sin(tempo * 0.4) * 0.06, 1 + Math.sin(tempo * 0.53) * 0.12, 1 + Math.cos(tempo * 0.4) * 0.06);
        }
        for (let i = o.bolhas.length - 1; i >= 0; i--) {
            const b = o.bolhas[i];
            if (b.userData.atraso > 0) { b.userData.atraso--; b.visible = false; continue; }
            b.visible = true;
            b.position.y += b.userData.v;
            b.position.x += Math.sin(tempo * 0.2 + i) * 0.01;
            if (b.position.y > b.userData.topo) { o.corpo.remove(b); o.bolhas.splice(i, 1); }
        }
    }
    renderer.render(cena, camera);
}

/* ================= interação: seleção, arrastar, verter ================= */

const raycaster = new THREE.Raycaster();
const ponteiro = new THREE.Vector2();
const planoMesa = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function ndc(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ponteiro, camera);
}
function recSob(e) {
    ndc(e);
    const alvos = [];
    for (const o of objetos.values()) alvos.push(o.grupo);
    const hits = raycaster.intersectObjects(alvos, true).filter((h) => h.object.userData.rid && h.object.visible);
    const hit = hits.find((h) => !h.object.userData.suporte && h.distance - hits[0].distance < 20) || hits[0];
    return hit ? recPorId(hit.object.userData.rid) : null;
}
function pontoMesa(e) {
    ndc(e);
    const p = new THREE.Vector3();
    return raycaster.ray.intersectPlane(planoMesa, p) ? p : null;
}
const raioBase = (r) => Math.max(2, VIDRARIAS[r.tipo].perfil[0][0] * r.escala + (r.tipo === 'bureta' ? 2 : 0));
const limitar = (r) => { r.x = Math.max(-85, Math.min(85, r.x)); r.z = Math.max(-40, Math.min(40, r.z)); };

let arraste = null;
function aoPressionar(e) {
    if (e.button !== 0 || e.shiftKey) return;
    if (preencher?.clicar(e)) return; // modo preencher: o clique pergunta sobre o recipiente (no soltar)
    fecharFicha();
    const rec = recSob(e);
    if (!rec) { arraste = { vazio: true, x: e.clientX, y: e.clientY }; return; }
    controles.enabled = false;
    const p = pontoMesa(e);
    arraste = { rec, x: e.clientX, y: e.clientY, dx: p ? rec.x - p.x : 0, dz: p ? rec.z - p.z : 0, x0: rec.x, z0: rec.z, moveu: false, alvo: null };
    renderer.domElement.setPointerCapture(e.pointerId);
}
renderer.domElement.addEventListener('pointermove', (e) => {
    if (!arraste?.rec) {
        if (!arraste) renderer.domElement.style.cursor = recSob(e) ? (somenteLeitura ? 'pointer' : 'grab') : '';
        return;
    }
    if (somenteLeitura) return;
    if (!arraste.moveu && Math.hypot(e.clientX - arraste.x, e.clientY - arraste.y) < 5) return;
    arraste.moveu = true;
    renderer.domElement.style.cursor = 'grabbing';
    const p = pontoMesa(e);
    if (!p) return;
    const r = arraste.rec;
    r.x = p.x + arraste.dx; r.z = p.z + arraste.dz;
    limitar(r);
    const o = objetos.get(r.id);
    o.grupo.position.set(r.x, (r.chama ? 12.4 : 0) + 1.5, r.z);
    let alvo = null, dm = Infinity;
    for (const q of mesa().recs) {
        if (q === r) continue;
        const d = Math.hypot(q.x - r.x, q.z - r.z);
        if (d < raioBase(q) + raioBase(r) * 0.6 + 1 && d < dm) { dm = d; alvo = q; }
    }
    {
        // o recipiente sob o ponteiro tem prioridade sobre o mais próximo
        ndc(e);
        const outros = [...objetos].filter(([id]) => id !== r.id).map(([, ob]) => ob.grupo);
        const h = raycaster.intersectObjects(outros, true).find((x) => x.object.userData.rid && !x.object.userData.suporte);
        const q = h && recPorId(h.object.userData.rid);
        if (q && Math.hypot(q.x - r.x, q.z - r.z) < raioBase(q) + raioBase(r) + 10) alvo = q;
    }
    for (const [id, ob] of objetos) {
        ob.anel.visible = id === selecionado || (alvo && id === alvo.id);
        ob.anel.material.color.set(alvo && id === alvo.id ? 0x4fd1a1 : 0x8fb3ff);
    }
    arraste.alvo = alvo;
});
renderer.domElement.addEventListener('pointerup', (e) => {
    if (preencher?.soltar(e)) return;
    const a = arraste;
    arraste = null;
    controles.enabled = true;
    renderer.domElement.style.cursor = '';
    if (!a) return;
    if (a.vazio) {
        if (Math.hypot(e.clientX - a.x, e.clientY - a.y) < 5) { selecionar(null); }
        return;
    }
    if (!a.moveu) { selecionar(a.rec.id); fichaRec(a.rec, e.clientX, e.clientY); return; }
    const r = a.rec;
    for (const ob of objetos.values()) ob.anel.material.color.set(0x8fb3ff);
    if (a.alvo) {
        const alvo = a.alvo;
        r.x = a.x0; r.z = a.z0;
        atualizarVisual(r);
        menuVerter(r, alvo, e.clientX, e.clientY);
    } else {
        atualizarVisual(r);
        marcarAlterado();
    }
    sincronizarCena();
});

function menuVerter(origem, destino, x, y) {
    const itens = opcoesVolume(origem, (v) => verter(origem, destino, v));
    if (!itens.length) { aviso(`${origem.nome} está vazio.`, 'erro'); return; }
    abrirMenu([{ titulo: `Verter ${origem.nome} → ${destino.nome}` }, ...itens], x, y);
}
function opcoesVolume(origem, fazer) {
    const an = origem._an || analisar(origem.itens);
    const V = an.Vliq;
    if (V <= 0 && !an.solidos.length && !an.gases.length) return [];
    const lista = [{ rotulo: `Tudo (${sig(V, 4)} mL${an.solidos.length ? ' + sólidos' : ''})`, acao: () => fazer('tudo') }];
    for (const v of [50, 25, 10, 5, 1, 0.5, 0.1]) if (v < V * 0.999) lista.push({ rotulo: `${String(v).replace('.', ',')} mL`, acao: () => fazer(v) });
    if (V > 0.05) lista.push({ rotulo: '1 gota (0,05 mL)', acao: () => fazer(0.05) });
    if (V > 0) lista.push({ rotulo: 'Outro volume…', acao: async () => {
        const t = await pedirTexto({ titulo: 'Volume a verter', rotulo: `mL (disponível: ${sig(V, 4)} mL)`, valor: '1' });
        const n = lerNumero(t);
        if (n > 0) fazer(Math.min(n, V));
    } });
    return lista;
}

/* ================= química nas operações ================= */

function verter(origem, destino, vol) {
    if (somenteLeitura) return;
    const anD0 = analisar(destino.itens, destino.T);
    const { porcao, resto, V } = separarPorcao(origem.itens, vol);
    if (!porcao.length) return aviso('Nada para verter.', 'erro');
    const T0 = temperaturaMistura(destino.itens, destino.T, porcao, origem.T);
    const mistura = juntar(destino.itens, porcao);
    origem.itens = resto;
    const r = estabilizar(mistura, T0, { chama: destino.chama });
    destino.itens = r.pool.serializar();
    destino.T = r.T;
    let an = analisar(destino.itens, destino.T);
    if (an.Vliq > capDe(destino) * 1.03) {
        const excesso = an.Vliq - capDe(destino);
        const { resto: fica } = separarPorcao(destino.itens, excesso);
        destino.itens = fica;
        aviso(`${destino.nome} transbordou: ${sig(excesso, 3)} mL se perderam.`, 'erro');
        an = analisar(destino.itens, destino.T);
    }
    // curva de titulação
    if (an.pH && vol !== 'tudo' || (an.pH && origem.tipo === 'bureta')) {
        if (!destino.curva || destino.curva.de !== origem.id) destino.curva = { de: origem.id, nome: origem.nome, pts: anD0.pH ? [[0, anD0.pH.pH]] : [] };
        const ult = destino.curva.pts.length ? destino.curva.pts[destino.curva.pts.length - 1][0] : 0;
        destino.curva.pts.push([+(ult + V).toFixed(4), an.pH.pH]);
        if (destino.curva.pts.length > 400) destino.curva.pts.shift();
    }
    const desc = `${sig(V, 4)} mL de ${origem.nome} vertidos em ${destino.nome}`;
    registrar(destino, desc, r, mistura, T0, anD0);
    selecionado = destino.id;
    sincronizarCena();
    renderTudo();
    marcarAlterado();
}

function adicionar(rec, itens, descricao) {
    if (somenteLeitura) return;
    const anD0 = analisar(rec.itens, rec.T);
    const mistura = juntar(rec.itens, itens);
    const T0 = temperaturaMistura(rec.itens, rec.T, itens, 25);
    const r = estabilizar(mistura, T0, { chama: rec.chama });
    rec.itens = r.pool.serializar();
    rec.T = r.T;
    const an = analisar(rec.itens, rec.T);
    if (an.Vliq > capDe(rec) * 1.03) aviso(`Atenção: ${sig(an.Vliq, 4)} mL não cabem em ${rec.nome} (${sig(capDe(rec), 4)} mL). Use um recipiente maior ou Aumentar.`, 'erro');
    registrar(rec, descricao, r, mistura, T0, anD0);
    selecionado = rec.id;
    sincronizarCena();
    renderTudo();
    marcarAlterado();
}

const RELEVANTES = new Set(['neutralização', 'precipitação', 'efervescência', 'ácido-base', 'oxirredução', 'combustão', 'decomposição', 'cristalização', 'extração']);
function compactarEvento(e) {
    return {
        tipo: e.tipo, titulo: e.titulo, eqm: e.equacaoMolecular || null, eqi: e.equacaoIonica, obs: e.obs || '', dH: e.dH, q: e.q ?? null, xi: e.xi,
        lim: e.limitante || null, reag: e.reagentes || null, prod: e.produtos || null, lib: e.liberado || [], ionica: e.ionica,
        silencioso: !!e.silencioso && !RELEVANTES.has(e.tipo), matriz: e.molecular?.balanco ? { linhas: e.molecular.balanco.linhas, m: e.molecular.balanco.matriz, especies: [...e.molecular.reag, ...e.molecular.prod].map(([, k]) => k) } : (e.balancoIonico?.matriz ? { linhas: e.balancoIonico.linhas, m: e.balancoIonico.matriz, especies: [...e.ladosIonicos.reag, ...e.ladosIonicos.prod].map(([, k]) => k) } : null),
    };
}

function registrar(rec, descricao, r, mistura, T0, anD0) {
    const an = analisar(rec.itens, rec.T);
    const entrada = {
        quando: new Date().toISOString(), desc: descricao, rec: rec.id, nomeRec: rec.nome,
        eventos: r.eventos.map(compactarEvento), T0, T1: rec.T, C: r.C, q: r.qTotal,
        pH0: anD0?.pH?.pH ?? null, pH1: an.pH?.pH ?? null, tampao: an.pH?.tampao || null,
        indicadores: an.pH ? an.indicadores.filter((x, i, a) => a.indexOf(x) === i && INDICADORES[x]).map((ind) => {
            const I = INDICADORES[ind], p = I.pontos;
            const estado = (v) => (v === null || v === undefined ? null : v < p[0][0] ? 0 : v > p[p.length - 1][0] ? 2 : 1);
            const a0 = estado(anD0?.pH?.pH), a1 = estado(an.pH.pH);
            return a0 !== null && a0 !== a1 ? `${I.nome[0].toUpperCase() + I.nome.slice(1)}: ${I.estados[a0]} → ${I.estados[a1]} (viragem entre pH ${String(p[0][0]).replace('.', ',')} e ${String(p[p.length - 1][0]).replace('.', ',')})` : `${I.nome[0].toUpperCase() + I.nome.slice(1)}: ${I.estados[a1]}`;
        }) : [],
    };
    const m = mesa();
    m.log.push(entrada);
    if (m.log.length > 14) m.log.shift();
    rec.ultima = { antes: mistura.map((i) => ({ k: i.k, fase: i.fase, n: i.n })), eventos: r.eventos.map((e) => ({ tipo: e.tipo, ionica: e.ionica, xi: e.xi })) };
    const gases = r.eventos.flatMap((e) => e.liberado || []);
    if (gases.length) soltarBolhas(rec, Math.min(120, 30 + gases.length * 20));
    const relev = entrada.eventos.filter((e) => !e.silencioso);
    if (relev.length) aviso(relev.map((e) => e.titulo).join(' · '));
}

/* ================= aquecimento, evaporação e resfriamento ================= */

setInterval(() => {
    if (somenteLeitura || !mesa()) return;
    let mudou = false;
    for (const rec of mesa().recs) {
        const pool = new Pool(rec.itens);
        const C = capacidadeCalorifica(pool) || 0;
        if (rec.chama) {
            const Q = 1000; // 400 W por 2,5 s simulados
            const liq = pool.itens().filter((i) => i.fase === 'l' || (i.fase === 'aq' && especie(i.k).est === 'l' && !IONS[i.k]));
            const vol = liq.map((i) => ({ i, pe: especie(i.k).pe ?? 300 })).sort((a, b) => a.pe - b.pe)[0];
            if (vol && rec.T >= vol.pe - 0.05 && VAPORIZACAO[vol.i.k]) {
                const dm = Q / VAPORIZACAO[vol.i.k];
                const dn = Math.min(vol.i.n, dm / especie(vol.i.k).M);
                pool.add(vol.i.k, vol.i.fase, -dn);
                rec.T = vol.pe;
            } else {
                rec.T = Math.min(vol ? vol.pe : 400, rec.T + Q / Math.max(C, 20));
            }
            const r = estabilizar(pool, rec.T, { chama: true });
            rec.itens = r.pool.serializar();
            rec.T = r.T;
            const novos = r.eventos.map(compactarEvento).filter((e) => !e.silencioso);
            if (novos.length) {
                const ult = mesa().log[mesa().log.length - 1];
                if (!ult || ult.rec !== rec.id || ult.desc !== 'Aquecimento' || ult.eventos.map((x) => x.titulo).join() !== novos.map((x) => x.titulo).join()) {
                    registrar(rec, 'Aquecimento', r, pool.serializar(), rec.T, null);
                } else {
                    for (const e of novos) { const j = ult.eventos.find((x) => x.titulo === e.titulo); if (j) j.xi += e.xi; }
                }
            }
            mudou = true;
        } else if (Math.abs(rec.T - 25) > 0.05 && rec.itens.length) {
            const Tant = rec.T;
            rec.T += (25 - rec.T) * 0.012;
            if (Math.abs(rec.T - (rec._Test ?? Tant)) > 1.5) {
                rec._Test = rec.T;
                const r = estabilizar(rec.itens, rec.T, {});
                rec.itens = r.pool.serializar();
                rec.T = r.T;
                if (r.eventos.some((e) => e.tipo === 'cristalização')) registrar(rec, 'Resfriamento', r, rec.itens, rec.T, null);
            }
            mudou = true;
        }
    }
    if (mudou) {
        for (const r of mesa().recs) atualizarVisual(r);
        const sel = recPorId(selecionado);
        if (sel) {
            const chave = JSON.stringify(sel.itens);
            if (chave !== chaveSel && performance.now() - ultimoRender > 1500) { ultimoRender = performance.now(); renderSelecionado(); }
            else { const b = document.querySelector("#qmc-sel [data-temp]"); if (b) b.textContent = sel.T.toFixed(1).replace(".", ",") + " °C"; }
        }
    }
}, 250);

/* ================= painel ================= */

function selecionar(id) {
    selecionado = id;
    for (const [rid, o] of objetos) o.anel.visible = rid === id;
    renderSelecionado();
    renderReacao();
}

function linhaEsp(e) {
    return `<tr><td>${esc(fmtEsp(e.k, e.fase))}</td><td class="mono">${num(e.n, 4)}</td><td class="mono">${num(e.m, 3)}</td><td class="mono">${e.c !== null ? num(e.c, 4) : '—'}</td></tr>`;
}

let chaveSel = '', ultimoRender = 0;
function renderSelecionado() {
    const caixa = $('#qmc-sel');
    const rec = recPorId(selecionado);
    if (!rec) { caixa.innerHTML = '<p class="qmc-vazio">Clique num recipiente da mesa. Arraste um recipiente sobre outro para verter.</p>'; renderCurva(null); return; }
    const an = rec._an || analisar(rec.itens, rec.T);
    chaveSel = JSON.stringify(rec.itens);
    const esp = an.especies.filter((e) => e.n > 1e-12);
    const fasesTxt = [];
    if (an.aq.V > 0) fasesTxt.push(`aquosa/polar ${sig(an.aq.V, 4)} mL (ρ ≈ ${sig(an.aq.dens, 3)} g/mL)`);
    if (an.org.V > 0) fasesTxt.push(`orgânica/apolar ${sig(an.org.V, 4)} mL (ρ ≈ ${sig(an.org.dens, 3)} g/mL)`);
    const solidos = an.solidos.map((s) => `${fmtFormula(s.k)} ${num(s.m, 3)} g`).join(', ');
    const ph = an.pH;
    caixa.innerHTML = `
        <div class="qmc-cab"><strong>${esc(rec.nome)}</strong><span class="mono pequeno">${esc(VIDRARIAS[rec.tipo].nome)} · ${sig(capDe(rec), 4)} mL</span></div>
        <div class="qmc-numeros">
            <div><span>Volume</span><b>${sig(an.Vliq, 4)} mL</b></div>
            <div><span>Temperatura</span><b data-temp>${rec.T.toFixed(1).replace('.', ',')} °C</b></div>
            <div><span>pH</span><b>${ph ? ph.pH.toFixed(2).replace('.', ',') : '—'}</b></div>
            <div><span>Massa</span><b>${sig(an.massa, 4)} g</b></div>
        </div>
        ${fasesTxt.length ? `<p class="pequeno">${fasesTxt.length > 1 ? '<b>Duas fases</b> (imiscíveis; a menos densa fica em cima): ' : 'Fase '}${esc(fasesTxt.join(' · '))}</p>` : ''}
        ${solidos ? `<p class="pequeno">Sólido no fundo: ${esc(solidos)}</p>` : ''}
        ${ph?.tampao ? `<p class="pequeno qmc-ok">Tampão ${esc(ph.tampao.sistema)}: pH ≈ pKa + log([${esc(fmtFormula(ph.tampao.base))}]/[${esc(fmtFormula(ph.tampao.ha))}]) = ${ph.tampao.pKa.toFixed(2).replace('.', ',')} + log ${sig(ph.tampao.razao, 3)} = ${ph.tampao.pH.toFixed(2).replace('.', ',')}</p>` : ''}
        ${ph ? `<p class="pequeno mono">[H₃O⁺] = ${num(ph.h)} mol/L · [OH⁻] = ${num(ph.oh)} mol/L · pOH ${ph.pOH.toFixed(2).replace('.', ',')}</p>` : ''}
        ${esp.length ? `<table class="tabela-lab qmc-tab"><thead><tr><th>espécie</th><th>n (mol)</th><th>m (g)</th><th>C (mol/L)</th></tr></thead><tbody>${esp.map(linhaEsp).join('')}</tbody></table>` : '<p class="qmc-vazio">Vazio.</p>'}
        ${rec.det?.nota || rec.det?.campos?.length ? `<p class="pequeno">${esc(rec.det.nota || '')}${(rec.det.campos || []).map((c) => ` · <b>${esc(c.chave)}</b>: ${esc(c.valor)}`).join('')}</p>` : ''}
        <div class="lab-linha qmc-botoes">
            ${somenteLeitura ? '' : `<button type="button" class="botao botao-pequeno" data-a="add">+ Substância</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" data-a="verter">Verter em…</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" data-a="quente">Aquecer</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" data-a="frio">Resfriar</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" data-a="chama">${rec.chama ? 'Apagar chama' : 'Chama'}</button>`}
            <button type="button" class="botao botao-fantasma botao-pequeno" data-a="mol">Moléculas</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" data-a="zoom">Zoom molecular</button>
        </div>`;
    caixa.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', (ev) => {
        const r = b.getBoundingClientRect();
        const a = b.dataset.a;
        if (a === 'add') dialogoAdicionar({ destino: rec.id });
        if (a === 'verter') abrirMenu(itensVerterPara(rec), r.left, r.bottom + 4);
        if (a === 'quente') aquecer(rec, 10);
        if (a === 'frio') aquecer(rec, -10);
        if (a === 'chama') alternarChama(rec);
        if (a === 'mol') abrirJanela('moleculas', { rec });
        if (a === 'zoom') abrirJanela('zoom', { rec });
    }));
    renderCurva(rec);
}

function itensVerterPara(rec) {
    const outros = mesa().recs.filter((q) => q !== rec);
    if (!outros.length) return [{ rotulo: 'Não há outro recipiente na mesa', desativado: true }];
    return outros.map((q) => ({ rotulo: q.nome, itens: opcoesVolume(rec, (v) => verter(rec, q, v)) }));
}

function aquecer(rec, dT) {
    if (somenteLeitura) return;
    const r = estabilizar(rec.itens, rec.T + dT, { chama: rec.chama });
    rec.itens = r.pool.serializar();
    rec.T = r.T;
    rec._Test = rec.T;
    if (r.eventos.some((e) => !e.silencioso || e.tipo === 'dissolução')) registrar(rec, dT > 0 ? `Aquecido +${dT} °C` : `Resfriado ${dT} °C`, r, rec.itens, rec.T, null);
    atualizarVisual(rec);
    renderTudo();
    marcarAlterado();
}

function alternarChama(rec) {
    if (somenteLeitura) return;
    rec.chama = !rec.chama;
    if (rec.chama) {
        const antes = rec.itens;
        const r = estabilizar(rec.itens, rec.T, { chama: true });
        rec.itens = r.pool.serializar();
        rec.T = r.T;
        if (r.eventos.length) registrar(rec, 'Chama acesa', r, antes, rec.T, null);
        aviso('Bico de Bunsen aceso: o conteúdo aquece; líquidos fervem e evaporam (o mais volátil primeiro).');
    }
    atualizarVisual(rec, true);
    renderTudo();
    marcarAlterado();
}

function fmtKJ(v) { return v === null || v === undefined ? 'não tabelado' : `${sig(v, 4)} kJ`; }

function htmlEvento(e) {
    const linhasR = (e.reag || []).map((r) => `<tr><td>${esc(fmtEsp(r.k, r.f))}</td><td class="mono">${r.antes === null ? 'ar (excesso)' : num(r.antes, 4)}</td><td class="mono">${num(r.consumido, 4)}</td><td class="mono">${r.depois === null ? '—' : num(r.depois, 4)}</td><td class="mono">${num(r.consumido * (r.M || 0), 3)}</td></tr>`).join('');
    const linhasP = (e.prod || []).map((p) => `<tr><td>${esc(fmtEsp(p.k, p.f))}</td><td class="mono">${num(p.n, 4)}</td><td class="mono">${num(p.m, 4)}</td></tr>`).join('');
    const lim = e.lim ? fmtEsp(e.lim[0], e.lim[1]) : null;
    const exc = (e.reag || []).filter((r) => e.lim && !(r.k === e.lim[0] && r.f === e.lim[1]) && r.depois > Math.max(1e-12, (r.antes || 0) * 1e-3));
    const principal = (e.prod || []).find((p) => p.k !== 'H2O' && p.f !== 'aq') || (e.prod || []).find((p) => p.k !== 'H2O') || (e.prod || [])[0];
    const gases = Object.entries((e.lib || []).reduce((a, [k, n]) => ({ ...a, [k]: (a[k] || 0) + n }), {}));
    const matriz = e.matriz ? `<details class="qmc-det"><summary>Matriz de átomos usada no balanceamento</summary><table class="tabela-lab qmc-matriz"><tr><th></th>${e.matriz.especies.map((k) => `<th>${esc(fmtFormula(k))}</th>`).join('')}</tr>${e.matriz.linhas.map((l, i) => `<tr><th>${esc(l)}</th>${e.matriz.m[i].map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')}</table><p class="pequeno">Colunas dos produtos com sinal negativo; os coeficientes são o vetor inteiro positivo do núcleo (A·x = 0).</p></details>` : '';
    return `<div class="qmc-ev" data-tipo="${esc(e.tipo)}">
        <p class="qmc-ev-tit"><span class="qmc-tag">${esc(e.tipo)}</span> ${esc(e.titulo)}</p>
        ${e.eqm ? `<p class="qmc-eq">${esc(e.eqm)}</p><p class="qmc-eq qmc-eqi">iônica: ${esc(e.eqi)}</p>` : `<p class="qmc-eq">${esc(e.eqi)}</p>`}
        ${linhasR ? `<table class="tabela-lab qmc-tab"><thead><tr><th>reagente</th><th>antes (mol)</th><th>reage</th><th>depois</th><th>m reage (g)</th></tr></thead><tbody>${linhasR}</tbody></table>` : ''}
        ${linhasP ? `<table class="tabela-lab qmc-tab"><thead><tr><th>produto</th><th>formado (mol)</th><th>massa (g)</th></tr></thead><tbody>${linhasP}</tbody></table>` : ''}
        ${lim ? `<p class="pequeno">Reagente limitante: <b>${esc(lim)}</b>${exc.length ? ` · em excesso: ${exc.map((r) => `<b>${esc(fmtEsp(r.k, r.f))}</b> (sobra ${num(r.depois, 4)} mol = ${num(r.depois * (r.M || 0), 3)} g)`).join(', ')}` : ' · proporção estequiométrica exata'}</p>` : ''}
        ${principal ? `<p class="pequeno">Rendimento teórico: ${num(principal.n, 4)} mol = <b>${num(principal.m, 4)} g</b> de ${esc(fmtFormula(principal.k))}</p>` : ''}
        <p class="pequeno">ΔH° = ${e.dH === null || e.dH === undefined ? 'não tabelado' : `${sig(e.dH, 4)} kJ por mol de reação (como escrita)`}${e.q !== null && e.q !== undefined ? ` · q = ${fmtKJ(e.q)} (${e.q < 0 ? 'liberado' : 'absorvido'})` : ''}</p>
        ${gases.length ? `<p class="pequeno">Gás liberado: ${gases.map(([k, n]) => `${esc(fmtFormula(k))} ${num(n, 4)} mol ≈ ${sig(n * 24465, 3)} mL a 25 °C, 1 atm`).join(' · ')}</p>` : ''}
        ${e.obs ? `<p class="qmc-obs">${esc(e.obs)}</p>` : ''}
        ${matriz}
    </div>`;
}

function renderReacao() {
    const caixa = $('#qmc-reacao');
    const log = mesa()?.log || [];
    if (!log.length) { caixa.innerHTML = '<p class="qmc-vazio">Misture ou adicione algo para ver a equação balanceada, os mols, o limitante, o pH e o ΔH.</p>'; return; }
    const e = log[log.length - 1];
    const relev = e.eventos.filter((x) => !x.silencioso);
    const silenciosos = e.eventos.filter((x) => x.silencioso);
    const dT = e.T1 - e.T0;
    caixa.innerHTML = `
        <p class="pequeno mono">${new Date(e.quando).toLocaleTimeString('pt-BR')} · ${esc(e.nomeRec)}</p>
        <p><b>${esc(e.desc)}</b></p>
        ${relev.length ? relev.map(htmlEvento).join('') : '<p class="pequeno">Nenhuma reação química: só mistura/dissolução (diluição: C₁V₁ = C₂V₂).</p>'}
        ${(e.indicadores || []).map((t) => `<p class="qmc-obs">${esc(t)}</p>`).join('')}
        ${silenciosos.length ? `<p class="pequeno">Também: ${silenciosos.map((s) => `${esc(s.titulo)}${s.dH !== null && s.dH !== undefined ? ` (ΔH = ${sig(s.dH, 3)} kJ/mol)` : ''}`).join(' · ')}</p>` : ''}
        <p class="pequeno">Temperatura: ${e.T0.toFixed(1).replace('.', ',')} → ${e.T1.toFixed(1).replace('.', ',')} °C${Math.abs(dT) > 0.01 && e.C ? ` (ΔT = −q/(m·c) = ${sig(-e.q, 3)} kJ / ${sig(e.C, 4)} J·K⁻¹ = ${dT > 0 ? '+' : ''}${dT.toFixed(2).replace('.', ',')} °C, sem perdas)` : ''}${e.pH1 !== null ? ` · pH ${e.pH0 !== null ? e.pH0.toFixed(2).replace('.', ',') + ' → ' : ''}${e.pH1.toFixed(2).replace('.', ',')}` : ''}</p>
        ${log.length > 1 ? `<details class="qmc-det"><summary>Histórico desta mesa (${log.length})</summary><ul class="qmc-hist">${log.slice(0, -1).reverse().map((l) => `<li><span class="mono pequeno">${new Date(l.quando).toLocaleTimeString('pt-BR')}</span> ${esc(l.desc)}${l.eventos.filter((x) => !x.silencioso).map((x) => `<br><span class="qmc-eq">${esc(x.eqm || x.eqi)}</span>`).join('')}</li>`).join('')}</ul></details>` : ''}`;
}

function renderCurva(rec) {
    const sec = $('#qmc-curva-sec');
    if (!rec || !rec.curva || rec.curva.pts.length < 2) { sec.hidden = true; return; }
    sec.hidden = false;
    const cv = $('#qmc-curva');
    const W = cv.clientWidth || 300, H = 190;
    cv.width = W * devicePixelRatio; cv.height = H * devicePixelRatio;
    cv.style.height = H + 'px';
    const g = cv.getContext('2d');
    g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const cor = (n) => css.getPropertyValue(n).trim();
    const pts = rec.curva.pts;
    const vmax = Math.max(...pts.map((p) => p[0]), 1);
    const X = (v) => 30 + ((W - 40) * v) / vmax, Y = (p) => H - 22 - ((H - 32) * p) / 14;
    g.clearRect(0, 0, W, H);
    g.strokeStyle = cor('--linha'); g.lineWidth = 1; g.font = '10px ' + cor('--mono'); g.fillStyle = cor('--texto-3');
    for (let p = 0; p <= 14; p += 2) { g.beginPath(); g.moveTo(30, Y(p)); g.lineTo(W - 10, Y(p)); g.stroke(); g.fillText(String(p), 8, Y(p) + 3); }
    g.fillText(`V (mL) de ${rec.curva.nome}`.slice(0, 34), 32, H - 6);
    g.fillText(sig(vmax, 3), W - 34, H - 6);
    let melhor = null;
    for (let i = 1; i < pts.length; i++) {
        const dv = pts[i][0] - pts[i - 1][0];
        if (dv <= 0) continue;
        const d = (pts[i][1] - pts[i - 1][1]) / dv;
        if (!melhor || Math.abs(d) > Math.abs(melhor.d)) melhor = { d, v: (pts[i][0] + pts[i - 1][0]) / 2, p: (pts[i][1] + pts[i - 1][1]) / 2 };
    }
    g.strokeStyle = cor('--acento'); g.lineWidth = 2; g.beginPath();
    pts.forEach(([v, p], i) => (i ? g.lineTo(X(v), Y(p)) : g.moveTo(X(v), Y(p))));
    g.stroke();
    g.fillStyle = cor('--acento');
    for (const [v, p] of pts) { g.beginPath(); g.arc(X(v), Y(p), 2.2, 0, 6.29); g.fill(); }
    const info = $('#qmc-curva-info');
    if (melhor && Math.abs(melhor.d) > 0.5 && pts.length > 3) {
        g.strokeStyle = cor('--certo'); g.setLineDash([4, 3]); g.beginPath(); g.moveTo(X(melhor.v), 10); g.lineTo(X(melhor.v), H - 22); g.stroke(); g.setLineDash([]);
        info.textContent = `Maior salto de pH em ≈ ${sig(melhor.v, 4)} mL (pH ≈ ${melhor.p.toFixed(2).replace('.', ',')}): ponto de equivalência estimado. Pontos: ${pts.length}.`;
    } else info.textContent = `Pontos: ${pts.length}. Verta aos poucos (1 mL, 0,1 mL, gotas) perto da equivalência para ver o salto.`;
}

function renderMesas() {
    const abas = $('#qmc-abas');
    abas.innerHTML = mesas.map((m, i) => `<button type="button" class="qmc-aba${i === ativa ? ' ativa' : ''}" data-i="${i}">${esc(m.nome)} <span class="mono">${m.recs.length}</span></button>`).join('')
        + (somenteLeitura ? '' : '<button type="button" class="qmc-aba qmc-aba-mais" data-nova title="Nova mesa">+ mesa</button>');
    abas.querySelectorAll('[data-i]').forEach((b) => {
        b.addEventListener('click', () => trocarMesa(+b.dataset.i));
        b.addEventListener('dblclick', () => !somenteLeitura && renomearMesa(+b.dataset.i));
        b.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            const i = +b.dataset.i;
            abrirMenu(somenteLeitura ? [{ rotulo: 'Abrir', acao: () => trocarMesa(i) }] : [
                { titulo: mesas[i].nome },
                { rotulo: 'Renomear', acao: () => renomearMesa(i) },
                { rotulo: 'Duplicar mesa', acao: () => duplicarMesa(i) },
                { rotulo: 'Limpar histórico', acao: () => { mesas[i].log = []; renderReacao(); marcarAlterado(); } },
                '-',
                { rotulo: 'Excluir mesa', perigo: true, desativado: mesas.length < 2, acao: () => excluirMesa(i) },
            ], e.clientX, e.clientY);
        });
    });
    abas.querySelector('[data-nova]')?.addEventListener('click', novaMesa);
}
function trocarMesa(i) {
    ativa = i;
    selecionado = null;
    fecharFicha();
    sincronizarCena();
    renderTudo();
    enquadrar();
}
function novaMesa() {
    mesas.push({ id: uid(), nome: `Mesa ${mesas.length + 1}`, recs: [], log: [] });
    trocarMesa(mesas.length - 1);
    marcarAlterado();
    aviso('Mesa nova. Crie vidrarias pelo painel ou com o botão direito.');
}
async function renomearMesa(i) {
    const t = await pedirTexto({ titulo: 'Nome da mesa', valor: mesas[i].nome, max: 40 });
    if (t) { mesas[i].nome = t; renderMesas(); marcarAlterado(); }
}
function duplicarMesa(i) {
    const c = JSON.parse(JSON.stringify(mesas[i], (k, v) => (k === '_an' || k === '_Test' ? undefined : v)));
    c.id = uid(); c.nome += ' (cópia)';
    c.recs.forEach((r) => { r.id = uid(); });
    mesas.splice(i + 1, 0, c);
    trocarMesa(i + 1);
    marcarAlterado();
}
function excluirMesa(i) {
    if (mesas.length < 2 || !confirm(`Excluir "${mesas[i].nome}" e tudo que está nela?`)) return;
    mesas.splice(i, 1);
    trocarMesa(Math.min(ativa, mesas.length - 1));
    marcarAlterado();
}

function renderTudo() {
    renderMesas();
    renderSelecionado();
    renderReacao();
}

/* ================= biblioteca ================= */

const CATEGORIAS = ['Solventes', 'Sais', 'Ácidos', 'Bases', 'Metais', 'Oxidantes', 'Orgânicos', 'Indicadores', 'Gases', 'Produtos'];
let catAtiva = 'Todas', busca = '';
function renderBiblioteca() {
    $('#qmc-vidrarias').innerHTML = Object.entries(VIDRARIAS).map(([k, v]) => `<button type="button" class="lab-chip" data-v="${k}">${esc(v.nome)} <span class="mono">${v.cap} mL</span></button>`).join('');
    $('#qmc-vidrarias').querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => criarVidraria(b.dataset.v)));
    $('#qmc-cats').innerHTML = ['Todas', ...CATEGORIAS].map((c) => `<button type="button" class="lab-chip${c === catAtiva ? ' ativo' : ''}" data-c="${c}">${c}</button>`).join('');
    $('#qmc-cats').querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { catAtiva = b.dataset.c; renderBiblioteca(); }));
    const q = busca.toLowerCase();
    const lista = Object.values(SUBSTANCIAS).filter((s) => (catAtiva === 'Todas' || s.cat === catAtiva) && (!q || s.nome.toLowerCase().includes(q) || s.id.toLowerCase().includes(q) || (s.iupac || '').toLowerCase().includes(q)));
    $('#qmc-reagentes').innerHTML = lista.map((s) => `<li data-s="${esc(s.id)}"><span>${esc(s.nome)}</span><span class="mono">${esc(fmtFormula(s.f))}</span></li>`).join('') || '<li class="qmc-vazio">Nada encontrado.</li>';
    $('#qmc-reagentes').querySelectorAll('[data-s]').forEach((li) => li.addEventListener('click', (e) => fichaSubstancia(li.dataset.s, e.clientX, e.clientY)));
    $('#qmc-solucoes').innerHTML = SOLUCOES.map((s) => `<button type="button" class="lab-chip" data-sol="${s.id}">${esc(s.nome)}</button>`).join('');
    $('#qmc-solucoes').querySelectorAll('[data-sol]').forEach((b) => b.addEventListener('click', () => dialogoAdicionar({ destino: selecionado, solucao: b.dataset.sol })));
}

function lugarLivre() {
    const cands = [];
    for (let i = -6; i <= 6; i++) for (let j = -2; j <= 2; j++) cands.push([i * 12, j * 12]);
    cands.sort((a, b) => Math.hypot(a[0], a[1] * 1.5) - Math.hypot(b[0], b[1] * 1.5));
    for (const [x, z] of cands) if (mesa().recs.every((r) => Math.hypot(r.x - x, r.z - z) > raioBase(r) + 7)) return [x, z];
    return [0, 0];
}
function criarVidraria(tipo, x, z) {
    if (somenteLeitura) return;
    if (x === undefined) [x, z] = lugarLivre();
    const r = novoRec(tipo, x, z);
    limitar(r);
    mesa().recs.push(r);
    selecionado = r.id;
    sincronizarCena();
    renderTudo();
    marcarAlterado();
    return r;
}

function dadosSubstancia(s) {
    const sol = typeof s.sol === 'number' ? `${String(s.sol).replace('.', ',')} g/100 g de água (25 °C)` : s.sol;
    const dhf = Object.entries(s.dhf || {}).map(([f, v]) => `${sig(v, 5)} kJ/mol (${f})`).join(' · ') || 'não tabelado';
    let comp = '';
    try { comp = composicao(s.f).map((c) => `${c.e} ${c.pct.toFixed(2).replace('.', ',')}%`).join(' · '); } catch (e) { /* */ }
    return [
        ['Fórmula', fmtFormula(s.f)],
        ['Nome IUPAC', s.iupac || s.nome],
        ['Massa molar', `${num(s.M, 3)} g/mol`],
        ['Estado a 25 °C', { s: 'sólido', l: 'líquido', g: 'gás' }[s.est] || '—'],
        ['Densidade', s.dens ? `${String(s.dens).replace('.', ',')} ${s.est === 'g' ? 'g/L' : 'g/mL'}` : '—'],
        ['Solubilidade em água', sol || '—'],
        ['Polaridade', s.pol || '—'],
        ...(s.mu !== undefined && s.mu !== null ? [['Momento dipolar', `${String(s.mu).replace('.', ',')} D`]] : []),
        ...(s.pk ? [['Ácido-base / potenciais', s.pk]] : []),
        ['Fusão / ebulição', `${s.pf ?? '—'} °C / ${s.pe ?? '—'} °C`],
        ['ΔH°f', dhf],
        ['Aparência', s.aparencia || '—'],
        ['Perigos (GHS)', s.ghs || '—'],
        ['Composição', comp],
    ];
}
function fichaSubstancia(id, x, y) {
    const s = SUBSTANCIAS[id];
    mostrarFicha(x, y, {
        titulo: s.nome, subtitulo: s.cat, linhas: dadosSubstancia(s), texto: s.nota || '',
        acoes: [
            ...(somenteLeitura ? [] : [{ rotulo: 'Adicionar…', acao: () => { fecharFicha(); dialogoAdicionar({ destino: selecionado, substancia: id }); } }]),
            ...(modeloDe(id) ? [{ rotulo: 'Ver em 3D', acao: () => { fecharFicha(); abrirJanela('moleculas', { k: id }); } }] : []),
        ],
    });
}

/* ================= diálogo de adicionar ================= */

function dialogoAdicionar({ destino = null, substancia = null, solucao = null } = {}) {
    if (somenteLeitura) return;
    const fundo = document.createElement('div');
    fundo.className = 'janela-fundo';
    const grupos = CATEGORIAS.map((c) => `<optgroup label="${c}">${Object.values(SUBSTANCIAS).filter((s) => s.cat === c).map((s) => `<option value="${esc(s.id)}">${esc(s.nome)} (${esc(fmtFormula(s.f))})</option>`).join('')}</optgroup>`).join('');
    const recs = mesa().recs.map((r) => `<option value="${r.id}">${esc(r.nome)}</option>`).join('');
    fundo.innerHTML = `<form class="janela qmc-dialogo" style="max-width:500px">
        <h3>Adicionar à mesa</h3>
        <label class="lab-campo">Destino <select name="dest">${recs}<option value="+frasco">Novo frasco de reagente</option><option value="+bequer">Novo béquer</option><option value="+tubo">Novo tubo de ensaio</option></select></label>
        <div class="lab-linha qmc-modos"><button type="button" class="lab-chip" data-m="pura">Substância</button><button type="button" class="lab-chip" data-m="sol">Solução pronta</button></div>
        <div data-p="pura">
            <label class="lab-campo">Substância <select name="s">${grupos}</select></label>
            <div class="lab-linha"><label class="lab-campo">Quantidade <input name="q" value="1" inputmode="decimal"></label>
            <label class="lab-campo">Unidade <select name="u"><option value="g">g</option><option value="mg">mg</option><option value="mol">mol</option><option value="mmol">mmol</option><option value="mL">mL</option></select></label></div>
        </div>
        <div data-p="sol" hidden>
            <label class="lab-campo">Solução <select name="sol">${SOLUCOES.map((s) => `<option value="${s.id}">${esc(s.nome)}</option>`).join('')}</select></label>
            <label class="lab-campo" data-vol>Volume (mL) <input name="v" value="25" inputmode="decimal"></label>
            <label class="lab-campo" data-gotas hidden>Gotas <input name="g" value="2" inputmode="numeric"></label>
        </div>
        <p class="qmc-previa mono pequeno"></p>
        <div class="janela-acoes"><button type="button" class="botao botao-fantasma botao-pequeno" data-cancelar>Cancelar</button><button class="botao botao-pequeno">Adicionar</button></div>
    </form>`;
    document.body.appendChild(fundo);
    const f = fundo.querySelector('form');
    let modo = solucao ? 'sol' : 'pura';
    if (destino && recPorId(destino)) f.dest.value = destino;
    else if (mesa().recs.length === 0) f.dest.value = '+bequer';
    if (substancia) f.s.value = substancia;
    if (solucao) f.sol.value = solucao;
    const unidadePadrao = () => { const s = SUBSTANCIAS[f.s.value]; f.u.value = s.est === 's' ? 'g' : 'mL'; f.q.value = s.est === 's' ? '1' : s.est === 'g' ? '100' : '10'; };
    if (!solucao) unidadePadrao();
    const previa = () => {
        fundo.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('ativo', b.dataset.m === modo));
        fundo.querySelectorAll('[data-p]').forEach((p) => { p.hidden = p.dataset.p !== modo; });
        const P = f.querySelector('.qmc-previa');
        try {
            if (modo === 'pura') {
                const s = SUBSTANCIAS[f.s.value];
                const it = itensDeQuantidade(s.id, lerNumero(f.q.value), f.u.value)[0];
                P.textContent = `M = ${num(s.M, 3)} g/mol · n = ${num(it.n, 4)} mol · m = ${num(it.n * s.M, 4)} g · ${num(it.n * 6.02214076e23, 3)} entidades` + (s.est === 'g' ? ` · V(25 °C, 1 atm) = ${sig(it.n * 24.465 * 1000, 4)} mL` : s.dens && s.est === 'l' ? ` · V = ${sig((it.n * s.M) / s.dens, 4)} mL` : '');
            } else {
                const so = SOLUCOES.find((x) => x.id === f.sol.value);
                f.querySelector('[data-vol]').hidden = !!so.ind;
                f.querySelector('[data-gotas]').hidden = !so.ind;
                const s = SUBSTANCIAS[so.s];
                if (so.ind) P.textContent = `${f.g.value} gota(s) ≈ ${sig(lerNumero(f.g.value) * 0.05, 2)} mL de solução alcoólica do indicador (quantidade-traço: não altera o pH).`;
                else {
                    const V = lerNumero(f.v.value);
                    const n = (so.c * V) / 1000;
                    P.textContent = `n = C·V = ${sig(so.c, 3)} mol/L × ${sig(V / 1000, 4)} L = ${num(n, 4)} mol de ${fmtFormula(s.f)} = ${num(n * s.M, 4)} g (M = ${num(s.M, 3)} g/mol)`;
                }
            }
        } catch (e) { P.textContent = 'Confira a quantidade.'; }
    };
    fundo.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { modo = b.dataset.m; previa(); }));
    f.s.addEventListener('change', () => { unidadePadrao(); previa(); });
    if (solucao) { const so = SOLUCOES.find((x) => x.id === solucao); if (so?.v) f.v.value = so.v; }
    f.sol.addEventListener('change', () => { const so = SOLUCOES.find((x) => x.id === f.sol.value); if (so.v) f.v.value = so.v; previa(); });
    f.addEventListener('input', previa);
    previa();
    const fechar = () => fundo.remove();
    fundo.addEventListener('pointerdown', (e) => { if (e.target === fundo) fechar(); });
    f.querySelector('[data-cancelar]').addEventListener('click', fechar);
    f.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } });
    f.addEventListener('submit', (e) => {
        e.preventDefault();
        let itens, desc;
        try {
            if (modo === 'pura') {
                const s = SUBSTANCIAS[f.s.value];
                const q = lerNumero(f.q.value);
                if (!(q > 0)) throw new Error('Quantidade inválida');
                itens = itensDeQuantidade(s.id, q, f.u.value);
                desc = `${String(q).replace('.', ',')} ${f.u.value} de ${s.nome.toLowerCase()} (${fmtFormula(s.f)})`;
            } else {
                const so = SOLUCOES.find((x) => x.id === f.sol.value);
                if (so.ind) { itens = itensDeGotas(so.s, lerNumero(f.g.value) || 2); desc = `${f.g.value} gota(s) de ${so.nome.replace(/\s*\(.*\)$/, '')}`; }
                else {
                    const V = lerNumero(f.v.value);
                    if (!(V > 0)) throw new Error('Volume inválido');
                    itens = itensDeSolucao(so.s, so.c, V);
                    desc = `${sig(V, 4)} mL de ${so.nome}`;
                }
            }
        } catch (err) { aviso(err.message, 'erro'); return; }
        let rec = recPorId(f.dest.value);
        if (!rec) {
            const tipo = f.dest.value.slice(1);
            rec = criarVidraria(tipo);
            if (modo === 'pura') rec.nome = SUBSTANCIAS[f.s.value].nome;
            else rec.nome = SOLUCOES.find((x) => x.id === f.sol.value).nome.replace(/\s*\(.*\)$/, '');
        }
        fechar();
        adicionar(rec, itens, `${desc} → ${rec.nome}`);
    });
    setTimeout(() => f.querySelector('select, input')?.focus(), 30);
}

/* ================= ficha e menu de contexto ================= */

function fichaRec(rec, x, y) {
    const an = rec._an || analisar(rec.itens, rec.T);
    const linhas = [
        ['Vidraria', `${VIDRARIAS[rec.tipo].nome} (${sig(capDe(rec), 4)} mL)`],
        ['Volume', `${sig(an.Vliq, 4)} mL`],
        ['Temperatura', `${rec.T.toFixed(1).replace('.', ',')} °C`],
        ['pH', an.pH ? an.pH.pH.toFixed(2).replace('.', ',') : '— (sem água)'],
        ['Massa do conteúdo', `${sig(an.massa, 4)} g`],
    ];
    for (const e of an.especies.filter((e) => e.n > 1e-9).slice(0, 8)) linhas.push([fmtEsp(e.k, e.fase), `${num(e.n, 4)} mol · ${num(e.m, 3)} g${e.c !== null ? ` · ${num(e.c, 3)} mol/L` : ''}`]);
    for (const c of rec.det?.campos || []) linhas.push([c.chave, c.valor]);
    mostrarFicha(x, y, {
        titulo: rec.nome, subtitulo: rec.det?.subtitulo || VIDRARIAS[rec.tipo].nome, linhas, texto: rec.det?.nota || '',
        acoes: somenteLeitura ? [{ rotulo: 'Moléculas', acao: () => abrirJanela('moleculas', { rec }) }] : [
            { rotulo: '+ Substância', acao: () => { fecharFicha(); dialogoAdicionar({ destino: rec.id }); } },
            { rotulo: 'Moléculas', acao: () => { fecharFicha(); abrirJanela('moleculas', { rec }); } },
            { rotulo: 'Zoom', acao: () => { fecharFicha(); abrirJanela('zoom', { rec }); } },
        ],
    });
}

const CORES_ROTULO = PALETA.slice(0, 10);
menuContexto(renderer.domElement, (e) => {
    const rec = recSob(e);
    const p = pontoMesa(e);
    if (preencher?.ativo()) {
        return [{ titulo: 'Modo preencher' },
            { rotulo: 'Perguntar a substância', desativado: !rec, acao: () => preencher.perguntarRec(rec, 'substancia') },
            { rotulo: 'Perguntar a vidraria', desativado: !rec, acao: () => preencher.perguntarRec(rec, 'vidraria') },
            { rotulo: 'Enquadrar vista', acao: enquadrar }, '-', { rotulo: 'Sair do modo preencher', acao: () => preencher.sair() }];
    }
    if (rec) {
        selecionar(rec.id);
        const ver = [
            { rotulo: 'Ver ficha', acao: () => fichaRec(rec, e.clientX, e.clientY) },
            { rotulo: 'Ver moléculas', acao: () => abrirJanela('moleculas', { rec }) },
            { rotulo: 'Zoom molecular', acao: () => abrirJanela('zoom', { rec }) },
        ];
        if (somenteLeitura) return [{ titulo: rec.nome }, ...ver];
        const subst = CATEGORIAS.filter((c) => c !== 'Produtos').map((c) => ({
            rotulo: c, itens: Object.values(SUBSTANCIAS).filter((s) => s.cat === c).map((s) => ({ rotulo: `${s.nome} (${fmtFormula(s.f)})`, acao: () => dialogoAdicionar({ destino: rec.id, substancia: s.id }) })),
        }));
        return [
            { titulo: rec.nome },
            { rotulo: 'Detalhar…', acao: async () => {
                const d = await pedirDetalhes({ titulo: 'Detalhes do recipiente', nome: rec.nome, subtitulo: rec.det?.subtitulo || '', nota: rec.det?.nota || '', campos: rec.det?.campos || [] });
                if (d) { rec.nome = d.nome || rec.nome; rec.det = { subtitulo: d.subtitulo, nota: d.nota, campos: d.campos }; atualizarVisual(rec); renderTudo(); marcarAlterado(); }
            } },
            { rotulo: 'Renomear (rótulo do frasco)', atalho: 'F2', acao: () => renomear(rec) },
            { rotulo: 'Colorir', itens: [...CORES_ROTULO.map((c) => ({ rotulo: c, cor: c, acao: () => { rec.cor = c; atualizarVisual(rec); marcarAlterado(); } })), { rotulo: 'Personalizada…', acao: async () => { const c = await pedirCor(rec.cor || '#8fb3ff'); if (c) { rec.cor = c; atualizarVisual(rec); marcarAlterado(); } } }, { rotulo: 'Sem cor', acao: () => { rec.cor = null; atualizarVisual(rec); marcarAlterado(); } }] },
            { rotulo: `Aumentar (×1,5 → ${sig(capDe(rec) * 3.375, 3)} mL)`, desativado: rec.escala >= 2.25, acao: () => escalar(rec, 1.5) },
            { rotulo: `Reduzir (÷1,5 → ${sig(capDe(rec) / 3.375, 3)} mL)`, desativado: rec.escala <= 0.45, acao: () => escalar(rec, 1 / 1.5) },
            { rotulo: 'Mover', itens: [['← esquerda', -5, 0], ['→ direita', 5, 0], ['↑ fundo', 0, -5], ['↓ frente', 0, 5]].map(([r, dx, dz]) => ({ rotulo: r, acao: () => { rec.x += dx; rec.z += dz; limitar(rec); atualizarVisual(rec); marcarAlterado(); } })) },
            '-',
            { rotulo: 'Aquecer (+10 °C)', acao: () => aquecer(rec, 10) },
            { rotulo: 'Resfriar (−10 °C)', acao: () => aquecer(rec, -10) },
            { rotulo: rec.chama ? 'Apagar bico de Bunsen' : 'Acender bico de Bunsen', acao: () => alternarChama(rec) },
            { rotulo: 'Verter em…', itens: itensVerterPara(rec) },
            { rotulo: 'Adicionar substância…', itens: [{ rotulo: 'Escolher quantidade…', acao: () => dialogoAdicionar({ destino: rec.id }) }, '-', ...subst, '-', { rotulo: 'Solução pronta', itens: SOLUCOES.map((s) => ({ rotulo: s.nome, acao: () => dialogoAdicionar({ destino: rec.id, solucao: s.id }) })) }] },
            '-',
            ...ver,
            '-',
            { rotulo: 'Copiar', atalho: 'Ctrl+C', acao: () => { copiado = JSON.parse(JSON.stringify(rec, (k, v) => (k === '_an' ? undefined : v))); aviso('Recipiente copiado. Clique com o botão direito no vazio para colar.'); } },
            { rotulo: 'Duplicar', atalho: 'Ctrl+D', acao: () => duplicar(rec) },
            { rotulo: 'Esvaziar', acao: () => { rec.itens = []; rec.curva = null; rec.T = 25; atualizarVisual(rec); renderTudo(); marcarAlterado(); } },
            { rotulo: 'Excluir', perigo: true, atalho: 'Del', acao: () => excluir(rec) },
        ];
    }
    const enq = { rotulo: 'Enquadrar vista', acao: enquadrar };
    const pr = { rotulo: 'Modo preencher', atalho: 'vidrarias', acao: () => preencher.iniciar() };
    if (somenteLeitura) return [enq, pr];
    const [x, z] = p ? [p.x, p.z] : [0, 0];
    return [
        pr,
        { rotulo: 'Criar aqui', itens: Object.entries(VIDRARIAS).map(([k, v]) => ({ rotulo: `${v.nome} (${v.cap} mL)`, acao: () => criarVidraria(k, x, z) })) },
        { rotulo: 'Nova mesa', acao: novaMesa },
        { rotulo: 'Colar', desativado: !copiado, acao: () => colar(x, z) },
        '-',
        enq,
        { rotulo: 'Tabela periódica', acao: () => abrirJanela('tabela') },
        { rotulo: 'Calculadoras', acao: () => abrirJanela('calc') },
    ];
});

async function renomear(rec) {
    const t = await pedirTexto({ titulo: 'Rótulo do recipiente', valor: rec.nome, max: 60 });
    if (t) { rec.nome = t; atualizarVisual(rec); renderTudo(); marcarAlterado(); }
}
function escalar(rec, f) {
    rec.escala = +(rec.escala * f).toFixed(4);
    atualizarVisual(rec, true);
    renderTudo();
    marcarAlterado();
}
function duplicar(rec) {
    const c = JSON.parse(JSON.stringify(rec, (k, v) => (k === '_an' || k === '_Test' ? undefined : v)));
    c.id = uid(); c.x += 10; c.nome += ' (cópia)';
    limitar(c);
    mesa().recs.push(c);
    selecionado = c.id;
    sincronizarCena(); renderTudo(); marcarAlterado();
}
function colar(x, z) {
    if (!copiado) return;
    const c = JSON.parse(JSON.stringify(copiado));
    c.id = uid(); c.x = x; c.z = z;
    limitar(c);
    mesa().recs.push(c);
    selecionado = c.id;
    sincronizarCena(); renderTudo(); marcarAlterado();
}
function excluir(rec) {
    const m = mesa();
    m.recs = m.recs.filter((r) => r !== rec);
    if (selecionado === rec.id) selecionado = null;
    fecharFicha();
    sincronizarCena(); renderTudo(); marcarAlterado();
}
function enquadrar() {
    const recs = mesa().recs;
    if (!recs.length) { controles.target.set(0, 16, 0); camera.position.set(0, 62, 125); return; }
    const xs = recs.map((r) => r.x), zs = recs.map((r) => r.z);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const larg = Math.max(40, Math.max(...xs) - Math.min(...xs) + 30, (Math.max(...zs) - Math.min(...zs) + 30) * 1.4);
    const alto = recs.some((r) => r.tipo === 'bureta') ? 80 : 16;
    controles.target.set(cx, alto * 0.38, cz);
    const d = Math.max(larg * 1.2, alto * 1.9) + 15;
    camera.position.set(cx, alto * 0.38 + d * 0.32, cz + d);
}

document.addEventListener('keydown', (e) => {
    if (somenteLeitura || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const rec = recPorId(selecionado);
    if (!rec) return;
    if (e.key === 'Delete') { e.preventDefault(); excluir(rec); }
    else if (e.key === 'F2') { e.preventDefault(); renomear(rec); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicar(rec); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') { copiado = JSON.parse(JSON.stringify(rec, (k, v) => (k === '_an' ? undefined : v))); aviso('Recipiente copiado.'); }
    else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const p = e.shiftKey ? 5 : 1;
        if (e.key === 'ArrowLeft') rec.x -= p; if (e.key === 'ArrowRight') rec.x += p;
        if (e.key === 'ArrowUp') rec.z -= p; if (e.key === 'ArrowDown') rec.z += p;
        limitar(rec); atualizarVisual(rec); marcarAlterado();
    }
});

/* ================= janelas: tabela periódica, moléculas, zoom, calculadoras, conteúdo ================= */

const janela = $('#qmc-janela');
let limparJanela = null;
function abrirJanela(qual, opc = {}) {
    limparJanela?.();
    limparJanela = null;
    fecharFicha();
    janela.hidden = false;
    janela.querySelectorAll('[data-j]').forEach((b) => b.classList.toggle('ativo', b.dataset.j === qual));
    const corpo = $('#qmc-janela-corpo');
    corpo.innerHTML = '';
    corpo.className = 'qmc-janela-corpo qmc-j-' + qual;
    ({ tabela: janelaTabela, moleculas: janelaMoleculas, zoom: janelaZoom, calc: janelaCalc, conteudo: janelaConteudo })[qual](corpo, opc);
}
function fecharJanela() { limparJanela?.(); limparJanela = null; janela.hidden = true; }
janela.querySelector('[data-fechar]').addEventListener('click', fecharJanela);
janela.querySelectorAll('[data-j]').forEach((b) => b.addEventListener('click', () => abrirJanela(b.dataset.j, { rec: recPorId(selecionado) })));
document.querySelectorAll('[data-abrir]').forEach((b) => b.addEventListener('click', () => abrirJanela(b.dataset.abrir, { rec: recPorId(selecionado) })));

function janelaTabela(corpo) {
    let formula = [];
    corpo.innerHTML = `<div class="qmc-tp"></div><div class="qmc-tp-lado"><div class="qmc-tp-el"><p class="qmc-vazio">Clique num elemento.</p></div>
        <div class="qmc-tp-formula"><p class="pequeno mono">montar fórmula (clique em "+ na fórmula")</p><p class="qmc-eq" data-f>—</p><p class="pequeno mono" data-m></p>
        <div class="lab-linha"><button type="button" class="botao botao-fantasma botao-pequeno" data-limpar>Limpar</button><button type="button" class="botao botao-fantasma botao-pequeno" data-desfazer>Desfazer</button></div></div>
        <div class="qmc-tp-legenda">${Object.values(NOMES_FAMILIA).map((f) => `<span><i style="background:${f.cor}"></i>${esc(f.nome)}</span>`).join('')}</div></div>`;
    const grade = corpo.querySelector('.qmc-tp');
    for (const el of ELEMENTOS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'qmc-tp-c';
        b.style.gridColumn = el.coluna;
        b.style.gridRow = el.linha;
        b.style.setProperty('--c', NOMES_FAMILIA[el.familia].cor);
        b.innerHTML = `<small>${el.z}</small><b>${el.s}</b><small>${el.estimada ? '[' + Math.round(el.massa) + ']' : el.massa.toFixed(el.massa < 100 ? 2 : 1).replace('.', ',')}</small>`;
        b.title = el.nome;
        b.addEventListener('click', () => mostrarEl(el));
        grade.appendChild(b);
    }
    for (const [linha, txt] of [[6, '57–71'], [7, '89–103']]) {
        const d = document.createElement('div');
        d.className = 'qmc-tp-c qmc-tp-serie';
        d.style.gridColumn = 3; d.style.gridRow = linha;
        d.textContent = txt;
        grade.appendChild(d);
    }
    const atualizarF = () => {
        const f = formula.map(([s, n]) => s + (n > 1 ? n : '')).join('');
        corpo.querySelector('[data-f]').textContent = f ? fmtFormula(f) : '—';
        let t = '';
        if (f) {
            try {
                t = `M = ${num(massaMolar(f), 3)} g/mol · ` + composicao(f).map((c) => `${c.e} ${c.pct.toFixed(1).replace('.', ',')}%`).join(' · ');
                const sub = Object.values(SUBSTANCIAS).find((s) => { try { const a = analisarFormula(s.f).el, b = analisarFormula(f).el; return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]); } catch (e) { return false; } });
                if (sub) t += ` · = ${sub.nome} (no almoxarifado)`;
            } catch (e) { t = e.message; }
        }
        corpo.querySelector('[data-m]').textContent = t;
    };
    corpo.querySelector('[data-limpar]').addEventListener('click', () => { formula = []; atualizarF(); });
    corpo.querySelector('[data-desfazer]').addEventListener('click', () => { const u = formula[formula.length - 1]; if (u) { u[1]--; if (!u[1]) formula.pop(); } atualizarF(); });
    function mostrarEl(el) {
        const caixa = corpo.querySelector('.qmc-tp-el');
        caixa.innerHTML = `<p class="qmc-tp-grande" style="--c:${NOMES_FAMILIA[el.familia].cor}"><b>${el.s}</b><span>${esc(el.nome)}</span></p>
            <table class="tabela-lab"><tbody>
            <tr><td>Número atômico (Z)</td><td class="mono">${el.z}</td></tr>
            <tr><td>Massa atômica</td><td class="mono">${el.estimada ? `[${el.massa}] (isótopo mais estável)` : String(el.massa).replace('.', ',') + ' u'}</td></tr>
            <tr><td>Eletronegatividade (Pauling)</td><td class="mono">${el.x !== null ? String(el.x).replace('.', ',') : '—'}</td></tr>
            <tr><td>Família</td><td>${esc(NOMES_FAMILIA[el.familia].nome)}</td></tr>
            <tr><td>Período · grupo</td><td class="mono">${el.periodo} · ${el.serieF ? (el.z < 89 ? 'lantanídeos' : 'actinídeos') : el.grupo}</td></tr>
            <tr><td>Configuração</td><td class="mono">${esc(configuracao(el.z))}</td></tr>
            </tbody></table>
            <div class="lab-linha"><button type="button" class="botao botao-pequeno" data-mais>+ ${el.s} na fórmula</button></div>`;
        caixa.querySelector('[data-mais]').addEventListener('click', () => {
            const u = formula[formula.length - 1];
            if (u && u[0] === el.s) u[1]++; else formula.push([el.s, 1]);
            atualizarF();
        });
    }
}

function janelaMoleculas(corpo, { rec, k } = {}) {
    const daMesa = rec ? (rec._an || analisar(rec.itens)).especies.map((e) => e.k).filter((x, i, a) => a.indexOf(x) === i && modeloDe(x)) : [];
    const lista = [...daMesa, ...MOLECULAS_EXTRA.map((m) => m.id).filter((x) => !daMesa.includes(x))];
    corpo.innerHTML = `<ul class="lab-lista qmc-mol-lista">${daMesa.length ? `<li class="qmc-sub">no ${esc(rec.nome)}</li>` : ''}${lista.map((x, i) => `${i === daMesa.length && daMesa.length ? '<li class="qmc-sub">outras</li>' : ''}<li data-k="${esc(x)}"><span>${esc(especie(x).nome)}</span><span class="mono">${esc(fmtFormula(x === 'H^+' ? 'H3O^+' : especie(x).f || x))}</span></li>`).join('')}</ul>
        <div class="qmc-mol-vista"><div class="qmc-mol-canvas"></div><div class="qmc-mol-info"></div><p class="qmc-mol-dica pequeno">Arraste para girar · roda para zoom · cores CPK: H branco, C cinza, N azul, O vermelho, S amarelo, Cl verde.</p></div>`;
    const vis = criarVisualizador(corpo.querySelector('.qmc-mol-canvas'));
    limparJanela = () => vis.destruir();
    const mostrar = (x) => {
        corpo.querySelectorAll('[data-k]').forEach((li) => li.classList.toggle('ativo', li.dataset.k === x));
        const info = vis.mostrar(x);
        const s = especie(x);
        const caixa = corpo.querySelector('.qmc-mol-info');
        if (!info) { caixa.innerHTML = '<p class="qmc-vazio">Sem modelo 3D para esta espécie.</p>'; return; }
        const pol = s.mu !== undefined && s.mu !== null ? `${String(s.mu).replace('.', ',')} D (${s.mu > 0 ? 'polar' : 'apolar'})` : info.dipolo !== undefined ? (info.dipolo > 0.25 ? 'polar (estimado pela soma vetorial de Δχ)' : 'apolar (dipolos se cancelam)') : '—';
        caixa.innerHTML = `<h4>${esc(info.titulo)} <span class="mono">${esc(info.formula)}</span></h4>
            ${info.nome ? `<p class="pequeno">Geometria: <b>${esc(info.nome)}</b>${info.central && info.vizinhos > 1 ? ` · átomo central ${esc(info.central)}: ${info.vizinhos} ligante(s) + ${info.pares} par(es) isolado(s) (VSEPR, número estérico ${info.sn})` : ''}</p>` : ''}
            ${info.angulo && info.atomos <= 8 ? `<p class="pequeno">Ângulo ${esc(info.rotulo)} ≈ <b>${info.angulo.toFixed(1).replace('.', ',')}°</b></p>` : ''}
            <p class="pequeno">Momento dipolar: ${esc(pol)}${s.M ? ` · M = ${num(s.M, 3)} g/mol` : ''}</p>`;
    };
    corpo.querySelectorAll('[data-k]').forEach((li) => li.addEventListener('click', () => mostrar(li.dataset.k)));
    mostrar(k && modeloDe(k) ? k : lista[0]);
}

function janelaZoom(corpo, { rec } = {}) {
    if (!rec) { corpo.innerHTML = '<p class="qmc-vazio">Selecione um recipiente na mesa e abra o zoom molecular de novo.</p>'; return; }
    const cen = rec.ultima && rec.ultima.eventos?.some((e) => e.tipo !== 'ionização' && e.tipo !== 'dissolução')
        ? rec.ultima
        : { antes: rec.itens, eventos: [] };
    const reacoes = (cen.eventos || []).filter((e) => e.tipo !== 'ionização' && e.xi > 0);
    corpo.innerHTML = `<div class="qmc-zoom-topo"><p><b>${esc(rec.nome)}</b> — ${reacoes.length ? 'última mistura, em escala de partículas' : 'conteúdo atual'}.</p>
        <div class="lab-linha"><button type="button" class="botao botao-fantasma botao-pequeno" data-rep>Repetir</button></div></div>
        <canvas class="qmc-zoom"></canvas><p class="pequeno qmc-zoom-leg"></p>`;
    const cv = corpo.querySelector('canvas');
    let anim = null;
    const rodar = () => {
        anim?.destruir();
        anim = animarZoom(cv, cen);
        const eqs = reacoes.map((e) => { const s = e.ionica.filter(([, , n]) => n < 0).map(([k]) => fmtFormula(k)).join(' + '); const p = e.ionica.filter(([, , n]) => n > 0).map(([k, f]) => fmtFormula(k) + (f === 's' ? '↓' : f === 'g' ? '↑' : '')).join(' + '); return `${s} → ${p}`; });
        corpo.querySelector('.qmc-zoom-leg').textContent = `Cada partícula colorida ≈ ${num(anim.unidade, 3)} mol (a contagem respeita a proporção estequiométrica). A água (moléculas em V: O vermelho, H branco) está fora de escala e orienta o O para cátions e os H para ânions (hidratação).` + (eqs.length ? ' Reações: ' + eqs.join(' · ') : '');
    };
    corpo.querySelector('[data-rep]').addEventListener('click', rodar);
    rodar();
    limparJanela = () => anim?.destruir();
}

function janelaCalc(corpo) { montarCalculadoras(corpo); }

function janelaConteudo(corpo) {
    corpo.innerHTML = `<ul class="lab-lista qmc-cont-lista">${TOPICOS.map((t) => `<li data-t="${t.id}">${esc(t.titulo)}</li>`).join('')}</ul><article class="qmc-cont"></article>`;
    const mostrar = (id) => {
        const t = TOPICOS.find((x) => x.id === id);
        corpo.querySelectorAll('[data-t]').forEach((li) => li.classList.toggle('ativo', li.dataset.t === id));
        corpo.querySelector('.qmc-cont').innerHTML = `<h3>${esc(t.titulo)}</h3>${t.texto}<div class="qmc-formulas">${t.formulas.map((f) => `<p class="mono">${esc(f)}</p>`).join('')}</div><p class="nota">Referência: ${esc(t.ref)}</p>`;
    };
    corpo.querySelectorAll('[data-t]').forEach((li) => li.addEventListener('click', () => mostrar(li.dataset.t)));
    mostrar(TOPICOS[0].id);
}

/* ================= projeto ================= */

function obterDados() {
    return {
        versao: 1,
        ativa,
        mesas: mesas.map((m) => ({
            id: m.id, nome: m.nome, log: m.log.slice(-10),
            recs: m.recs.map((r) => ({
                id: r.id, tipo: r.tipo, nome: r.nome, x: +r.x.toFixed(2), z: +r.z.toFixed(2), escala: r.escala, T: +r.T.toFixed(3), chama: r.chama,
                itens: r.itens, cor: r.cor, det: r.det, curva: r.curva, ultima: r.ultima || null,
            })),
        })),
    };
}
function aplicarDados(d) {
    if (!d || !Array.isArray(d.mesas) || !d.mesas.length) { mesaPadrao(); sincronizarCena(); renderTudo(); enquadrar(); return; }
    mesas = d.mesas.map((m, i) => ({
        id: m.id || uid(), nome: m.nome || `Mesa ${i + 1}`, log: Array.isArray(m.log) ? m.log : [],
        recs: (m.recs || []).filter((r) => VIDRARIAS[r.tipo]).map((r) => ({ ...novoRec(r.tipo), ...r, escala: r.escala || 1, T: Number.isFinite(r.T) ? r.T : 25, itens: Array.isArray(r.itens) ? r.itens : [] })),
    }));
    ativa = Math.min(Math.max(0, d.ativa | 0), mesas.length - 1);
    selecionado = null;
    sincronizarCena();
    renderTudo();
    enquadrar();
}
function limpar() {
    for (const id of [...objetos.keys()]) destruirObj(id);
    fecharJanela();
    mesaPadrao();
    selecionado = null;
    sincronizarCena();
    renderTudo();
    enquadrar();
}

/* ================= início ================= */

$('#qmc-busca')?.addEventListener('input', (e) => { busca = e.target.value; renderBiblioteca(); });
renderBiblioteca();
mesaPadrao();
sincronizarCena();
renderTudo();
enquadrar();
animar();
/* modo preencher: nomear vidrarias e substâncias, massa molar e pH (não altera a mesa) */
preencher = instalarPreencher({
    cena, camera, renderer, palco, objetos, VIDRARIAS, analisar, especie, compor, IONS, massaMolar,
    recs: () => mesa()?.recs || [], selecionar, recSob,
});
$('#qmc-preencher')?.addEventListener('click', () => preencher.iniciar());
iniciarLab({
    obterDados,
    aplicarDados: (d) => { preencher.sair(); aplicarDados(d); },
    limpar: () => { preencher.sair(); limpar(); },
});
window.__quimica = { mesas: () => mesas, mesa, verter, adicionar, analisar, estabilizar, recPorId, selecionar, itensDeSolucao, itensDeQuantidade, itensDeGotas, juntar };
