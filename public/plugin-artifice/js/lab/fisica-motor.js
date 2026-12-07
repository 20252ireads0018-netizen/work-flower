/*
 * Motor de física 2D do laboratório de Física (sem bibliotecas).
 * Unidades SI: metros, quilogramas, segundos. Eixo y para cima.
 * Corpos rígidos (círculos e polígonos convexos), contatos por SAT com recorte de aresta,
 * impulsos sequenciais (restituição + atrito de Coulomb), correção de posição separada (não injeta energia),
 * vínculos: corda (só tração), mola (Hooke), roldana (máquina de Atwood). Integração semi-implícita de Euler, passo fixo.
 */

export const KC = 8.9875e9;   // constante de Coulomb (N·m²/C²)
export const RHO_AR = 1.225;  // densidade do ar ao nível do mar (kg/m³)

const cruzP = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Fecho convexo (cadeia monótona), devolve vértices em sentido anti-horário. */
export function casco(pts) {
    const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
    if (p.length < 3) return p;
    const lo = [], hi = [];
    for (const q of p) { while (lo.length >= 2 && cruzP(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cruzP(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
    lo.pop(); hi.pop();
    return lo.concat(hi);
}

function aleatorio(semente) {
    let a = (semente >>> 0) || 1;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/* ---------------- tipos de elemento ---------------- */
// cd = coeficiente de arrasto; area(p) = área frontal (m²) para a resistência do ar
export const TIPOS = {
    caixa:   { nome: 'Caixa', m: 10, e: 0.2, mu: 0.5, cor: '#ffb547', p: { l: 0.8, h: 0.8 }, cd: 1.05, area: (p) => p.l * p.l },
    bola:    { nome: 'Bola', m: 0.5, e: 0.75, mu: 0.4, cor: '#ff8a5b', p: { r: 0.25 }, cd: 0.47, area: (p) => Math.PI * p.r * p.r },
    carro:   { nome: 'Carro', m: 1200, e: 0.1, mu: 0.05, cor: '#8fb3ff', p: { s: 1 }, cd: 0.32, area: (p) => 2.2 * p.s * p.s },
    pessoa:  { nome: 'Pessoa', m: 70, e: 0.1, mu: 0.6, cor: '#e879f9', p: { h: 1.75 }, cd: 1.0, area: (p) => 0.7 * (p.h / 1.75) ** 2, travaRot: true },
    pedra:   { nome: 'Pedra', m: 20, e: 0.15, mu: 0.7, cor: '#94a3b8', p: { r: 0.22, sem: 7 }, cd: 0.8, area: (p) => Math.PI * p.r * p.r },
    carga:   { nome: 'Carga elétrica', m: 0.1, e: 0.5, mu: 0.3, cor: '#ffd166', p: { r: 0.15 }, cd: 0.47, area: (p) => Math.PI * p.r * p.r, q: 5 },
    chao:    { nome: 'Chão', estatico: true, m: 1000, e: 0.3, mu: 0.5, cor: '#3b3f4c', p: { l: 120, h: 1 } },
    rampa:   { nome: 'Rampa', estatico: true, m: 500, e: 0.2, mu: 0.3, cor: '#5b6375', p: { b: 6, ang: 30, esp: false } },
    parede:  { nome: 'Parede', estatico: true, m: 1000, e: 0.3, mu: 0.5, cor: '#4a5060', p: { l: 0.4, h: 5 } },
    suporte: { nome: 'Suporte', estatico: true, m: 50, e: 0.2, mu: 0.5, cor: '#6b7080', p: { l: 1.2 } },
    roldana: { nome: 'Roldana', estatico: true, m: 5, e: 0.2, mu: 0.3, cor: '#a2a6b3', p: { r: 0.3 } },
    alvo:    { nome: 'Alvo', estatico: true, sensor: true, m: 5, e: 0, mu: 0, cor: '#ff5d73', p: { r: 0.7 } },
};

// casco do carro (escala 1): rodas na base, cabine em cima. Convexo.
const CARRO = [[-1.7, -0.75], [1.7, -0.75], [2.1, -0.35], [2.1, 0.1], [1.0, 0.7], [-1.2, 0.7], [-2.1, 0.15], [-2.1, -0.35]];

/** Geometria local (antes do deslocamento para o centroide). */
function formaDe(tipo, p) {
    const ret = (l, h) => [{ x: -l / 2, y: -h / 2 }, { x: l / 2, y: -h / 2 }, { x: l / 2, y: h / 2 }, { x: -l / 2, y: h / 2 }];
    switch (tipo) {
        case 'bola': case 'carga': case 'roldana': case 'alvo':
            return { forma: 'circulo', r: Math.max(0.02, +p.r) };
        case 'caixa': return { forma: 'poli', v: ret(Math.max(0.02, +p.l), Math.max(0.02, +p.h)) };
        case 'chao': case 'parede': return { forma: 'poli', v: ret(Math.max(0.05, +p.l), Math.max(0.05, +p.h)) };
        case 'suporte': return { forma: 'poli', v: ret(Math.max(0.1, +p.l), 0.12) };
        case 'pessoa': { const h = Math.max(0.3, +p.h); return { forma: 'poli', v: ret(h * 0.26, h) }; }
        case 'carro': { const s = Math.max(0.1, +p.s); return { forma: 'poli', v: CARRO.map(([x, y]) => ({ x: x * s, y: y * s })) }; }
        case 'pedra': {
            const r = Math.max(0.03, +p.r), rnd = aleatorio(p.sem || 7), n = 9, pts = [];
            for (let i = 0; i < n; i++) { const a = (i + rnd() * 0.5) / n * Math.PI * 2, rr = r * (0.78 + rnd() * 0.22); pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * 0.85 }); }
            return { forma: 'poli', v: casco(pts) };
        }
        case 'rampa': {
            const b = Math.max(0.2, +p.b), ang = Math.min(80, Math.max(1, +p.ang)) * Math.PI / 180, h = b * Math.tan(ang);
            return { forma: 'poli', v: p.esp ? [{ x: 0, y: 0 }, { x: b, y: 0 }, { x: 0, y: h }] : [{ x: 0, y: 0 }, { x: b, y: 0 }, { x: b, y: h }] };
        }
    }
    return { forma: 'poli', v: ret(0.5, 0.5) };
}

/** (Re)calcula forma, normais e centroide do corpo a partir de b.tipo e b.p. */
export function geometria(b) {
    const g = formaDe(b.tipo, b.p);
    b.forma = g.forma;
    if (g.forma === 'circulo') {
        b.r = g.r; b.verts = null; b.normais = null; b.desl = { x: 0, y: 0 }; b.raio = g.r;
    } else {
        let v = g.v, area = 0, cx = 0, cy = 0;
        for (let i = 0; i < v.length; i++) {
            const a = v[i], c = v[(i + 1) % v.length], k = a.x * c.y - c.x * a.y;
            area += k; cx += (a.x + c.x) * k; cy += (a.y + c.y) * k;
        }
        if (area < 0) { v = v.slice().reverse(); area = -area; cx = -cx; cy = -cy; }
        area /= 2; cx /= 6 * area; cy /= 6 * area;
        b.desl = { x: cx, y: cy };
        b.verts = v.map((q) => ({ x: q.x - cx, y: q.y - cy }));
        b.normais = b.verts.map((q, i) => {
            const n = b.verts[(i + 1) % b.verts.length], ex = n.x - q.x, ey = n.y - q.y, l = Math.hypot(ex, ey) || 1;
            return { x: ey / l, y: -ex / l };
        });
        b.area = area;
        b.raio = Math.max(...b.verts.map((q) => Math.hypot(q.x, q.y)));
        b.r = 0;
    }
    b.wv = b.verts ? b.verts.map(() => ({ x: 0, y: 0 })) : null;
    b.wn = b.normais ? b.normais.map(() => ({ x: 0, y: 0 })) : null;
    massa(b);
    atualizar(b);
}

/** Massa e momento de inércia (I do disco = ½mr²; polígono pela fórmula de área). */
export function massa(b) {
    if (b.estatico || b.sensor || !(b.m > 0)) { b.invM = 0; b.I = Infinity; b.invI = 0; return; }
    b.invM = 1 / b.m;
    if (b.forma === 'circulo') b.I = 0.5 * b.m * b.r * b.r;
    else {
        let num = 0, den = 0;
        for (let i = 0; i < b.verts.length; i++) {
            const a = b.verts[i], c = b.verts[(i + 1) % b.verts.length], k = Math.abs(a.x * c.y - c.x * a.y);
            num += k * (a.x * a.x + a.y * a.y + a.x * c.x + a.y * c.y + c.x * c.x + c.y * c.y);
            den += k;
        }
        b.I = b.m * num / (6 * den);
    }
    b.invI = b.travaRot ? 0 : 1 / b.I;
}

/** Atualiza vértices e normais em coordenadas do mundo e a caixa envolvente. */
export function atualizar(b) {
    if (b.forma === 'circulo') {
        b.min = { x: b.x - b.r, y: b.y - b.r }; b.max = { x: b.x + b.r, y: b.y + b.r };
        return;
    }
    const c = Math.cos(b.a), s = Math.sin(b.a);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < b.verts.length; i++) {
        const v = b.verts[i], w = b.wv[i], n = b.normais[i], wn = b.wn[i];
        w.x = b.x + c * v.x - s * v.y; w.y = b.y + s * v.x + c * v.y;
        wn.x = c * n.x - s * n.y; wn.y = s * n.x + c * n.y;
        if (w.x < x0) x0 = w.x; if (w.x > x1) x1 = w.x; if (w.y < y0) y0 = w.y; if (w.y > y1) y1 = w.y;
    }
    b.min = { x: x0, y: y0 }; b.max = { x: x1, y: y1 };
}

let proximoId = 1;
export function novoId() { return proximoId++; }
export function reservarId(n) { if (n >= proximoId) proximoId = n + 1; }

/** Cria um corpo a partir de uma especificação serializável. */
export function construir(spec) {
    const T = TIPOS[spec.tipo] ? spec.tipo : 'caixa', D = TIPOS[T];
    const b = {
        id: spec.id ?? novoId(), tipo: T, nome: spec.nome ?? D.nome, cor: spec.cor ?? D.cor,
        p: { ...D.p, ...(spec.p || {}) },
        x: +spec.x || 0, y: +spec.y || 0, a: +spec.a || 0, vx: +spec.vx || 0, vy: +spec.vy || 0, w: +spec.w || 0,
        m: spec.m ?? D.m, e: spec.e ?? D.e, mu: spec.mu ?? D.mu, q: spec.q ?? (D.q || 0),
        estatico: spec.estatico ?? !!D.estatico, sensor: !!D.sensor, travaRot: spec.travaRot ?? !!D.travaRot,
        det: spec.det || null,
        contatos: [], rastro: [], vAntX: 0, vAntY: 0, ax: 0, ay: 0, fx: 0, fy: 0, tq: 0,
    };
    reservarId(b.id);
    geometria(b);
    return b;
}

/** Especificação serializável de um corpo. */
export function serializar(b) {
    const r = (n, d = 5) => Math.round(n * 10 ** d) / 10 ** d;
    const o = { id: b.id, tipo: b.tipo, nome: b.nome, cor: b.cor, p: { ...b.p }, x: r(b.x), y: r(b.y), a: r(b.a), m: b.m, e: b.e, mu: b.mu };
    if (b.vx || b.vy) { o.vx = r(b.vx); o.vy = r(b.vy); }
    if (b.w) o.w = r(b.w);
    if (b.q) o.q = b.q;
    if (b.estatico !== !!TIPOS[b.tipo].estatico) o.estatico = b.estatico;
    if (b.travaRot !== !!TIPOS[b.tipo].travaRot) o.travaRot = b.travaRot;
    if (b.det) o.det = b.det;
    return o;
}

/* ---------------- colisão ---------------- */

function circCirc(A, B) {
    const dx = B.x - A.x, dy = B.y - A.y, d2 = dx * dx + dy * dy, R = A.r + B.r;
    if (d2 >= R * R) return null;
    const d = Math.sqrt(d2), nx = d > 1e-9 ? dx / d : 0, ny = d > 1e-9 ? dy / d : 1;
    const pen = R - d;
    return { nx, ny, pts: [{ x: A.x + nx * (A.r - pen / 2), y: A.y + ny * (A.r - pen / 2), pen }] };
}

// normal do polígono P para o círculo C
function polyCirc(P, C) {
    const v = P.wv, n = P.wn, N = v.length;
    let sep = -Infinity, ei = 0;
    for (let i = 0; i < N; i++) {
        const s = n[i].x * (C.x - v[i].x) + n[i].y * (C.y - v[i].y);
        if (s > C.r) return null;
        if (s > sep) { sep = s; ei = i; }
    }
    if (sep < 1e-9) return { nx: n[ei].x, ny: n[ei].y, pts: [{ x: C.x - n[ei].x * C.r, y: C.y - n[ei].y * C.r, pen: C.r - sep }] };
    let best = Infinity, cx = 0, cy = 0;
    for (let i = 0; i < N; i++) {
        const a = v[i], b = v[(i + 1) % N], ex = b.x - a.x, ey = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((C.x - a.x) * ex + (C.y - a.y) * ey) / (ex * ex + ey * ey)));
        const px = a.x + t * ex, py = a.y + t * ey, d2 = (C.x - px) ** 2 + (C.y - py) ** 2;
        if (d2 < best) { best = d2; cx = px; cy = py; }
    }
    if (best >= C.r * C.r) return null;
    const d = Math.sqrt(best);
    return { nx: (C.x - cx) / d, ny: (C.y - cy) / d, pts: [{ x: cx, y: cy, pen: C.r - d }] };
}

