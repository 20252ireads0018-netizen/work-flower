/*
 * Motor químico do laboratório: fases, dissolução (solubilidade e Kps), reações (ácido-base, precipitação,
 * efervescência, oxirredução por potenciais-padrão, combustão, decomposição), pH por balanço de carga,
 * balanceamento por álgebra linear (núcleo da matriz de átomos) e termoquímica (ΔH° e q = m·c·ΔT).
 */
import {
    SUBSTANCIAS, IONS, POUCO_SOLUVEIS, SOLUVEIS, INDICADORES, KW,
    especie, entalpiaFormacao, analisarFormula, massaMolar, compor, fmtFormula, corIndicador, kpsDe, num,
} from './quimica-dados.js';

const EPS = 1e-13;

/* ================= conjunto de espécies ================= */

export class Pool {
    constructor(itens = []) {
        this.m = new Map();
        for (const it of itens) this.add(it.k, it.fase, it.n, it.o);
    }
    get(k, f) { return this.m.get(k + '|' + f)?.n || 0; }
    item(k, f) { return this.m.get(k + '|' + f); }
    add(k, f, n, o) {
        if (!n) return;
        const c = k + '|' + f;
        const it = this.m.get(c);
        if (it) {
            it.n += n;
            if (o && (!it.o || n > it.n * 0.5)) it.o = it.o || o;
            if (it.n < 1e-14) this.m.delete(c);
        } else if (n > 1e-14) this.m.set(c, o ? { k, fase: f, n, o } : { k, fase: f, n });
    }
    itens() { return [...this.m.values()]; }
    clone() { return new Pool(this.itens().map((i) => ({ ...i }))); }
    serializar() { return this.itens().filter((i) => i.n > 1e-14).map((i) => (i.o ? { k: i.k, fase: i.fase, n: +i.n.toPrecision(10), o: i.o } : { k: i.k, fase: i.fase, n: +i.n.toPrecision(10) })); }
    total() { return Object.fromEntries(this.itens().map((i) => [i.k + '|' + i.fase, i.n])); }
}

const M = (k) => especie(k).M || 0;
const grupoLiq = (k) => SUBSTANCIAS[k]?.grupo || 'polar';

/* ================= fases e volume ================= */

/** Separa o conteúdo em fase aquosa (polar), fase orgânica (apolar), sólidos e gases. Volumes em mL. */
export function analisarFases(pool) {
    const itens = pool.itens();
    const liq = itens.filter((i) => i.fase === 'l');
    const temPolar = liq.some((i) => grupoLiq(i.k) === 'polar');
    const temApolar = liq.some((i) => grupoLiq(i.k) === 'apolar');
    const aq = { V: 0, m: 0, liquidos: [] }, org = { V: 0, m: 0, liquidos: [] };
    for (const i of liq) {
        const s = especie(i.k);
        const m = i.n * s.M;
        const V = m / (s.dens || 1);
        const g = grupoLiq(i.k);
        const alvo = g === 'apolar' ? org : g === 'polar' ? aq : (temPolar || !temApolar ? aq : org);
        alvo.V += V; alvo.m += m; alvo.liquidos.push({ ...i, V, m });
    }
    for (const i of itens) {
        if (i.fase === 'aq') {
            const s = especie(i.k);
            const m = i.n * (s.M || 0);
            aq.m += m;
            if (s.est === 'l' && !s.ions && s.dens) aq.V += m / s.dens;
        } else if (i.fase === 'org') org.m += i.n * (especie(i.k).M || 0);
    }
    aq.dens = aq.V > 0 ? aq.m / aq.V : null;
    org.dens = org.V > 0 ? org.m / org.V : null;
    const mAgua = pool.get('H2O', 'l') * M('H2O');
    const solidos = itens.filter((i) => i.fase === 's').map((i) => {
        const s = especie(i.k);
        return { ...i, m: i.n * s.M, V: (i.n * s.M) / (s.dens || 2.5), cor: s.cor || '#dddddd' };
    });
    const gases = itens.filter((i) => i.fase === 'g');
    return { aq, org, mAgua, solidos, gases, Vliq: aq.V + org.V, VaqL: aq.V / 1000 };
}

/** Capacidade calorífica do conteúdo (J/K). */
export function capacidadeCalorifica(pool) {
    let C = 0;
    for (const i of pool.itens()) {
        const s = especie(i.k);
        const m = i.n * (s.M || 0);
        if (i.fase === 'l') C += m * (s.cp || 2.0);
        else if (i.fase === 's') C += m * 0.8;
        else if (i.fase === 'aq' && s.est === 'l') C += m * (s.cp || 2.0);
    }
    return C;
}

/* ================= pH por balanço de carga ================= */

const SISTEMAS = [
    { nome: 'acetato', formas: [['CH3COOH', 'aq'], ['CH3COO^-', 'aq']], z0: 0, Ka: [1.75e-5] },
    { nome: 'amônio', formas: [['NH4^+', 'aq'], ['NH3', 'aq']], z0: 1, Ka: [5.62e-10] },
    { nome: 'carbonato', formas: [['CO2', 'aq'], ['HCO3^-', 'aq'], ['CO3^2-', 'aq']], z0: 0, Ka: [4.45e-7, 4.69e-11] },
    { nome: 'sulfato', formas: [['HSO4^-', 'aq'], ['SO4^2-', 'aq']], z0: -1, Ka: [1.02e-2] },
    { nome: 'peróxido', formas: [['H2O2', 'aq']], z0: 0, Ka: [2.24e-12] },
    { nome: 'Fe³⁺ (hidrólise)', formas: [['Fe^3+', 'aq']], z0: 3, Ka: [6.3e-3] },
    { nome: 'Cu²⁺ (hidrólise)', formas: [['Cu^2+', 'aq']], z0: 2, Ka: [3.2e-8] },
    { nome: 'Pb²⁺ (hidrólise)', formas: [['Pb^2+', 'aq']], z0: 2, Ka: [2.0e-8] },
    { nome: 'Zn²⁺ (hidrólise)', formas: [['Zn^2+', 'aq']], z0: 2, Ka: [1.0e-9] },
    { nome: 'Fe²⁺ (hidrólise)', formas: [['Fe^2+', 'aq']], z0: 2, Ka: [3.2e-10] },
];
const NO_SISTEMA = new Set(SISTEMAS.flatMap((s) => s.formas.map(([k, f]) => k + '|' + f)));

