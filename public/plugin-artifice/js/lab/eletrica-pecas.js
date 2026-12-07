/*
 * Bancada de circuitos — catálogo de componentes, símbolos (IEC 60617 / ABNT) e utilidades de unidades.
 * Coordenadas locais em px de mundo; a grade tem G = 20 px. Terminais sempre caem em pontos da grade.
 */

export const G = 20;

/* ---------- unidades SI ---------- */

const PREFIXOS = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];

/** 0.0047 → "4,7 m" + unidade. */
export function si(v, unid = '', casas = 3) {
    if (v === null || v === undefined || Number.isNaN(v)) return '—';
    if (!Number.isFinite(v)) return (v < 0 ? '−' : '') + '∞ ' + unid;
    const a = Math.abs(v);
    if (a < 1e-13) return '0 ' + unid;
    let p = PREFIXOS.find(([f]) => a >= f * 0.9995) || PREFIXOS[PREFIXOS.length - 1];
    let n = v / p[0];
    let txt = Number(n.toPrecision(casas)).toString();
    if (Math.abs(Number(txt)) >= 1000 && p[0] < 1e9) { p = PREFIXOS[PREFIXOS.indexOf(p) - 1]; txt = Number((v / p[0]).toPrecision(casas)).toString(); }
    return txt.replace('-', '−').replace('.', ',') + ' ' + p[1] + unid;
}

const MULT = { G: 1e9, M: 1e6, k: 1e3, K: 1e3, m: 1e-3, u: 1e-6, 'µ': 1e-6, 'μ': 1e-6, n: 1e-9, p: 1e-12 };

/** Lê "4k7", "4,7 kΩ", "100u", "2.2n", "1M", "10 mA" → número (null se inválido). */
export function lerSI(txt) {
    if (typeof txt === 'number') return txt;
    let s = String(txt ?? '').trim().replace(/\s+/g, '').replace(',', '.').replace('−', '-');
    s = s.replace(/(Ω|ohm|ohms|V|A|F|H|W|Hz|s|°)$/i, (m) => (/^m$/.test(m) ? m : ''));
    if (!s) return null;
    const m4k7 = s.match(/^(-?\d+)([GMkKmuµμnp])(\d+)$/);
    if (m4k7) return Number(m4k7[1] + '.' + m4k7[3]) * MULT[m4k7[2]];
    const m = s.match(/^(-?\d*\.?\d+(?:e-?\d+)?)([GMkKmuµμnp]?)$/);
    if (!m) return null;
    const v = Number(m[1]) * (m[2] ? MULT[m[2]] : 1);
    return Number.isFinite(v) ? v : null;
}

/* ---------- geometria ---------- */

/** Ponto local → mundo, com rotação em passos de 90° (horário, y para baixo) e espelho horizontal. */
export function paraMundo(c, x, y) {
    if (c.esp) x = -x;
    for (let i = 0; i < ((c.rot || 0) % 4 + 4) % 4; i++) [x, y] = [-y, x];
    return [c.x + x, c.y + y];
}

export function terminais(c) {
    const t = TIPOS[c.tipo];
    if (!t) return [];
    return termsDe(c).map(([x, y]) => paraMundo(c, x, y));
}

function termsDe(c) {
    const t = TIPOS[c.tipo];
    return typeof t.terms === 'function' ? t.terms(c) : t.terms;
}
export function nomesTerminais(c) { return termsDe(c).map((t) => t[2] || ''); }

/** Caixa no mundo [x0, y0, x1, y1]. */
export function caixaMundo(c) {
    const [a, b, d, e] = TIPOS[c.tipo].caixa;
    const p = [paraMundo(c, a, b), paraMundo(c, d, e)];
    return [Math.min(p[0][0], p[1][0]), Math.min(p[0][1], p[1][1]), Math.max(p[0][0], p[1][0]), Math.max(p[0][1], p[1][1])];
}

/* ---------- desenho ---------- */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Texto que não gira junto com o símbolo. */
function txt(c, x, y, s, extra = '', cls = '') {
    const ang = ((c.rot || 0) % 4) * 90;
    return `<g transform="translate(${x} ${y}) scale(${c.esp ? -1 : 1} 1) rotate(${-ang})"><text class="el-tx ${cls}" text-anchor="middle" dominant-baseline="central" ${extra}>${esc(s)}</text></g>`;
}
const tr = (d, extra = '') => `<path class="el-tr" d="${d}" ${extra}/>`;
const pr = (d, extra = '') => `<path class="el-pr" d="${d}" ${extra}/>`;

