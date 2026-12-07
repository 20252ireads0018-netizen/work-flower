/*
 * Bancada de circuitos — simulador.
 * Análise Nodal Modificada (MNA): incógnitas = tensões dos nós (terra = nó 0) + correntes dos ramos de fontes de tensão.
 * Não lineares (diodo, LED, Zener, NPN de Ebers-Moll, portas lógicas) por Newton-Raphson com limitação de junção (pnjlim).
 * Capacitores e indutores em regime transiente por modelos equivalentes (companion) de Euler regressivo ou trapezoidal.
 * Sistema linear denso resolvido por eliminação gaussiana com pivoteamento parcial.
 */
import { TIPOS, terminais, caminhoFio, CORES_LED, PORTAS } from './eletrica-pecas.js';

export const VT = 0.025852;     // tensão térmica a 300 K
export const GMIN = 1e-9;       // condutância mínima de cada nó para a terra (evita matriz singular em nós flutuantes)
export const RON = 1e-3;        // resistência de chave/contato fechado
const RFONTE = 1e-3;            // resistência série das fontes "ideais" (deixa curtos calculáveis)
const VLOG = 5;                 // lógica de 5 V
const ROHM = 1e-3;              // corrente de teste do ohmímetro

/* ---------- rede: pontos, fios e nós ---------- */

export function montarRede(circ) {
    const indice = new Map();
    const pontos = [];
    const pt = (x, y) => {
        const k = x + ',' + y;
        let i = indice.get(k);
        if (i === undefined) { i = pontos.length; indice.set(k, i); pontos.push([x, y]); }
        return i;
    };
    const ptsDe = new Map();
    for (const c of circ.comps) ptsDe.set(c.id, terminais(c).map(([x, y]) => pt(x, y)));
    const segs = [];
    const pontaFio = new Set();
    for (const f of circ.fios) {
        const cam = caminhoFio(f);
        cam.forEach((p) => pt(p[0], p[1]));
        pontaFio.add(indice.get(f.a[0] + ',' + f.a[1]));
        pontaFio.add(indice.get(f.b[0] + ',' + f.b[1]));
        for (let i = 0; i < cam.length - 1; i++) segs.push({ p: cam[i], q: cam[i + 1], fio: f.id });
    }
    // divide cada segmento nos pontos que caem sobre ele (junções em T)
    const arestas = [];
    for (const s of segs) {
        const h = s.p[1] === s.q[1];
        const eixo = h ? 0 : 1, fixo = h ? s.p[1] : s.p[0];
        const lo = Math.min(s.p[eixo], s.q[eixo]), hi = Math.max(s.p[eixo], s.q[eixo]);
        const sobre = [];
        for (let i = 0; i < pontos.length; i++) {
            const P = pontos[i];
            if (P[1 - eixo] === fixo && P[eixo] >= lo && P[eixo] <= hi) sobre.push(i);
        }
        const sentido = s.q[eixo] >= s.p[eixo] ? 1 : -1;
        sobre.sort((a, b) => (pontos[a][eixo] - pontos[b][eixo]) * sentido);
        for (let i = 0; i < sobre.length - 1; i++) arestas.push({ a: sobre[i], b: sobre[i + 1], fio: s.fio });
    }
    // união dos pontos ligados por fio
    const pai = pontos.map((_, i) => i);
    const raiz = (i) => { while (pai[i] !== i) { pai[i] = pai[pai[i]]; i = pai[i]; } return i; };
    for (const e of arestas) pai[raiz(e.a)] = raiz(e.b);

    const terras = circ.comps.filter((c) => c.tipo === 'terra');
    const raizesTerra = new Set(terras.map((c) => raiz(ptsDe.get(c.id)[0])));
    let refAuto = null;
    if (!raizesTerra.size) {
        // sem terra: o negativo da primeira fonte vira a referência (portas lógicas já usam o 0 V implícito)
        const fonte = circ.comps.find((c) => ['fonte_cc', 'bateria', 'fonte_ca', 'fonte_i'].includes(c.tipo));
        if (fonte) {
            refAuto = ptsDe.get(fonte.id)[1];
            raizesTerra.add(raiz(refAuto));
        }
    }
    const numero = new Map();
    let N = 0;
    const no = new Int32Array(pontos.length);
    for (let i = 0; i < pontos.length; i++) {
        const r = raiz(i);
        if (raizesTerra.has(r)) { no[i] = 0; continue; }
        if (!numero.has(r)) numero.set(r, ++N);
        no[i] = numero.get(r);
    }
    const nosDe = new Map();
    for (const [id, pts] of ptsDe) nosDe.set(id, pts.map((p) => no[p]));

    // grau de cada ponto (arestas + terminais) e adjacência para as correntes nos fios
    const grau = new Int32Array(pontos.length);
    const adj = pontos.map(() => []);
    arestas.forEach((e, k) => { grau[e.a]++; grau[e.b]++; adj[e.a].push(k); adj[e.b].push(k); });
    const termNo = new Int32Array(N + 1);
    for (const pts of ptsDe.values()) pts.forEach((p) => { grau[p]++; termNo[no[p]]++; });
    const pontasSoltas = [...pontaFio].filter((p) => grau[p] <= 1);

    return { pontos, indice, no, N, nosDe, ptsDe, arestas, adj, grau, termNo, pontasSoltas, temTerra: terras.length > 0, refAuto };
}