/** Resolve [H⁺] pelo balanço de carga (bisseção em log[H⁺]). Constantes a 25 °C. */
export function calcularPH(pool, VL) {
    if (!(VL > 0) || pool.get('H2O', 'l') <= 0) return null;
    let fixo = 0;
    for (const i of pool.itens()) {
        if (i.fase !== 'aq' || !IONS[i.k] || i.k === 'H^+' || i.k === 'OH^-' || NO_SISTEMA.has(i.k + '|aq')) continue;
        fixo += IONS[i.k].z * (i.n / VL);
    }
    const sis = SISTEMAS.map((s) => ({ ...s, C: s.formas.reduce((a, [k, f]) => a + pool.get(k, f), 0) / VL })).filter((s) => s.C > 0);
    const carga = (h) => {
        let q = h - KW / h + fixo;
        for (const s of sis) {
            const n = s.Ka.length;
            const termos = [];
            let prod = 1;
            for (let j = 0; j <= n; j++) {
                termos.push(prod * h ** (n - j));
                prod *= s.Ka[j] ?? 1;
            }
            const D = termos.reduce((a, b) => a + b, 0);
            for (let j = 0; j <= n; j++) q += (s.z0 - j) * s.C * (termos[j] / D);
        }
        return q;
    };
    let lo = -16, hi = 2;
    for (let it = 0; it < 120; it++) {
        const meio = (lo + hi) / 2;
        if (carga(10 ** meio) > 0) hi = meio; else lo = meio;
    }
    const h = 10 ** ((lo + hi) / 2);
    const pH = -Math.log10(h);
    // tampão (Henderson–Hasselbalch) se houver par conjugado com as duas formas
    let tampao = null;
    for (const s of SISTEMAS.slice(0, 2)) {
        const a = pool.get(...s.formas[0]), b = pool.get(...s.formas[1]);
        const [ha, base] = s.z0 === 1 ? [a, b] : [a, b];
        if (ha > 0 && base > 0 && ha / base < 10 && base / ha < 10) {
            const pKa = -Math.log10(s.Ka[0]);
            tampao = { sistema: s.nome, pKa, razao: base / ha, pH: pKa + Math.log10(base / ha), ha: s.formas[0][0], base: s.formas[1][0] };
        }
    }
    return { pH, h, oh: KW / h, pOH: 14 - pH, tampao };
}

/* ================= balanceamento (núcleo da matriz de átomos) ================= */

