/*
 * Anatomia comparada do atlas de medicina: esqueleto e órgãos principais de cão, gato, cavalo e bovino,
 * gerados por geometria procedural própria (sem modelos de terceiros). Simplificados, mas com as diferenças
 * que importam: número de vértebras, dígitos de apoio, crânio de cada espécie com a fórmula dentária,
 * estômago simples × estômago de quatro compartimentos, ceco e cólon de cada tipo de digestão.
 * Unidades em metros, tamanho real aproximado (cão médio, gato doméstico, cavalo de sela, vaca leiteira),
 * animal de pé com os cascos/coxins em y = 0, cabeça para +z, lado esquerdo em x > 0 (como o modelo humano).
 * As estruturas pares são modeladas do lado esquerdo e espelhadas. Ids: "<espécie>-<estrutura>".
 */
import * as THREE from 'three';
import { curva, tuboVar, esferaDef, elipsoide, bastao, espelhar, aleatorio } from './medicina-geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const par = (gs) => { gs = [gs].flat(); return gs.concat(gs.map(espelhar)); };
const P = (zy, x = 0) => V(x, zy[1], zy[0]); // pontos dados como [z, y]

/* ======================================================================================
 * Parâmetros de cada espécie (pontos sagitais [z, y] em metros)
 * ====================================================================================== */
const CAO = {
    id: 'cao', r: 0.0105, rv: 0.0105, rc: 0.0042,
    vert: { C: 7, T: 13, L: 7, S: 3, Cd: 20 }, verdadeiras: 9,
    coluna: { A: [0.2, 0.615], mid: [0.13, 0.555], C7: [0.065, 0.5], Tm: [-0.08, 0.475], Tl: [-0.25, 0.47], Ll: [-0.45, 0.478], Se: [-0.525, 0.465] },
    cauda: [[-0.525, 0.465], [-0.6, 0.45], [-0.68, 0.42], [-0.76, 0.37], [-0.82, 0.31]],
    cernelha: 0.585, esterno: [[0.115, 0.37], [-0.135, 0.275]], larguraTorax: 0.115,
    cabeca: { O: [0.215, 0.655], N: [0.465, 0.6], v: [0.034, 0.045, 0.042, 0.033, 0.026, 0.02], l: [1.05, 1.15, 1.3, 0.95, 0.85, 0.85], orb: 0.4, orbFrente: 0.55, crista: true },
    dentes: { sup: { I: 3, C: 1, P: 4, M: 2 }, inf: { I: 3, C: 1, P: 4, M: 3 }, carnivoro: true },
    ant: { x: 0.068, esc: [-0.01, 0.555], ombro: [0.12, 0.4], cot: [0.058, 0.29], carpo: [0.072, 0.09], bol: [0.082, 0.035], ponta: [0.115, 0.006], dedos: 5 },
    pos: { x: 0.062, coxal: [-0.395, 0.515], quadril: [-0.495, 0.435], isquio: [-0.585, 0.44], joelho: [-0.415, 0.265], jarrete: [-0.565, 0.13], bol: [-0.535, 0.035], ponta: [-0.495, 0.006], dedos: 4 },
    dorso: [[0.09, 0.565], [0.0, 0.6], [-0.15, 0.555], [-0.3, 0.53], [-0.45, 0.53], [-0.56, 0.5]],
    ventre: [[0.09, 0.4], [0.0, 0.3], [-0.12, 0.27], [-0.25, 0.3], [-0.38, 0.37], [-0.56, 0.4]],
    largura: [0.075, 0.105, 0.12, 0.105, 0.085, 0.07],
    pescoco: { r: [0.06, 0.05, 0.045] }, perna: 0.026, orelha: 'caida',
};
function escalar(sp, k, extra) {
    const s = JSON.parse(JSON.stringify(sp));
    const ez = (v) => (Array.isArray(v) ? v.map(ez) : typeof v === 'number' ? v * k : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([a, b]) => [a, ez(b)])) : v);
    for (const chave of ['coluna', 'cauda', 'esterno', 'dorso', 'ventre', 'largura']) s[chave] = ez(s[chave]);
    for (const chave of ['r', 'rv', 'rc', 'cernelha', 'larguraTorax', 'perna']) s[chave] = sp[chave] * k;
    for (const m of ['ant', 'pos']) for (const [c, v] of Object.entries(sp[m])) if (c !== 'dedos') s[m][c] = ez(v);
    s.cabeca.O = ez(sp.cabeca.O); s.cabeca.N = ez(sp.cabeca.N); s.cabeca.v = ez(sp.cabeca.v);
    s.pescoco.r = ez(sp.pescoco.r);
    return Object.assign(s, extra);
}
const GATO = escalar(CAO, 0.43, {
    id: 'gato', vert: { C: 7, T: 13, L: 7, S: 3, Cd: 22 },
    cauda: [[-0.226, 0.2], [-0.27, 0.196], [-0.32, 0.2], [-0.37, 0.215], [-0.42, 0.245], [-0.45, 0.285]],
    cabeca: { O: [0.088, 0.29], N: [0.175, 0.272], v: [0.019, 0.025, 0.024, 0.019, 0.014, 0.011], l: [1.1, 1.2, 1.45, 1.1, 0.95, 0.9], orb: 0.48, orbFrente: 0.85, crista: false },
    dentes: { sup: { I: 3, C: 1, P: 3, M: 1 }, inf: { I: 3, C: 1, P: 2, M: 1 }, carnivoro: true },
    orelha: 'pontuda',
});
const CAVALO = {
    id: 'cavalo', r: 0.03, rv: 0.032, rc: 0.012,
    vert: { C: 7, T: 18, L: 6, S: 5, Cd: 18 }, verdadeiras: 8,
    coluna: { A: [0.84, 1.8], mid: [0.66, 1.52], C7: [0.44, 1.26], Tm: [0.0, 1.27], Tl: [-0.45, 1.3], Ll: [-0.72, 1.33], Se: [-0.98, 1.3] },
    cauda: [[-0.98, 1.3], [-1.06, 1.27], [-1.13, 1.12], [-1.16, 0.95]],
    cernelha: 1.6, esterno: [[0.55, 1.0], [-0.08, 0.79]], larguraTorax: 0.3,
    cabeca: { O: [0.87, 1.88], N: [1.12, 1.28], v: [0.075, 0.1, 0.09, 0.07, 0.055, 0.05], l: [1.0, 1.05, 1.25, 0.9, 0.75, 0.8], orb: 0.27, orbFrente: 0.2, crista: false },
    dentes: { sup: { I: 3, C: 1, P: 3, M: 3 }, inf: { I: 3, C: 1, P: 3, M: 3 }, carnivoro: false, diastema: [0.12, 0.3] },
    ant: { x: 0.17, esc: [0.2, 1.52], ombro: [0.6, 1.13], cot: [0.42, 0.95], carpo: [0.45, 0.52], bol: [0.465, 0.2], ponta: [0.53, 0.02], dedos: 1 },
    pos: { x: 0.165, coxal: [-0.55, 1.37], quadril: [-0.78, 1.14], isquio: [-0.98, 1.2], joelho: [-0.55, 0.86], jarrete: [-0.83, 0.58], bol: [-0.8, 0.2], ponta: [-0.74, 0.02], dedos: 1 },
    dorso: [[0.5, 1.45], [0.25, 1.62], [0.0, 1.55], [-0.4, 1.53], [-0.8, 1.56], [-1.02, 1.42]],
    ventre: [[0.5, 1.02], [0.3, 0.86], [0.0, 0.78], [-0.35, 0.8], [-0.7, 0.95], [-1.02, 1.12]],
    largura: [0.24, 0.3, 0.34, 0.36, 0.3, 0.24],
    pescoco: { r: [0.17, 0.13, 0.1] }, perna: 0.06, orelha: 'pontuda', casco: true,
};
const BOVINO = {
    id: 'bovino', r: 0.032, rv: 0.032, rc: 0.013,
    vert: { C: 7, T: 13, L: 6, S: 5, Cd: 18 }, verdadeiras: 8,
    coluna: { A: [0.8, 1.22], mid: [0.62, 1.12], C7: [0.42, 1.04], Tm: [0.05, 1.13], Tl: [-0.38, 1.18], Ll: [-0.78, 1.22], Se: [-1.03, 1.22] },
    cauda: [[-1.03, 1.22], [-1.1, 1.2], [-1.13, 1.0], [-1.12, 0.75], [-1.1, 0.5]],
    cernelha: 1.4, esterno: [[0.5, 0.72], [-0.1, 0.53]], larguraTorax: 0.32,
    cabeca: { O: [0.84, 1.3], N: [1.2, 0.95], v: [0.085, 0.1, 0.085, 0.065, 0.06, 0.06], l: [1.4, 1.4, 1.45, 1.05, 0.95, 1.05], orb: 0.24, orbFrente: 0.25, crista: false, chifres: true },
    dentes: { sup: { I: 0, C: 0, P: 3, M: 3 }, inf: { I: 3, C: 1, P: 3, M: 3 }, carnivoro: false, diastema: [0.12, 0.32] },
    ant: { x: 0.19, esc: [0.2, 1.33], ombro: [0.55, 0.95], cot: [0.4, 0.69], carpo: [0.42, 0.4], bol: [0.43, 0.13], ponta: [0.5, 0.01], dedos: 2 },
    pos: { x: 0.19, coxal: [-0.58, 1.27], quadril: [-0.84, 1.06], isquio: [-1.06, 1.15], joelho: [-0.63, 0.72], jarrete: [-0.9, 0.5], bol: [-0.86, 0.14], ponta: [-0.79, 0.01], dedos: 2 },
    dorso: [[0.45, 1.3], [0.25, 1.42], [0.0, 1.4], [-0.4, 1.38], [-0.8, 1.42], [-1.08, 1.32]],
    ventre: [[0.45, 0.75], [0.25, 0.58], [0.0, 0.5], [-0.4, 0.5], [-0.8, 0.68], [-1.08, 0.9]],
    largura: [0.27, 0.34, 0.42, 0.44, 0.36, 0.28],
    pescoco: { r: [0.2, 0.16, 0.13] }, perna: 0.065, orelha: 'lateral', casco: true,
};
export const PARAMETROS = { cao: CAO, gato: GATO, cavalo: CAVALO, bovino: BOVINO };

