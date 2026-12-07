/*
 * Modelo anatômico 3D (didático) do atlas de medicina.
 * construirModelo() devolve { geos: Map(id → BufferGeometry), cores: {id: cor}, curvas: Map(id → [CatmullRomCurve3]) }.
 * Unidades em metros; adulto de ~1,75 m (cerca de 7,5 cabeças), pés em y = 0, de frente para +z, lado esquerdo em x > 0.
 * As estruturas pares são modeladas do lado esquerdo e espelhadas.
 */
import * as THREE from 'three';
import {
    V3, curva, valorEm, tuboVar, fuso, leque, esferaDef, elipsoide, eixoY, bastao, anel, placa, dividir, espelhar, mesclar, aleatorio,
} from './medicina-geo.js';
import { VASOS, CAPILARES } from './medicina-vasos.js';
import { construirCranioDetalhado } from './medicina-cranio.js';
import { construirDentes } from './medicina-dentes.js';
import { construirAnimais } from './medicina-animais.js';

const par = (gs) => { gs = [gs].flat(); return gs.concat(gs.map(espelhar)); };
const nv = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const gauss = (v, d, s) => Math.exp(-v.distanceToSquared(d) / (s * s));
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerpTab = (tab, y) => { // tab: [[y, valor], ...] com y decrescente
    if (y >= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) {
        if (y >= tab[i][0]) { const [y0, a] = tab[i - 1], [y1, b] = tab[i]; return a + (b - a) * (y - y0) / (y1 - y0); }
    }
    return tab[tab.length - 1][1];
};

/* ------------------------------------------------------------------ coluna ------------------------------------------------------------------ */
const COLUNA = curva([[0, 1.545, -0.012], [0, 1.49, -0.02], [0, 1.445, -0.035], [0, 1.38, -0.056], [0, 1.3, -0.068], [0, 1.21, -0.064], [0, 1.13, -0.057], [0, 1.06, -0.05], [0, 0.985, -0.055]]);
const amostrasColuna = COLUNA.getSpacedPoints(400);
function naColuna(y) {
    let i = 0;
    while (i < amostrasColuna.length - 2 && amostrasColuna[i + 1].y > y) i++;
    const a = amostrasColuna[i], b = amostrasColuna[i + 1];
    const u = clamp01((a.y - y) / (a.y - b.y || 1));
    const p = a.clone().lerp(b, u);
    const cima = a.clone().sub(b).normalize();
    return { p, cima };
}
const NIVEIS = [];
for (let i = 0; i < 7; i++) NIVEIS.push({ n: 'C' + (i + 1), tipo: 'c', y: 1.535 - i * 0.0145, r: 0.0095, h: 0.009, rc: 0.0075 });
for (let i = 0; i < 12; i++) NIVEIS.push({ n: 'T' + (i + 1), tipo: 't', y: 1.428 - i * 0.0268, r: 0.0115 + i * 0.0003, h: 0.0165 + i * 0.0003, rc: 0.0065 });
for (let i = 0; i < 5; i++) NIVEIS.push({ n: 'L' + (i + 1), tipo: 'l', y: 1.103 - i * 0.03, r: 0.017, h: 0.021, rc: 0.0085 });
const nivel = (n) => NIVEIS.find((v) => v.n === n);

function noLocal(pecas, p, cima) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), cima);
    return pecas.map((g) => { g.applyQuaternion(q); g.translate(p.x, p.y, p.z); return g; });
}
function cil(r, h, seg = 14) { const g = new THREE.CylinderGeometry(r, r, h, seg); g.deleteAttribute('uv'); return g; }
function toro(R, t, arco = Math.PI * 2) { const g = new THREE.TorusGeometry(R, t, 6, 16, arco); g.deleteAttribute('uv'); g.rotateX(-Math.PI / 2); return g; }
function bastaoLocal(a, b, r) { return bastao(a, b, r, 6); }

function vertebra(v) {
    const { p, cima } = naColuna(v.y);
    const { r, h, rc } = v;
    const zc = -(r + rc * 0.9);
    const pecas = [];
    if (v.n === 'C1') {
        pecas.push(toro(0.0125, 0.0028).translate(0, 0, -0.007));
        pecas.push(bastaoLocal([0.012, 0, -0.006], [0.026, 0.001, -0.008], 0.0032), bastaoLocal([-0.012, 0, -0.006], [-0.026, 0.001, -0.008], 0.0032));
        pecas.push(elipsoide([0, 0, 0.005], [0.005, 0.004, 0.003], 8, 6));
        return noLocal(pecas, p, cima);
    }
    pecas.push(cil(r, h));
    const t = new THREE.TorusGeometry(rc, v.tipo === 'l' ? 0.0032 : 0.0024, 6, 16); t.deleteAttribute('uv'); t.rotateX(-Math.PI / 2); t.translate(0, 0, zc);
    pecas.push(t);
    const fundo = zc - rc;
    if (v.tipo === 'c') {
        pecas.push(bastaoLocal([0, 0, fundo], [0.0035, -0.004, fundo - 0.011], 0.0022), bastaoLocal([0, 0, fundo], [-0.0035, -0.004, fundo - 0.011], 0.0022));
        pecas.push(bastaoLocal([rc, 0, zc + 0.002], [rc + 0.011, 0, zc + 0.004], 0.0022), bastaoLocal([-rc, 0, zc + 0.002], [-rc - 0.011, 0, zc + 0.004], 0.0022));
    } else if (v.tipo === 't') {
        pecas.push(bastaoLocal([0, 0, fundo], [0, -0.016, fundo - 0.02], 0.0026));
        pecas.push(bastaoLocal([rc, 0.001, zc], [rc + 0.014, 0.003, zc - 0.008], 0.0028), bastaoLocal([-rc, 0.001, zc], [-rc - 0.014, 0.003, zc - 0.008], 0.0028));
    } else {
        const g = new THREE.BoxGeometry(0.005, 0.012, 0.02); g.deleteAttribute('uv'); g.translate(0, -0.002, fundo - 0.009);
        pecas.push(g);
        pecas.push(bastaoLocal([rc, 0, zc + 0.002], [rc + 0.019, 0.001, zc + 0.002], 0.003), bastaoLocal([-rc, 0, zc + 0.002], [-rc - 0.019, 0.001, zc + 0.002], 0.003));
    }
    if (v.n === 'C2') pecas.push(bastaoLocal([0, h / 2, 0.001], [0, h / 2 + 0.012, 0.0], 0.0035));
    return noLocal(pecas, p, cima);
}

function construirColuna(geos) {
    const grupos = { atlas: [], axis: [], 'vert-cervicais': [], 'vert-toracicas': [], 'vert-lombares': [] };
    for (const v of NIVEIS) {
        const id = v.n === 'C1' ? 'atlas' : v.n === 'C2' ? 'axis' : v.tipo === 'c' ? 'vert-cervicais' : v.tipo === 't' ? 'vert-toracicas' : 'vert-lombares';
        grupos[id].push(...vertebra(v));
    }
    for (const [k, v] of Object.entries(grupos)) geos[k] = v;
    // discos entre os corpos (C2–C3 até L5–S1)
    const discos = [];
    for (let i = 1; i < NIVEIS.length; i++) {
        const a = NIVEIS[i - 1], b = NIVEIS[i];
        const ya = a.y - a.h / 2, yb = b.y + b.h / 2;
        if (ya - yb < 0.002 || a.n === 'C1') continue;
        const { p, cima } = naColuna((ya + yb) / 2);
        discos.push(...noLocal([cil((a.r + b.r) / 2 * 0.95, ya - yb, 14)], p, cima));
    }
    const L5 = nivel('L5');
    const yS = L5.y - L5.h / 2 - 0.009;
    { const { p, cima } = naColuna(L5.y - L5.h / 2 - 0.0045); discos.push(...noLocal([cil(0.016, 0.008, 14)], p, cima)); }
    geos.discos = discos;
    // sacro: placa curva larga em cima e estreita embaixo
    const sac = curva([[0, yS, -0.052], [0, 0.93, -0.072], [0, 0.9, -0.085], [0, 0.885, -0.086]]);
    geos.sacro = [tuboVar(sac, [0.046, 0.036, 0.022, 0.011], { achat: [0.32, 1], ref: [0, 0, 1], seg: 20, lados: 16 })];
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
        const t = 0.15 + k * 0.2, q = sac.getPoint(t), larg = valorEm([0.046, 0.036, 0.022, 0.011], t);
        geos.sacro.push(elipsoide([s * larg * 0.45, q.y, q.z + 0.008], [0.0035, 0.003, 0.003], 8, 6));
    }
    geos.coccix = [tuboVar([[0, 0.885, -0.086], [0, 0.872, -0.083], [0, 0.862, -0.075]], [0.008, 0.006, 0.003], { achat: [0.6, 1], seg: 10, lados: 10 })];
}

/* ------------------------------------------------------------------ tórax ------------------------------------------------------------------ */
const zEsterno = (y) => 0.088 + (1.425 - y) * 0.12;
const LARG_COSTELA = [0.068, 0.094, 0.114, 0.128, 0.138, 0.145, 0.148, 0.148, 0.145, 0.138, 0.124, 0.104];

