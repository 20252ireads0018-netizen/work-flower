/*
 * Engenharia mecânica: catálogo de peças, materiais e geometria paramétrica.
 * Unidades: mm, N, MPa (N/mm²), g/cm³. Peças de revolução têm o eixo no Z local.
 * Valores de materiais são típicos de catálogo/livros-texto (ver Shigley/Budynas, apêndice de propriedades;
 * Norton, Projeto de Máquinas; Melconian, Elementos de Máquinas) e servem para estimativas didáticas.
 */
import * as THREE from 'three';

export const MATERIAIS = {
    aco: { nome: 'Aço SAE 1045', densidade: 7.85, E: 205000, G: 80000, Sy: 310, Sut: 565, cor: 0x9aa3ad, metal: 0.9, rug: 0.32 },
    inox: { nome: 'Aço inox AISI 304', densidade: 8.00, E: 193000, G: 77000, Sy: 215, Sut: 505, cor: 0xc4cbd3, metal: 0.9, rug: 0.25 },
    acoMola: { nome: 'Aço-mola (corda de piano)', densidade: 7.85, E: 207000, G: 81700, Sy: 1500, Sut: 2000, cor: 0x5d6570, metal: 0.85, rug: 0.35 },
    ferro: { nome: 'Ferro fundido cinzento', densidade: 7.20, E: 100000, G: 40000, Sy: 150, Sut: 214, cor: 0x60656c, metal: 0.6, rug: 0.6 },
    aluminio: { nome: 'Alumínio 6061-T6', densidade: 2.70, E: 69000, G: 26000, Sy: 276, Sut: 310, cor: 0xd3dae2, metal: 0.85, rug: 0.28 },
    latao: { nome: 'Latão C36000', densidade: 8.50, E: 97000, G: 37000, Sy: 125, Sut: 340, cor: 0xd0a648, metal: 0.92, rug: 0.3 },
    bronze: { nome: 'Bronze fosforoso', densidade: 8.80, E: 110000, G: 41000, Sy: 150, Sut: 300, cor: 0xb0763a, metal: 0.9, rug: 0.35 },
    polimero: { nome: 'Poliacetal (POM)', densidade: 1.41, E: 2800, G: 1000, Sy: 65, Sut: 70, cor: 0x3b6ea8, metal: 0.0, rug: 0.55 },
    nylon: { nome: 'Náilon 6.6', densidade: 1.14, E: 2800, G: 1050, Sy: 60, Sut: 80, cor: 0xe9e4d4, metal: 0.0, rug: 0.6 },
    borracha: { nome: 'Borracha (correia)', densidade: 1.20, E: 50, G: 17, Sy: 15, Sut: 20, cor: 0x26282e, metal: 0.0, rug: 0.85 },
};

export const CATEGORIAS = [
    ['eixos', 'Eixos e apoios'],
    ['transmissao', 'Transmissão'],
    ['mecanismos', 'Mecanismos'],
    ['estrutura', 'Estrutura'],
    ['fixacao', 'Fixação'],
];

// parâmetro: { k, r (rótulo), v (padrão), min, un, int?, op?: [[valor, rótulo]], esc? (escala com Aumentar/Reduzir) }
const P = (k, r, v, min, un = 'mm', extra = {}) => ({ k, r, v, min, un, esc: un === 'mm', ...extra });
const N = (k, r, v, min, max) => ({ k, r, v, min, max, un: '', int: true, esc: false });

const PI = Math.PI;
export const fmt = (n, casas = 1) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: casas });

/* ---------------- geometria auxiliar ---------------- */
function circulo(r, x = 0, y = 0) {
    const p = new THREE.Path();
    p.absarc(x, y, r, 0, PI * 2, true);
    return p;
}
function extrudar(shape, prof, centralizar = true) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: prof, bevelEnabled: false, curveSegments: 36 });
    if (centralizar) g.translate(0, 0, -prof / 2);
    g.computeVertexNormals();
    return g;
}
function areaShape(shape) {
    const pts = shape.extractPoints(36);
    let a = Math.abs(THREE.ShapeUtils.area(pts.shape));
    for (const h of pts.holes) a -= Math.abs(THREE.ShapeUtils.area(h));
    return a;
}
function anel(re, ri) {
    const s = new THREE.Shape();
    s.absarc(0, 0, re, 0, PI * 2, false);
    if (ri > 0 && ri < re) s.holes.push(circulo(ri));
    return s;
}
function cil(r, h, z = 0, x = 0, y = 0, seg = 40) {
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    g.rotateX(PI / 2);
    g.translate(x, y, z);
    return g;
}
function caixa(w, h, d, x = 0, y = 0, z = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    return g;
}
function poligono(pts, furos = []) {
    const s = new THREE.Shape();
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    furos.forEach((f) => s.holes.push(f));
    return s;
}
/** Sólido de revolução a partir de um perfil fechado [[r, z]…]; volume por Pappus. */
function torneado(pts) {
    const v2 = pts.map(([r, z]) => new THREE.Vector2(r, z));
    v2.push(v2[0].clone());
    const g = new THREE.LatheGeometry(v2, 56);
    g.rotateX(PI / 2);
    let A = 0, Cr = 0;
    for (let i = 0; i < pts.length; i++) {
        const [r1, z1] = pts[i], [r2, z2] = pts[(i + 1) % pts.length];
        const x = r1 * z2 - r2 * z1;
        A += x;
        Cr += (r1 + r2) * x;
    }
    A /= 2;
    Cr /= 6 * A;
    return { geo: g, volume: 2 * PI * Math.abs(Cr) * Math.abs(A) };
}
function perfilPolar(fr, n, furo = 0) {
    const s = new THREE.Shape();
    for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2, r = fr(a);
        if (i) s.lineTo(r * Math.cos(a), r * Math.sin(a)); else s.moveTo(r * Math.cos(a), r * Math.sin(a));
    }
    s.closePath();
    if (furo > 0) s.holes.push(circulo(furo / 2));
    return s;
}
class Helice extends THREE.Curve {
    constructor(R, passo, voltas, z0 = 0, fase = 0) { super(); Object.assign(this, { R, passo, voltas, z0, fase }); }
    getPoint(t, alvo = new THREE.Vector3()) {
        const a = this.fase + t * this.voltas * PI * 2;
        return alvo.set(this.R * Math.cos(a), this.R * Math.sin(a), this.z0 + t * this.voltas * this.passo);
    }
}