export const CORES_LED = {
    vermelho: { nome: 'Vermelho', cor: '#ff3b3b', vf: 1.8 },
    laranja: { nome: 'Laranja', cor: '#ff8a2a', vf: 2.0 },
    amarelo: { nome: 'Amarelo', cor: '#ffd23b', vf: 2.1 },
    verde: { nome: 'Verde', cor: '#3bff6e', vf: 2.2 },
    azul: { nome: 'Azul', cor: '#3b8bff', vf: 3.0 },
    branco: { nome: 'Branco', cor: '#f4f6ff', vf: 3.1 },
    ir: { nome: 'Infravermelho', cor: '#b0476a', vf: 1.2 },
};

const PORTAS = {
    and: { nome: 'Porta AND (E)', sim: '&', neg: false, f: (a, b) => a && b },
    or: { nome: 'Porta OR (OU)', sim: '≥1', neg: false, f: (a, b) => a || b },
    nand: { nome: 'Porta NAND', sim: '&', neg: true, f: (a, b) => !(a && b) },
    nor: { nome: 'Porta NOR', sim: '≥1', neg: true, f: (a, b) => !(a || b) },
    xor: { nome: 'Porta XOR (OU exclusivo)', sim: '=1', neg: false, f: (a, b) => a !== b },
    not: { nome: 'Porta NOT (inversora)', sim: '1', neg: true, f: (a) => !a },
};
export { PORTAS };

const DOIS = [[-40, 0, '1'], [40, 0, '2']];
const VERT = [[0, -40, '+'], [0, 40, '−']];

function porta(tipo) {
    const P = PORTAS[tipo];
    const um = tipo === 'not';
    return {
        nome: P.nome, cat: 'Lógica', prefixo: 'U', porta: tipo,
        terms: um ? [[-40, 0, 'A'], [40, 0, 'S']] : [[-40, -20, 'A'], [-40, 20, 'B'], [40, 0, 'S']],
        caixa: [-40, -32, 40, 32],
        params: {},
        desenhar: (c) => (um ? tr('M-40 0H-20') : tr('M-40 -20H-20M-40 20H-20'))
            + `<rect class="el-tr el-fu" x="-20" y="-28" width="40" height="56" rx="2"/>`
            + (P.neg ? `<circle class="el-tr el-fu" cx="24" cy="0" r="4"/>` + tr('M28 0H40') : tr('M20 0H40'))
            + txt(c, 0, 0, P.sim, 'font-size="15"'),
    };
}

/**
 * Catálogo. params: { chave: { rotulo, unid, padrao, tipo: 'num'|'sel'|'bool', opcoes, min, max } }.
 * nominal: texto curto mostrado no rótulo.
 */
