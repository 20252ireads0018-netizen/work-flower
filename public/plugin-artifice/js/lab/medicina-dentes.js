/*
 * Dentição permanente do atlas de medicina: 16 tipos de dente (8 por arcada, de cada lado), com numeração FDI.
 * Geometria procedural própria: coroa = superelipsoide moldada pelo tipo (borda incisal, cúspide do canino,
 * cúspides de pré-molares e molares) + raízes cônicas no número típico de cada dente.
 * Medidas médias (mm) de coroa e raiz conforme as tabelas de Nelson e Ash (Wheeler: Anatomia Dental, Fisiologia e Oclusão)
 * e Madeira e Rizzolo (Anatomia do Dente); os textos das fichas são resumos próprios.
 * Os dentes são modelados do lado esquerdo (quadrantes 2 e 3) e espelhados para o direito (quadrantes 1 e 4).
 */
import * as THREE from 'three';
import { curva, tuboVar, esferaDef, espelhar } from './medicina-geo.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const suave = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mm = (x) => x / 1000;

/* plano oclusal e arcadas (pontos do lado esquerdo, x > 0, em metros; frente = +z) */
export const OCLUSAL = 1.5565;
const ARCO_SUP = [[0, 0.0685], [0.0085, 0.066], [0.016, 0.0605], [0.021, 0.053], [0.0245, 0.044], [0.027, 0.034], [0.029, 0.023], [0.0305, 0.012], [0.031, 0.001], [0.031, -0.008]];
const ARCO_INF = ARCO_SUP.map(([x, z]) => [x * 0.935, z - 0.0035]);

/*
 * Tipos: [chave, nome, w (mésio-distal), h (altura da coroa), t (vestíbulo-lingual), raiz (comprimento), raízes, inclinação (graus)]
 * Médias aproximadas de Wheeler (Nelson e Ash).
 */
const SUP = [
    ['ic', 8.5, 10.5, 7.0, 13, 1, 22], ['il', 6.5, 9.0, 6.0, 13, 1, 20], ['c', 7.5, 10.0, 8.0, 17, 1, 14],
    ['pm1', 7.0, 8.5, 9.0, 14, 2, 6], ['pm2', 7.0, 8.5, 9.0, 14, 1, 5], ['m1', 10.0, 7.5, 11.0, 12.5, 3, 3],
    ['m2', 9.0, 7.0, 11.0, 12, 3, 2], ['m3', 8.5, 6.5, 10.0, 11, 3, 0],
];
const INF = [
    ['ic', 5.0, 9.0, 6.0, 12.5, 1, 16], ['il', 5.5, 9.5, 6.0, 14, 1, 15], ['c', 7.0, 11.0, 7.5, 16, 1, 10],
    ['pm1', 7.0, 8.5, 7.5, 14, 1, 4], ['pm2', 7.0, 8.0, 8.0, 14.5, 1, 2], ['m1', 11.0, 7.5, 10.5, 14, 2, 0],
    ['m2', 10.5, 7.0, 10.0, 13, 2, 0], ['m3', 10.0, 7.0, 9.5, 11, 2, 0],
];