export function perfilEngrenagem(m, z, furo) {
    const ra = (m * (z + 2)) / 2;
    const rf = Math.max((m * (z - 2.5)) / 2, m);
    const passo = (PI * 2) / z;
    const s = new THREE.Shape();
    for (let i = 0; i < z; i++) {
        const t = i * passo;
        [[rf, t - 0.30 * passo], [ra, t - 0.13 * passo], [ra, t + 0.13 * passo], [rf, t + 0.30 * passo]].forEach(([r, a], j) => {
            const x = r * Math.cos(a), y = r * Math.sin(a);
            if (i === 0 && j === 0) s.moveTo(x, y); else s.lineTo(x, y);
        });
        s.absarc(0, 0, rf, t + 0.30 * passo, t + 0.70 * passo, false);
    }
    s.closePath();
    if (furo > 0 && furo / 2 < rf - 1) s.holes.push(circulo(furo / 2));
    return s;
}
function hexagono(s, furo = 0) {
    const R = s / Math.sqrt(3);
    const pts = [];
    for (let i = 0; i < 6; i++) { const a = (PI / 3) * i + PI / 6; pts.push([R * Math.cos(a), R * Math.sin(a)]); }
    return poligono(pts, furo > 0 && furo / 2 < s / 2 - 0.5 ? [circulo(furo / 2)] : []);
}

/** Raio polar do came (mm) na direção phi (rad, referencial do came). Máximo em phi = 0. */
export function camRaio(p, phi) {
    const rb = p.rb, h = p.h;
    if (Math.round(p.perfil) === 0) {
        const e = h / 2, R = rb + e;
        return e * Math.cos(phi) + Math.sqrt(R * R - e * e * Math.sin(phi) ** 2);
    }
    const a = Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi)));
    const beta = THREE.MathUtils.degToRad(110);
    const u = a / beta;
    if (u >= 1) return rb;
    const x = 1 - u;
    return rb + h * (x - Math.sin(2 * PI * x) / (2 * PI));
}

/** Propriedades da seção da viga em relação ao eixo horizontal que passa pelo centroide. */
export function secaoViga(p) {
    const { h, b, tw, tf } = p;
    const perfil = Math.round(p.perfil);
    if (perfil === 2) { // cantoneira L: aba vertical h × tw, aba horizontal (b − tw) × tf
        const A1 = tw * h, A2 = (b - tw) * tf;
        const yb = (A1 * h / 2 + A2 * tf / 2) / (A1 + A2);
        const I = tw * h ** 3 / 12 + A1 * (h / 2 - yb) ** 2 + (b - tw) * tf ** 3 / 12 + A2 * (tf / 2 - yb) ** 2;
        return { A: A1 + A2, I, c: Math.max(yb, h - yb), yb };
    }
    const hi = Math.max(h - 2 * tf, 0);
    const I = (b * h ** 3 - (b - tw) * hi ** 3) / 12; // I e U têm a mesma inércia em torno do eixo de flexão
    return { A: b * h - (b - tw) * hi, I, c: h / 2, yb: h / 2 };
}

export function propsMola(p, mat) {
    const G = (MATERIAIS[mat] || MATERIAIS.acoMola).G;
    const k = (G * p.d ** 4) / (8 * p.D ** 3 * Math.max(1, p.n)); // N/mm
    return { k, C: p.D / p.d };
}

export const passoRoda = (p) => p.passo / (2 * Math.sin(PI / Math.max(6, p.z)));