const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
class Fr {
    constructor(n, d = 1) { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; this.n = n / g; this.d = d / g; }
    sub(o) { return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { return new Fr(this.n * o.n, this.d * o.d); }
    div(o) { return new Fr(this.n * o.d, this.d * o.n); }
    get zero() { return this.n === 0; }
    toString() { return this.d === 1 ? String(this.n) : `${this.n}/${this.d}`; }
}

/**
 * Balanceia reagentes → produtos. Monta a matriz A (linhas: elementos e carga; colunas: espécies,
 * produtos com sinal negativo) e acha o vetor do núcleo A·x = 0 com menores inteiros positivos.
 * Devolve { coefs, linhas, matriz, escalonada } ou { erro }.
 */
export function balancear(reag, prod) {
    const esp = [...reag, ...prod];
    let parse;
    try { parse = esp.map((f) => analisarFormula(f)); } catch (e) { return { erro: e.message }; }
    const linhas = [...new Set(parse.flatMap((p) => Object.keys(p.el)))];
    if (parse.some((p) => p.z)) linhas.push('carga');
    const A = linhas.map((l) => esp.map((_, j) => {
        const sinal = j < reag.length ? 1 : -1;
        const v = l === 'carga' ? parse[j].z : (parse[j].el[l] || 0);
        return new Fr(v * sinal);
    }));
    const matriz = A.map((r) => r.map((x) => x.n));
    // escalonamento reduzido (Gauss-Jordan) em frações
    const m = A.map((r) => r.slice());
    const nCol = esp.length;
    const pivos = [];
    let lin = 0;
    for (let c = 0; c < nCol && lin < m.length; c++) {
        let p = -1;
        for (let r = lin; r < m.length; r++) if (!m[r][c].zero) { p = r; break; }
        if (p < 0) continue;
        [m[lin], m[p]] = [m[p], m[lin]];
        const piv = m[lin][c];
        m[lin] = m[lin].map((x) => x.div(piv));
        for (let r = 0; r < m.length; r++) {
            if (r === lin || m[r][c].zero) continue;
            const f = m[r][c];
            m[r] = m[r].map((x, j) => x.sub(f.mul(m[lin][j])));
        }
        pivos.push(c);
        lin++;
    }
    const livres = [...Array(nCol).keys()].filter((c) => !pivos.includes(c));
    const escalonada = m.slice(0, lin).map((r) => r.map(String));
    if (livres.length !== 1) return { erro: livres.length === 0 ? 'Sem solução não trivial: a equação não pode ser balanceada com essas espécies.' : 'Mais de uma solução independente: faltam informações (há reações combinadas).', linhas, matriz, escalonada };
    const x = Array(nCol).fill(null);
    x[livres[0]] = new Fr(1);
    pivos.forEach((c, r) => { x[c] = new Fr(0).sub(m[r][livres[0]]); });
    const lcm = x.reduce((a, f) => (a * f.d) / gcd(a, f.d), 1);
    let ints = x.map((f) => (f.n * lcm) / f.d);
    const g = ints.reduce((a, b) => gcd(a, b), 0) || 1;
    ints = ints.map((v) => v / g);
    if (ints.every((v) => v <= 0)) ints = ints.map((v) => -v);
    if (ints.some((v) => v <= 0)) return { erro: 'Os coeficientes não são todos positivos: confira se reagentes e produtos estão nos lados certos.', linhas, matriz, escalonada };
    return { coefs: ints, linhas, matriz, escalonada };
}

/* ================= formatação de equações ================= */

const FASE = { aq: '(aq)', l: '(l)', s: '(s)', g: '(g)', org: '(org)' };
export const fmtEsp = (k, fase) => fmtFormula(k) + (FASE[fase] || '');
export function fmtEquacao(reag, prod) {
    const lado = (l) => l.map(([c, k, f]) => (c !== 1 ? c + ' ' : '') + fmtEsp(k, f)).join(' + ');
    return lado(reag) + ' → ' + lado(prod);
}

/** Coeficientes inteiros a partir da lista iônica do motor. */
function ladosIonicos(ionica) {
    const den = ionica.map(([, , nu]) => {
        let d = 1;
        while (Math.abs(nu * d - Math.round(nu * d)) > 1e-9 && d < 1000) d++;
        return d;
    });
    const L = den.reduce((a, b) => (a * b) / gcd(a, b), 1);
    const reag = [], prod = [];
    for (const [k, f, nu] of ionica) (nu < 0 ? reag : prod).push([Math.round(Math.abs(nu) * L), k, f]);
    const g = [...reag, ...prod].reduce((a, [c]) => gcd(a, c), 0) || 1;
    return { reag: reag.map(([c, k, f]) => [c / g, k, f]), prod: prod.map(([c, k, f]) => [c / g, k, f]) };
}

function parceiro(k, pool, ionica) {
    const it = pool.item(k, 'aq');
    if (it?.o) {
        const s = especie(it.o);
        const o = s.ions?.find(([i]) => IONS[i].z * IONS[k].z < 0);
        if (o) return o[0];
    }
    const usados = new Set(ionica.map(([x]) => x));
    let melhor = null, nm = 0;
    for (const i of pool.itens()) {
        if (i.fase !== 'aq' || !IONS[i.k] || usados.has(i.k) || IONS[i.k].z * IONS[k].z >= 0) continue;
        if (i.n > nm) { nm = i.n; melhor = i.k; }
    }
    return melhor;
}

function faseDoComposto(f) {
    if (f === 'H2O') return 'l';
    if (kpsDe(f) || SUBSTANCIAS[f]?.sol === 'insolúvel') return 's';
    return 'aq';
}

/** Equação "molecular" (com os compostos de origem), balanceada pelo método algébrico. */
function equacaoMolecular(ionica, pool) {
    if (!ionica.some(([k]) => IONS[k])) return null;
    const reag = [], prod = [], parceiros = [];
    for (const [k, fase, nu] of ionica) {
        if (nu < 0) {
            if (IONS[k]) {
                const p = parceiro(k, pool, ionica);
                if (!p) return null;
                parceiros.push(p);
                const f = IONS[k].z > 0 ? compor(k, p) : compor(p, k);
                reag.push([f, 'aq']);
            } else reag.push([k, fase]);
        } else if (!IONS[k]) prod.push([k, fase]);
    }
    const prodIons = ionica.filter(([k, , nu]) => nu > 0 && IONS[k]).map(([k]) => k);
    const pares = [];
    const coberto = new Set();
    const oposto = (a, lista) => lista.find((b) => IONS[a].z * IONS[b].z < 0);
    for (const pi of prodIons) {
        const p = oposto(pi, parceiros.filter((x) => !coberto.has(x))) || oposto(pi, parceiros) || oposto(pi, prodIons);
        if (!p) return null;
        pares.push(IONS[pi].z > 0 ? [pi, p] : [p, pi]);
        coberto.add(pi); coberto.add(p);
    }
    for (const pa of parceiros) {
        if (coberto.has(pa)) continue;
        const p = oposto(pa, parceiros.filter((x) => !coberto.has(x))) || oposto(pa, parceiros) || oposto(pa, prodIons);
        if (!p) return null;
        pares.push(IONS[pa].z > 0 ? [pa, p] : [p, pa]);
        coberto.add(pa); coberto.add(p);
    }
    for (const [c, a] of pares) {
        const f = compor(c, a);
        if (f === 'H2CO3') { prod.push(['H2O', 'l'], ['CO2', 'g']); continue; }
        if (f === 'NH4OH') { prod.push(['NH3', 'aq'], ['H2O', 'l']); continue; }
        prod.push([f, faseDoComposto(f)]);
    }
    const uniq = (l) => l.filter((x, i) => l.findIndex((y) => y[0] === x[0]) === i);
    const R = uniq(reag), P = uniq(prod).filter(([k]) => !R.some(([r]) => r === k));
    const b = balancear(R.map(([k]) => k), P.map(([k]) => k));
    if (b.erro) return null;
    return {
        reag: R.map(([k, f], i) => [b.coefs[i], k, f]),
        prod: P.map(([k, f], i) => [b.coefs[R.length + i], k, f]),
        balanco: b,
    };
}

/* ================= aplicação de uma reação ================= */

function aplicar(pool, ionica, { externos = [], limite = Infinity } = {}) {
    let xi = limite, lim = null;
    for (const [k, f, nu] of ionica) {
        if (nu >= 0 || externos.includes(k)) continue;
        const d = pool.get(k, f) / -nu;
        if (d < xi) { xi = d; lim = k + '|' + f; }
    }
    if (!(xi > EPS) || !Number.isFinite(xi)) return null;
    const antes = pool.total();
    for (const [k, f, nu] of ionica) {
        if (externos.includes(k) && nu < 0) continue;
        if (nu < 0) {
            const it = pool.item(k, f);
            it.n += nu * xi;
            if (it.n < 1e-14 * Math.max(1, -nu * xi)) pool.m.delete(k + '|' + f);
        }
    }
    const liberado = [];
    for (const [k, f, nu] of ionica) {
        if (nu <= 0) continue;
        if (f === 'g') { liberado.push([k, nu * xi]); continue; }
        pool.add(k, f, nu * xi);
    }
    return { xi, limitante: lim, antes, liberado };
}

function dH(ionica) {
    let s = 0;
    for (const [k, f, nu] of ionica) {
        const h = entalpiaFormacao(k, f);
        if (h === null || h === undefined) return null;
        s += nu * h;
    }
    return s;
}

/* ================= regras ================= */

const tem = (pool, k, f = 'aq') => pool.get(k, f) > EPS;
const solidosDe = (pool) => pool.itens().filter((i) => i.fase === 's');

const OXIDOS = { MgO: [['Mg^2+', 1], 1], Ag2O: [['Ag^+', 2], 1] };

const SEMI = [
    { ox: [['Mg^2+', 'aq', 1]], red: [['Mg', 's', 1]], e: 2, E: -2.37 },
    { ox: [['Zn^2+', 'aq', 1]], red: [['Zn', 's', 1]], e: 2, E: -0.76 },
    { ox: [['Fe^2+', 'aq', 1]], red: [['Fe', 's', 1]], e: 2, E: -0.44 },
    { ox: [['Pb^2+', 'aq', 1]], red: [['Pb', 's', 1]], e: 2, E: -0.13 },
    { ox: [['H^+', 'aq', 2]], red: [['H2', 'g', 1]], e: 2, E: 0.0, soOx: true },
    { ox: [['Cu^2+', 'aq', 1]], red: [['Cu', 's', 1]], e: 2, E: 0.34 },
    { ox: [['I2', 'aq', 1]], red: [['I^-', 'aq', 2]], e: 2, E: 0.54 },
    { ox: [['O2', 'g', 1], ['H^+', 'aq', 2]], red: [['H2O2', 'aq', 1]], e: 2, E: 0.70, soRed: true, o2: true },
    { ox: [['Fe^3+', 'aq', 1]], red: [['Fe^2+', 'aq', 1]], e: 1, E: 0.77 },
    { ox: [['Ag^+', 'aq', 1]], red: [['Ag', 's', 1]], e: 1, E: 0.80 },
    { ox: [['NO3^-', 'aq', 1], ['H^+', 'aq', 4]], red: [['NO', 'g', 1], ['H2O', 'l', 2]], e: 3, E: 0.96, soOx: true },
    { ox: [['MnO4^-', 'aq', 1], ['H^+', 'aq', 8]], red: [['Mn^2+', 'aq', 1], ['H2O', 'l', 4]], e: 5, E: 1.51, soOx: true },
    { ox: [['H2O2', 'aq', 1], ['H^+', 'aq', 2]], red: [['H2O', 'l', 2]], e: 2, E: 1.78, soOx: true, h2o2: true },
];
export const POTENCIAIS = SEMI;

function regraRedox(pool) {
    let melhor = null;
    for (const A of SEMI) {
        if (A.soRed || !A.ox.every(([k, f]) => tem(pool, k, f))) continue;
        for (const B of SEMI) {
            if (B === A || B.soOx || !B.red.every(([k, f]) => tem(pool, k, f))) continue;
            if (A.h2o2 && B.o2) continue; // desproporcionamento do H2O2: só com catalisador (regra própria)
            const dE = A.E - B.E;
            if (dE < 0.15) continue;
            if (!melhor || dE > melhor.dE) melhor = { A, B, dE };
        }
    }
    if (!melhor) return null;
    const { A, B } = melhor;
    const L = (A.e * B.e) / gcd(A.e, B.e);
    const a = L / A.e, b = L / B.e;
    const soma = new Map();
    const put = (k, f, v) => { const c = k + '|' + f; soma.set(c, (soma.get(c) || 0) + v); };
    for (const [k, f, n] of A.ox) put(k, f, -n * a);
    for (const [k, f, n] of A.red) put(k, f, n * a);
    for (const [k, f, n] of B.red) put(k, f, -n * b);
    for (const [k, f, n] of B.ox) put(k, f, n * b);
    const ionica = [...soma].filter(([, v]) => Math.abs(v) > 1e-9).map(([c, v]) => { const [k, f] = c.split('|'); return [k, f, v]; });
    const oxid = A.ox[0][0], red = B.red[0][0];
    return { tipo: 'oxirredução', ionica, dE: melhor.dE, titulo: `Oxirredução: ${fmtFormula(red)} é oxidado por ${fmtFormula(oxid)} (ΔE° = ${melhor.dE.toFixed(2).replace('.', ',')} V)` };
}

function combustivel(pool, fz) {
    for (const i of pool.itens()) {
        const s = especie(i.k);
        if (!s.comb) continue;
        if (i.fase === 'g') return i;
        if (i.fase === 'l') {
            const g = grupoLiq(i.k);
            if (g === 'apolar') return i;
            const V = (i.n * s.M) / s.dens;
            if (fz.aq.V > 0 && V / fz.aq.V >= 0.4) return i;
        }
        if (i.fase === 's' && i.k === 'Mg' && fz.mAgua <= 0) return i;
        if (i.fase === 'aq' && i.k === 'CH3COOH') continue;
    }
    return null;
}

function regras(pool, T, opc, fz) {
    const H = tem(pool, 'H^+'), OH = tem(pool, 'OH^-');
    if (H && OH) return { tipo: 'neutralização', titulo: 'Neutralização ácido forte + base forte', ionica: [['H^+', 'aq', -1], ['OH^-', 'aq', -1], ['H2O', 'l', 1]], obs: 'Libera calor (ΔH ≈ −55,8 kJ por mol de água formada).' };
    if (H && tem(pool, 'CO3^2-')) {
        if (pool.get('H^+', 'aq') >= 2 * pool.get('CO3^2-', 'aq')) return { tipo: 'efervescência', titulo: 'Carbonato + ácido → CO₂', ionica: [['CO3^2-', 'aq', -1], ['H^+', 'aq', -2], ['CO2', 'g', 1], ['H2O', 'l', 1]], obs: 'Efervescência: bolhas de CO₂ (gás incolor que turva a água de cal).' };
        return { tipo: 'ácido-base', titulo: 'Protonação do carbonato', ionica: [['CO3^2-', 'aq', -1], ['H^+', 'aq', -1], ['HCO3^-', 'aq', 1]] };
    }
    if (H && tem(pool, 'HCO3^-')) return { tipo: 'efervescência', titulo: 'Bicarbonato + ácido → CO₂', ionica: [['HCO3^-', 'aq', -1], ['H^+', 'aq', -1], ['CO2', 'g', 1], ['H2O', 'l', 1]], obs: 'Efervescência: bolhas de CO₂.' };
    if (H && tem(pool, 'CH3COO^-')) return { tipo: 'ácido-base', titulo: 'Ácido forte desloca o ácido acético', ionica: [['CH3COO^-', 'aq', -1], ['H^+', 'aq', -1], ['CH3COOH', 'aq', 1]], obs: 'Forma-se ácido acético (cheiro de vinagre).' };
    if (H && tem(pool, 'NH3')) return { tipo: 'neutralização', titulo: 'Neutralização da amônia', ionica: [['NH3', 'aq', -1], ['H^+', 'aq', -1], ['NH4^+', 'aq', 1]], obs: 'Exotérmica; forma íon amônio.' };
    if (OH && tem(pool, 'CH3COOH')) return { tipo: 'neutralização', titulo: 'Neutralização ácido fraco + base forte', ionica: [['CH3COOH', 'aq', -1], ['OH^-', 'aq', -1], ['CH3COO^-', 'aq', 1], ['H2O', 'l', 1]] };
    if (OH && tem(pool, 'NH4^+')) return { tipo: 'ácido-base', titulo: 'Base forte libera amônia', ionica: [['NH4^+', 'aq', -1], ['OH^-', 'aq', -1], ['NH3', 'aq', 1], ['H2O', 'l', 1]], obs: 'Odor de amônia (NH₃).' };
    if (OH && tem(pool, 'HCO3^-')) return { tipo: 'ácido-base', titulo: 'Bicarbonato + base → carbonato', ionica: [['HCO3^-', 'aq', -1], ['OH^-', 'aq', -1], ['CO3^2-', 'aq', 1], ['H2O', 'l', 1]] };
    if (OH && tem(pool, 'CO2')) return { tipo: 'ácido-base', titulo: 'CO₂ absorvido pela base', ionica: [['CO2', 'aq', -1], ['OH^-', 'aq', -1], ['HCO3^-', 'aq', 1]] };
    if (tem(pool, 'CH3COOH') && tem(pool, 'HCO3^-')) return { tipo: 'efervescência', titulo: 'Vinagre + bicarbonato → CO₂', ionica: [['CH3COOH', 'aq', -1], ['HCO3^-', 'aq', -1], ['CH3COO^-', 'aq', 1], ['CO2', 'g', 1], ['H2O', 'l', 1]], obs: 'Efervescência intensa (CO₂).' };
    if (tem(pool, 'CH3COOH') && tem(pool, 'CO3^2-')) return { tipo: 'ácido-base', titulo: 'Ácido acético + carbonato', ionica: [['CH3COOH', 'aq', -1], ['CO3^2-', 'aq', -1], ['CH3COO^-', 'aq', 1], ['HCO3^-', 'aq', 1]] };
    // sólidos básicos atacados por ácido
    for (const sol of solidosDe(pool)) {
        const s = especie(sol.k);
        if (OXIDOS[sol.k] && H) {
            const [[ion, n], nO] = OXIDOS[sol.k];
            return { tipo: 'ácido-base', titulo: `Ácido dissolve ${fmtFormula(sol.k)}`, ionica: [[sol.k, 's', -1], ['H^+', 'aq', -2 * nO], [ion, 'aq', n], ['H2O', 'l', nO]] };
        }
        const kp = kpsDe(sol.k);
        const ionsS = s.ions || (kp ? [[kp.cat, kp.a], [kp.an, kp.b]] : null);
        if (!ionsS || ionsS.length !== 2) continue;
        const [[cat, a], [an, b]] = ionsS;
        if (an === 'CO3^2-' && (H || tem(pool, 'CH3COOH'))) {
            if (H) return { tipo: 'efervescência', titulo: `Ácido ataca ${fmtFormula(sol.k)} → CO₂`, ionica: [[sol.k, 's', -1], ['H^+', 'aq', -2 * b], [cat, 'aq', a], ['CO2', 'g', b], ['H2O', 'l', b]], obs: 'O sólido some com efervescência (CO₂).' };
            return { tipo: 'efervescência', titulo: `Ácido acético ataca ${fmtFormula(sol.k)} → CO₂`, ionica: [[sol.k, 's', -1], ['CH3COOH', 'aq', -2 * b], [cat, 'aq', a], ['CH3COO^-', 'aq', 2 * b], ['CO2', 'g', b], ['H2O', 'l', b]], obs: 'O sólido é corroído com efervescência (como o vinagre na casca de ovo).' };
        }
        if (an === 'HCO3^-' && H) return { tipo: 'efervescência', titulo: `Ácido ataca ${fmtFormula(sol.k)} → CO₂`, ionica: [[sol.k, 's', -1], ['H^+', 'aq', -b], [cat, 'aq', a], ['CO2', 'g', b], ['H2O', 'l', b]], obs: 'Efervescência (CO₂).' };
        if (an === 'OH^-' && H) return { tipo: 'neutralização', titulo: `Ácido dissolve ${fmtFormula(sol.k)}`, ionica: [[sol.k, 's', -1], ['H^+', 'aq', -b], [cat, 'aq', a], ['H2O', 'l', b]], obs: 'O precipitado/hidróxido se dissolve no ácido.' };
    }
    const rx = regraRedox(pool);
    if (rx) {
        const obs = [];
        if (rx.ionica.some(([k, f, n]) => k === 'H2' && n > 0)) obs.push('Bolhas de H₂ (gás inflamável: estalido com chama).');
        if (rx.ionica.some(([k, f, n]) => k === 'NO' && n > 0)) obs.push('Gás NO incolor que fica castanho (NO₂) ao contato com o ar.');
        if (rx.ionica.some(([k, f, n]) => k === 'Cu' && n > 0)) obs.push('Depósito avermelhado de cobre metálico; a solução azul descora.');
        if (rx.ionica.some(([k, f, n]) => k === 'Ag' && n > 0)) obs.push('Cristais de prata se depositam no metal ("árvore de prata").');
        if (rx.ionica.some(([k, f, n]) => k === 'I2' && n > 0)) obs.push('A solução fica castanha (iodo, I₂).');
        if (rx.ionica.some(([k, f, n]) => k === 'MnO4^-' && n < 0)) obs.push('O permanganato (violeta) descora para Mn²⁺ (quase incolor).');
        if (rx.ionica.some(([k, f, n]) => k === 'O2' && n > 0)) obs.push('Libera O₂ (reacende uma brasa).');
        rx.obs = obs.join(' ');
        return rx;
    }
    if (!H && tem(pool, 'CH3COOH')) {
        for (const met of ['Mg', 'Zn', 'Fe']) {
            if (tem(pool, met, 's')) return { tipo: 'oxirredução', titulo: `Metal ativo + ácido acético → H₂`, ionica: [[met, 's', -1], ['CH3COOH', 'aq', -2], [met + '^2+', 'aq', 1], ['CH3COO^-', 'aq', 2], ['H2', 'g', 1]], obs: 'Bolhas de H₂ (mais lentas: ácido fraco).' };
        }
    }
    if (tem(pool, 'NH3')) {
        for (const p of POUCO_SOLUVEIS) {
            if (p.an !== 'OH^-' || p.cat === 'Ag^+' || p.Ksp > 1e-11 || !tem(pool, p.cat)) continue;
            const n = p.b;
            return { tipo: 'precipitação', titulo: `Amônia precipita ${fmtFormula(p.f)}`, ionica: [[p.cat, 'aq', -1], ['NH3', 'aq', -n], ['H2O', 'l', -n], [p.f, 's', 1], ['NH4^+', 'aq', n]], obs: `Precipitado de ${fmtFormula(p.f)}.` + (p.cat === 'Cu^2+' ? ' Com excesso de NH₃ ele se redissolve em [Cu(NH₃)₄]²⁺ azul-intenso (complexo não modelado).' : '') };
        }
    }
    const h2o2 = tem(pool, 'H2O2') ? 'aq' : tem(pool, 'H2O2', 'l') ? 'l' : null;
    if (h2o2) {
        const cat = tem(pool, 'MnO2', 's') ? 'MnO₂' : tem(pool, 'I^-') ? 'I⁻' : tem(pool, 'Fe^3+') ? 'Fe³⁺' : T >= 70 ? 'aquecimento' : null;
        if (cat) return { tipo: 'decomposição', titulo: `Decomposição do H₂O₂ (catalisador: ${cat})`, ionica: [['H2O2', h2o2, -2], ['H2O', 'l', 2], ['O2', 'g', 1]], obs: `Efervescência de O₂. O catalisador (${cat}) acelera a reação e não é consumido.` };
    }
    if (opc.chama) {
        const c = combustivel(pool, fz);
        if (c) {
            const s = especie(c.k);
            const { el } = analisarFormula(s.f);
            const prods = c.k === 'Mg' ? ['MgO'] : [...(el.C ? ['CO2'] : []), ...(el.H ? ['H2O'] : [])];
            const b = balancear([s.f, 'O2'], prods);
            if (!b.erro) {
                const [cf, co] = b.coefs;
                const ionica = [[c.k, c.fase, -1], ['O2', 'g', -co / cf], ...prods.map((p, i) => [p, p === 'MgO' ? 's' : p === 'H2O' ? 'l' : 'g', b.coefs[2 + i] / cf])];
                return { tipo: 'combustão', titulo: `Combustão de ${s.nome.toLowerCase()}`, ionica, externoO2: !tem(pool, 'O2', 'g'), liberarTudo: true, obs: c.k === 'Mg' ? 'Luz branca intensa; sobra um pó branco (MgO).' : c.k === 'H2' ? 'Estampido ("pop") característico do H₂.' : 'Chama; produtos CO₂ e vapor de água vão para o ar.' };
            }
        }
        if (fz.mAgua <= 0 && tem(pool, 'NaHCO3', 's')) return { tipo: 'decomposição', titulo: 'Decomposição térmica do bicarbonato', calorExterno: true, ionica: [['NaHCO3', 's', -2], ['Na2CO3', 's', 1], ['H2O', 'g', 1], ['CO2', 'g', 1]], obs: 'Libera CO₂ e vapor (é o que faz o fermento químico crescer a massa).' };
        if (fz.mAgua <= 0 && tem(pool, 'CuSO4.5H2O', 's')) return { tipo: 'decomposição', titulo: 'Desidratação do sulfato de cobre', calorExterno: true, ionica: [['CuSO4.5H2O', 's', -1], ['CuSO4', 's', 1], ['H2O', 'g', 5]], obs: 'Os cristais azuis ficam brancos (perdem a água de cristalização).' };
    }
    return null;
}

/* ================= dissolução, Kps e cristalização ================= */

function solubilidadeEm(s, T) {
    if (s.solT && s.solT.length) {
        const t = s.solT;
        if (T <= t[0][0]) return t[0][1];
        for (let i = 1; i < t.length; i++) if (T <= t[i][0]) return t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * (T - t[i - 1][0])) / (t[i][0] - t[i - 1][0]);
        return t[t.length - 1][1];
    }
    return typeof s.sol === 'number' ? s.sol : null;
}

