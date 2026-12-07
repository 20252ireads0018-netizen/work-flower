/*
 * Engenharia mecânica: análise do conjunto.
 *  - relações geométricas (peça montada em eixo, eixo apoiado em mancal, engrenamentos, correias, came, biela/pistão);
 *  - cinemática: ganho de cada corpo em relação à entrada (θ_corpo = g·θ_entrada; para corpos lineares, mm por rad);
 *  - depuração: lista de diagnósticos ok/aviso/erro com veredito.
 * Referências: Shigley/Budynas, Elementos de Máquinas; Norton, Projeto de Máquinas; Melconian, Elementos de Máquinas.
 */
import * as THREE from 'three';
import { TIPOS, MATERIAIS, quadro, camRaio, secaoViga, propsMola, passoRoda, fmt } from './engenharia-pecas.js';

const TOL_EIXO = 0.6;       // mm: dois eixos são "o mesmo" se as linhas distam menos que isso
const PAR = 0.9995;         // |cos| para considerar paralelos
const PERP = 0.02;          // |cos| para considerar perpendiculares
const ETA = { rigido: 1, reta: 0.98, conica: 0.97, cremalheira: 0.95, correia: 0.96, corrente: 0.97 };
const MU_SEMFIM = 0.05;     // atrito aço/bronze lubrificado (típico)

const tipo = (p) => TIPOS[p.tipo];
const ehRot = (p) => tipo(p).cin === 'rot';

