/*
 * Crânio e mandíbula detalhados do atlas de medicina (geometria procedural própria).
 * Neurocrânio com base em degraus (fossas anterior, média e posterior), forame magno aberto, côndilos occipitais,
 * processos mastoides e estiloides; face com órbitas abertas (margens e paredes em funil), abertura piriforme,
 * ossos nasais, maxila com processo alveolar, zigomáticos e arcos zigomáticos; mandíbula com corpo, protuberância
 * mentual, ângulo, ramo, processo coronoide, incisura e côndilo. Suturas como estrutura à parte.
 * Mesmas referências de posição do modelo (encéfalo, músculos da mastigação, coluna), adulto de ~1,75 m.
 */
import * as THREE from 'three';
import { tuboVar, esferaDef, elipsoide, bastao, dividir } from './medicina-geo.js';

const nv = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const gauss = (v, d, s) => Math.exp(-v.distanceToSquared(d) / (s * s));
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/* ---------------- neurocrânio (calvária + base) ---------------- */
const CV = [0, 1.655, -0.009], RV = [0.07, 0.077, 0.093];
const TEMPORAL = [nv(0.85, -0.2, 0.45), nv(-0.85, -0.2, 0.45)];
const INION = nv(0, -0.25, -0.95);
function defVault(p, v) {
    // base em degraus: fossa anterior alta, média intermediária, posterior funda (cerebelo e forame magno)
    if (v.y < 0) p.y *= 0.8 + 0.72 * clamp01(-v.z / 0.42) + 0.12 * clamp01((v.z - 0.4) / 0.4);
    // fossas temporais (onde fica o músculo temporal) e fronte mais vertical
    let f = 1;
    for (const t of TEMPORAL) f -= 0.07 * gauss(v, t, 0.33);
    f += 0.03 * gauss(v, INION, 0.18);
    p.x *= f; p.z *= f > 1 ? f : 1;
    // arcos superciliares e glabela (logo acima das órbitas)
    if (v.z > 0.6) p.z *= 1 + 0.045 * Math.exp(-(((v.y + 0.3) / 0.11) ** 2)) * clamp01((v.z - 0.75) / 0.15) * (1 - 0.5 * Math.abs(v.x));
    // lateral um pouco mais estreito embaixo
    if (v.y < -0.2) p.x *= 1 - 0.12 * (-v.y - 0.2);
}
/** Ponto da superfície da calvária numa direção (para as suturas). */
function naCalvaria(dir, folga = 1.004) {
    const v = dir.clone().normalize();
    const p = new THREE.Vector3(v.x * RV[0], v.y * RV[1], v.z * RV[2]);
    defVault(p, v);
    return p.multiplyScalar(folga).add(new THREE.Vector3(...CV));
}

/* órbitas: centro, direção do eixo (para fora), semi-eixos da margem */
const ORB = [1, -1].map((s) => ({ c: new THREE.Vector3(s * 0.0315, 1.628, 0.067), d: nv(s * 0.22, 0.02, 1), rx: 0.0195, ry: 0.0172, s }));
const PIRI = { c: new THREE.Vector3(0, 1.6, 0.077), rx: 0.0118, ry: 0.0165 };

function dentroDaOrbita(c, folga = 1) {
    for (const o of ORB) {
        const d = c.clone().sub(o.c);
        const a = d.dot(o.d);
        if (a < -0.03 || a > 0.04) continue;
        const r = d.clone().addScaledVector(o.d, -a);
        const lx = r.x / o.rx, ly = r.y / o.ry;
        if (lx * lx + ly * ly < folga) return true;
    }
    return false;
}
function dentroDoNariz(c) {
    if (c.z < 0.045) return false;
    const ly = (c.y - PIRI.c.y) / PIRI.ry;
    const larg = PIRI.rx * (0.75 + 0.35 * clamp01(-ly)); // pera: mais larga embaixo
    return (c.x / larg) ** 2 + ly * ly < 1;
}
function forameMagno(c) { return c.y < 1.585 && (c.x / 0.0145) ** 2 + ((c.z + 0.034) / 0.0175) ** 2 < 1; }