function sepMax(A, B) {
    let best = -Infinity, bi = 0;
    const av = A.wv, an = A.wn, bv = B.wv;
    for (let i = 0; i < av.length; i++) {
        const nx = an[i].x, ny = an[i].y, ox = av[i].x, oy = av[i].y;
        let s = Infinity;
        for (let j = 0; j < bv.length; j++) { const d = nx * (bv[j].x - ox) + ny * (bv[j].y - oy); if (d < s) s = d; }
        if (s > best) { best = s; bi = i; }
    }
    return [best, bi];
}

function recorta(a, b, nx, ny, off) { // mantém n·p ≤ off
    const da = nx * a.x + ny * a.y - off, db = nx * b.x + ny * b.y - off, out = [];
    if (da <= 0) out.push(a);
    if (db <= 0) out.push(b);
    if (da * db < 0) { const t = da / (da - db); out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }); }
    return out.length >= 2 ? out.slice(0, 2) : null;
}

function polyPoly(A, B) {
    const [sa, ea] = sepMax(A, B); if (sa > 0) return null;
    const [sb, eb] = sepMax(B, A); if (sb > 0) return null;
    let R = A, I = B, ie = ea, inv = false;
    if (sb > 0.98 * sa + 0.001) { R = B; I = A; ie = eb; inv = true; }
    const rv = R.wv, v1 = rv[ie], v2 = rv[(ie + 1) % rv.length], rn = R.wn[ie];
    let j = 0, mn = Infinity;
    for (let k = 0; k < I.wn.length; k++) { const d = I.wn[k].x * rn.x + I.wn[k].y * rn.y; if (d < mn) { mn = d; j = k; } }
    const p1 = I.wv[j], p2 = I.wv[(j + 1) % I.wv.length];
    const tl = Math.hypot(v2.x - v1.x, v2.y - v1.y), ux = (v2.x - v1.x) / tl, uy = (v2.y - v1.y) / tl;
    let r = recorta(p1, p2, -ux, -uy, -(ux * v1.x + uy * v1.y));
    if (!r) return null;
    r = recorta(r[0], r[1], ux, uy, ux * v2.x + uy * v2.y);
    if (!r) return null;
    const pts = [];
    for (const p of r) { const s = rn.x * (p.x - v1.x) + rn.y * (p.y - v1.y); if (s <= 0) pts.push({ x: p.x, y: p.y, pen: -s }); }
    if (!pts.length) return null;
    return { nx: inv ? -rn.x : rn.x, ny: inv ? -rn.y : rn.y, pts };
}