/* ---------------- catálogo ---------------- */
// cin: 'rot' gira em torno do Z local · 'linX' translada em X (cremalheira) · 'linZ' translada em Z · 'fixo' · 'conector'
export const TIPOS = {
    eixo: {
        nome: 'Eixo', cat: 'eixos', mat: 'aco', cin: 'rot', eixo: true,
        params: [P('d', 'Ø', 12, 1), P('L', 'Comprimento', 100, 2)],
        cil: (p) => ({ r: p.d / 2, z0: -p.L / 2, z1: p.L / 2 }),
        construir: (p) => ({
            partes: [{ geo: cil(p.d / 2, p.L), grupo: 'rotor' }],
            volume: PI * (p.d / 2) ** 2 * p.L,
            descricao: `Ø${fmt(p.d)} × ${fmt(p.L)}`,
        }),
    },
    mancal: {
        nome: 'Mancal', cat: 'eixos', mat: 'ferro', cin: 'fixo', apoio: true,
        params: [P('d', 'Ø furo', 12, 2), P('H', 'Altura do centro', 70, 10), P('L', 'Comprimento da base', 60, 10), P('B', 'Largura', 14, 4)],
        furo: (p) => p.d,
        construir: (p) => {
            const re = p.d / 2 + Math.max(6, p.d * 0.45);
            const hb = Math.max(6, Math.min(p.H * 0.18, 14));
            const H = Math.max(p.H, re + hb + 2);
            const L = Math.max(p.L, re * 2.2);
            const topo = -re + (re - p.d / 2) * 0.5;
            const alt = topo - (-H + hb);
            const larg = re * 1.5;
            const sh = anel(re, p.d / 2);
            const partes = [
                { geo: extrudar(sh, p.B), grupo: 'fixo' },
                { geo: caixa(larg, alt, p.B, 0, -H + hb + alt / 2, 0), grupo: 'fixo' },
                { geo: caixa(L, hb, p.B * 1.4, 0, -H + hb / 2, 0), grupo: 'fixo' },
            ];
            return {
                partes,
                volume: areaShape(sh) * p.B + larg * alt * p.B + L * hb * p.B * 1.4,
                descricao: `furo Ø${fmt(p.d)} · centro a ${fmt(H)} da base`,
            };
        },
    },
    rolamento: {
        nome: 'Rolamento', cat: 'eixos', mat: 'aco', cin: 'fixo', apoio: true,
        params: [P('d', 'Ø interno', 12, 2), P('D', 'Ø externo', 32, 4), P('B', 'Largura', 10, 1)],
        furo: (p) => p.d,
        cil: (p) => ({ r: Math.max(p.D, p.d + 4) / 2, z0: -p.B / 2, z1: p.B / 2 }),
        construir: (p) => {
            const D = Math.max(p.D, p.d + 4);
            const parede = (D - p.d) * 0.22;
            const ext = anel(D / 2, D / 2 - parede);
            const int = anel(p.d / 2 + parede, p.d / 2);
            const partes = [{ geo: extrudar(ext, p.B), grupo: 'fixo' }, { geo: extrudar(int, p.B), grupo: 'fixo' }];
            const rEsfera = Math.min(((D - p.d) / 2 - 2 * parede) / 2 + parede * 0.35, (p.B / 2) * 0.95);
            const rCentro = (D / 2 + p.d / 2) / 2;
            const n = Math.max(6, Math.floor((2 * PI * rCentro) / (rEsfera * 2.6)));
            for (let i = 0; i < n; i++) {
                const a = (i / n) * PI * 2;
                const e = new THREE.SphereGeometry(rEsfera, 14, 10);
                e.translate(rCentro * Math.cos(a), rCentro * Math.sin(a), 0);
                partes.push({ geo: e, grupo: 'fixo' });
            }
            return {
                partes,
                volume: (areaShape(ext) + areaShape(int)) * p.B + n * (4 / 3) * PI * rEsfera ** 3,
                descricao: `${fmt(p.d)} × ${fmt(D)} × ${fmt(p.B)}`,
            };
        },
    },
    acoplamento: {
        nome: 'Acoplamento', cat: 'eixos', mat: 'aco', cin: 'rot',
        params: [P('d', 'Ø furo', 12, 2), P('D', 'Ø externo', 32, 4), P('L', 'Comprimento', 40, 4)],
        furo: (p) => p.d,
        cil: (p) => ({ r: p.D / 2, z0: -p.L / 2, z1: p.L / 2 }),
        construir: (p) => {
            const D = Math.max(p.D, p.d + 4);
            const sh = anel(D / 2, p.d / 2);
            const partes = [{ geo: extrudar(sh, p.L), grupo: 'rotor' }];
            [-1, 1].forEach((s) => {
                const g = new THREE.CylinderGeometry(D * 0.08, D * 0.08, D * 0.18, 12);
                g.translate(0, D / 2 + D * 0.03, s * p.L / 4);
                partes.push({ geo: g, grupo: 'rotor' });
            });
            return { partes, volume: areaShape(sh) * p.L, descricao: `rígido · furo Ø${fmt(p.d)} · Ø${fmt(D)} × ${fmt(p.L)}` };
        },
    },
    pino: {
        nome: 'Pino', cat: 'eixos', mat: 'aco', cin: 'fixo', fixador: true,
        params: [P('d', 'Ø', 6, 1), P('L', 'Comprimento', 30, 2)],
        cil: (p) => ({ r: p.d / 2, z0: -p.L / 2, z1: p.L / 2 }),
        construir: (p) => {
            const c = Math.min(p.d * 0.15, p.L * 0.1);
            const t = torneado([[0, -p.L / 2], [p.d / 2 - c, -p.L / 2], [p.d / 2, -p.L / 2 + c], [p.d / 2, p.L / 2 - c], [p.d / 2 - c, p.L / 2], [0, p.L / 2]]);
            return { partes: [{ geo: t.geo, grupo: 'fixo' }], volume: t.volume, descricao: `Ø${fmt(p.d)} × ${fmt(p.L)}` };
        },
    },
    suporte: {
        nome: 'Suporte / base', cat: 'eixos', mat: 'ferro', cin: 'fixo',
        params: [P('L', 'Comprimento (X)', 120, 2), P('H', 'Altura (Y)', 40, 2), P('B', 'Profundidade (Z)', 60, 2)],
        construir: (p) => ({
            partes: [{ geo: caixa(p.L, p.H, p.B), grupo: 'fixo' }],
            volume: p.L * p.H * p.B,
            descricao: `${fmt(p.L)} × ${fmt(p.H)} × ${fmt(p.B)}`,
        }),
    },

    engrenagem: {
        nome: 'Engrenagem reta', cat: 'transmissao', mat: 'aco', cin: 'rot', engrenagem: true,
        params: [P('m', 'Módulo m', 2, 0.5, 'mm', { passo: 0.25 }), N('z', 'Dentes z', 20, 8, 300), P('b', 'Largura', 12, 1), P('furo', 'Ø furo', 12, 0)],
        raio: (p) => (p.m * p.z) / 2,
        furo: (p) => p.furo,
        cil: (p) => ({ r: (p.m * p.z) / 2, z0: -p.b / 2, z1: p.b / 2 }),
        construir: (p) => {
            const z = Math.round(p.z);
            const sh = perfilEngrenagem(p.m, z, p.furo);
            return {
                partes: [{ geo: extrudar(sh, p.b), grupo: 'rotor' }],
                volume: areaShape(sh) * p.b,
                descricao: `m${fmt(p.m)} · z${z} · Øp ${fmt(p.m * z)} · Øe ${fmt(p.m * (z + 2))}`,
            };
        },
    },
    conica: {
        nome: 'Engrenagem cônica', cat: 'transmissao', mat: 'aco', cin: 'rot', engrenagem: true,
        params: [P('m', 'Módulo m', 2, 0.5, 'mm', { passo: 0.25 }), N('z', 'Dentes z', 20, 8, 200), N('zPar', 'Dentes do par', 20, 8, 200), P('b', 'Largura da face', 10, 1), P('furo', 'Ø furo', 12, 0)],
        raio: (p) => (p.m * p.z) / 2,
        furo: (p) => p.furo,
        apice: (p) => (p.m * p.zPar) / 2, // distância do plano primitivo ao ápice (eixos a 90°)
        construir: (p) => {
            const z = Math.round(p.z);
            const Ha = (p.m * p.zPar) / 2;
            const delta = Math.atan(p.z / p.zPar);
            const bz = Math.min(p.b * Math.cos(delta), Ha * 0.6);
            const sh = perfilEngrenagem(p.m, z, p.furo);
            const g = new THREE.ExtrudeGeometry(sh, { depth: bz, bevelEnabled: false, curveSegments: 24, steps: 4 });
            const pos = g.getAttribute('position');
            for (let i = 0; i < pos.count; i++) {
                const k = 1 - pos.getZ(i) / Ha;
                const x = pos.getX(i), y = pos.getY(i);
                const rx = Math.hypot(x, y);
                // o furo continua cilíndrico; o resto converge para o ápice
                const s = rx <= p.furo / 2 + 0.01 ? 1 : k;
                pos.setXYZ(i, x * s, y * s, pos.getZ(i));
            }
            g.computeVertexNormals();
            const A = areaShape(sh);
            const vol = A * (bz - bz ** 2 / Ha + bz ** 3 / (3 * Ha ** 2));
            return {
                partes: [{ geo: g, grupo: 'rotor' }],
                volume: vol,
                descricao: `m${fmt(p.m)} · z${z} · δ = ${fmt(THREE.MathUtils.radToDeg(delta))}° · i par ${fmt(p.zPar / p.z, 2)}`,
            };
        },
    },
    cremalheira: {
        nome: 'Cremalheira', cat: 'transmissao', mat: 'aco', cin: 'linX', engrenagem: true,
        params: [P('m', 'Módulo m', 2, 0.5, 'mm', { passo: 0.25 }), P('L', 'Comprimento', 300, 20), P('b', 'Largura', 16, 2), P('H', 'Altura abaixo da linha primitiva', 20, 4)],
        construir: (p) => {
            const passo = PI * p.m, t20 = Math.tan(THREE.MathUtils.degToRad(20));
            const n = Math.max(2, Math.floor(p.L / passo));
            const L = n * passo;
            const raiz = -1.25 * p.m;
            const pts = [[-L / 2, -p.H], [L / 2, -p.H], [L / 2, raiz]];
            for (let i = n - 1; i >= 0; i--) {
                const x = -L / 2 + (i + 0.5) * passo;
                const wr = passo / 4 + 1.25 * p.m * t20, wt = Math.max(passo / 4 - p.m * t20, 0.1);
                pts.push([x + wr, raiz], [x + wt, p.m], [x - wt, p.m], [x - wr, raiz]);
            }
            pts.push([-L / 2, raiz]);
            const sh = poligono(pts);
            return {
                partes: [{ geo: extrudar(sh, p.b), grupo: 'movel' }],
                volume: areaShape(sh) * p.b,
                descricao: `m${fmt(p.m)} · ${n} dentes · passo ${fmt(passo, 2)} · ${fmt(L)} mm`,
            };
        },
    },
    semfim: {
        nome: 'Rosca sem-fim', cat: 'transmissao', mat: 'aco', cin: 'rot', engrenagem: true,
        params: [P('m', 'Módulo axial m', 2, 0.5, 'mm', { passo: 0.25 }), N('entradas', 'Entradas', 1, 1, 6), P('dp', 'Ø primitivo', 20, 4), P('L', 'Comprimento', 60, 6), P('furo', 'Ø furo', 10, 0)],
        raio: (p) => p.dp / 2,
        furo: (p) => p.furo,
        cil: (p) => ({ r: p.dp / 2, z0: -p.L / 2, z1: p.L / 2 }),
        construir: (p) => {
            const rn = Math.max(p.dp / 2 - 1.15 * p.m, p.furo / 2 + 1);
            const nucleo = anel(rn, p.furo / 2);
            const partes = [{ geo: extrudar(nucleo, p.L), grupo: 'rotor' }];
            const ent = Math.max(1, Math.round(p.entradas));
            const avanco = ent * PI * p.m;
            const voltas = p.L / avanco;
            const rt = Math.min(0.95 * p.m, (PI * p.m) * 0.3);
            let vol = areaShape(nucleo) * p.L;
            for (let k = 0; k < ent; k++) {
                const h = new Helice(p.dp / 2 - 0.1 * p.m, avanco, voltas, -p.L / 2 + rt, (k / ent) * PI * 2);
                h.voltas = (p.L - 2 * rt) / avanco;
                partes.push({ geo: new THREE.TubeGeometry(h, Math.max(24, Math.ceil(h.voltas * 36)), rt, 8, false), grupo: 'rotor' });
                vol += PI * rt * rt * h.voltas * Math.hypot(PI * p.dp, avanco);
            }
            const gama = Math.atan(avanco / (PI * p.dp));
            return { partes, volume: vol, descricao: `m${fmt(p.m)} · ${ent} entrada(s) · Øp ${fmt(p.dp)} · γ ${fmt(THREE.MathUtils.radToDeg(gama))}°` };
        },
    },
    coroa: {
        nome: 'Coroa (sem-fim)', cat: 'transmissao', mat: 'bronze', cin: 'rot', engrenagem: true,
        params: [P('m', 'Módulo m', 2, 0.5, 'mm', { passo: 0.25 }), N('z', 'Dentes z', 30, 10, 200), P('b', 'Largura', 16, 2), P('furo', 'Ø furo', 12, 0)],
        raio: (p) => (p.m * p.z) / 2,
        furo: (p) => p.furo,
        cil: (p) => ({ r: (p.m * p.z) / 2, z0: -p.b / 2, z1: p.b / 2 }),
        construir: (p) => {
            const z = Math.round(p.z);
            const sh = perfilEngrenagem(p.m, z, p.furo);
            const g = extrudar(sh, p.b);
            // garganta côncava que abraça o sem-fim
            const pos = g.getAttribute('position');
            const rg = p.m * z / 2 - p.m;
            for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i), y = pos.getY(i), zz = pos.getZ(i);
                const r = Math.hypot(x, y);
                if (r > rg) {
                    const k = 1 - (0.6 * p.m * (zz / (p.b / 2)) ** 2) * -1 / r;
                    pos.setXY(i, x * k, y * k);
                }
            }
            g.computeVertexNormals();
            return { partes: [{ geo: g, grupo: 'rotor' }], volume: areaShape(sh) * p.b, descricao: `m${fmt(p.m)} · z${z} · Øp ${fmt(p.m * z)}` };
        },
    },
    polia: {
        nome: 'Polia', cat: 'transmissao', mat: 'ferro', cin: 'rot',
        params: [P('d', 'Ø primitivo', 80, 10), P('b', 'Largura', 20, 4), P('furo', 'Ø furo', 12, 0)],
        raio: (p) => p.d / 2,
        furo: (p) => p.furo,
        cil: (p) => ({ r: p.d / 2, z0: -p.b / 2, z1: p.b / 2 }),
        construir: (p) => {
            const hg = Math.min(p.b * 0.45, p.d * 0.12, 9);
            const R = p.d / 2 + hg * 0.35;
            const w = p.b * 0.62;
            const r0 = Math.max(p.furo / 2, 0.5);
            const t = torneado([[r0, -p.b / 2], [R, -p.b / 2], [R, -w / 2], [R - hg, -w / 5], [R - hg, w / 5], [R, w / 2], [R, p.b / 2], [r0, p.b / 2]]);
            return { partes: [{ geo: t.geo, grupo: 'rotor' }], volume: t.volume, descricao: `Ø primitivo ${fmt(p.d)} · canal em V · b ${fmt(p.b)}` };
        },
    },
    correia: {
        nome: 'Correia', cat: 'transmissao', mat: 'borracha', cin: 'conector', conector: 'polia',
        params: [P('b', 'Largura', 12, 2), P('e', 'Espessura', 6, 1)],
        construir: () => ({ partes: [], volume: 0, descricao: 'correia em V aberta' }),
    },
    rodaDentada: {
        nome: 'Roda dentada', cat: 'transmissao', mat: 'aco', cin: 'rot',
        params: [P('passo', 'Passo da corrente', 12.7, 4), N('z', 'Dentes z', 18, 8, 120), P('b', 'Largura', 7, 2), P('furo', 'Ø furo', 12, 0)],
        raio: (p) => passoRoda(p),
        furo: (p) => p.furo,
        cil: (p) => ({ r: passoRoda(p), z0: -p.b / 2, z1: p.b / 2 }),
        construir: (p) => {
            const z = Math.round(p.z);
            const R0 = passoRoda(p);
            const rr = 0.32 * p.passo;
            const Ro = p.passo * (0.6 + 1 / Math.tan(PI / z)) / 2;
            const fr = (a) => {
                const i = Math.round(a / (2 * PI / z));
                const d = a - i * (2 * PI / z);
                const s = R0 * Math.sin(d);
                let r = Ro;
                if (Math.abs(s) < rr) r = Math.min(r, R0 * Math.cos(d) - Math.sqrt(rr * rr - s * s));
                return r;
            };
            const sh = perfilPolar(fr, z * 24, p.furo);
            return {
                partes: [{ geo: extrudar(sh, p.b), grupo: 'rotor' }],
                volume: areaShape(sh) * p.b,
                descricao: `passo ${fmt(p.passo, 2)} · z${z} · Øp ${fmt(2 * R0)}`,
            };
        },
    },
    corrente: {
        nome: 'Corrente', cat: 'transmissao', mat: 'aco', cin: 'conector', conector: 'rodaDentada',
        params: [P('b', 'Largura', 8, 2)],
        construir: () => ({ partes: [], volume: 0, descricao: 'corrente de rolos' }),
    },
    volante: {
        nome: 'Volante', cat: 'transmissao', mat: 'ferro', cin: 'rot',
        params: [P('D', 'Ø externo', 160, 20), P('b', 'Largura do aro', 25, 4), P('aro', 'Espessura do aro', 16, 2), P('furo', 'Ø furo', 16, 0)],
        furo: (p) => p.furo,
        cil: (p) => ({ r: p.D / 2, z0: -p.b / 2, z1: p.b / 2 }),
        construir: (p) => {
            const Ro = p.D / 2, Ri = Math.max(Ro - p.aro, p.furo / 2 + 8);
            const rc = Math.max(p.furo / 2 + Math.max(6, p.furo * 0.5), p.furo / 2 + 4);
            const aro = anel(Ro, Ri), cubo = anel(Math.min(rc, Ri - 2), p.furo / 2);
            const alma = anel(Ri + 0.5, Math.min(rc, Ri - 2) - 0.5);
            const rm = (Ri + rc) / 2, rfuro = Math.min((Ri - rc) * 0.32, rm * 0.4);
            if (rfuro > 3) for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; alma.holes.push(circulo(rfuro, rm * Math.cos(a), rm * Math.sin(a))); }
            const te = p.b * 0.3;
            return {
                partes: [{ geo: extrudar(aro, p.b), grupo: 'rotor' }, { geo: extrudar(cubo, p.b), grupo: 'rotor' }, { geo: extrudar(alma, te), grupo: 'rotor' }],
                volume: areaShape(aro) * p.b + areaShape(cubo) * p.b + areaShape(alma) * te,
                descricao: `Ø${fmt(p.D)} · aro ${fmt(p.aro)} × ${fmt(p.b)}`,
                aneis: [[Ro, Ri, p.b], [Math.min(rc, Ri - 2), p.furo / 2, p.b], [Ri, rc, te]],
            };
        },
    },

    biela: {
        nome: 'Biela-manivela', cat: 'mecanismos', mat: 'aco', cin: 'rot',
        params: [P('r', 'Raio da manivela', 25, 4), P('L', 'Comprimento da biela', 90, 10), P('d', 'Ø dos pinos', 10, 2), P('e', 'Espessura', 10, 2), P('furo', 'Ø furo', 16, 0)],
        furo: (p) => p.furo,
        cil: (p) => ({ r: p.r + p.d, z0: -p.e / 2, z1: p.e / 2 }),
        construir: (p) => {
            const L = Math.max(p.L, p.r * 1.6);
            const disco = anel(p.r + p.d, p.furo / 2);
            const zs = 1.1 * p.e;
            const partes = [
                { geo: extrudar(disco, p.e), grupo: 'rotor' },
                { geo: cil(p.d / 2, zs + 0.6 * p.e, (zs + 0.6 * p.e) / 2, p.r, 0), grupo: 'rotor' },
                { geo: caixa(L, p.d * 1.2, 0.8 * p.e), grupo: 'biela' },
                { geo: cil(p.d * 0.95, 0.8 * p.e, 0, -L / 2), grupo: 'biela' },
                { geo: cil(p.d * 0.95, 0.8 * p.e, 0, L / 2), grupo: 'biela' },
                { geo: cil(p.d / 2, 1.6 * p.e, 0), grupo: 'cruzeta' },
            ];
            return {
                partes,
                volume: areaShape(disco) * p.e + L * p.d * 1.2 * 0.8 * p.e + 2 * PI * (p.d * 0.95) ** 2 * 0.8 * p.e,
                descricao: `r ${fmt(p.r)} · biela ${fmt(L)} · curso ${fmt(2 * p.r)} · λ = r/L = ${fmt(p.r / L, 3)}`,
                zs,
            };
        },
        /** posição do pino da cruzeta no eixo X local para o ângulo da manivela */
        xCruzeta: (p, th) => { const L = Math.max(p.L, p.r * 1.6); return p.r * Math.cos(th) + Math.sqrt(L * L - (p.r * Math.sin(th)) ** 2); },
        animar(sub, p, th) {
            const L = Math.max(p.L, p.r * 1.6);
            sub.rotor.rotation.z = th;
            const ax = p.r * Math.cos(th), ay = p.r * Math.sin(th);
            const xb = this.xCruzeta(p, th);
            sub.cruzeta.position.set(xb, 0, 1.1 * p.e);
            sub.biela.position.set((ax + xb) / 2, ay / 2, 1.1 * p.e);
            sub.biela.rotation.z = Math.atan2(-ay, xb - ax);
            sub.biela.scale.x = Math.hypot(xb - ax, ay) / L;
        },
    },
    pistao: {
        nome: 'Pistão e cilindro', cat: 'mecanismos', mat: 'aluminio', cin: 'linZ',
        params: [P('D', 'Ø do cilindro', 40, 6), P('Lc', 'Comprimento do cilindro', 100, 10), P('hp', 'Altura do pistão', 30, 4)],
        cil: (p) => ({ r: p.D / 2 + Math.max(3, p.D * 0.1), z0: 0, z1: p.Lc + Math.max(3, p.D * 0.1) }),
        construir: (p) => {
            const w = Math.max(3, p.D * 0.1);
            const camisa = anel(p.D / 2 + w, p.D / 2);
            const gc = extrudar(camisa, p.Lc, false);
            const pistao = torneado([[0, 0], [p.D / 2 - 0.3, 0], [p.D / 2 - 0.3, p.hp], [0, p.hp]]);
            return {
                partes: [
                    { geo: gc, grupo: 'fixo', transparente: true },
                    { geo: cil(p.D / 2 + w, w, p.Lc + w / 2), grupo: 'fixo' },
                    { geo: pistao.geo, grupo: 'movel', mat: 'aluminio' },
                ],
                volume: areaShape(camisa) * p.Lc + PI * (p.D / 2 + w) ** 2 * w + pistao.volume,
                descricao: `Ø${fmt(p.D)} · cilindro ${fmt(p.Lc)} · pistão ${fmt(p.hp)}`,
            };
        },
    },
    came: {
        nome: 'Came', cat: 'mecanismos', mat: 'aco', cin: 'rot',
        params: [{ k: 'perfil', r: 'Perfil', v: 1, min: 0, un: '', int: true, esc: false, op: [[0, 'Excêntrico (harmônico)'], [1, 'Pera (cicloidal)']] },
            P('rb', 'Raio de base', 25, 4), P('h', 'Elevação (curso)', 15, 1), P('e', 'Espessura', 12, 2), P('furo', 'Ø furo', 12, 0)],
        furo: (p) => p.furo,
        cil: (p) => ({ r: p.rb + p.h, z0: -p.e / 2, z1: p.e / 2 }),
        construir: (p) => {
            const sh = perfilPolar((a) => camRaio(p, a), 180, Math.min(p.furo, p.rb * 1.6));
            return {
                partes: [{ geo: extrudar(sh, p.e), grupo: 'rotor' }],
                volume: areaShape(sh) * p.e,
                descricao: `${Math.round(p.perfil) === 0 ? 'excêntrico' : 'pera'} · rb ${fmt(p.rb)} · curso ${fmt(p.h)}`,
            };
        },
    },
    seguidor: {
        nome: 'Seguidor', cat: 'mecanismos', mat: 'aco', cin: 'linZ',
        params: [P('d', 'Ø da haste', 10, 2), P('L', 'Comprimento', 80, 10), P('rr', 'Raio da ponta', 6, 1)],
        construir: (p) => {
            const g1 = new THREE.SphereGeometry(p.rr, 20, 14);
            g1.translate(0, 0, p.rr);
            const guia = anel(p.d / 2 + 6, p.d / 2 + 0.3);
            const gg = extrudar(guia, p.L * 0.3, false);
            gg.translate(0, 0, p.rr + p.L * 0.45);
            return {
                partes: [{ geo: g1, grupo: 'movel' }, { geo: cil(p.d / 2, p.L, p.rr + p.L / 2), grupo: 'movel' }, { geo: gg, grupo: 'fixo', mat: 'bronze' }],
                volume: (4 / 3) * PI * p.rr ** 3 + PI * (p.d / 2) ** 2 * p.L + areaShape(guia) * p.L * 0.3,
                descricao: `haste Ø${fmt(p.d)} × ${fmt(p.L)} · ponta esférica r ${fmt(p.rr)}`,
            };
        },
    },
    mola: {
        nome: 'Mola helicoidal', cat: 'mecanismos', mat: 'acoMola', cin: 'fixo',
        params: [P('d', 'Ø do arame', 2, 0.2, 'mm', { passo: 0.1 }), P('D', 'Ø médio', 20, 2), N('n', 'Espiras ativas', 8, 1, 60), P('L0', 'Comprimento livre', 50, 2)],
        cil: (p) => ({ r: p.D / 2 + p.d / 2, z0: -p.L0 / 2, z1: p.L0 / 2 }),
        construir: (p) => {
            const nt = Math.round(p.n) + 2;
            const passo = Math.max((p.L0 - p.d) / nt, p.d * 1.01);
            const h = new Helice(p.D / 2, passo, nt, -p.L0 / 2 + p.d / 2);
            const comp = nt * Math.hypot(PI * p.D, passo);
            return {
                partes: [{ geo: new THREE.TubeGeometry(h, nt * 28, p.d / 2, 8, false), grupo: 'fixo' }],
                volume: PI * (p.d / 2) ** 2 * comp,
                descricao: `arame Ø${fmt(p.d)} · Ø médio ${fmt(p.D)} · ${Math.round(p.n)} espiras · L0 ${fmt(p.L0)}`,
            };
        },
    },

    viga: {
        nome: 'Viga (perfil)', cat: 'estrutura', mat: 'aco', cin: 'fixo', rotPadrao: [0, 90, 0],
        params: [{ k: 'perfil', r: 'Perfil', v: 0, min: 0, un: '', int: true, esc: false, op: [[0, 'I'], [1, 'U'], [2, 'L (cantoneira)']] },
            P('h', 'Altura h', 80, 4), P('b', 'Largura da aba b', 46, 4), P('tw', 'Espessura da alma', 4, 0.5), P('tf', 'Espessura da aba', 6, 0.5),
            P('L', 'Comprimento (vão)', 600, 20), { k: 'P', r: 'Carga no meio do vão', v: 2000, min: 0, un: 'N', esc: false }],
        construir: (p) => {
            const { h, b } = p;
            const tw = Math.min(p.tw, b * 0.9), tf = Math.min(p.tf, h * 0.45);
            const perfil = Math.round(p.perfil);
            let pts;
            if (perfil === 0) {
                pts = [[-b / 2, -h / 2], [b / 2, -h / 2], [b / 2, -h / 2 + tf], [tw / 2, -h / 2 + tf], [tw / 2, h / 2 - tf], [b / 2, h / 2 - tf], [b / 2, h / 2], [-b / 2, h / 2], [-b / 2, h / 2 - tf], [-tw / 2, h / 2 - tf], [-tw / 2, -h / 2 + tf], [-b / 2, -h / 2 + tf]];
            } else if (perfil === 1) {
                pts = [[-b / 2, -h / 2], [b / 2, -h / 2], [b / 2, -h / 2 + tf], [-b / 2 + tw, -h / 2 + tf], [-b / 2 + tw, h / 2 - tf], [b / 2, h / 2 - tf], [b / 2, h / 2], [-b / 2, h / 2]];
            } else {
                pts = [[-b / 2, -h / 2], [b / 2, -h / 2], [b / 2, -h / 2 + tf], [-b / 2 + tw, -h / 2 + tf], [-b / 2 + tw, h / 2], [-b / 2, h / 2]];
            }
            const sh = poligono(pts);
            return {
                partes: [{ geo: extrudar(sh, p.L), grupo: 'fixo' }],
                volume: areaShape(sh) * p.L,
                descricao: `perfil ${['I', 'U', 'L'][perfil]} ${fmt(h)} × ${fmt(b)} · vão ${fmt(p.L)}`,
            };
        },
    },
    chapa: {
        nome: 'Chapa', cat: 'estrutura', mat: 'aluminio', cin: 'fixo',
        params: [P('L', 'Comprimento', 140, 1), P('A', 'Altura', 120, 1), P('E', 'Espessura', 8, 0.5), N('n', 'Nº de furos', 2, 0, 40), P('d', 'Ø furos', 12, 1), P('passo', 'Passo dos furos', 60, 0)],
        furosLocais: (p) => {
            const n = Math.max(0, Math.round(p.n)), out = [];
            for (let i = 0; i < n; i++) {
                const x = (i - (n - 1) / 2) * p.passo;
                if (Math.abs(x) + p.d / 2 < p.L / 2 && p.d / 2 < p.A / 2) out.push(x);
            }
            return out;
        },
        construir(p) {
            const furos = this.furosLocais(p).map((x) => circulo(p.d / 2, x, 0));
            const sh = poligono([[-p.L / 2, -p.A / 2], [p.L / 2, -p.A / 2], [p.L / 2, p.A / 2], [-p.L / 2, p.A / 2]], furos);
            return {
                partes: [{ geo: extrudar(sh, p.E), grupo: 'fixo' }],
                volume: areaShape(sh) * p.E,
                descricao: `${fmt(p.L)} × ${fmt(p.A)} × ${fmt(p.E)}` + (furos.length ? ` · ${furos.length} furo(s) Ø${fmt(p.d)}` : ''),
            };
        },
    },
    tubo: {
        nome: 'Tubo', cat: 'estrutura', mat: 'aco', cin: 'fixo',
        params: [P('De', 'Ø externo', 30, 2), P('Di', 'Ø interno', 24, 0), P('L', 'Comprimento', 100, 1)],
        furo: (p) => p.Di,
        cil: (p) => ({ r: p.De / 2, z0: -p.L / 2, z1: p.L / 2 }),
        construir: (p) => {
            const sh = anel(p.De / 2, Math.min(p.Di, p.De - 0.5) / 2);
            return { partes: [{ geo: extrudar(sh, p.L), grupo: 'fixo' }], volume: areaShape(sh) * p.L, descricao: `Ø${fmt(p.De)} / Ø${fmt(p.Di)} × ${fmt(p.L)}` };
        },
    },

    parafuso: {
        nome: 'Parafuso sextavado', cat: 'fixacao', mat: 'aco', cin: 'fixo', fixador: true,
        params: [P('d', 'Ø nominal', 10, 1), P('L', 'Comprimento', 40, 2), P('s', 'Chave (sextavado)', 16, 2), P('k', 'Altura da cabeça', 7, 1)],
        construir: (p) => {
            const cab = extrudar(hexagono(p.s), p.k, false);
            cab.translate(0, 0, -p.k);
            const partes = [{ geo: cab, grupo: 'fixo' }, { geo: cil(p.d / 2 * 0.92, p.L, p.L / 2), grupo: 'fixo' }];
            // filetes (anéis) para sugerir a rosca
            const passo = Math.max(0.5, p.d * 0.15);
            for (let z = p.L * 0.35; z < p.L - passo / 2; z += passo) {
                const t = new THREE.TorusGeometry(p.d / 2 * 0.95, passo * 0.28, 5, 24);
                t.translate(0, 0, z);
                partes.push({ geo: t, grupo: 'fixo' });
            }
            return {
                partes,
                volume: (3 * Math.sqrt(3) / 2) * (p.s / Math.sqrt(3)) ** 2 * p.k + PI * (p.d / 2) ** 2 * p.L,
                descricao: `M${fmt(p.d)} × ${fmt(p.L)} · chave ${fmt(p.s)}`,
            };
        },
    },
    porca: {
        nome: 'Porca sextavada', cat: 'fixacao', mat: 'aco', cin: 'fixo', fixador: true,
        params: [P('d', 'Ø da rosca', 10, 1), P('s', 'Chave (sextavado)', 16, 2), P('h', 'Altura', 8, 1)],
        construir: (p) => {
            const sh = hexagono(p.s, p.d);
            return { partes: [{ geo: extrudar(sh, p.h), grupo: 'fixo' }], volume: areaShape(sh) * p.h, descricao: `M${fmt(p.d)} · chave ${fmt(p.s)} · h ${fmt(p.h)}` };
        },
    },
    arruela: {
        nome: 'Arruela', cat: 'fixacao', mat: 'aco', cin: 'fixo', fixador: true,
        params: [P('d', 'Ø interno', 10.5, 1), P('D', 'Ø externo', 20, 2), P('e', 'Espessura', 2, 0.3)],
        furo: (p) => p.d,
        construir: (p) => {
            const sh = anel(Math.max(p.D, p.d + 1) / 2, p.d / 2);
            return { partes: [{ geo: extrudar(sh, p.e), grupo: 'fixo' }], volume: areaShape(sh) * p.e, descricao: `${fmt(p.d)} × ${fmt(p.D)} × ${fmt(p.e)}` };
        },
    },
};