/** ctx.locBox(id) → Box3 local (pose de repouso). */
export function analisar(pecas, ctx, entrada = {}) {
    const Q = new Map(pecas.map((p) => [p.id, quadro(p)]));
    const porId = new Map(pecas.map((p) => [p.id, p]));
    const locBox = (p) => ctx.locBox(p.id) || new THREE.Box3(new THREE.Vector3(), new THREE.Vector3());

    const caixaMundo = (p) => {
        const b = locBox(p), q = Q.get(p.id), out = new THREE.Box3();
        if (b.isEmpty()) return out.setFromCenterAndSize(q.c, new THREE.Vector3(1, 1, 1));
        const m = new THREE.Matrix4().compose(q.c, q.q, new THREE.Vector3(1, 1, 1));
        return out.copy(b).applyMatrix4(m);
    };
    const paralelos = (a, b) => Math.abs(Q.get(a.id).az.dot(Q.get(b.id).az)) > PAR;
    const distLinha = (pt, q) => { const v = pt.clone().sub(q.c); return v.sub(q.az.clone().multiplyScalar(v.dot(q.az))).length(); };
    const coaxiais = (a, b) => paralelos(a, b) && distLinha(Q.get(b.id).c, Q.get(a.id)) < TOL_EIXO;
    /** intervalo axial da peça p medido no eixo de ref */
    const axial = (p, ref) => {
        const q = Q.get(p.id), r = Q.get(ref.id), b = locBox(p);
        const s = Math.sign(q.az.dot(r.az)) || 1;
        const off = q.c.clone().sub(r.c).dot(r.az);
        const a1 = off + s * b.min.z, a2 = off + s * b.max.z;
        return [Math.min(a1, a2), Math.max(a1, a2)];
    };
    const sobrepoe = (i1, i2) => Math.min(i1[1], i2[1]) - Math.max(i1[0], i2[0]);
    const nome = (p) => p.nome;

    const R = {
        montagens: [], apoios: [], engrenamentos: [], correias: [], cames: [], pistoes: [], arestas: [], ajustes: [],
        caixa: new Map(pecas.map((p) => [p.id, caixaMundo(p)])), Q,
    };

    /* ---- montagens em eixos ---- */
    const eixos = pecas.filter((p) => tipo(p).eixo);
    for (const E of eixos) {
        const iE = [-E.p.L / 2, E.p.L / 2];
        for (const X of pecas) {
            if (X === E || tipo(X).eixo || tipo(X).cin === 'conector') continue;
            if (!(ehRot(X) || tipo(X).apoio)) continue;
            if (!coaxiais(E, X)) continue;
            if (sobrepoe(axial(X, E), iE) < 0.5) continue;
            const furo = tipo(X).furo ? tipo(X).furo(X.p) : null;
            const ajuste = furo == null ? 'ok' : furo < E.p.d - 0.05 ? 'apertado' : furo > E.p.d + 0.5 ? 'folgado' : 'ok';
            if (tipo(X).apoio) R.apoios.push({ eixo: E, apoio: X, ajuste, furo });
            else R.montagens.push({ eixo: E, peca: X, ajuste, furo });
        }
    }
    R.montagens.forEach((m) => R.arestas.push({ a: m.eixo, b: m.peca, k: Math.sign(Q.get(m.eixo.id).az.dot(Q.get(m.peca.id).az)) || 1, etaAB: 1, etaBA: 1, tipo: 'rigido' }));

    /* ---- engrenamentos ---- */
    const gears = (t) => pecas.filter((p) => p.tipo === t);
    const velCoef = (p, P, t) => Q.get(p.id).az.clone().cross(P.clone().sub(Q.get(p.id).c)).dot(t);
    const novoEng = (o) => { R.engrenamentos.push(o); return o; };

    // retas (eixos paralelos)
    const retas = gears('engrenagem');
    for (let i = 0; i < retas.length; i++) for (let j = i + 1; j < retas.length; j++) {
        const A = retas[i], B = retas[j];
        if (!paralelos(A, B) || coaxiais(A, B)) continue;
        if (sobrepoe(axial(A, A), axial(B, A)) < 0.5) continue;
        const qa = Q.get(A.id), qb = Q.get(B.id);
        const dr = distLinha(qb.c, qa);
        const ra = A.p.m * A.p.z / 2, rb = B.p.m * B.p.z / 2;
        const mMax = Math.max(A.p.m, B.p.m);
        const alcance = (A.p.m * (A.p.z + 2) + B.p.m * (B.p.z + 2)) / 2;
        if (dr > alcance + 2 * mMax) continue;
        const a = ra + rb;
        const tol = Math.max(0.05, 0.02 * Math.min(A.p.m, B.p.m));
        const o = { tipo: 'reta', a: A, b: B, dist: dr, ideal: a, ids: [A.id, B.id] };
        if (Math.abs(A.p.m - B.p.m) > 1e-6) Object.assign(o, { status: 'erro', liga: false, msg: `Módulos diferentes (${fmt(A.p.m, 2)} e ${fmt(B.p.m, 2)}): os dentes têm passos diferentes e não engrenam. Engrenagens só engrenam com o mesmo módulo e o mesmo ângulo de pressão.` });
        else if (Math.abs(dr - a) <= tol) Object.assign(o, { status: 'ok', liga: true, msg: `Distância entre centros ${fmt(dr, 2)} mm = m(z1+z2)/2 = ${fmt(a, 2)} mm.` });
        else if (dr < a) Object.assign(o, { status: 'erro', liga: false, msg: `Centros a ${fmt(dr, 2)} mm, mas o correto é a = m(z1+z2)/2 = ${fmt(a, 2)} mm: ${fmt(a - dr, 2)} mm perto demais, os dentes se interpenetram e o par trava.` });
        else if (dr - a <= 0.25 * A.p.m) Object.assign(o, { status: 'aviso', liga: true, msg: `Centros a ${fmt(dr, 2)} mm (ideal ${fmt(a, 2)} mm): folga de ${fmt(dr - a, 2)} mm. Engrena, mas com folga (backlash) e mais ruído.` });
        else Object.assign(o, { status: 'erro', liga: false, msg: `Centros a ${fmt(dr, 2)} mm, mas deveriam estar a ${fmt(a, 2)} mm: ${fmt(dr - a, 2)} mm longe demais, os dentes ${dr >= alcance ? 'nem se tocam' : 'quase não se tocam'}.` });
        o.corrigir = Math.abs(A.p.m - B.p.m) < 1e-6 && o.status !== 'ok' ? { tipo: 'engrenar', mover: B.id, ref: A.id } : null;
        if (o.liga) {
            const u = qb.c.clone().sub(qa.c); u.sub(qa.az.clone().multiplyScalar(u.dot(qa.az))).normalize();
            const P = qa.c.clone().add(u.multiplyScalar(ra));
            const t = qa.az.clone().cross(P.clone().sub(qa.c)).normalize();
            o.P = P;
            R.arestas.push({ a: A, b: B, k: velCoef(A, P, t) / velCoef(B, P, t), etaAB: ETA.reta, etaBA: ETA.reta, tipo: 'reta', eng: o });
            const face = sobrepoe(axial(A, A), axial(B, A));
            const bmin = Math.min(A.p.b, B.p.b);
            if (face < 0.6 * bmin && o.status === 'ok') {
                o.status = 'aviso';
                o.msg += ` Mas os dentes se sobrepõem em só ${fmt(face, 1)} de ${fmt(bmin, 1)} mm de largura: a carga fica concentrada numa faixa estreita. Alinhe as faces.`;
            }
        }
        novoEng(o);
    }

    // cremalheira e pinhão
    for (const C of gears('cremalheira')) for (const G of retas) {
        const qc = Q.get(C.id), qg = Q.get(G.id);
        if (Math.abs(qg.az.dot(qc.az)) < PAR) continue;
        const v = qg.c.clone().sub(qc.c);
        const h = v.dot(qc.ay), x = v.dot(qc.ax), w = v.dot(qc.az);
        const r = G.p.m * G.p.z / 2;
        if (h <= 0 || Math.abs(h - r) > 3 * Math.max(G.p.m, C.p.m) || Math.abs(x) > C.p.L / 2 + r) continue;
        if (Math.abs(w) > (C.p.b + G.p.b) / 2 - 0.5) continue;
        const tol = Math.max(0.05, 0.02 * G.p.m);
        const o = { tipo: 'cremalheira', a: G, b: C, dist: h, ideal: r, ids: [G.id, C.id] };
        if (Math.abs(G.p.m - C.p.m) > 1e-6) Object.assign(o, { status: 'erro', liga: false, msg: `Módulos diferentes (${fmt(G.p.m, 2)} no pinhão, ${fmt(C.p.m, 2)} na cremalheira).` });
        else if (Math.abs(h - r) <= tol) Object.assign(o, { status: 'ok', liga: true, msg: `Centro do pinhão a ${fmt(h, 2)} mm da linha primitiva = raio primitivo m·z/2.` });
        else if (h < r) Object.assign(o, { status: 'erro', liga: false, msg: `Pinhão ${fmt(r - h, 2)} mm baixo demais: os dentes invadem a cremalheira (o centro deve ficar a m·z/2 = ${fmt(r, 2)} mm da linha primitiva).` });
        else if (h - r <= 0.25 * G.p.m) Object.assign(o, { status: 'aviso', liga: true, msg: `Folga de ${fmt(h - r, 2)} mm entre pinhão e cremalheira.` });
        else Object.assign(o, { status: 'erro', liga: false, msg: `Pinhão ${fmt(h - r, 2)} mm alto demais: não alcança os dentes da cremalheira.` });
        o.corrigir = Math.abs(G.p.m - C.p.m) < 1e-6 && o.status !== 'ok' ? { tipo: 'engrenar', mover: G.id, ref: C.id } : null;
        if (o.liga) {
            const P = qg.c.clone().sub(qc.ay.clone().multiplyScalar(r));
            o.P = P;
            R.arestas.push({ a: G, b: C, k: velCoef(G, P, qc.ax), etaAB: ETA.cremalheira, etaBA: ETA.cremalheira, tipo: 'cremalheira', eng: o });
        }
        novoEng(o);
    }

    // sem-fim e coroa
    for (const W of gears('semfim')) for (const K of gears('coroa')) {
        const qw = Q.get(W.id), qk = Q.get(K.id);
        if (Math.abs(qw.az.dot(qk.az)) > PERP) continue;
        const v = qk.c.clone().sub(qw.c);
        const ao = v.dot(qw.az);
        const nrm = v.clone().sub(qw.az.clone().multiplyScalar(ao));
        const dist = nrm.length();
        const plano = Math.abs(qw.c.clone().sub(qk.c).dot(qk.az));
        const a = (W.p.dp + K.p.m * K.p.z) / 2;
        const m = Math.max(W.p.m, K.p.m);
        if (Math.abs(dist - a) > 4 * m || plano > K.p.b || Math.abs(ao) > W.p.L / 2 + 2 * m) continue;
        const tol = Math.max(0.05, 0.02 * m);
        const o = { tipo: 'semfim', a: W, b: K, dist, ideal: a, ids: [W.id, K.id] };
        const ent = Math.max(1, Math.round(W.p.entradas));
        const avanco = ent * Math.PI * W.p.m;
        const gama = Math.atan(avanco / (Math.PI * W.p.dp));
        const phi = Math.atan(MU_SEMFIM);
        o.gama = gama;
        o.eta = Math.tan(gama) / Math.tan(gama + phi);
        o.etaVolta = gama > phi ? Math.tan(gama - phi) / Math.tan(gama) : 0;
        const problemas = [];
        if (Math.abs(W.p.m - K.p.m) > 1e-6) problemas.push(`módulos diferentes (${fmt(W.p.m, 2)} e ${fmt(K.p.m, 2)})`);
        if (plano > 0.5) problemas.push(`a coroa está ${fmt(plano, 1)} mm fora do plano do sem-fim`);
        if (Math.abs(dist - a) > tol) problemas.push(`distância entre eixos ${fmt(dist, 2)} mm, deveria ser (dp + m·z)/2 = ${fmt(a, 2)} mm`);
        if (Math.abs(ao) > W.p.L / 2 - W.p.m) problemas.push('a coroa está fora do trecho roscado');
        if (problemas.length) Object.assign(o, { status: 'erro', liga: false, msg: 'Não engrena: ' + problemas.join('; ') + '.' });
        else Object.assign(o, { status: 'ok', liga: true, msg: `Eixos a 90° e distância ${fmt(a, 2)} mm. Ângulo de avanço γ = ${fmt(THREE.MathUtils.radToDeg(gama), 2)}°, rendimento estimado ${fmt(o.eta * 100, 0)}% (μ = ${MU_SEMFIM}).` });
        o.corrigir = Math.abs(W.p.m - K.p.m) < 1e-6 && problemas.length ? { tipo: 'engrenar', mover: K.id, ref: W.id } : null;
        if (o.liga) {
            const n = nrm.normalize();
            const P = qk.c.clone().sub(n.clone().multiplyScalar(K.p.m * K.p.z / 2));
            const t = qk.az.clone().cross(P.clone().sub(qk.c)).normalize();
            const kW = -(avanco / (2 * Math.PI)) * qw.az.dot(t);
            o.P = P;
            R.arestas.push({ a: W, b: K, k: kW / velCoef(K, P, t), etaAB: o.eta, etaBA: o.etaVolta, tipo: 'semfim', eng: o });
        }
        novoEng(o);
    }

    // cônicas (eixos a 90° com ápices coincidentes)
    const conicas = gears('conica');
    for (let i = 0; i < conicas.length; i++) for (let j = i + 1; j < conicas.length; j++) {
        const A = conicas[i], B = conicas[j];
        const qa = Q.get(A.id), qb = Q.get(B.id);
        if (Math.abs(qa.az.dot(qb.az)) > PERP) continue;
        const Qa = qa.c.clone().add(qa.az.clone().multiplyScalar(A.p.m * A.p.zPar / 2));
        const Qb = qb.c.clone().add(qb.az.clone().multiplyScalar(B.p.m * B.p.zPar / 2));
        const dq = Qa.distanceTo(Qb);
        const ra = A.p.m * A.p.z / 2, rb = B.p.m * B.p.z / 2;
        if (dq > Math.max(ra, rb)) continue;
        const o = { tipo: 'conica', a: A, b: B, ids: [A.id, B.id] };
        const probs = [];
        if (Math.abs(A.p.m - B.p.m) > 1e-6) probs.push(`módulos diferentes (${fmt(A.p.m, 2)} e ${fmt(B.p.m, 2)})`);
        if (Math.round(A.p.zPar) !== Math.round(B.p.z) || Math.round(B.p.zPar) !== Math.round(A.p.z)) probs.push(`os cones não combinam: "dentes do par" deve ser ${Math.round(B.p.z)} em ${A.nome} e ${Math.round(A.p.z)} em ${B.nome}`);
        if (dq > 0.5) probs.push(`os ápices dos cones primitivos estão a ${fmt(dq, 1)} mm um do outro (devem coincidir)`);
        if (probs.length) Object.assign(o, { status: 'erro', liga: false, msg: 'Par cônico incorreto: ' + probs.join('; ') + '.' });
        else Object.assign(o, { status: 'ok', liga: true, msg: `Eixos a 90°, ápices coincidentes, i = ${fmt(B.p.z / A.p.z, 3)}.` });
        o.corrigir = Math.abs(A.p.m - B.p.m) < 1e-6 && probs.length ? { tipo: 'engrenar', mover: B.id, ref: A.id } : null;
        if (o.liga) {
            const w = qb.c.clone().sub(qa.c); w.sub(qa.az.clone().multiplyScalar(w.dot(qa.az))).normalize();
            const P = qa.c.clone().add(w.multiplyScalar(ra));
            const t = qa.az.clone().cross(P.clone().sub(qa.c)).normalize();
            o.P = P;
            R.arestas.push({ a: A, b: B, k: velCoef(A, P, t) / velCoef(B, P, t), etaAB: ETA.conica, etaBA: ETA.conica, tipo: 'conica', eng: o });
        }
        novoEng(o);
    }

    /* ---- correias e correntes ---- */
    for (const C of pecas.filter((p) => tipo(p).cin === 'conector')) {
        const [A, B] = (C.liga || []).map((id) => porId.get(id));
        const o = { con: C, a: A, b: B, ids: [C.id, ...(C.liga || [])], tipo: C.tipo };
        R.correias.push(o);
        const esperado = tipo(C).conector;
        if (!A || !B) { Object.assign(o, { status: 'erro', liga: false, msg: `${tipo(C).nome} sem as duas ${esperado === 'polia' ? 'polias' : 'rodas dentadas'} (alguma foi excluída).` }); continue; }
        if (A.tipo !== esperado || B.tipo !== esperado) { Object.assign(o, { status: 'erro', liga: false, msg: `${tipo(C).nome} precisa ligar duas peças do tipo ${TIPOS[esperado].nome}.` }); continue; }
        const qa = Q.get(A.id), qb = Q.get(B.id);
        const ra = tipo(A).raio(A.p), rb = tipo(B).raio(B.p);
        o.ra = ra; o.rb = rb;
        const probs = [], avisos = [];
        if (!paralelos(A, B)) probs.push('os eixos das polias não são paralelos');
        const meioA = (axial(A, A)[0] + axial(A, A)[1]) / 2, meioB = (axial(B, A)[0] + axial(B, A)[1]) / 2;
        const desal = Math.abs(meioB - meioA);
        o.desal = desal;
        const C2 = distLinha(qb.c, qa);
        o.C = C2;
        if (desal > Math.min(A.p.b, B.p.b) / 4) probs.push(`desalinhadas: os planos médios estão ${fmt(desal, 1)} mm afastados`);
        else if (desal > 0.5) avisos.push(`desalinhamento de ${fmt(desal, 1)} mm entre os planos das ${A.tipo === 'polia' ? 'polias' : 'rodas'} (desgasta a ${tipo(C).nome.toLowerCase()})`);
        if (C2 <= ra + rb + 2) probs.push(`distância entre centros (${fmt(C2, 1)} mm) menor que a soma dos raios (${fmt(ra + rb, 1)} mm)`);
        if (C.tipo === 'corrente' && Math.abs(A.p.passo - B.p.passo) > 0.01) probs.push(`passos diferentes (${fmt(A.p.passo, 2)} e ${fmt(B.p.passo, 2)} mm)`);
        let abraco = null;
        if (C2 > Math.abs(ra - rb)) {
            abraco = Math.PI - 2 * Math.asin(Math.abs(ra - rb) / C2);
            o.abraco = abraco;
            if (C.tipo === 'correia' && abraco < THREE.MathUtils.degToRad(120)) avisos.push(`ângulo de abraçamento na polia menor de ${fmt(THREE.MathUtils.radToDeg(abraco), 0)}° (abaixo de ~120° a correia tende a patinar)`);
        }
        if (probs.length) Object.assign(o, { status: 'erro', liga: false, msg: probs.join('; ') + '.' });
        else Object.assign(o, { status: avisos.length ? 'aviso' : 'ok', liga: true, msg: (avisos.length ? avisos.join('; ') + '. ' : '') + `i = ${fmt(C.tipo === 'corrente' ? B.p.z / A.p.z : rb / ra, 3)}, C = ${fmt(C2, 1)} mm${abraco ? `, abraçamento ${fmt(THREE.MathUtils.radToDeg(abraco), 0)}°` : ''}.` });
        o.corrigir = probs.length && paralelos(A, B) && desal > 0.5 ? { tipo: 'alinhar', mover: B.id, ref: A.id } : null;
        if (o.liga) R.arestas.push({ a: A, b: B, k: (C.tipo === 'corrente' ? A.p.z / B.p.z : ra / rb) * (Math.sign(qa.az.dot(qb.az)) || 1), etaAB: ETA[C.tipo], etaBA: ETA[C.tipo], tipo: C.tipo, cor: o });
    }

    /* ---- came e seguidor ---- */
    for (const S of pecas.filter((p) => p.tipo === 'seguidor')) for (const K of pecas.filter((p) => p.tipo === 'came')) {
        const qs = Q.get(S.id), qk = Q.get(K.id);
        if (Math.abs(qs.az.dot(qk.az)) > PERP) continue;
        if (distLinha(qk.c, qs) > 1) continue;
        const v = qs.c.clone().sub(qk.c);
        if (v.dot(qs.az) <= 0) continue;
        const axialOff = Math.abs(v.dot(qk.az));
        if (axialOff > K.p.e / 2 + S.p.rr) continue;
        const dist = v.length();
        const loc = qs.az.clone().applyQuaternion(qk.q.clone().invert());
        const phiF = Math.atan2(loc.y, loc.x);
        const o = { came: K, seg: S, dist, phiF, ids: [K.id, S.id] };
        const rmin = K.p.rb;
        if (axialOff > K.p.e / 2) Object.assign(o, { status: 'erro', liga: false, msg: `A ponta do seguidor está fora da espessura do came (${fmt(axialOff, 1)} mm do plano médio).` });
        else if (dist < rmin - 0.5) Object.assign(o, { status: 'erro', liga: true, msg: `O seguidor invade o came em ${fmt(rmin - dist, 1)} mm na posição de repouso (deve encostar no raio de base ${fmt(rmin)} mm).` });
        else if (dist > rmin + 0.5) Object.assign(o, { status: 'aviso', liga: true, msg: `Folga de ${fmt(dist - rmin, 1)} mm entre seguidor e came: ${dist - rmin >= K.p.h ? 'o seguidor nunca é tocado' : 'parte do curso se perde'}. Use uma mola para manter o contato.` });
        else Object.assign(o, { status: 'ok', liga: true, msg: `Seguidor encostado no raio de base; curso ${fmt(K.p.h)} mm por volta do came.` });
        o.corrigir = o.status !== 'ok' ? { tipo: 'encostar', mover: S.id, ref: K.id } : null;
        R.cames.push(o);
    }

    /* ---- biela-manivela e pistão ---- */
    for (const Pi of pecas.filter((p) => p.tipo === 'pistao')) for (const Bm of pecas.filter((p) => p.tipo === 'biela')) {
        const qp = Q.get(Pi.id), qb = Q.get(Bm.id);
        if (qp.az.dot(qb.ax) < PAR) continue;
        const zs = 1.1 * Bm.p.e;
        const linha = { c: qb.c.clone().add(qb.az.clone().multiplyScalar(zs)), az: qb.ax };
        if (distLinha(qp.c, linha) > 1) continue;
        const base = linha.c.clone().sub(qp.c).dot(qp.az);
        const xMin = TIPOS.biela.xCruzeta(Bm.p, Math.PI), xMax = TIPOS.biela.xCruzeta(Bm.p, 0);
        const tMin = base + xMin, tMax = base + xMax;
        const o = { bm: Bm, pistao: Pi, base, ids: [Bm.id, Pi.id], liga: true };
        if (tMax + Pi.p.hp > Pi.p.Lc + 0.01) Object.assign(o, { status: 'erro', msg: `No ponto morto superior o pistão bate no cabeçote: falta ${fmt(tMax + Pi.p.hp - Pi.p.Lc, 1)} mm de cilindro.` });
        else if (tMin < -Pi.p.hp * 0.5) Object.assign(o, { status: 'erro', msg: `No ponto morto inferior o pistão sai do cilindro (${fmt(-tMin, 1)} mm para fora).` });
        else if (Pi.p.D / 2 < Bm.p.d * 0.6) Object.assign(o, { status: 'aviso', msg: 'Pistão estreito para o pino da biela.' });
        else Object.assign(o, { status: 'ok', msg: `Curso ${fmt(2 * Bm.p.r)} mm dentro do cilindro (folga no PMS ${fmt(Pi.p.Lc - tMax - Pi.p.hp, 1)} mm). Cilindrada ${fmt(Math.PI * Pi.p.D ** 2 / 4 * 2 * Bm.p.r / 1000, 1)} cm³.` });
        o.corrigir = o.status === 'erro' ? null : null;
        R.pistoes.push(o);
    }

    /* ---- cinemática ---- */
    const motor = pecas.find((p) => p.motor && ehRot(p))
        || eixos.find((e) => R.montagens.some((m) => m.eixo === e))
        || pecas.find((p) => ehRot(p));
    R.motor = motor || null;
    const ganho = new Map(); // id → { g, eta, prof, via }
    R.conflitos = [];
    if (motor) {
        ganho.set(motor.id, { g: 1, eta: 1, prof: 0, via: null });
        const fila = [motor];
        while (fila.length) {
            const X = fila.shift();
            const gx = ganho.get(X.id);
            for (const e of R.arestas) {
                let Y, g, eta;
                if (e.a === X) { Y = e.b; g = gx.g * e.k; eta = gx.eta * e.etaAB; }
                else if (e.b === X) { Y = e.a; g = gx.g / e.k; eta = gx.eta * e.etaBA; }
                else continue;
                const atual = ganho.get(Y.id);
                if (atual) {
                    if (Math.abs(atual.g - g) > 1e-3 * Math.max(Math.abs(g), 1e-6)) {
                        if (!R.conflitos.some((c) => c.aresta === e)) R.conflitos.push({ aresta: e, ids: [X.id, Y.id] });
                    }
                    continue;
                }
                ganho.set(Y.id, { g, eta, prof: gx.prof + (e.tipo === 'rigido' ? 0 : 1), via: e, de: X });
                fila.push(Y);
            }
        }
    }
    R.ganho = ganho;
    const saida = pecas.find((p) => p.saida && ganho.has(p.id))
        || [...ganho.entries()].map(([id, v]) => ({ p: porId.get(id), v }))
            .filter(({ p }) => p !== motor)
            .sort((x, y) => y.v.prof - x.v.prof || (tipo(y.p).eixo ? 1 : 0) - (tipo(x.p).eixo ? 1 : 0))[0]?.p;
    R.saida = saida || null;
    R.travado = R.conflitos.length > 0;

    /* ---- depuração ---- */
    R.diagnosticos = diagnosticos(pecas, R, { Q, porId, paralelos, coaxiais, caixaMundo, distLinha }, entrada);
    return R;
}