function construirTorax(geos) {
    const verdadeiras = [], falsas = [], flutuantes = [], cartilagens = [];
    const alvoFalsa = { 8: [0.036, 1.205, 0.108], 9: [0.062, 1.18, 0.099], 10: [0.085, 1.156, 0.087] };
    for (let k = 1; k <= 12; k++) {
        const v = nivel('T' + k);
        const y0 = v.y;
        const zs = naColuna(y0).p.z;
        const wx = LARG_COSTELA[k - 1];
        const cz = 0.012;
        const db = cz - (zs - 0.03);
        let ySt = 1.405 - (k - 1) * 0.031, zFr = zEsterno(ySt) - 0.008, phiFim, drop, fimCart = null;
        if (k <= 7) {
            phiFim = Math.acos(Math.min(0.95, (k === 1 ? 0.045 : 0.06) / wx));
            drop = y0 - (ySt + (k === 1 ? 0.0 : 0.01));
            fimCart = [0.019, ySt, zEsterno(ySt) - 0.004];
        } else if (k <= 10) {
            const a = alvoFalsa[k];
            phiFim = Math.acos(Math.min(0.95, (a[0] + 0.04) / wx));
            drop = y0 - (a[1] - 0.03);
            zFr = a[2] - 0.006;
            fimCart = a;
        } else {
            phiFim = k === 11 ? 0.15 : -0.15;
            drop = 0.045;
        }
        const df = zFr - cz;
        const phi0 = -Math.PI / 2 + 0.3;
        const pts = [[0.017, y0, zs - 0.004]];
        const n = 12;
        for (let i = 0; i <= n; i++) {
            const u = i / n;
            const phi = phi0 + (phiFim - phi0) * u;
            const s = Math.sin(phi);
            pts.push([wx * Math.cos(phi), y0 - drop * Math.pow(u, 1.35), cz + (s < 0 ? db : df) * s]);
        }
        const r = k === 1 ? 0.0052 : 0.0042;
        const g = tuboVar(pts, r, { achat: [1.55, 0.6], ref: [0, 1, 0], seg: 40, lados: 8 });
        (k <= 7 ? verdadeiras : k <= 10 ? falsas : flutuantes).push(g);
        if (fimCart) {
            const pf = pts[pts.length - 1];
            const meio = [(pf[0] + fimCart[0]) / 2 + 0.004, (pf[1] + fimCart[1]) / 2 - (k <= 7 ? 0.004 : 0.012), (pf[2] + fimCart[2]) / 2 + 0.006];
            cartilagens.push(tuboVar([pf, meio, fimCart], 0.0036, { achat: [1.4, 0.7], ref: [0, 1, 0], seg: 12, lados: 8 }));
        }
    }
    geos['costelas-verdadeiras'] = par(verdadeiras);
    geos['costelas-falsas'] = par(falsas);
    geos['costelas-flutuantes'] = par(flutuantes);
    geos['cartilagens-costais'] = par(cartilagens);
    // esterno
    const plano = { achat: [0.3, 1], ref: [0, 0, 1], seg: 12, lados: 16 };
    geos.manubrio = [tuboVar([[0, 1.43, zEsterno(1.43)], [0, 1.41, zEsterno(1.41)], [0, 1.387, zEsterno(1.387)]], [0.022, 0.026, 0.017], plano)];
    geos['corpo-esterno'] = [tuboVar([[0, 1.384, zEsterno(1.384)], [0, 1.3, zEsterno(1.3)], [0, 1.216, zEsterno(1.216)]], [0.015, 0.018, 0.015], plano)];
    geos.xifoide = [tuboVar([[0, 1.213, zEsterno(1.213)], [0, 1.195, zEsterno(1.213) - 0.001], [0, 1.175, zEsterno(1.213) - 0.004]], [0.009, 0.007, 0.002], plano)];
}

/* ------------------------------------------------------------------ membro superior ------------------------------------------------------------------ */
const X0 = 0.262; // centro do punho (lado esquerdo)
const DEDOS = [ // base do metacarpo, cabeça, comprimentos das falanges
    { b: [X0 + 0.024, 0.826, 0.01], c: [X0 + 0.041, 0.79, 0.03], f: [0.03, 0.024], pol: true },
    { b: [X0 + 0.012, 0.822, 0.002], c: [X0 + 0.019, 0.758, 0.007], f: [0.039, 0.023, 0.017] },
    { b: [X0 + 0.0, 0.822, 0.001], c: [X0 + 0.003, 0.754, 0.007], f: [0.044, 0.027, 0.018] },
    { b: [X0 - 0.01, 0.822, 0.001], c: [X0 - 0.012, 0.758, 0.007], f: [0.041, 0.025, 0.017] },
    { b: [X0 - 0.019, 0.822, 0.002], c: [X0 - 0.026, 0.766, 0.006], f: [0.031, 0.018, 0.016] },
];
function juntasDedo(d) { // devolve as articulações [MCP, IFP, (IFD), ponta]
    const b = V3(d.b), c = V3(d.c);
    let dir = c.clone().sub(b).normalize();
    const pts = [c.clone()];
    let p = c.clone();
    const flexao = d.pol ? [0.06, 0.08] : [0.06, 0.1, 0.07];
    d.f.forEach((L, i) => {
        dir = dir.clone().add(new THREE.Vector3(0, 0, flexao[i])).normalize();
        p = p.clone().addScaledVector(dir, L);
        pts.push(p.clone());
    });
    return pts;
}
const CARPO = {
    escafoide: [X0 + 0.016, 0.848, 0.002, 0.008, 0.0055, 0.0065],
    semilunar: [X0 + 0.003, 0.849, 0.0, 0.0065, 0.0055, 0.007],
    piramidal: [X0 - 0.009, 0.846, -0.001, 0.006, 0.005, 0.006],
    pisiforme: [X0 - 0.012, 0.843, 0.008, 0.004, 0.004, 0.004],
    'osso-trapezio': [X0 + 0.021, 0.832, 0.006, 0.0065, 0.006, 0.006],
    trapezoide: [X0 + 0.01, 0.831, 0.002, 0.005, 0.0055, 0.005],
    capitato: [X0 - 0.001, 0.832, 0.0, 0.0065, 0.0085, 0.0065],
    hamato: [X0 - 0.012, 0.833, 0.0, 0.0065, 0.0075, 0.006],
};

function construirMembroSuperior(geos) {
    geos.clavicula = par(tuboVar([[0.022, 1.428, 0.088], [0.06, 1.44, 0.08], [0.1, 1.446, 0.055], [0.14, 1.448, 0.02], [0.17, 1.452, 0.0], [0.186, 1.452, -0.012]], [0.0072, 0.0055, 0.005, 0.0055, 0.006, 0.0072], { seg: 30, lados: 10 }));
    // escápula: placa triangular dobrada sobre as costelas
    const zCostas = (u) => -0.113 + (u - 0.07) * 0.75;
    const escap = placa([[0.072, 1.43], [0.1, 1.433], [0.13, 1.428], [0.146, 1.421], [0.158, 1.413], [0.161, 1.398], [0.155, 1.383], [0.14, 1.35], [0.12, 1.31], [0.1, 1.276], [0.09, 1.272], [0.083, 1.285], [0.075, 1.33], [0.069, 1.38], [0.068, 1.41]],
        0.003, (u, v, w) => [u, v, zCostas(u) + w]);
    geos.escapula = par([
        escap,
        tuboVar([[0.07, 1.392, -0.117], [0.1, 1.4, -0.107], [0.13, 1.41, -0.09], [0.155, 1.425, -0.07], [0.175, 1.44, -0.045], [0.184, 1.446, -0.026]], [0.002, 0.004, 0.0052, 0.0052, 0.006, 0.006], { seg: 24, lados: 8 }),
        elipsoide([0.184, 1.449, -0.022], [0.013, 0.0045, 0.016], 14, 8),
        tuboVar([[0.148, 1.42, -0.05], [0.152, 1.43, -0.03], [0.153, 1.425, -0.01], [0.149, 1.416, 0.0]], 0.004, { seg: 12, lados: 8 }),
        elipsoide([0.162, 1.405, -0.041], [0.004, 0.016, 0.011], 12, 10),
    ]);
    geos.umero = par([
        esferaDef([0.181, 1.405, -0.035], [0.021, 0.021, 0.021], null, 20, 14),
        elipsoide([0.198, 1.408, -0.024], [0.01, 0.012, 0.011]),
        tuboVar([[0.192, 1.392, -0.03], [0.2, 1.33, -0.027], [0.212, 1.24, -0.025], [0.222, 1.17, -0.026], [0.228, 1.133, -0.025]], [0.014, 0.0105, 0.0095, 0.011, 0.016], { achat: [0.72, 1], seg: 28, lados: 12 }),
        elipsoide([0.207, 1.123, -0.029], [0.008, 0.007, 0.007]),
        elipsoide([0.247, 1.127, -0.025], [0.006, 0.006, 0.006]),
        bastao([0.215, 1.113, -0.019], [0.243, 1.116, -0.017], 0.0088),
    ]);
    geos.ulna = par([
        tuboVar([[0.222, 1.135, -0.042], [0.226, 1.115, -0.03], [0.23, 1.06, -0.018], [0.238, 0.95, -0.006], [0.246, 0.866, 0.002]], [0.0095, 0.01, 0.007, 0.0055, 0.0055], { seg: 28, lados: 10 }),
        elipsoide([0.247, 0.859, 0.002], [0.0062, 0.006, 0.0062]),
        bastao([0.246, 0.856, -0.002], [0.244, 0.846, -0.003], 0.0025),
    ]);
    geos.radio = par([
        cil(0.0088, 0.007).translate(0.246, 1.108, -0.016),
        tuboVar([[0.246, 1.108, -0.016], [0.25, 1.09, -0.012], [0.256, 1.0, -0.002], [0.264, 0.92, 0.006], [0.27, 0.868, 0.01]], [0.0072, 0.006, 0.0065, 0.0085, 0.012], { achat: [0.75, 1], seg: 28, lados: 10 }),
        elipsoide([0.269, 0.862, 0.009], [0.0135, 0.006, 0.009]),
        bastao([0.28, 0.862, 0.006], [0.283, 0.851, 0.005], 0.003),
    ]);
    // mão
    for (const [id, [x, y, z, rx, ry, rz]] of Object.entries(CARPO)) {
        const pecas = [esferaDef([x, y, z], [rx, ry, rz], (p, v) => p.multiplyScalar(1 + 0.12 * v.x * v.y), 12, 10)];
        if (id === 'hamato') pecas.push(bastao([x + 0.001, y - 0.001, z + 0.004], [x + 0.002, y - 0.002, z + 0.011], 0.0022));
        geos[id] = par(pecas);
    }
    const prox = [], med = [], dist = [];
    DEDOS.forEach((d, i) => {
        const b = V3(d.b), c = V3(d.c), m = b.clone().lerp(c, 0.5);
        const R = i === 0 ? 1.25 : 1;
        geos['metacarpo-' + (i + 1)] = par([
            tuboVar([b, m, c], [0.0048 * R, 0.0031 * R, 0.0042 * R], { seg: 12, lados: 8 }),
            elipsoide(c.toArray(), [0.0048 * R, 0.0048 * R, 0.0048 * R], 10, 8),
        ]);
        const j = juntasDedo(d);
        for (let k = 0; k < j.length - 1; k++) {
            const a = j[k], e = j[k + 1];
            const a2 = a.clone().lerp(e, 0.1), e2 = a.clone().lerp(e, 0.92);
            const ultimo = k === j.length - 2;
            const g = tuboVar([a2, a2.clone().lerp(e2, 0.5), e2], ultimo ? [0.0032 * R, 0.0024 * R, 0.0028 * R] : [0.0037 * R, 0.0027 * R, 0.0033 * R], { seg: 8, lados: 8 });
            (ultimo ? dist : k === 0 ? prox : med).push(g);
        }
    });
    geos['falanges-proximais-mao'] = par(prox);
    geos['falanges-medias-mao'] = par(med);
    geos['falanges-distais-mao'] = par(dist);
}