/* ---------- álgebra linear ---------- */

/** Resolve A·x = b (A n×n em Float64Array, destruída). Devolve x ou null se singular. */
export function gauss(A, b, n) {
    for (let k = 0; k < n; k++) {
        let p = k, m = Math.abs(A[k * n + k]);
        for (let i = k + 1; i < n; i++) { const v = Math.abs(A[i * n + k]); if (v > m) { m = v; p = i; } }
        if (m < 1e-300) return null;
        if (p !== k) {
            for (let j = k; j < n; j++) { const t = A[k * n + j]; A[k * n + j] = A[p * n + j]; A[p * n + j] = t; }
            const t = b[k]; b[k] = b[p]; b[p] = t;
        }
        const piv = A[k * n + k];
        for (let i = k + 1; i < n; i++) {
            const f = A[i * n + k] / piv;
            if (f === 0) continue;
            for (let j = k; j < n; j++) A[i * n + j] -= f * A[k * n + j];
            b[i] -= f * b[k];
        }
    }
    const x = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) {
        let s = b[i];
        for (let j = i + 1; j < n; j++) s -= A[i * n + j] * x[j];
        x[i] = s / A[i * n + i];
    }
    for (let i = 0; i < n; i++) if (!Number.isFinite(x[i])) return null;
    return x;
}

export function pnjlim(vnovo, vant, vt, vcrit) {
    if (vnovo > vcrit && Math.abs(vnovo - vant) > 2 * vt) {
        if (vant > 0) {
            const arg = 1 + (vnovo - vant) / vt;
            vnovo = arg > 0 ? vant + vt * Math.log(arg) : vcrit;
        } else vnovo = vt * Math.log(vnovo / vt);
    }
    return vnovo;
}

/* ---------- parâmetros dos diodos ---------- */

export function paramDiodo(c) {
    if (c.tipo === 'led') {
        const vf = CORES_LED[c.p.cor]?.vf ?? 1.8;
        const n = 2;
        return { Is: c.p.In / (Math.exp(vf / (n * VT)) - 1), n, vf };
    }
    if (c.tipo === 'zener') return { Is: 1e-14, n: 1, vf: 0.7, Vz: c.p.Vz, Isz: 5e-3 };
    return { Is: 1e-14, n: 1, vf: 0.7 };
}

/* ---------- modelos ---------- */

const resistivo = (R) => ({
    estampar(s, it) { s.cond(it.n[0], it.n[1], 1 / R(it.c)); },
    correntes(s, it) { const i = (s.v(it.n[0]) - s.v(it.n[1])) / R(it.c); return [i, -i]; },
});

const fonteV = (valor, r = () => RFONTE) => ({
    ramos: 1,
    estampar(s, it, m) { s.fonteV(it.n[0], it.n[1], it.ramo, valor(it.c, s, m), r(it.c, m)); },
    correntes(s, it) { const i = s.x[s.N + it.ramo]; return [i, -i]; },
});