let candidatosSais = null;
function salsSoluveis() {
    if (candidatosSais) return candidatosSais;
    const ids = new Set();
    const lista = [];
    for (const s of Object.values(SUBSTANCIAS)) {
        if (!s.ions || s.ions.length !== 2 || kpsDe(s.id) || typeof s.sol !== 'number' || s.tipo === 'acido') continue;
        ids.add(s.id); lista.push(s);
    }
    for (const [k, v] of Object.entries(SOLUVEIS)) {
        if (ids.has(k) || v === null) continue;
        const s = especie(k);
        if (!s.ions) continue;
        ids.add(k); lista.push(s);
    }
    candidatosSais = lista;
    return lista;
}

function equivalente(pool, ions) { return Math.min(...ions.map(([i, n]) => pool.get(i, 'aq') / n)); }

// sólidos básicos em meio ácido são atacados pelas regras de reação (não pelo Kps)
function acidoAtaca(pool, an) {
    if (an === 'OH^-') return ['H^+', 'NH4^+', 'CH3COOH', 'HCO3^-', 'CO2', 'Fe^3+'].some((k) => pool.get(k, 'aq') > EPS);
    if (an === 'CO3^2-') return ['H^+', 'CH3COOH'].some((k) => pool.get(k, 'aq') > EPS);
    return false;
}