export const TIPOS = {
    fonte_cc: {
        nome: 'Fonte de tensão CC', cat: 'Fontes', prefixo: 'V', terms: VERT, caixa: [-20, -40, 20, 40],
        params: { V: { rotulo: 'Tensão', unid: 'V', padrao: 5 } },
        nominal: (c) => si(c.p.V, 'V'),
        desenhar: (c) => tr('M0 -40V-18M0 18V40') + `<circle class="el-tr el-fu" r="18"/>` + txt(c, 0, -8, '+') + txt(c, 0, 8, '−'),
    },
    bateria: {
        nome: 'Bateria', cat: 'Fontes', prefixo: 'B', terms: VERT, caixa: [-18, -40, 18, 40],
        params: { V: { rotulo: 'Tensão (f.e.m.)', unid: 'V', padrao: 9 }, r: { rotulo: 'Resistência interna', unid: 'Ω', padrao: 0.5, min: 0 } },
        nominal: (c) => si(c.p.V, 'V'),
        desenhar: (c) => tr('M0 -40V-5M0 5V40M-16 -5H16') + tr('M-8 5H8', 'stroke-width="4"') + txt(c, 13, -15, '+', 'font-size="11"'),
    },
    fonte_i: {
        nome: 'Fonte de corrente', cat: 'Fontes', prefixo: 'I', terms: VERT, caixa: [-20, -40, 20, 40],
        params: { I: { rotulo: 'Corrente', unid: 'A', padrao: 0.01 } },
        nominal: (c) => si(c.p.I, 'A'),
        desenhar: () => tr('M0 -40V-18M0 18V40') + `<circle class="el-tr el-fu" r="18"/>` + tr('M0 11V-8') + pr('M-5 -5L0 -12L5 -5Z'),
    },
    fonte_ca: {
        nome: 'Fonte CA (senoidal)', cat: 'Fontes', prefixo: 'V', terms: VERT, caixa: [-20, -40, 20, 40],
        params: {
            Vp: { rotulo: 'Amplitude (pico)', unid: 'V', padrao: 10 },
            f: { rotulo: 'Frequência', unid: 'Hz', padrao: 60, min: 0 },
            fase: { rotulo: 'Fase', unid: '°', padrao: 0 },
            off: { rotulo: 'Nível CC (offset)', unid: 'V', padrao: 0 },
        },
        nominal: (c) => si(c.p.Vp, 'Vp') + ' ' + si(c.p.f, 'Hz'),
        desenhar: (c) => tr('M0 -40V-18M0 18V40') + `<circle class="el-tr el-fu" r="18"/>` + tr('M-11 0C-8 -12 -3 -12 0 0S8 12 11 0') + txt(c, 0, -26, '+', 'font-size="10"'),
    },
    resistor: {
        nome: 'Resistor', cat: 'Passivos', prefixo: 'R', terms: DOIS, caixa: [-40, -10, 40, 10],
        params: { R: { rotulo: 'Resistência', unid: 'Ω', padrao: 1000, min: 1e-3 }, Pmax: { rotulo: 'Potência nominal', unid: 'W', padrao: 0.25, min: 1e-3 } },
        nominal: (c) => si(c.p.R, 'Ω'),
        desenhar: () => tr('M-40 0H-20M20 0H40') + `<rect class="el-tr el-fu" x="-20" y="-8" width="40" height="16"/>`,
    },
    potenciometro: {
        nome: 'Potenciômetro', cat: 'Passivos', prefixo: 'RV', terms: [[-40, 0, 'A'], [40, 0, 'B'], [0, -40, 'cursor']], caixa: [-40, -40, 40, 10],
        params: {
            R: { rotulo: 'Resistência total', unid: 'Ω', padrao: 10000, min: 1 },
            pos: { rotulo: 'Posição do cursor (0–1)', unid: '', padrao: 0.5, min: 0, max: 1 },
            Pmax: { rotulo: 'Potência nominal', unid: 'W', padrao: 0.25, min: 1e-3 },
        },
        nominal: (c) => si(c.p.R, 'Ω') + ' @' + Math.round(c.p.pos * 100) + '%',
        desenhar: (c) => {
            const xc = -20 + 40 * Math.min(1, Math.max(0, c.p.pos));
            return tr('M-40 0H-20M20 0H40') + `<rect class="el-tr el-fu" x="-20" y="-8" width="40" height="16"/>` + tr(`M0 -40V-24H${xc}V-15`) + pr(`M${xc - 4} -16L${xc} -9L${xc + 4} -16Z`);
        },
    },
    capacitor: {
        nome: 'Capacitor', cat: 'Passivos', prefixo: 'C', terms: [[-40, 0, '+'], [40, 0, '−']], caixa: [-40, -16, 40, 16],
        params: {
            C: { rotulo: 'Capacitância', unid: 'F', padrao: 100e-6, min: 1e-15 },
            Vmax: { rotulo: 'Tensão nominal', unid: 'V', padrao: 16, min: 0.1 },
            polar: { rotulo: 'Eletrolítico (polarizado)', tipo: 'bool', padrao: true },
        },
        nominal: (c) => si(c.p.C, 'F'),
        desenhar: (c) => tr('M-40 0H-5M5 0H40M-5 -14V14') + (c.p.polar ? tr('M10 -14Q3 0 10 14') + txt(c, -13, -11, '+', 'font-size="11"') : tr('M5 -14V14')),
    },
    indutor: {
        nome: 'Indutor', cat: 'Passivos', prefixo: 'L', terms: DOIS, caixa: [-40, -10, 40, 4],
        params: { L: { rotulo: 'Indutância', unid: 'H', padrao: 0.1, min: 1e-12 } },
        nominal: (c) => si(c.p.L, 'H'),
        desenhar: () => tr('M-40 0H-24a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0H40'),
    },
    lampada: {
        nome: 'Lâmpada', cat: 'Passivos', prefixo: 'H', terms: DOIS, caixa: [-40, -18, 40, 18],
        params: { Vn: { rotulo: 'Tensão nominal', unid: 'V', padrao: 6, min: 0.1 }, Pn: { rotulo: 'Potência nominal', unid: 'W', padrao: 0.5, min: 1e-3 } },
        nominal: (c) => si(c.p.Vn, 'V') + ' ' + si(c.p.Pn, 'W'),
        desenhar: () => `<circle class="din-brilho" r="26" fill="#ffd166" opacity="0"/>` + tr('M-40 0H-16M16 0H40') + `<circle class="el-tr el-fu din-bulbo" r="16"/>` + tr('M-11 -11L11 11M11 -11L-11 11'),
    },
    fusivel: {
        nome: 'Fusível', cat: 'Passivos', prefixo: 'F', terms: DOIS, caixa: [-40, -9, 40, 9],
        params: { In: { rotulo: 'Corrente nominal', unid: 'A', padrao: 0.5, min: 1e-3 } },
        nominal: (c) => si(c.p.In, 'A'),
        desenhar: (c, e) => `<rect class="el-tr el-fu" x="-20" y="-7" width="40" height="14"/>` + (e?.queimado ? tr('M-40 0H-8M8 0H40') + tr('M-8 0l4 -5M8 0l-4 5', 'stroke="#f2667a"') : tr('M-40 0H40')),
    },
    diodo: {
        nome: 'Diodo retificador', cat: 'Semicondutores', prefixo: 'D', terms: [[-40, 0, 'A'], [40, 0, 'K']], caixa: [-40, -12, 40, 12],
        params: { Imax: { rotulo: 'Corrente máxima', unid: 'A', padrao: 1, min: 1e-3 } },
        nominal: () => '1N4007',
        desenhar: () => tr('M-40 0H-10M10 0H40M10 -11V11') + pr('M-10 -11L10 0L-10 11Z'),
    },
    led: {
        nome: 'LED', cat: 'Semicondutores', prefixo: 'LED', terms: [[-40, 0, 'A'], [40, 0, 'K']], caixa: [-40, -24, 40, 12],
        params: {
            cor: { rotulo: 'Cor', tipo: 'sel', padrao: 'vermelho', opcoes: Object.fromEntries(Object.entries(CORES_LED).map(([k, v]) => [k, `${v.nome} (Vf ≈ ${String(v.vf).replace('.', ',')} V)`])) },
            In: { rotulo: 'Corrente nominal', unid: 'A', padrao: 0.02, min: 1e-4 },
            Imax: { rotulo: 'Corrente máxima', unid: 'A', padrao: 0.03, min: 1e-4 },
        },
        nominal: (c) => CORES_LED[c.p.cor]?.nome || '',
        desenhar: (c) => {
            const cor = CORES_LED[c.p.cor]?.cor || '#ff3b3b';
            return `<circle class="din-brilho" cx="0" cy="0" r="24" fill="${cor}" opacity="0"/>` + tr('M-40 0H-10M10 0H40M10 -11V11')
                + `<path d="M-10 -11L10 0L-10 11Z" fill="${cor}" fill-opacity=".35" class="el-tr"/>`
                + tr('M0 -14l8 -8M8 -14l8 -8') + pr('M9 -24l-1 5l-4 -4ZM17 -24l-1 5l-4 -4Z');
        },
    },
    zener: {
        nome: 'Diodo Zener', cat: 'Semicondutores', prefixo: 'DZ', terms: [[-40, 0, 'A'], [40, 0, 'K']], caixa: [-40, -15, 40, 15],
        params: { Vz: { rotulo: 'Tensão Zener', unid: 'V', padrao: 5.1, min: 0.5 }, Pmax: { rotulo: 'Potência máxima', unid: 'W', padrao: 0.5, min: 1e-3 } },
        nominal: (c) => si(c.p.Vz, 'V'),
        desenhar: () => tr('M-40 0H-10M10 0H40M5 -15L10 -11V11L15 15') + pr('M-10 -11L10 0L-10 11Z'),
    },
    npn: {
        nome: 'Transistor NPN', cat: 'Semicondutores', prefixo: 'Q', terms: [[-40, 0, 'B'], [20, -40, 'C'], [20, 40, 'E']], caixa: [-40, -40, 30, 40],
        params: { beta: { rotulo: 'Ganho β (hFE)', unid: '', padrao: 100, min: 1 }, Icmax: { rotulo: 'Ic máxima', unid: 'A', padrao: 0.6, min: 1e-3 } },
        nominal: (c) => 'β = ' + c.p.beta,
        desenhar: () => `<circle class="el-tr el-fu" cx="4" cy="0" r="25"/>` + tr('M-40 0H-8M-8 -15V15M-8 -6L20 -22V-40M-8 6L20 22V40') + pr('M20 22L9 21L14 13Z'),
    },
    chave: {
        nome: 'Chave (interruptor)', cat: 'Chaves', prefixo: 'S', terms: DOIS, caixa: [-40, -20, 40, 6], alternavel: true,
        params: { fechada: { rotulo: 'Fechada', tipo: 'bool', padrao: false } },
        nominal: (c) => (c.p.fechada ? 'fechada' : 'aberta'),
        desenhar: (c) => tr('M-40 0H-20M20 0H40') + `<circle class="el-tr el-fu" cx="-20" r="3"/><circle class="el-tr el-fu" cx="20" r="3"/>` + tr(c.p.fechada ? 'M-18 -1L19 -4' : 'M-18 -1L14 -20'),
    },
    botao: {
        nome: 'Botão (pulsador NA)', cat: 'Chaves', prefixo: 'SB', terms: DOIS, caixa: [-40, -26, 40, 6], alternavel: true, momentaneo: true,
        params: {},
        nominal: () => 'NA',
        desenhar: (c, e) => {
            const y = e?.apertado ? -3 : -11;
            return tr('M-40 0H-20M20 0H40') + `<circle class="el-tr el-fu" cx="-20" r="3"/><circle class="el-tr el-fu" cx="20" r="3"/>` + tr(`M-22 ${y}H22M0 ${y}V${y - 12}M-8 ${y - 12}H8`);
        },
    },
    rele: {
        nome: 'Relé (contato NA)', cat: 'Chaves', prefixo: 'K', terms: [[-40, -40, 'bobina+'], [-40, 40, 'bobina−'], [40, -40, 'COM'], [40, 40, 'NA']], caixa: [-52, -40, 56, 40],
        params: { Rb: { rotulo: 'Resistência da bobina', unid: 'Ω', padrao: 100, min: 1 }, Iat: { rotulo: 'Corrente de atuação', unid: 'A', padrao: 0.03, min: 1e-4 } },
        nominal: (c) => si(c.p.Rb, 'Ω'),
        desenhar: (c, e) => tr('M-40 -40V-16M-40 16V40M40 -40V-14M40 40V14') + `<rect class="el-tr el-fu" x="-50" y="-16" width="20" height="32"/>` + tr('M-50 16L-30 -16')
            + tr(e?.ligado ? 'M40 -14L42 14' : 'M40 -14L54 10') + tr('M-30 0H42', 'stroke-dasharray="4 4" stroke-width="1.2"'),
    },
    motor: {
        nome: 'Motor CC', cat: 'Cargas', prefixo: 'M', terms: [[-40, 0, '+'], [40, 0, '−']], caixa: [-40, -20, 40, 20],
        params: {
            Ra: { rotulo: 'Resistência de armadura', unid: 'Ω', padrao: 2, min: 1e-3 },
            k: { rotulo: 'Constante k (V·s/rad)', unid: '', padrao: 0.01, min: 1e-6 },
            J: { rotulo: 'Inércia J (kg·m²)', unid: '', padrao: 1e-5, min: 1e-9 },
            b: { rotulo: 'Atrito viscoso b (N·m·s)', unid: '', padrao: 1e-5, min: 1e-9 },
        },
        nominal: (c) => si(c.p.Ra, 'Ω'),
        desenhar: (c) => tr('M-40 0H-18M18 0H40') + `<circle class="el-tr el-fu" r="18"/>` + `<g class="din-rotor"><path class="el-tr" d="M0 -14V-9" stroke-width="2.4"/></g>` + txt(c, 0, 1, 'M', 'font-size="15"'),
    },
    amperimetro: {
        nome: 'Amperímetro', cat: 'Medidores', prefixo: 'AM', terms: [[-40, 0, '+'], [40, 0, '−']], caixa: [-40, -16, 40, 16], medidor: 'A',
        params: {},
        desenhar: (c) => tr('M-40 0H-16M16 0H40') + `<circle class="el-tr el-fu" r="16"/>` + txt(c, 0, 1, 'A', 'font-size="15"') + txt(c, -26, -9, '+', 'font-size="10"'),
    },
    voltimetro: {
        nome: 'Voltímetro', cat: 'Medidores', prefixo: 'VM', terms: [[-40, 0, '+'], [40, 0, '−']], caixa: [-40, -16, 40, 16], medidor: 'V',
        params: {},
        desenhar: (c) => tr('M-40 0H-16M16 0H40') + `<circle class="el-tr el-fu" r="16"/>` + txt(c, 0, 1, 'V', 'font-size="15"') + txt(c, -26, -9, '+', 'font-size="10"'),
    },
    ohmimetro: {
        nome: 'Ohmímetro', cat: 'Medidores', prefixo: 'OM', terms: [[-40, 0, '+'], [40, 0, '−']], caixa: [-40, -16, 40, 16], medidor: 'Ω',
        params: {},
        desenhar: (c) => tr('M-40 0H-16M16 0H40') + `<circle class="el-tr el-fu" r="16"/>` + txt(c, 0, 1, 'Ω', 'font-size="15"'),
    },
    terra: {
        nome: 'Terra (referência 0 V)', cat: 'Fontes', prefixo: 'GND', terms: [[0, 0, 'GND']], caixa: [-16, -2, 16, 24], semRotulo: true,
        params: {},
        desenhar: () => tr('M0 0V12M-14 12H14M-9 17H9M-4 22H4'),
    },
    entrada: {
        nome: 'Entrada lógica (0/1)', cat: 'Lógica', prefixo: 'IN', terms: [[40, 0, 'S']], caixa: [-30, -14, 40, 14], alternavel: true,
        params: { nivel: { rotulo: 'Nível alto (1)', tipo: 'bool', padrao: false } },
        nominal: (c) => (c.p.nivel ? '1' : '0'),
        desenhar: (c) => `<rect class="el-tr ${c.p.nivel ? 'el-ativo' : 'el-fu'}" x="-30" y="-13" width="40" height="26" rx="6"/>` + tr('M10 0H40') + txt(c, -10, 1, c.p.nivel ? '1' : '0', 'font-size="15"', 'el-forte'),
    },
    saida: {
        nome: 'Saída lógica (sonda)', cat: 'Lógica', prefixo: 'OUT', terms: [[-40, 0, 'E']], caixa: [-40, -14, 18, 14],
        params: {},
        desenhar: (c) => tr('M-40 0H-10') + `<circle class="el-tr el-fu din-sonda" cx="2" cy="0" r="12"/>` + txt(c, 2, 1, '?', 'font-size="12"', 'din-sonda-txt'),
    },
    and: porta('and'), or: porta('or'), not: porta('not'), nand: porta('nand'), nor: porta('nor'), xor: porta('xor'),
};