/** Contato entre A e B (normal de A para B) ou null. */
export function colidir(A, B) {
    if (A.forma === 'circulo' && B.forma === 'circulo') return circCirc(A, B);
    if (A.forma !== 'circulo' && B.forma === 'circulo') return polyCirc(A, B);
    if (A.forma === 'circulo') { const m = polyCirc(B, A); if (m) { m.nx = -m.nx; m.ny = -m.ny; } return m; }
    return polyPoly(A, B);
}

/** Ponto dentro do corpo? */
export function contem(b, x, y, folga = 0) {
    if (b.forma === 'circulo') return (x - b.x) ** 2 + (y - b.y) ** 2 <= (b.r + folga) ** 2;
    for (let i = 0; i < b.wv.length; i++) if (b.wn[i].x * (x - b.wv[i].x) + b.wn[i].y * (y - b.wv[i].y) > folga) return false;
    return true;
}

/* ---------------- vínculos ---------------- */
// { id, tipo:'mola'|'corda'|'roldana', a, pa:{x,y} (local em A), b, pb, k, L0, c (amortecimento), L, roda (id da roldana) }

export function pontoMundo(b, p) {
    if (!p) return { x: b.x, y: b.y };
    const c = Math.cos(b.a), s = Math.sin(b.a);
    return { x: b.x + c * p.x - s * p.y, y: b.y + s * p.x + c * p.y };
}

