/*
 * Ferramentas de geometria do atlas de medicina (sem dependências além do three).
 * Tubos de raio variável ao longo de curvas Catmull-Rom, esferas deformadas, placas curvas,
 * divisão de uma malha em partes, espelhamento e mescla de geometrias.
 */
import * as THREE from 'three';

export const V3 = (p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]));
const Y = new THREE.Vector3(0, 1, 0);

export function curva(pontos) {
    return new THREE.CatmullRomCurve3(pontos.map(V3), false, 'centripetal');
}

/** Interpola uma lista de números distribuídos uniformemente em t ∈ [0, 1] (Catmull-Rom). */
export function valorEm(v, t) {
    if (v.length === 1) return v[0];
    const n = v.length - 1;
    const f = Math.min(Math.max(t, 0), 1) * n;
    const i = Math.min(Math.floor(f), n - 1);
    const u = f - i;
    const p0 = v[Math.max(i - 1, 0)], p1 = v[i], p2 = v[i + 1], p3 = v[Math.min(i + 2, n)];
    return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
}

/**
 * Tubo de raio variável ao longo de uma curva.
 * raios: lista (uniforme em t) ou função t → raio. achat: [escala na direção de ref, escala perpendicular] ou função t → [a, b].
 * mod(t, ângulo) multiplica o raio (haustros, anéis da traqueia...). t0/t1 recortam um trecho da curva.
 */
export function tuboVar(pontos, raios, { seg = 32, lados = 12, achat = [1, 1], ref = [0, 0, 1], t0 = 0, t1 = 1, tampas = true, mod = null } = {}) {
    const c = pontos.getPoint ? pontos : curva(pontos);
    const raio = typeof raios === 'function' ? raios : typeof raios === 'number' ? () => raios : (t) => valorEm(raios, t);
    const R = V3(ref).normalize();
    const pos = [];
    const idx = [];
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3();
    let nAnt = null;
    for (let i = 0; i <= seg; i++) {
        const t = t0 + (t1 - t0) * (i / seg);
        c.getPoint(t, P);
        c.getTangent(Math.min(Math.max(t, 0.0005), 0.9995), T);
        N.copy(R).addScaledVector(T, -R.dot(T));
        if (N.lengthSq() < 0.04 && nAnt) N.copy(nAnt).addScaledVector(T, -nAnt.dot(T));
        if (N.lengthSq() < 1e-8) N.set(1, 0, 0).addScaledVector(T, -T.x);
        N.normalize();
        B.crossVectors(T, N).normalize();
        nAnt = N.clone();
        const r = Math.max(raio(t), 0.00005);
        const [an, ab] = typeof achat === 'function' ? achat(t) : achat;
        for (let k = 0; k < lados; k++) {
            const a = (k / lados) * Math.PI * 2;
            const rr = mod ? r * mod(t, a) : r;
            const ca = Math.cos(a) * rr * an, sa = Math.sin(a) * rr * ab;
            pos.push(P.x + ca * N.x + sa * B.x, P.y + ca * N.y + sa * B.y, P.z + ca * N.z + sa * B.z);
        }
    }
    for (let i = 0; i < seg; i++) {
        for (let k = 0; k < lados; k++) {
            const a = i * lados + k, b = i * lados + ((k + 1) % lados), cc = (i + 1) * lados + k, d = (i + 1) * lados + ((k + 1) % lados);
            idx.push(a, b, cc, b, d, cc);
        }
    }
    if (tampas) {
        for (const [anel, fim] of [[0, false], [seg, true]]) {
            const base = pos.length / 3;
            c.getPoint(fim ? t1 : t0, P);
            for (let k = 0; k < lados; k++) {
                const j = (anel * lados + k) * 3;
                pos.push(pos[j], pos[j + 1], pos[j + 2]);
            }
            const centro = pos.length / 3;
            pos.push(P.x, P.y, P.z);
            for (let k = 0; k < lados; k++) {
                const a = base + k, b = base + ((k + 1) % lados);
                if (fim) idx.push(centro, a, b); else idx.push(centro, b, a);
            }
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
}

/** Fuso muscular (ou feixe) entre a e b, passando por pontos intermediários opcionais. */
export function fuso(pontos, r, { achat = [1, 1], ref = [0, 0, 1], pico = 0.5, ponta = 0.12, lados = 10, seg = 22 } = {}) {
    const f = (t) => {
        const u = t < pico ? t / pico : (1 - t) / (1 - pico);
        return r * (ponta + (1 - ponta) * Math.pow(Math.sin(Math.min(u, 1) * Math.PI / 2), 0.8));
    };
    return tuboVar(pontos, f, { achat, ref, lados, seg });
}

/** Leque de fusos: cada fibra vai de um ponto da linha de origem até um ponto da linha de inserção. */
export function leque(origens, insercoes, n, r, { bojo = [0, 0, 0], achat = [0.45, 1], ref = [0, 0, 1], pico = 0.5, ponta = 0.15 } = {}) {
    const co = curva(origens), ci = insercoes.length > 1 ? curva(insercoes) : null;
    const gs = [];
    const bj = V3(bojo);
    for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const a = co.getPoint(t);
        const b = ci ? ci.getPoint(t) : V3(insercoes[0]);
        const m = a.clone().lerp(b, 0.5).add(bj);
        gs.push(fuso([a, m, b], r, { achat, ref: typeof ref === 'function' ? ref(t) : ref, pico, ponta }));
    }
    return gs;
}

/** Esfera deformada: def(p, v) altera p (já escalado pelos raios) com base na direção unitária v. */
export function esferaDef(c, raios, def = null, w = 32, h = 24, quat = null) {
    const g = new THREE.SphereGeometry(1, w, h);
    const p = g.attributes.position;
    const v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        q.set(v.x * raios[0], v.y * raios[1], v.z * raios[2]);
        if (def) def(q, v);
        p.setXYZ(i, q.x, q.y, q.z);
    }
    g.deleteAttribute('uv');
    if (quat) g.applyQuaternion(quat);
    g.translate(c[0], c[1], c[2]);
    return suavizar(g);
}