const diodo = {
    naoLinear: true,
    estampar(s, it) {
        const { c, n, e } = it;
        const d = it.d || (it.d = paramDiodo(c));
        const nvt = d.n * VT;
        const vd = s.v(n[0]) - s.v(n[1]);
        const vcrit = nvt * Math.log(nvt / (Math.SQRT2 * d.Is));
        const vl = pnjlim(vd, e.vl ?? 0, nvt, vcrit);
        if (Math.abs(vl - vd) > 1e-9) s.limitou = true;
        e.vl = vl;
        const ex = Math.exp(Math.min(vl / nvt, 90));
        let g = d.Is * ex / nvt, k = d.Is * (ex - 1) - g * vl;
        if (d.Vz) {
            const y = -vd - d.Vz;
            const yl = pnjlim(y, e.yl ?? -d.Vz, VT, VT * Math.log(VT / (Math.SQRT2 * d.Isz)));
            if (Math.abs(yl - y) > 1e-9) s.limitou = true;
            e.yl = yl;
            const er = Math.exp(Math.min(yl / VT, 90));
            const gr = d.Isz * er / VT;
            g += gr;
            k += -d.Isz * er + gr * (d.Vz + yl);
        }
        it.lin = [g + GMIN, k];
        s.cond(n[0], n[1], g + GMIN);
        s.fonteI(n[0], n[1], k);
    },
    correntes(s, it) {
        if (!it.lin) return [0, 0];
        const i = it.lin[0] * (s.v(it.n[0]) - s.v(it.n[1])) + it.lin[1];
        return [i, -i];
    },
    aceitar(s, it, dt) {
        const c = it.c, e = it.e;
        const i = this.correntes(s, it)[0];
        let lim = Infinity;
        if (c.tipo === 'led') lim = c.p.Imax;
        else if (c.tipo === 'diodo') lim = c.p.Imax;
        else if (c.tipo === 'zener') lim = c.p.Pmax / Math.max(c.p.Vz, 0.1);
        excesso(e, Math.abs(i) > lim, dt);
    },
};

function excesso(e, acima, dt) {
    if (acima) e.exc = (e.exc || 0) + dt; else e.exc = Math.max(0, (e.exc || 0) - dt);
    if (e.exc > 0.05) e.queimado = true;
}

const porta = {
    ramos: 1, naoLinear: true,
    estampar(s, it) {
        const { c, n, e } = it;
        const P = PORTAS[TIPOS[c.tipo].porta];
        const ent = n.length === 2 ? [n[0]] : [n[0], n[1]];
        e.niv = e.niv || [false, false];
        ent.forEach((no, k) => {
            s.cond(no, 0, 1e-6);
            const v = s.v(no);
            if (v > 3.5) e.niv[k] = true; else if (v < 1.5) e.niv[k] = false;
        });
        const saida = !!P.f(e.niv[0], e.niv[1]);
        if (saida !== e.saida) { s.limitou = s.iteracao < 40; e.saida = saida; }
        s.fonteV(n[n.length - 1], 0, it.ramo, saida ? VLOG : 0, 50);
    },
    correntes(s, it) {
        const n = it.n;
        const r = n.slice(0, -1).map((no) => s.v(no) * 1e-6);
        r.push(s.x[s.N + it.ramo]);
        return r;
    },
};