/* =================================================================== */

function diagnosticos(pecas, R, h, entrada) {
    const D = [];
    const add = (nivel, titulo, texto, ids = [], extra = {}) => D.push({ nivel, titulo, texto, ids, ...extra });
    const nome = (p) => `“${p.nome}”`;
    const rpm = Math.max(0, +entrada.rpm || 0), Tin = Math.max(0, +entrada.torque || 0); // N·m

    if (!pecas.length) { add('info', 'Conjunto vazio', 'Adicione peças ou carregue um modelo pronto.'); return D; }

    /* montagens */
    const montadas = new Set(R.montagens.map((m) => m.peca.id));
    pecas.filter((p) => ehRot(p) && !tipo(p).eixo).forEach((p) => {
        if (!montadas.has(p.id)) add('aviso', `${p.nome}: solta, sem eixo`, `${nome(p)} gira mas não está montada em nenhum eixo (o eixo precisa passar pelo centro dela, alinhado). Sem eixo ela não transmite torque nem fica no lugar.`, [p.id], { corrigir: { tipo: 'montar', mover: p.id } });
    });
    R.montagens.forEach((m) => {
        if (m.ajuste === 'apertado') add('erro', `${m.peca.nome}: furo menor que o eixo`, `Furo Ø${fmt(m.furo)} mm em eixo Ø${fmt(m.eixo.p.d)} mm: a peça não entra. Aumente o furo ou use um eixo mais fino.`, [m.peca.id, m.eixo.id]);
        else if (m.ajuste === 'folgado') add('aviso', `${m.peca.nome}: folga no eixo`, `Furo Ø${fmt(m.furo)} mm em eixo Ø${fmt(m.eixo.p.d)} mm. Precisa de bucha, chaveta ou parafuso de fixação para transmitir torque sem patinar.`, [m.peca.id, m.eixo.id]);
    });
    R.apoios.forEach((a) => {
        if (a.ajuste === 'apertado') add('erro', `${a.apoio.nome}: furo menor que o eixo`, `Furo Ø${fmt(a.furo)} mm para eixo Ø${fmt(a.eixo.p.d)} mm.`, [a.apoio.id, a.eixo.id]);
        else if (a.ajuste === 'folgado') add('aviso', `${a.apoio.nome}: furo maior que o eixo`, `Furo Ø${fmt(a.furo)} mm para eixo Ø${fmt(a.eixo.p.d)} mm: o eixo fica com jogo radial.`, [a.apoio.id, a.eixo.id]);
    });
    pecas.filter((p) => tipo(p).eixo).forEach((E) => {
        const carga = R.montagens.filter((m) => m.eixo === E);
        const n = R.apoios.filter((a) => a.eixo === E).length;
        if (!carga.length && !R.ganho.has(E.id)) return;
        if (n === 0) add('erro', `${E.nome}: sem mancal`, `O eixo ${nome(E)} não está apoiado em nenhum mancal ou rolamento coaxial. Ele precisa de apoios para girar sem cair.`, [E.id]);
        else if (n === 1) add('aviso', `${E.nome}: só um apoio`, `Com um único mancal o eixo fica em balanço e o mancal recebe momento fletor. O usual são dois apoios.`, [E.id]);
        else add('ok', `${E.nome}: apoiado em ${n} mancais`, 'Eixo com apoios coaxiais.', [E.id]);
    });

    /* engrenamentos, correias, cames, pistões */
    const rotulo = { reta: 'Engrenamento', cremalheira: 'Pinhão e cremalheira', semfim: 'Sem-fim e coroa', conica: 'Par cônico' };
    R.engrenamentos.forEach((o) => add(o.status, `${rotulo[o.tipo]}: ${o.a.nome} × ${o.b.nome}`, o.msg, o.ids, { corrigir: o.corrigir }));
    pecas.filter((p) => p.tipo === 'engrenagem' && Math.round(p.z) < 17).forEach((p) => add('aviso', `${p.nome}: z = ${Math.round(p.z)} < 17`, 'Com ângulo de pressão de 20°, pinhões com menos de 17 dentes sofrem interferência/rebaixo na raiz (undercut) se não forem corrigidos (deslocamento de perfil).', [p.id]));
    R.correias.forEach((o) => add(o.status, `${TIPOS[o.tipo].nome}: ${o.a?.nome || '?'} × ${o.b?.nome || '?'}`, o.msg, o.ids, { corrigir: o.corrigir }));
    R.cames.forEach((o) => add(o.status, `Came e seguidor: ${o.came.nome} × ${o.seg.nome}`, o.msg, o.ids, { corrigir: o.corrigir }));
    R.pistoes.forEach((o) => add(o.status, `Biela-manivela e pistão: ${o.bm.nome} × ${o.pistao.nome}`, o.msg, o.ids));
    pecas.filter((p) => p.tipo === 'seguidor' && !R.cames.some((c) => c.seg === p)).forEach((p) => add('aviso', `${p.nome}: sem came`, 'O seguidor não está apontado para o centro de nenhum came (eixo do seguidor perpendicular ao do came e passando pelo centro dele).', [p.id], { corrigir: { tipo: 'encostar', mover: p.id } }));
    pecas.filter((p) => p.tipo === 'pistao' && !R.pistoes.some((c) => c.pistao === p)).forEach((p) => add('info', `${p.nome}: sem biela`, 'O cilindro não está alinhado com a linha de deslizamento de nenhuma biela-manivela, então o pistão fica parado.', [p.id]));

    /* cinemática */
    R.conflitos.forEach((c) => {
        const e = c.aresta;
        add('erro', `Mecanismo travado: ${e.a.nome} × ${e.b.nome}`, 'Há um ciclo de transmissão com relações incompatíveis (por exemplo, três engrenagens engrenadas em triângulo, ou dois caminhos que pedem velocidades diferentes para a mesma peça). Nada gira.', c.ids);
    });
    R.engrenamentos.filter((o) => o.tipo === 'semfim' && o.liga).forEach((o) => {
        const gw = R.ganho.get(o.a.id), gk = R.ganho.get(o.b.id);
        const motorNaCoroa = gk && gw && gk.prof < gw.prof;
        if (o.etaVolta <= 0) {
            if (motorNaCoroa) add('erro', `${o.b.nome} não consegue acionar ${o.a.nome}`, `O sem-fim é autotravante (γ = ${fmt(THREE.MathUtils.radToDeg(o.gama), 1)}° menor que o ângulo de atrito ≈ ${fmt(THREE.MathUtils.radToDeg(Math.atan(MU_SEMFIM)), 1)}°): a coroa não aciona o sem-fim. Coloque a entrada no sem-fim.`, o.ids);
            else add('info', `${o.a.nome}: autotravante`, 'Com esse ângulo de avanço a coroa não consegue girar o sem-fim de volta: útil para segurar carga (guinchos, elevadores), ao custo de rendimento baixo.', o.ids);
        }
    });

    /* entrada e saída */
    const M = R.motor, S = R.saida;
    let transm = null;
    if (M && S && !R.travado) {
        const gs = R.ganho.get(S.id);
        const linear = TIPOS[S.tipo].cin !== 'rot';
        const iTot = linear ? null : 1 / Math.abs(gs.g);
        const w = rpm * Math.PI / 30;
        const linhas = [];
        // estágios no caminho até a saída
        const caminho = [];
        let cur = S;
        while (cur && R.ganho.get(cur.id)?.via) { const v = R.ganho.get(cur.id); caminho.unshift(v.via); cur = v.de; }
        caminho.filter((e) => e.tipo !== 'rigido').forEach((e) => {
            const ga = R.ganho.get(e.a.id), gb = R.ganho.get(e.b.id);
            const [x, y] = ga.prof <= gb.prof ? [e.a, e.b] : [e.b, e.a];
            const gx = R.ganho.get(x.id).g, gy = R.ganho.get(y.id).g;
            const nomeT = { reta: 'engrenagens', conica: 'cônicas', semfim: 'sem-fim', cremalheira: 'pinhão-cremalheira', correia: 'correia', corrente: 'corrente' }[e.tipo];
            const eta = x === e.a ? e.etaAB : e.etaBA;
            linhas.push(TIPOS[y.tipo].cin === 'rot'
                ? `${x.nome} → ${y.nome} (${nomeT}): i = ${fmt(Math.abs(gx / gy), 3)}, η ≈ ${fmt(eta * 100, 0)}%`
                : `${x.nome} → ${y.nome} (${nomeT}): ${fmt(Math.abs(gy / gx) * 2 * Math.PI, 2)} mm por volta, η ≈ ${fmt(eta * 100, 0)}%`);
        });
        const qm = h.Q.get(M.id), qs = h.Q.get(S.id);
        let sentido = '';
        if (!linear) {
            const par = Math.abs(qm.az.dot(qs.az)) > PAR;
            sentido = par ? ((gs.g * qm.az.dot(qs.az)) > 0 ? 'mesmo sentido da entrada' : 'sentido oposto ao da entrada') : 'eixo de saída não paralelo ao de entrada';
        }
        let texto;
        if (linear) {
            const v = w * Math.abs(gs.g); // mm/s
            const F = Tin * 1000 * gs.eta / Math.abs(gs.g);
            texto = `Entrada ${nome(M)}: ${fmt(rpm, 0)} rpm, ${fmt(Tin, 2)} N·m. Saída ${nome(S)} (translação): ${fmt(Math.abs(gs.g) * 2 * Math.PI, 2)} mm por volta da entrada, v = ${fmt(v, 1)} mm/s, força ≈ ${fmt(F, 0)} N (η total ≈ ${fmt(gs.eta * 100, 0)}%).`;
        } else {
            const nOut = rpm * Math.abs(gs.g), Tout = Tin * gs.eta / Math.abs(gs.g);
            texto = `Entrada ${nome(M)}: ${fmt(rpm, 0)} rpm, ${fmt(Tin, 2)} N·m (${fmt(Tin * w, 1)} W). Saída ${nome(S)}: ${fmt(nOut, 2)} rpm, ${fmt(Tout, 2)} N·m, ${sentido}. Relação total i = ${fmt(iTot, 3)} (${Math.abs(iTot - 1) < 1e-4 ? 'transmissão direta' : iTot > 1 ? 'redução' : 'multiplicação'}), rendimento ≈ ${fmt(gs.eta * 100, 1)}%.`;
            transm = { iTot, nOut, Tout };
        }
        add('info', 'Transmissão: entrada → saída', texto, [M.id, S.id], { linhas });
    R.pistoes.forEach((o) => { const g = R.ganho.get(o.bm.id); if (!g || R.travado) return; const n = rpm * Math.abs(g.g), s = 2 * o.bm.p.r; add('info', `Pistão: ${o.pistao.nome}`, `Curso ${fmt(s)} mm a ${fmt(n, 0)} rpm: velocidade média do pistão 2·s·n/60 = ${fmt(2 * s * n / 60000, 2)} m/s; máxima ≈ ω·r·(1 + λ) = ${fmt(n * Math.PI / 30 * o.bm.p.r * (1 + o.bm.p.r / Math.max(o.bm.p.L, o.bm.p.r * 1.6)) / 1000, 2)} m/s.`, o.ids); });
    R.cames.filter((o) => o.liga).forEach((o) => { const g = R.ganho.get(o.came.id); if (!g || R.travado) return; const n = rpm * Math.abs(g.g); add('info', `Seguidor: ${o.seg.nome}`, `Sobe e desce ${fmt(o.came.p.h)} mm ${fmt(n, 0)} vezes por minuto (uma por volta do came).`, o.ids); });
    } else if (M && !S) {
        add('info', 'Transmissão', `A entrada ${nome(M)} não aciona nenhuma outra peça. Monte engrenagens/polias no eixo e engrene-as para formar um trem.`, [M.id]);
    } else if (!M) {
        add('info', 'Transmissão', 'Nenhuma peça girante para servir de entrada (eixo, engrenagem, polia…).');
    }

    /* resistência: eixos em torção */
    pecas.filter((p) => tipo(p).eixo && R.ganho.has(p.id)).forEach((E) => {
        if (!Tin) return;
        const g = R.ganho.get(E.id);
        const T = Tin * 1000 * g.eta / Math.abs(g.g); // N·mm
        const tau = 16 * T / (Math.PI * E.p.d ** 3);
        const mat = MATERIAIS[E.mat] || MATERIAIS.aco;
        const Ssy = 0.577 * mat.Sy;
        const n = Ssy / tau;
        const nivel = n >= 2 ? 'ok' : n >= 1 ? 'aviso' : 'erro';
        add(nivel, `${E.nome}: torção (n = ${fmt(n, 2)})`,
            `T = ${fmt(T / 1000, 2)} N·m, τ = 16T/(πd³) = ${fmt(tau, 1)} MPa; limite ao cisalhamento Ssy ≈ 0,577·Sy = ${fmt(Ssy, 0)} MPa (${mat.nome}). Coeficiente de segurança n = ${fmt(n, 2)}${nivel === 'ok' ? '.' : nivel === 'aviso' ? ': baixo para eixo (use n ≥ 2), aumente o diâmetro.' : ': o eixo escoa por torção. Aumente o diâmetro ou troque o material.'} Só torção estática; flexão e fadiga não estão incluídas (ver Shigley/Budynas, projeto de eixos).`, [E.id]);
    });
    /* resistência: vigas biapoiadas */
    pecas.filter((p) => p.tipo === 'viga').forEach((V) => {
        const s = secaoViga(V.p);
        const mat = MATERIAIS[V.mat] || MATERIAIS.aco;
        const Mmax = V.p.P * V.p.L / 4;
        const sigma = Mmax * s.c / s.I;
        const n = sigma > 0 ? mat.Sy / sigma : Infinity;
        const flecha = V.p.P * V.p.L ** 3 / (48 * mat.E * s.I);
        let nivel = n >= 2 ? 'ok' : n >= 1 ? 'aviso' : 'erro';
        const flechaAlta = flecha > V.p.L / 360;
        if (nivel === 'ok' && flechaAlta) nivel = 'aviso';
        add(nivel, `${V.nome}: flexão (n = ${n === Infinity ? '∞' : fmt(n, 2)})`,
            `Biapoiada, vão ${fmt(V.p.L)} mm, carga ${fmt(V.p.P, 0)} N no meio: M = PL/4 = ${fmt(Mmax / 1000, 1)} N·m, I = ${fmt(s.I / 1e4, 2)} cm⁴, c = ${fmt(s.c, 1)} mm → σ = Mc/I = ${fmt(sigma, 1)} MPa contra Sy = ${fmt(mat.Sy, 0)} MPa. Flecha PL³/(48EI) = ${fmt(flecha, 2)} mm${flechaAlta ? ` (acima de L/360 = ${fmt(V.p.L / 360, 2)} mm)` : ''}.`, [V.id]);
    });
    /* molas */
    pecas.filter((p) => p.tipo === 'mola').forEach((m) => {
        const { k, C } = propsMola(m.p, m.mat);
        const ok = C >= 4 && C <= 12;
        add(ok ? 'ok' : 'aviso', `${m.nome}: k = ${fmt(k, 2)} N/mm`, `Índice da mola C = D/d = ${fmt(C, 1)}${ok ? ' (faixa usual 4 a 12).' : C < 4 ? ': difícil de enrolar e com tensões altas (use C ≥ 4).' : ': mola tende a flambar/embaraçar (use C ≤ 12).'}`, [m.id]);
    });

    /* interferências */
    const relac = new Set();
    const par = (a, b) => (a < b ? a + ':' + b : b + ':' + a);
    R.montagens.forEach((m) => relac.add(par(m.eixo.id, m.peca.id)));
    R.apoios.forEach((m) => relac.add(par(m.eixo.id, m.apoio.id)));
    R.engrenamentos.forEach((o) => relac.add(par(o.a.id, o.b.id)));
    R.correias.forEach((o) => { if (o.a && o.b) relac.add(par(o.a.id, o.b.id)); });
    R.cames.forEach((o) => relac.add(par(o.came.id, o.seg.id)));
    R.pistoes.forEach((o) => relac.add(par(o.bm.id, o.pistao.id)));
    const passantes = new Set(['eixo', 'pino', 'tubo', 'mancal', 'rolamento', 'acoplamento']);
    const colisoes = [];
    const lista = pecas.filter((p) => tipo(p).cin !== 'conector' && !tipo(p).fixador);
    for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
        const A = lista[i], B = lista[j];
        if (relac.has(par(A.id, B.id))) continue;
        if (h.coaxiais(A, B) && (passantes.has(A.tipo) || passantes.has(B.tipo))) continue;
        if (atravessaFuro(A, B, h) || atravessaFuro(B, A, h)) continue;
        const pen = penetracao(A, B, h, R);
        if (pen > 1) colisoes.push({ A, B, pen });
    }
    colisoes.sort((x, y) => y.pen - x.pen).slice(0, 10).forEach(({ A, B, pen }) =>
        add('erro', `Interferência: ${A.nome} × ${B.nome}`, `As duas peças ocupam o mesmo espaço (≈ ${fmt(pen, 1)} mm de sobreposição, pelas caixas/cilindros envolventes). Afaste uma delas.`, [A.id, B.id]));
    if (colisoes.length > 10) add('erro', `Mais ${colisoes.length - 10} interferências`, 'Resolva as primeiras e depure de novo.');

    /* apoio (peças flutuando) */
    const apoiadas = new Set();
    const caixas = R.caixa;
    const fila = [];
    pecas.forEach((p) => {
        if (tipo(p).cin === 'conector') { apoiadas.add(p.id); return; }
        const b = caixas.get(p.id);
        if (b.min.y < -0.6) add('aviso', `${p.nome}: abaixo do piso`, `A peça atravessa o piso em ${fmt(-b.min.y, 1)} mm. Use “Pousar no chão”.`, [p.id], { corrigir: { tipo: 'pousar', mover: p.id } });
        if (b.min.y <= 0.6) { apoiadas.add(p.id); fila.push(p); }
    });
    const vizinhos = (p) => {
        const out = [];
        const b = caixas.get(p.id).clone().expandByScalar(0.6);
        pecas.forEach((x) => { if (x !== p && tipo(x).cin !== 'conector' && b.intersectsBox(caixas.get(x.id))) out.push(x); });
        relac.forEach((k) => { const [a, c] = k.split(':').map(Number); if (a === p.id) out.push(h.porId.get(c)); if (c === p.id) out.push(h.porId.get(a)); });
        return out;
    };
    while (fila.length) {
        const p = fila.shift();
        vizinhos(p).forEach((x) => { if (x && !apoiadas.has(x.id)) { apoiadas.add(x.id); fila.push(x); } });
    }
    const soltas = pecas.filter((p) => !apoiadas.has(p.id));
    if (soltas.length) add('aviso', soltas.length === 1 ? `${soltas[0].nome}: flutuando` : `${soltas.length} peças flutuando`, `Sem contato com o piso nem com outra peça apoiada: ${soltas.map((p) => p.nome).join(', ')}. Na vida real cairiam. Encoste-as num suporte ou use “Pousar no chão”.`, soltas.map((p) => p.id), soltas.length === 1 ? { corrigir: { tipo: 'pousar', mover: soltas[0].id } } : {});
    else add('ok', 'Todas as peças têm apoio', 'Cada peça encosta no piso ou numa peça apoiada.', []);

    /* veredito */
    const erros = D.filter((d) => d.nivel === 'erro'), avisos = D.filter((d) => d.nivel === 'aviso');
    let veredito;
    if (erros.length) veredito = { nivel: 'erro', texto: 'Não funciona porque: ' + erros.slice(0, 4).map((e) => e.titulo.charAt(0).toLowerCase() + e.titulo.slice(1)).join('; ') + (erros.length > 4 ? `; e mais ${erros.length - 4} problema(s)` : '') + '.' };
    else if (avisos.length) veredito = { nivel: 'aviso', texto: `Funciona, com ${avisos.length} ressalva(s): ` + avisos.slice(0, 3).map((e) => e.titulo).join('; ') + (avisos.length > 3 ? '…' : '.') };
    else veredito = { nivel: 'ok', texto: 'Funciona como esperado' + (transm ? `: i = ${fmt(transm.iTot, 3)}, saída a ${fmt(transm.nOut, 1)} rpm e ${fmt(transm.Tout, 2)} N·m.` : '.') };
    D.veredito = veredito;
    return D;
}

