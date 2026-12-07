/*
 * Nível molecular: leitor de SMILES (subconjunto), geometria 3D por VSEPR (restrições de distância 1-2 e 1-3
 * relaxadas), visualizador bola-e-vareta (cores CPK), retículos cristalinos e a animação "zoom molecular".
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { zoomSuave } from 'lab-comum';
import { CPK, RAIO_COV, RAIO_VDW, SUBSTANCIAS, IONS, especie, fmtFormula, SIMB } from './quimica-dados.js';

/* ================= SMILES ================= */

const ORGANICOS = { B: [3], C: [4], N: [3, 5], O: [2], P: [3, 5], S: [2, 4, 6], F: [1], Cl: [1], Br: [1], I: [1] };
const VALENCIA_E = { H: 1, B: 3, C: 4, N: 5, O: 6, F: 7, P: 5, S: 6, Cl: 7, Br: 7, I: 7 };

export function lerSmiles(smi) {
    const atomos = [], ligacoes = [];
    const pilha = [];
    const aneis = {};
    let anterior = null, ordem = null;
    let i = 0;
    const novaLig = (a, b, o) => { ligacoes.push({ a, b, o }); atomos[a].viz.push(b); atomos[b].viz.push(a); };
    const ordemPadrao = (a, b) => (atomos[a].arom && atomos[b].arom ? 1.5 : 1);
    while (i < smi.length) {
        const c = smi[i];
        if (c === '(') { pilha.push(anterior); i++; continue; }
        if (c === ')') { anterior = pilha.pop(); i++; continue; }
        if (c === '-' || c === '=' || c === '#' || c === ':') { ordem = { '-': 1, '=': 2, '#': 3, ':': 1.5 }[c]; i++; continue; }
        if (c === '.') { anterior = null; i++; continue; }
        if (/\d|%/.test(c)) {
            let num;
            if (c === '%') { num = smi.slice(i + 1, i + 3); i += 3; } else { num = c; i++; }
            if (aneis[num] !== undefined) {
                const { a, o } = aneis[num];
                novaLig(a, anterior, ordem || o || ordemPadrao(a, anterior));
                delete aneis[num];
            } else aneis[num] = { a: anterior, o: ordem };
            ordem = null;
            continue;
        }
        let at;
        if (c === '[') {
            const fim = smi.indexOf(']', i);
            const dentro = smi.slice(i + 1, fim);
            const m = dentro.match(/^(\d*)([A-Z][a-z]?|[a-z])(@*)(H\d*)?([+-]\d*|[+-]+)?/);
            let el = m[2];
            const arom = el === el.toLowerCase();
            if (arom) el = el.toUpperCase();
            let carga = 0;
            if (m[5]) carga = /\d/.test(m[5]) ? parseInt(m[5].slice(1), 10) * (m[5][0] === '+' ? 1 : -1) : m[5].length * (m[5][0] === '+' ? 1 : -1);
            const hExp = m[4] ? (m[4].length > 1 ? parseInt(m[4].slice(1), 10) : 1) : 0;
            at = { el, carga, hExp, colchete: true, arom, viz: [] };
            i = fim + 1;
        } else {
            let el = smi.slice(i, i + 2);
            if (el === 'Cl' || el === 'Br') i += 2;
            else { el = c; i++; }
            const arom = el === el.toLowerCase();
            if (arom) el = el.toUpperCase();
            at = { el, carga: 0, hExp: null, colchete: false, arom, viz: [] };
        }
        atomos.push(at);
        const idx = atomos.length - 1;
        if (anterior !== null) novaLig(anterior, idx, ordem || ordemPadrao(anterior, idx));
        ordem = null;
        anterior = idx;
    }
    // hidrogênios implícitos
    const nPesados = atomos.length;
    for (let a = 0; a < nPesados; a++) {
        const at = atomos[a];
        const soma = ligacoes.filter((l) => l.a === a || l.b === a).reduce((s, l) => s + l.o, 0);
        let nh;
        if (at.colchete) nh = at.hExp;
        else {
            const vs = ORGANICOS[at.el] || [0];
            const s = Math.ceil(soma - 1e-9);
            nh = Math.max(0, (vs.find((v) => v >= s) ?? s) - s);
        }
        for (let h = 0; h < nh; h++) {
            atomos.push({ el: 'H', carga: 0, viz: [] });
            novaLig(a, atomos.length - 1, 1);
        }
    }
    for (let a = 0; a < atomos.length; a++) {
        const at = atomos[a];
        const soma = ligacoes.filter((l) => l.a === a || l.b === a).reduce((s, l) => s + l.o, 0);
        const ve = VALENCIA_E[at.el];
        at.pares = ve === undefined ? 0 : Math.max(0, Math.floor((ve - at.carga - Math.round(soma) + 1e-9) / 2));
        if (at.arom) at.pares = Math.max(0, Math.floor((ve - at.carga - Math.ceil(soma)) / 2));
        at.ligSoma = soma;
    }
    return { atomos, ligacoes };
}