/* ------------------------------------------------------------------ pelve e membro inferior ------------------------------------------------------------------ */
const CABECA_FEMUR = [0.088, 0.928, 0.0];
const METATARSOS = {
    base: [[0.088, 0.036, 0.062], [0.1, 0.037, 0.062], [0.111, 0.034, 0.064], [0.121, 0.029, 0.062], [0.131, 0.023, 0.058]],
    cabeca: [[0.084, 0.013, 0.135], [0.098, 0.012, 0.14], [0.111, 0.012, 0.135], [0.124, 0.012, 0.128], [0.137, 0.012, 0.117]],
    falanges: [[0.028, 0.022], [0.02, 0.011, 0.009], [0.019, 0.01, 0.008], [0.017, 0.009, 0.008], [0.014, 0.008, 0.007]],
};
function juntasArtelho(i) {
    const c = V3(METATARSOS.cabeca[i]);
    const pts = [c.clone()];
    let p = c.clone();
    const dir = nv(i === 0 ? -0.05 : 0.04 * (i - 1), -0.08, 1);
    for (const L of METATARSOS.falanges[i]) { p = p.clone().addScaledVector(dir, L); p.y = Math.max(p.y, 0.007); pts.push(p.clone()); }
    return pts;
}

function construirMembroInferior(geos) {
    // ílio: casca (calota de esfera) inclinada, com crista
    const ilioG = new THREE.SphereGeometry(1, 28, 14, 2.2, 2.3, 0.55, 1.12);
    ilioG.deleteAttribute('uv');
    ilioG.scale(0.095, 0.075, 0.085);
    ilioG.translate(0.035, 0.955, -0.005);
    const crista = [];
    for (let i = 0; i <= 14; i++) {
        const phi = 2.2 + (i / 14) * 2.3, th = 0.55;
        crista.push([0.035 + 0.095 * -Math.cos(phi) * Math.sin(th), 0.955 + 0.075 * Math.cos(th), -0.005 + 0.085 * Math.sin(phi) * Math.sin(th)]);
    }
    const nAcet = nv(0.75, -0.35, 0.45);
    const cAcet = V3(CABECA_FEMUR).addScaledVector(nAcet, 0.007);
    geos.ilio = par([
        ilioG,
        tuboVar(crista, 0.0042, { seg: 30, lados: 8 }),
        elipsoide([0.078, 0.94, -0.01], [0.02, 0.024, 0.03]),
        anel(cAcet.toArray(), nAcet.toArray(), 0.02, 0.0045),
        elipsoide([0.12, 0.982, 0.06], [0.006, 0.006, 0.006]),
    ]);
    geos.isquio = par(tuboVar([[0.084, 0.915, -0.02], [0.075, 0.885, -0.04], [0.065, 0.862, -0.04], [0.055, 0.855, -0.02], [0.04, 0.857, 0.0]], [0.012, 0.01, 0.012, 0.007, 0.006], { seg: 22, lados: 10 }));
    geos.pubis = par([
        tuboVar([[0.09, 0.925, 0.018], [0.06, 0.915, 0.04], [0.03, 0.9, 0.055], [0.008, 0.893, 0.058]], [0.009, 0.007, 0.0065, 0.008], { seg: 18, lados: 10 }),
        elipsoide([0.011, 0.885, 0.056], [0.0075, 0.014, 0.007]),
        tuboVar([[0.012, 0.875, 0.052], [0.025, 0.862, 0.03], [0.04, 0.857, 0.0]], 0.005, { seg: 12, lados: 8 }),
    ]);
    geos.femur = par([
        esferaDef(CABECA_FEMUR, [0.0215, 0.0215, 0.0215], null, 20, 14),
        tuboVar([[0.095, 0.925, 0.0], [0.115, 0.912, -0.004], [0.13, 0.903, -0.006]], [0.012, 0.0105, 0.013], { seg: 10, lados: 12 }),
        elipsoide([0.142, 0.912, -0.012], [0.013, 0.018, 0.015]),
        elipsoide([0.118, 0.878, -0.016], [0.007, 0.008, 0.007]),
        tuboVar([[0.135, 0.9, -0.006], [0.128, 0.82, 0.002], [0.118, 0.7, 0.008], [0.108, 0.6, 0.004], [0.104, 0.53, -0.002]], [0.015, 0.0125, 0.0115, 0.013, 0.02], { seg: 34, lados: 14 }),
        elipsoide([0.091, 0.498, -0.006], [0.0145, 0.019, 0.022]),
        elipsoide([0.12, 0.5, -0.006], [0.0135, 0.018, 0.022]),
    ]);
    geos.patela = par(esferaDef([0.106, 0.508, 0.026], [0.017, 0.021, 0.008], (p, v) => { if (v.y < 0) p.x *= 1 + 0.3 * v.y; }, 14, 10));
    geos.tibia = par([
        elipsoide([0.106, 0.468, -0.004], [0.033, 0.012, 0.027], 20, 10),
        elipsoide([0.107, 0.445, 0.018], [0.008, 0.012, 0.006]),
        tuboVar([[0.106, 0.46, -0.003], [0.105, 0.42, 0.0], [0.104, 0.3, 0.0], [0.103, 0.15, -0.004], [0.103, 0.095, -0.006]], [0.022, 0.015, 0.0115, 0.011, 0.015], { seg: 34, lados: 12 }),
        elipsoide([0.103, 0.088, -0.006], [0.017, 0.009, 0.016]),
        elipsoide([0.088, 0.075, -0.006], [0.006, 0.012, 0.008]),
    ]);
    geos.fibula = par([
        elipsoide([0.136, 0.447, -0.016], [0.008, 0.009, 0.008]),
        tuboVar([[0.136, 0.44, -0.016], [0.135, 0.35, -0.014], [0.133, 0.2, -0.012], [0.131, 0.1, -0.014]], [0.006, 0.005, 0.0045, 0.006], { seg: 26, lados: 8 }),
        elipsoide([0.132, 0.068, -0.016], [0.0065, 0.014, 0.008]),
    ]);
    // pé
    geos.talus = par([elipsoide([0.11, 0.062, -0.002], [0.016, 0.012, 0.022]), elipsoide([0.104, 0.055, 0.022], [0.01, 0.009, 0.01])]);
    geos.calcaneo = par(tuboVar([[0.11, 0.03, -0.058], [0.11, 0.036, -0.02], [0.114, 0.032, 0.022]], [0.017, 0.016, 0.012], { ref: [0, 1, 0], achat: [1.3, 0.85], seg: 14, lados: 12 }));
    geos.navicular = par(elipsoide([0.098, 0.05, 0.036], [0.012, 0.01, 0.006]));
    geos.cuboide = par(elipsoide([0.126, 0.03, 0.04], [0.011, 0.01, 0.014]));
    geos.cuneiformes = par([elipsoide([0.087, 0.04, 0.052], [0.006, 0.012, 0.01]), elipsoide([0.099, 0.044, 0.05], [0.005, 0.01, 0.008]), elipsoide([0.111, 0.04, 0.052], [0.005, 0.01, 0.009])]);
    const mt = [], fal = [];
    for (let i = 0; i < 5; i++) {
        const b = V3(METATARSOS.base[i]), c = V3(METATARSOS.cabeca[i]);
        const R = i === 0 ? 1.4 : 1;
        mt.push(tuboVar([b, b.clone().lerp(c, 0.5), c], [0.0058 * R, 0.0034 * R, 0.0052 * R], { seg: 12, lados: 8 }));
        const j = juntasArtelho(i);
        for (let k = 0; k < j.length - 1; k++) {
            const a = j[k].clone().lerp(j[k + 1], 0.12), e = j[k].clone().lerp(j[k + 1], 0.9);
            fal.push(tuboVar([a, a.clone().lerp(e, 0.5), e], [0.0038 * R, 0.003 * R, 0.0034 * R], { seg: 6, lados: 8 }));
        }
    }
    geos.metatarsos = par(mt);
    geos['falanges-pe'] = par(fal);
}