/** eixo/pino/parafuso B passando por um furo da chapa A (eixo perpendicular à chapa e dentro do furo) */
function atravessaFuro(A, B, h) {
    if (A.tipo !== 'chapa') return false;
    const qa = h.Q.get(A.id), qb = h.Q.get(B.id);
    if (Math.abs(qa.az.dot(qb.az)) < PAR) return false;
    const rB = TIPOS[B.tipo].cil ? TIPOS[B.tipo].cil(B.p).r : null;
    if (rB == null) return false;
    return TIPOS.chapa.furosLocais(A.p).some((x) => {
        const c = qa.c.clone().add(qa.ax.clone().multiplyScalar(x));
        return h.distLinha(c, qb) + rB <= A.p.d / 2 + 0.3;
    });
}

function caixaCil(q, c) {
    const a = q.az, mid = q.c.clone().add(a.clone().multiplyScalar((c.z0 + c.z1) / 2));
    const hh = (c.z1 - c.z0) / 2;
    const e = new THREE.Vector3(
        Math.abs(a.x) * hh + c.r * Math.sqrt(Math.max(0, 1 - a.x * a.x)),
        Math.abs(a.y) * hh + c.r * Math.sqrt(Math.max(0, 1 - a.y * a.y)),
        Math.abs(a.z) * hh + c.r * Math.sqrt(Math.max(0, 1 - a.z * a.z)));
    return new THREE.Box3(mid.clone().sub(e), mid.clone().add(e));
}