export function elipsoide(c, raios, w = 18, h = 12, quat = null) {
    const g = new THREE.SphereGeometry(1, w, h);
    g.deleteAttribute('uv');
    g.scale(raios[0], raios[1], raios[2]);
    if (quat) g.applyQuaternion(quat);
    g.translate(c[0], c[1], c[2]);
    return g;
}

/** Quaternion que leva o eixo y para a direção d. */
export function eixoY(d) {
    return new THREE.Quaternion().setFromUnitVectors(Y, V3(d).normalize());
}

/** Cápsula/cilindro arredondado entre dois pontos. */
export function bastao(a, b, r, lados = 10) {
    const A = V3(a), B = V3(b);
    const d = B.clone().sub(A);
    const g = new THREE.CapsuleGeometry(r, Math.max(d.length() - 2 * r, 0.0001), 4, lados);
    g.deleteAttribute('uv');
    g.applyQuaternion(eixoY(d));
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    return g;
}

export function anel(c, normal, r, tubo, seg = 28) {
    const g = new THREE.TorusGeometry(r, tubo, 8, seg);
    g.deleteAttribute('uv');
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), V3(normal).normalize()));
    g.translate(c[0], c[1], c[2]);
    return g;
}

/** Placa (Shape em u,v) extrudada e dobrada no espaço: mapa(u, v, w) → [x, y, z]. */
export function placa(contorno, espessura, mapa, { bisel = 0.0015, curvas = 6 } = {}) {
    const s = new THREE.Shape(contorno.map(([u, v]) => new THREE.Vector2(u, v)));
    const g = new THREE.ExtrudeGeometry(s, { depth: espessura, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 2, curveSegments: curvas });
    g.deleteAttribute('uv');
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const [x, y, z] = mapa(p.getX(i), p.getY(i), p.getZ(i) - espessura / 2);
        p.setXYZ(i, x, y, z);
    }
    return suavizar(g);
}