export const MODELOS = {
    resistor: { ...resistivo((c) => c.p.R), aceitar(s, it, dt) { const P = s.medir(it).P; excesso(it.e, P > it.c.p.Pmax, dt); } },
    lampada: resistivo((c) => c.p.Vn * c.p.Vn / c.p.Pn),
    voltimetro: resistivo(() => 1e7),
    potenciometro: {
        estampar(s, it) {
            const [r1, r2] = potR(it.c);
            s.cond(it.n[0], it.n[2], 1 / r1);
            s.cond(it.n[2], it.n[1], 1 / r2);
        },
        correntes(s, it) {
            const [r1, r2] = potR(it.c);
            const vA = s.v(it.n[0]), vB = s.v(it.n[1]), vW = s.v(it.n[2]);
            const iA = (vA - vW) / r1, iB = (vB - vW) / r2;
            return [iA, iB, -iA - iB];
        },
        aceitar(s, it, dt) { excesso(it.e, s.medir(it).P > it.c.p.Pmax, dt); },
    },
    chave: {
        estampar(s, it) { if (it.c.p.fechada) s.cond(it.n[0], it.n[1], 1 / RON); },
        correntes(s, it) { const i = it.c.p.fechada ? (s.v(it.n[0]) - s.v(it.n[1])) / RON : 0; return [i, -i]; },
    },
    botao: {
        estampar(s, it) { if (it.c.apertado) s.cond(it.n[0], it.n[1], 1 / RON); },
        correntes(s, it) { const i = it.c.apertado ? (s.v(it.n[0]) - s.v(it.n[1])) / RON : 0; return [i, -i]; },
    },
    fusivel: {
        estampar(s, it) { if (!it.e.queimado) s.cond(it.n[0], it.n[1], 1 / 0.05); },
        correntes(s, it) { const i = it.e.queimado ? 0 : (s.v(it.n[0]) - s.v(it.n[1])) / 0.05; return [i, -i]; },
        aceitar(s, it, dt) {
            const i = Math.abs(this.correntes(s, it)[0]), In = it.c.p.In;
            if (i > In) it.e.aq = (it.e.aq || 0) + dt * ((i / In) ** 2 - 1);
            else it.e.aq = Math.max(0, (it.e.aq || 0) - dt * 0.2);
            if (it.e.aq > 0.02 && !it.e.queimado) { it.e.queimado = true; s.eventos.push({ tipo: 'fusivel', c: it.c }); }
        },
    },
    capacitor: {
        estampar(s, it, m) {
            const { c, e } = it;
            if (m.dc) { it.lin = [0, 0]; return; }
            let g, i0;
            if (m.metodo === 'trap' && e.ok) { g = 2 * c.p.C / m.dt; i0 = -g * e.v - e.i; } else { g = c.p.C / m.dt; i0 = -g * e.v; }
            it.lin = [g, i0];
            s.cond(it.n[0], it.n[1], g);
            s.fonteI(it.n[0], it.n[1], i0);
        },
        correntes(s, it) { const i = it.lin ? it.lin[0] * (s.v(it.n[0]) - s.v(it.n[1])) + it.lin[1] : 0; return [i, -i]; },
        aceitar(s, it) { const m = s.medir(it); it.e.v = m.V; it.e.i = m.I; it.e.ok = true; },
        iniciar(it) { it.e.v = it.c.p.v0 || 0; it.e.i = 0; },
    },
    indutor: {
        estampar(s, it, m) {
            const { c, e } = it;
            let g, i0;
            if (m.dc) { g = 1e6; i0 = 0; } else if (m.metodo === 'trap' && e.ok) { g = m.dt / (2 * c.p.L); i0 = e.i + g * e.v; } else { g = m.dt / c.p.L; i0 = e.i; }
            it.lin = [g, i0];
            s.cond(it.n[0], it.n[1], g);
            s.fonteI(it.n[0], it.n[1], i0);
        },
        correntes(s, it) { const i = it.lin ? it.lin[0] * (s.v(it.n[0]) - s.v(it.n[1])) + it.lin[1] : 0; return [i, -i]; },
        aceitar(s, it) { const m = s.medir(it); it.e.v = m.V; it.e.i = m.I; it.e.ok = true; },
        iniciar(it) { it.e.v = 0; it.e.i = 0; },
    },
    diodo, led: diodo, zener: diodo,
    npn: {
        naoLinear: true,
        estampar(s, it) {
            const { c, n, e } = it;
            const [B, C, E] = n;
            const Is = 1e-14, bF = c.p.beta, bR = 1;
            const vbe = s.v(B) - s.v(E), vbc = s.v(B) - s.v(C);
            const vcrit = VT * Math.log(VT / (Math.SQRT2 * Is));
            const lbe = pnjlim(vbe, e.vbe ?? 0, VT, vcrit), lbc = pnjlim(vbc, e.vbc ?? 0, VT, vcrit);
            if (Math.abs(lbe - vbe) > 1e-9 || Math.abs(lbc - vbc) > 1e-9) s.limitou = true;
            e.vbe = lbe; e.vbc = lbc;
            const eF = Math.exp(Math.min(lbe / VT, 90)), eR = Math.exp(Math.min(lbc / VT, 90));
            const IF = Is * (eF - 1), IR = Is * (eR - 1), gF = Is * eF / VT + GMIN, gR = Is * eR / VT + GMIN;
            // Ic = IF − IR(1 + 1/βR) ; Ib = IF/βF + IR/βR  (derivadas em relação a vbe e vbc)
            const ic = [gF, -gR * (1 + 1 / bR), IF - IR * (1 + 1 / bR)];
            const ib = [gF / bF, gR / bR, IF / bF + IR / bR];
            const lin = (f) => [f[0], f[1], f[2] - f[0] * lbe - f[1] * lbc];
            it.lin = { ic: lin(ic), ib: lin(ib) };
            const estampa = (no, f, sinal) => {
                // corrente que entra no terminal = sinal·(a1·vbe + a2·vbc + k)
                s.nl(no, [[B, sinal * (f[0] + f[1])], [C, -sinal * f[1]], [E, -sinal * f[0]]], sinal * f[2]);
            };
            estampa(C, it.lin.ic, 1);
            estampa(B, it.lin.ib, 1);
            estampa(E, it.lin.ic, -1);
            estampa(E, it.lin.ib, -1);
        },
        correntes(s, it) {
            if (!it.lin) return [0, 0, 0];
            const [B, C, E] = it.n;
            const vbe = s.v(B) - s.v(E), vbc = s.v(B) - s.v(C);
            const f = (l) => l[0] * vbe + l[1] * vbc + l[2];
            const ic = f(it.lin.ic), ib = f(it.lin.ib);
            return [ib, ic, -ic - ib];
        },
        aceitar(s, it, dt) { excesso(it.e, Math.abs(this.correntes(s, it)[1]) > it.c.p.Icmax, dt); },
    },
    fonte_cc: fonteV((c) => c.p.V),
    bateria: fonteV((c) => c.p.V, (c) => Math.max(c.p.r, RFONTE)),
    fonte_ca: fonteV((c, s) => c.p.off + c.p.Vp * Math.sin(2 * Math.PI * c.p.f * s.tSol + c.p.fase * Math.PI / 180)),
    amperimetro: fonteV(() => 0),
    entrada: {
        ramos: 1,
        estampar(s, it) { s.fonteV(it.n[0], 0, it.ramo, it.c.p.nivel ? VLOG : 0, 50); },
        correntes(s, it) { return [s.x[s.N + it.ramo]]; },
    },
    saida: {
        estampar(s, it) { s.cond(it.n[0], 0, 1e-6); },
        correntes(s, it) { return [s.v(it.n[0]) * 1e-6]; },
    },
    fonte_i: {
        estampar(s, it) { s.fonteI(it.n[1], it.n[0], it.c.p.I); },
        correntes(s, it) { return [-it.c.p.I, it.c.p.I]; },
    },
    ohmimetro: {
        estampar(s, it) { s.fonteI(it.n[1], it.n[0], ROHM); },
        correntes() { return [-ROHM, ROHM]; },
    },
    motor: {
        ramos: 1,
        estampar(s, it, m) {
            const { c, e } = it;
            if (m.dc) s.fonteV(it.n[0], it.n[1], it.ramo, 0, c.p.Ra + c.p.k * c.p.k / c.p.b);
            else s.fonteV(it.n[0], it.n[1], it.ramo, c.p.k * (e.w || 0), c.p.Ra);
        },
        correntes(s, it) { const i = s.x[s.N + it.ramo]; return [i, -i]; },
        aceitar(s, it, dt) {
            const { c, e } = it;
            const i = s.x[s.N + it.ramo];
            e.w = ((e.w || 0) + dt * c.p.k * i / c.p.J) / (1 + dt * c.p.b / c.p.J);
        },
        iniciar(it) { it.e.w = 0; },
    },
    rele: {
        estampar(s, it) {
            s.cond(it.n[0], it.n[1], 1 / it.c.p.Rb);
            if (it.e.ligado) s.cond(it.n[2], it.n[3], 1 / RON);
        },
        correntes(s, it) {
            const ib = (s.v(it.n[0]) - s.v(it.n[1])) / it.c.p.Rb;
            const ic = it.e.ligado ? (s.v(it.n[2]) - s.v(it.n[3])) / RON : 0;
            return [ib, -ib, ic, -ic];
        },
        aceitar(s, it) { return atualizarRele(s, it); },
    },
    terra: { estampar() {}, correntes: () => [0] },
    and: porta, or: porta, not: porta, nand: porta, nor: porta, xor: porta,
};