/* ------------------------------------------------------------------ pele ------------------------------------------------------------------ */
const TRONCO = [ // y, rx, zFrente, zCostas
    [1.475, 0.06, 0.05, 0.062], [1.458, 0.1, 0.072, 0.072], [1.44, 0.16, 0.09, 0.088], [1.415, 0.19, 0.102, 0.1],
    [1.37, 0.185, 0.112, 0.108], [1.3, 0.172, 0.126, 0.112], [1.24, 0.162, 0.12, 0.108], [1.17, 0.145, 0.105, 0.102],
    [1.1, 0.13, 0.097, 0.095], [1.04, 0.134, 0.1, 0.092], [0.98, 0.152, 0.1, 0.1], [0.93, 0.164, 0.096, 0.122],
    [0.89, 0.157, 0.088, 0.116], [0.865, 0.138, 0.08, 0.1], [0.85, 0.1, 0.062, 0.072], [0.838, 0.04, 0.03, 0.03],
];
export const zFrenteTronco = (y) => lerpTab(TRONCO.map((t) => [t[0], t[2]]), y);

function loftTronco(lados = 40, sub = 80) {
    const pos = [], idx = [];
    const ys = TRONCO.map((t) => t[0]), rx = TRONCO.map((t) => t[1]), zf = TRONCO.map((t) => t[2]), zb = TRONCO.map((t) => t[3]);
    const pE = 2.4;
    for (let i = 0; i <= sub; i++) {
        const t = i / sub;
        const y = valorEm(ys, t), a = valorEm(rx, t), f = valorEm(zf, t), b = valorEm(zb, t);
        for (let k = 0; k < lados; k++) {
            const th = (k / lados) * Math.PI * 2;
            const c = Math.cos(th), s = Math.sin(th);
            const x = a * Math.sign(c) * Math.pow(Math.abs(c), 2 / pE);
            const z = (s >= 0 ? f : b) * Math.sign(s) * Math.pow(Math.abs(s), 2 / pE);
            pos.push(x, y, z);
        }
    }
    for (let i = 0; i < sub; i++) for (let k = 0; k < lados; k++) {
        const a = i * lados + k, b = i * lados + ((k + 1) % lados), c = (i + 1) * lados + k, d = (i + 1) * lados + ((k + 1) % lados);
        idx.push(a, b, c, b, d, c);
    }
    // tampas
    for (const [anelI, cima] of [[0, true], [sub, false]]) {
        const ctr = pos.length / 3;
        const y = pos[anelI * lados * 3 + 1];
        pos.push(0, y, 0);
        for (let k = 0; k < lados; k++) {
            const a = anelI * lados + k, b = anelI * lados + ((k + 1) % lados);
            if (cima) idx.push(ctr, b, a); else idx.push(ctr, a, b);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
}

function inflar(g, d) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d);
    g.computeVertexNormals();
    return g;
}

function construirPele(geos) {
    const nariz = nv(0, -0.12, 1), queixo = nv(0, -0.8, 0.6);
    const olhos = [nv(0.34, 0.08, 0.94), nv(-0.34, 0.08, 0.94)];
    const cabeca = esferaDef([0, 1.637, 0.0], [0.08, 0.113, 0.1], (p, v) => {
        if (v.y < 0) p.x *= 1 + 0.42 * v.y * v.y;
        if (v.z < 0 && v.y < 0) p.z *= 1 - 0.32 * v.y * v.y;
        if (v.z > 0) p.z *= 0.93;
        p.z += 0.024 * Math.exp(-(v.x * v.x) / 0.008 - ((v.y + 0.12) ** 2) / 0.02) * (v.z > 0 ? 1 : 0);
        p.z += 0.01 * gauss(v, queixo, 0.25);
        for (const o of olhos) p.multiplyScalar(1 - 0.05 * gauss(v, o, 0.16));
        if (v.z < -0.3 && v.y > -0.3) p.z *= 1.03;
    }, 48, 36);
    const orelhas = [-1, 1].map((s) => esferaDef([s * 0.081, 1.632, -0.008], [0.009, 0.03, 0.019], (p, v) => { p.x += s * 0.004 * v.y * v.y; }, 14, 10));
    const pescoco = tuboVar([[0, 1.425, -0.02], [0, 1.5, -0.012], [0, 1.575, -0.01]], [0.072, 0.062, 0.058], { achat: [0.95, 1.05], seg: 16, lados: 28 });
    const tronco = loftTronco();
    const braco = tuboVar([[0.166, 1.424, -0.012], [0.2, 1.382, -0.014], [0.222, 1.25, -0.016], [0.235, 1.12, -0.016], [0.248, 1.0, -0.005], [0.258, 0.89, 0.007], [0.262, 0.848, 0.01]],
        [0.046, 0.05, 0.047, 0.039, 0.041, 0.031, 0.026], { achat: (t) => [t > 0.6 ? 1 - (t - 0.6) * 0.75 : 1, 1], seg: 60, lados: 22 });
    const palma = tuboVar([[X0, 0.86, 0.009], [X0 + 0.002, 0.8, 0.01], [X0 + 0.0, 0.755, 0.01]], [0.024, 0.04, 0.04], { achat: [0.42, 1], seg: 16, lados: 18 });
    const tenar = elipsoide([X0 + 0.024, 0.806, 0.018], [0.013, 0.022, 0.011]);
    const dedos = DEDOS.map((d) => { const j = juntasDedo(d); const b = V3(d.b); const pts = [b.clone().lerp(j[0], 0.6), ...j]; const R = d.pol ? 1.2 : 1; return tuboVar(pts, [0.0085 * R, 0.0082 * R, 0.0075 * R, 0.007 * R, 0.006 * R].slice(0, pts.length), { seg: 16, lados: 10 }); });
    const coxa = tuboVar([[0.088, 0.98, 0.0], [0.095, 0.86, 0.005], [0.098, 0.7, 0.01], [0.101, 0.53, 0.008], [0.103, 0.47, 0.004], [0.106, 0.36, -0.014], [0.108, 0.2, -0.008], [0.11, 0.09, -0.012]],
        [0.09, 0.086, 0.073, 0.054, 0.049, 0.057, 0.039, 0.03], { seg: 70, lados: 26 });
    const pe = tuboVar([[0.11, 0.04, -0.072], [0.11, 0.052, -0.035], [0.109, 0.048, 0.02], [0.108, 0.033, 0.08], [0.11, 0.02, 0.132]], [0.024, 0.032, 0.035, 0.042, 0.044],
        { ref: [0, 1, 0], achat: (t) => [0.95 - 0.5 * t, 1], seg: 26, lados: 18 });
    const artelhos = [0, 1, 2, 3, 4].map((i) => { const j = juntasArtelho(i); return tuboVar([j[0].clone().add(new THREE.Vector3(0, 0.002, -0.01)), ...j.slice(1)], i === 0 ? 0.0095 : 0.0066, { seg: 10, lados: 10 }); });
    inflar(cabeca, 0.002); inflar(pescoco, 0.004); inflar(tronco, 0.006); inflar(braco, 0.005); inflar(coxa, 0.006); inflar(pe, 0.002);
    geos.pele = [cabeca, ...orelhas, pescoco, tronco, ...par([braco, palma, tenar, ...dedos, coxa, pe, ...artelhos])];
}

/* ------------------------------------------------------------------ músculos ------------------------------------------------------------------ */
/** Leque de fibras cujo ponto médio é empurrado para fora a partir de um centro (para contornar ombros, tórax...). */
function lequeRadial(origens, insercoes, n, r, centro, dist, op = {}) {
    const co = curva(origens), ci = insercoes.length > 1 ? curva(insercoes) : null;
    const gs = [];
    for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const a = co.getPoint(t), b = ci ? ci.getPoint(t) : V3(insercoes[0]);
        const m = a.clone().lerp(b, 0.5);
        const c = typeof centro === 'function' ? centro(m) : V3(centro);
        const d = m.clone().sub(c).normalize();
        const m1 = a.clone().lerp(b, 0.28).addScaledVector(d, dist * 0.75), m2 = a.clone().lerp(b, 0.72).addScaledVector(d, dist * 0.75);
        gs.push(fuso([a, m1, m.addScaledVector(d, dist), m2, b], r, { achat: op.achat || [0.45, 1], ref: op.ref || [0, 0, 1], pico: op.pico ?? 0.5, ponta: op.ponta ?? 0.15 }));
    }
    return gs;
}