function dissolver(pool, T, fz, eventos) {
    let mudou = false;
    const temAgua = fz.mAgua > 0;
    const temOrg = fz.org.V > 0;
    const temLiq = fz.Vliq > 0;
    const reg = (ev) => { eventos.push(ev); mudou = true; };
    for (const it0 of pool.itens()) {
        const it = { ...it0 };
        const s = especie(it.k);
        if (s.tipo === 'indicador' && it.fase === 's' && temLiq) { pool.add(it.k, 's', -it.n); pool.add(it.k, 'aq', it.n); mudou = true; continue; }
        if (!temAgua) {
            if (it.k === 'I2' && temOrg && it.fase !== 'org') { pool.add('I2', it.fase, -it.n); pool.add('I2', 'org', it.n); mudou = true; }
            continue;
        }
        // líquidos e gases que ionizam/dissolvem por completo em água
        if ((it.fase === 'l' || it.fase === 'g') && s.tipo === 'acido' && s.ions) {
            const ionica = [[it.k, it.fase, -1], ...s.ions.map(([i, n]) => [i, 'aq', n])];
            const n = it.n;
            pool.add(it.k, it.fase, -n);
            for (const [i, q] of s.ions) pool.add(i, 'aq', q * n, it.k);
            reg({ tipo: 'ionização', titulo: `Ionização de ${fmtFormula(it.k)} em água`, ionica, xi: n, silencioso: true });
            continue;
        }
        if ((it.k === 'CH3COOH' || it.k === 'H2O2') && it.fase === 'l') { pool.add(it.k, 'l', -it.n); pool.add(it.k, 'aq', it.n); mudou = true; continue; }
        if (it.k === 'NH3' && it.fase === 'g') { const n = it.n; pool.add('NH3', 'g', -n); pool.add('NH3', 'aq', n); reg({ tipo: 'dissolução', titulo: 'NH₃ dissolve-se na água', ionica: [['NH3', 'g', -1], ['NH3', 'aq', 1]], xi: n, silencioso: true }); continue; }
        if (it.k === 'CO2' && it.fase === 'g') {
            const cap = (0.145 * fz.mAgua) / 100 / s.M - pool.get('CO2', 'aq');
            const n = Math.min(it.n, cap);
            if (n > EPS) { pool.add('CO2', 'g', -n); pool.add('CO2', 'aq', n); mudou = true; }
            continue;
        }
        if (it.k === 'I2') {
            if (temOrg && it.fase !== 'org') { pool.add('I2', it.fase, -it.n); pool.add('I2', 'org', it.n); reg({ tipo: 'extração', titulo: 'O iodo migra para a fase orgânica (semelhante dissolve semelhante)', ionica: [['I2', it.fase, -1], ['I2', 'org', 1]], xi: it.n, obs: 'A camada apolar fica violeta.' }); continue; }
        }
        // sólidos moleculares (açúcares, iodo...)
        if (it.fase === 's' && !s.ions && s.tipo !== 'metal' && s.tipo !== 'catalisador' && !OXIDOS[it.k] && !s.desconhecida) {
            const sol = solubilidadeEm(s, T);
            if (sol === null) continue;
            const cap = (sol * fz.mAgua) / 100 / s.M + (it.k === 'I2' ? pool.get('I^-', 'aq') : 0) - pool.get(it.k, 'aq');
            const n = Math.min(it.n, cap);
            if (n > EPS) { pool.add(it.k, 's', -n); pool.add(it.k, 'aq', n); reg({ tipo: 'dissolução', titulo: `Dissolução de ${s.nome.toLowerCase()}`, ionica: [[it.k, 's', -1], [it.k, 'aq', 1]], xi: n, silencioso: true }); }
        }
    }
    // cristalização de molecular supersaturado
    for (const it0 of pool.itens()) {
        const it = { ...it0 };
        if (it.fase !== 'aq' || IONS[it.k]) continue;
        const s = especie(it.k);
        if (s.est !== 's' || s.tipo === 'indicador') continue;
        const sol = solubilidadeEm(s, T);
        if (sol === null) continue;
        const cap = (sol * fz.mAgua) / 100 / s.M + (it.k === 'I2' ? pool.get('I^-', 'aq') : 0); // I2 + I⁻ ⇌ I3⁻ (solúvel, castanho)
        if (it.n > cap * 1.0001) {
            const n = it.n - cap;
            pool.add(it.k, 'aq', -n); pool.add(it.k, 's', n);
            reg({ tipo: 'cristalização', titulo: `Cristalização de ${s.nome.toLowerCase()} (solução supersaturada)`, ionica: [[it.k, 'aq', -1], [it.k, 's', 1]], xi: n, obs: 'Cristais se formam no fundo.' });
        }
    }
    if (temAgua || pool.itens().some((i) => i.fase === 'aq' && IONS[i.k])) {
        // sais solúveis: dissolver até a saturação ou cristalizar o excesso
        for (const s of salsSoluveis()) {
            const solv = solubilidadeEm(s, T);
            if (solv === null) continue;
            const Mref = s.solRef ? massaMolar(s.solRef) : s.M;
            const cap = (solv * fz.mAgua) / 100 / Mref;
            const eq = equivalente(pool, s.ions);
            const ns = pool.get(s.id, 's');
            if (ns > EPS && eq < cap && temAgua) {
                const n = Math.min(ns, cap - eq);
                if (n <= EPS) continue;
                pool.add(s.id, 's', -n);
                for (const [i, q] of s.ions) pool.add(i, 'aq', q * n, s.id);
                if (s.agua) pool.add('H2O', 'l', s.agua * n);
                const ionica = [[s.id, 's', -1], ...s.ions.map(([i, q]) => [i, 'aq', q]), ...(s.agua ? [['H2O', 'l', s.agua]] : [])];
                const sat = n < ns - EPS;
                reg({ tipo: 'dissolução', titulo: `Dissolução de ${s.nome.toLowerCase()}` + (sat ? ' (solução saturada: sobra corpo de fundo)' : ''), ionica, xi: n, silencioso: !sat, obs: sat ? `Atingiu a solubilidade (${String(+solv.toFixed(1)).replace('.', ',')} g/100 g de água a ${Math.round(T)} °C); o excesso fica como corpo de fundo.` : '' });
            } else if (eq > cap * 1.0005 + 1e-12 && !s.naoCristaliza) {
                const n = eq - cap;
                for (const [i, q] of s.ions) pool.add(i, 'aq', -q * n);
                if (s.agua) pool.add('H2O', 'l', -Math.min(s.agua * n, pool.get('H2O', 'l')));
                pool.add(s.id, 's', n);
                reg({ tipo: 'cristalização', titulo: `Cristalização de ${s.nome.toLowerCase()}`, ionica: [...s.ions.map(([i, q]) => [i, 'aq', -q]), [s.id, 's', 1]], xi: n, obs: temAgua ? 'Solução supersaturada: o excesso cristaliza.' : 'Sem solvente, o sal fica sólido.' });
            }
        }
    }
    // Kps: precipitação e dissolução de pouco solúveis
    const V = fz.VaqL;
    if (temAgua && V > 0) {
        for (const p of POUCO_SOLUVEIS) {
            const nc = pool.get(p.cat, 'aq'), na = pool.get(p.an, 'aq'), ns = pool.get(p.f, 's');
            if (ns <= EPS && (nc <= EPS || na <= EPS)) continue;
            const [ea, eb] = p.kExp || [p.a, p.b];
            const Q = (x) => Math.max(0, (nc + p.a * x) / V) ** ea * Math.max(0, (na + p.b * x) / V) ** eb;
            const q0 = Q(0);
            let x = 0;
            if (q0 > p.Ksp * 1.000001) {
                let lo = -Math.min(nc / p.a, na / p.b), hi = 0;
                for (let k = 0; k < 90; k++) { const mid = (lo + hi) / 2; if (Q(mid) > p.Ksp) hi = mid; else lo = mid; }
                x = lo;
            } else if (ns > EPS && q0 < p.Ksp * 0.999999 && !acidoAtaca(pool, p.an)) {
                if (Q(ns) <= p.Ksp) x = ns;
                else {
                    let lo = 0, hi = ns;
                    for (let k = 0; k < 90; k++) { const mid = (lo + hi) / 2; if (Q(mid) > p.Ksp) hi = mid; else lo = mid; }
                    x = lo;
                }
            }
            if (Math.abs(x) <= 1e-15) continue;
            const poolAntes = x < 0 ? pool.clone() : null;
            pool.add(p.f, 's', -x);
            pool.add(p.cat, 'aq', p.a * x, p.f);
            pool.add(p.an, 'aq', p.b * x, p.f);
            if (p.agua) pool.add('H2O', 'l', -p.agua * x);
            mudou = true;
            if (x < 0 && -x > 1e-9) {
                const s = especie(p.f);
                eventos.push({ tipo: 'precipitação', titulo: `Precipitação de ${s.nome.toLowerCase()}`, ionica: [[p.cat, 'aq', -p.a], [p.an, 'aq', -p.b], [p.f, 's', 1], ...(p.agua ? [['H2O', 'l', p.agua]] : [])], xi: -x, obs: `${fmtFormula(p.f)}: ${s.aparencia} (Kps = ${num(p.Ksp)}; Q passou de Kps).`, ksp: p.Ksp, poolAntes });
            }
        }
    }
    return mudou;
}