/** Pontos de tangência da roldana (esquerda e direita). */
export function tangentes(R) {
    return [{ x: R.x - R.r, y: R.y }, { x: R.x + R.r, y: R.y }];
}

/* ---------------- mundo ---------------- */

export class Mundo {
    constructor() {
        this.corpos = [];
        this.vinculos = [];
        this.g = 9.81;
        this.ar = false;
        this.t = 0;
        this.cache = new Map();
        this.eventos = [];
        this.iter = 12;
    }

    corpo(id) { return this.corpos.find((b) => b.id === id) || null; }

    energia() {
        let ec = 0, ep = 0, epel = 0, ee = 0;
        for (const b of this.corpos) {
            if (!b.invM) continue;
            ec += 0.5 * b.m * (b.vx * b.vx + b.vy * b.vy) + (b.invI ? 0.5 * b.I * b.w * b.w : 0);
            ep += b.m * this.g * b.y;
        }
        for (const j of this.vinculos) {
            if (j.tipo !== 'mola') continue;
            const A = this.corpo(j.a), B = this.corpo(j.b); if (!A || !B) continue;
            const pa = pontoMundo(A, j.pa), pb = pontoMundo(B, j.pb), x = Math.hypot(pb.x - pa.x, pb.y - pa.y) - j.L0;
            epel += 0.5 * j.k * x * x;
        }
        const q = this.corpos.filter((b) => b.q && !b.sensor);
        for (let i = 0; i < q.length; i++) for (let k = i + 1; k < q.length; k++) {
            const r = Math.max(0.05, Math.hypot(q[k].x - q[i].x, q[k].y - q[i].y));
            ee += KC * q[i].q * q[k].q * 1e-12 / r;
        }
        return { ec, ep: ep + ee, epel, ee, total: ec + ep + ee + epel };
    }