function construirMusculos(geos) {
    const eixo = (m) => new THREE.Vector3(0, m.y, -0.005);
    geos.temporal = par(lequeRadial([[0.063, 1.685, 0.042], [0.068, 1.705, 0.012], [0.068, 1.7, -0.025], [0.064, 1.672, -0.05]], [[0.052, 1.588, 0.02]], 6, 0.011, [0, 1.64, -0.005], 0.006, { ref: [1, 0, 0], achat: [0.4, 1] }));
    geos.masseter = par(leque([[0.058, 1.606, 0.036], [0.064, 1.605, 0.016], [0.066, 1.604, 0.0]], [[0.05, 1.54, 0.03], [0.054, 1.542, 0.012], [0.057, 1.55, -0.002]], 3, 0.01, { bojo: [0.006, 0, 0], ref: [1, 0, 0], achat: [0.55, 1] }));
    geos.esternocleido = par([
        fuso([[0.02, 1.428, 0.082], [0.03, 1.47, 0.052], [0.045, 1.53, 0.012], [0.058, 1.578, -0.022]], 0.0095, { pico: 0.4 }),
        fuso([[0.05, 1.436, 0.07], [0.05, 1.48, 0.045], [0.052, 1.53, 0.01], [0.058, 1.578, -0.022]], 0.0085, { pico: 0.4 }),
    ]);
    geos.trapezio = par(lequeRadial(
        [[0, 1.6, -0.062], [0, 1.55, -0.05], [0, 1.5, -0.056], [0, 1.45, -0.08], [0, 1.38, -0.106], [0, 1.3, -0.114], [0, 1.22, -0.108], [0, 1.14, -0.098]],
        [[0.12, 1.448, 0.0], [0.15, 1.452, -0.008], [0.178, 1.451, -0.024], [0.17, 1.44, -0.05], [0.14, 1.425, -0.08], [0.11, 1.406, -0.1], [0.087, 1.396, -0.112], [0.075, 1.39, -0.116]],
        11, 0.016, (m) => new THREE.Vector3(0, m.y - 0.02, -0.01), 0.006, { achat: [0.35, 1], ref: [0, 0.3, -1] }));
    geos.deltoide = par(lequeRadial(
        [[0.122, 1.449, 0.038], [0.15, 1.453, 0.025], [0.175, 1.456, 0.006], [0.19, 1.453, -0.018], [0.182, 1.446, -0.045], [0.162, 1.436, -0.07], [0.136, 1.426, -0.086]],
        [[0.214, 1.312, -0.012]], 10, 0.017, [0.186, 1.4, -0.03], 0.03, { achat: [0.5, 1], ref: [1, 0.2, 0], pico: 0.4 }));
    geos.peitoral = par(lequeRadial(
        [[0.085, 1.44, 0.076], [0.05, 1.435, 0.089], [0.025, 1.425, 0.099], [0.022, 1.38, 0.107], [0.022, 1.33, 0.113], [0.024, 1.27, 0.12], [0.032, 1.235, 0.122], [0.06, 1.218, 0.12]],
        [[0.19, 1.335, 0.004], [0.19, 1.355, 0.004], [0.188, 1.38, 0.0]], 11, 0.016, (m) => new THREE.Vector3(0.05, m.y, -0.03), 0.026, { achat: [0.38, 1], ref: [0, 0, 1], pico: 0.42 }));
    geos['grande-dorsal'] = par(lequeRadial(
        [[0, 1.25, -0.112], [0, 1.15, -0.1], [0, 1.05, -0.094], [0.04, 0.99, -0.1], [0.09, 1.0, -0.075]],
        [[0.186, 1.37, -0.006]], 8, 0.016, eixo, 0.035, { achat: [0.35, 1], ref: [0.4, 0, -1], pico: 0.55 }));
    geos.biceps = par([
        fuso([[0.172, 1.412, -0.02], [0.19, 1.37, -0.002], [0.205, 1.3, 0.006], [0.218, 1.2, 0.008], [0.23, 1.13, 0.004], [0.24, 1.1, 0.0]], 0.016, { pico: 0.55 }),
        fuso([[0.152, 1.416, 0.0], [0.178, 1.36, 0.006], [0.198, 1.3, 0.01], [0.214, 1.2, 0.01], [0.23, 1.13, 0.004], [0.24, 1.1, 0.0]], 0.013, { pico: 0.55 }),
    ]);
    geos.triceps = par([
        fuso([[0.165, 1.386, -0.045], [0.19, 1.32, -0.046], [0.21, 1.22, -0.046], [0.222, 1.14, -0.043]], 0.015, { pico: 0.45 }),
        fuso([[0.2, 1.37, -0.035], [0.214, 1.29, -0.048], [0.222, 1.2, -0.047], [0.224, 1.14, -0.044]], 0.013, { pico: 0.45 }),
        fuso([[0.207, 1.29, -0.038], [0.216, 1.22, -0.042], [0.224, 1.14, -0.044]], 0.011, { pico: 0.55 }),
    ]);
    geos['flexores-antebraco'] = par(leque([[0.207, 1.12, -0.024], [0.209, 1.118, -0.02]], [[0.24, 0.862, 0.016], [0.25, 0.86, 0.02], [0.26, 0.86, 0.02], [0.268, 0.862, 0.016]], 5, 0.0095, { bojo: [0.004, 0.0, 0.012], achat: [0.7, 1], pico: 0.3 }));
    geos['extensores-antebraco'] = par([
        ...leque([[0.247, 1.126, -0.022], [0.249, 1.12, -0.02]], [[0.25, 0.862, -0.004], [0.262, 0.86, -0.006], [0.273, 0.862, -0.002]], 4, 0.009, { bojo: [0.008, 0, -0.01], achat: [0.7, 1], pico: 0.3 }),
        fuso([[0.236, 1.2, -0.018], [0.258, 1.1, -0.002], [0.268, 1.0, 0.008], [0.276, 0.88, 0.01]], 0.0115, { pico: 0.35 }),
    ]);
    // reto do abdome em quatro "gomos" de cada lado (intersecções tendíneas)
    const gomos = [];
    for (const [a, b] of [[1.245, 1.176], [1.168, 1.106], [1.098, 1.032], [1.024, 0.89]]) {
        const yc = (a + b) / 2, ry = (a - b) / 2;
        const z = zFrenteTronco(yc) - 0.014;
        gomos.push(esferaDef([0.032, yc, z], [0.025, ry, 0.0085], (p, v) => { if (v.y < 0 && b < 0.95) p.x *= 1 - 0.55 * (-v.y); p.z -= 0.004 * v.x * v.x; }, 16, 12));
    }
    geos['reto-abdominal'] = par(gomos);
    geos.obliquos = par(lequeRadial([[0.13, 1.25, 0.05], [0.13, 1.19, 0.04], [0.124, 1.13, 0.03], [0.12, 1.07, 0.02], [0.125, 1.01, 0.0]],
        [[0.058, 1.2, 0.105], [0.064, 1.12, 0.094], [0.075, 1.045, 0.094], [0.1, 0.99, 0.085], [0.125, 0.955, 0.06]], 7, 0.014, (m) => new THREE.Vector3(0, m.y, 0.0), 0.006, { ref: [1, 0, 0.7], achat: [0.35, 1] }));
    // diafragma: duas cúpulas (a direita mais alta) com o centro tendíneo mais baixo
    const dia = new THREE.SphereGeometry(1, 44, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    dia.deleteAttribute('uv');
    const pa = dia.attributes.position;
    for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
        const fy = (1 - 0.25 * Math.exp(-(x * x) / 0.12)) * (x < 0 ? 1.08 : 1) * (z < 0 ? 1 - 0.15 * (-z) : 1);
        pa.setXYZ(i, x * 0.128, 1.08 + y * 0.092 * fy - (z < 0 ? 0.025 * (-z) * (1 - y) : 0), z * 0.088 + 0.004);
    }
    geos.diafragma = [dia];
    dia.computeVertexNormals();
    geos.gluteo = par(lequeRadial([[0.035, 1.0, -0.1], [0.028, 0.95, -0.112], [0.02, 0.905, -0.102], [0.015, 0.876, -0.088]],
        [[0.152, 0.922, -0.03], [0.153, 0.882, -0.035], [0.148, 0.842, -0.035], [0.14, 0.802, -0.03]], 8, 0.026, (m) => new THREE.Vector3(0.085, m.y, -0.03), 0.02, { achat: [0.5, 1], ref: [0, 0, 1] }));
    geos.sartorio = par(fuso([[0.122, 0.985, 0.06], [0.11, 0.9, 0.07], [0.085, 0.78, 0.064], [0.062, 0.65, 0.034], [0.056, 0.55, 0.0], [0.07, 0.47, -0.012], [0.085, 0.43, 0.004]], 0.0078, { ponta: 0.55, achat: [0.6, 1], seg: 40 }));
    geos.adutores = par(leque([[0.02, 0.885, 0.04], [0.03, 0.87, 0.025], [0.04, 0.86, 0.0], [0.05, 0.855, -0.03]],
        [[0.105, 0.75, -0.01], [0.105, 0.68, -0.012], [0.098, 0.6, -0.015], [0.085, 0.53, -0.02]], 5, 0.02, { bojo: [-0.024, 0, 0], achat: [1, 1] }));
    geos['reto-femoral'] = par(fuso([[0.112, 0.952, 0.045], [0.112, 0.85, 0.064], [0.11, 0.72, 0.066], [0.107, 0.6, 0.054], [0.106, 0.53, 0.036]], 0.02, { pico: 0.4 }));
    geos['vasto-lateral'] = par(fuso([[0.145, 0.9, 0.0], [0.153, 0.8, 0.018], [0.15, 0.7, 0.024], [0.138, 0.6, 0.026], [0.124, 0.53, 0.032]], 0.025, { pico: 0.45 }));
    geos['vasto-medial'] = par(fuso([[0.085, 0.86, 0.008], [0.076, 0.75, 0.022], [0.07, 0.62, 0.032], [0.078, 0.55, 0.034], [0.093, 0.522, 0.03]], 0.021, { pico: 0.72 }));
    geos.isquiotibiais = par([
        fuso([[0.07, 0.865, -0.05], [0.1, 0.78, -0.052], [0.124, 0.6, -0.042], [0.135, 0.47, -0.022]], 0.019),
        fuso([[0.065, 0.862, -0.052], [0.075, 0.76, -0.052], [0.075, 0.6, -0.042], [0.08, 0.47, -0.022], [0.088, 0.43, 0.0]], 0.016, { pico: 0.4 }),
        fuso([[0.068, 0.86, -0.044], [0.085, 0.72, -0.048], [0.083, 0.55, -0.04], [0.088, 0.46, -0.018]], 0.017, { pico: 0.62 }),
    ]);
    geos['gastrocnemio-cabecas'] = par([
        fuso([[0.09, 0.5, -0.026], [0.088, 0.42, -0.046], [0.095, 0.34, -0.044], [0.104, 0.24, -0.04], [0.108, 0.17, -0.037]], 0.02, { pico: 0.35 }),
        fuso([[0.122, 0.5, -0.026], [0.125, 0.42, -0.044], [0.12, 0.35, -0.042], [0.112, 0.26, -0.04], [0.108, 0.17, -0.037]], 0.017, { pico: 0.35 }),
        tuboVar([[0.108, 0.18, -0.038], [0.108, 0.1, -0.04], [0.109, 0.05, -0.058], [0.11, 0.035, -0.068]], 0.0045, { seg: 14, lados: 8 }),
    ]);
    geos.soleo = par(fuso([[0.108, 0.43, -0.024], [0.106, 0.32, -0.034], [0.106, 0.22, -0.036], [0.108, 0.15, -0.034]], 0.022, { achat: [0.55, 1.15], ref: [0, 0, 1] }));
    geos['tibial-anterior'] = par(fuso([[0.122, 0.44, 0.012], [0.125, 0.36, 0.022], [0.12, 0.25, 0.02], [0.112, 0.15, 0.019], [0.102, 0.09, 0.024], [0.092, 0.055, 0.044], [0.088, 0.042, 0.054]], 0.013, { pico: 0.28, ponta: 0.25, seg: 34 }));
}