function anguloIdeal(at) {
    const nv = at.viz.length;
    const sn = nv + (VALENCIA_E[at.el] ? at.pares : 0);
    if (sn <= 2) return 180;
    if (sn === 3) return at.pares === 1 ? 117 : 120;
    if (sn === 4) return [109.47, 107.0, 104.5, 100][at.pares] ?? 104.5;
    return 90;
}

const DIST_TAB = { 'C-H': 1.09, 'H-O': 0.96, 'H-N': 1.01, 'Cl-H': 1.27, 'H-H': 0.74, 'C-C': 1.54, 'C=C': 1.34, 'C:C': 1.39, 'C-O': 1.43, 'C=O': 1.21, 'O=O': 1.21, 'N#N': 1.10, 'O-O': 1.47, 'S=O': 1.43, 'O-S': 1.57, 'N=O': 1.21, 'N-O': 1.36, 'C-N': 1.47, 'I-I': 2.67 };
function comprimento(a, b, o) {
    const par = [a.el, b.el].sort().join(o === 1.5 ? ':' : o === 2 ? '=' : o === 3 ? '#' : '-');
    if (DIST_TAB[par]) return DIST_TAB[par];
    if (o === 2 && (a.el === 'C' && b.el === 'O' || a.el === 'O' && b.el === 'C')) return 1.16;
    const d = (RAIO_COV[a.el] || 1.2) + (RAIO_COV[b.el] || 1.2);
    return d * (o === 1.5 ? 0.92 : o === 2 ? 0.87 : o === 3 ? 0.78 : 1);
}