export function construirCranioDetalhado(geos) {
    const pecas = [];
    /* calvária e base, com órbitas e forame magno abertos */
    const vault = esferaDef(CV, RV, defVault, 72, 56);
    const v2 = dividir(vault, (c) => (forameMagno(c) || dentroDaOrbita(c, 1.0) ? null : 'a')).a;
    pecas.push(v2);

    /* maxila (corpo + processo alveolar), com a abertura piriforme */
    const maxila = esferaDef([0, 1.591, 0.042], [0.042, 0.032, 0.034], (p, v) => {
        if (p.y < -0.0215) p.y = -0.0215 - (-p.y - 0.0215) * 0.12;     // processo alveolar / palato
        if (v.z < -0.2) p.z *= 0.8;
        if (v.z > 0.4) p.x *= 0.9;
        p.z *= 1 - 0.22 * v.x * v.x;
        p.z += 0.006 * Math.exp(-(v.x * v.x) / 0.05) * clamp01(v.z);   // espinha nasal / projeção anterior
        // fossa canina
        for (const s of [-1, 1]) p.z -= 0.004 * gauss(v, nv(s * 0.55, 0.1, 0.8), 0.22);
    }, 48, 36);
    pecas.push(dividir(maxila, (c) => (dentroDoNariz(c) || dentroDaOrbita(c, 1.05) ? null : 'a')).a);

    /* órbitas: margem (aro) e paredes em funil até o canal óptico */
    for (const o of ORB) {
        const ex = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), o.d).normalize();
        const ey = new THREE.Vector3().crossVectors(o.d, ex).normalize();
        const aro = [];
        for (let i = 0; i <= 40; i++) {
            const a = (i / 40) * Math.PI * 2;
            aro.push(o.c.clone().addScaledVector(ex, Math.cos(a) * o.rx * 1.03).addScaledVector(ey, Math.sin(a) * o.ry * 1.03).addScaledVector(o.d, -0.001 - 0.002 * Math.max(0, -Math.sin(a))));
        }
        // margem supraorbital mais grossa
        pecas.push(tuboVar(aro, (t) => 0.0017 + 0.0011 * Math.max(0, Math.sin(t * Math.PI * 2)) + 0.0006 * Math.max(0, Math.cos(t * Math.PI * 2) * o.s), { seg: 80, lados: 8, tampas: false }));
        // funil: anéis do aro até o ápice (medial e um pouco para cima)
        const apice = o.c.clone().addScaledVector(o.d, -0.045).add(new THREE.Vector3(-o.s * 0.012, 0.004, 0));
        const anel = 32, prof = 10, pos = [], idx = [];
        for (let j = 0; j <= prof; j++) {
            const u = j / prof, k = Math.pow(1 - u, 0.85) * 0.97 + 0.03;
            const cc = o.c.clone().lerp(apice, u);
            for (let i = 0; i < anel; i++) {
                const a = (i / anel) * Math.PI * 2;
                const q = cc.clone().addScaledVector(ex, Math.cos(a) * o.rx * k).addScaledVector(ey, Math.sin(a) * o.ry * k * (1 + 0.15 * u));
                pos.push(q.x, q.y, q.z);
            }
        }
        for (let j = 0; j < prof; j++) for (let i = 0; i < anel; i++) {
            const a = j * anel + i, b = j * anel + ((i + 1) % anel), c = a + anel, d = b + anel;
            idx.push(a, c, b, b, c, d);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        pecas.push(g);
        // fissura orbital superior / canal óptico: pequeno anel no fundo
        pecas.push(tuboVar([apice.clone().add(new THREE.Vector3(0.002 * o.s, 0.002, 0)), apice.clone().addScaledVector(o.d, -0.006)], 0.0022, { seg: 3, lados: 8, tampas: false }));
    }

    /* abertura piriforme (margem) e cavidade nasal */
    const piri = [];
    for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2, ly = Math.sin(a);
        const larg = PIRI.rx * (0.75 + 0.35 * clamp01(-ly));
        piri.push([Math.cos(a) * larg, PIRI.c.y + ly * PIRI.ry, PIRI.c.z - 0.002 + 0.004 * clamp01(-ly) - 0.003 * Math.cos(a) ** 2]);
    }
    pecas.push(tuboVar(piri, 0.0016, { seg: 70, lados: 6, tampas: false }));
    pecas.push(tuboVar([[0, 1.6, 0.075], [0, 1.598, 0.05], [0, 1.596, 0.02]], [0.011, 0.012, 0.009], { achat: [1.4, 0.95], ref: [0, 1, 0], seg: 10, lados: 18, tampas: false }));
    // septo (vômer) visível pela abertura
    pecas.push(tuboVar([[0, 1.592, 0.066], [0, 1.597, 0.045], [0, 1.6, 0.02]], 0.0085, { achat: [1.3, 0.1], ref: [0, 1, 0], seg: 6, lados: 10 }));
    // ossos nasais (ponte do nariz)
    pecas.push(tuboVar([[0, 1.638, 0.077], [0, 1.627, 0.081], [0, 1.617, 0.086]], [0.0055, 0.007, 0.0085], { achat: [0.3, 1], ref: [0, 0, 1], seg: 10, lados: 12 }));

    /* zigomáticos e arcos zigomáticos */
    for (const s of [-1, 1]) {
        pecas.push(esferaDef([s * 0.045, 1.607, 0.06], [0.0095, 0.011, 0.0075], (p, v) => { p.x *= v.x * s > 0 ? 0.55 : 0.8; if (v.y > 0.3) p.x *= 0.85; }, 18, 14));
        // arco: processo temporal do zigomático + processo zigomático do temporal
        pecas.push(tuboVar([[s * 0.054, 1.604, 0.05], [s * 0.063, 1.603, 0.032], [s * 0.0665, 1.605, 0.012], [s * 0.065, 1.607, -0.004], [s * 0.06, 1.61, -0.014]],
            [0.0045, 0.004, 0.0038, 0.0042, 0.005], { achat: [0.45, 1.25], ref: [1, 0, 0], seg: 30, lados: 10 }));
        // processos mastoide e estiloide
        pecas.push(esferaDef([s * 0.054, 1.583, -0.03], [0.0075, 0.012, 0.009], (p, v) => { if (v.y < 0) { p.x *= 1 + 0.4 * v.y; p.z *= 1 + 0.3 * v.y; } }, 14, 10));
        pecas.push(tuboVar([[s * 0.042, 1.588, -0.02], [s * 0.04, 1.574, -0.012], [s * 0.038, 1.562, -0.004]], (t) => 0.0016 * (1 - 0.8 * t), { seg: 8, lados: 6 }));
        // côndilos occipitais (articulam com o atlas)
        pecas.push(elipsoide([s * 0.0155, 1.566, -0.024], [0.0055, 0.0035, 0.0105], 14, 10, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * 0.35, 0))));
        // fossa mandibular / tubérculo articular (onde encaixa o côndilo da mandíbula)
        pecas.push(elipsoide([s * 0.058, 1.611, -0.004], [0.008, 0.0028, 0.005], 12, 8));
    }
    // processos pterigoides (atrás da maxila)
    for (const s of [-1, 1]) pecas.push(tuboVar([[s * 0.017, 1.596, 0.012], [s * 0.019, 1.58, 0.008], [s * 0.02, 1.568, 0.006]], [0.0035, 0.003, 0.0018], { achat: [0.35, 1], ref: [1, 0, 0], seg: 8, lados: 8 }));
    geos.cranio = pecas;

    /* suturas (fibrosas): coronal, sagital, lambdoide e escamosas */
    const sut = [];
    const linha = (dirs, r = 0.00085) => sut.push(tuboVar(dirs.map((d) => naCalvaria(d)), r, { seg: Math.max(12, dirs.length * 4), lados: 6 }));
    const coronal = [], sagital = [], lambd = [];
    for (let i = 0; i <= 24; i++) { const f = -1.2 + (i / 24) * 2.4; coronal.push(new THREE.Vector3(Math.sin(f), Math.cos(f), 0.3 + 0.12 * Math.abs(f))); }
    for (let i = 0; i <= 20; i++) { const ps = 0.29 - (i / 20) * 1.24; sagital.push(new THREE.Vector3(0, Math.cos(ps), Math.sin(ps))); }
    for (let i = 0; i <= 24; i++) { const u = -1 + (i / 24) * 2; lambd.push(new THREE.Vector3(0.75 * u, 0.6 - 0.95 * Math.abs(u), -0.8 + 0.12 * Math.abs(u))); }
    linha(coronal); linha(sagital); linha(lambd);
    for (const s of [-1, 1]) {
        const esc = [];
        for (let i = 0; i <= 14; i++) { const u = i / 14; esc.push(new THREE.Vector3(s * 0.95, -0.12 + 0.28 * Math.sin(u * Math.PI), 0.45 - 1.05 * u)); }
        linha(esc);
    }
    geos['suturas-cranianas'] = sut;

    /* mandíbula */
    const corpoPts = [[-0.054, 1.539, -0.008], [-0.042, 1.539, -0.001], [-0.0295, 1.5385, 0.012], [-0.0265, 1.537, 0.03], [-0.022, 1.535, 0.046], [-0.013, 1.533, 0.058], [0, 1.532, 0.0635],
        [0.013, 1.533, 0.058], [0.022, 1.535, 0.046], [0.0265, 1.537, 0.03], [0.0295, 1.5385, 0.012], [0.042, 1.539, -0.001], [0.054, 1.539, -0.008]];
    const mand = [tuboVar(corpoPts, (t) => 0.0098 + 0.0018 * Math.exp(-((t - 0.5) ** 2) / 0.01), { achat: (t) => [1.5, 0.58 + 0.12 * Math.exp(-((t - 0.5) ** 2) / 0.02)], ref: [0, 1, 0], seg: 72, lados: 14 })];
    mand.push(esferaDef([0, 1.5235, 0.0655], [0.0125, 0.0085, 0.0065], (p, v) => { p.y -= 0.002 * (1 - v.x * v.x); }, 18, 12)); // protuberância mentual
    for (const s of [-1, 1]) {
        // ramo, do ângulo ao colo do côndilo
        mand.push(tuboVar([[s * 0.0545, 1.533, -0.009], [s * 0.0565, 1.56, -0.007], [s * 0.0575, 1.585, -0.008], [s * 0.058, 1.598, -0.0105]], [0.0095, 0.0125, 0.0105, 0.0045], { achat: [0.28, 1], ref: [1, 0, 0], seg: 18, lados: 12 }));
        // processo coronoide (inserção do temporal), separado do côndilo pela incisura da mandíbula
        mand.push(tuboVar([[s * 0.0555, 1.575, 0.001], [s * 0.054, 1.588, 0.012], [s * 0.052, 1.597, 0.019]], [0.006, 0.0042, 0.0016], { achat: [0.3, 1], ref: [1, 0, 0], seg: 12, lados: 10 }));
        // côndilo (cabeça da mandíbula), alongado no sentido médio-lateral
        mand.push(elipsoide([s * 0.0575, 1.6035, -0.0105], [0.0095, 0.0042, 0.0048], 16, 10, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * -0.3, 0))));
        // tuberosidade massetérica (ângulo levemente evertido)
        mand.push(elipsoide([s * 0.056, 1.537, -0.01], [0.003, 0.0075, 0.0085], 10, 8));
        // linha oblíqua
        mand.push(tuboVar([[s * 0.048, 1.55, 0.002], [s * 0.036, 1.538, 0.018], [s * 0.031, 1.532, 0.03]], 0.0016, { seg: 10, lados: 6 }));
    }
    geos.mandibula = mand;
}