/* ======================================================================================
 * Esqueleto
 * ====================================================================================== */
function coluna(sp) {
    const c = sp.coluna;
    const chave = [c.A, c.mid, c.C7, c.Tm, c.Tl, c.Ll, c.Se].map((p) => P(p));
    const cur = curva(chave);
    const amostra = cur.getSpacedPoints(600);
    const uDe = (p) => { let m = 0, d = Infinity; amostra.forEach((q, i) => { const e = q.distanceTo(p); if (e < d) { d = e; m = i; } }); return m / 600; };
    const uC7 = uDe(chave[2]), uTl = uDe(chave[4]), uLl = uDe(chave[5]);
    const regioes = [['C', 0, uC7, sp.vert.C], ['T', uC7, uTl, sp.vert.T], ['L', uTl, uLl, sp.vert.L], ['S', uLl, 1, sp.vert.S]];
    const out = { C: [], T: [], L: [], S: [], Cd: [], posT: [] };
    const cimaRef = V(0, 1, 0);
    const topoCernelha = sp.cernelha;
    for (const [reg, u0, u1, n] of regioes) {
        const passo = (u1 - u0) / n;
        for (let i = 0; i < n; i++) {
            const u = u0 + passo * (i + 0.5);
            const p = cur.getPointAt(u), t = cur.getTangentAt(u).negate(); // t aponta para trás (caudal)
            const comp = cur.getLength() * passo;
            const lado = new THREE.Vector3().crossVectors(t, cimaRef).normalize();
            const cima = new THREE.Vector3().crossVectors(lado, t).normalize();
            const rv = sp.rv * (reg === 'C' ? 0.9 : reg === 'S' ? 0.85 : 1);
            const gs = [bastao(p.clone().addScaledVector(t, -comp * 0.4), p.clone().addScaledVector(t, comp * 0.4), rv, 10)];
            let h;
            if (reg === 'C') h = rv * (i === 1 ? 1.6 : i === 6 ? 2.2 : 0.8);
            else if (reg === 'T') {
                const pico = Math.max(0, topoCernelha - 0.012 * sp.cernelha - p.y);
                const f = i < 3 ? 0.75 + 0.1 * i : lerp(1, 0.4, (i - 3) / Math.max(1, n - 4));
                h = pico * f;
                out.posT.push({ p: p.clone(), t: t.clone(), lado, cima });
            } else if (reg === 'L') h = (out.hT || rv * 3) * 0.95;
            else h = rv * 1.5;
            if (reg === 'T' && i === n - 1) out.hT = h;
            const incl = reg === 'T' ? 0.45 : reg === 'L' ? -0.25 : 0.2;
            gs.push(bastao(p.clone().addScaledVector(cima, rv * 0.6), p.clone().addScaledVector(cima, rv * 0.6 + h).addScaledVector(t, h * incl), rv * (reg === 'S' ? 0.45 : 0.28), 6));
            if (reg === 'L' || reg === 'C') {
                const L = rv * (reg === 'L' ? (sp.id === 'bovino' ? 3.2 : 2.4) : 1.3);
                for (const s of [-1, 1]) gs.push(bastao(p, p.clone().addScaledVector(lado, s * L).addScaledVector(cima, reg === 'C' ? -rv * 0.4 : 0), rv * 0.25, 6));
            }
            if (reg === 'S') for (const s of [-1, 1]) gs.push(elipsoide([p.x + s * rv * 1.6, p.y, p.z], [rv * 0.9, rv * 0.5, comp * 0.45]));
            out[reg].push(...gs);
        }
    }
    // cauda
    const cc = curva(sp.cauda.map((p) => P(p)));
    const n = sp.vert.Cd, Lc = cc.getLength();
    for (let i = 0; i < n; i++) {
        const u0 = i / n, u1 = (i + 0.82) / n;
        const r = sp.rv * lerp(0.75, 0.22, i / n);
        out.Cd.push(bastao(cc.getPointAt(u0), cc.getPointAt(u1), r, 8));
        if (i < 5) out.Cd.push(bastao(cc.getPointAt((u0 + u1) / 2), cc.getPointAt((u0 + u1) / 2).add(V(0, r * 1.6, 0)), r * 0.3, 5));
    }
    out.Lc = Lc;
    return out;
}