/* cúspides no plano (x mésio-distal, z vestíbulo-lingual), em frações de w e t: [x, z, altura (fração de h), raio] */
const CUSPIDES = {
    sup: {
        pm1: [[0, 0.24, 0.2, 0.3], [0, -0.26, 0.15, 0.3]],
        pm2: [[0, 0.24, 0.17, 0.3], [0, -0.24, 0.16, 0.3]],
        m1: [[-0.24, 0.25, 0.16, 0.26], [0.24, 0.25, 0.14, 0.25], [-0.2, -0.24, 0.17, 0.3], [0.26, -0.27, 0.1, 0.22]],
        m2: [[-0.24, 0.25, 0.15, 0.26], [0.24, 0.25, 0.12, 0.24], [-0.18, -0.24, 0.15, 0.3], [0.27, -0.28, 0.07, 0.2]],
        m3: [[-0.22, 0.22, 0.13, 0.28], [0.2, 0.2, 0.09, 0.25], [-0.1, -0.25, 0.12, 0.32]],
    },
    inf: {
        pm1: [[0, 0.28, 0.22, 0.3], [0, -0.28, 0.06, 0.22]],
        pm2: [[0, 0.25, 0.16, 0.3], [-0.2, -0.26, 0.12, 0.24], [0.22, -0.26, 0.1, 0.22]],
        m1: [[-0.3, 0.24, 0.14, 0.22], [0.02, 0.26, 0.13, 0.22], [0.33, 0.18, 0.09, 0.17], [-0.26, -0.25, 0.17, 0.24], [0.2, -0.25, 0.16, 0.24]],
        m2: [[-0.24, 0.24, 0.14, 0.25], [0.24, 0.24, 0.12, 0.25], [-0.22, -0.24, 0.15, 0.25], [0.24, -0.24, 0.13, 0.25]],
        m3: [[-0.24, 0.22, 0.12, 0.26], [0.22, 0.2, 0.1, 0.25], [-0.2, -0.22, 0.13, 0.26], [0.2, -0.22, 0.1, 0.24]],
    },
};

/* Coroa no sistema local: colo em y = 0, face oclusal/incisal em y = h; x = mésio-distal (+ distal), z = vestíbulo-lingual (+ vestibular). */
function coroa(tipo, arcada, w, h, t) {
    const cusp = CUSPIDES[arcada][tipo] || [];
    const g = esferaDef([0, h / 2, 0], [w / 2, h / 2, t / 2], (p, v) => {
        // superelipsoide (mais "quadrada" nos molares)
        const e = tipo.startsWith('m') ? 0.62 : tipo.startsWith('pm') ? 0.72 : 0.8;
        p.x = Math.sign(v.x) * Math.pow(Math.abs(v.x), e) * w / 2;
        p.z = Math.sign(v.z) * Math.pow(Math.abs(v.z), e) * t / 2;
        const yy = v.y;
        // constrição do colo
        const colo = 0.74 + 0.26 * suave(-1, -0.25, yy);
        p.x *= colo; p.z *= colo;
        if (tipo === 'ic' || tipo === 'il') {
            // incisivo: afina até a borda incisal e fica reto em cima; face lingual côncava (forma de pá)
            p.z *= 1 - 0.78 * suave(-0.4, 1, yy);
            p.x *= 1 + 0.08 * suave(-0.2, 0.8, yy);
            if (yy > 0.55) p.y = h / 2 * (0.55 + (yy - 0.55) * 0.35) + h * 0.12;
            if (v.z < 0 && yy > -0.2) p.z *= 0.85;
        } else if (tipo === 'c') {
            // canino: uma cúspide pontiaguda com duas vertentes
            p.x *= 1 - 0.62 * suave(0.1, 1, yy);
            p.z *= 1 - 0.35 * suave(0, 1, yy);
            p.y += h * 0.1 * suave(0.3, 1, yy) * (1 - Math.abs(v.x));
        } else {
            // pré-molares e molares: face oclusal achatada com cúspides
            const k = suave(0.15, 0.75, yy);
            let bump = 0;
            for (const [cx, cz, a, r] of cusp) {
                const dx = (p.x / (w / 2) - cx * 2) / (r * 2), dz = (p.z / (t / 2) - cz * 2) / (r * 2);
                bump += a * h * Math.exp(-(dx * dx + dz * dz) * 1.6);
            }
            p.y = p.y * (1 - 0.55 * k) + k * (h * 0.12 + bump);
        }
    }, 28, 22);
    return g;
}