/* ------------------------------------------------------------------ órgãos ------------------------------------------------------------------ */
export const CAMARAS = []; // elipsoides do coração (para projetar as coronárias na superfície)
const DIR_CORACAO = nv(0.5, -0.62, 0.6);

function camara(id, c, r, q, def = null) {
    CAMARAS.push({ c: V3(c), r: V3(r), qi: q.clone().invert() });
    return esferaDef(c, r, def, 28, 20, q);
}
export function sobreCoracao(p, folga = 0.0022) {
    const C = new THREE.Vector3(0.022, 1.25, 0.045);
    const d = V3(p).sub(C).normalize();
    const dentro = (x) => CAMARAS.some((k) => {
        const l = x.clone().sub(k.c).applyQuaternion(k.qi);
        return (l.x / k.r.x) ** 2 + (l.y / k.r.y) ** 2 + (l.z / k.r.z) ** 2 < 1;
    });
    let ultimo = 0;
    for (let t = 0; t < 0.14; t += 0.0007) if (dentro(C.clone().addScaledVector(d, t))) ultimo = t;
    return C.addScaledVector(d, ultimo + folga);
}

function valva(c, n, cuspides) {
    const N = V3(n).normalize();
    const pecas = [anel(c, N.toArray(), 0.0095, 0.0017)];
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), N);
    for (let k = 0; k < cuspides; k++) {
        const g = new THREE.CircleGeometry(0.0092, 6, (k / cuspides) * Math.PI * 2 + 0.08, (Math.PI * 2) / cuspides - 0.16);
        g.deleteAttribute('uv');
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)); p.setZ(i, 0.004 * (1 - r / 0.0092)); }
        g.applyQuaternion(q);
        g.translate(c[0], c[1], c[2]);
        g.computeVertexNormals();
        pecas.push(g);
    }
    return pecas;
}

