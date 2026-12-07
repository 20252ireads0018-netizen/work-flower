/*
 * Dados químicos do laboratório de engenharia química.
 * Valores a 25 °C e 1 atm, salvo indicação. Fontes de referência dos valores tabelados:
 * IUPAC (massas atômicas padrão abreviadas), CRC Handbook of Chemistry and Physics (solubilidades,
 * densidades, Kps, pKa), NBS Tables of Chemical Thermodynamic Properties (ΔHf°).
 */

/* ---------- elementos (símbolo | nome | massa atômica | eletronegatividade de Pauling) ---------- */
const EL_TXT = `H|Hidrogênio|1.008|2.20
He|Hélio|4.0026|
Li|Lítio|6.94|0.98
Be|Berílio|9.0122|1.57
B|Boro|10.81|2.04
C|Carbono|12.011|2.55
N|Nitrogênio|14.007|3.04
O|Oxigênio|15.999|3.44
F|Flúor|18.998|3.98
Ne|Neônio|20.180|
Na|Sódio|22.990|0.93
Mg|Magnésio|24.305|1.31
Al|Alumínio|26.982|1.61
Si|Silício|28.085|1.90
P|Fósforo|30.974|2.19
S|Enxofre|32.06|2.58
Cl|Cloro|35.45|3.16
Ar|Argônio|39.948|
K|Potássio|39.098|0.82
Ca|Cálcio|40.078|1.00
Sc|Escândio|44.956|1.36
Ti|Titânio|47.867|1.54
V|Vanádio|50.942|1.63
Cr|Cromo|51.996|1.66
Mn|Manganês|54.938|1.55
Fe|Ferro|55.845|1.83
Co|Cobalto|58.933|1.88
Ni|Níquel|58.693|1.91
Cu|Cobre|63.546|1.90
Zn|Zinco|65.38|1.65
Ga|Gálio|69.723|1.81
Ge|Germânio|72.630|2.01
As|Arsênio|74.922|2.18
Se|Selênio|78.971|2.55
Br|Bromo|79.904|2.96
Kr|Criptônio|83.798|3.00
Rb|Rubídio|85.468|0.82
Sr|Estrôncio|87.62|0.95
Y|Ítrio|88.906|1.22
Zr|Zircônio|91.224|1.33
Nb|Nióbio|92.906|1.6
Mo|Molibdênio|95.95|2.16
Tc|Tecnécio|[98]|1.9
Ru|Rutênio|101.07|2.2
Rh|Ródio|102.91|2.28
Pd|Paládio|106.42|2.20
Ag|Prata|107.87|1.93
Cd|Cádmio|112.41|1.69
In|Índio|114.82|1.78
Sn|Estanho|118.71|1.96
Sb|Antimônio|121.76|2.05
Te|Telúrio|127.60|2.1
I|Iodo|126.90|2.66
Xe|Xenônio|131.29|2.6
Cs|Césio|132.91|0.79
Ba|Bário|137.33|0.89
La|Lantânio|138.91|1.10
Ce|Cério|140.12|1.12
Pr|Praseodímio|140.91|1.13
Nd|Neodímio|144.24|1.14
Pm|Promécio|[145]|1.13
Sm|Samário|150.36|1.17
Eu|Európio|151.96|1.2
Gd|Gadolínio|157.25|1.2
Tb|Térbio|158.93|1.1
Dy|Disprósio|162.50|1.22
Ho|Hólmio|164.93|1.23
Er|Érbio|167.26|1.24
Tm|Túlio|168.93|1.25
Yb|Itérbio|173.05|1.1
Lu|Lutécio|174.97|1.27
Hf|Háfnio|178.49|1.3
Ta|Tântalo|180.95|1.5
W|Tungstênio|183.84|2.36
Re|Rênio|186.21|1.9
Os|Ósmio|190.23|2.2
Ir|Irídio|192.22|2.20
Pt|Platina|195.08|2.28
Au|Ouro|196.97|2.54
Hg|Mercúrio|200.59|2.00
Tl|Tálio|204.38|1.62
Pb|Chumbo|207.2|2.33
Bi|Bismuto|208.98|2.02
Po|Polônio|[209]|2.0
At|Astato|[210]|2.2
Rn|Radônio|[222]|2.2
Fr|Frâncio|[223]|0.7
Ra|Rádio|[226]|0.9
Ac|Actínio|[227]|1.1
Th|Tório|232.04|1.3
Pa|Protactínio|231.04|1.5
U|Urânio|238.03|1.38
Np|Netúnio|[237]|1.36
Pu|Plutônio|[244]|1.28
Am|Amerício|[243]|1.3
Cm|Cúrio|[247]|1.3
Bk|Berquélio|[247]|1.3
Cf|Califórnio|[251]|1.3
Es|Einstênio|[252]|1.3
Fm|Férmio|[257]|1.3
Md|Mendelévio|[258]|1.3
No|Nobélio|[259]|1.3
Lr|Laurêncio|[266]|1.3
Rf|Rutherfórdio|[267]|
Db|Dúbnio|[268]|
Sg|Seabórgio|[269]|
Bh|Bóhrio|[270]|
Hs|Hássio|[269]|
Mt|Meitnério|[278]|
Ds|Darmstádtio|[281]|
Rg|Roentgênio|[282]|
Cn|Copernício|[285]|
Nh|Nihônio|[286]|
Fl|Fleróvio|[289]|
Mc|Moscóvio|[290]|
Lv|Livermório|[293]|
Ts|Tenesso|[294]|
Og|Oganessônio|[294]|`;

const FAMILIAS = {
    alcalino: { nome: 'Metal alcalino', cor: '#ff8a5b', z: [3, 11, 19, 37, 55, 87] },
    terroso: { nome: 'Metal alcalinoterroso', cor: '#ffd166', z: [4, 12, 20, 38, 56, 88] },
    outros: { nome: 'Outro metal (pós-transição)', cor: '#94a3b8', z: [13, 31, 49, 50, 81, 82, 83, 84, 113, 114, 115, 116] },
    semimetal: { nome: 'Semimetal (metaloide)', cor: '#4de2c5', z: [5, 14, 32, 33, 51, 52] },
    naometal: { nome: 'Não metal', cor: '#7bd88f', z: [1, 6, 7, 8, 15, 16, 34] },
    halogenio: { nome: 'Halogênio', cor: '#e879f9', z: [9, 17, 35, 53, 85, 117] },
    nobre: { nome: 'Gás nobre', cor: '#a78bfa', z: [2, 10, 18, 36, 54, 86, 118] },
};
export const NOMES_FAMILIA = {
    ...Object.fromEntries(Object.entries(FAMILIAS).map(([k, v]) => [k, { nome: v.nome, cor: v.cor }])),
    transicao: { nome: 'Metal de transição', cor: '#8fb3ff' },
    lantanideo: { nome: 'Lantanídeo', cor: '#f9a8d4' },
    actinideo: { nome: 'Actinídeo', cor: '#fca5a5' },
};

function posicao(z) {
    const inicios = [1, 3, 11, 19, 37, 55, 87, 119];
    let p = 0;
    while (z >= inicios[p + 1]) p++;
    const idx = z - inicios[p];
    const periodo = p + 1;
    if (periodo === 1) return { periodo, grupo: z === 1 ? 1 : 18, linha: 1, coluna: z === 1 ? 1 : 18 };
    if (periodo <= 3) { const g = idx < 2 ? idx + 1 : idx + 10; return { periodo, grupo: g, linha: periodo, coluna: g }; }
    if (periodo <= 5) return { periodo, grupo: idx + 1, linha: periodo, coluna: idx + 1 };
    if (idx < 2) return { periodo, grupo: idx + 1, linha: periodo, coluna: idx + 1 };
    if (idx <= 16) return { periodo, grupo: 3, linha: periodo + 3, coluna: idx + 1, serieF: true };
    const g = idx - 13;
    return { periodo, grupo: g, linha: periodo, coluna: g };
}

export const ELEMENTOS = EL_TXT.trim().split('\n').map((l, i) => {
    const [s, nome, m, x] = l.split('|');
    const z = i + 1;
    let familia = Object.keys(FAMILIAS).find((k) => FAMILIAS[k].z.includes(z));
    if (!familia) familia = z >= 57 && z <= 71 ? 'lantanideo' : z >= 89 && z <= 103 ? 'actinideo' : 'transicao';
    return { z, s, nome, massa: parseFloat(m.replace(/[[\]]/g, '')), estimada: m.startsWith('['), x: x ? parseFloat(x) : null, familia, ...posicao(z) };
});
export const SIMB = Object.fromEntries(ELEMENTOS.map((e) => [e.s, e]));