function costelas(sp, posT) {
    const nT = posT.length, gs = [], est = [];
    const e0 = P(sp.esterno[0]), e1 = P(sp.esterno[1]);
    const ultimaReal = sp.verdadeiras;
    for (let k = 0; k < nT; k++) {
        const { p } = posT[k];
        const W = sp.larguraTorax * (0.42 + 0.58 * Math.pow(Math.sin(Math.PI * (k + 1.4) / (nT + 1.2)), 0.65));
        let fim;
        if (k < ultimaReal) fim = e0.clone().lerp(e1, k / (ultimaReal - 1)).add(V(sp.rc, 0, 0));
        else {
            const u = (k - ultimaReal + 1) / (nT - ultimaReal);
            fim = e1.clone().lerp(p.clone().add(V(0, -(p.y - e1.y) * 0.45, -0.05 * sp.cernelha)), u);
            fim.x = W * lerp(0.35, 0.75, u);
        }
        const D = p.y - fim.y;
        const pts = [];
        const thMax = Math.PI;
        for (let i = 0; i <= 12; i++) {
            const th = (i / 12) * thMax;
            const s = (1 - Math.cos(th)) / 2;
            const x = lerp(sp.rv * 1.2, fim.x, s) + (W - lerp(sp.rv * 1.2, fim.x, 0.5)) * Math.pow(Math.sin(th), 0.9);
            const y = p.y - D * s;
            const z = lerp(p.z, fim.z, s) - 0.12 * D * Math.sin(th);
            pts.push(V(x, y + sp.rv * 0.4 * (1 - s), z));
        }
        gs.push(tuboVar(pts, (t) => sp.rc * (t > 0.72 ? 0.85 : 1), { seg: 30, lados: 7, achat: [0.6, 1], ref: [1, 0, 0] }));
    }
    // esterno: esternébras
    const nE = sp.id === 'cavalo' ? 7 : 8;
    for (let i = 0; i < nE; i++) {
        const a = e0.clone().lerp(e1, i / nE), b = e0.clone().lerp(e1, (i + 0.8) / nE);
        est.push(bastao(a, b, sp.rc * 1.6, 8));
    }
    est.push(tuboVar([e1, e1.clone().add(V(0, -0.01 * sp.cernelha, -0.06 * sp.cernelha))], [sp.rc * 1.1, sp.rc * 2], { achat: [0.35, 1], ref: [0, 1, 0], seg: 4, lados: 10 })); // cartilagem xifoide
    return { costelas: par(gs), esterno: est };
}

/* osso longo: diáfise + epífises */
function ossoLongo(a, b, r, { ra = 1.3, rb = 1.25 } = {}) {
    const A = a.clone ? a : V(...a), B = b.clone ? b : V(...b);
    return [bastao(A, B, r * 0.72, 10), elipsoide([A.x, A.y, A.z], [r * ra, r * ra * 0.95, r * ra]), elipsoide([B.x, B.y, B.z], [r * rb, r * rb * 0.9, r * rb])];
}

function membroToracico(sp) {
    const m = sp.ant, x = m.x, r = sp.r;
    const Pm = (zy, dx = 0) => P(zy, x + dx);
    const ombro = Pm(m.ombro), topo = Pm(m.esc, -x * 0.5), cot = Pm(m.cot, -r * 0.3), carpo = Pm(m.carpo), bol = Pm(m.bol), ponta = Pm(m.ponta);
    // escápula: placa triangular encostada no tórax, com a espinha da escápula
    const esc = [tuboVar([ombro, ombro.clone().lerp(topo, 0.5), topo], [r * 1.0, r * 2.1, r * 2.9], { achat: [0.14, 1], ref: [1, 0, 0], seg: 14, lados: 14 })];
    esc.push(tuboVar([ombro.clone().lerp(topo, 0.12).add(V(r * 0.4, 0, 0)), topo.clone().add(V(r * 0.35, 0, 0))], [r * 0.9, r * 0.35], { achat: [1, 0.35], ref: [1, 0, 0], seg: 6, lados: 8 }));
    if (sp.id === 'gato') esc.push(bastao(ombro.clone().add(V(-x * 0.4, r * 2, r * 3)), ombro.clone().add(V(-x * 0.85, r * 1.5, r * 4)), r * 0.25, 6)); // clavícula rudimentar
    const umero = ossoLongo(ombro, cot, r * 1.05, { ra: 1.55 });
    umero.push(elipsoide([ombro.x, ombro.y + r * 0.8, ombro.z + r * 1.1], [r * 0.9, r * 1.1, r * 0.9])); // tubérculo maior
    // rádio e ulna (com o olécrano)
    const rad = ossoLongo(cot.clone().add(V(0, 0, r * 0.3)), carpo, r * 0.92);
    const ulnaFim = sp.dedos === 1 || sp.dedos === 2 ? cot.clone().lerp(carpo, 0.55) : carpo.clone().add(V(-r * 0.2, r * 0.3, -r * 0.5));
    rad.push(tuboVar([cot.clone().add(V(0, r * 2.2, -r * 2.2)), cot.clone().add(V(0, 0, -r * 0.6)), ulnaFim], [r * 0.85, r * 0.6, r * 0.2], { seg: 12, lados: 8 }));
    const mao = autopodio(sp, carpo, bol, ponta, x, sp.ant.dedos, true);
    return { escapula: par(esc), umero: par(umero), 'radio-ulna': par(rad), mao: par(mao) };
}

function membroPelvico(sp) {
    const m = sp.pos, x = m.x, r = sp.r;
    const Pm = (zy, dx = 0) => P(zy, x + dx);
    const quadril = Pm(m.quadril), coxal = Pm(m.coxal, -x * 0.05), isquio = Pm(m.isquio, -x * 0.35), joelho = Pm(m.joelho, r * 0.3), jarrete = Pm(m.jarrete, -r * 0.2), bol = Pm(m.bol), ponta = Pm(m.ponta);
    // pelve (coxal): ílio, ísquio e púbis
    const sac = P(sp.coluna.Ll, sp.rv * 1.5);
    const pelve = [
        tuboVar([quadril, quadril.clone().lerp(coxal, 0.55), coxal], [r * 1.2, r * 1.7, r * 2.3], { achat: [0.3, 1], ref: [1, 0, 0], seg: 12, lados: 12 }),
        tuboVar([coxal, sac], [r * 1.6, r * 0.9], { achat: [0.35, 1], ref: [1, 0, 0], seg: 6, lados: 10 }),
        tuboVar([quadril, quadril.clone().lerp(isquio, 0.5).add(V(0, -r * 0.6, 0)), isquio], [r * 1.1, r * 1.4, r * 1.8], { achat: [0.4, 1], ref: [1, 0, 0], seg: 12, lados: 12 }),
        tuboVar([quadril, V(r * 0.2, quadril.y - r * 2.5, quadril.z - r * 1.5), V(r * 0.2, isquio.y - r * 3, isquio.z + r * 2.5)], r * 0.75, { seg: 12, lados: 8 }),
        elipsoide([quadril.x - r * 0.3, quadril.y, quadril.z], [r * 1.4, r * 1.6, r * 1.6]),
    ];
    const femur = ossoLongo(quadril.clone().add(V(r * 0.4, 0, 0)), joelho, r * 1.1, { ra: 1.35, rb: 1.5 });
    femur.push(elipsoide([quadril.x + r * 1.9, quadril.y + r * 0.9, quadril.z - r * 0.8], [r * 0.9, r * 1.4, r * 1.1])); // trocanter maior
    femur.push(elipsoide([joelho.x, joelho.y + r * 0.6, joelho.z + r * 1.6], [r * 0.8, r * 1.15, r * 0.65])); // patela
    const tib = ossoLongo(joelho.clone().add(V(0, -r * 0.4, 0)), jarrete, r, { ra: 1.45 });
    const fibFim = sp.id === 'cavalo' || sp.id === 'bovino' ? joelho.clone().lerp(jarrete, 0.45) : jarrete.clone().add(V(r * 0.6, r * 0.6, 0));
    tib.push(tuboVar([joelho.clone().add(V(r * 1.1, -r * 1.2, -r * 0.6)), fibFim.clone().add(V(r * 0.9, 0, -r * 0.3))], [r * 0.4, r * 0.18], { seg: 8, lados: 6 }));
    const pe = autopodio(sp, jarrete, bol, ponta, x, sp.pos.dedos, false);
    // calcâneo: ponta do jarrete (tendão calcâneo comum)
    pe.push(tuboVar([jarrete.clone().add(V(0, -r * 1.5, 0)), jarrete.clone().add(V(0, r * 1.2, -r * 2.6))], [r * 0.9, r * 0.8], { seg: 6, lados: 8 }));
    return { pelve: par(pelve), femur: par(femur), 'tibia-fibula': par(tib), pe: par(pe) };
}