function construirOrgaos(geos) {
    /* encéfalo: hemisfério esquerdo com giros, dividido em lobos e espelhado */
    const CB = [0.0175, 1.666, -0.012];
    const hem = esferaDef(CB, [0.047, 0.057, 0.083], (p, v) => {
        if (v.x < 0) p.x *= 0.3;
        if (v.y < -0.2) p.y *= 1.1;
        if (v.y < -0.3 && v.z > 0.55) p.z *= 0.88;
        const f = Math.sin(v.x * 21 + Math.sin(v.y * 9) * 2.2) * Math.sin(v.y * 19 + v.z * 6) * Math.sin(v.z * 17 + v.x * 4 + 1.3);
        p.multiplyScalar(1 - 0.06 * Math.exp(-(f * f) / 0.006));
    }, 96, 72);
    const lobos = dividir(hem, (c) => {
        const ly = c.y - CB[1], lz = c.z - CB[2];
        if (ly < -0.006 - 0.15 * lz && lz > -0.05) return 'lobo-temporal';
        if (lz < -0.056) return 'lobo-occipital';
        if (lz > 0.015 - 0.3 * ly) return 'lobo-frontal';
        return 'lobo-parietal';
    });
    for (const [k, g] of Object.entries(lobos)) geos[k] = par(g);
    geos.cerebelo = par(esferaDef([0.021, 1.598, -0.057], [0.026, 0.021, 0.03], (p, v) => { p.multiplyScalar(1 + 0.05 * Math.sin(v.y * 34 + v.z * 5)); if (v.x < 0) p.x *= 0.7; }, 40, 32));
    geos['tronco-encefalico'] = [
        tuboVar([[0, 1.648, -0.004], [0, 1.622, -0.014], [0, 1.595, -0.024], [0, 1.563, -0.032]], [0.011, 0.012, 0.012, 0.0075], { seg: 16, lados: 14 }),
        elipsoide([0, 1.606, -0.015], [0.013, 0.012, 0.011]),
    ];
    // medula espinhal pelo canal vertebral e cauda equina
    const canal = [[0, 1.56, -0.033]];
    for (const v of NIVEIS) if (v.y > 1.1) { const { p } = naColuna(v.y); canal.push([0, v.y, p.z - (v.r + v.rc * 0.9)]); }
    canal.push([0, 1.095, naColuna(1.095).p.z - 0.026]);
    const med = [tuboVar(canal, (t) => 0.0045 + 0.001 * Math.exp(-((t - 0.17) ** 2) / 0.004) + 0.0008 * Math.exp(-((t - 0.88) ** 2) / 0.003) - (t > 0.95 ? (t - 0.95) * 0.08 : 0), { seg: 80, lados: 10 })];
    for (let i = 0; i < 6; i++) {
        const dx = (i - 2.5) * 0.002;
        const pts = [];
        for (const y of [1.1, 1.05, 1.0, 0.96, 0.93]) { const { p } = naColuna(y); pts.push([dx * (1 + (1.1 - y) * 6), y, p.z - 0.026 - (y < 0.98 ? (0.98 - y) * 0.5 : 0)]); }
        med.push(tuboVar(pts, 0.0007, { seg: 16, lados: 4, tampas: false }));
    }
    geos.medula = med;

    /* vias aéreas */
    geos.laringe = [tuboVar([[0, 1.528, 0.03], [0, 1.51, 0.032], [0, 1.49, 0.029]], [0.011, 0.013, 0.009], { seg: 10, lados: 14 }), elipsoide([0, 1.512, 0.04], [0.007, 0.009, 0.005])];
    geos['traqueia-tubo'] = [tuboVar([[0, 1.49, 0.03], [0, 1.43, 0.024], [0, 1.38, 0.008], [0, 1.336, -0.006]], 0.0085, { seg: 70, lados: 14, mod: (t) => 1 + 0.07 * Math.max(0, Math.sin(t * Math.PI * 2 * 17)) })];
    const br = (pts, r) => tuboVar(pts, r, { seg: 14, lados: 10 });
    geos.bronquios = [
        br([[0, 1.337, -0.006], [-0.022, 1.322, -0.006], [-0.045, 1.302, -0.006]], 0.0065), br([[0, 1.337, -0.006], [0.028, 1.326, -0.01], [0.055, 1.308, -0.01]], 0.0058),
        br([[-0.04, 1.305, -0.006], [-0.06, 1.33, -0.003], [-0.075, 1.355, 0.0]], 0.0042), br([[-0.045, 1.3, -0.006], [-0.06, 1.28, 0.02], [-0.075, 1.265, 0.035]], 0.0038),
        br([[-0.045, 1.3, -0.006], [-0.065, 1.26, -0.015], [-0.08, 1.225, -0.025]], 0.0042),
        br([[0.05, 1.31, -0.01], [0.068, 1.335, -0.005], [0.08, 1.36, 0.0]], 0.0042), br([[0.055, 1.306, -0.01], [0.072, 1.27, -0.018], [0.085, 1.23, -0.025]], 0.0042),
    ];
    /* pulmões com lobos (fissuras oblíqua e horizontal) */
    const pulmao = (s, c, r) => esferaDef(c, r, (p, v) => {
        const medial = v.x * s < 0;
        if (v.y > 0) { const k = v.y * v.y; p.x *= 1 - 0.5 * k; p.z *= 1 - 0.45 * k; } else { p.x *= 1 + 0.18 * (-v.y); p.z *= 1 + 0.08 * (-v.y); }
        if (v.y < -0.3) { const h = Math.hypot(v.x, v.z); p.y += 0.075 * Math.max(0, 1 - h * 1.25) * (-v.y); }
        if (v.z < 0 && v.y < 0) p.y -= 0.02 * (-v.z) * (-v.y);
        if (medial) p.x *= 0.5;
        if (s > 0 && medial && v.z > 0.1 && v.y < 0.2 && v.y > -0.8) { p.x *= 0.55; p.z *= 0.88; }
    }, 44, 34);
    const fiss = (c, direito) => (q) => {
        const ly = q.y - c[1], lz = q.z - c[2];
        if (ly < -0.03 - 1.0 * lz) return direito ? 'lobo-inferior-d' : 'lobo-inferior-e';
        if (direito) return ly < 0.022 && lz > -0.015 ? 'lobo-medio-d' : 'lobo-superior-d';
        return 'lobo-superior-e';
    };
    const cD = [-0.08, 1.3, 0.0], cE = [0.086, 1.3, -0.003];
    Object.assign(geos, dividir(pulmao(-1, cD, [0.07, 0.138, 0.088]), fiss(cD, true), { encolher: 0.012 }));
    Object.assign(geos, dividir(pulmao(1, cE, [0.067, 0.134, 0.086]), fiss(cE, false), { encolher: 0.012 }));

    /* coração: câmaras como elipsoides orientados ao longo do eixo base → ápice */
    CAMARAS.length = 0;
    const q = eixoY(DIR_CORACAO);
    geos['ventriculo-esquerdo'] = [camara('ve', [0.047, 1.232, 0.05], [0.03, 0.056, 0.03], q, (p, v) => { if (v.y > 0) { const k = 1 - 0.35 * v.y * v.y; p.x *= k; p.z *= k; } })];
    geos['ventriculo-direito'] = [camara('vd', [0.016, 1.24, 0.071], [0.032, 0.046, 0.02], q), camara('cone', [0.01, 1.272, 0.074], [0.012, 0.018, 0.012], q)];
    geos['atrio-direito'] = [camara('ad', [-0.03, 1.268, 0.045], [0.024, 0.028, 0.024], new THREE.Quaternion()), camara('aurd', [-0.012, 1.292, 0.066], [0.01, 0.008, 0.012], new THREE.Quaternion())];
    geos['atrio-esquerdo'] = [camara('ae', [0.02, 1.282, -0.004], [0.03, 0.019, 0.021], new THREE.Quaternion()), camara('aure', [0.045, 1.286, 0.03], [0.009, 0.008, 0.014], new THREE.Quaternion())];
    geos['valva-tricuspide'] = valva([-0.012, 1.258, 0.058], [0.55, -0.45, 0.4], 3);
    geos['valva-pulmonar'] = valva([0.008, 1.288, 0.072], [0.3, 0.9, 0.1], 3);
    geos['valva-mitral'] = valva([0.03, 1.265, 0.028], DIR_CORACAO.toArray(), 2);
    geos['valva-aortica'] = valva([0.008, 1.28, 0.045], [-0.15, 1, 0.25], 3);

    /* tubo digestivo */
    geos.esofago = [tuboVar([[0, 1.505, 0.004], [0.002, 1.45, -0.006], [0.004, 1.38, -0.024], [0.006, 1.3, -0.034], [0.008, 1.22, -0.028], [0.02, 1.17, -0.018], [0.03, 1.152, -0.008], [0.04, 1.143, 0.0]], 0.0072, { seg: 60, lados: 10 })];
    const est = curva([[0.07, 1.172, -0.008], [0.078, 1.15, -0.005], [0.082, 1.11, 0.018], [0.074, 1.065, 0.046], [0.055, 1.04, 0.07], [0.025, 1.038, 0.075], [0.0, 1.05, 0.065], [-0.015, 1.055, 0.052]]);
    const rEst = (t) => valorEm([0.0, 0.029, 0.035, 0.034, 0.029, 0.022, 0.0135, 0.0125], t) * Math.min(1, Math.sqrt(t / 0.07)) * (t > 0.8 && t < 0.9 ? 0.85 : 1);
    const trecho = (a, b) => tuboVar(est, rEst, { t0: a, t1: b, seg: Math.ceil((b - a) * 90), lados: 22 });
    geos['fundo-gastrico'] = [trecho(0, 0.2)];
    geos['corpo-gastrico'] = [trecho(0.2, 0.56)];
    geos['antro-gastrico'] = [trecho(0.56, 0.84)];
    geos.piloro = [trecho(0.84, 1)];
    geos.cardia = [tuboVar([[0.038, 1.144, 0.0], [0.054, 1.139, 0.004], [0.068, 1.131, 0.01]], [0.0085, 0.013, 0.017], { seg: 8, lados: 16 })];
    geos.duodeno = [tuboVar([[-0.015, 1.055, 0.052], [-0.04, 1.055, 0.035], [-0.055, 1.03, 0.017], [-0.058, 0.99, 0.01], [-0.04, 0.972, 0.012], [0.0, 0.97, 0.01], [0.03, 0.985, 0.012], [0.036, 1.005, 0.025]], 0.0105, { seg: 50, lados: 12 })];
    // jejuno e íleo: alças enoveladas em fileiras
    const fileiras = [{ y: 0.99, z: 0.05 }, { y: 0.972, z: 0.028 }, { y: 0.954, z: 0.052 }, { y: 0.936, z: 0.03 }, { y: 0.92, z: 0.05 }];
    const pts = [[0.036, 1.005, 0.025], [0.06, 1.0, 0.035]];
    fileiras.forEach((f, i) => {
        const ida = i % 2 === 0;
        for (let k = 0; k <= 10; k++) {
            const u = k / 10;
            const x = ida ? 0.07 - u * 0.135 : -0.065 + u * 0.135;
            pts.push([x + 0.006 * Math.sin(k * 2.1 + i), f.y + 0.007 * Math.sin(k * 1.7 + i * 2), f.z + 0.014 * Math.cos(k * 1.3 + i)]);
        }
    });
    pts.push([-0.072, 0.92, 0.045], [-0.084, 0.925, 0.048]);
    const alcas = curva(pts);
    geos.jejuno = [tuboVar(alcas, 0.0098, { t1: 0.42, seg: 260, lados: 9 })];
    geos.ileo = [tuboVar(alcas, (t) => 0.0098 - (t - 0.42) * 0.002, { t0: 0.42, seg: 340, lados: 9 })];
    // intestino grosso com haustros
    const colo = curva([[-0.085, 0.902, 0.05], [-0.09, 0.925, 0.05], [-0.1, 0.965, 0.042], [-0.104, 1.02, 0.035], [-0.095, 1.058, 0.042], [-0.06, 1.032, 0.066], [-0.02, 1.012, 0.07], [0.025, 1.014, 0.07], [0.065, 1.037, 0.062],
        [0.103, 1.078, 0.03], [0.113, 1.03, 0.0], [0.112, 0.965, 0.004], [0.095, 0.922, 0.03], [0.055, 0.93, 0.048], [0.025, 0.915, 0.03], [0.008, 0.9, -0.01], [0.0, 0.885, -0.045], [0.0, 0.865, -0.05], [0.0, 0.845, -0.038]]);
    const N = 18;
    const rColo = (t) => valorEm([0.012, 0.023, 0.022, 0.021, 0.02, 0.019, 0.019, 0.019, 0.018, 0.018, 0.016, 0.016, 0.015, 0.014, 0.014, 0.014, 0.018, 0.015, 0.008], t) * Math.min(1, Math.sqrt(t / 0.02));
    const haustro = (t) => (t < 15.5 / N ? 1 + 0.1 * Math.cos(t * Math.PI * 2 * 34) : 1);
    const tr = (a, b) => tuboVar(colo, rColo, { t0: a / N, t1: b / N, seg: Math.ceil((b - a) * 22), lados: 14, mod: haustro });
    geos.ceco = [tr(0, 1.5)];
    geos['colo-ascendente'] = [tr(1.5, 4)];
    geos['colo-transverso'] = [tr(4, 9)];
    geos['colo-descendente'] = [tr(9, 12)];
    geos['colo-sigmoide'] = [tr(12, 15.5)];
    geos.reto = [tr(15.5, 18)];
    geos.apendice = [tuboVar([[-0.088, 0.91, 0.045], [-0.08, 0.893, 0.035], [-0.07, 0.885, 0.04], [-0.062, 0.889, 0.05]], [0.0038, 0.0035, 0.0032, 0.0028], { seg: 16, lados: 8 })];
    /* fígado (lobos), vesícula, pâncreas, baço */
    const fig = esferaDef([-0.042, 1.1, 0.01], [0.112, 0.062, 0.07], (p, v) => {
        const k = (v.x + 1) / 2;
        p.y *= 1.12 - 0.75 * k;
        p.z *= 1.05 - 0.35 * k;
        if (v.y < 0) p.y *= 0.6;
        if (v.z > 0.3 && v.y < 0.2) p.y -= 0.008 * v.z;
    }, 48, 32);
    // os lobos caudado e quadrado são recortes da própria superfície do fígado (não peças soltas):
    // quadrado na face inferior/anterior entre a vesícula e o ligamento redondo; caudado na face posterior, junto à veia cava
    const lobosF = dividir(fig, (c) => {
        if (c.x > -0.036 && c.x < -0.008 && c.z > 0.02 && c.y < 1.094) return 'lobo-quadrado';
        if (c.x > -0.038 && c.x < -0.006 && c.z < -0.022 && c.y < 1.125) return 'lobo-caudado';
        return c.x < -0.008 ? 'lobo-hepatico-direito' : 'lobo-hepatico-esquerdo';
    });
    Object.assign(geos, lobosF);
    geos.vesicula = [tuboVar([[-0.058, 1.066, 0.086], [-0.05, 1.074, 0.066], [-0.042, 1.084, 0.046], [-0.034, 1.09, 0.03]], [0.011, 0.013, 0.009, 0.004], { seg: 18, lados: 12 })];
    geos.pancreas = [tuboVar([[-0.04, 0.998, 0.02], [-0.03, 1.012, 0.032], [-0.008, 1.022, 0.04], [0.03, 1.038, 0.018], [0.07, 1.05, -0.008], [0.1, 1.065, -0.028]], [0.016, 0.016, 0.011, 0.012, 0.01, 0.007],
        { achat: [0.6, 1], seg: 40, lados: 12, mod: (t, a) => 1 + 0.06 * Math.sin(a * 5 + t * 40) })];
    geos.baco = [esferaDef([0.112, 1.11, -0.052], [0.022, 0.045, 0.03], (p, v) => p.multiplyScalar(1 - 0.25 * gauss(v, nv(-0.7, 0, 0.7), 0.5)), 24, 18, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.3)))];
    /* rins (direito mais baixo), suprarrenais, ureteres, bexiga */
    const cortex = [], medula = [], pelve = [], supra = [], ureter = [];
    for (const s of [1, -1]) {
        const c = new THREE.Vector3(s * 0.066, s > 0 ? 1.035 : 1.02, -0.066);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * 0.45, s * 0.2));
        const loc = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(q).add(c);
        const hilo = new THREE.Vector3(-s, 0, 0.25).normalize();
        cortex.push(esferaDef([0, 0, 0], [0.024, 0.05, 0.019], (p, v) => p.multiplyScalar(1 - 0.36 * gauss(v, hilo, 0.5)), 30, 24, q).translate(c.x, c.y, c.z));
        const apices = [];
        for (let k = 0; k < 7; k++) {
            const a = -1.15 + (k / 6) * 2.3;
            const base = loc(s * 0.0165 * Math.cos(a), 0.038 * Math.sin(a), 0);
            const apice = loc(s * 0.0035 * Math.cos(a), 0.017 * Math.sin(a), 0.0);
            apices.push(apice);
            const d = apice.clone().sub(base);
            const cone = new THREE.ConeGeometry(0.0062, d.length(), 10);
            cone.deleteAttribute('uv');
            cone.applyQuaternion(eixoY(d.clone().normalize()));
            const m = base.clone().lerp(apice, 0.5);
            cone.translate(m.x, m.y, m.z);
            medula.push(cone);
        }
        const p0 = loc(s * 0.002, 0, 0), p1 = loc(-s * 0.01, -0.004, 0.003), p2 = loc(-s * 0.021, -0.012, 0.004);
        pelve.push(tuboVar([p0, p1, p2], [0.009, 0.0068, 0.0035], { seg: 10, lados: 12 }));
        for (const a of apices) pelve.push(tuboVar([a, a.clone().lerp(p0, 0.5), p0], [0.003, 0.0026, 0.0035], { seg: 6, lados: 8 }));
        ureter.push(tuboVar([p2, [s * 0.046, 0.965, -0.048], [s * 0.046, 0.925, -0.035], [s * 0.04, 0.898, 0.0], [s * 0.018, 0.888, 0.03]], 0.0028, { seg: 40, lados: 8 }));
        supra.push(esferaDef([s * 0.058, c.y + 0.054, -0.062], [0.012, 0.011, 0.0055], (p, v) => { if (v.y > 0) p.x *= 1 - 0.5 * v.y; }, 14, 10));
    }
    geos['cortex-renal'] = cortex;
    geos['medula-renal'] = medula;
    geos['pelve-renal'] = pelve;
    geos.ureter = ureter;
    geos.suprarrenal = supra;
    geos.bexiga = [esferaDef([0, 0.88, 0.05], [0.032, 0.027, 0.029], (p, v) => { if (v.y > 0) p.y *= 0.8; }, 24, 18)];
    geos.tireoide = [elipsoide([0.017, 1.468, 0.03], [0.0085, 0.017, 0.008]), elipsoide([-0.017, 1.468, 0.03], [0.0085, 0.017, 0.008]), bastao([-0.012, 1.462, 0.038], [0.012, 1.462, 0.038], 0.004)];
}