/** Configuração eletrônica pelo diagrama de Pauling (Aufbau), com as exceções mais cobradas. */
const SUBNIVEIS = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p', '6s', '4f', '5d', '6p', '7s', '5f', '6d', '7p'];
const EXCECOES = { 24: '[Ar] 3d⁵ 4s¹', 29: '[Ar] 3d¹⁰ 4s¹', 42: '[Kr] 4d⁵ 5s¹', 46: '[Kr] 4d¹⁰', 47: '[Kr] 4d¹⁰ 5s¹', 78: '[Xe] 4f¹⁴ 5d⁹ 6s¹', 79: '[Xe] 4f¹⁴ 5d¹⁰ 6s¹' };
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻' };
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
export const sobrescrito = (t) => String(t).split('').map((c) => SUP[c] ?? c).join('');
export function configuracao(z) {
    if (EXCECOES[z]) return EXCECOES[z] + ' (exceção ao diagrama)';
    let resto = z;
    const partes = [];
    for (const s of SUBNIVEIS) {
        if (resto <= 0) break;
        const cap = { s: 2, p: 6, d: 10, f: 14 }[s[1]];
        const n = Math.min(cap, resto);
        partes.push(s + sobrescrito(n));
        resto -= n;
    }
    return partes.join(' ');
}

/* ---------- fórmulas ---------- */

const SUB_INV = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
const SUP_INV = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '-' };

/** Normaliza o que o usuário digita: subscritos unicode, sobrescritos de carga, "·" de hidrato. */
export function normalizarFormula(txt) {
    let s = String(txt || '').trim().replace(/\s+/g, '');
    const sup = s.match(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+$/);
    if (sup) s = s.slice(0, sup.index) + '^' + sup[0].split('').map((c) => SUP_INV[c]).join('');
    s = s.replace(/[₀-₉]/g, (c) => SUB_INV[c]).replace(/[·•*]/g, '.');
    s = s.replace(/\{(\d*[+-])\}$/, '^$1');
    return s;
}

function contarAtomos(s) {
    const pilha = [{}];
    let i = 0;
    while (i < s.length) {
        const c = s[i];
        if (c === '(' || c === '[') { pilha.push({}); i++; continue; }
        if (c === ')' || c === ']') {
            i++;
            let n = '';
            while (/\d/.test(s[i] || '')) n += s[i++];
            if (pilha.length < 2) throw new Error('Parênteses desbalanceados');
            const g = pilha.pop();
            const topo = pilha[pilha.length - 1];
            for (const e in g) topo[e] = (topo[e] || 0) + g[e] * (n ? +n : 1);
            continue;
        }
        const m = s.slice(i).match(/^([A-Z][a-z]?)(\d*)/);
        if (!m) throw new Error(`Não entendi "${s.slice(i)}"`);
        let sim = m[1], qtd = m[2];
        if (!SIMB[sim] && sim.length === 2) { sim = sim[0]; qtd = ''; }
        if (!SIMB[sim]) throw new Error(`Elemento desconhecido: ${m[1]}`);
        const topo = pilha[pilha.length - 1];
        const avanco = sim.length + qtd.length;
        topo[sim] = (topo[sim] || 0) + (qtd ? +qtd : 1);
        i += avanco;
    }
    if (pilha.length !== 1) throw new Error('Parênteses desbalanceados');
    return pilha[0];
}

/** "CuSO4.5H2O" → { el: {Cu:1,S:1,O:9,H:10}, z: 0 }; "SO4^2-" → { el:{S:1,O:4}, z:-2 } */
export function analisarFormula(txt) {
    let s = normalizarFormula(txt);
    let z = 0;
    const mc = s.match(/\^(\d*)([+-])$/);
    if (mc) { z = (mc[1] ? +mc[1] : 1) * (mc[2] === '+' ? 1 : -1); s = s.slice(0, mc.index); }
    else {
        const m2 = s.match(/([a-z\])]|[A-Z])([+-]+)$/);
        if (m2) { z = m2[2].length * (m2[2][0] === '+' ? 1 : -1); s = s.slice(0, s.length - m2[2].length); }
    }
    if (!s) throw new Error('Fórmula vazia');
    const el = {};
    for (const parte of s.split('.')) {
        if (!parte) continue;
        const m = parte.match(/^(\d+)(.*)$/);
        const k = m ? +m[1] : 1;
        const g = contarAtomos(m ? m[2] : parte);
        for (const e in g) el[e] = (el[e] || 0) + g[e] * k;
    }
    return { el, z };
}

const cacheMassa = new Map();
export function massaMolar(f) {
    if (cacheMassa.has(f)) return cacheMassa.get(f);
    const { el } = analisarFormula(f);
    let m = 0;
    for (const e in el) m += SIMB[e].massa * el[e];
    cacheMassa.set(f, m);
    return m;
}

/** Composição centesimal em massa. */
export function composicao(f) {
    const { el } = analisarFormula(f);
    const M = massaMolar(f);
    return Object.entries(el).map(([e, n]) => ({ e, n, massa: SIMB[e].massa * n, pct: (100 * SIMB[e].massa * n) / M }));
}

/** Fórmula para exibição: subscritos, carga sobrescrita e ponto de hidrato. */
export function fmtFormula(f) {
    if (!f) return '';
    let [base, carga] = String(f).split('^');
    let saida = '', coef = true;
    for (const ch of base) {
        if (/\d/.test(ch)) { saida += coef ? ch : SUB[ch]; continue; }
        if (ch === '.') { saida += '·'; coef = true; continue; }
        coef = false;
        saida += ch;
    }
    if (carga) saida += sobrescrito(carga === '+' || carga === '-' ? carga : carga.replace(/^1(?=[+-])/, ''));
    return saida;
}

/* ---------- números em pt-BR ---------- */