/* raízes: posições no plano do colo (fração de w, t), comprimento e raio relativos */
function raizes(tipo, arcada, n, w, t, L) {
    const lista = [];
    if (n === 1) lista.push([0, 0, 1, Math.min(w, t) * 0.36]);
    else if (n === 2 && arcada === 'sup') lista.push([0, 0.22, 1, t * 0.2], [0, -0.22, 0.95, t * 0.2]);            // pré-molar: vestibular e palatina
    else if (n === 2) lista.push([-0.26, 0, 1, w * 0.17], [0.26, 0, 0.92, w * 0.15]);                              // molar inferior: mesial e distal
    else lista.push([-0.24, 0.24, 0.92, w * 0.14], [0.24, 0.24, 0.86, w * 0.13], [0, -0.26, 1, w * 0.17]);          // molar superior: MV, DV e palatina
    const gs = [];
    for (const [fx, fz, fl, r] of lista) {
        const x = fx * w, z = fz * t, comp = L * fl;
        const ab = n > 1 ? 1.35 : 1.0; // diverge um pouco quando há várias
        gs.push(tuboVar([[x, h0, z], [x * 1.05, -comp * 0.5, z * 1.08], [x * ab, -comp, z * ab]],
            (u) => Math.max(r * (1 - 0.82 * Math.pow(u, 1.25)), 0.00025), { seg: 10, lados: 9 }));
    }
    return gs;
}
const h0 = 0.0012; // a raiz começa um pouco dentro da coroa

function refletirY(g) {
    const m = g.clone();
    m.applyMatrix4(new THREE.Matrix4().makeScale(1, -1, 1));
    const a = m.index.array;
    for (let i = 0; i < a.length; i += 3) { const x = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = x; }
    return m;
}

/** Dente completo (coroa + raízes) já no lugar da arcada. */
function dente(arcada, def, centro, tangente) {
    const [tipo, w_, h_, t_, L_, n, incl] = def;
    const w = mm(w_), h = mm(h_), t = mm(t_), L = mm(L_);
    const partes = [coroa(tipo, arcada, w, h, t), ...raizes(tipo, arcada, n, w, t, L)];
    const q = new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(incl));
    const Y = new THREE.Vector3(0, 1, 0);
    const T = tangente.clone().setY(0).normalize();
    const N = new THREE.Vector3().crossVectors(T, Y).normalize();
    const base = new THREE.Matrix4().makeBasis(T, Y, N);
    const y = arcada === 'sup' ? OCLUSAL + h * Math.cos(THREE.MathUtils.degToRad(incl)) - (tipo === 'ic' || tipo === 'il' ? 0.0018 : tipo === 'c' ? 0.001 : 0)
        : OCLUSAL - h * Math.cos(THREE.MathUtils.degToRad(incl));
    base.setPosition(centro.x, y, centro.z);
    return partes.map((g) => {
        g.applyMatrix4(q);
        if (arcada === 'sup') g = refletirY(g);
        g.applyMatrix4(base);
        g.computeVertexNormals();
        return g;
    });
}

const NOMES = { ic: 'Incisivo central', il: 'Incisivo lateral', c: 'Canino', pm1: '1º pré-molar', pm2: '2º pré-molar', m1: '1º molar', m2: '2º molar', m3: '3º molar' };
const ORDEM = ['ic', 'il', 'c', 'pm1', 'pm2', 'm1', 'm2', 'm3'];

export function construirDentes(geos) {
    for (const [arcada, pontos, defs] of [['sup', ARCO_SUP, SUP], ['inf', ARCO_INF, INF]]) {
        const c = curva(pontos.map(([x, z]) => [x, 0, z]));
        const L = c.getLength();
        const total = defs.reduce((s, d) => s + mm(d[1]), 0);
        const folga = Math.min(1, (L * 0.98) / total);
        let s = 0.0003; // meia linha média entre os incisivos centrais
        for (const def of defs) {
            const w = mm(def[1]) * folga;
            const u = Math.min((s + w / 2) / L, 1);
            const p = c.getPointAt(u), tg = c.getTangentAt(u);
            const gs = dente(arcada, def, p, tg);
            geos[`dente-${arcada}-${def[0]}`] = gs.concat(gs.map(espelhar));
            s += w;
        }
    }
}