    forcas(dt) {
        const g = this.g;
        for (const b of this.corpos) { b.fx = 0; b.fy = 0; b.tq = 0; }
        // molas
        for (const j of this.vinculos) {
            if (j.tipo !== 'mola') continue;
            const A = this.corpo(j.a), B = this.corpo(j.b); if (!A || !B) continue;
            const pa = pontoMundo(A, j.pa), pb = pontoMundo(B, j.pb);
            const dx = pb.x - pa.x, dy = pb.y - pa.y, L = Math.hypot(dx, dy) || 1e-9, ux = dx / L, uy = dy / L;
            const rax = pa.x - A.x, ray = pa.y - A.y, rbx = pb.x - B.x, rby = pb.y - B.y;
            const vrx = (B.vx - B.w * rby) - (A.vx - A.w * ray), vry = (B.vy + B.w * rbx) - (A.vy + A.w * rax);
            const f = -j.k * (L - j.L0) - (j.c || 0) * (vrx * ux + vry * uy);
            j.forca = f;
            B.fx += f * ux; B.fy += f * uy; B.tq += rbx * f * uy - rby * f * ux;
            A.fx -= f * ux; A.fy -= f * uy; A.tq -= rax * f * uy - ray * f * ux;
        }
        // Coulomb
        const q = this.corpos.filter((b) => b.q && !b.sensor);
        for (let i = 0; i < q.length; i++) for (let k = i + 1; k < q.length; k++) {
            const A = q[i], B = q[k], dx = B.x - A.x, dy = B.y - A.y;
            const r = Math.max(0.05, Math.hypot(dx, dy)), f = KC * A.q * B.q * 1e-12 / (r * r);
            B.fx += f * dx / r; B.fy += f * dy / r; A.fx -= f * dx / r; A.fy -= f * dy / r;
        }
        for (const b of this.corpos) {
            if (!b.invM) continue;
            // resistência do ar: F = ½ρC_dAv²
            if (this.ar) {
                const D = TIPOS[b.tipo], v = Math.hypot(b.vx, b.vy);
                if (v > 1e-6 && D.cd) {
                    const k = 0.5 * RHO_AR * D.cd * D.area(b.p);
                    let f = k * v * v;
                    f = Math.min(f, b.m * v / dt * 0.9); // nunca inverte a velocidade num passo
                    b.fx -= f * b.vx / v; b.fy -= f * b.vy / v;
                    b.arrasto = f;
                } else b.arrasto = 0;
            } else b.arrasto = 0;
            if (b.forca && this.t < b.forca.ate) { b.fx += b.forca.fx; b.fy += b.forca.fy; }
            if (b.empurrao) { b.fx += b.empurrao.fx; b.fy += b.empurrao.fy; }
            b.vx += b.fx * b.invM * dt;
            b.vy += (b.fy * b.invM - g) * dt;
            b.w += b.tq * b.invI * dt;
        }
    }