/* carpo/tarso + metacarpo/metatarso + falanges */
function autopodio(sp, ini, bol, ponta, x, dedos, toracico) {
    const r = sp.r, gs = [];
    for (let i = 0; i < 3; i++) gs.push(elipsoide([ini.x, ini.y - r * (0.4 + i * 1.1), ini.z], [r * 1.3, r * 0.6, r * 1.15]));
    const topoMeta = ini.clone().add(V(0, -r * 3, 0));
    if (dedos === 1) {
        // cavalo: metacarpo/metatarso III (canela) + II e IV rudimentares; um dígito (III) com 3 falanges
        gs.push(...ossoLongo(topoMeta, bol, r * 0.95));
        for (const s of [-1, 1]) gs.push(tuboVar([topoMeta.clone().add(V(s * r * 0.8, 0, -r * 0.6)), topoMeta.clone().lerp(bol, 0.7).add(V(s * r * 0.6, 0, -r * 0.7))], [r * 0.4, r * 0.1], { seg: 8, lados: 6 }));
        const f1 = bol.clone().lerp(ponta, 0.42).add(V(0, r * 0.3, 0)), f2 = bol.clone().lerp(ponta, 0.7).add(V(0, r * 0.4, 0));
        gs.push(...ossoLongo(bol, f1, r * 0.85), ...ossoLongo(f1, f2, r * 0.8, { ra: 1.1 }));
        gs.push(esferaDef([f2.x, f2.y - r * 0.9, f2.z + r * 0.4], [r * 1.5, r * 1.1, r * 1.8], (p, v) => { if (v.y < 0) p.y *= 0.4; }, 16, 10)); // falange distal (osso do casco)
        gs.push(elipsoide([bol.x, bol.y + r * 0.3, bol.z - r * 1.0], [r * 0.6, r * 0.55, r * 0.45])); // sesamoides
        return gs;
    }
    if (dedos === 2) {
        // bovino: metacarpo/metatarso III+IV fundidos (osso do canhão); dois dígitos de apoio (III e IV) + dois acessórios
        gs.push(...ossoLongo(topoMeta, bol, r * 0.95));
        for (const s of [-1, 1]) {
            const b = bol.clone().add(V(s * r * 0.75, 0, 0)), pt = ponta.clone().add(V(s * r * 1.3, 0, 0));
            const f1 = b.clone().lerp(pt, 0.4).add(V(0, r * 0.2, 0)), f2 = b.clone().lerp(pt, 0.68).add(V(0, r * 0.25, 0));
            gs.push(...ossoLongo(b, f1, r * 0.55), ...ossoLongo(f1, f2, r * 0.5, { ra: 1.1 }));
            gs.push(esferaDef([f2.x + s * r * 0.15, f2.y - r * 0.75, f2.z + r * 0.6], [r * 0.75, r * 0.8, r * 1.5], (p, v) => { if (v.y < 0) p.y *= 0.4; if (v.x * s < 0) p.x *= 0.5; }, 14, 10));
            gs.push(elipsoide([b.x + s * r * 0.5, b.y + r * 1.0, b.z - r * 1.6], [r * 0.35, r * 0.4, r * 0.35])); // dígitos acessórios (II e V)
        }
        return gs;
    }
    // cão e gato: digitígrados, 5 dedos no membro torácico (o I não apoia) e 4 no pélvico
    const n = dedos;
    for (let d = 0; d < n; d++) {
        const polegar = n === 5 && d === 0;
        const k = polegar ? 0 : (d - (n === 5 ? 1 : 0)) / 3 - 0.5; // -0.5..0.5
        const dx = k * r * 3.6;
        const top = topoMeta.clone().add(V(dx * 0.6 + (polegar ? -r * 2 : 0), 0, 0));
        const b = polegar ? top.clone().lerp(bol, 0.45).add(V(-r * 2.2, 0, 0)) : bol.clone().add(V(dx, 0, (0.25 - Math.abs(k)) * r * 2));
        const len = (polegar ? 0.45 : 1 - Math.abs(k) * 0.35);
        gs.push(...ossoLongo(top, b, r * 0.42, { ra: 1.2, rb: 1.2 }));
        const dir = ponta.clone().sub(bol).multiplyScalar(len);
        const f1 = b.clone().add(dir.clone().multiplyScalar(0.45)).add(V(0, r * 0.3, 0)), f2 = b.clone().add(dir.clone().multiplyScalar(0.75)).add(V(0, r * 0.15, 0)), f3 = b.clone().add(dir);
        gs.push(bastao(b, f1, r * 0.33, 6), bastao(f1, f2, r * 0.3, 6), bastao(f2, f3.clone().add(V(0, -r * 0.3, 0)), r * 0.22, 6));
        if (!polegar) gs.push(elipsoide([b.x, b.y - r * 0.1, b.z - r * 0.7], [r * 0.25, r * 0.3, r * 0.25])); // sesamoides
    }
    return gs;
}