/* ------------------------------------------------------------------ vasos ------------------------------------------------------------------ */
function construirVasos(geos, curvas) {
    for (const [id, v] of Object.entries(VASOS)) {
        const listas = [];
        for (const pts of v.c) {
            let p = pts.map(V3);
            if (v.coracao) p = p.map((q, i) => ((id === 'a-coronaria-direita' || id === 'a-coronaria-esquerda') && i === 0 ? q : sobreCoracao(q, id.startsWith('v-') ? 0.0032 : 0.0024)));
            listas.push(p);
            if (v.esp) listas.push(p.map((q) => new THREE.Vector3(-q.x, q.y, q.z)));
        }
        const cs = listas.map((p) => curva(p));
        curvas.set(id, cs);
        geos[id] = cs.map((c) => {
            const L = c.getLength();
            return tuboVar(c, v.r, { seg: Math.max(10, Math.min(120, Math.round(L / 0.004))), lados: v.r > 0.006 ? 14 : 8 });
        });
    }
    for (const [id, focos] of Object.entries(CAPILARES)) {
        const rnd = aleatorio(id.length * 7919);
        const gs = [];
        for (const [c, s] of focos) {
            for (let k = 0; k < 11; k++) {
                let p = new THREE.Vector3(c[0] + (rnd() - 0.5) * s, c[1] + (rnd() - 0.5) * s, c[2] + (rnd() - 0.5) * s);
                const pts = [p.clone()];
                for (let j = 0; j < 4; j++) { p = p.clone().add(new THREE.Vector3((rnd() - 0.5) * s * 0.7, (rnd() - 0.5) * s * 0.7, (rnd() - 0.5) * s * 0.7)); pts.push(p); }
                gs.push(tuboVar(pts, 0.0008, { seg: 14, lados: 4, tampas: false }));
            }
        }
        geos[id] = gs;
    }
}

/* ------------------------------------------------------------------ cores ------------------------------------------------------------------ */
export const CORES = {
    pele: '#e8b49a', discos: '#9fc3d6', 'cartilagens-costais': '#b7d3df',
    'lobo-frontal': '#e9a3b5', 'lobo-parietal': '#b7c4ee', 'lobo-temporal': '#a9dcc2', 'lobo-occipital': '#efd38f', cerebelo: '#d6a2df', 'tronco-encefalico': '#f0c3a2', medula: '#f2d7a8',
    laringe: '#d6b8c2', 'traqueia-tubo': '#e2c4cc', bronquios: '#e7cbd2',
    'lobo-superior-d': '#f4a7b6', 'lobo-medio-d': '#e98ba2', 'lobo-inferior-d': '#f6bac5', 'lobo-superior-e': '#f4a7b6', 'lobo-inferior-e': '#f6bac5',
    'atrio-direito': '#9a4d78', 'ventriculo-direito': '#a8405e', 'atrio-esquerdo': '#d0525e', 'ventriculo-esquerdo': '#bf3340',
    'valva-tricuspide': '#f3e5c6', 'valva-pulmonar': '#f3e5c6', 'valva-mitral': '#f3e5c6', 'valva-aortica': '#f3e5c6',
    esofago: '#d48c7a', cardia: '#e2a487', 'fundo-gastrico': '#dc9b7c', 'corpo-gastrico': '#d89276', 'antro-gastrico': '#cf8a6e', piloro: '#c27a5e',
    duodeno: '#e0a57c', jejuno: '#e6b08a', ileo: '#dba07e', ceco: '#b98a63', apendice: '#c8946a', 'colo-ascendente': '#bf8f66', 'colo-transverso': '#c49468', 'colo-descendente': '#bb8a60', 'colo-sigmoide': '#b5855c', reto: '#a8744f',
    'lobo-hepatico-direito': '#8e3b2e', 'lobo-hepatico-esquerdo': '#9c4636', 'lobo-caudado': '#a85240', 'lobo-quadrado': '#a85240', vesicula: '#4f8a3c', pancreas: '#e2c27a', baco: '#7a2e4a',
    'cortex-renal': '#a8475a', 'medula-renal': '#7d2a3c', 'pelve-renal': '#e7c9a4', ureter: '#e2c49c', bexiga: '#c9707e', suprarrenal: '#d9a441', tireoide: '#c46a52',
    'capilares-sistemicos': '#9a62c9', 'capilares-pulmonares': '#9a62c9',
};

/* encostar peças no crânio: raio horizontal do eixo da cabeça até a superfície mais externa */
const _ray = new THREE.Raycaster();
function superficieCabeca(p, cabeca) {
    const o = new THREE.Vector3(0, p.y, -0.012);
    const dir = new THREE.Vector3(p.x, 0, p.z - o.z);
    if (dir.lengthSq() < 1e-8) return null;
    dir.normalize();
    _ray.set(o, dir); _ray.far = 0.2;
    const hits = _ray.intersectObjects(cabeca, false);
    if (!hits.length) return null;
    return { ponto: hits[hits.length - 1].point, dir, d: hits[hits.length - 1].distance, o };
}
function colarNaCabeca(g, cabeca, folga) {
    const pos = g.attributes.position, v = new THREE.Vector3();
    const ds = [];
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); ds.push(Math.hypot(v.x, v.z + 0.012)); }
    const media = ds.reduce((a, b) => a + b, 0) / ds.length;
    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const h = superficieCabeca(v, cabeca);
        if (!h) continue;
        const d = h.d + folga + Math.max(-folga * 0.6, (ds[i] - media) * 0.5);
        v.copy(h.o).addScaledVector(h.dir, d);
        pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
}

export function construirModelo() {
    const geos = {};
    const curvas = new Map();
    construirColuna(geos);
    construirTorax(geos);
    construirCranioDetalhado(geos);
    construirDentes(geos);
    construirAnimais(geos);
    construirMembroSuperior(geos);
    construirMembroInferior(geos);
    construirPele(geos);
    construirMusculos(geos);
    construirOrgaos(geos);
    // músculos da cabeça e artérias da face foram desenhados para o crânio antigo: encosta-os no crânio detalhado
    const cabeca = [...[geos.cranio].flat(), ...[geos.mandibula].flat()].map((g) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    for (const m of cabeca) m.updateMatrixWorld();
    for (const id of ['temporal', 'masseter']) for (const g of [geos[id]].flat()) colarNaCabeca(g, cabeca, 0.0025);
    for (const parte of VASOS['a-carotida-externa']?.c || []) for (const p of parte) {
        if (p[1] < 1.53) continue;
        const q = new THREE.Vector3(...p); const h = superficieCabeca(q, cabeca);
        if (h) { q.copy(h.ponto).addScaledVector(h.dir, 0.004); p[0] = q.x; p[1] = q.y; p[2] = q.z; }
    }
    construirVasos(geos, curvas);
    const saida = new Map();
    for (const [id, gs] of Object.entries(geos)) saida.set(id, mesclar([gs].flat()));
    // o crânio detalhado tem a calvária mais justa: o encéfalo é ajustado para ficar inteiro dentro dele
    const CV = new THREE.Vector3(0, 1.655, -0.009);
    for (const [id, k] of [['lobo-frontal', 0.97], ['lobo-parietal', 0.955], ['lobo-temporal', 0.96], ['lobo-occipital', 0.95], ['cerebelo', 0.9]]) {
        const g = saida.get(id); if (!g) continue;
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) p.setXYZ(i, CV.x + (p.getX(i) - CV.x) * k, CV.y + (p.getY(i) - CV.y) * k, CV.z + (p.getZ(i) - CV.z) * k);
        p.needsUpdate = true;
    }
    for (const [id, v] of Object.entries(VASOS)) CORES[id] = v.oxi ? '#d8323f' : '#3a6fd6';
    return { geos: saida, cores: CORES, curvas };
}