function potR(c) {
    const p = Math.min(1, Math.max(0, c.p.pos));
    return [Math.max(c.p.R * p, RON), Math.max(c.p.R * (1 - p), RON)];
}

function atualizarRele(s, it) {
    const ib = Math.abs(MODELOS.rele.correntes(s, it)[0]);
    const antes = !!it.e.ligado;
    if (ib >= it.c.p.Iat) it.e.ligado = true; else if (ib < 0.6 * it.c.p.Iat) it.e.ligado = false;
    return antes !== it.e.ligado;
}

/* ---------- simulador ---------- */

export class Simulador {
    /** anterior: simulador antigo (mantém estado de capacitores, indutores, motores… dos mesmos componentes). */
    constructor(circ, rede, anterior = null) {
        this.circ = circ;
        this.rede = rede;
        this.N = rede.N;
        this.t = anterior ? anterior.t : 0;
        this.eventos = [];
        this.inst = [];
        this.porId = new Map();
        let nb = 0;
        for (const c of circ.comps) {
            const M = MODELOS[c.tipo];
            if (!M) continue;
            const it = { c, n: rede.nosDe.get(c.id), M, e: {}, ramo: -1 };
            if (M.ramos) { it.ramo = nb; nb += M.ramos; }
            const ant = anterior?.porId.get(c.id);
            if (ant && ant.c.tipo === c.tipo) it.e = ant.e; else M.iniciar?.(it);
            this.inst.push(it);
            this.porId.set(c.id, it);
        }
        this.S = this.N + nb;
        this.x = new Float64Array(this.S);
        this.A = new Float64Array(this.S * this.S);
        this.b = new Float64Array(this.S);
        this.naoLinear = this.inst.some((it) => it.M.naoLinear);
        this.versao = 0;
        this.cache = new Map();
        this.primeiro = !anterior;
        this.falhou = false;
        this.naoConvergiu = false;
    }