/* crânio, mandíbula e dentes da espécie */
function cabeca(sp) {
    const c = sp.cabeca, O = P(c.O), N = P(c.N);
    const eixo = N.clone().sub(O), L = eixo.length();
    const dir = eixo.clone().normalize();
    const lado = V(1, 0, 0);
    const cima = new THREE.Vector3().crossVectors(lado, dir).negate().normalize(); // perpendicular ao eixo, para cima
    if (cima.y < 0) cima.negate();
    const em = (t, dl = 0, dc = 0) => O.clone().addScaledVector(dir, L * t).addScaledVector(lado, dl).addScaledVector(cima, dc);
    const vr = (t) => {
        const n = c.v.length - 1, f = clamp01(t) * n, i = Math.min(Math.floor(f), n - 1);
        return lerp(c.v[i], c.v[i + 1], f - i);
    };
    const lr = (t) => {
        const n = c.l.length - 1, f = clamp01(t) * n, i = Math.min(Math.floor(f), n - 1);
        return lerp(c.l[i], c.l[i + 1], f - i);
    };
    const pts = []; for (let i = 0; i <= 10; i++) pts.push(em(i / 10));
    const cranio = [tuboVar(pts, (t) => vr(t), { achat: (t) => [1, lr(t)], ref: [cima.x, cima.y, cima.z], seg: 40, lados: 22 })];
    cranio.push(elipsoide([O.x, O.y, O.z], [vr(0) * 1.0, vr(0) * 0.95, vr(0) * 0.9], 16, 12)); // occipital arredondado
    const orbs = [];
    for (const s of [-1, 1]) {
        // órbita: margem óssea (aberta atrás nos carnívoros, fechada nos herbívoros)
        const t = c.orb, R = vr(t) * 0.42;
        const centro = em(t, s * vr(t) * lr(t) * 0.88, vr(t) * 0.2);
        const n = V(s * 1, 0.15, c.orbFrente).normalize();
        const g = new THREE.TorusGeometry(R, R * 0.16, 6, 22, c.crista ? Math.PI * 1.6 : Math.PI * 2);
        g.deleteAttribute('uv');
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n));
        g.translate(centro.x, centro.y, centro.z);
        orbs.push(g);
        // arco zigomático
        cranio.push(tuboVar([em(t + 0.12, s * vr(t + 0.12) * lr(t + 0.12) * 0.85, -vr(t) * 0.35), em(t - 0.02, s * vr(t) * lr(t) * 1.02, -vr(t) * 0.45), em(Math.max(0.05, t - 0.22), s * vr(t - 0.2) * lr(t - 0.2) * 0.9, -vr(t) * 0.4)],
            vr(t) * 0.1, { achat: [0.5, 1.6], ref: [1, 0, 0], seg: 14, lados: 8 }));
        // côndilo occipital e processo paracondilar
        cranio.push(elipsoide([O.x + s * vr(0) * 0.35, O.y - vr(0) * 0.65, O.z - vr(0) * 0.25], [vr(0) * 0.18, vr(0) * 0.14, vr(0) * 0.25]));
    }
    cranio.push(...orbs);
    if (c.crista) cranio.push(tuboVar([em(0.02, 0, vr(0.02) * 0.95), em(0.2, 0, vr(0.2) * 1.0), em(0.36, 0, vr(0.36) * 0.85)], vr(0.2) * 0.06, { achat: [1.6, 0.6], ref: [0, 1, 0], seg: 12, lados: 6 }));
    if (c.chifres) for (const s of [-1, 1]) {
        // processo cornual do frontal (núcleo ósseo do chifre)
        const b = em(0.05, s * vr(0.05) * lr(0.05) * 0.85, vr(0.05) * 0.75);
        cranio.push(tuboVar([b, b.clone().add(V(s * 0.07, 0.015, 0.01)), b.clone().add(V(s * 0.12, 0.06, 0.04)), b.clone().add(V(s * 0.125, 0.11, 0.07))], [0.026, 0.022, 0.015, 0.005], { seg: 16, lados: 10 }));
    }
    // abertura nasal: anel na ponta
    cranio.push(new THREE.TorusGeometry(vr(1) * 0.55, vr(1) * 0.1, 6, 16).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir)).translate(N.x, N.y, N.z));

    // mandíbula: dois ramos unidos no queixo (sínfise)
    const mand = [];
    const ang = Math.max(0.12, c.orb - 0.2);
    for (const s of [-1, 1]) {
        const larg = (t) => s * vr(t) * lr(t) * 0.78;
        const queixo = em(0.97, s * vr(1) * 0.25, -vr(1) * 1.05);
        const corpo = [queixo, em(0.7, larg(0.7) * 0.9, -vr(0.7) * 1.1), em(0.45, larg(0.45), -vr(0.45) * 1.15), em(ang, larg(ang) * 1.05, -vr(ang) * 1.3)];
        mand.push(tuboVar(corpo, (t) => vr(0.5) * lerp(0.2, 0.32, t), { achat: [1.2, 0.35], ref: [cima.x, cima.y, cima.z], seg: 26, lados: 10 }));
        // ramo até o côndilo (articulação temporomandibular) e processo coronoide
        const condilo = em(ang - 0.02, larg(ang) * 1.02, -vr(ang) * 0.55);
        mand.push(tuboVar([em(ang, larg(ang) * 1.05, -vr(ang) * 1.3), condilo], [vr(0.5) * 0.35, vr(0.5) * 0.2], { achat: [0.35, 1], ref: [1, 0, 0], seg: 8, lados: 10 }));
        mand.push(tuboVar([em(ang + 0.08, larg(ang + 0.08) * 1.0, -vr(ang) * 1.05), em(ang + 0.1, larg(ang + 0.1) * 0.95, -vr(ang) * 0.2)], [vr(0.5) * 0.28, vr(0.5) * 0.08], { achat: [0.35, 1], ref: [1, 0, 0], seg: 6, lados: 8 }));
        mand.push(elipsoide([condilo.x, condilo.y, condilo.z], [vr(0.5) * 0.25, vr(0.5) * 0.12, vr(0.5) * 0.14]));
    }

    // dentes: arcadas superior e inferior conforme a fórmula dentária da espécie
    const dentes = [];
    const fd = sp.dentes;
    const arcada = (qual) => {
        const f = fd[qual], sup = qual === 'sup';
        const yOff = (t) => (sup ? -vr(t) * 0.92 : -vr(t) * 1.02);
        const tFrente = 0.985, tFim = fd.carnivoro ? Math.max(c.orb + 0.02, 0.38) : c.orb + 0.06;
        const lista = [];
        for (let i = 0; i < f.I; i++) lista.push('I');
        for (let i = 0; i < f.C; i++) lista.push('C');
        const mol = []; for (let i = 0; i < f.P; i++) mol.push('P'); for (let i = 0; i < f.M; i++) mol.push('M');
        const tam = { I: 0.06, C: 0.08, P: 0.11, M: 0.13 };
        // posições ao longo do eixo (t) e para o lado
        const pos = [];
        if (fd.diastema) {
            const [a, b] = fd.diastema; // fração do comprimento: incisivos até a, dentes da bochecha começam em 1 - b
            lista.forEach((k, i) => pos.push([k, tFrente - (i / Math.max(1, lista.length)) * a, i]));
            const ini = 1 - b - 0.02, fim = tFim;
            mol.forEach((k, i) => pos.push([k, ini - (i / Math.max(1, mol.length - 1)) * (ini - fim), i]));
        } else {
            const todos = lista.concat(mol);
            const soma = todos.reduce((s, k) => s + tam[k], 0);
            let acc = 0;
            todos.forEach((k, i) => { pos.push([k, tFrente - (acc + tam[k] / 2) / soma * (tFrente - tFim), i]); acc += tam[k]; });
        }
        for (const [k, t, i] of pos) {
            const ladoX = k === 'I' ? vr(t) * lr(t) * (0.18 + i * 0.22) * 0.8 : vr(t) * lr(t) * (fd.carnivoro ? (sup ? 0.68 : 0.62) : 0.5);
            const base = em(t, ladoX, yOff(t));
            const alt = vr(0.6) * (k === 'C' ? (fd.carnivoro ? 0.75 : 0.25) : k === 'I' ? 0.28 : fd.carnivoro ? 0.4 : 0.55);
            const sentido = sup ? -1 : 1;
            const larg = vr(0.6) * (k === 'I' ? 0.12 : k === 'C' ? 0.17 : fd.carnivoro ? 0.22 : 0.3);
            const ponta = base.clone().addScaledVector(cima, sentido * alt).addScaledVector(dir, k === 'I' && !sup ? larg * 1.2 : 0);
            if (k === 'C' || k === 'I' || (fd.carnivoro && k === 'P')) {
                dentes.push(tuboVar([base.clone().addScaledVector(cima, -sentido * alt * 0.3), base, ponta], [larg, larg, larg * 0.15], { achat: [1, k === 'I' ? 0.6 : 0.8], ref: [dir.x, dir.y, dir.z], seg: 8, lados: 8 }));
            } else {
                // molares (e pré-molares dos herbívoros): colunas largas de superfície oclusal plana
                const g = new THREE.BoxGeometry(larg * (fd.carnivoro ? 1.5 : 1.0), alt * (fd.carnivoro ? 1.3 : 1.0), larg * (fd.carnivoro ? 1.7 : 1.6));
                g.deleteAttribute('uv');
                const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), cima);
                g.applyQuaternion(q);
                const meio = base.clone().addScaledVector(cima, sentido * alt * 0.35);
                g.translate(meio.x, meio.y, meio.z);
                dentes.push(g);
            }
        }
    };
    arcada('sup'); arcada('inf');
    const encefalo = esferaDef([0, 0, 0], [vr(0.1) * 0.72 * lr(0.1), vr(0.1) * 0.7, Math.min(vr(0.1) * 1.3, L * 0.28)], (p, v) => {
        p.multiplyScalar(1 - 0.03 * Math.abs(Math.sin(v.y * 20 + v.z * 9) * Math.sin(v.x * 18)));
        if (Math.abs(v.x) < 0.08 && v.y > 0) p.y *= 0.92; // fissura longitudinal
    }, 40, 30);
    const ce = em(sp.id === 'gato' ? 0.2 : sp.id === 'cao' ? 0.18 : 0.1, 0, vr(0.1) * 0.05);
    encefalo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir));
    encefalo.translate(ce.x, ce.y, ce.z);
    const cerebelo = elipsoide([O.x, O.y + vr(0) * 0.05, O.z + vr(0) * 0.35], [vr(0) * 0.45, vr(0) * 0.35, vr(0) * 0.3]);
    return { cranio, mandibula: mand, dentes, encefalo: [encefalo, cerebelo], eixo: { O, N, dir, cima, vr, lr, em } };
}