/** Coordenadas 3D por relaxação de restrições (ligações e ângulos VSEPR) com repulsão entre não ligados. */
export function geometria(mol) {
    const { atomos, ligacoes } = mol;
    const n = atomos.length;
    let semente = 7;
    const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647 - 0.5; };
    const p = atomos.map(() => new THREE.Vector3(rnd() * 3, rnd() * 3, rnd() * 3));
    // posição inicial em árvore (BFS) para começar perto do certo
    const visto = new Set([0]);
    const fila = [0];
    while (fila.length) {
        const a = fila.shift();
        for (const b of atomos[a].viz) {
            if (visto.has(b)) continue;
            visto.add(b);
            p[b].copy(p[a]).add(new THREE.Vector3(rnd(), rnd(), rnd()).normalize().multiplyScalar(1.3));
            fila.push(b);
        }
    }
    const restr = [];
    const chave = (a, b) => (a < b ? a + ':' + b : b + ':' + a);
    const conhecidos = new Set();
    for (const l of ligacoes) {
        restr.push([l.a, l.b, comprimento(atomos[l.a], atomos[l.b], l.o), 1]);
        conhecidos.add(chave(l.a, l.b));
    }
    const dl = (a, b) => restr.find((r) => (r[0] === a && r[1] === b) || (r[0] === b && r[1] === a))?.[2] || 1.4;
    for (let c = 0; c < n; c++) {
        const v = atomos[c].viz;
        if (v.length < 2) continue;
        const th = (anguloIdeal(atomos[c]) * Math.PI) / 180;
        for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
            const a = dl(c, v[i]), b = dl(c, v[j]);
            const k = chave(v[i], v[j]);
            if (conhecidos.has(k)) continue;
            conhecidos.add(k);
            restr.push([v[i], v[j], Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(th)), 0.6]);
        }
    }
    const d = new THREE.Vector3();
    for (let it = 0; it < 500; it++) {
        for (const [a, b, d0, w] of restr) {
            d.subVectors(p[b], p[a]);
            const L = d.length() || 1e-6;
            const corr = (w * (L - d0)) / L / 2;
            p[a].addScaledVector(d, corr);
            p[b].addScaledVector(d, -corr);
        }
        if (it % 2 === 0) {
            for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
                if (conhecidos.has(chave(a, b))) continue;
                const min = atomos[a].el === 'H' || atomos[b].el === 'H' ? 2.2 : 2.9;
                d.subVectors(p[b], p[a]);
                const L = d.length() || 1e-6;
                if (L >= min) continue;
                const corr = (0.25 * (L - min)) / L / 2;
                p[a].addScaledVector(d, corr);
                p[b].addScaledVector(d, -corr);
            }
        }
    }
    const centro = p.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / n);
    p.forEach((v) => v.sub(centro));
    return p;
}

const GEOMETRIAS = {
    '1,0': 'linear (diatômica)', '1,1': 'linear (diatômica)', '1,2': 'linear (diatômica)', '1,3': 'linear (diatômica)',
    '2,0': 'linear', '2,1': 'angular', '2,2': 'angular', '2,3': 'linear',
    '3,0': 'trigonal plana', '3,1': 'piramidal trigonal', '3,2': 'em T',
    '4,0': 'tetraédrica', '4,1': 'gangorra', '4,2': 'quadrado plana',
};
/** Descrição VSEPR do átomo central (o de mais vizinhos). */
export function descreverGeometria(mol, pos) {
    const { atomos } = mol;
    let c = 0;
    atomos.forEach((a, i) => { if (a.viz.length > atomos[c].viz.length) c = i; });
    const at = atomos[c];
    const nv = at.viz.length;
    const nome = GEOMETRIAS[nv + ',' + at.pares] || (atomos.length > 6 ? 'várias geometrias locais' : '—');
    let angulo = null;
    if (nv >= 2) {
        const a = pos[at.viz[0]].clone().sub(pos[c]), b = pos[at.viz[1]].clone().sub(pos[c]);
        angulo = (a.angleTo(b) * 180) / Math.PI;
    }
    // momento de dipolo estimado: soma vetorial de Δχ ao longo das ligações
    const mu = new THREE.Vector3();
    for (let i = 0; i < atomos.length; i++) for (const j of atomos[i].viz) {
        if (j < i) continue;
        const xi = SIMB[atomos[i].el]?.x || 2, xj = SIMB[atomos[j].el]?.x || 2;
        mu.addScaledVector(pos[j].clone().sub(pos[i]).normalize(), xj - xi);
    }
    return { central: at.el, sn: nv + at.pares, pares: at.pares, vizinhos: nv, nome, angulo, rotulo: nv >= 2 ? `${atomos[at.viz[0]].el}–${at.el}–${atomos[at.viz[1]].el}` : '', dipolo: mu.length() };
}

/* ================= retículos ================= */