/* ================= estabilização (laço principal) ================= */

/**
 * Leva o conteúdo ao estado final: dissolve, reage e precipita até nada mais mudar.
 * Devolve { itens, eventos, T, liberado, dT }.
 */
export function estabilizar(itens, T = 25, opc = {}) {
    const pool = itens instanceof Pool ? itens : new Pool(itens);
    const antesGeral = pool.clone();
    const eventos = [];
    const C0 = capacidadeCalorifica(pool);
    for (let volta = 0; volta < 80; volta++) {
        const fz = analisarFases(pool);
        const evD = [];
        const mudou = dissolver(pool, T, fz, evD);
        for (const e of evD) if (e.ionica) eventos.push({ ...e, antes: null });
        const fz2 = analisarFases(pool);
        const r = regras(pool, T, opc, fz2);
        if (!r) { if (!mudou) break; continue; }
        const externos = r.externoO2 ? ['O2'] : [];
        const poolAntes = pool.clone();
        const res = aplicar(pool, r.ionica, { externos });
        if (!res) { if (!mudou) break; continue; }
        if (r.liberarTudo) for (const [k, f, nu] of r.ionica) if (nu > 0 && f !== 's' && f !== 'g') { pool.add(k, f, -nu * res.xi); res.liberado.push([k, nu * res.xi]); }
        eventos.push({ ...r, ...res, poolAntes });
    }
    // junta eventos repetidos (mesma equação) e completa dados
    const juntos = [];
    for (const e of eventos) {
        const chave = e.tipo + (e.externoO2 ? '+ar' : '') + '|' + e.ionica.map((x) => x.join(':')).join(',');
        const j = juntos.find((x) => x.chave === chave);
        if (j) { j.xi += e.xi; if (e.liberado) j.liberado = [...(j.liberado || []), ...e.liberado]; continue; }
        juntos.push({ ...e, chave });
    }
    let q = 0;
    for (const e of juntos) {
        const lados = ladosIonicos(e.ionica);
        e.equacaoIonica = fmtEquacao(lados.reag, lados.prod);
        e.ladosIonicos = lados;
        // balanceamento algébrico da equação iônica (com linha de carga)
        const bal = balancear(lados.reag.map(([, k]) => k), lados.prod.map(([, k]) => k));
        e.balancoIonico = bal;
        e.molecular = e.poolAntes ? equacaoMolecular(e.ionica, e.poolAntes) : (e.tipo === 'precipitação' ? equacaoMolecular(e.ionica, antesGeral) : null);
        if (e.molecular) e.equacaoMolecular = fmtEquacao(e.molecular.reag, e.molecular.prod);
        if (e.poolAntes) {
            const reag = e.ionica.filter(([, , nu]) => nu < 0);
            let lim = null, best = Infinity;
            for (const [k, f, nu] of reag) {
                if (e.externoO2 && k === 'O2') continue;
                const d = e.poolAntes.get(k, f) / -nu;
                if (d < best) { best = d; lim = [k, f]; }
            }
            e.limitante = lim;
            e.reagentes = reag.map(([k, f, nu]) => {
                const antes = e.externoO2 && k === 'O2' ? null : e.poolAntes.get(k, f);
                return { k, f, nu: -nu, antes, depois: antes === null ? null : Math.max(0, antes + nu * e.xi), consumido: -nu * e.xi, M: especie(k).M };
            });
            e.excesso = e.reagentes.filter((r) => !(lim && r.k === lim[0] && r.f === lim[1]) && r.antes !== null && r.depois > Math.max(1e-12, r.antes * 1e-3));
        }
        e.produtos = e.ionica.filter(([, , nu]) => nu > 0).map(([k, f, nu]) => ({ k, f, nu, n: nu * e.xi, m: nu * e.xi * (especie(k).M || 0), M: especie(k).M }));
        e.dH = dH(e.ionica);
        if (e.dH !== null) {
            e.q = e.dH * e.xi; // kJ (negativo = liberado)
            if (e.tipo !== 'combustão' && !e.calorExterno) q += e.q;
        }
        delete e.poolAntes;
    }
    const C = Math.max(capacidadeCalorifica(pool), C0 * 0.5, 1e-9);
    const dT = C > 1e-6 ? (-q * 1000) / C : 0;
    return { pool, eventos: juntos, T: T + (Number.isFinite(dT) ? Math.max(-80, Math.min(80, dT)) : 0), dT, C, qTotal: q, antes: antesGeral };
}