    reiniciar() {
        this.t = 0;
        this.x.fill(0);
        for (const it of this.inst) { it.e = {}; it.M.iniciar?.(it); }
        this.primeiro = true;
        this.versao++;
        this.cache.clear();
    }

    v(n) { return n > 0 ? this.x[n - 1] : 0; }

    cond(a, b, g) {
        const S = this.S, A = this.A;
        if (a > 0) A[(a - 1) * S + a - 1] += g;
        if (b > 0) A[(b - 1) * S + b - 1] += g;
        if (a > 0 && b > 0) { A[(a - 1) * S + b - 1] -= g; A[(b - 1) * S + a - 1] -= g; }
    }

    /** Corrente i sai do nó a, passa pelo elemento e entra no nó b. */
    fonteI(a, b, i) {
        if (a > 0) this.b[a - 1] -= i;
        if (b > 0) this.b[b - 1] += i;
    }

    /** Fonte de tensão entre a(+) e b(−) com resistência série r; incógnita = corrente que entra pelo terminal +. */
    fonteV(a, b, ramo, V, r) {
        const S = this.S, A = this.A, k = this.N + ramo;
        if (a > 0) { A[(a - 1) * S + k] += 1; A[k * S + a - 1] += 1; }
        if (b > 0) { A[(b - 1) * S + k] -= 1; A[k * S + b - 1] -= 1; }
        A[k * S + k] -= r;
        this.b[k] += V;
    }

    /** Corrente não linear linearizada que entra no terminal ligado ao nó m: Σ coef·v + k. */
    nl(m, coefs, k) {
        if (m <= 0) return;
        const S = this.S;
        for (const [j, val] of coefs) if (j > 0) this.A[(m - 1) * S + j - 1] += val;
        this.b[m - 1] -= k;
    }

    resolver(modo) {
        const maxIt = this.naoLinear ? 150 : 1;
        const S = this.S;
        this.naoConvergiu = false;
        if (!S) { this.versao++; this.cache.clear(); return true; }
        for (let k = 0; k < maxIt; k++) {
            this.iteracao = k;
            this.A.fill(0); this.b.fill(0);
            this.limitou = false;
            for (const it of this.inst) it.M.estampar(this, it, modo);
            for (let i = 0; i < this.N; i++) this.A[i * S + i] += GMIN;
            const xn = gauss(this.A, this.b, S);
            if (!xn) { this.falhou = true; this.versao++; this.cache.clear(); return false; }
            let conv = !this.limitou;
            if (conv) {
                for (let i = 0; i < S; i++) {
                    const tol = i < this.N ? 1e-6 + 1e-6 * Math.abs(xn[i]) : 1e-9 + 1e-6 * Math.abs(xn[i]);
                    if (Math.abs(xn[i] - this.x[i]) > tol) { conv = false; break; }
                }
            }
            this.x = xn;
            if (conv || !this.naoLinear) break;
            if (k === maxIt - 1) this.naoConvergiu = true;
        }
        this.falhou = false;
        this.versao++;
        this.cache.clear();
        return true;
    }