/* ===================== fichas: ajustes do crânio e da mandíbula + suturas ===================== */
const REF_CRANIO = 'Moore, Dalley e Agur, Anatomia Orientada para a Clínica (cabeça); Netter, Atlas de Anatomia Humana; Sobotta, Atlas de Anatomia Humana, v. 3; Madeira, Anatomia da Face.';
export const AJUSTES_CRANIO = {
    cranio: { ref: REF_CRANIO,
        extra: 'No modelo: calvária com fossas temporais; órbitas abertas (margens supra e infraorbital, paredes em funil até o canal óptico); abertura piriforme com septo (vômer) e ossos nasais; maxila com processo alveolar; zigomáticos e arcos zigomáticos (origem do masseter); base em degraus (fossas anterior, média e posterior) com o forame magno aberto, côndilos occipitais, processos mastoides e estiloides. Os dentes e as suturas são estruturas à parte.' },
    mandibula: { ref: REF_CRANIO,
        extra: 'No modelo: corpo em U com a protuberância mentual e a linha oblíqua, ângulo (gônio), ramo, processo coronoide (inserção do temporal), incisura da mandíbula e côndilo, que encaixa na fossa mandibular do temporal. Os dentes inferiores ficam no processo alveolar.' },
};
export const ESTRUTURAS_CRANIO = [
    { id: 'suturas-cranianas', nome: 'Suturas do crânio', latim: 'Suturae cranii', sistema: 'articular', camada: 'esqueleto', cor: '#8a7e66', ref: REF_CRANIO,
      local: 'Linhas entre os ossos da calvária: coronal (frontal × parietais), sagital (entre os parietais), lambdoide (parietais × occipital) e escamosas (temporal × parietal).',
      funcao: 'Articulações fibrosas (sinartroses) quase imóveis no adulto; na infância permitem o crescimento do crânio e a moldagem da cabeça no parto.',
      relacoes: 'Bregma: encontro das suturas coronal e sagital (lugar da fontanela anterior). Lambda: encontro da sagital com a lambdoide (fontanela posterior). Ptério: junção de frontal, parietal, temporal e esfenoide, na fossa temporal.',
      clinica: 'Craniossinostose é o fechamento precoce de uma sutura; a cabeça cresce de forma anormal (ex.: escafocefalia quando a sagital fecha cedo) e pode precisar de cirurgia.',
      pre: { sin: ['suturas', 'sutura coronal', 'sutura sagital', 'sutura lambdoide', 'suturas cranianas'], pergunta: 'Que estrutura é esta?', campos: [{ rotulo: 'Tipo de articulação', aceitos: ['fibrosa', 'sinartrose', 'articulação fibrosa', 'imóvel', 'sutura'] }] } },
];