/* ---------------- utilidades de pose e propriedades ---------------- */
const Z = new THREE.Vector3(0, 0, 1);
export function quadro(peca) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...peca.rot.map((r) => THREE.MathUtils.degToRad(r)), 'XYZ'));
    return {
        c: new THREE.Vector3(...peca.pos),
        q,
        ax: new THREE.Vector3(1, 0, 0).applyQuaternion(q),
        ay: new THREE.Vector3(0, 1, 0).applyQuaternion(q),
        az: Z.clone().applyQuaternion(q),
    };
}

export function massaG(peca, volume) {
    return (volume / 1000) * (MATERIAIS[peca.mat] || MATERIAIS.aco).densidade;
}

export function fmtMassa(g) {
    return g >= 1000 ? `${fmt(g / 1000, 2)} kg` : `${fmt(g)} g`;
}

/** Linhas extras de engenharia para a ficha da peça. */
export function propriedades(peca, extras = {}) {
    const p = peca.p, L = [];
    const mat = MATERIAIS[peca.mat] || MATERIAIS.aco;
    switch (peca.tipo) {
        case 'engrenagem': case 'coroa':
            L.push(['Ø primitivo', `${fmt(p.m * p.z, 2)} mm`], ['Ø externo / pé', `${fmt(p.m * (p.z + 2), 2)} / ${fmt(p.m * (p.z - 2.5), 2)} mm`], ['Passo circular', `${fmt(PI * p.m, 2)} mm`]);
            break;
        case 'conica':
            L.push(['Ø primitivo (externo)', `${fmt(p.m * p.z, 2)} mm`], ['Ângulo primitivo δ', `${fmt(THREE.MathUtils.radToDeg(Math.atan(p.z / p.zPar)), 2)}°`], ['Geratriz (cone)', `${fmt(Math.hypot(p.m * p.z, p.m * p.zPar) / 2, 2)} mm`]);
            break;
        case 'semfim': {
            const av = Math.round(p.entradas) * PI * p.m;
            L.push(['Passo axial', `${fmt(PI * p.m, 2)} mm`], ['Avanço', `${fmt(av, 2)} mm/volta`], ['Ângulo de avanço γ', `${fmt(THREE.MathUtils.radToDeg(Math.atan(av / (PI * p.dp))), 2)}°`]);
            break;
        }
        case 'cremalheira': L.push(['Passo', `${fmt(PI * p.m, 2)} mm`], ['Avanço por volta do pinhão', 'π·m·z']); break;
        case 'polia': L.push(['Ø primitivo', `${fmt(p.d)} mm`]); break;
        case 'rodaDentada': L.push(['Ø primitivo', `${fmt(2 * passoRoda(p), 2)} mm`], ['Passo', `${fmt(p.passo, 2)} mm`]); break;
        case 'mola': {
            const { k, C } = propsMola(p, peca.mat);
            L.push(['Rigidez k = Gd⁴/(8D³n)', `${fmt(k, 3)} N/mm`], ['Índice C = D/d', fmt(C, 2)], ['Força para fechar (aprox.)', `${fmt(k * Math.max(0, p.L0 - (Math.round(p.n) + 2) * p.d), 1)} N`]);
            break;
        }
        case 'viga': {
            const s = secaoViga(p);
            L.push(['Área da seção', `${fmt(s.A)} mm²`], ['Momento de inércia I', `${fmt(s.I / 1e4, 2)} cm⁴`], ['Módulo resistente W = I/c', `${fmt(s.I / s.c / 1e3, 2)} cm³`]);
            break;
        }
        case 'volante': {
            const an = extras.aneis || [];
            const rho = mat.densidade * 1000; // kg/m³
            const I = an.reduce((s, [ro, ri, b]) => s + rho * PI * (b / 1000) / 2 * ((ro / 1000) ** 4 - (ri / 1000) ** 4), 0);
            L.push(['Momento de inércia J', `${fmt(I, 4)} kg·m²`]);
            if (extras.rpm) L.push(['Energia cinética a ' + fmt(extras.rpm, 0) + ' rpm', `${fmt(0.5 * I * (extras.rpm * PI / 30) ** 2, 1)} J`]);
            break;
        }
        case 'biela': L.push(['Curso (2r)', `${fmt(2 * p.r)} mm`], ['λ = r/L', fmt(p.r / Math.max(p.L, p.r * 1.6), 3)]); break;
        case 'pistao': L.push(['Área do pistão', `${fmt(PI * p.D ** 2 / 4)} mm²`]); break;
        case 'came': L.push(['Raio máximo', `${fmt(p.rb + p.h)} mm`], ['Lei de movimento', Math.round(p.perfil) === 0 ? 'harmônica simples' : 'cicloidal (subida/descida em 110°)']); break;
        case 'eixo': L.push(['Momento polar J = πd⁴/32', `${fmt(PI * p.d ** 4 / 32)} mm⁴`]); break;
    }
    return L;
}