    /** Ponto de operação CC: capacitores abertos, indutores em curto, motores em regime. */
    resolverDC() {
        this.tSol = this.t;
        let ok = this.resolver({ dc: true });
        for (let k = 0; k < 6 && ok; k++) {
            let mudou = false;
            for (const it of this.inst) if (it.c.tipo === 'rele') mudou = atualizarRele(this, it) || mudou;
            if (!mudou) break;
            ok = this.resolver({ dc: true });
        }
        return ok;
    }

    passo(dt, metodo = 'be') {
        this.tSol = this.t + dt;
        const ok = this.resolver({ dc: false, dt, metodo: this.primeiro ? 'be' : metodo });
        this.primeiro = false;
        this.t += dt;
        if (ok) for (const it of this.inst) it.M.aceitar?.call(it.M, this, it, dt);
        return ok;
    }

    /** Medidas de um componente: v (terminais), i (correntes que entram nos terminais), V = v0 − v1, I = i0, P absorvida. */
    medir(it) {
        if (typeof it === 'string') it = this.porId.get(it);
        if (!it) return null;
        let m = this.cache.get(it);
        if (m) return m;
        const v = it.n.map((n) => this.v(n));
        const i = it.M.correntes(this, it);
        let P = 0;
        for (let k = 0; k < v.length; k++) P += v[k] * (i[k] || 0);
        m = { v, i, V: v.length > 1 ? v[0] - v[1] : v[0], I: i[0] || 0, P };
        if (it.c.tipo === 'npn') { m.Vbe = v[0] - v[2]; m.Vce = v[1] - v[2]; m.Ib = i[0]; m.Ic = i[1]; m.Ie = i[2]; m.V = m.Vce; m.I = m.Ic; }
        if (it.c.tipo === 'potenciometro') { m.V = v[0] - v[1]; m.Vw = v[2] - v[1]; }
        if (it.c.tipo === 'rele') { m.Ib = i[0]; m.Ic = i[2]; }
        this.cache.set(it, m);
        return m;
    }

    /** Correntes nos trechos de fio (sentido convencional a→b de cada aresta da rede). */
    correntesFios() {
        const r = this.rede;
        const P = r.pontos.length;
        const inj = new Float64Array(P);
        for (const it of this.inst) {
            const pts = r.ptsDe.get(it.c.id);
            const i = this.medir(it).i;
            pts.forEach((p, k) => { inj[p] -= i[k] || 0; });
        }
        const cur = new Float64Array(r.arestas.length);
        const visto = new Uint8Array(P);
        const paiAresta = new Int32Array(P).fill(-1);
        const ordem = [];
        for (let s = 0; s < P; s++) {
            if (visto[s]) continue;
            visto[s] = 1;
            const fila = [s];
            for (let q = 0; q < fila.length; q++) {
                const p = fila[q];
                ordem.push(p);
                for (const k of r.adj[p]) {
                    const e = r.arestas[k];
                    const o = e.a === p ? e.b : e.a;
                    if (!visto[o]) { visto[o] = 1; paiAresta[o] = k; fila.push(o); }
                }
            }
        }
        const sub = Float64Array.from(inj);
        for (let j = ordem.length - 1; j >= 0; j--) {
            const p = ordem[j], k = paiAresta[p];
            if (k < 0) continue;
            const e = r.arestas[k];
            const pai = e.a === p ? e.b : e.a;
            cur[k] = e.a === p ? sub[p] : -sub[p];
            sub[pai] += sub[p];
        }
        return cur;
    }
}

/** Passo automático: ~200 pontos por período da fonte CA mais rápida; senão 0,1 ms. */
export function passoAutomatico(circ) {
    let fmax = 0;
    for (const c of circ.comps) if (c.tipo === 'fonte_ca') fmax = Math.max(fmax, c.p.f);
    return fmax > 0 ? Math.min(1e-4, 1 / (fmax * 200)) : 1e-4;
}