export const CATEGORIAS = ['Fontes', 'Passivos', 'Semicondutores', 'Chaves', 'Cargas', 'Medidores', 'Lógica'];

export function novoComponente(tipo, x, y, extra = {}) {
    const t = TIPOS[tipo];
    const p = {};
    for (const [k, d] of Object.entries(t.params)) p[k] = d.padrao;
    return { tipo, x, y, rot: 0, esp: false, rotulo: '', cor: '', p, ...extra, p: { ...p, ...(extra.p || {}) } };
}

/** Garante parâmetros válidos (para dados salvos antigos ou incompletos). */
export function normalizar(c) {
    const t = TIPOS[c.tipo];
    if (!t) return null;
    c.p = c.p || {};
    for (const [k, d] of Object.entries(t.params)) {
        if (d.tipo === 'texto') c.p[k] = String(c.p[k] ?? d.padrao).slice(0, 30000);
        else if (d.tipo === 'bool') c.p[k] = !!(c.p[k] ?? d.padrao);
        else if (d.tipo === 'sel') c.p[k] = d.opcoes[c.p[k]] ? c.p[k] : d.padrao;
        else {
            let v = Number(c.p[k]);
            if (!Number.isFinite(v)) v = d.padrao;
            if (d.min !== undefined) v = Math.max(d.min, v);
            if (d.max !== undefined) v = Math.min(d.max, v);
            c.p[k] = v;
        }
    }
    c.x = Math.round((Number(c.x) || 0) / G) * G;
    c.y = Math.round((Number(c.y) || 0) / G) * G;
    c.rot = ((Number(c.rot) || 0) % 4 + 4) % 4;
    c.esp = !!c.esp;
    return c;
}

/** Caminho ortogonal de um fio: [a, canto, b] (ou [a, b] se reto). */
export function caminhoFio(f) {
    const [ax, ay] = f.a, [bx, by] = f.b;
    if (ax === bx || ay === by) return [f.a, f.b];
    return f.dobra === 'v' ? [f.a, [ax, by], f.b] : [f.a, [bx, ay], f.b];
}