    contatos() {
        const lista = [], cs = this.corpos, novo = new Map();
        for (let i = 0; i < cs.length; i++) {
            const A = cs[i];
            for (let k = i + 1; k < cs.length; k++) {
                const B = cs[k];
                if (!A.invM && !B.invM) continue;
                if (A.max.x < B.min.x || B.max.x < A.min.x || A.max.y < B.min.y || B.max.y < A.min.y) continue;
                if (A.semColisao?.has(B.id) || B.semColisao?.has(A.id)) continue;
                const m = colidir(A, B);
                if (!m) continue;
                if (A.sensor || B.sensor) { this.eventos.push({ tipo: 'alvo', alvo: A.sensor ? A : B, corpo: A.sensor ? B : A }); continue; }
                const chave = A.id + '|' + B.id, antigo = this.cache.get(chave);
                m.A = A; m.B = B; m.chave = chave; m.novo = !antigo;
                m.e = !A.invM ? B.e : !B.invM ? A.e : Math.min(A.e, B.e);
                m.mu = Math.sqrt(Math.max(0, A.mu) * Math.max(0, B.mu));
                for (const p of m.pts) {
                    p.jn = 0; p.jt = 0;
                    if (antigo) for (const o of antigo) if ((o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 0.0009) { p.jn = o.jn; p.jt = o.jt; break; }
                }
                lista.push(m);
                novo.set(chave, m.pts);
            }
        }
        this.cache = novo;
        return lista;
    }

    passo(dt) {
        const cs = this.corpos;
        for (const b of cs) { b.vAntX = b.vx; b.vAntY = b.vy; b.contatos = []; }
        // corpos arrastados viram cinemáticos (massa infinita) durante o passo
        for (const b of cs) if (b.cinematico) { b._invM = b.invM; b._invI = b.invI; b.invM = 0; b.invI = 0; }
        this.forcas(dt);
        for (const b of cs) if (b.cinematico) { b.vx = b.cinematico.vx; b.vy = b.cinematico.vy; b.w = 0; }

        const cont = this.contatos();
        // pré-passo dos contatos
        for (const c of cont) {
            const { A, B, nx, ny } = c, tx = -ny, ty = nx;
            for (const p of c.pts) {
                const rax = p.x - A.x, ray = p.y - A.y, rbx = p.x - B.x, rby = p.y - B.y;
                p.rax = rax; p.ray = ray; p.rbx = rbx; p.rby = rby;
                const rna = rax * ny - ray * nx, rnb = rbx * ny - rby * nx, rta = rax * ty - ray * tx, rtb = rbx * ty - rby * tx;
                p.mn = 1 / (A.invM + B.invM + A.invI * rna * rna + B.invI * rnb * rnb);
                p.mt = 1 / (A.invM + B.invM + A.invI * rta * rta + B.invI * rtb * rtb);
                const dvx = (B.vx - B.w * rby) - (A.vx - A.w * ray), dvy = (B.vy + B.w * rbx) - (A.vy + A.w * rax);
                const vn = dvx * nx + dvy * ny;
                p.vn0 = vn;
                p.bias = vn < -0.3 ? -c.e * vn : 0;
                // aquecimento (impulsos do passo anterior)
                const Px = p.jn * nx + p.jt * tx, Py = p.jn * ny + p.jt * ty;
                aplicar(A, B, rax, ray, rbx, rby, Px, Py);
            }
            if (c.novo && A.invM && B.invM) {
                const vn = Math.min(...c.pts.map((p) => p.vn0));
                if (vn < -0.2) this.eventos.push({ tipo: 'colisao', A, B, nx, ny, t: this.t, va: { x: A.vx, y: A.vy }, vb: { x: B.vx, y: B.vy }, e: c.e });
            }
        }
        // pré-passo dos vínculos
        const vins = [];
        for (const j of this.vinculos) {
            if (j.tipo === 'corda') {
                const A = this.corpo(j.a), B = this.corpo(j.b); if (!A || !B) continue;
                const pa = pontoMundo(A, j.pa), pb = pontoMundo(B, j.pb);
                const dx = pb.x - pa.x, dy = pb.y - pa.y, L = Math.hypot(dx, dy) || 1e-9;
                if (L < j.L - 1e-3) { j.acc = 0; j.tensao = 0; continue; }
                const ux = dx / L, uy = dy / L, rax = pa.x - A.x, ray = pa.y - A.y, rbx = pb.x - B.x, rby = pb.y - B.y;
                const ra = rax * uy - ray * ux, rb = rbx * uy - rby * ux;
                const k = A.invM + B.invM + A.invI * ra * ra + B.invI * rb * rb;
                if (!k) continue;
                vins.push({ j, A, B, ux, uy, rax, ray, rbx, rby, m: 1 / k });
                j.acc = 0;
            } else if (j.tipo === 'roldana') {
                const R = this.corpo(j.roda), A = this.corpo(j.a), B = this.corpo(j.b); if (!R || !A || !B) continue;
                const [tl, tr] = tangentes(R);
                const la = Math.hypot(A.x - tl.x, A.y - tl.y) || 1e-9, lb = Math.hypot(B.x - tr.x, B.y - tr.y) || 1e-9;
                if (la + lb < j.L - 1e-3) { j.acc = 0; j.tensao = 0; continue; }
                const k = A.invM + B.invM; if (!k) continue;
                vins.push({ j, A, B, uax: (A.x - tl.x) / la, uay: (A.y - tl.y) / la, ubx: (B.x - tr.x) / lb, uby: (B.y - tr.y) / lb, m: 1 / k, roldana: true });
                j.acc = 0;
            }
        }
        // iterações de velocidade
        for (let it = 0; it < this.iter; it++) {
            for (const v of vins) {
                const { j, A, B } = v;
                if (v.roldana) {
                    const cd = v.uax * A.vx + v.uay * A.vy + v.ubx * B.vx + v.uby * B.vy;
                    let d = -cd * v.m; const a0 = j.acc; j.acc = Math.min(0, a0 + d); d = j.acc - a0;
                    A.vx += d * v.uax * A.invM; A.vy += d * v.uay * A.invM;
                    B.vx += d * v.ubx * B.invM; B.vy += d * v.uby * B.invM;
                } else {
                    const dvx = (B.vx - B.w * v.rby) - (A.vx - A.w * v.ray), dvy = (B.vy + B.w * v.rbx) - (A.vy + A.w * v.rax);
                    let d = -(dvx * v.ux + dvy * v.uy) * v.m; const a0 = j.acc; j.acc = Math.min(0, a0 + d); d = j.acc - a0;
                    aplicar(A, B, v.rax, v.ray, v.rbx, v.rby, d * v.ux, d * v.uy);
                }
            }
            for (const c of cont) {
                const { A, B, nx, ny } = c, tx = -ny, ty = nx;
                for (const p of c.pts) {
                    let dvx = (B.vx - B.w * p.rby) - (A.vx - A.w * p.ray), dvy = (B.vy + B.w * p.rbx) - (A.vy + A.w * p.rax);
                    const vn = dvx * nx + dvy * ny;
                    let d = p.mn * (-vn + p.bias); const j0 = p.jn; p.jn = Math.max(j0 + d, 0); d = p.jn - j0;
                    aplicar(A, B, p.rax, p.ray, p.rbx, p.rby, d * nx, d * ny);
                    dvx = (B.vx - B.w * p.rby) - (A.vx - A.w * p.ray); dvy = (B.vy + B.w * p.rbx) - (A.vy + A.w * p.rax);
                    const vt = dvx * tx + dvy * ty, lim = c.mu * p.jn;
                    let dt2 = -p.mt * vt; const t0 = p.jt; p.jt = Math.max(-lim, Math.min(lim, t0 + dt2)); dt2 = p.jt - t0;
                    aplicar(A, B, p.rax, p.ray, p.rbx, p.rby, dt2 * tx, dt2 * ty);
                }
            }
        }
        for (const v of vins) v.j.tensao = -v.j.acc / dt;
        // integra posições
        for (const b of cs) {
            if (!b.invM && !b.cinematico) continue;
            b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
            atualizar(b);
        }
        // registro de contatos por corpo
        for (const c of cont) {
            let jn = 0, jt = 0; for (const p of c.pts) { jn += p.jn; jt += p.jt; }
            c.A.contatos.push({ outro: c.B, nx: -c.nx, ny: -c.ny, jn, jt, mu: c.mu });
            c.B.contatos.push({ outro: c.A, nx: c.nx, ny: c.ny, jn, jt, mu: c.mu });
        }
        // correção de posição (não altera velocidades: não cria energia)
        for (let it = 0; it < 3; it++) {
            for (const c of cont) {
                const { A, B } = c, m = colidir(A, B);
                if (!m) continue;
                for (const p of m.pts) {
                    const C = Math.min(0.2, Math.max(0, p.pen - 0.003)) * 0.25;
                    if (!C) continue;
                    const rax = p.x - A.x, ray = p.y - A.y, rbx = p.x - B.x, rby = p.y - B.y;
                    const rna = rax * m.ny - ray * m.nx, rnb = rbx * m.ny - rby * m.nx;
                    const K = A.invM + B.invM + A.invI * rna * rna + B.invI * rnb * rnb;
                    if (!K) continue;
                    const l = C / K, Px = l * m.nx, Py = l * m.ny;
                    A.x -= Px * A.invM; A.y -= Py * A.invM; A.a -= A.invI * (rax * Py - ray * Px);
                    B.x += Px * B.invM; B.y += Py * B.invM; B.a += B.invI * (rbx * Py - rby * Px);
                    atualizar(A); atualizar(B);
                }
            }
            for (const v of vins) {
                const { j, A, B } = v;
                if (v.roldana) {
                    const R = this.corpo(j.roda), [tl, tr] = tangentes(R);
                    const la = Math.hypot(A.x - tl.x, A.y - tl.y) || 1e-9, lb = Math.hypot(B.x - tr.x, B.y - tr.y) || 1e-9;
                    const C = la + lb - j.L; if (C <= 0) continue;
                    const l = -Math.min(C, 0.2) * v.m;
                    A.x += l * (A.x - tl.x) / la * A.invM; A.y += l * (A.y - tl.y) / la * A.invM;
                    B.x += l * (B.x - tr.x) / lb * B.invM; B.y += l * (B.y - tr.y) / lb * B.invM;
                    atualizar(A); atualizar(B);
                } else {
                    const pa = pontoMundo(A, j.pa), pb = pontoMundo(B, j.pb);
                    const dx = pb.x - pa.x, dy = pb.y - pa.y, L = Math.hypot(dx, dy) || 1e-9;
                    const C = L - j.L; if (C <= 0) continue;
                    const ux = dx / L, uy = dy / L, rax = pa.x - A.x, ray = pa.y - A.y, rbx = pb.x - B.x, rby = pb.y - B.y;
                    const ra = rax * uy - ray * ux, rb = rbx * uy - rby * ux;
                    const K = A.invM + B.invM + A.invI * ra * ra + B.invI * rb * rb; if (!K) continue;
                    const l = -Math.min(C, 0.2) / K, Px = l * ux, Py = l * uy;
                    A.x -= Px * A.invM; A.y -= Py * A.invM; A.a -= A.invI * (rax * Py - ray * Px);
                    B.x += Px * B.invM; B.y += Py * B.invM; B.a += B.invI * (rbx * Py - rby * Px);
                    atualizar(A); atualizar(B);
                }
            }
        }
        for (const b of cs) if (b.cinematico) { b.invM = b._invM; b.invI = b._invI; }
        this.t += dt;
    }
}

function aplicar(A, B, rax, ray, rbx, rby, Px, Py) {
    A.vx -= Px * A.invM; A.vy -= Py * A.invM; A.w -= A.invI * (rax * Py - ray * Px);
    B.vx += Px * B.invM; B.vy += Py * B.invM; B.w += B.invI * (rbx * Py - rby * Px);
}

/** Altura do chão (superfície estática) logo abaixo de (x, y). */
export function soloAbaixo(mundo, x, y, ignorar) {
    let melhor = -Infinity;
    for (const b of mundo.corpos) {
        if (b === ignorar || b.invM || b.sensor) continue;
        if (x < b.min.x || x > b.max.x || b.min.y > y) continue;
        if (b.forma === 'circulo') {
            const dx = x - b.x; if (Math.abs(dx) > b.r) continue;
            const yt = b.y + Math.sqrt(b.r * b.r - dx * dx); if (yt <= y + 1e-6 && yt > melhor) melhor = yt;
            continue;
        }
        for (let i = 0; i < b.wv.length; i++) {
            const p = b.wv[i], q = b.wv[(i + 1) % b.wv.length];
            if ((p.x - x) * (q.x - x) > 0 || p.x === q.x) continue;
            const yt = p.y + (q.y - p.y) * (x - p.x) / (q.x - p.x);
            if (yt <= y + 1e-6 && yt > melhor) melhor = yt;
        }
    }
    return melhor;
}

/** Ponto mais baixo do corpo (y mínimo). */
export function baseDe(b) { return b.forma === 'circulo' ? b.y - b.r : b.min.y; }