/* ===================== fichas ===================== */
const REF_DENTES = 'Madeira e Rizzolo, Anatomia do Dente; Nelson e Ash, Wheeler: Anatomia Dental, Fisiologia e Oclusão (médias de coroa e raiz); Moore, Anatomia Orientada para a Clínica (cabeça); Katchburian e Arana, Histologia e Embriologia Oral.';
const COR = { ic: '#f7f2e6', il: '#f5efe2', c: '#f2ead9', pm1: '#efe6d3', pm2: '#ede3cf', m1: '#eadfc8', m2: '#e8dcc4', m3: '#e3d6bb' };
const FDI = { sup: [1, 2], inf: [4, 3] };
const ERUPCAO = {
    sup: { ic: '7–8 anos', il: '8–9 anos', c: '11–12 anos', pm1: '10–11 anos', pm2: '10–12 anos', m1: '6–7 anos', m2: '12–13 anos', m3: '17–21 anos (ou não erupciona)' },
    inf: { ic: '6–7 anos', il: '7–8 anos', c: '9–10 anos', pm1: '10–12 anos', pm2: '11–12 anos', m1: '6–7 anos', m2: '11–13 anos', m3: '17–21 anos (ou não erupciona)' },
};
const RAIZ_TXT = {
    sup: { ic: 'uma raiz cônica', il: 'uma raiz, mais fina e às vezes curvada para distal', c: 'uma raiz, a mais longa da boca', pm1: 'geralmente duas raízes (vestibular e palatina)', pm2: 'geralmente uma raiz achatada', m1: 'três raízes: mesiovestibular, distovestibular e palatina (a maior)', m2: 'três raízes, mais próximas entre si', m3: 'três raízes muitas vezes fundidas e curtas' },
    inf: { ic: 'uma raiz achatada no sentido mésio-distal', il: 'uma raiz achatada', c: 'uma raiz longa (às vezes bífida)', pm1: 'uma raiz', pm2: 'uma raiz', m1: 'duas raízes: mesial e distal, bem separadas', m2: 'duas raízes mais próximas', m3: 'duas raízes, frequentemente fundidas e curvas' },
};
const FUNCAO = {
    ic: 'Corta (secciona) os alimentos com a borda incisal e é decisivo na estética do sorriso e na pronúncia de fonemas como /f/ e /v/.',
    il: 'Auxilia o central no corte dos alimentos; completa o contorno anterior da arcada.',
    c: 'Perfura e rasga os alimentos; por ter a raiz mais longa e ficar na "esquina" da arcada, guia os movimentos laterais da mandíbula (guia canina).',
    pm1: 'Transição entre caninos e molares: prende e começa a triturar o alimento.',
    pm2: 'Tritura o alimento e ajuda a manter a dimensão vertical da face.',
    m1: 'Principal dente da trituração; o "molar dos 6 anos", que erupciona atrás dos decíduos sem substituir nenhum deles e serve de chave para a oclusão.',
    m2: 'Tritura os alimentos; erupciona por volta dos 12 anos ("molar dos 12 anos").',
    m3: 'Ajuda na trituração quando bem posicionado; é o dente com mais variação de forma e de erupção (o "siso").',
};
const CLINICA = {
    ic: 'É o dente mais atingido em traumatismos (quedas e esportes). Um dente permanente avulsionado deve ser reimplantado o quanto antes ou guardado em leite ou soro.',
    il: 'É o dente que mais falta por agenesia depois dos terceiros molares; pode ter forma conoide.',
    c: 'O canino superior é o dente que mais fica incluso (impactado) depois do siso; costuma ser tracionado ortodonticamente.',
    pm1: 'Na arcada superior, as duas raízes finas tornam a endodontia e a extração mais delicadas. É o dente mais extraído para criar espaço em tratamentos ortodônticos.',
    pm2: 'O segundo pré-molar inferior é um dos dentes que mais apresentam agenesia; o decíduo pode então permanecer na boca.',
    m1: 'É o dente permanente mais acometido por cárie, por erupcionar cedo e ter fóssulas e fissuras profundas; o selante é indicado logo após a erupção.',
    m2: 'O segundo molar superior fica perto do seio maxilar; extrações podem criar comunicação buco-sinusal.',
    m3: 'Frequentemente fica incluso por falta de espaço; pode causar pericoronarite. Na mandíbula, a raiz fica perto do canal do nervo alveolar inferior (risco de parestesia do lábio na extração).',
};