/* ======================================================================================
 * Órgãos
 * ====================================================================================== */
function orgaos(sp) {
    const o = {};
    const H = sp.cernelha;
    const z = (zy) => zy[0], y = (zy) => zy[1];
    const e0 = sp.esterno[0], e1 = sp.esterno[1], c = sp.coluna;
    // tórax: entre T1 e o diafragma (inclinado); abdome: do diafragma à pelve
    const zT1 = c.C7[0] - 0.02 * H, zDiaf = lerp(c.Tm[0], c.Tl[0], 0.35);
    const yDors = (zz) => lerp(c.Tm[1], c.Tl[1], clamp01((c.Tm[0] - zz) / (c.Tm[0] - c.Tl[0]))) - sp.rv * 1.4;
    const yVent = (zz) => lerp(y(e0), y(e1), clamp01((z(e0) - zz) / (z(e0) - z(e1))));
    const W = sp.larguraTorax;
    // coração: entre os cotovelos, terço ventral do tórax, desviado para a esquerda
    const zc = lerp(sp.ant.ombro[0], sp.ant.cot[0], 0.5) - 0.06 * H, yc = lerp(yVent(zc), yDors(zc), 0.36);
    const rc = 0.075 * H * (sp.id === 'gato' ? 1.05 : 1);
    o.coracao = [esferaDef([W * 0.08, yc, zc], [rc * 0.82, rc * 1.15, rc * 0.9], (p, v) => { if (v.y < 0) { p.x *= 1 + 0.35 * v.y; p.z *= 1 + 0.35 * v.y; } }, 28, 20,
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0.12)))];
    o.coracao.push(tuboVar([[W * 0.05, yc + rc * 0.9, zc - rc * 0.1], [W * 0.05, yc + rc * 1.6, zc - rc * 0.4], [0, yDors(zc - rc) - sp.rv * 0.3, zc - rc * 1.4], [0, yDors(zc - rc * 3) - sp.rv * 0.4, zc - rc * 4.5]], rc * 0.22, { seg: 24, lados: 10 })); // aorta
    // pulmões (par): ocupam o tórax por cima do coração; lobos caudais grandes
    const zp0 = zT1 - 0.02 * H, zp1 = zDiaf - 0.1 * H;
    const pul = esferaDef([W * 0.46, (yDors((zp0 + zp1) / 2) + yVent((zp0 + zp1) / 2)) / 2 + 0.06 * H, (zp0 + zp1) / 2 - 0.03 * H], [W * 0.52, (yDors(zp1) - yVent(zc)) * 0.6, (zp0 - zp1) * 0.6], (p, v) => {
        if (v.x < 0) p.x *= 0.45;                                // face medial (mediastino)
        p.x -= W * 0.25 * Math.exp(-((v.y + 0.3) ** 2) / 0.15 - ((v.z - 0.35) ** 2) / 0.2) * (v.x < 0.3 ? 1 : 0.4); // impressão cardíaca
        if (v.z > 0.3) { p.y *= 1 - 0.3 * (v.z - 0.3); p.x *= 1 - 0.35 * (v.z - 0.3); } // ápice estreito
        if (v.z < -0.2 && v.y < 0) p.y *= 1 + 0.2 * v.z;          // base apoiada no diafragma (oblíqua)
    }, 36, 26);
    o.pulmoes = par(pul);
    // fígado: logo atrás do diafragma; nos ruminantes fica todo à direita
    const zf = zDiaf - 0.11 * H, yf = lerp(yVent(zf), yDors(zf), 0.45);
    const xf = sp.id === 'bovino' ? -W * 0.45 : -W * 0.08;
    o.figado = [esferaDef([xf, yf, zf], [sp.id === 'bovino' ? W * 0.45 : W * 0.85, 0.11 * H, 0.06 * H], (p, v) => {
        if (v.z > 0) p.z *= 0.5;                                  // face diafragmática convexa, visceral côncava
        p.y += 0.02 * H * Math.sin(v.x * 7) * (v.z < 0 ? 1 : 0.3); // lobos
    }, 34, 24, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0, sp.id === 'bovino' ? -0.5 : 0)))];
    // abdome: referências
    const zAb0 = zDiaf - 0.15 * H, zAb1 = sp.pos.quadril[0] + 0.08 * H;
    const yLomb = lerp(c.Tl[1], c.Ll[1], 0.5) - sp.rv * 1.6;
    const yVentre = (zz) => { const v = sp.ventre; for (let i = 1; i < v.length; i++) if (zz >= v[i][0]) { const t = (zz - v[i - 1][0]) / (v[i][0] - v[i - 1][0]); return lerp(v[i - 1][1], v[i][1], t); } return v[v.length - 1][1]; };
    const meioAb = (zz, f) => lerp(yVentre(zz), yLomb, f);
    // rins: retroperitoneais, ventrais às vértebras lombares (o direito mais cranial)
    const rim = (x, zz, lob) => esferaDef([x, yLomb - 0.035 * H, zz], [0.03 * H, 0.022 * H, 0.05 * H], (p, v) => {
        if (v.x * Math.sign(x) < -0.4) p.x *= 0.7;                // hilo
        if (lob) p.multiplyScalar(1 + 0.08 * Math.abs(Math.sin(v.z * 9) * Math.sin(v.y * 7 + v.x * 5))); // lobulação (bovino)
    }, 24, 18);
    const zr = lerp(c.Tl[0], c.Ll[0], 0.35);
    if (sp.id === 'bovino') o.rins = [rim(-W * 0.22, zr + 0.04 * H, true), rim(-W * 0.06, zr - 0.1 * H, true)]; // esquerdo empurrado para a direita pelo rúmen
    else o.rins = [rim(W * 0.22, zr - 0.03 * H, false), rim(-W * 0.22, zr + 0.03 * H, false)];
    const rnd = aleatorio(sp.id.length * 911 + 7);
    const novelo = (c0, tam, n, r, passos = 70) => {
        const pts = [];
        let p = V(...c0), d = V(0.3, -0.2, -1).normalize();
        for (let i = 0; i < passos; i++) {
            d.add(V((rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.2)).normalize();
            const prox = p.clone().addScaledVector(d, tam[0] * 0.35);
            const rel = prox.clone().sub(V(...c0));
            if (Math.abs(rel.x) > tam[0] || Math.abs(rel.y) > tam[1] || Math.abs(rel.z) > tam[2]) { d.copy(V(...c0).sub(p).normalize()); }
            p = p.clone().addScaledVector(d, tam[0] * 0.35);
            pts.push(p);
        }
        return tuboVar(pts, r, { seg: passos * 3, lados: 8 });
    };
    const zM = (zAb0 + zAb1) / 2;
    if (sp.id === 'bovino') {
        // estômago de quatro compartimentos: rúmen, retículo, omaso e abomaso
        o.rumen = [esferaDef([W * 0.35, meioAb(zM + 0.05 * H, 0.5), zM + 0.06 * H], [W * 0.75, 0.24 * H, 0.33 * H], (p, v) => {
            p.multiplyScalar(1 - 0.12 * Math.exp(-((v.y) ** 2) / 0.02) * (Math.abs(v.z) < 0.85 ? 1 : 0)); // sulco longitudinal (sacos dorsal e ventral)
            p.multiplyScalar(1 - 0.1 * Math.exp(-((v.z + 0.75) ** 2) / 0.02));                              // sulco caudal (sacos cegos)
            if (v.x < 0) p.x *= 0.55;
        }, 40, 30)];
        o.reticulo = [esferaDef([W * 0.05, yVent(zDiaf) + 0.13 * H, zDiaf - 0.02 * H], [W * 0.38, 0.1 * H, 0.08 * H], (p, v) => { p.multiplyScalar(1 + 0.03 * Math.abs(Math.sin(v.x * 25) * Math.sin(v.y * 25))); }, 28, 20)];
        o.omaso = [esferaDef([-W * 0.42, yVent(zDiaf) + 0.2 * H, zDiaf - 0.12 * H], [W * 0.26, 0.1 * H, 0.09 * H], (p, v) => { p.multiplyScalar(1 + 0.04 * Math.abs(Math.sin(v.y * 14 + v.z * 3))); }, 28, 20)];
        o.abomaso = [tuboVar([[-W * 0.05, yVent(zDiaf) + 0.08 * H, zDiaf - 0.12 * H], [-W * 0.3, yVentre(zM) + 0.07 * H, zM + 0.12 * H], [-W * 0.5, yVentre(zM) + 0.1 * H, zM - 0.02 * H], [-W * 0.55, meioAb(zM, 0.45), zM - 0.05 * H]],
            [0.07 * H, 0.085 * H, 0.06 * H, 0.03 * H], { seg: 40, lados: 16 })];
        o['intestino-delgado'] = [novelo([-W * 0.5, meioAb(zM - 0.12 * H, 0.35), zM - 0.12 * H], [W * 0.25, 0.1 * H, 0.14 * H], 1, 0.016 * H, 110)];
        o.ceco = [tuboVar([[-W * 0.4, meioAb(zAb1, 0.6), zAb1 + 0.1 * H], [-W * 0.4, meioAb(zAb1, 0.6), zAb1 - 0.02 * H], [-W * 0.35, meioAb(zAb1, 0.55), zAb1 - 0.12 * H]], [0.035 * H, 0.04 * H, 0.025 * H], { seg: 16, lados: 12 })];
        // cólon espiral (alça espiral do cólon ascendente: voltas centrípetas e centrífugas num disco)
        const esp = [], cx = -W * 0.32, cy = meioAb(zM - 0.06 * H, 0.62), cz = zM - 0.06 * H;
        for (let i = 0; i <= 240; i++) {
            const u = i / 240, ida = u < 0.5, k = ida ? u / 0.5 : (u - 0.5) / 0.5;
            const rr = (ida ? lerp(0.13, 0.025, k) : lerp(0.035, 0.135, k)) * H;
            const a = (ida ? k : 1 - k) * Math.PI * 2 * 2 + (ida ? 0 : 0.5);
            esp.push(V(cx + (ida ? -0.01 : 0.012) * H, cy + Math.cos(a) * rr * 0.75, cz + Math.sin(a) * rr));
        }
        o.colon = [tuboVar(esp, 0.011 * H, { seg: 480, lados: 8 }), tuboVar([[-W * 0.2, yLomb - 0.05 * H, zAb1 + 0.05 * H], [0, yLomb - 0.04 * H, zAb1 - 0.05 * H], [0, yLomb - 0.03 * H, c.Se[0] + 0.02 * H]], 0.018 * H, { seg: 20, lados: 10 })];
        o.baco = [esferaDef([W * 0.62, meioAb(zDiaf - 0.05 * H, 0.75), zDiaf - 0.05 * H], [0.015 * H, 0.17 * H, 0.07 * H], null, 18, 14, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, 0, -0.25)))];
    } else {
        // estômago simples (unicavitário): à esquerda, logo atrás do fígado
        const ze = zDiaf - 0.16 * H, ye = lerp(yVent(ze), yDors(ze), 0.55);
        const k = sp.id === 'cavalo' ? 0.6 : 1; // estômago do cavalo é pequeno para o tamanho do animal
        o.estomago = [tuboVar([[W * 0.25 * k, ye + 0.08 * H * k, ze + 0.06 * H], [W * 0.55 * k, ye + 0.02 * H, ze - 0.02 * H], [W * 0.4 * k, ye - 0.08 * H * k, ze - 0.06 * H], [0, ye - 0.1 * H * k, ze - 0.04 * H], [-W * 0.25 * k, ye - 0.05 * H * k, ze + 0.0]],
            [0.05 * H * k, 0.085 * H * k, 0.075 * H * k, 0.05 * H * k, 0.025 * H * k], { seg: 40, lados: 16 })];
        o.estomago.push(tuboVar([[W * 0.1, yDors(zDiaf + 0.05 * H) - 0.02 * H, zDiaf + 0.1 * H], [W * 0.2 * k, ye + 0.09 * H * k, ze + 0.07 * H]], 0.012 * H, { seg: 10, lados: 8 })); // esôfago
        o['intestino-delgado'] = [novelo([W * 0.0, meioAb(zM, 0.42), zM], [W * 0.45, 0.11 * H, 0.15 * H], 1, (sp.id === 'cavalo' ? 0.022 : 0.016) * H, 130)];
        if (sp.id === 'cavalo') {
            // ceco enorme (em vírgula) à direita, da fossa paralombar até o assoalho; cólon maior em ferradura dupla
            o.ceco = [tuboVar([[-W * 0.55, yLomb - 0.08 * H, zAb1 + 0.12 * H], [-W * 0.62, meioAb(zAb1, 0.5), zAb1 + 0.25 * H], [-W * 0.45, yVentre(zM) + 0.12 * H, zM + 0.15 * H], [-W * 0.2, yVentre(zM + 0.15 * H) + 0.06 * H, zM + 0.32 * H]],
                [0.1 * H, 0.09 * H, 0.06 * H, 0.025 * H], { seg: 40, lados: 16 })];
            const yv = yVentre(zM) + 0.06 * H, yd = yv + 0.13 * H;
            o.colon = [tuboVar([[-W * 0.4, yv, zAb1 + 0.05 * H], [-W * 0.35, yv, zDiaf - 0.12 * H], [W * 0.35, yv, zDiaf - 0.12 * H], [W * 0.45, yv, zAb1 + 0.05 * H],
                [W * 0.45, yd, zAb1 + 0.12 * H], [W * 0.3, yd, zDiaf - 0.15 * H], [-W * 0.35, yd, zDiaf - 0.18 * H], [-W * 0.3, yd + 0.05 * H, zM]],
                [0.06 * H, 0.07 * H, 0.06 * H, 0.055 * H, 0.04 * H, 0.06 * H, 0.08 * H, 0.06 * H], { seg: 120, lados: 14, mod: (t, a) => 1 + 0.07 * Math.max(0, Math.sin(t * 160)) })];
            o.colon.push(novelo([W * 0.3, meioAb(zAb1, 0.55), zAb1 + 0.05 * H], [W * 0.25, 0.06 * H, 0.1 * H], 1, 0.022 * H, 50)); // cólon menor
        } else {
            // carnívoros: ceco curto em espiral, cólon simples (ascendente, transverso, descendente)
            o.ceco = [tuboVar([[-W * 0.3, meioAb(zM, 0.55), zM], [-W * 0.38, meioAb(zM, 0.5), zM - 0.03 * H], [-W * 0.3, meioAb(zM, 0.45), zM - 0.05 * H], [-W * 0.24, meioAb(zM, 0.5), zM - 0.03 * H]], 0.014 * H, { seg: 16, lados: 8 })];
            o.colon = [tuboVar([[-W * 0.28, meioAb(zM, 0.55), zM], [-W * 0.3, meioAb(zM, 0.75), zAb0 - 0.02 * H], [W * 0.3, meioAb(zM, 0.75), zAb0 - 0.02 * H], [W * 0.28, meioAb(zM, 0.65), zAb1], [0, yLomb - 0.03 * H, c.Se[0] + 0.05 * H]], 0.022 * H, { seg: 50, lados: 10 })];
        }
        o.baco = [esferaDef([W * 0.62, lerp(yVent(ze), yDors(ze), 0.45), ze - 0.06 * H], [0.014 * H, (sp.id === 'cavalo' ? 0.15 : 0.12) * H, 0.035 * H], null, 18, 14, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6, 0, 0.3)))];
    }
    return o;
}