function reticulo(tipo, els) {
    const pts = [];
    const a = tipo === 'nacl' ? 2.8 : 2.6;
    if (tipo === 'nacl') {
        for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) for (let z = 0; z < 4; z++) pts.push({ el: (x + y + z) % 2 ? els[1] : els[0], p: new THREE.Vector3(x - 1.5, y - 1.5, z - 1.5).multiplyScalar(a), ion: true });
    } else if (tipo === 'fcc' || tipo === 'bcc') {
        const base = tipo === 'fcc' ? [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]] : [[0, 0, 0], [0.5, 0.5, 0.5]];
        const vistos = new Set();
        for (let x = 0; x <= 2; x++) for (let y = 0; y <= 2; y++) for (let z = 0; z <= 2; z++) for (const b of base) {
            const v = [x + b[0], y + b[1], z + b[2]];
            if (v.some((c) => c > 2)) continue;
            const k = v.join(',');
            if (vistos.has(k)) continue;
            vistos.add(k);
            pts.push({ el: els[0], p: new THREE.Vector3(v[0] - 1, v[1] - 1, v[2] - 1).multiplyScalar(a * 1.4) });
        }
    } else { // hcp aproximado: camadas ABAB
        for (let k = 0; k < 4; k++) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
            if (Math.abs(i + j) > 2) continue;
            const off = k % 2 ? new THREE.Vector3(a / 2, 0, a / (2 * Math.sqrt(3))) : new THREE.Vector3();
            pts.push({ el: els[0], p: new THREE.Vector3(a * (i + j / 2), (k - 1.5) * a * 0.816, a * j * Math.sqrt(3) / 2).add(off) });
        }
    }
    return pts;
}

const SMILES_ION = {
    'NO3^-': '[O-][N+](=O)[O-]', 'SO4^2-': '[O-]S(=O)(=O)[O-]', 'CO3^2-': '[O-]C(=O)[O-]', 'HCO3^-': 'OC(=O)[O-]',
    'OH^-': '[OH-]', 'NH4^+': '[NH4+]', 'CH3COO^-': 'CC(=O)[O-]', 'MnO4^-': 'O=[Mn](=O)(=O)[O-]', 'H^+': '[OH3+]', 'HSO4^-': 'OS(=O)(=O)[O-]',
};
/** Lista do que pode ser mostrado em 3D. */
export const MOLECULAS_EXTRA = [
    { id: 'H2O' }, { id: 'NH3' }, { id: 'CH4' }, { id: 'CO2' }, { id: 'C2H5OH' }, { id: 'C6H6' }, { id: 'CH3COCH3' },
    { id: 'CH3COOH' }, { id: 'C6H12O6' }, { id: 'H2SO4' }, { id: 'HNO3' }, { id: 'H2O2' }, { id: 'O2' }, { id: 'N2' },
    { id: 'NaCl' }, { id: 'Cu' }, { id: 'Fe' }, { id: 'Zn' }, { id: 'H^+' }, { id: 'SO4^2-' }, { id: 'NO3^-' }, { id: 'CO3^2-' }, { id: 'NH4^+' },
];

/** Descreve o que desenhar para uma espécie: { tipo:'molecula'|'reticulo'|'ions', ... } */
export function modeloDe(k) {
    const s = especie(k);
    if (s.smiles) return { tipo: 'molecula', smiles: s.smiles, titulo: s.nome };
    if (SMILES_ION[k]) return { tipo: 'molecula', smiles: SMILES_ION[k], titulo: k === 'H^+' ? 'Íon hidrônio H₃O⁺ (o H⁺ em água)' : s.nome };
    if (IONS[k]) return { tipo: 'ions', ions: [k], titulo: s.nome };
    if (s.cristal) {
        const els = s.ions ? s.ions.map(([i]) => IONS[i].el) : [k];
        return { tipo: 'reticulo', reticulo: s.cristal, els, titulo: s.nome };
    }
    if (s.ions) return { tipo: 'ions', ions: s.ions.map(([i]) => i), titulo: s.nome };
    return null;
}

/* ================= visualizador 3D ================= */