/* ================= análise para exibição ================= */

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

export function analisar(itens, T = 25) {
    const pool = itens instanceof Pool ? itens : new Pool(itens);
    const fz = analisarFases(pool);
    const V = fz.VaqL;
    const ph = V > 0 && fz.mAgua > 0 ? calcularPH(pool, V) : null;
    // cor da fase aquosa
    let rgb = [207, 232, 255], alfa = 0.2;
    const pinta = (cor, forca) => { rgb = mix(rgb, cor, Math.min(1, forca)); alfa = Math.max(alfa, 0.2 + 0.7 * Math.min(1, forca)); };
    for (const i of pool.itens()) {
        if (i.fase !== 'aq' || !V) continue;
        const c = i.n / V;
        if (IONS[i.k]?.cor) pinta(hexRgb(IONS[i.k].cor), 1 - Math.exp(-IONS[i.k].k * c));
        if (i.k === 'I2') pinta([196, 122, 28], 1 - Math.exp(-400 * c));
    }
    if (ph) {
        for (const i of pool.itens()) {
            const s = especie(i.k);
            if (s.tipo === 'indicador' && i.fase === 'aq' && INDICADORES[s.ind]) {
                const [r, g, b, a] = corIndicador(s.ind, ph.pH);
                if (a > 0.02) pinta([r, g, b], a);
            }
        }
    }
    // fase orgânica
    let rgbO = [240, 244, 255], alfaO = 0.15;
    for (const l of fz.org.liquidos) if (l.k === 'oleo') { rgbO = [233, 207, 90]; alfaO = 0.6; }
    const nI2 = pool.get('I2', 'org');
    if (nI2 > 0 && fz.org.V > 0) { const t = 1 - Math.exp(-400 * nI2 / (fz.org.V / 1000)); rgbO = mix(rgbO, [142, 47, 181], t); alfaO = Math.max(alfaO, 0.2 + 0.7 * t); }
    const especies = pool.itens().map((i) => {
        const s = especie(i.k);
        const m = i.n * (s.M || 0);
        const Vf = i.fase === 'org' ? fz.org.V / 1000 : V;
        const c = (i.fase === 'aq' || i.fase === 'org') && Vf > 0 ? i.n / Vf : null;
        return { ...i, nome: s.nome, m, c, gL: c !== null ? m / Vf : null, M: s.M };
    }).sort((a, b) => ordemFase(a.fase) - ordemFase(b.fase) || b.n - a.n);
    const massa = especies.reduce((a, e) => a + e.m, 0);
    const indicadores = pool.itens().filter((i) => especie(i.k).tipo === 'indicador').map((i) => especie(i.k).ind);
    return { ...fz, pool, pH: ph, corAq: rgb, alfaAq: alfa, corOrg: rgbO, alfaOrg: alfaO, especies, massa, indicadores, T };
}
const ordemFase = (f) => ({ l: 0, aq: 1, org: 2, s: 3, g: 4 }[f] ?? 5);