/* ======================================================================================
 * Pele (silhueta translúcida)
 * ====================================================================================== */
function pele(sp, cab) {
    const gs = [];
    // tronco: seções elípticas entre o dorso e o ventre
    const cent = [], raios = [], razao = [];
    sp.dorso.forEach(([z, yt], i) => {
        const yb = sp.ventre[i][1];
        cent.push(V(0, (yt + yb) / 2, z));
        raios.push((yt - yb) / 2);
        razao.push(sp.largura[i] / ((yt - yb) / 2));
    });
    gs.push(tuboVar(cent, raios, { achat: (t) => { const n = razao.length - 1, f = t * n, i = Math.min(Math.floor(f), n - 1); return [1, lerp(razao[i], razao[i + 1], f - i)]; }, ref: [0, 1, 0], seg: 40, lados: 28 }));
    // pescoço e cabeça
    const { O, N, em, vr, lr } = cab.eixo;
    const base = cent[0].clone().add(V(0, raios[0] * 0.2, -sp.cernelha * 0.02));
    gs.push(tuboVar([base, base.clone().lerp(O, 0.5).add(V(0, sp.cernelha * 0.02, 0)), em(0.08, 0, -vr(0.08) * 0.2)], sp.pescoco.r, { achat: [1, 0.75], ref: [0, 1, 0], seg: 20, lados: 20 }));
    const pts = []; for (let i = 0; i <= 10; i++) pts.push(em(i / 10, 0, -vr(i / 10) * 0.25));
    gs.push(tuboVar(pts, (t) => vr(t) * 1.45 + sp.cernelha * 0.005, { achat: (t) => [1, Math.min(1.2, lr(t) * 0.85)], ref: [0, 1, 0], seg: 30, lados: 20 }));
    // orelhas
    for (const s of [-1, 1]) {
        const b = em(0.03, s * vr(0.03) * lr(0.03) * 0.9, vr(0.03) * 0.9);
        const tamanho = { caida: 0.11, pontuda: 0.12, lateral: 0.13 }[sp.orelha] * sp.cernelha * (sp.id === 'gato' ? 0.55 : sp.id === 'cavalo' ? 0.75 : 1);
        const dirO = sp.orelha === 'caida' ? V(s * 0.5, -0.6, 0.3) : sp.orelha === 'lateral' ? V(s * 1, 0.1, -0.1) : V(s * 0.25, 1, -0.1);
        gs.push(tuboVar([b, b.clone().addScaledVector(dirO.normalize(), tamanho)], [tamanho * 0.32, tamanho * 0.04], { achat: [0.25, 1], ref: [sp.orelha === 'lateral' ? 0 : 1, sp.orelha === 'lateral' ? 1 : 0, 0], seg: 6, lados: 10 }));
    }
    // membros
    for (const [m, ehAnt] of [[sp.ant, true], [sp.pos, false]]) {
        const pts = ehAnt ? [m.esc, m.ombro, m.cot, m.carpo, m.bol, m.ponta] : [m.coxal, m.quadril, m.joelho, m.jarrete, m.bol, m.ponta];
        const r = sp.perna;
        const rs = ehAnt ? [r * 2.4, r * 2.2, r * 1.5, r * 0.85, r * 0.75, r * 0.6] : [r * 2.8, r * 2.6, r * 1.6, r * 0.9, r * 0.75, r * 0.6];
        const ps = pts.map((p, i) => P(p, m.x * (i < 2 ? 0.75 : 1)));
        ps[ps.length - 1].y = Math.max(ps[ps.length - 1].y, r * 0.5);
        gs.push(...par(tuboVar(ps, rs, { seg: 40, lados: 14 })));
        if (sp.casco) {
            // casco (tegumento queratinizado do dígito)
            const b = P(m.bol, m.x), pt = P(m.ponta, m.x);
            const meio = b.clone().lerp(pt, 0.72);
            const n = sp.ant.dedos === 2 ? [-1, 1] : [0];
            for (const s of n) gs.push(...par(esferaDef([meio.x + s * sp.r * 1.2, sp.r * 1.4, meio.z + sp.r * 0.5], [sp.r * (n.length > 1 ? 1.1 : 2.1), sp.r * 1.5, sp.r * 2.3], (p, v) => { if (v.y < -0.3) p.y = -sp.r * 1.4 * 0.95; if (v.z > 0) p.y -= v.z * sp.r * 0.6; }, 18, 12)));
        }
    }
    // cauda
    gs.push(tuboVar(sp.cauda.map((p) => P(p)), (t) => sp.rv * lerp(sp.id === 'gato' || sp.id === 'cao' ? 2.2 : 1.8, sp.id === 'cavalo' ? 3 : 0.8, t), { seg: 30, lados: 12 }));
    return gs;
}