/** Recalcula normais e funde as normais de vértices na mesma posição (costuras de esferas e tornos). */
export function suavizar(g) {
    g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal;
    const mapa = new Map();
    for (let i = 0; i < p.count; i++) {
        const k = Math.round(p.getX(i) * 2e4) + ',' + Math.round(p.getY(i) * 2e4) + ',' + Math.round(p.getZ(i) * 2e4);
        const l = mapa.get(k);
        if (l) l.push(i); else mapa.set(k, [i]);
    }
    const s = new THREE.Vector3();
    for (const l of mapa.values()) {
        if (l.length < 2) continue;
        s.set(0, 0, 0);
        for (const i of l) s.x += n.getX(i), s.y += n.getY(i), s.z += n.getZ(i);
        s.normalize();
        for (const i of l) n.setXYZ(i, s.x, s.y, s.z);
    }
    return g;
}

/** Separa os triângulos de uma geometria em grupos: chave(centroide) → nome do grupo (ou null para descartar). */
export function dividir(g, chave, { encolher = 0 } = {}) {
    const ng = g.index ? g.toNonIndexed() : g;
    const p = ng.attributes.position.array, n = ng.attributes.normal.array;
    const grupos = {};
    const c = new THREE.Vector3();
    for (let i = 0; i < p.length; i += 9) {
        c.set((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3);
        const k = chave(c);
        if (k == null) continue;
        (grupos[k] ||= { p: [], n: [] });
        for (let j = 0; j < 9; j++) { grupos[k].p.push(p[i + j]); grupos[k].n.push(n[i + j]); }
    }
    const saida = {};
    for (const [k, v] of Object.entries(grupos)) {
        const b = new THREE.BufferGeometry();
        b.setAttribute('position', new THREE.Float32BufferAttribute(v.p, 3));
        b.setAttribute('normal', new THREE.Float32BufferAttribute(v.n, 3));
        if (encolher) {
            b.computeBoundingSphere();
            const ctr = b.boundingSphere.center;
            const a = b.attributes.position;
            for (let i = 0; i < a.count; i++) {
                a.setXYZ(i, ctr.x + (a.getX(i) - ctr.x) * (1 - encolher), ctr.y + (a.getY(i) - ctr.y) * (1 - encolher), ctr.z + (a.getZ(i) - ctr.z) * (1 - encolher));
            }
        }
        saida[k] = b;
    }
    return saida;
}

/** Cópia espelhada em x, com a ordem dos triângulos invertida para as faces continuarem para fora. */
export function espelhar(g) {
    const m = g.clone();
    m.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
    if (m.index) {
        const a = m.index.array;
        for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
    } else {
        for (const nome of ['position', 'normal']) {
            const a = m.attributes[nome].array;
            for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
        }
    }
    return m;
}

/** Junta várias geometrias (indexadas ou não) em uma só, indexada, só com posição e normal. */
export function mesclar(gs) {
    gs = gs.flat().filter(Boolean);
    let nv = 0, ni = 0;
    for (const g of gs) {
        if (!g.attributes.normal) g.computeVertexNormals();
        nv += g.attributes.position.count;
        ni += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let ov = 0, oi = 0;
    for (const g of gs) {
        const c = g.attributes.position.count;
        pos.set(g.attributes.position.array.subarray(0, c * 3), ov * 3);
        nor.set(g.attributes.normal.array.subarray(0, c * 3), ov * 3);
        if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[oi++] = a[i] + ov; }
        else for (let i = 0; i < c; i++) idx[oi++] = i + ov;
        ov += c;
    }
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    m.setIndex(new THREE.BufferAttribute(idx, 1));
    m.computeBoundingSphere();
    m.computeBoundingBox();
    return m;
}

/** Gerador pseudoaleatório determinístico (para capilares e dobras sempre iguais). */
export function aleatorio(semente = 1) {
    let s = semente >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