/* ================= operações de bancada ================= */

/** Separa uma porção (mL de líquido) de um conteúdo. 'tudo' leva também sólidos e gases. */
export function separarPorcao(itens, vol) {
    const pool = new Pool(itens);
    const fz = analisarFases(pool);
    const resto = new Pool(), porcao = new Pool();
    const tudo = vol === 'tudo' || fz.Vliq <= 0;
    const f = tudo ? 1 : Math.max(0, Math.min(1, vol / fz.Vliq));
    // com duas fases, ao entornar sai primeiro a de cima (menos densa), como na decantação
    const frac = { aq: f, org: f };
    if (!tudo && fz.aq.V > 0 && fz.org.V > 0) {
        let resta = vol;
        for (const t of [["aq", fz.aq], ["org", fz.org]].sort((a, b) => (a[1].dens || 1) - (b[1].dens || 1))) {
            const leva = Math.min(resta, t[1].V);
            frac[t[0]] = leva / t[1].V;
            resta -= leva;
        }
    }
    const naOrg = new Set(fz.org.liquidos.map((l) => l.k));
    for (const i of pool.itens()) {
        const fi = i.fase === "org" || (i.fase === "l" && naOrg.has(i.k)) ? frac.org : frac.aq;
        const leva = tudo ? i.n : (i.fase === "l" || i.fase === "aq" || i.fase === "org") ? i.n * fi : 0;
        if (leva > 0) porcao.add(i.k, i.fase, leva, i.o);
        if (i.n - leva > 1e-15) resto.add(i.k, i.fase, i.n - leva, i.o);
    }
    return { porcao: porcao.serializar(), resto: resto.serializar(), V: tudo ? fz.Vliq : fz.Vliq * f };
}

export function juntar(a, b) {
    const p = new Pool(a);
    for (const i of b) p.add(i.k, i.fase, i.n, i.o);
    return p.serializar();
}

/** Temperatura de equilíbrio ao misturar dois conteúdos (sem reação): Σ m·c·T / Σ m·c. */
export function temperaturaMistura(a, Ta, b, Tb) {
    const Ca = capacidadeCalorifica(new Pool(a)), Cb = capacidadeCalorifica(new Pool(b));
    if (Ca + Cb <= 0) return Ta;
    return (Ca * Ta + Cb * Tb) / (Ca + Cb);
}

/** Itens para adicionar uma quantidade de substância. unidade: g | mg | mol | mmol | mL | L(gás). */
export function itensDeQuantidade(id, qtd, unidade) {
    const s = especie(id);
    let n;
    if (unidade === 'mol') n = qtd;
    else if (unidade === 'mmol') n = qtd / 1000;
    else if (unidade === 'g') n = qtd / s.M;
    else if (unidade === 'mg') n = qtd / 1000 / s.M;
    else if (unidade === 'mL') n = s.est === 'g' ? (qtd / 1000) / 24.465 : (qtd * (s.dens || 1)) / s.M;
    else throw new Error('Unidade desconhecida');
    const fase = s.est === 'l' ? 'l' : s.est === 'g' ? 'g' : 's';
    return [{ k: id, fase, n }];
}

/** Itens para uma solução aquosa de concentração c (mol/L) e volume V (mL) — V da solução ≈ V do solvente. */
export function itensDeSolucao(id, c, VmL) {
    const s = especie(id);
    const n = (c * VmL) / 1000;
    const massaSoluto = n * s.M;
    const volSoluto = s.est === 'l' ? massaSoluto / (s.dens || 1) : 0;
    const agua = Math.max(0, VmL - volSoluto) * 0.997 / massaMolar('H2O');
    const itens = [{ k: 'H2O', fase: 'l', n: agua + (s.agua || 0) * n }];
    // solução já preparada (em equilíbrio térmico a 25 °C): soluto na forma dissolvida
    if (s.ions) for (const [i, q] of s.ions) itens.push({ k: i, fase: 'aq', n: q * n, o: id });
    else itens.push({ k: id, fase: 'aq', n });
    return itens;
}

/** Gotas de indicador (solução ~1% em etanol): 0,05 mL por gota. */
export function itensDeGotas(id, gotas) {
    const s = especie(id);
    const mSol = gotas * 0.05 * 0.79;
    return [{ k: id, fase: 's', n: (mSol * 0.01) / s.M }, { k: 'C2H5OH', fase: 'l', n: (mSol * 0.99) / massaMolar('C2H5OH') }];
}

/** Calor de vaporização (J/g) e ponto de ebulição para evaporação ao aquecer. */
export const VAPORIZACAO = { H2O: 2257, C2H5OH: 846, CH3OH: 1100, CH3COCH3: 518, C6H14: 335, C6H6: 394, CH3COOH: 395 };