export function criarVisualizador(alvo) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio((window.artificeDPR || 1));
    alvo.appendChild(renderer.domElement);
    const cena = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
    camera.position.set(0, 2, 14);
    cena.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.6));
    const luz = new THREE.DirectionalLight(0xffffff, 1.6);
    luz.position.set(5, 8, 10);
    cena.add(luz);
    const controles = new OrbitControls(camera, renderer.domElement);
    controles.mouseButtons.RIGHT = null;
    controles.autoRotate = true;
    controles.autoRotateSpeed = 1.2;
    zoomSuave(controles, camera, { min: 3, max: 60 });
    let grupo = new THREE.Group();
    cena.add(grupo);
    let vivo = true;
    const ro = new ResizeObserver(() => {
        const w = alvo.clientWidth, h = alvo.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    });
    ro.observe(alvo);
    const loop = () => { if (!vivo) return; controles.update(); renderer.render(cena, camera); requestAnimationFrame(loop); };
    loop();
    const esfera = new THREE.SphereGeometry(1, 28, 20);
    const cil = new THREE.CylinderGeometry(1, 1, 1, 14);
    const mat = (cor) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.35, metalness: 0.05 });
    const bola = (el, pos, escala = 0.28) => {
        const m = new THREE.Mesh(esfera, mat(CPK[el] || '#ff66cc'));
        m.scale.setScalar((RAIO_VDW[el] || 1.9) * escala);
        m.position.copy(pos);
        grupo.add(m);
        return m;
    };
    const vareta = (a, b, r = 0.11, cor = '#b8bcc8') => {
        const d = b.clone().sub(a);
        const m = new THREE.Mesh(cil, mat(cor));
        m.scale.set(r, d.length(), r);
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        grupo.add(m);
    };
    function limpar() {
        cena.remove(grupo);
        grupo.traverse((o) => { if (o.material) o.material.dispose(); });
        grupo = new THREE.Group();
        cena.add(grupo);
    }
    function mostrar(k) {
        limpar();
        const mod = modeloDe(k);
        if (!mod) return null;
        let info = { titulo: mod.titulo, formula: fmtFormula(especie(k).f || k) };
        if (mod.tipo === 'molecula') {
            const mol = lerSmiles(mod.smiles);
            const pos = geometria(mol);
            mol.atomos.forEach((a, i) => bola(a.el, pos[i]));
            for (const l of mol.ligacoes) {
                const A = pos[l.a], B = pos[l.b];
                const nl = l.o === 1.5 ? 1 : l.o;
                if (nl === 1) { vareta(A, B, l.o === 1.5 ? 0.13 : 0.11); continue; }
                const eixo = B.clone().sub(A).normalize();
                let ref = mol.atomos[l.a].viz.find((v) => v !== l.b);
                const perp = ref !== undefined ? pos[ref].clone().sub(A).cross(eixo).cross(eixo).normalize() : new THREE.Vector3(0, 1, 0).cross(eixo).normalize();
                if (perp.lengthSq() < 0.1) perp.set(1, 0, 0);
                const offs = nl === 2 ? [-0.1, 0.1] : [-0.16, 0, 0.16];
                for (const o of offs) vareta(A.clone().addScaledVector(perp, o), B.clone().addScaledVector(perp, o), 0.07);
            }
            info = { ...info, ...descreverGeometria(mol, pos), atomos: mol.atomos.length };
        } else if (mod.tipo === 'reticulo') {
            const pts = reticulo(mod.reticulo, mod.els);
            for (const q of pts) bola(q.el, q.p, q.ion ? (q.el === mod.els[0] ? 0.42 : 0.62) : 0.5);
            info.nome = mod.reticulo === 'nacl' ? 'retículo cúbico de faces centradas (tipo NaCl): cada íon cercado por 6 de carga oposta' : mod.reticulo === 'fcc' ? 'metálico cúbico de faces centradas (CFC)' : mod.reticulo === 'bcc' ? 'metálico cúbico de corpo centrado (CCC)' : 'metálico hexagonal compacto (HC), aproximado';
        } else {
            mod.ions.forEach((ion, i) => {
                const off = new THREE.Vector3((i - (mod.ions.length - 1) / 2) * 5, 0, 0);
                if (SMILES_ION[ion]) {
                    const mol = lerSmiles(SMILES_ION[ion]);
                    const pos = geometria(mol);
                    mol.atomos.forEach((a, j) => bola(a.el, pos[j].clone().add(off)));
                    for (const l of mol.ligacoes) vareta(pos[l.a].clone().add(off), pos[l.b].clone().add(off));
                } else bola(IONS[ion].el, off, 0.25 + IONS[ion].raio * 0.25);
            });
            info.nome = 'composto iônico: no sólido os íons formam um retículo; aqui aparecem separados';
        }
        const caixa = new THREE.Box3().setFromObject(grupo);
        const r = caixa.getSize(new THREE.Vector3()).length();
        camera.position.set(0, r * 0.2, Math.max(6, r * 1.3));
        controles.target.set(0, 0, 0);
        return info;
    }
    return {
        mostrar,
        girar(v) { controles.autoRotate = v; },
        destruir() { vivo = false; ro.disconnect(); limpar(); renderer.dispose(); renderer.domElement.remove(); },
    };
}