function penetracao(A, B, h, R) {
    const qa = h.Q.get(A.id), qb = h.Q.get(B.id);
    const ca = TIPOS[A.tipo].cil?.(A.p), cb = TIPOS[B.tipo].cil?.(B.p);
    if (ca && cb && h.paralelos(A, B)) {
        const dr = h.distLinha(qb.c, qa);
        const s = Math.sign(qa.az.dot(qb.az)) || 1;
        const off = qb.c.clone().sub(qa.c).dot(qa.az);
        const b0 = off + s * cb.z0, b1 = off + s * cb.z1;
        const ov = Math.min(ca.z1, Math.max(b0, b1)) - Math.max(ca.z0, Math.min(b0, b1));
        const rad = ca.r + cb.r - dr;
        // peça dentro do furo de outra (ex.: eixo dentro de tubo)
        const furoA = TIPOS[A.tipo].furo?.(A.p) || 0, furoB = TIPOS[B.tipo].furo?.(B.p) || 0;
        if (dr + cb.r <= furoA / 2 + 0.3 || dr + ca.r <= furoB / 2 + 0.3) return 0;
        return Math.min(ov, rad);
    }
    const ba = ca ? caixaCil(qa, ca) : R.caixa.get(A.id);
    const bb = cb ? caixaCil(qb, cb) : R.caixa.get(B.id);
    const ov = new THREE.Vector3(
        Math.min(ba.max.x, bb.max.x) - Math.max(ba.min.x, bb.min.x),
        Math.min(ba.max.y, bb.max.y) - Math.max(ba.min.y, bb.min.y),
        Math.min(ba.max.z, bb.max.z) - Math.max(ba.min.z, bb.min.z));
    return Math.min(ov.x, ov.y, ov.z);
}

/** Movimento dependente: deslocamento do seguidor (mm) para o ângulo do came. */
export function deslocSeguidor(o, thCame) {
    return camRaio(o.came.p, o.phiF - thCame) - o.dist;
}
export { passoRoda };