/* ======================================================================================
 * Montagem
 * ====================================================================================== */
export const PECAS = ['pele', 'cranio', 'mandibula', 'dentes', 'vert-cervicais', 'vert-toracicas', 'vert-lombares', 'sacro', 'vert-caudais', 'costelas', 'esterno',
    'escapula', 'umero', 'radio-ulna', 'mao', 'pelve', 'femur', 'tibia-fibula', 'pe', 'encefalo', 'coracao', 'pulmoes', 'figado', 'rins', 'baco', 'intestino-delgado', 'ceco', 'colon',
    'estomago', 'rumen', 'reticulo', 'omaso', 'abomaso'];

export function construirAnimais(geos) {
    for (const sp of Object.values(PARAMETROS)) {
        const col = coluna(sp);
        const cab = cabeca(sp);
        const cos = costelas(sp, col.posT);
        const g = {
            cranio: cab.cranio, mandibula: cab.mandibula, dentes: par(cab.dentes.filter(Boolean)), encefalo: cab.encefalo,
            'vert-cervicais': col.C, 'vert-toracicas': col.T, 'vert-lombares': col.L, sacro: col.S, 'vert-caudais': col.Cd,
            costelas: cos.costelas, esterno: cos.esterno,
            ...membroToracico(sp), ...membroPelvico(sp), ...orgaos(sp),
            pele: pele(sp, cab),
        };
        for (const [k, v] of Object.entries(g)) geos[`${sp.id}-${k}`] = v;
    }
}