/* ================= zoom molecular (2D) ================= */

const corEl = (k) => {
    if (k === 'H2O') return '#ff4d4d';
    if (IONS[k]) return CPK[IONS[k].el] || '#cccccc';
    const els = (especie(k).f || k).match(/[A-Z][a-z]?/g) || ['O'];
    const el = els.find((e) => e !== 'H' && e !== 'O') || els[0];
    return CPK[el] || '#cccccc';
};

/**
 * Anima, em 2D, as partículas de um conteúdo antes de uma mistura e as reações que ocorreram.
 * cenario = { antes: [{k, fase, n}], eventos: [{ ionica: [[k,f,nu]], xi, tipo }] }
 */
export function animarZoom(canvas, cenario, aoAtualizar) {
    const ctx = canvas.getContext('2d');
    let W = canvas.clientWidth, H = canvas.clientHeight;
    const ajustar = () => {
        W = canvas.clientWidth; H = canvas.clientHeight;
        canvas.width = W * devicePixelRatio; canvas.height = H * devicePixelRatio;
        ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(canvas);
    const visiveis = (cenario.antes || []).filter((i) => i.k !== 'H2O' && especie(i.k).tipo !== 'indicador' && !(i.fase === 'g'));
    const maxN = Math.max(...visiveis.map((i) => i.n), 1e-30);
    const unidade = maxN / 16;
    const parts = [];
    const nova = (k, fase, x, y) => {
        const ion = IONS[k];
        const r = k === 'H2O' ? 6 : ion ? 5 + ion.raio * 3.2 : fase === 's' ? 7 : 8;
        const p = { k, fase, x, y, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8, r, ang: Math.random() * 6.28, vida: 0, cor: corEl(k) };
        parts.push(p);
        return p;
    };
    // água de fundo (fora de escala)
    const temAgua = (cenario.antes || []).some((i) => i.k === 'H2O' && i.n > 0);
    if (temAgua) for (let i = 0; i < 70; i++) nova('H2O', 'l', Math.random() * W, 40 + Math.random() * (H - 60));
    let blocoY = H - 14;
    for (const it of visiveis) {
        const c = Math.max(1, Math.min(40, Math.round(it.n / unidade)));
        for (let j = 0; j < c; j++) {
            if (it.fase === 's') {
                const col = parts.filter((p) => p.fase === 's').length;
                const p = nova(it.k, 's', W / 2 - 60 + (col % 10) * 13, blocoY - Math.floor(col / 10) * 13);
                p.vx = p.vy = 0;
            } else nova(it.k, it.fase, 20 + Math.random() * (W - 40), 40 + Math.random() * (H - 80));
        }
    }
    // reações: quantas ocorrências cada evento terá
    const evs = (cenario.eventos || []).filter((e) => e.ionica && e.xi > 0 && e.tipo !== 'ionização').map((e) => ({
        ...e,
        resta: Math.max(1, Math.round(e.xi / unidade)),
        reag: e.ionica.filter(([k, , nu]) => nu < 0 && k !== 'H2O' && k !== 'O2'),
        prod: e.ionica.filter(([, , nu]) => nu > 0),
    }));
    let quadro = 0, vivo = true;
    const bolhas = [];
    function passo() {
        quadro++;
        for (const p of parts) {
            if (p.fase === 's' && !p.caindo) continue;
            if (p.caindo) {
                p.vy += 0.08; p.y += p.vy; p.x += p.vx * 0.2;
                const chao = H - 12 - p.pilha * 12;
                if (p.y >= chao) { p.y = chao; p.caindo = false; p.vx = p.vy = 0; }
                continue;
            }
            p.vx += (Math.random() - 0.5) * 0.35; p.vy += (Math.random() - 0.5) * 0.35;
            p.vx *= 0.92; p.vy *= 0.92;
            p.x += p.vx; p.y += p.vy;
            if (p.x < p.r) { p.x = p.r; p.vx *= -1; } if (p.x > W - p.r) { p.x = W - p.r; p.vx *= -1; }
            if (p.y < 34 + p.r) { p.y = 34 + p.r; p.vy *= -1; } if (p.y > H - 10 - p.r) { p.y = H - 10 - p.r; p.vy *= -1; }
            // hidratação: água orienta O para cátions e H para ânions
            if (p.k === 'H2O') {
                let alvo = null, dm = 34;
                for (const q of parts) {
                    if (!IONS[q.k] || q.fase === 's') continue;
                    const d = Math.hypot(q.x - p.x, q.y - p.y);
                    if (d < dm) { dm = d; alvo = q; }
                }
                if (alvo) {
                    const ang = Math.atan2(alvo.y - p.y, alvo.x - p.x);
                    p.ang = IONS[alvo.k].z > 0 ? ang : ang + Math.PI;
                    p.vx += (alvo.x - p.x) * 0.004; p.vy += (alvo.y - p.y) * 0.004;
                } else p.ang += (Math.random() - 0.5) * 0.2;
            }
        }
        // ocorrências das reações
        if (quadro % 5 === 0) {
            for (const e of evs) {
                if (e.resta <= 0) continue;
                const primeiro = e.reag[0];
                if (!primeiro) { e.resta = 0; continue; }
                const cand = parts.filter((p) => p.k === primeiro[0] && (p.fase === primeiro[1] || (primeiro[1] === 'aq' && p.fase !== 's')) && !p.morto);
                if (!cand.length) continue;
                const p0 = cand[Math.floor(Math.random() * cand.length)];
                const usados = [p0];
                let ok = true;
                for (const [k, f, nu] of e.reag) {
                    const precisa = Math.max(1, Math.round(-nu)) - (k === primeiro[0] ? 1 : 0);
                    for (let r = 0; r < precisa; r++) {
                        let melhor = null, dm = 140;
                        for (const q of parts) {
                            if (q.morto || usados.includes(q) || q.k !== k) continue;
                            const d = Math.hypot(q.x - p0.x, q.y - p0.y);
                            if (d < dm) { dm = d; melhor = q; }
                        }
                        if (!melhor) { ok = false; break; }
                        usados.push(melhor);
                    }
                    if (!ok) break;
                }
                if (!ok) { for (const q of usados) if (q !== p0) { q.vx += (p0.x - q.x) * 0.02; q.vy += (p0.y - q.y) * 0.02; } continue; }
                for (const q of usados) q.morto = true;
                e.resta--;
                for (const [k, f, nu] of e.prod) {
                    const c = Math.max(1, Math.round(nu));
                    for (let r = 0; r < c; r++) {
                        if (f === 'g') { bolhas.push({ k, x: p0.x + r * 6, y: p0.y, r: 6 }); continue; }
                        if (k === 'H2O') { if (temAgua) continue; }
                        const np = nova(k, f, p0.x + (Math.random() - 0.5) * 10, p0.y + (Math.random() - 0.5) * 10);
                        if (f === 's') { np.caindo = true; np.vy = 0; np.pilha = Math.floor(parts.filter((x) => x.fase === 's' && x !== np).length / 14); np.x = 30 + (parts.filter((x) => x.fase === 's').length % 14) * ((W - 60) / 14); }
                        np.novo = 40;
                    }
                }
            }
            for (let i = parts.length - 1; i >= 0; i--) if (parts[i].morto) parts.splice(i, 1);
        }
        for (const b of bolhas) { b.y -= 1.6; b.x += Math.sin(b.y / 9) * 0.5; }
        for (let i = bolhas.length - 1; i >= 0; i--) if (bolhas[i].y < 30) bolhas.splice(i, 1);
    }
    function desenhar() {
        const est = getComputedStyle(document.documentElement);
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(80,140,220,0.06)';
        ctx.fillRect(0, 30, W, H - 30);
        for (const p of parts) {
            if (p.k === 'H2O') {
                ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
                ctx.fillStyle = '#e8eef8';
                for (const a of [-0.91, 0.91]) { ctx.beginPath(); ctx.arc(-Math.cos(a) * 6, Math.sin(a) * 6, 2.6, 0, 6.29); ctx.fill(); }
                ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.29); ctx.fill();
                ctx.restore();
                continue;
            }
            ctx.beginPath();
            if (p.fase === 's') ctx.rect(p.x - 6, p.y - 6, 12, 12); else ctx.arc(p.x, p.y, p.r, 0, 6.29);
            ctx.fillStyle = p.fase === 's' ? (especie(p.k).cor || p.cor) : p.cor;
            ctx.fill();
            ctx.lineWidth = p.novo > 0 ? 2.5 : 1;
            ctx.strokeStyle = p.novo > 0 ? '#ffd166' : 'rgba(0,0,0,.5)';
            if (p.novo > 0) p.novo--;
            ctx.stroke();
            ctx.fillStyle = '#0a0b0f';
            ctx.font = '600 9px ' + (est.getPropertyValue('--mono') || 'monospace');
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            const t = fmtFormula(p.k);
            if (t.length <= 6) ctx.fillText(t, p.x, p.y + 0.5);
        }
        for (const b of bolhas) {
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29);
            ctx.strokeStyle = 'rgba(200,230,255,.85)'; ctx.lineWidth = 1.5; ctx.stroke();
            ctx.fillStyle = 'rgba(200,230,255,.85)'; ctx.font = '8px sans-serif'; ctx.fillText(fmtFormula(b.k), b.x, b.y);
        }
        // legenda
        const cont = {};
        for (const p of parts) if (p.k !== 'H2O') cont[fmtFormula(p.k) + (p.fase === 's' ? '(s)' : '')] = (cont[fmtFormula(p.k) + (p.fase === 's' ? '(s)' : '')] || 0) + 1;
        ctx.fillStyle = 'rgba(230,231,235,.9)'; ctx.font = '11px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(Object.entries(cont).map(([k, v]) => `${k}: ${v}`).join('   ') || 'sem partículas além do solvente', 10, 18);
    }
    const loop = () => { if (!vivo) return; passo(); desenhar(); requestAnimationFrame(loop); };
    loop();
    aoAtualizar?.({ unidade });
    return { destruir() { vivo = false; ro.disconnect(); }, unidade };
}