function sinonimos(arcada, tipo) {
    const lado = arcada === 'sup' ? 'superior' : 'inferior';
    const base = {
        ic: ['incisivo central', 'incisivo central ' + lado, 'dente da frente', 'incisivo'],
        il: ['incisivo lateral', 'incisivo lateral ' + lado, 'incisivo'],
        c: ['canino', 'canino ' + lado, 'presa', 'dente canino', arcada === 'sup' ? 'dente do olho' : 'canino inferior'],
        pm1: ['primeiro pré-molar', '1º pré-molar', 'pré-molar', 'primeiro pre-molar', 'pré molar'],
        pm2: ['segundo pré-molar', '2º pré-molar', 'pré-molar', 'segundo pre-molar', 'pré molar'],
        m1: ['primeiro molar', '1º molar', 'molar', 'molar dos 6 anos', 'molar dos seis anos'],
        m2: ['segundo molar', '2º molar', 'molar', 'molar dos 12 anos', 'molar dos doze anos'],
        m3: ['terceiro molar', '3º molar', 'siso', 'dente do siso', 'dente do juízo', 'molar'],
    }[tipo];
    const pos = ORDEM.indexOf(tipo) + 1;
    return [...base, `${FDI[arcada][0]}${pos}`, `${FDI[arcada][1]}${pos}`, `${FDI[arcada][0]}${pos} e ${FDI[arcada][1]}${pos}`];
}

const E = [];
E.push({ id: 'dentes', nome: 'Dentes permanentes', latim: 'Dentes permanentes', sistema: 'digestorio', camada: 'esqueleto', ref: REF_DENTES,
    local: 'Cavidade oral, implantados nos alvéolos da maxila (arcada superior) e da mandíbula (arcada inferior).',
    funcao: 'O adulto tem 32 dentes: em cada hemiarcada, 2 incisivos, 1 canino, 2 pré-molares e 3 molares (fórmula I 2/2, C 1/1, PM 2/2, M 3/3 × 2). Cortam, rasgam e trituram o alimento, participam da fala e sustentam o perfil da face.',
    relacoes: 'Numeração FDI (Federação Dentária Internacional): o primeiro algarismo é o quadrante (1 = superior direito, 2 = superior esquerdo, 3 = inferior esquerdo, 4 = inferior direito; na dentição decídua, 5 a 8) e o segundo é a posição a partir da linha média (1 = incisivo central … 8 = terceiro molar). Ex.: 36 = primeiro molar inferior esquerdo.',
    clinica: 'A dentição decídua (de leite) tem 20 dentes, sem pré-molares; a troca começa por volta dos 6 anos com os incisivos inferiores e o primeiro molar permanente.',
    extra: 'Cada dente tem coroa (coberta de esmalte, o tecido mais duro do corpo), colo e raiz (coberta de cemento), presa ao alvéolo pelo ligamento periodontal. Por dentro: dentina e a polpa, com vasos e nervos. Modelo em tamanho médio de adulto, com as medidas de coroa e raiz das tabelas de Wheeler.' });