export function num(v, casas = 3) {
    if (v === null || v === undefined || Number.isNaN(v)) return '—';
    if (!Number.isFinite(v)) return '∞';
    const a = Math.abs(v);
    if (a !== 0 && (a < 1e-3 || a >= 1e7)) {
        const exp = Math.floor(Math.log10(a));
        const man = v / 10 ** exp;
        return man.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '×10' + sobrescrito(String(exp).replace('-', '-'));
    }
    return v.toLocaleString('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: 0 });
}
export function sig(v, s = 3) {
    if (v === null || v === undefined || Number.isNaN(v)) return '—';
    if (v === 0) return '0';
    const a = Math.abs(v);
    if (a < 1e-3 || a >= 1e7) return num(v);
    const casas = Math.max(0, s - 1 - Math.floor(Math.log10(a)));
    return v.toLocaleString('pt-BR', { maximumFractionDigits: Math.min(casas, 6), minimumFractionDigits: 0 });
}
export function lerNumero(t) {
    if (t === null || t === undefined) return NaN;
    let s = String(t).trim().replace(/\s/g, '').replace(/×10\^?/i, 'e');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    return s === '' ? NaN : Number(s);
}

export const NA = 6.02214076e23;
export const R_ATM = 0.082057;
export const R_SI = 8.314462;
export const KW = 1.0e-14;

/* ---------- íons ---------- */
// dhf: ΔHf° (kJ/mol) em solução aquosa 1 mol/L (NBS). cor: cor da solução; k: intensidade (por mol/L).
export const IONS = {
    'H^+': { nome: 'íon hidrogênio (H₃O⁺)', dhf: 0, raio: 0.6, el: 'H' },
    'Na^+': { nome: 'íon sódio', dhf: -240.12, raio: 1.02, el: 'Na' },
    'K^+': { nome: 'íon potássio', dhf: -252.38, raio: 1.38, el: 'K' },
    'NH4^+': { nome: 'íon amônio', dhf: -132.51, raio: 1.48, el: 'N' },
    'Ag^+': { nome: 'íon prata', dhf: 105.58, raio: 1.15, el: 'Ag' },
    'Ba^2+': { nome: 'íon bário', dhf: -537.64, raio: 1.35, el: 'Ba' },
    'Ca^2+': { nome: 'íon cálcio', dhf: -542.83, raio: 1.0, el: 'Ca' },
    'Mg^2+': { nome: 'íon magnésio', dhf: -466.85, raio: 0.72, el: 'Mg' },
    'Cu^2+': { nome: 'íon cobre(II)', dhf: 64.77, raio: 0.73, el: 'Cu', cor: '#2f86d6', k: 9 },
    'Zn^2+': { nome: 'íon zinco', dhf: -153.89, raio: 0.74, el: 'Zn' },
    'Fe^2+': { nome: 'íon ferro(II)', dhf: -89.1, raio: 0.78, el: 'Fe', cor: '#9fd39a', k: 4 },
    'Fe^3+': { nome: 'íon ferro(III)', dhf: -48.5, raio: 0.65, el: 'Fe', cor: '#d8902a', k: 25 },
    'Pb^2+': { nome: 'íon chumbo(II)', dhf: -1.7, raio: 1.19, el: 'Pb' },
    'Mn^2+': { nome: 'íon manganês(II)', dhf: -220.75, raio: 0.83, el: 'Mn', cor: '#f3d6dc', k: 0.6 },
    'Cl^-': { nome: 'íon cloreto', dhf: -167.16, raio: 1.81, el: 'Cl' },
    'Br^-': { nome: 'íon brometo', dhf: -121.55, raio: 1.96, el: 'Br' },
    'I^-': { nome: 'íon iodeto', dhf: -55.19, raio: 2.2, el: 'I' },
    'OH^-': { nome: 'íon hidróxido', dhf: -229.99, raio: 1.33, el: 'O' },
    'NO3^-': { nome: 'íon nitrato', dhf: -205.0, raio: 1.79, el: 'N' },
    'SO4^2-': { nome: 'íon sulfato', dhf: -909.27, raio: 2.3, el: 'S' },
    'HSO4^-': { nome: 'íon hidrogenossulfato', dhf: -887.34, raio: 2.2, el: 'S' },
    'CO3^2-': { nome: 'íon carbonato', dhf: -677.14, raio: 1.78, el: 'C' },
    'HCO3^-': { nome: 'íon hidrogenocarbonato (bicarbonato)', dhf: -691.99, raio: 1.56, el: 'C' },
    'CH3COO^-': { nome: 'íon acetato (etanoato)', dhf: -486.01, raio: 1.62, el: 'C' },
    'MnO4^-': { nome: 'íon permanganato', dhf: -541.4, raio: 2.29, el: 'Mn', cor: '#7a1fa0', k: 900 },
};
for (const [k, v] of Object.entries(IONS)) {
    const { z } = analisarFormula(k);
    v.z = z;
    v.f = k;
}
export const ehIon = (k) => !!IONS[k];

const NOME_CATION = {
    'H^+': 'hidrogênio', 'Na^+': 'sódio', 'K^+': 'potássio', 'NH4^+': 'amônio', 'Ag^+': 'prata', 'Ba^2+': 'bário',
    'Ca^2+': 'cálcio', 'Mg^2+': 'magnésio', 'Cu^2+': 'cobre(II)', 'Zn^2+': 'zinco', 'Fe^2+': 'ferro(II)',
    'Fe^3+': 'ferro(III)', 'Pb^2+': 'chumbo(II)', 'Mn^2+': 'manganês(II)',
};
const NOME_ANION = {
    'Cl^-': 'cloreto', 'Br^-': 'brometo', 'I^-': 'iodeto', 'OH^-': 'hidróxido', 'NO3^-': 'nitrato', 'SO4^2-': 'sulfato',
    'HSO4^-': 'hidrogenossulfato', 'CO3^2-': 'carbonato', 'HCO3^-': 'hidrogenocarbonato', 'CH3COO^-': 'acetato', 'MnO4^-': 'permanganato',
};

const mdc = (a, b) => (b ? mdc(b, a % b) : Math.abs(a));
const baseIon = (k) => k.split('^')[0];
const poliatomico = (b) => Object.keys(analisarFormula(b).el).length > 1 || /\d/.test(b);

/** Monta a fórmula de um composto a partir de cátion e ânion: ('Ca^2+','NO3^-') → 'Ca(NO3)2'. */
export function compor(cat, an) {
    const zc = IONS[cat].z, za = -IONS[an].z;
    const g = mdc(zc, za);
    const a = za / g, b = zc / g;
    const bc = baseIon(cat), ba = baseIon(an);
    if (cat === 'H^+') {
        if (an === 'OH^-') return 'H2O';
        if (an === 'CH3COO^-') return 'CH3COOH';
        if (an === 'CO3^2-') return 'H2CO3';
        if (an === 'HCO3^-') return 'H2CO3';
        return 'H' + (a > 1 ? a : '') + ba;
    }
    if (cat === 'NH4^+' && an === 'OH^-') return 'NH4OH';
    const pc = bc + '', pa = ba + '';
    const parteC = a > 1 ? (poliatomico(pc) ? `(${pc})${a}` : pc + a) : pc;
    if (an === 'CH3COO^-') return (b > 1 ? `(CH3COO)${b}` : 'CH3COO') + parteC;
    const parteA = b > 1 ? (poliatomico(pa) ? `(${pa})${b}` : pa + b) : pa;
    return parteC + parteA;
}
export function nomeSal(cat, an) { return `${NOME_ANION[an] || an} de ${NOME_CATION[cat] || cat}`; }

/* ---------- substâncias ---------- */
// est: estado a 25 °C; dens: g/mL (sólidos e líquidos) ou g/L (gases); sol: g/100 g de água a 25 °C
// (número), 'miscível' ou 'insolúvel'; solT: [[°C, g/100 g]]; dhf: ΔHf° (kJ/mol) por estado;
// cp: J/(g·K); pf/pe: °C; ions: dissociação em água; grupo: miscibilidade de líquidos.

const S = [];
const add = (o) => S.push(o);

// Solventes
add({ id: 'H2O', nome: 'Água', iupac: 'oxidano (água)', est: 'l', dens: 0.997, sol: 'miscível', pol: 'polar', grupo: 'polar', mu: 1.85, pk: 'pKw = 14,00 (Kw = 1,0×10⁻¹⁴)', aparencia: 'líquido incolor', cor: '#cfe8ff', ghs: 'Não classificada', dhf: { l: -285.83, g: -241.82 }, cp: 4.18, pf: 0, pe: 100, cat: 'Solventes', smiles: 'O' });
add({ id: 'C2H5OH', nome: 'Etanol', iupac: 'etanol', est: 'l', dens: 0.789, sol: 'miscível', pol: 'polar (cadeia apolar curta)', grupo: 'anf', mu: 1.69, pk: 'pKa ≈ 15,9', aparencia: 'líquido incolor', cor: '#e8f4ff', ghs: 'H225 líquido inflamável; H319 irritação ocular', dhf: { l: -277.69 }, cp: 2.44, pf: -114.1, pe: 78.37, cat: 'Solventes', comb: true, smiles: 'CCO' });
add({ id: 'CH3OH', nome: 'Metanol', iupac: 'metanol', est: 'l', dens: 0.792, sol: 'miscível', pol: 'polar', grupo: 'polar', mu: 1.70, pk: 'pKa ≈ 15,5', aparencia: 'líquido incolor', cor: '#e8f4ff', ghs: 'H225 inflamável; H301+H311+H331 tóxico; H370 lesão ao nervo óptico', dhf: { l: -238.66 }, cp: 2.53, pf: -97.6, pe: 64.7, cat: 'Solventes', comb: true, smiles: 'CO' });
add({ id: 'CH3COCH3', nome: 'Acetona', iupac: 'propan-2-ona', est: 'l', dens: 0.784, sol: 'miscível', pol: 'polar aprótico', grupo: 'anf', mu: 2.88, pk: 'pKa ≈ 19,2 (H α)', aparencia: 'líquido incolor, odor adocicado', cor: '#eef6ff', ghs: 'H225 inflamável; H319; H336 sonolência', dhf: { l: -248.1 }, cp: 2.17, pf: -94.7, pe: 56.05, cat: 'Solventes', comb: true, smiles: 'CC(=O)C' });
add({ id: 'C6H14', nome: 'Hexano', iupac: 'hexano', est: 'l', dens: 0.655, sol: 0.0013, pol: 'apolar', grupo: 'apolar', mu: 0, aparencia: 'líquido incolor', cor: '#f4f8ff', ghs: 'H225 inflamável; H304 aspiração; H361f; H373; H411', dhf: { l: -198.7 }, cp: 2.26, pf: -95, pe: 68.7, cat: 'Solventes', comb: true, smiles: 'CCCCCC' });
add({ id: 'C6H6', nome: 'Benzeno', iupac: 'benzeno', est: 'l', dens: 0.876, sol: 0.18, pol: 'apolar (aromático)', grupo: 'apolar', mu: 0, aparencia: 'líquido incolor', cor: '#f4f8ff', ghs: 'H225; H304; H315; H319; H340 mutagênico; H350 cancerígeno; H372', dhf: { l: 49.0 }, cp: 1.74, pf: 5.5, pe: 80.1, cat: 'Solventes', comb: true, smiles: 'c1ccccc1' });
add({ id: 'oleo', f: 'C57H104O6', nome: 'Óleo vegetal (triglicerídeo)', iupac: 'modelado como trioleína: propano-1,2,3-triil tris[(Z)-octadec-9-enoato]', est: 'l', dens: 0.92, sol: 'insolúvel', pol: 'apolar', grupo: 'apolar', mu: null, aparencia: 'líquido amarelo-claro viscoso', cor: '#e9cf5a', ghs: 'Não classificado', dhf: {}, cp: 1.97, pf: 5, pe: null, cat: 'Solventes', comb: true, nota: 'Óleo é uma MISTURA de triglicerídeos; aqui é modelado como trioleína (C₅₇H₁₀₄O₆) para massa molar e combustão. O modelo 3D mostra um triglicerídeo com cadeias encurtadas.', smiles: 'C(OC(=O)CCCCCCC)C(OC(=O)CCCCCCC)COC(=O)CCCCCCC' });

// Sais
add({ id: 'NaCl', nome: 'Cloreto de sódio', iupac: 'cloreto de sódio', est: 's', dens: 2.165, sol: 36.0, solT: [[0, 35.7], [20, 35.9], [40, 36.4], [60, 37.1], [80, 38.0], [100, 39.2]], pol: 'iônico', aparencia: 'cristais brancos cúbicos', cor: '#f2f2f2', ghs: 'Não classificado', dhf: { s: -411.15 }, pf: 801, pe: 1465, ions: [['Na^+', 1], ['Cl^-', 1]], cat: 'Sais', cristal: 'nacl' });
add({ id: 'KCl', nome: 'Cloreto de potássio', iupac: 'cloreto de potássio', est: 's', dens: 1.98, sol: 35.5, solT: [[0, 28.0], [20, 34.2], [40, 40.1], [60, 45.8], [80, 51.3], [100, 56.3]], pol: 'iônico', aparencia: 'cristais brancos', cor: '#f2f2f2', ghs: 'Não classificado', dhf: { s: -436.75 }, pf: 770, pe: 1420, ions: [['K^+', 1], ['Cl^-', 1]], cat: 'Sais', cristal: 'nacl' });
add({ id: 'KNO3', nome: 'Nitrato de potássio', iupac: 'nitrato de potássio', est: 's', dens: 2.11, sol: 38.3, solT: [[0, 13.3], [20, 31.6], [40, 63.9], [60, 110], [80, 169], [100, 246]], pol: 'iônico', aparencia: 'cristais brancos', cor: '#f2f2f2', ghs: 'H272 oxidante', dhf: { s: -494.63 }, pf: 334, pe: null, ions: [['K^+', 1], ['NO3^-', 1]], cat: 'Sais' });
add({ id: 'NH4NO3', nome: 'Nitrato de amônio', iupac: 'nitrato de amônio', est: 's', dens: 1.725, sol: 213, solT: [[0, 118], [20, 192], [40, 297], [60, 421], [80, 580], [100, 871]], pol: 'iônico', aparencia: 'cristais brancos', cor: '#f2f2f2', ghs: 'H272 oxidante; H319', dhf: { s: -365.56 }, pf: 169.6, pe: null, ions: [['NH4^+', 1], ['NO3^-', 1]], cat: 'Sais', nota: 'Dissolução muito endotérmica: base das compressas frias instantâneas.' });
add({ id: 'CaCl2', nome: 'Cloreto de cálcio', iupac: 'cloreto de cálcio', est: 's', dens: 2.15, sol: 81.3, pol: 'iônico', aparencia: 'sólido branco higroscópico', cor: '#f2f2f2', ghs: 'H319 irritação ocular', dhf: { s: -795.8 }, pf: 772, pe: 1935, ions: [['Ca^2+', 1], ['Cl^-', 2]], cat: 'Sais', nota: 'Dissolução bem exotérmica (usado em compressas quentes e para degelo).' });
add({ id: 'CaCO3', nome: 'Carbonato de cálcio', iupac: 'carbonato de cálcio', est: 's', dens: 2.71, sol: 0.0013, pol: 'iônico', pk: 'Kps = 3,36×10⁻⁹', aparencia: 'pó branco (calcário, mármore, casca de ovo)', cor: '#f5f4ee', ghs: 'Não classificado', dhf: { s: -1206.92 }, pf: 825, pe: null, ions: [['Ca^2+', 1], ['CO3^2-', 1]], cat: 'Sais' });
add({ id: 'NaHCO3', nome: 'Bicarbonato de sódio', iupac: 'hidrogenocarbonato de sódio', est: 's', dens: 2.20, sol: 10.3, solT: [[0, 6.9], [20, 9.6], [40, 12.7], [60, 16.4]], pol: 'iônico', pk: 'HCO₃⁻: pKa₁(H₂CO₃) 6,35; pKa₂ 10,33', aparencia: 'pó branco', cor: '#fafafa', ghs: 'Não classificado', dhf: { s: -950.81 }, pf: 50, pe: null, ions: [['Na^+', 1], ['HCO3^-', 1]], cat: 'Sais', nota: 'Acima de ~50 °C começa a se decompor em Na₂CO₃, H₂O e CO₂ (fermento químico).' });
add({ id: 'Na2CO3', nome: 'Carbonato de sódio', iupac: 'carbonato de sódio (barrilha)', est: 's', dens: 2.54, sol: 30.7, pol: 'iônico', pk: 'CO₃²⁻: pKb = 3,67', aparencia: 'pó branco', cor: '#fafafa', ghs: 'H319 irritação ocular', dhf: { s: -1130.68 }, pf: 851, pe: null, ions: [['Na^+', 2], ['CO3^2-', 1]], cat: 'Sais' });
add({ id: 'CuSO4.5H2O', nome: 'Sulfato de cobre(II) penta-hidratado', iupac: 'sulfato de cobre(II) penta-hidratado', est: 's', dens: 2.286, sol: 32, solRef: 'CuSO4', solT: [[0, 14.3], [20, 20.7], [25, 22.0], [40, 28.5], [60, 40.0], [80, 55.0], [100, 75.4]], pol: 'iônico', aparencia: 'cristais azuis', cor: '#1d6fd0', ghs: 'H302 nocivo; H315; H319; H410 muito tóxico a organismos aquáticos', dhf: { s: -2279.65 }, pf: 110, pe: null, ions: [['Cu^2+', 1], ['SO4^2-', 1]], agua: 5, cat: 'Sais', nota: 'Solubilidade tabelada como CuSO₄ anidro por 100 g de água. Aquecido, perde a água de cristalização e fica branco.' });
add({ id: 'CuSO4', nome: 'Sulfato de cobre(II) anidro', iupac: 'sulfato de cobre(II)', est: 's', dens: 3.60, sol: 22.0, solRef: 'CuSO4', solT: [[0, 14.3], [20, 20.7], [25, 22.0], [40, 28.5], [60, 40.0], [80, 55.0], [100, 75.4]], pol: 'iônico', aparencia: 'pó branco-acinzentado', cor: '#e6e9e6', ghs: 'H302; H315; H319; H410', dhf: { s: -771.36 }, pf: 590, pe: null, ions: [['Cu^2+', 1], ['SO4^2-', 1]], cat: 'Sais', naoCristaliza: true, nota: 'Absorve água e volta a ficar azul (teste de umidade).' });
add({ id: 'AgNO3', nome: 'Nitrato de prata', iupac: 'nitrato de prata', est: 's', dens: 4.35, sol: 256, solT: [[0, 122], [20, 216], [40, 311], [60, 440], [80, 585], [100, 733]], pol: 'iônico', aparencia: 'cristais incolores', cor: '#f0f0f0', ghs: 'H272 oxidante; H290; H314 corrosivo; H410', dhf: { s: -124.39 }, pf: 212, pe: 444, ions: [['Ag^+', 1], ['NO3^-', 1]], cat: 'Sais' });
add({ id: 'BaCl2', nome: 'Cloreto de bário', iupac: 'cloreto de bário', est: 's', dens: 3.856, sol: 35.8, solT: [[0, 31.2], [20, 35.8], [40, 40.8], [60, 46.2], [80, 52.5], [100, 59.4]], pol: 'iônico', aparencia: 'cristais brancos', cor: '#f5f5f5', ghs: 'H301 tóxico se ingerido; H332', dhf: { s: -858.6 }, pf: 962, pe: 1560, ions: [['Ba^2+', 1], ['Cl^-', 2]], cat: 'Sais' });
add({ id: 'Pb(NO3)2', nome: 'Nitrato de chumbo(II)', iupac: 'nitrato de chumbo(II)', est: 's', dens: 4.53, sol: 59.7, solT: [[0, 38.8], [20, 54.3], [40, 69.5], [60, 85], [80, 101], [100, 116]], pol: 'iônico', aparencia: 'cristais brancos', cor: '#f5f5f5', ghs: 'H272; H302+H332; H318; H360Df tóxico à reprodução; H373; H410', dhf: { s: -451.9 }, pf: 470, pe: null, ions: [['Pb^2+', 1], ['NO3^-', 2]], cat: 'Sais' });
add({ id: 'KI', nome: 'Iodeto de potássio', iupac: 'iodeto de potássio', est: 's', dens: 3.12, sol: 148, solT: [[0, 128], [20, 144], [40, 162], [60, 176], [80, 192], [100, 206]], pol: 'iônico', aparencia: 'cristais brancos', cor: '#f5f5f5', ghs: 'H372 (tireoide, exposição repetida) em algumas FDS', dhf: { s: -327.9 }, pf: 681, pe: 1330, ions: [['K^+', 1], ['I^-', 1]], cat: 'Sais', cristal: 'nacl' });
add({ id: 'FeCl3', nome: 'Cloreto de ferro(III)', iupac: 'cloreto de ferro(III)', est: 's', dens: 2.90, sol: 92, pol: 'iônico', pk: 'Fe³⁺ hidratado: pKa ≈ 2,2 (solução ácida)', aparencia: 'cristais marrom-escuros; solução amarelo-alaranjada', cor: '#4a3420', ghs: 'H290; H302; H315; H318 lesão ocular grave', dhf: { s: -399.49 }, pf: 306, pe: 315, ions: [['Fe^3+', 1], ['Cl^-', 3]], cat: 'Sais' });

// Ácidos
add({ id: 'HCl', nome: 'Cloreto de hidrogênio (ácido clorídrico em água)', iupac: 'cloreto de hidrogênio', est: 'g', dens: 1.49, sol: 72, pol: 'polar', mu: 1.08, pk: 'pKa ≈ −6,3 (ácido forte)', aparencia: 'gás incolor, fumega no ar úmido', cor: '#eef6ff', ghs: 'H280; H314 corrosivo; H331 tóxico se inalado', dhf: { g: -92.31 }, pf: -114.2, pe: -85.05, ions: [['H^+', 1], ['Cl^-', 1]], tipo: 'acido', cat: 'Ácidos', smiles: 'Cl' });
add({ id: 'H2SO4', nome: 'Ácido sulfúrico', iupac: 'ácido sulfúrico', est: 'l', dens: 1.83, sol: 'miscível', pol: 'polar', grupo: 'polar', pk: 'pKa₁ ≈ −3 (forte); pKa₂ = 1,99', aparencia: 'líquido oleoso incolor', cor: '#f2f6ff', ghs: 'H290; H314 corrosivo', dhf: { l: -813.99 }, cp: 1.38, pf: 10.31, pe: 337, ions: [['H^+', 2], ['SO4^2-', 1]], tipo: 'acido', cat: 'Ácidos', smiles: 'OS(=O)(=O)O', nota: 'Diluir SEMPRE adicionando o ácido à água (dissolução muito exotérmica).' });
add({ id: 'HNO3', nome: 'Ácido nítrico', iupac: 'ácido nítrico', est: 'l', dens: 1.51, sol: 'miscível', pol: 'polar', grupo: 'polar', mu: 2.17, pk: 'pKa ≈ −1,4 (forte)', aparencia: 'líquido incolor a amarelado', cor: '#fbf6e6', ghs: 'H272 oxidante; H290; H314; H331', dhf: { l: -174.1 }, cp: 1.74, pf: -42, pe: 83, ions: [['H^+', 1], ['NO3^-', 1]], tipo: 'acido', cat: 'Ácidos', smiles: 'O[N+](=O)[O-]' });
add({ id: 'CH3COOH', nome: 'Ácido acético', iupac: 'ácido etanoico', est: 'l', dens: 1.049, sol: 'miscível', pol: 'polar', grupo: 'polar', mu: 1.74, pk: 'pKa = 4,76 (Ka = 1,75×10⁻⁵)', aparencia: 'líquido incolor, odor de vinagre', cor: '#f2f6ff', ghs: 'H226 inflamável; H314 corrosivo (glacial)', dhf: { l: -484.5, aq: -485.76 }, cp: 2.05, pf: 16.6, pe: 118.1, tipo: 'acido-fraco', cat: 'Ácidos', comb: true, smiles: 'CC(=O)O' });

// Bases
add({ id: 'NaOH', nome: 'Hidróxido de sódio', iupac: 'hidróxido de sódio (soda cáustica)', est: 's', dens: 2.13, sol: 111, solT: [[0, 42], [20, 109], [40, 129], [60, 174]], pol: 'iônico', pk: 'base forte', aparencia: 'pastilhas brancas higroscópicas', cor: '#f2f2f2', ghs: 'H290; H314 corrosivo', dhf: { s: -425.61 }, pf: 318, pe: 1388, ions: [['Na^+', 1], ['OH^-', 1]], cat: 'Bases' });
add({ id: 'KOH', nome: 'Hidróxido de potássio', iupac: 'hidróxido de potássio', est: 's', dens: 2.12, sol: 121, pol: 'iônico', pk: 'base forte', aparencia: 'pastilhas brancas', cor: '#f2f2f2', ghs: 'H290; H302; H314', dhf: { s: -424.76 }, pf: 360, pe: 1327, ions: [['K^+', 1], ['OH^-', 1]], cat: 'Bases' });
add({ id: 'Ca(OH)2', nome: 'Hidróxido de cálcio', iupac: 'hidróxido de cálcio (cal hidratada)', est: 's', dens: 2.21, sol: 0.16, pol: 'iônico', pk: 'Kps = 5,02×10⁻⁶ (base forte pouco solúvel)', aparencia: 'pó branco; solução saturada = água de cal', cor: '#f7f7f7', ghs: 'H315; H318; H335', dhf: { s: -986.09 }, pf: 580, pe: null, ions: [['Ca^2+', 1], ['OH^-', 2]], cat: 'Bases', nota: 'O Kps tabelado é termodinâmico (atividades). Com concentrações ideais, o modelo dissolve ~0,08 g/100 mL, menos que os 0,16 g/100 mL medidos: a diferença vem dos coeficientes de atividade.' });
add({ id: 'NH3', nome: 'Amônia', iupac: 'azano (amônia)', est: 'g', dens: 0.696, sol: 48, pol: 'polar', mu: 1.47, pk: 'pKb = 4,75 (NH₄⁺: pKa 9,25)', aparencia: 'gás incolor de odor irritante', cor: '#eef6ff', ghs: 'H221; H280; H314; H331; H400', dhf: { g: -46.11, aq: -80.29 }, pf: -77.7, pe: -33.3, tipo: 'base-fraca', cat: 'Bases', smiles: 'N' });

// Metais
add({ id: 'Zn', nome: 'Zinco', iupac: 'zinco', est: 's', dens: 7.14, sol: 'insolúvel', pol: 'metálico', pk: 'E°(Zn²⁺/Zn) = −0,76 V', aparencia: 'granalha cinza-azulada', cor: '#a9adb5', ghs: 'Pó: H410', dhf: { s: 0 }, pf: 419.5, pe: 907, tipo: 'metal', cat: 'Metais', cristal: 'hcp' });
add({ id: 'Mg', nome: 'Magnésio', iupac: 'magnésio', est: 's', dens: 1.74, sol: 'insolúvel', pol: 'metálico', pk: 'E°(Mg²⁺/Mg) = −2,37 V', aparencia: 'fita prateada', cor: '#cfd2d7', ghs: 'H228 sólido inflamável; H261 libera gás inflamável com água', dhf: { s: 0 }, pf: 650, pe: 1091, tipo: 'metal', cat: 'Metais', comb: true, cristal: 'hcp' });
add({ id: 'Fe', nome: 'Ferro', iupac: 'ferro', est: 's', dens: 7.87, sol: 'insolúvel', pol: 'metálico', pk: 'E°(Fe²⁺/Fe) = −0,44 V', aparencia: 'limalha/palha cinza', cor: '#6f7075', ghs: 'Pó fino: H228', dhf: { s: 0 }, pf: 1538, pe: 2862, tipo: 'metal', cat: 'Metais', cristal: 'bcc' });
add({ id: 'Cu', nome: 'Cobre', iupac: 'cobre', est: 's', dens: 8.96, sol: 'insolúvel', pol: 'metálico', pk: 'E°(Cu²⁺/Cu) = +0,34 V', aparencia: 'metal avermelhado', cor: '#c46b3b', ghs: 'Maciço: não classificado', dhf: { s: 0 }, pf: 1084.6, pe: 2562, tipo: 'metal', cat: 'Metais', cristal: 'fcc' });
add({ id: 'Ag', nome: 'Prata', iupac: 'prata', est: 's', dens: 10.49, sol: 'insolúvel', pol: 'metálico', pk: 'E°(Ag⁺/Ag) = +0,80 V', aparencia: 'metal branco-prateado (em pó: cinza-escuro)', cor: '#9a9aa0', ghs: 'Não classificado', dhf: { s: 0 }, pf: 961.8, pe: 2162, tipo: 'metal', cat: 'Produtos', cristal: 'fcc' });
add({ id: 'Pb', nome: 'Chumbo', iupac: 'chumbo', est: 's', dens: 11.34, sol: 'insolúvel', pol: 'metálico', pk: 'E°(Pb²⁺/Pb) = −0,13 V', aparencia: 'metal cinza', cor: '#6a6d75', ghs: 'H360FD; H362; H372; H410', dhf: { s: 0 }, pf: 327.5, pe: 1749, tipo: 'metal', cat: 'Produtos', cristal: 'fcc' });

// Oxidantes, catalisadores e outros
add({ id: 'H2O2', nome: 'Peróxido de hidrogênio', iupac: 'peróxido de hidrogênio (água oxigenada)', est: 'l', dens: 1.45, sol: 'miscível', pol: 'polar', grupo: 'polar', mu: 1.57, pk: 'pKa = 11,65', aparencia: 'líquido incolor', cor: '#eef6ff', ghs: 'Concentrado: H271; H302; H314; H332', dhf: { l: -187.78, aq: -191.17 }, cp: 2.62, pf: -0.43, pe: 150.2, cat: 'Oxidantes', smiles: 'OO', nota: 'A "água oxigenada 10 volumes" tem cerca de 3% em massa. Decompõe-se lentamente; MnO₂, I⁻ e Fe³⁺ catalisam.' });
add({ id: 'KMnO4', nome: 'Permanganato de potássio', iupac: 'permanganato de potássio', est: 's', dens: 2.70, sol: 7.6, solT: [[0, 2.83], [20, 6.38], [40, 12.6], [60, 22.1]], pol: 'iônico', pk: 'E°(MnO₄⁻/Mn²⁺) = +1,51 V', aparencia: 'cristais violeta-escuros; solução púrpura intensa', cor: '#4b1a5e', ghs: 'H272 oxidante; H302; H410', dhf: { s: -837.2 }, pf: 240, pe: null, ions: [['K^+', 1], ['MnO4^-', 1]], cat: 'Oxidantes' });
add({ id: 'MnO2', nome: 'Dióxido de manganês', iupac: 'óxido de manganês(IV)', est: 's', dens: 5.03, sol: 'insolúvel', pol: 'iônico', aparencia: 'pó preto', cor: '#1f1f1f', ghs: 'H272; H302+H332', dhf: { s: -520.03 }, pf: 535, pe: null, tipo: 'catalisador', cat: 'Oxidantes', nota: 'Catalisa a decomposição do H₂O₂ e não é consumido.' });
add({ id: 'I2', nome: 'Iodo', iupac: 'di-iodo', est: 's', dens: 4.93, sol: 0.033, pol: 'apolar', mu: 0, aparencia: 'cristais violeta-escuros; em água: castanho; em hexano: violeta', cor: '#3a2a48', ghs: 'H312+H332; H315; H319; H335; H372; H400', dhf: { s: 0, aq: 22.6 }, pf: 113.7, pe: 184.3, cat: 'Oxidantes', smiles: 'II', nota: 'Apolar: dissolve-se muito melhor em hexano/benzeno do que em água (extração líquido-líquido).' });

// Orgânicos
add({ id: 'C6H12O6', nome: 'Glicose', iupac: 'D-glicose ((2R,3S,4R,5R)-2,3,4,5,6-penta-hidroxi-hexanal)', est: 's', dens: 1.54, sol: 91, pol: 'polar (muitos –OH)', aparencia: 'pó branco cristalino', cor: '#fafafa', ghs: 'Não classificada', dhf: { s: -1273.3 }, pf: 146, pe: null, cat: 'Orgânicos', smiles: 'OCC1OC(O)C(O)C(O)C1O' });
add({ id: 'C12H22O11', nome: 'Sacarose', iupac: 'β-D-frutofuranosil α-D-glicopiranosídeo', est: 's', dens: 1.587, sol: 211.5, solT: [[0, 179], [20, 204], [40, 238], [60, 287], [80, 362], [100, 487]], pol: 'polar (muitos –OH)', aparencia: 'cristais brancos (açúcar)', cor: '#fafafa', ghs: 'Não classificada', dhf: { s: -2222.1 }, pf: 186, pe: null, cat: 'Orgânicos', smiles: 'OCC1OC(OC2(CO)OC(CO)C(O)C2O)C(O)C(O)C1O' });

// Indicadores
add({ id: 'C20H14O4', nome: 'Fenolftaleína', iupac: '3,3-bis(4-hidroxifenil)-2-benzofuran-1(3H)-ona', est: 's', dens: 1.277, sol: 0.04, pol: 'pouco polar', pk: 'viragem: pH 8,2 (incolor) → 10,0 (rosa)', aparencia: 'pó branco; usada como solução 1% em etanol', cor: '#fafafa', ghs: 'H341; H350 cancerígeno; H361f', dhf: {}, pf: 262.5, pe: null, tipo: 'indicador', ind: 'fenolftaleina', cat: 'Indicadores', smiles: 'O=C1OC(c2ccccc21)(c1ccc(O)cc1)c1ccc(O)cc1' });
add({ id: 'C27H28Br2O5S', nome: 'Azul de bromotimol', iupac: 'azul de bromotimol (sulfonoftaleína)', est: 's', dens: 1.25, sol: 0.1, pol: 'pouco polar', pk: 'pKa ≈ 7,1; viragem: pH 6,0 (amarelo) → 7,6 (azul)', aparencia: 'pó creme', cor: '#d8c39a', ghs: 'Não classificado', dhf: {}, pf: 202, pe: null, tipo: 'indicador', ind: 'bromotimol', cat: 'Indicadores' });
add({ id: 'C14H14N3NaO3S', nome: 'Alaranjado de metila', iupac: '4-[4-(dimetilamino)fenilazo]benzenossulfonato de sódio', est: 's', dens: 1.28, sol: 0.5, pol: 'polar', pk: 'viragem: pH 3,1 (vermelho) → 4,4 (amarelo)', aparencia: 'pó laranja', cor: '#e07a2a', ghs: 'H301 tóxico se ingerido', dhf: {}, pf: 300, pe: null, tipo: 'indicador', ind: 'metila', cat: 'Indicadores' });

// Gases
add({ id: 'O2', nome: 'Oxigênio', iupac: 'dioxigênio', est: 'g', dens: 1.309, sol: 0.004, pol: 'apolar', mu: 0, aparencia: 'gás incolor', cor: '#e6f0ff', ghs: 'H270 oxidante; H280', dhf: { g: 0 }, pf: -218.8, pe: -183.0, cat: 'Gases', smiles: 'O=O' });
add({ id: 'CO2', nome: 'Dióxido de carbono', iupac: 'dióxido de carbono', est: 'g', dens: 1.80, sol: 0.145, pol: 'apolar (ligações polares, molécula linear)', mu: 0, pk: 'H₂CO₃*: pKa₁ 6,35; pKa₂ 10,33', aparencia: 'gás incolor', cor: '#e6f0ff', ghs: 'H280', dhf: { g: -393.51, aq: -413.8 }, pf: null, pe: -78.5, cat: 'Gases', smiles: 'O=C=O', nota: 'Sublima a −78,5 °C (gelo-seco).' });
add({ id: 'H2', nome: 'Hidrogênio', iupac: 'di-hidrogênio', est: 'g', dens: 0.0824, sol: 0.00016, pol: 'apolar', mu: 0, aparencia: 'gás incolor', cor: '#e6f0ff', ghs: 'H220 extremamente inflamável; H280', dhf: { g: 0 }, pf: -259.2, pe: -252.9, cat: 'Gases', comb: true, smiles: '[H][H]' });
add({ id: 'N2', nome: 'Nitrogênio', iupac: 'dinitrogênio', est: 'g', dens: 1.145, sol: 0.0017, pol: 'apolar', mu: 0, aparencia: 'gás incolor', cor: '#e6f0ff', ghs: 'H280', dhf: { g: 0 }, pf: -210, pe: -195.8, cat: 'Gases', smiles: 'N#N' });
add({ id: 'CH4', nome: 'Metano', iupac: 'metano', est: 'g', dens: 0.657, sol: 0.0023, pol: 'apolar', mu: 0, aparencia: 'gás incolor', cor: '#e6f0ff', ghs: 'H220 extremamente inflamável; H280', dhf: { g: -74.81 }, pf: -182.5, pe: -161.5, cat: 'Gases', comb: true, smiles: 'C' });
add({ id: 'NO', nome: 'Monóxido de nitrogênio', iupac: 'óxido de nitrogênio(II)', est: 'g', dens: 1.23, sol: 0.0056, pol: 'polar', aparencia: 'gás incolor que fica castanho (NO₂) no ar', cor: '#e6f0ff', ghs: 'H270; H280; H314; H330', dhf: { g: 90.25 }, pf: -164, pe: -152, cat: 'Produtos' });

// Produtos sólidos (precipitados e óxidos)
const P = (id, nome, cor, dens, dhf, extra = {}) => add({ id, nome, iupac: nome.toLowerCase(), est: 's', dens, sol: 'insolúvel', pol: 'iônico', aparencia: extra.aparencia || 'precipitado', cor, ghs: extra.ghs || '—', dhf: dhf === null ? {} : { s: dhf }, cat: 'Produtos', ...extra });
P('AgCl', 'Cloreto de prata', '#f3f3f0', 5.56, -127.07, { aparencia: 'precipitado branco, escurece à luz', cristal: 'nacl' });
P('AgBr', 'Brometo de prata', '#ede3b5', 6.47, -100.37, { aparencia: 'precipitado amarelo-claro' });
P('AgI', 'Iodeto de prata', '#efdf73', 5.68, -61.84, { aparencia: 'precipitado amarelo' });
P('Ag2O', 'Óxido de prata', '#3a2a22', 7.14, -31.05, { aparencia: 'precipitado marrom-escuro' });
P('Ag2CO3', 'Carbonato de prata', '#ece0a4', 6.08, -505.8, { aparencia: 'precipitado amarelo-claro' });
P('Ag2SO4', 'Sulfato de prata', '#f5f5f5', 5.45, -715.88, { aparencia: 'sólido branco pouco solúvel' });
P('BaSO4', 'Sulfato de bário', '#f7f7f7', 4.50, -1473.2, { aparencia: 'precipitado branco fino' });
P('BaCO3', 'Carbonato de bário', '#f7f7f7', 4.29, -1216.3, { aparencia: 'precipitado branco' });
P('CaSO4', 'Sulfato de cálcio', '#f7f7f7', 2.96, -1434.11, { aparencia: 'precipitado branco (gesso)' });
P('PbI2', 'Iodeto de chumbo(II)', '#f0c010', 6.16, -175.48, { aparencia: 'precipitado amarelo-ouro ("chuva de ouro")', ghs: 'H302+H332; H360Df; H373; H410' });
P('PbCl2', 'Cloreto de chumbo(II)', '#f5f5f5', 5.85, -359.41, { aparencia: 'precipitado branco (solúvel a quente)' });
P('PbSO4', 'Sulfato de chumbo(II)', '#f5f5f5', 6.29, -919.94, { aparencia: 'precipitado branco' });
P('PbCO3', 'Carbonato de chumbo(II)', '#f5f5f5', 6.6, -699.1, { aparencia: 'precipitado branco' });
P('Pb(OH)2', 'Hidróxido de chumbo(II)', '#f2f2f2', 7.59, null, { aparencia: 'precipitado branco' });
P('Cu(OH)2', 'Hidróxido de cobre(II)', '#5aaee3', 3.37, -449.8, { aparencia: 'precipitado azul-claro gelatinoso' });
P('CuCO3', 'Carbonato de cobre(II)', '#3ea38a', 4.0, null, { aparencia: 'precipitado azul-esverdeado (na prática, carbonato básico Cu₂(OH)₂CO₃)' });
P('Fe(OH)2', 'Hidróxido de ferro(II)', '#7c9a60', 3.4, -569.0, { aparencia: 'precipitado verde que escurece no ar' });
P('Fe(OH)3', 'Hidróxido de ferro(III)', '#8a3c12', 3.9, -823.0, { aparencia: 'precipitado castanho-avermelhado' });
P('FeCO3', 'Carbonato de ferro(II)', '#c8bfa4', 3.9, -740.57, { aparencia: 'precipitado branco-acinzentado' });
P('Mg(OH)2', 'Hidróxido de magnésio', '#f7f7f7', 2.34, -924.54, { aparencia: 'precipitado branco (leite de magnésia)' });
P('MgCO3', 'Carbonato de magnésio', '#f7f7f7', 2.96, -1095.8, { aparencia: 'precipitado branco' });
P('Zn(OH)2', 'Hidróxido de zinco', '#f7f7f7', 3.05, -641.91, { aparencia: 'precipitado branco gelatinoso' });
P('ZnCO3', 'Carbonato de zinco', '#f7f7f7', 4.4, -812.78, { aparencia: 'precipitado branco' });
P('Mn(OH)2', 'Hidróxido de manganês(II)', '#e8d8c8', 3.26, -695.4, { aparencia: 'precipitado branco-rosado que escurece no ar' });
P('MnCO3', 'Carbonato de manganês(II)', '#efc9c9', 3.7, -894.1, { aparencia: 'precipitado rosado' });
P('MgO', 'Óxido de magnésio', '#fbfbfb', 3.58, -601.7, { aparencia: 'pó branco (cinza da fita de Mg)' });

export const SUBSTANCIAS = Object.fromEntries(S.map((s) => [s.id, s]));
for (const s of S) {
    s.f = s.f || s.id;
    s.M = massaMolar(s.f);
}

/* ---------- sais pouco solúveis (Kps a 25 °C) ---------- */
// kExp: expoentes na expressão do Kps quando diferem da fórmula (Ag2O: [Ag+][OH-] = 2,0×10⁻⁸ como "AgOH")
export const POUCO_SOLUVEIS = [
    { f: 'AgCl', cat: 'Ag^+', a: 1, an: 'Cl^-', b: 1, Ksp: 1.77e-10 },
    { f: 'AgBr', cat: 'Ag^+', a: 1, an: 'Br^-', b: 1, Ksp: 5.35e-13 },
    { f: 'AgI', cat: 'Ag^+', a: 1, an: 'I^-', b: 1, Ksp: 8.52e-17 },
    { f: 'Ag2CO3', cat: 'Ag^+', a: 2, an: 'CO3^2-', b: 1, Ksp: 8.46e-12 },
    { f: 'Ag2SO4', cat: 'Ag^+', a: 2, an: 'SO4^2-', b: 1, Ksp: 1.2e-5 },
    { f: 'Ag2O', cat: 'Ag^+', a: 2, an: 'OH^-', b: 2, Ksp: 2.0e-8, kExp: [1, 1], agua: 1 },
    { f: 'BaSO4', cat: 'Ba^2+', a: 1, an: 'SO4^2-', b: 1, Ksp: 1.08e-10 },
    { f: 'BaCO3', cat: 'Ba^2+', a: 1, an: 'CO3^2-', b: 1, Ksp: 2.58e-9 },
    { f: 'CaCO3', cat: 'Ca^2+', a: 1, an: 'CO3^2-', b: 1, Ksp: 3.36e-9 },
    { f: 'CaSO4', cat: 'Ca^2+', a: 1, an: 'SO4^2-', b: 1, Ksp: 4.93e-5 },
    { f: 'Ca(OH)2', cat: 'Ca^2+', a: 1, an: 'OH^-', b: 2, Ksp: 5.02e-6 },
    { f: 'PbI2', cat: 'Pb^2+', a: 1, an: 'I^-', b: 2, Ksp: 9.8e-9 },
    { f: 'PbCl2', cat: 'Pb^2+', a: 1, an: 'Cl^-', b: 2, Ksp: 1.7e-5 },
    { f: 'PbSO4', cat: 'Pb^2+', a: 1, an: 'SO4^2-', b: 1, Ksp: 2.53e-8 },
    { f: 'PbCO3', cat: 'Pb^2+', a: 1, an: 'CO3^2-', b: 1, Ksp: 7.4e-14 },
    { f: 'Pb(OH)2', cat: 'Pb^2+', a: 1, an: 'OH^-', b: 2, Ksp: 1.43e-20 },
    { f: 'Cu(OH)2', cat: 'Cu^2+', a: 1, an: 'OH^-', b: 2, Ksp: 2.2e-20 },
    { f: 'CuCO3', cat: 'Cu^2+', a: 1, an: 'CO3^2-', b: 1, Ksp: 1.4e-10 },
    { f: 'Fe(OH)2', cat: 'Fe^2+', a: 1, an: 'OH^-', b: 2, Ksp: 4.87e-17 },
    { f: 'Fe(OH)3', cat: 'Fe^3+', a: 1, an: 'OH^-', b: 3, Ksp: 2.79e-39 },
    { f: 'FeCO3', cat: 'Fe^2+', a: 1, an: 'CO3^2-', b: 1, Ksp: 3.13e-11 },
    { f: 'Mg(OH)2', cat: 'Mg^2+', a: 1, an: 'OH^-', b: 2, Ksp: 5.61e-12 },
    { f: 'MgCO3', cat: 'Mg^2+', a: 1, an: 'CO3^2-', b: 1, Ksp: 6.82e-6 },
    { f: 'Zn(OH)2', cat: 'Zn^2+', a: 1, an: 'OH^-', b: 2, Ksp: 3.0e-17 },
    { f: 'ZnCO3', cat: 'Zn^2+', a: 1, an: 'CO3^2-', b: 1, Ksp: 1.46e-10 },
    { f: 'Mn(OH)2', cat: 'Mn^2+', a: 1, an: 'OH^-', b: 2, Ksp: 2.0e-13 },
    { f: 'MnCO3', cat: 'Mn^2+', a: 1, an: 'CO3^2-', b: 1, Ksp: 2.24e-11 },
];
const KSP = Object.fromEntries(POUCO_SOLUVEIS.map((p) => [p.f, p]));
export const kpsDe = (f) => KSP[f];

/* ---------- sais solúveis que podem se formar (g/100 g de água, 25 °C) ---------- */
export const SOLUVEIS = {
    NaNO3: 91.2, NH4Cl: 39.5, Na2SO4: 28.1, K2SO4: 12.0, '(NH4)2SO4': 76.4, CH3COONa: 123.3, CH3COOK: 268.6,
    ZnSO4: 57.7, ZnCl2: 432, 'Zn(NO3)2': 120, MgCl2: 54.3, MgSO4: 35.1, 'Mg(NO3)2': 71.2, 'Ca(NO3)2': 144,
    '(CH3COO)2Ca': 34.7, 'Ba(NO3)2': 10.5, '(CH3COO)2Ba': 72, 'Ba(OH)2': 3.89, CuCl2: 75.7, 'Cu(NO3)2': 137.8,
    FeCl2: 68.5, FeSO4: 29.5, 'Fe(NO3)3': 150, 'Fe2(SO4)3': 440, '(CH3COO)2Pb': 44.3, MnSO4: 64, MnCl2: 77.3,
    CH3COOAg: 1.02, K2CO3: 112, '(NH4)2CO3': 100, KHCO3: 36.2, NaI: 184, NaMnO4: 90, LiCl: 84, AgF: 172,
    '(CH3COO)2Cu': 7.2, '(CH3COO)2Zn': 43, '(CH3COO)2Mg': 65, NH4I: 177, NH4HCO3: 24.8, 'Mn(NO3)2': 161,
    'Pb(NO3)2': 59.7, CaI2: 209, BaI2: 221, MgI2: 148, ZnI2: 450, FeI2: 200, CuI2: null, NaBr: 94.3,
    KBr: 67.8, KOH: 121, NaOH: 111, NaHCO3: 10.3, Na2CO3: 30.7, KI: 148, KCl: 35.5, NaCl: 36.0, KNO3: 38.3,
};

/* ---------- indicadores ácido-base (faixas de viragem reais) ---------- */
export const INDICADORES = {
    fenolftaleina: { nome: 'fenolftaleína', estados: ['incolor', 'rosa-claro', 'rosa-magenta'], pontos: [[8.2, [255, 255, 255, 0]], [9.1, [236, 92, 170, 0.45]], [10.0, [214, 34, 128, 0.85]]] },
    bromotimol: { nome: 'azul de bromotimol', estados: ['amarelo', 'verde', 'azul'], pontos: [[6.0, [230, 198, 25, 0.75]], [6.8, [64, 160, 74, 0.75]], [7.6, [29, 79, 196, 0.8]]] },
    metila: { nome: 'alaranjado de metila', estados: ['vermelho', 'laranja', 'amarelo'], pontos: [[3.1, [214, 48, 40, 0.75]], [3.8, [236, 112, 36, 0.75]], [4.4, [242, 181, 28, 0.7]]] },
};
export function corIndicador(ind, pH) {
    const p = INDICADORES[ind].pontos;
    if (pH <= p[0][0]) return p[0][1];
    if (pH >= p[p.length - 1][0]) return p[p.length - 1][1];
    for (let i = 1; i < p.length; i++) {
        if (pH <= p[i][0]) {
            const t = (pH - p[i - 1][0]) / (p[i][0] - p[i - 1][0]);
            return p[i].slice(1)[0].map((v, j) => p[i - 1][1][j] + (v - p[i - 1][1][j]) * t);
        }
    }
    return p[0][1];
}

/* ---------- soluções prontas do almoxarifado ---------- */
// c: mol/L do soluto; ou pct (% m/m) com densidade aproximada; gotas: indicadores (0,05 mL por gota)
export const SOLUCOES = [
    { id: 'hcl01', nome: 'HCl 0,1 mol/L', s: 'HCl', c: 0.1, v: 25 },
    { id: 'hcl1', nome: 'HCl 1 mol/L', s: 'HCl', c: 1, v: 25 },
    { id: 'naoh01', nome: 'NaOH 0,1 mol/L', s: 'NaOH', c: 0.1, v: 50 },
    { id: 'naoh1', nome: 'NaOH 1 mol/L', s: 'NaOH', c: 1, v: 25 },
    { id: 'h2so4005', nome: 'H₂SO₄ 0,05 mol/L', s: 'H2SO4', c: 0.05, v: 25 },
    { id: 'hno301', nome: 'HNO₃ 0,1 mol/L', s: 'HNO3', c: 0.1, v: 25 },
    { id: 'hac01', nome: 'Ácido acético 0,1 mol/L', s: 'CH3COOH', c: 0.1, v: 25 },
    { id: 'vinagre', nome: 'Vinagre (≈ 4% de ácido acético, 0,7 mol/L)', s: 'CH3COOH', c: 0.70, v: 50 },
    { id: 'nh301', nome: 'NH₃ 0,1 mol/L (amônia aquosa)', s: 'NH3', c: 0.1, v: 25 },
    { id: 'nacl01', nome: 'NaCl 0,1 mol/L', s: 'NaCl', c: 0.1, v: 25 },
    { id: 'agno301', nome: 'AgNO₃ 0,1 mol/L', s: 'AgNO3', c: 0.1, v: 10 },
    { id: 'bacl201', nome: 'BaCl₂ 0,1 mol/L', s: 'BaCl2', c: 0.1, v: 10 },
    { id: 'pbno301', nome: 'Pb(NO₃)₂ 0,1 mol/L', s: 'Pb(NO3)2', c: 0.1, v: 10 },
    { id: 'ki01', nome: 'KI 0,1 mol/L', s: 'KI', c: 0.1, v: 10 },
    { id: 'cuso401', nome: 'CuSO₄ 0,1 mol/L', s: 'CuSO4.5H2O', c: 0.1, v: 25 },
    { id: 'fecl301', nome: 'FeCl₃ 0,1 mol/L', s: 'FeCl3', c: 0.1, v: 10 },
    { id: 'na2co301', nome: 'Na₂CO₃ 0,1 mol/L', s: 'Na2CO3', c: 0.1, v: 25 },
    { id: 'nahco301', nome: 'NaHCO₃ 0,5 mol/L', s: 'NaHCO3', c: 0.5, v: 25 },
    { id: 'kmno4001', nome: 'KMnO₄ 0,01 mol/L', s: 'KMnO4', c: 0.01, v: 10 },
    { id: 'h2o23', nome: 'Água oxigenada 10 vol. (≈ 3%, 0,88 mol/L)', s: 'H2O2', c: 0.88, v: 25 },
    { id: 'aguacal', nome: 'Água de cal (Ca(OH)₂ saturada pelo Kps, 0,011 mol/L)', s: 'Ca(OH)2', c: 0.0107, v: 25 },
    { id: 'glicose01', nome: 'Glicose 0,1 mol/L', s: 'C6H12O6', c: 0.1, v: 25 },
    { id: 'fenol', nome: 'Fenolftaleína 1% em etanol (2 gotas)', s: 'C20H14O4', ind: true, gotas: 2 },
    { id: 'btb', nome: 'Azul de bromotimol 0,04% (2 gotas)', s: 'C27H28Br2O5S', ind: true, gotas: 2 },
    { id: 'metila', nome: 'Alaranjado de metila 0,1% (2 gotas)', s: 'C14H14N3NaO3S', ind: true, gotas: 2 },
];

/* ---------- busca de espécies ---------- */
const cacheGerados = new Map();
/** Devolve os dados de uma espécie: substância do banco, íon ou sal gerado a partir de íons. */
export function especie(k) {
    if (SUBSTANCIAS[k]) return SUBSTANCIAS[k];
    if (IONS[k]) return { id: k, f: k, nome: IONS[k].nome, ion: true, M: massaMolar(k), ...IONS[k] };
    if (cacheGerados.has(k)) return cacheGerados.get(k);
    const cats = Object.keys(IONS).filter((i) => IONS[i].z > 0);
    const ans = Object.keys(IONS).filter((i) => IONS[i].z < 0);
    for (const c of cats) for (const a of ans) {
        if (compor(c, a) === k) {
            const zc = IONS[c].z, za = -IONS[a].z, g = mdc(zc, za);
            const s = SOLUVEIS[k];
            const o = { id: k, f: k, nome: nomeSal(c, a), iupac: nomeSal(c, a), est: 's', dens: null, sol: s ?? 'solúvel', pol: 'iônico', aparencia: 'sólido iônico', cor: '#f2f2f2', ghs: '—', dhf: {}, ions: [[c, za / g], [a, zc / g]], cat: 'Produtos', gerado: true, M: massaMolar(k) };
            cacheGerados.set(k, o);
            return o;
        }
    }
    let M = null;
    try { M = massaMolar(k); } catch (e) { /* desconhecida */ }
    const o = { id: k, f: k, nome: fmtFormula(k), est: 's', dhf: {}, cor: '#dddddd', M, gerado: true, desconhecida: true };
    cacheGerados.set(k, o);
    return o;
}

/** ΔHf° de uma espécie numa fase (kJ/mol) ou null. */
export function entalpiaFormacao(k, fase) {
    if (IONS[k]) return IONS[k].dhf ?? null;
    const s = SUBSTANCIAS[k];
    if (!s || !s.dhf) return null;
    if (fase === 'org') fase = 'aq';
    if (s.dhf[fase] !== undefined) return s.dhf[fase];
    if (fase === 'aq' && s.dhf.l !== undefined && (s.id === 'CH3COOH' || s.id === 'H2O2')) return s.dhf.l;
    return null;
}

export const CPK = {
    H: '#ffffff', C: '#909090', N: '#3050f8', O: '#ff0d0d', F: '#90e050', Na: '#ab5cf2', Mg: '#8aff00', Al: '#bfa6a6',
    Si: '#f0c8a0', P: '#ff8000', S: '#ffff30', Cl: '#1ff01f', K: '#8f40d4', Ca: '#3dff00', Mn: '#9c7ac7', Fe: '#e06633',
    Cu: '#c88033', Zn: '#7d80b0', Br: '#a62929', Ag: '#c0c0c0', I: '#940094', Ba: '#00c900', Pb: '#575961', Li: '#cc80ff', B: '#ffb5b5',
};
export const RAIO_COV = { H: 0.31, C: 0.76, N: 0.71, O: 0.66, F: 0.57, P: 1.07, S: 1.05, Cl: 1.02, Br: 1.20, I: 1.39, Na: 1.66, K: 2.03, Mn: 1.39, B: 0.84, Si: 1.11 };
export const RAIO_VDW = { H: 1.2, C: 1.7, N: 1.55, O: 1.52, F: 1.47, P: 1.8, S: 1.8, Cl: 1.75, Br: 1.85, I: 1.98, Na: 2.27, K: 2.75, Mn: 2.0, B: 1.92, Si: 2.1 };