for (const [arcada, nomeArc, defs, osso] of [['sup', 'Arcada dentária superior', SUP, 'maxila'], ['inf', 'Arcada dentária inferior', INF, 'mandíbula']]) {
    const lado = arcada === 'sup' ? 'superior' : 'inferior';
    E.push({ id: `arcada-${arcada}`, pai: 'dentes', nome: nomeArc, latim: arcada === 'sup' ? 'Arcus dentalis maxillaris' : 'Arcus dentalis mandibularis', sistema: 'digestorio', camada: 'esqueleto', ref: REF_DENTES,
        local: `16 dentes implantados no processo alveolar da ${osso}. FDI: quadrantes ${FDI[arcada][0]} (direito) e ${FDI[arcada][1]} (esquerdo).`,
        funcao: arcada === 'sup' ? 'A arcada superior é fixa; em oclusão normal ela fica por fora da inferior (trespasse horizontal e vertical de 1–3 mm nos incisivos), e as cúspides palatinas dos molares superiores encaixam nas fossas dos inferiores.'
            : 'A arcada inferior é a que se move, com a mandíbula; suas cúspides vestibulares encaixam nas fossas dos dentes superiores.',
        relacoes: arcada === 'sup' ? 'Os ápices dos pré-molares e molares ficam próximos do assoalho do seio maxilar. Inervação: nervos alveolares superiores (ramos do maxilar, V2).'
            : 'Os ápices dos molares ficam perto do canal da mandíbula, por onde passa o nervo alveolar inferior (ramo do mandibular, V3), que inerva todos os dentes inferiores.',
        clinica: arcada === 'sup' ? 'Infecções dos ápices dos molares superiores podem causar sinusite de origem dentária.'
            : 'A anestesia do nervo alveolar inferior (bloqueio na face medial do ramo) anestesia os dentes de uma hemiarcada inferior e o lábio do mesmo lado.' });
    defs.forEach((d, i) => {
        const tipo = d[0], pos = i + 1;
        const fdi = `${FDI[arcada][0]}${pos} e ${FDI[arcada][1]}${pos}`;
        E.push({ id: `dente-${arcada}-${tipo}`, pai: `arcada-${arcada}`, par: true, sistema: 'digestorio', camada: 'esqueleto', cor: COR[tipo], ref: REF_DENTES,
            nome: `${NOMES[tipo]} ${lado} (${fdi})`,
            latim: { ic: 'Dens incisivus medialis', il: 'Dens incisivus lateralis', c: 'Dens caninus', pm1: 'Dens premolaris primus', pm2: 'Dens premolaris secundus', m1: 'Dens molaris primus', m2: 'Dens molaris secundus', m3: 'Dens molaris tertius (dens serotinus)' }[tipo],
            local: `Arcada ${lado}, ${pos}ª posição a partir da linha média. FDI ${FDI[arcada][0]}${pos} (direito) e ${FDI[arcada][1]}${pos} (esquerdo). Erupção: ${ERUPCAO[arcada][tipo]}.`,
            funcao: FUNCAO[tipo],
            relacoes: `Coroa média de ${String(d[1]).replace('.', ',')} mm (mésio-distal) × ${String(d[3]).replace('.', ',')} mm (vestíbulo-lingual) e ${String(d[2]).replace('.', ',')} mm de altura; raiz de cerca de ${String(d[4]).replace('.', ',')} mm: ${RAIZ_TXT[arcada][tipo]}.`,
            clinica: CLINICA[tipo],
            pre: { sin: sinonimos(arcada, tipo), pergunta: 'Que dente é este? (tipo e arcada, ou o número FDI)', campos: [{ rotulo: 'Arcada', aceitos: arcada === 'sup' ? ['superior', 'arcada superior', 'maxila', 'maxilar', 'de cima'] : ['inferior', 'arcada inferior', 'mandíbula', 'mandibular', 'de baixo'] }] },
        });
    });
}
/* nomes certos ("Incisivos centrais superiores", "1ºs molares inferiores") */
for (const e of E) if (e.id.startsWith('dente-')) {
    const [, arc, tipo] = e.id.split('-');
    const lado = arc === 'sup' ? 'superiores' : 'inferiores';
    const n = { ic: 'Incisivos centrais', il: 'Incisivos laterais', c: 'Caninos', pm1: 'Primeiros pré-molares', pm2: 'Segundos pré-molares', m1: 'Primeiros molares', m2: 'Segundos molares', m3: 'Terceiros molares (sisos)' }[tipo];
    const pos = ORDEM.indexOf(tipo) + 1;
    e.nome = `${n} ${lado} (${FDI[arc][0]}${pos} e ${FDI[arc][1]}${pos})`;
}
export const ESTRUTURAS_DENTES = E;