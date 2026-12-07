/*
 * Laboratório de Engenharia Mecânica: bancada 3D de mecanismos.
 * Unidades em milímetros. Peças de revolução têm o eixo no Z local.
 * Módulos: engenharia-pecas.js (catálogo/geometria), engenharia-analise.js (relações, cinemática, depuração),
 * engenharia-mecanismos.js (modelos prontos).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { TransformControls } from '../vendor/three/TransformControls.js';
import {
    iniciarLab, aviso, baixar, marcarAlterado, nomeProjeto, menuContexto, pedirTexto, pedirCor, pedirDetalhes,
    mostrarFicha, fecharFicha, somenteLeitura, zoomSuave, PALETA, modoPreencher,
} from 'lab-comum';
import { MATERIAIS, CATEGORIAS, TIPOS, quadro, massaG, fmtMassa, fmt, propriedades } from './engenharia-pecas.js';
import { analisar, deslocSeguidor } from './engenharia-analise.js';
import { MECANISMOS } from './engenharia-mecanismos.js';
import { alvoPeca } from './engenharia-preencher.js';

const V3 = THREE.Vector3;
const rad = THREE.MathUtils.degToRad, deg = THREE.MathUtils.radToDeg;
const r2 = (v) => Math.round(v * 100) / 100;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = (id) => document.getElementById(id);

/* ---------------- cena ---------------- */
const palco = el('palco');
const camadaRotulos = el('eng-rotulos');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio((window.artificeDPR || 1));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
palco.prepend(renderer.domElement);
const tela = renderer.domElement;

const cena = new THREE.Scene();
cena.background = new THREE.Color(0x0a0c12);
cena.fog = new THREE.Fog(0x0a0c12, 1800, 4500);
(() => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const amb = new THREE.Scene();
    amb.background = new THREE.Color(0x151a26);
    const luz = (cor, x, y, z, sx, sy) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), new THREE.MeshBasicMaterial({ color: cor, side: THREE.DoubleSide }));
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        amb.add(m);
    };
    luz(0xffffff, 0, 8, 0, 10, 10);
    luz(0xffd8a8, 8, 2, 4, 4, 6);
    luz(0x9fb8ff, -8, 3, -3, 5, 6);
    luz(0x404860, 0, -6, 0, 20, 20);
    cena.environment = pmrem.fromScene(amb, 0.04).texture;
})();

const camera = new THREE.PerspectiveCamera(40, 1, 1, 20000);
camera.position.set(260, 230, 340);
const controles = new OrbitControls(camera, tela);
controles.target.set(30, 70, 0);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: null };
zoomSuave(controles, camera, { min: 40, max: 4000 });

cena.add(new THREE.HemisphereLight(0xcfd8ff, 0x1a1d26, 0.55));
const sol = new THREE.DirectionalLight(0xffffff, 1.6);
sol.position.set(300, 500, 250);
cena.add(sol);
const contraluz = new THREE.DirectionalLight(0x8fb3ff, 0.5);
contraluz.position.set(-300, 200, -300);
cena.add(contraluz);
const gradeFina = new THREE.GridHelper(1000, 100, 0x1b2030, 0x151926);
const gradeForte = new THREE.GridHelper(1000, 10, 0x2c3550, 0x2c3550);
gradeForte.position.y = 0.05;
cena.add(gradeFina, gradeForte, new THREE.AxesHelper(60));

const raizPecas = new THREE.Group();
cena.add(raizPecas);
const caixaSelecao = new THREE.Box3Helper(new THREE.Box3(), 0xffb547);
caixaSelecao.visible = false;
cena.add(caixaSelecao);

const pivo = new THREE.Object3D();
cena.add(pivo);
const gizmo = new TransformControls(camera, tela);
gizmo.setSize(0.8);
cena.add(gizmo);

/* ---------------- estado ---------------- */
let pecas = [];              // {id, tipo, nome, mat, p, pos, rot, cor?, det?, motor?, saida?, liga?}
const grupos = new Map();    // id → THREE.Group
let sel = new Set();
let proximoId = 1;
let explodir = 0;
let animar = false, tempo = 0, theta = 0, velVis = 15;
let grade = 5;
let modoGizmo = 'translate';
let analiseCache = null, sujo = true;
let destaque = new Set(), destaqueAte = 0;
let prancheta = null;
let depuracaoAtiva = false;
const entrada = { rpm: 1750, torque: 5 };
const pilhaDesfazer = [], pilhaRefazer = [];

const porId = (id) => pecas.find((p) => p.id === id) || null;
const tipoDe = (p) => TIPOS[p.tipo];
const ehConector = (p) => tipoDe(p).cin === 'conector';
const snap = (v) => Math.round(v / grade) * grade;
const selecionadas = () => pecas.filter((p) => sel.has(p.id));
const moveis = () => selecionadas().filter((p) => !ehConector(p));

/* ---------------- construção das peças ---------------- */
function materialPeca(peca, chaveMat = null) {
    const m = MATERIAIS[chaveMat || peca.mat] || MATERIAIS.aco;
    const cor = peca.cor && !chaveMat ? new THREE.Color(peca.cor) : new THREE.Color(m.cor);
    return new THREE.MeshStandardMaterial({ color: cor, metalness: m.metal, roughness: m.rug, envMapIntensity: 1.1, side: THREE.DoubleSide });
}

function descartar(grupo) {
    grupo.traverse((o) => {
        if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); }
    });
}

function reconstruirPeca(peca) {
    const antigo = grupos.get(peca.id);
    if (antigo) { raizPecas.remove(antigo); descartar(antigo); }
    const t = tipoDe(peca);
    const g = new THREE.Group();
    if (t.cin === 'conector') {
        construirConector(peca, g);
    } else {
        const r = t.construir(peca.p);
        const sub = { fixo: g };
        const matBase = materialPeca(peca);
        const mats = [matBase];
        r.partes.forEach((pt) => {
            let alvo = sub[pt.grupo];
            if (!alvo) { alvo = sub[pt.grupo] = new THREE.Group(); g.add(alvo); }
            let mat = matBase;
            if (pt.mat || pt.transparente) {
                mat = pt.mat ? materialPeca(peca, pt.mat) : materialPeca(peca);
                if (pt.transparente) { mat.transparent = true; mat.opacity = 0.32; mat.depthWrite = false; }
                mats.push(mat);
            }
            const mesh = new THREE.Mesh(pt.geo, mat);
            mesh.userData.pecaId = peca.id;
            alvo.add(mesh);
        });
        if (t.animar) t.animar(sub, peca.p, 0);
        g.updateMatrixWorld(true);
        const locBox = new THREE.Box3().setFromObject(g);
        g.userData = { pecaId: peca.id, volume: r.volume, descricao: r.descricao, sub, mats, extras: r, locBox };
    }
    raizPecas.add(g);
    grupos.set(peca.id, g);
    posicionar(peca);
}

/* correias e correntes: caminho fechado tangente às duas rodas, no plano da primeira */
function caminhoCorreia(r1, r2, d) {
    const phi = Math.acos(THREE.MathUtils.clamp((r1 - r2) / d, -1, 1));
    const L1 = r1 * (2 * Math.PI - 2 * phi), Lr = Math.sqrt(Math.max(d * d - (r1 - r2) ** 2, 0)), L2 = r2 * 2 * phi;
    const total = L1 + Lr + L2 + Lr;
    const c = Math.cos(phi), s = Math.sin(phi);
    const reta = (ax, ay, bx, by, u) => { const L = Math.hypot(bx - ax, by - ay) || 1; return [ax + (bx - ax) * u, ay + (by - ay) * u, (bx - ax) / L, (by - ay) / L]; };
    const ponto = (t) => {
        t = ((t % total) + total) % total;
        if (t < L1) { const a = phi + t / r1; return [r1 * Math.cos(a), r1 * Math.sin(a), -Math.sin(a), Math.cos(a)]; }
        t -= L1;
        if (t < Lr) return reta(r1 * c, -r1 * s, d + r2 * c, -r2 * s, t / Lr);
        t -= Lr;
        if (t < L2) { const a = -phi + t / r2; return [d + r2 * Math.cos(a), r2 * Math.sin(a), -Math.sin(a), Math.cos(a)]; }
        t -= L2;
        return reta(d + r2 * c, r2 * s, r1 * c, r1 * s, t / Lr);
    };
    return { total, ponto };
}

function construirConector(peca, g) {
    const [A, B] = (peca.liga || []).map(porId);
    const vazio = (txt) => { g.userData = { pecaId: peca.id, volume: 0, descricao: txt, mats: [], locBox: new THREE.Box3(), sub: null }; };
    if (!A || !B || !grupos.get(A.id) || !grupos.get(B.id) || !tipoDe(A).raio || !tipoDe(B).raio) return vazio('desligada');
    const ga = grupos.get(A.id), gb = grupos.get(B.id);
    ga.updateMatrixWorld(true); gb.updateMatrixWorld(true);
    const a = new V3(0, 0, 1).transformDirection(ga.matrixWorld);
    const meio = (gx) => (gx.userData.locBox.min.z + gx.userData.locBox.max.z) / 2;
    const ca = new V3(0, 0, meio(ga)).applyMatrix4(ga.matrixWorld);
    const cb0 = new V3(0, 0, meio(gb)).applyMatrix4(gb.matrixWorld);
    const cb = cb0.clone().sub(a.clone().multiplyScalar(cb0.clone().sub(ca).dot(a)));
    const ra = tipoDe(A).raio(A.p), rb = tipoDe(B).raio(B.p);
    const d = cb.distanceTo(ca);
    if (d <= Math.abs(ra - rb) + 1) return vazio('rodas sobrepostas');
    const e = cb.clone().sub(ca).normalize();
    const n = a.clone().cross(e);
    const cam = caminhoCorreia(ra, rb, d);
    const corrente = peca.tipo === 'corrente';
    const espAlvo = corrente ? A.p.passo : 5;
    const N = Math.max(12, Math.round(cam.total / espAlvo));
    const esp = cam.total / N;
    const larg = peca.p.b, alt = corrente ? esp * 0.55 : peca.p.e;
    const geo = corrente ? new THREE.BoxGeometry(alt, esp * 1.12, larg) : new THREE.BoxGeometry(alt, esp * 1.04, larg);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: corrente ? 0.85 : 0, roughness: corrente ? 0.35 : 0.8, envMapIntensity: 1 });
    const inst = new THREE.InstancedMesh(geo, mat, N);
    inst.userData.pecaId = peca.id;
    const base = new THREE.Color(peca.cor || (MATERIAIS[peca.mat] || MATERIAIS.borracha).cor);
    for (let k = 0; k < N; k++) {
        const c = base.clone();
        if (corrente) c.multiplyScalar(k % 2 ? 0.7 : 1.15);
        else if (k % 8 === 0) c.offsetHSL(0, 0, 0.18);
        inst.setColorAt(k, c);
    }
    g.add(inst);
    const caminho = (s, alvo) => {
        const [x, y, tx, ty] = cam.ponto(s);
        alvo.pos.copy(ca).addScaledVector(e, x).addScaledVector(n, y);
        alvo.tan.copy(e).multiplyScalar(tx).addScaledVector(n, ty);
        alvo.out.copy(e).multiplyScalar(ty).addScaledVector(n, -tx);
    };
    g.userData = {
        pecaId: peca.id, sub: null, mats: [mat], inst, caminho, N, esp, a, ra, total: cam.total, offset: null,
        volume: cam.total * larg * alt * (corrente ? 0.45 : 1),
        descricao: `comprimento ${fmt(cam.total, 0)} mm · C = ${fmt(d, 1)} mm` + (corrente ? ` · ${fmt(cam.total / A.p.passo, 1)} elos` : ''),
    };
    atualizarCorreia(g, 0);
    g.userData.locBox = new THREE.Box3().setFromObject(g);
}

const _tmp = { pos: new V3(), tan: new V3(), out: new V3() }, _m = new THREE.Matrix4();
function atualizarCorreia(g, offset) {
    const u = g.userData;
    if (!u.inst || u.offset === offset) return;
    u.offset = offset;
    for (let k = 0; k < u.N; k++) {
        u.caminho(k * u.esp + offset, _tmp);
        _m.makeBasis(_tmp.out, _tmp.tan, u.a).setPosition(_tmp.pos);
        u.inst.setMatrixAt(k, _m);
    }
    u.inst.instanceMatrix.needsUpdate = true;
    u.inst.computeBoundingSphere();
}

function atualizarConectores() {
    pecas.filter(ehConector).forEach((p) => reconstruirPeca(p));
}

function centroConjunto() {
    const lista = pecas.filter((p) => !ehConector(p));
    if (!lista.length) return new V3();
    const c = new V3();
    lista.forEach((p) => c.add(new V3(...p.pos)));
    return c.divideScalar(lista.length);
}

function posicionar(peca, centro = centroConjunto()) {
    const g = grupos.get(peca.id);
    if (!g) return;
    if (ehConector(peca)) { g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); return; }
    const base = new V3(...peca.pos);
    const desloc = base.clone().sub(centro);
    if (desloc.lengthSq() < 1) desloc.set(0, 0, (pecas.indexOf(peca) - (pecas.length - 1) / 2) * 40);
    g.position.copy(base.add(desloc.multiplyScalar(explodir / 100)));
    g.rotation.set(...peca.rot.map(rad));
}

function posicionarTodas() {
    const c = centroConjunto();
    pecas.forEach((p) => posicionar(p, c));
}

function reconstruirTodas() {
    pecas.filter((p) => !ehConector(p)).forEach(reconstruirPeca);
    posicionarTodas();
    atualizarConectores();
}

function limparCena() {
    grupos.forEach((g) => { raizPecas.remove(g); descartar(g); });
    grupos.clear();
    pecas = [];
    sel = new Set();
    proximoId = 1;
    gizmo.detach();
    sujo = true;
}

function novaPeca(tipo, extra = {}) {
    const t = TIPOS[tipo];
    const p = {};
    t.params.forEach((d) => (p[d.k] = d.v));
    const { p: pe, ...resto } = extra;
    return {
        id: proximoId++,
        tipo,
        nome: `${t.nome} ${pecas.filter((x) => x.tipo === tipo).length + 1}`,
        mat: t.mat,
        pos: [0, 0, 0],
        rot: t.rotPadrao ? [...t.rotPadrao] : [0, 0, 0],
        ...resto,
        p: { ...p, ...(pe || {}) },
    };
}

/* ---------------- poses ---------------- */
function definirRotQ(peca, q) {
    const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
    peca.rot = [r2(deg(e.x)), r2(deg(e.y)), r2(deg(e.z))];
}
function matrizBase(peca) {
    const q = quadro(peca);
    return new THREE.Matrix4().compose(q.c, q.q, new V3(1, 1, 1));
}
function caixaBase(peca) {
    const g = grupos.get(peca.id);
    const b = g?.userData.locBox;
    if (!b || b.isEmpty()) return new THREE.Box3().setFromCenterAndSize(new V3(...peca.pos), new V3(1, 1, 1));
    return b.clone().applyMatrix4(matrizBase(peca));
}
function pousar(peca) {
    const b = caixaBase(peca);
    peca.pos[1] = r2(peca.pos[1] - b.min.y);
}
function transladar(lista, d) {
    lista.forEach((p) => { p.pos = p.pos.map((v, i) => r2(v + d.getComponent(i))); });
}
function quatDe(z, xRef) {
    const zz = z.clone().normalize();
    let x = xRef.clone().sub(zz.clone().multiplyScalar(xRef.dot(zz)));
    if (x.lengthSq() < 1e-8) x = Math.abs(zz.y) < 0.9 ? new V3(0, 1, 0).cross(zz) : new V3(1, 0, 0).cross(zz);
    x.normalize();
    const y = zz.clone().cross(x);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, zz));
}
function anguloLocal(v, q) {
    const l = v.clone().applyQuaternion(q.clone().invert());
    return Math.atan2(l.y, l.x);
}
function girarProprio(peca, delta) {
    const q = quadro(peca).q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), delta));
    definirRotQ(peca, q);
}
const modulo = (x, m) => ((x % m) + m) % m;

/** peça + eixo em que está montada + o que mais está nesse eixo + seus mancais */
function grupoRigido(B) {
    const A = obterAnalise();
    const m = A.montagens.find((x) => x.peca === B);
    if (!m) return [B];
    const E = m.eixo;
    return [...new Set([E, ...A.montagens.filter((x) => x.eixo === E).map((x) => x.peca), ...A.apoios.filter((x) => x.eixo === E).map((x) => x.apoio)])];
}

/* fase dos dentes: ajusta o giro de B para que um dente de A caia num vão de B */
function faseReta(B, A) {
    const qa = quadro(A), qb = quadro(B);
    const u = qb.c.clone().sub(qa.c);
    u.sub(qa.az.clone().multiplyScalar(u.dot(qa.az)));
    if (u.lengthSq() < 1e-6) return;
    u.normalize();
    const ra = A.p.m * A.p.z / 2, rb = B.p.m * B.p.z / 2, p = Math.PI * A.p.m;
    const phiA = anguloLocal(u, qa.q), phiB = anguloLocal(u.clone().negate(), qb.q);
    const t = qa.az.clone().cross(u);
    const sB = Math.sign(qb.az.clone().cross(u.clone().negate()).dot(t)) || -1;
    const alvo = (ra * phiA - p / 2) / (sB * rb);
    const per = 2 * Math.PI / Math.round(B.p.z);
    let delta = modulo(phiB - alvo, per);
    if (delta > per / 2) delta -= per;
    girarProprio(B, delta);
}
function faseCremalheira(G, C) {
    const qg = quadro(G), qc = quadro(C);
    const r = G.p.m * G.p.z / 2, p = Math.PI * C.p.m;
    const Lr = Math.max(2, Math.floor(C.p.L / p)) * p;
    const xP = qg.c.clone().sub(qc.c).dot(qc.ax);
    const rel = modulo(xP + Lr / 2 - 0.5 * p, p);
    const dx = -rel;
    const dir = qc.ay.clone().negate();
    const phi = anguloLocal(dir, qg.q);
    const t = qg.az.clone().cross(dir);
    const s = Math.sign(t.dot(qc.ax)) || 1;
    const alvo = -(dx + p / 2) / (s * r);
    const per = 2 * Math.PI / Math.round(G.p.z);
    let delta = modulo(phi - alvo, per);
    if (delta > per / 2) delta -= per;
    girarProprio(G, delta);
}
function sincronizarFases() {
    sujo = true;
    const A = obterAnalise();
    const prof = (p) => A.ganho.get(p.id)?.prof ?? 0;
    A.arestas.filter((e) => e.tipo === 'reta' || e.tipo === 'cremalheira')
        .sort((x, y) => Math.min(prof(x.a), prof(x.b)) - Math.min(prof(y.a), prof(y.b)))
        .forEach((e) => {
            if (e.tipo === 'reta') { const [x, y] = prof(e.a) <= prof(e.b) ? [e.a, e.b] : [e.b, e.a]; faseReta(y, x); }
            else faseCremalheira(e.a, e.b);
        });
    sujo = true;
}

/* ---------------- encaixes ---------------- */
function encaixar(B, A) {
    const qa = quadro(A), qb = quadro(B);
    const paral = Math.abs(qa.az.dot(qb.az)) > 0.9995;
    const reconstruir = new Set();
    if (B.tipo === 'engrenagem' && A.tipo === 'engrenagem') {
        if (B.p.m !== A.p.m) { B.p.m = A.p.m; reconstruir.add(B); }
        const a = A.p.m * (A.p.z + B.p.z) / 2;
        let u = qb.c.clone().sub(qa.c);
        u.sub(qa.az.clone().multiplyScalar(u.dot(qa.az)));
        if (u.lengthSq() < 1e-6) u = qa.ax.clone();
        u.normalize();
        if (paral) {
            const atual = qb.c.clone().sub(qa.c);
            const radial = atual.clone().sub(qa.az.clone().multiplyScalar(atual.dot(qa.az)));
            transladar(grupoRigido(B), u.clone().multiplyScalar(a).sub(radial));
        } else {
            B.pos = qa.c.clone().add(u.multiplyScalar(a)).toArray().map(r2);
            B.rot = [...A.rot];
        }
        faseReta(B, A);
    } else if ((B.tipo === 'engrenagem' && A.tipo === 'cremalheira') || (B.tipo === 'cremalheira' && A.tipo === 'engrenagem')) {
        const [G, C] = B.tipo === 'engrenagem' ? [B, A] : [A, B];
        if (B.p.m !== A.p.m) { B.p.m = A.p.m; reconstruir.add(B); }
        const r = G.p.m * G.p.z / 2;
        if (B === G) {
            const qc = quadro(C);
            const x = THREE.MathUtils.clamp(qb.c.clone().sub(qc.c).dot(qc.ax), -C.p.L / 2 + r, C.p.L / 2 - r);
            const alvo = qc.c.clone().addScaledVector(qc.ax, x).addScaledVector(qc.ay, r);
            if (Math.abs(qb.az.dot(qc.az)) > 0.9995) transladar(grupoRigido(G), alvo.sub(qb.c));
            else { G.pos = alvo.toArray().map(r2); G.rot = [...C.rot]; }
        } else {
            const qg = quadro(G);
            let up = new V3(0, 1, 0).sub(qg.az.clone().multiplyScalar(qg.az.y));
            if (up.lengthSq() < 1e-6) up = qg.ay.clone();
            up.normalize();
            const ax = up.clone().cross(qg.az).normalize();
            C.rot = [0, 0, 0];
            definirRotQ(C, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, up, qg.az)));
            C.pos = qg.c.clone().addScaledVector(up, -r).toArray().map(r2);
        }
        faseCremalheira(G, C);
    } else if ((B.tipo === 'coroa' && A.tipo === 'semfim') || (B.tipo === 'semfim' && A.tipo === 'coroa')) {
        const [W, K] = B.tipo === 'semfim' ? [B, A] : [A, B];
        if (B.p.m !== A.p.m) { B.p.m = A.p.m; reconstruir.add(B); }
        const a = (W.p.dp + K.p.m * K.p.z) / 2;
        if (B === K) {
            const qw = quadro(W);
            const v = qb.c.clone().sub(qw.c);
            let n = v.clone().sub(qw.az.clone().multiplyScalar(v.dot(qw.az)));
            if (n.lengthSq() < 1e-6) n = Math.abs(qw.az.y) < 0.9 ? new V3(0, 1, 0).sub(qw.az.clone().multiplyScalar(qw.az.y)) : qw.ax.clone();
            n.normalize();
            const alvo = qw.c.clone().addScaledVector(n, a);
            const zK = qw.az.clone().cross(n).normalize();
            if (Math.abs(qb.az.dot(zK)) > 0.9995) transladar(grupoRigido(K), alvo.sub(qb.c));
            else { K.pos = alvo.toArray().map(r2); definirRotQ(K, quatDe(zK, n)); }
        } else {
            const qk = quadro(K);
            const v = qb.c.clone().sub(qk.c);
            let n = v.clone().sub(qk.az.clone().multiplyScalar(v.dot(qk.az)));
            if (n.lengthSq() < 1e-6) n = new V3(0, -1, 0).sub(qk.az.clone().multiplyScalar(-qk.az.y));
            if (n.lengthSq() < 1e-6) n = qk.ax.clone();
            n.normalize();
            const alvo = qk.c.clone().addScaledVector(n, a);
            const zW = qk.az.clone().cross(n).normalize();
            if (Math.abs(qb.az.dot(zW)) > 0.9995) transladar(grupoRigido(W), alvo.sub(qb.c));
            else { W.pos = alvo.toArray().map(r2); definirRotQ(W, quatDe(zW, n)); }
        }
    } else if (B.tipo === 'conica' && A.tipo === 'conica') {
        if (B.p.m !== A.p.m) B.p.m = A.p.m;
        A.p.zPar = Math.round(B.p.z);
        B.p.zPar = Math.round(A.p.z);
        reconstruir.add(A); reconstruir.add(B);
        const ra = A.p.m * A.p.z / 2, rb = A.p.m * B.p.z / 2;
        let w = qb.c.clone().sub(qa.c);
        w.sub(qa.az.clone().multiplyScalar(w.dot(qa.az)));
        if (w.lengthSq() < 1e-6) w = qa.ax.clone();
        w.normalize();
        B.pos = qa.c.clone().addScaledVector(qa.az, rb).addScaledVector(w, ra).toArray().map(r2);
        definirRotQ(B, quatDe(w.clone().negate(), qa.az));
    } else if ((B.tipo === 'polia' && A.tipo === 'polia') || (B.tipo === 'rodaDentada' && A.tipo === 'rodaDentada')) {
        ligar(A, B);
        return;
    } else if (tipoDe(A).eixo) {
        montarNoEixo(B, A);
        return;
    } else if (B.tipo === 'seguidor' && A.tipo === 'came') {
        encostar(B, A);
        return;
    } else if (B.tipo === 'pistao' && A.tipo === 'biela') {
        const qbm = quadro(A);
        B.pos = qbm.c.clone().addScaledVector(qbm.az, 1.1 * A.p.e).addScaledVector(qbm.ax, Math.max(A.p.L, A.p.r * 1.6) - A.p.r - 5).toArray().map(r2);
        definirRotQ(B, quatDe(qbm.ax, qbm.az));
    } else return;
    reconstruir.forEach(reconstruirPeca);
    sujo = true;
}

function montarNoEixo(X, E) {
    const qe = quadro(E), qx = quadro(X);
    const b = grupos.get(X.id).userData.locBox;
    const larg = b.max.z - b.min.z;
    const ax = THREE.MathUtils.clamp(qx.c.clone().sub(qe.c).dot(qe.az), -E.p.L / 2 + larg / 2, E.p.L / 2 - larg / 2);
    X.pos = qe.c.clone().addScaledVector(qe.az, ax).toArray().map(r2);
    X.rot = [...E.rot];
    const t = tipoDe(X);
    if (t.furo) {
        if ('furo' in X.p && X.p.furo !== E.p.d) X.p.furo = E.p.d;
        else if (X.tipo === 'mancal' || X.tipo === 'rolamento' || X.tipo === 'acoplamento') X.p.d = E.p.d;
    }
    if (X.tipo === 'mancal' && Math.abs(qe.az.y) < 0.01) X.p.H = Math.max(r2(E.pos[1]), X.p.d);
    reconstruirPeca(X);
    sujo = true;
}

function encostar(S, K) {
    K = K || pecas.filter((p) => p.tipo === 'came').sort((a, b) => dist(a, S) - dist(b, S))[0];
    if (!K) { aviso('Não há came para encostar.', 'erro'); return false; }
    const qk = quadro(K), qs = quadro(S);
    let d = qs.c.clone().sub(qk.c);
    d.sub(qk.az.clone().multiplyScalar(d.dot(qk.az)));
    if (d.lengthSq() < 1e-6) d = new V3(0, 1, 0).sub(qk.az.clone().multiplyScalar(qk.az.y));
    if (d.lengthSq() < 1e-6) d = qk.ay.clone();
    d.normalize();
    S.pos = qk.c.clone().addScaledVector(d, K.p.rb).toArray().map(r2);
    definirRotQ(S, quatDe(d, qk.az));
    sujo = true;
    return true;
}

function ligar(A, B) {
    const tipo = A.tipo === 'polia' ? 'correia' : 'corrente';
    if (pecas.some((p) => p.tipo === tipo && p.liga && p.liga.includes(A.id) && p.liga.includes(B.id))) { aviso('Essas duas já estão ligadas.', 'erro'); return; }
    const c = novaPeca(tipo, { liga: [A.id, B.id] });
    if (tipo === 'correia') c.p.b = Math.min(c.p.b, A.p.b * 0.8, B.p.b * 0.8);
    pecas.push(c);
    reconstruirPeca(c);
    sel = new Set([c.id]);
    sujo = true;
}

function alinharPolia(B, A) {
    const qa = quadro(A);
    const meio = (p) => { const b = grupos.get(p.id).userData.locBox; return quadro(p).c.clone().addScaledVector(quadro(p).az, (b.min.z + b.max.z) / 2); };
    const d = meio(A).sub(meio(B)).dot(qa.az);
    transladar(grupoRigido(B), qa.az.clone().multiplyScalar(d));
    sujo = true;
}

const dist = (a, b) => new V3(...a.pos).distanceTo(new V3(...b.pos));

/* ---------------- análise ---------------- */
function obterAnalise() {
    if (sujo || !analiseCache) {
        analiseCache = analisar(pecas, { locBox: (id) => grupos.get(id)?.userData.locBox }, entrada);
        sujo = false;
    }
    return analiseCache;
}

/* ---------------- desfazer / refazer ---------------- */
function serialPeca(p) {
    const o = { id: p.id, tipo: p.tipo, nome: p.nome, mat: p.mat, p: { ...p.p }, pos: [...p.pos], rot: [...p.rot] };
    if (p.cor) o.cor = p.cor;
    if (p.det) o.det = JSON.parse(JSON.stringify(p.det));
    if (p.motor) o.motor = true;
    if (p.saida) o.saida = true;
    if (p.liga) o.liga = [...p.liga];
    return o;
}
const instantaneo = () => JSON.stringify(pecas.map(serialPeca));
let ultimoRegistro = 0;
function registrar(agrupar = false) {
    const agora = performance.now();
    if (agrupar && agora - ultimoRegistro < 700) { ultimoRegistro = agora; return; }
    ultimoRegistro = agrupar ? agora : 0;
    pilhaDesfazer.push(instantaneo());
    if (pilhaDesfazer.length > 120) pilhaDesfazer.shift();
    pilhaRefazer.length = 0;
    atualizarBotoesHist();
}
function restaurar(json) {
    const antes = [...sel];
    limparCena();
    pecas = JSON.parse(json);
    proximoId = pecas.reduce((m, p) => Math.max(m, p.id), 0) + 1;
    reconstruirTodas();
    sel = new Set(antes.filter((id) => porId(id)));
    depois();
}
function desfazer() {
    if (somenteLeitura) return;
    if (!pilhaDesfazer.length) { aviso('Nada para desfazer.'); return; }
    pilhaRefazer.push(instantaneo());
    restaurar(pilhaDesfazer.pop());
    marcarAlterado();
    atualizarBotoesHist();
}
function refazer() {
    if (somenteLeitura) return;
    if (!pilhaRefazer.length) { aviso('Nada para refazer.'); return; }
    pilhaDesfazer.push(instantaneo());
    restaurar(pilhaRefazer.pop());
    marcarAlterado();
    atualizarBotoesHist();
}
function atualizarBotoesHist() {
    el('eng-desfazer').disabled = !pilhaDesfazer.length;
    el('eng-refazer').disabled = !pilhaRefazer.length;
}

/** depois de qualquer mudança no modelo */
function depois() {
    sujo = true;
    posicionarTodas();
    atualizarConectores();
    atualizarRealces();
    atualizarGizmo();
    atualizarPainel();
    if (depuracaoAtiva) agendarDepuracao();
}
function mudar(fn, { reconstruir = [] } = {}) {
    if (somenteLeitura) return;
    registrar();
    const r = fn();
    reconstruir.forEach(reconstruirPeca);
    depois();
    marcarAlterado();
    return r;
}

/* ---------------- seleção e realces ---------------- */
function selecionar(ids, somar = false) {
    sel = somar ? new Set([...sel, ...ids]) : new Set(ids);
    atualizarRealces();
    atualizarGizmo();
    atualizarPainel();
}
function atualizarRealces() {
    grupos.forEach((g, id) => {
        const cor = destaque.has(id) ? 0x7a1010 : sel.has(id) ? 0x3a2600 : 0x000000;
        (g.userData.mats || []).forEach((m) => m.emissive?.setHex(cor));
    });
}

/* ---------------- gizmo ---------------- */
let inicioGizmo = null;
function atualizarGizmo() {
    if (gizmo.dragging) return;
    const lista = moveis();
    if (somenteLeitura || !lista.length || !modoGizmo) { gizmo.detach(); return; }
    const c = new V3();
    lista.forEach((p) => c.add(grupos.get(p.id).getWorldPosition(new V3())));
    pivo.position.copy(c.divideScalar(lista.length));
    pivo.quaternion.copy(lista.length === 1 ? quadro(lista[0]).q : new THREE.Quaternion());
    pivo.updateMatrixWorld(true);
    gizmo.attach(pivo);
    gizmo.setMode(modoGizmo);
    gizmo.setSpace(modoGizmo === 'rotate' && lista.length === 1 ? 'local' : 'world');
    gizmo.setTranslationSnap(grade);
    gizmo.setRotationSnap(rad(15));
}
gizmo.addEventListener('dragging-changed', (e) => { controles.enabled = !e.value; });
gizmo.addEventListener('mouseDown', () => {
    registrar();
    pivo.updateMatrixWorld(true);
    inicioGizmo = { m: pivo.matrixWorld.clone().invert(), pecas: moveis().map((p) => ({ p, m: matrizBase(p) })) };
    fecharFicha();
});
gizmo.addEventListener('objectChange', () => {
    if (!inicioGizmo) return;
    pivo.updateMatrixWorld(true);
    const delta = pivo.matrixWorld.clone().multiply(inicioGizmo.m);
    const pos = new V3(), q = new THREE.Quaternion(), s = new V3();
    inicioGizmo.pecas.forEach(({ p, m }) => {
        delta.clone().multiply(m).decompose(pos, q, s);
        p.pos = pos.toArray().map(r2);
        definirRotQ(p, q);
    });
    sujo = true;
    posicionarTodas();
    atualizarConectores();
    atualizarCampos();
});
gizmo.addEventListener('mouseUp', () => {
    inicioGizmo = null;
    marcarAlterado();
    depois();
});

/* ---------------- ponteiro: selecionar, arrastar ---------------- */
const raio = new THREE.Raycaster();
const ponteiro = new THREE.Vector2();
function mirar(e) {
    const r = tela.getBoundingClientRect();
    ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raio.setFromCamera(ponteiro, camera);
}
function pecaSob(e) {
    mirar(e);
    for (const h of raio.intersectObjects(raizPecas.children, true)) {
        const p = porId(h.object.userData.pecaId);
        if (p) return { peca: p, ponto: h.point };
    }
    return null;
}
function pontoChao(e, y = 0) {
    mirar(e);
    return raio.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), -y), new V3());
}

let arraste = null;
tela.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (gizmo.dragging || gizmo.axis) { controles.enabled = false; arraste = null; return; }
    const hit = pecaSob(e);
    arraste = { x: e.clientX, y: e.clientY, hit, shift: e.shiftKey, movendo: false };
    controles.mouseButtons.LEFT = e.shiftKey ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    if (!e.shiftKey && hit && !somenteLeitura && !ehConector(hit.peca) && !pr.ativo()) {
        controles.enabled = false;
        arraste.plano = new THREE.Plane(new V3(0, 1, 0), -hit.ponto.y);
        arraste.p0 = hit.ponto.clone();
        tela.setPointerCapture(e.pointerId);
    }
}, { capture: true });

tela.addEventListener('pointermove', (e) => {
    if (!arraste?.plano) return;
    if (!arraste.movendo) {
        if (Math.hypot(e.clientX - arraste.x, e.clientY - arraste.y) < 5) return;
        registrar();
        if (!sel.has(arraste.hit.peca.id)) selecionar([arraste.hit.peca.id]);
        arraste.movendo = true;
        arraste.lider = arraste.hit.peca;
        arraste.inicio = new Map(moveis().map((p) => [p.id, [...p.pos]]));
        fecharFicha();
        gizmo.detach();
    }
    mirar(e);
    const pt = raio.ray.intersectPlane(arraste.plano, new V3());
    if (!pt) return;
    const l0 = arraste.inicio.get(arraste.lider.id);
    const dx = snap(l0[0] + pt.x - arraste.p0.x) - l0[0];
    const dz = snap(l0[2] + pt.z - arraste.p0.z) - l0[2];
    arraste.inicio.forEach((p0, id) => { const p = porId(id); p.pos = [r2(p0[0] + dx), p0[1], r2(p0[2] + dz)]; });
    sujo = true;
    posicionarTodas();
    atualizarConectores();
    atualizarCampos();
});

window.addEventListener('pointerup', (e) => {
    if (e.button !== 0) return;
    const a = arraste;
    arraste = null;
    if (!gizmo.dragging) controles.enabled = true;
    controles.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    if (!a) return;
    if (a.movendo) { marcarAlterado(); depois(); return; }
    if (e.target !== tela || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 5) return;
    if (pr.ativo()) {
        if (a.hit && !pr.perguntar(a.hit.peca.id)) aviso('Essa peça repete um tipo que já está na rodada.', 'erro');
        return;
    }
    if (a.hit) {
        const id = a.hit.peca.id;
        if (a.shift) {
            const s = new Set(sel);
            if (s.has(id)) s.delete(id); else s.add(id);
            selecionar([...s]);
        } else {
            selecionar([id]);
            abrirFicha(a.hit.peca, e.clientX, e.clientY);
        }
    } else if (!a.shift) {
        selecionar([]);
        fecharFicha();
    }
});

/* ---------------- operações ---------------- */
function excluirSel() {
    const ids = new Set(sel);
    if (!ids.size) return;
    mudar(() => {
        pecas.filter((p) => ehConector(p) && p.liga?.some((id) => ids.has(id))).forEach((p) => ids.add(p.id));
        ids.forEach((id) => { const g = grupos.get(id); if (g) { raizPecas.remove(g); descartar(g); grupos.delete(id); } });
        pecas = pecas.filter((p) => !ids.has(p.id));
        sel = new Set();
        fecharFicha();
    });
}
function clonar(lista, desloc) {
    const mapa = new Map();
    const novas = lista.filter((p) => !ehConector(p)).map((p) => {
        const c = JSON.parse(JSON.stringify(serialPeca(p)));
        mapa.set(p.id, proximoId);
        c.id = proximoId++;
        c.nome = p.nome + ' (cópia)';
        c.pos = [r2(c.pos[0] + desloc[0]), r2(c.pos[1] + desloc[1]), r2(c.pos[2] + desloc[2])];
        delete c.motor; delete c.saida;
        return c;
    });
    lista.filter((p) => ehConector(p) && p.liga?.every((id) => mapa.has(id))).forEach((p) => {
        const c = JSON.parse(JSON.stringify(serialPeca(p)));
        c.id = proximoId++;
        c.liga = p.liga.map((id) => mapa.get(id));
        novas.push(c);
    });
    return novas;
}
function inserir(novas) {
    novas.forEach((c) => pecas.push(c));
    novas.filter((c) => !ehConector(c)).forEach(reconstruirPeca);
    novas.filter(ehConector).forEach(reconstruirPeca);
    sel = new Set(novas.map((c) => c.id));
}
function duplicarSel() {
    const lista = selecionadas();
    if (!lista.length) return;
    mudar(() => inserir(clonar(lista, [snap(30) || 30, 0, snap(30) || 30])));
}
function copiarSel() {
    const lista = selecionadas();
    if (!lista.length) return;
    prancheta = lista.map(serialPeca);
    aviso(`${lista.length} peça(s) copiada(s).`);
}
function colar(ponto = null) {
    if (!prancheta?.length) return;
    const fakes = prancheta.map((d) => ({ ...d }));
    const c = new V3();
    const reais = fakes.filter((p) => !TIPOS[p.tipo] || TIPOS[p.tipo].cin !== 'conector');
    reais.forEach((p) => c.add(new V3(...p.pos)));
    c.divideScalar(Math.max(1, reais.length));
    const d = ponto ? [snap(ponto.x - c.x), 0, snap(ponto.z - c.z)] : [30, 0, 30];
    mudar(() => inserir(clonar(fakes, d)));
}
function nudge(dx, dy, dz) {
    const lista = moveis();
    if (!lista.length) return;
    registrar(true);
    transladar(lista, new V3(dx, dy, dz));
    depois();
    marcarAlterado();
}
function girar90(eixo) {
    const lista = moveis();
    if (!lista.length) return;
    mudar(() => {
        const c = new V3();
        lista.forEach((p) => c.add(new V3(...p.pos)));
        c.divideScalar(lista.length);
        const q = new THREE.Quaternion().setFromAxisAngle(eixo, Math.PI / 2);
        lista.forEach((p) => {
            const pos = new V3(...p.pos).sub(c).applyQuaternion(q).add(c);
            p.pos = pos.toArray().map(r2);
            definirRotQ(p, q.clone().multiply(quadro(p).q));
        });
    });
}
function escalar(f) {
    const lista = selecionadas();
    if (!lista.length) return;
    mudar(() => lista.forEach((p) => {
        tipoDe(p).params.forEach((d) => { if (d.esc) p.p[d.k] = Math.max(d.min, r2(p.p[d.k] * f)); });
    }), { reconstruir: lista.filter((p) => !ehConector(p)) });
}
function pousarSel() {
    const lista = moveis();
    if (!lista.length) return;
    mudar(() => lista.forEach(pousar));
}
function criarEm(tipo, x, z) {
    const t = TIPOS[tipo];
    if (t.cin === 'conector') {
        const rodas = selecionadas().filter((p) => p.tipo === t.conector);
        if (rodas.length !== 2) { aviso(`Selecione duas peças do tipo ${TIPOS[t.conector].nome} (Shift+clique) para ligar.`, 'erro'); return; }
        mudar(() => ligar(rodas[0], rodas[1]));
        return;
    }
    mudar(() => {
        const p = novaPeca(tipo, { pos: [snap(x), 0, snap(z)] });
        pecas.push(p);
        reconstruirPeca(p);
        pousar(p);
        sel = new Set([p.id]);
    });
}
function carregarModelo(m, ponto = null, inicial = false, temporario = false) {
    if (somenteLeitura && !temporario) return;
    if (!temporario) registrar();
    if (!ponto) limparCena();
    const ids = m.pecas.map(() => proximoId++);
    const c = new V3();
    m.pecas.forEach((d) => d.pos && c.add(new V3(...d.pos)));
    c.divideScalar(m.pecas.filter((d) => d.pos).length || 1);
    const off = ponto ? [snap(ponto.x - c.x), 0, snap(ponto.z - c.z)] : [0, 0, 0];
    const novas = m.pecas.map((d, i) => {
        const t = TIPOS[d.tipo];
        const p = {};
        t.params.forEach((x) => (p[x.k] = x.v));
        const o = {
            id: ids[i], tipo: d.tipo, nome: d.nome || t.nome, mat: d.mat || t.mat, p: { ...p, ...(d.p || {}) },
            pos: (d.pos || [0, 0, 0]).map((v, k) => r2(v + off[k])), rot: [...(d.rot || t.rotPadrao || [0, 0, 0])],
        };
        if (d.motor && !(ponto && pecas.some((x) => x.motor))) o.motor = true;
        if (d.saida && !(ponto && pecas.some((x) => x.saida))) o.saida = true;
        if (d.liga) o.liga = d.liga.map((j) => ids[j]);
        return o;
    });
    inserir(novas);
    sincronizarFases();
    novas.forEach((p) => { if (!ehConector(p)) posicionar(p); });
    depois();
    if (!inicial) marcarAlterado();
    if (!ponto) { sel = new Set(); atualizarRealces(); atualizarGizmo(); atualizarPainel(); enquadrar(); }
    el('eng-modelo-texto').textContent = m.texto;
    if (!inicial) aviso(`${m.nome} carregado. Ctrl+Z desfaz.`);
}
function corrigir(c) {
    const B = porId(c.mover), A = c.ref ? porId(c.ref) : null;
    if (!B) return;
    mudar(() => {
        if (c.tipo === 'engrenar' && A) encaixar(B, A);
        else if (c.tipo === 'alinhar' && A) alinharPolia(B, A);
        else if (c.tipo === 'encostar') encostar(B, A);
        else if (c.tipo === 'pousar') pousar(B);
        else if (c.tipo === 'montar') {
            const E = pecas.filter((p) => tipoDe(p).eixo).sort((a, b) => dist(a, B) - dist(b, B))[0];
            if (E) montarNoEixo(B, E); else aviso('Não há eixo no conjunto. Adicione um.', 'erro');
        }
    });
    depurar();
}

/* ---------------- teclado ---------------- */
document.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"]') || document.querySelector('.janela-fundo')) return;
    if (pr.ativo()) return; // no modo preencher o conjunto não é editado
    const k = e.key.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (k === 'escape') { selecionar([]); fecharFicha(); return; }
    if (k === 'f' && !ctrl) { enquadrar(sel.size ? [...sel] : null); return; }
    if (somenteLeitura) return;
    if (ctrl) {
        if (k === 'z' && !e.shiftKey) { e.preventDefault(); desfazer(); }
        else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); refazer(); }
        else if (k === 'd') { e.preventDefault(); duplicarSel(); }
        else if (k === 'c' && sel.size) { copiarSel(); }
        else if (k === 'v') { e.preventDefault(); colar(); }
        else if (k === 'a') { e.preventDefault(); selecionar(pecas.map((p) => p.id)); }
        return;
    }
    if (e.altKey) return;
    if (k === 'g') { definirModo('translate'); }
    else if (k === 'r') { definirModo('rotate'); }
    else if (k === 'delete' || k === 'backspace') { if (sel.size) { e.preventDefault(); excluirSel(); } }
    else if (k === 'f2' && sel.size === 1) { renomear(selecionadas()[0]); }
    else if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'pageup', 'pagedown'].includes(k) && sel.size) {
        e.preventDefault();
        const s = grade * (e.shiftKey ? 10 : 1);
        const d = { arrowleft: [-s, 0, 0], arrowright: [s, 0, 0], arrowup: [0, 0, -s], arrowdown: [0, 0, s], pageup: [0, s, 0], pagedown: [0, -s, 0] }[k];
        nudge(...d);
    }
});
function definirModo(m) {
    modoGizmo = m;
    document.querySelectorAll('[data-modo]').forEach((b) => b.classList.toggle('ativo', b.dataset.modo === (m || '')));
    atualizarGizmo();
}

/* ---------------- edição por janelas ---------------- */
async function renomear(p) {
    const n = await pedirTexto({ titulo: 'Nome da peça', valor: p.nome, rotulo: 'Nome', max: 60 });
    if (n) mudar(() => { p.nome = n.slice(0, 60); });
}
async function detalhar(p) {
    const d = p.det || {};
    const r = await pedirDetalhes({ titulo: 'Detalhes · ' + tipoDe(p).nome, nome: p.nome, subtitulo: d.subtitulo || '', nota: d.nota || '', campos: d.campos || [] });
    if (!r) return;
    mudar(() => {
        p.nome = (r.nome || p.nome).slice(0, 60);
        p.det = { subtitulo: r.subtitulo, nota: r.nota, campos: r.campos.slice(0, 30) };
    });
}
async function colorir(p, cor) {
    if (cor === undefined) cor = await pedirCor(p.cor || '#' + new THREE.Color((MATERIAIS[p.mat] || MATERIAIS.aco).cor).getHexString(), 'Cor da peça');
    if (cor === null) return;
    const alvo = sel.has(p.id) ? selecionadas() : [p];
    mudar(() => alvo.forEach((x) => { if (cor) x.cor = cor; else delete x.cor; }), { reconstruir: alvo });
}

/* ---------------- menu do botão direito ---------------- */
function candidatosEncaixe(p) {
    const perto = (lista) => lista.filter((x) => x !== p).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, 6);
    const itens = [];
    const add = (rot, alvo) => itens.push({ rotulo: rot, acao: () => mudar(() => encaixar(p, alvo)) });
    const A = obterAnalise();
    const doTipo = (...t) => pecas.filter((x) => t.includes(x.tipo));
    const coax = (x) => {
        const a = quadro(p), b = quadro(x);
        if (Math.abs(a.az.dot(b.az)) < 0.9995) return false;
        const v = b.c.clone().sub(a.c);
        return v.sub(a.az.clone().multiplyScalar(v.dot(a.az))).length() < 0.6;
    };
    if (p.tipo === 'engrenagem') {
        perto(doTipo('engrenagem').filter((x) => !coax(x))).forEach((x) => add(`Engrenar com ${x.nome}`, x));
        perto(doTipo('cremalheira')).forEach((x) => add(`Engrenar com ${x.nome} (cremalheira)`, x));
    }
    if (p.tipo === 'cremalheira') perto(doTipo('engrenagem')).forEach((x) => add(`Engrenar com ${x.nome}`, x));
    if (p.tipo === 'coroa') perto(doTipo('semfim')).forEach((x) => add(`Engrenar com ${x.nome}`, x));
    if (p.tipo === 'semfim') perto(doTipo('coroa')).forEach((x) => add(`Engrenar com ${x.nome}`, x));
    if (p.tipo === 'conica') perto(doTipo('conica')).forEach((x) => add(`Engrenar com ${x.nome} (90°)`, x));
    if (p.tipo === 'polia') perto(doTipo('polia')).forEach((x) => itens.push({ rotulo: `Ligar com correia a ${x.nome}`, acao: () => mudar(() => ligar(p, x)) }));
    if (p.tipo === 'rodaDentada') perto(doTipo('rodaDentada')).forEach((x) => itens.push({ rotulo: `Ligar com corrente a ${x.nome}`, acao: () => mudar(() => ligar(p, x)) }));
    if ((tipoDe(p).cin === 'rot' && !tipoDe(p).eixo) || tipoDe(p).apoio) {
        const ja = A.montagens.find((m) => m.peca === p) || A.apoios.find((m) => m.apoio === p);
        perto(pecas.filter((x) => tipoDe(x).eixo)).slice(0, 4).forEach((x) => { if (ja?.eixo !== x) add(`Montar no ${x.nome}`, x); });
    }
    if (p.tipo === 'seguidor') perto(doTipo('came')).forEach((x) => add(`Encostar no ${x.nome}`, x));
    if (p.tipo === 'pistao') perto(doTipo('biela')).forEach((x) => add(`Alinhar com ${x.nome}`, x));
    if (p.tipo === 'polia' || p.tipo === 'rodaDentada') {
        A.correias.filter((o) => o.b === p && o.desal > 0.5).forEach((o) => itens.push({ rotulo: `Alinhar no plano de ${o.a.nome}`, acao: () => mudar(() => alinharPolia(p, o.a)) }));
    }
    return itens;
}

menuContexto(tela, (e) => {
    const hit = pecaSob(e);
    const chao = pontoChao(e) || controles.target.clone();
    if (pr.ativo()) {
        // durante o exercício o menu não mostra o nome da peça
        return [{ titulo: 'Modo preencher' },
            { rotulo: 'Perguntar sobre esta peça', desativado: !hit, acao: () => pr.perguntar(hit.peca.id) },
            { rotulo: 'Enquadrar a peça perguntada', desativado: !pre.id, acao: () => enquadrar([pre.id]) },
            '-', { rotulo: 'Sair do modo preencher', acao: () => pr.sair() }];
    }
    const itemPreencher = { rotulo: 'Modo preencher', acao: iniciarPreencher };
    if (hit) {
        const p = hit.peca;
        if (!sel.has(p.id)) selecionar([p.id]);
        const t = tipoDe(p);
        const n = sel.size;
        const base = [
            { titulo: n > 1 ? `${n} peças selecionadas` : `${p.nome} · ${t.nome}` },
            { rotulo: 'Ver ficha', acao: () => abrirFicha(p, e.clientX, e.clientY) },
        ];
        if (somenteLeitura) return [...base, '-', { rotulo: 'Depurar conjunto', acao: () => depurar(true) }, { rotulo: 'Enquadrar', atalho: 'F', acao: () => enquadrar([p.id]) }];
        const encaixes = candidatosEncaixe(p);
        const cores = [
            { rotulo: 'Cor do material', acao: () => colorir(p, '') },
            ...PALETA.map((c) => ({ rotulo: c, cor: c, acao: () => colorir(p, c) })),
            { rotulo: 'Personalizada…', acao: () => colorir(p) },
        ];
        return [
            ...base,
            { rotulo: 'Detalhar…', acao: () => detalhar(p) },
            { rotulo: 'Renomear / título…', atalho: 'F2', acao: () => renomear(p) },
            { rotulo: 'Colorir', itens: cores },
            { rotulo: 'Material', itens: Object.entries(MATERIAIS).map(([k, m]) => ({ rotulo: `${m.nome} (${fmt(m.densidade, 2)} g/cm³)`, acao: () => mudar(() => selecionadas().forEach((x) => { x.mat = k; }), { reconstruir: selecionadas() }) })) },
            '-',
            { rotulo: 'Aumentar (×1,25)', acao: () => escalar(1.25) },
            { rotulo: 'Reduzir (×0,8)', acao: () => escalar(0.8) },
            { rotulo: 'Mover (gizmo)', atalho: 'G', acao: () => definirModo('translate'), desativado: ehConector(p) },
            { rotulo: 'Girar (gizmo)', atalho: 'R', acao: () => definirModo('rotate'), desativado: ehConector(p) },
            { rotulo: 'Girar 90°', desativado: ehConector(p), itens: [
                { rotulo: 'Em torno de X', acao: () => girar90(new V3(1, 0, 0)) },
                { rotulo: 'Em torno de Y (vertical)', acao: () => girar90(new V3(0, 1, 0)) },
                { rotulo: 'Em torno de Z', acao: () => girar90(new V3(0, 0, 1)) },
            ] },
            { rotulo: 'Pousar no chão', acao: pousarSel, desativado: ehConector(p) },
            encaixes.length ? { rotulo: 'Encaixar / alinhar', itens: encaixes } : { rotulo: 'Encaixar / alinhar', desativado: true },
            t.cin === 'rot' ? { rotulo: p.motor ? '✓ Entrada (motor)' : 'Definir como entrada (motor)', acao: () => mudar(() => { pecas.forEach((x) => delete x.motor); p.motor = true; }) } : null,
            (t.cin === 'rot' || t.cin === 'linX') ? { rotulo: p.saida ? '✓ Saída' : 'Definir como saída', acao: () => mudar(() => { pecas.forEach((x) => delete x.saida); p.saida = true; }) } : null,
            '-',
            { rotulo: 'Duplicar', atalho: 'Ctrl+D', acao: duplicarSel },
            { rotulo: 'Copiar', atalho: 'Ctrl+C', acao: copiarSel },
            { rotulo: 'Excluir', atalho: 'Del', perigo: true, acao: excluirSel },
        ];
    }
    const vista = [
        { rotulo: 'Enquadrar tudo', atalho: 'F', acao: () => enquadrar() },
        { rotulo: 'Depurar conjunto', acao: () => depurar(true) },
    ];
    if (somenteLeitura) return [itemPreencher, '-', ...vista];
    return [
        { titulo: `Aqui: x ${fmt(snap(chao.x), 0)} · z ${fmt(snap(chao.z), 0)} mm` },
        { rotulo: 'Criar aqui', itens: CATEGORIAS.map(([cat, nomeCat]) => ({
            rotulo: nomeCat,
            itens: Object.entries(TIPOS).filter(([, t]) => t.cat === cat).map(([k, t]) => ({ rotulo: t.cin === 'conector' ? `${t.nome} (entre 2 selecionadas)` : t.nome, acao: () => criarEm(k, chao.x, chao.z) })),
        })) },
        { rotulo: 'Inserir mecanismo aqui', itens: MECANISMOS.map((m) => ({ rotulo: m.nome, acao: () => carregarModelo(m, chao) })) },
        { rotulo: 'Colar aqui', atalho: 'Ctrl+V', desativado: !prancheta, acao: () => colar(chao) },
        '-',
        itemPreencher,
        ...vista,
        { rotulo: 'Selecionar tudo', atalho: 'Ctrl+A', acao: () => selecionar(pecas.map((p) => p.id)) },
        { rotulo: 'Desfazer', atalho: 'Ctrl+Z', desativado: !pilhaDesfazer.length, acao: desfazer },
        { rotulo: 'Refazer', atalho: 'Ctrl+Y', desativado: !pilhaRefazer.length, acao: refazer },
    ];
});

/* ---------------- modo preencher ---------------- */
// A pessoa nomeia cada peça (tipo) e calcula grandezas do projeto. Nada no projeto muda: só realça na tela
// (as outras peças viram fantasma) e, se o conjunto tiver poucas peças, mostra um mecanismo pronto de treino
// que some ao sair (o projeto real continua guardado em pre.temp e é o que vai para o salvar).
const pre = { id: null, temp: null, cam: null, mats: new Map() };
function materiaisDe(g) {
    const l = [];
    g.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => l.push(m)); });
    return l;
}
function restaurarMateriais() {
    pre.mats.forEach((o, m) => { m.transparent = o.transparent; m.opacity = o.opacity; m.depthWrite = o.depthWrite; m.emissive?.setHex(o.emissive); m.needsUpdate = true; });
    pre.mats.clear();
}
function realcarPeca(id) {
    restaurarMateriais();
    grupos.forEach((g, gid) => materiaisDe(g).forEach((m) => {
        if (!pre.mats.has(m)) pre.mats.set(m, { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, emissive: m.emissive?.getHex() ?? 0 });
        if (gid === id) m.emissive?.setHex(0x5a3a00);
        else { m.transparent = true; m.opacity = Math.min(m.opacity, 0.12); m.depthWrite = false; m.emissive?.setHex(0); }
        m.needsUpdate = true;
    }));
}
const pr = modoPreencher({
    titulo: 'Preencher o conjunto',
    alvos: () => {
        // no máximo algumas peças de cada tipo, para a rodada não virar "mancal, mancal, mancal…"
        const A = obterAnalise(), porTipo = {};
        const limite = Math.max(3, Math.ceil(10 / new Set(pecas.map((p) => p.tipo)).size));
        return pecas.filter((p) => (porTipo[p.tipo] = (porTipo[p.tipo] || 0) + 1) <= limite || p.id === pre.id)
            .map((p) => alvoPeca(p, A, grupos.get(p.id)?.userData.volume || 0));
    },
    destacar: (alvo) => { pre.id = alvo.id; fecharFicha(); realcarPeca(alvo.id); enquadrar([alvo.id]); },
    limpar: () => {
        pre.id = null;
        restaurarMateriais();
        document.body.classList.remove('eng-preenchendo');
        el('eng-preencher').textContent = 'Modo preencher';
        if (pre.temp) {
            const t = pre.temp;
            pre.temp = null;
            restaurar(t.json);
            el('eng-modelo-texto').textContent = t.texto;
        }
        if (pre.cam) { camera.position.copy(pre.cam.pos); controles.target.copy(pre.cam.alvo); pre.cam = null; }
    },
});
function iniciarPreencher() {
    if (pr.ativo()) { pr.sair(); return; }
    if (gizmo.dragging) return;
    animar = false;
    el('eng-animar').checked = false;
    pre.cam = { pos: camera.position.clone(), alvo: controles.target.clone() };
    if (pecas.filter((p) => !ehConector(p)).length < 4) {
        // conjunto pequeno: treina com o trem de engrenagens pronto, sem tocar no projeto
        pre.temp = { json: instantaneo(), texto: el('eng-modelo-texto').textContent };
        carregarModelo(MECANISMOS[0], null, true, true);
        aviso(`Conjunto com poucas peças: o treino usa o mecanismo "${MECANISMOS[0].nome}" (seu projeto não muda).`);
    }
    selecionar([]);
    document.body.classList.add('eng-preenchendo');
    el('eng-preencher').textContent = 'Sair do modo preencher';
    pr.iniciar();
}
el('eng-preencher').addEventListener('click', iniciarPreencher);

/* ---------------- ficha (balão) ---------------- */
function abrirFicha(p, x, y) {
    const g = grupos.get(p.id);
    const t = tipoDe(p);
    const mat = MATERIAIS[p.mat] || MATERIAIS.aco;
    const A = obterAnalise();
    const massa = massaG(p, g.userData.volume);
    const linhas = [
        ['Tipo', t.nome],
        ['Material', `${mat.nome} · ${fmt(mat.densidade, 2)} g/cm³`],
        ['Massa', fmtMassa(massa)],
        ['Volume', `${fmt(g.userData.volume / 1000, 2)} cm³`],
        ['Medidas', g.userData.descricao],
        ['Parâmetros', t.params.map((d) => `${d.k} ${d.op ? (d.op.find((o) => o[0] === Math.round(p.p[d.k]))?.[1] || p.p[d.k]) : fmt(p.p[d.k], 2)}${d.un && d.un !== 'mm' ? ' ' + d.un : ''}`).join(' · ') + ' (mm)'],
    ];
    const gg = A.ganho.get(p.id);
    linhas.push(...propriedades(p, { ...g.userData.extras, rpm: gg && t.cin === 'rot' ? entrada.rpm * Math.abs(gg.g) : 0 }));
    if (gg && A.motor) {
        if (t.cin === 'rot') linhas.push(['Rotação', `${fmt(entrada.rpm * Math.abs(gg.g), 2)} rpm (entrada ${fmt(entrada.rpm, 0)} rpm)`], ['Torque disponível', `${fmt(entrada.torque * gg.eta / Math.abs(gg.g), 2)} N·m`]);
        else linhas.push(['Avanço', `${fmt(Math.abs(gg.g) * 2 * Math.PI, 2)} mm por volta da entrada`]);
    }
    if (p.motor) linhas.push(['Papel', 'entrada (motor)']);
    if (p.saida) linhas.push(['Papel', 'saída']);
    (p.det?.campos || []).forEach((c) => linhas.push([c.chave || '—', c.valor]));
    const rel = [];
    A.montagens.filter((m) => m.peca === p).forEach((m) => rel.push(`montada em ${m.eixo.nome}`));
    A.montagens.filter((m) => m.eixo === p).forEach((m) => rel.push(`leva ${m.peca.nome}`));
    A.apoios.filter((m) => m.eixo === p).forEach((m) => rel.push(`apoiado em ${m.apoio.nome}`));
    A.apoios.filter((m) => m.apoio === p).forEach((m) => rel.push(`apoia ${m.eixo.nome}`));
    A.engrenamentos.filter((o) => o.a === p || o.b === p).forEach((o) => {
        const outro = o.a === p ? o.b : o.a;
        const i = (outro.p.z || 0) && (p.p.z || 0) ? ` · i = ${fmt(outro.p.z / p.p.z, 3)}` : '';
        rel.push(`${o.status === 'ok' ? 'engrena' : o.status === 'aviso' ? 'engrena com folga' : 'NÃO engrena'} com ${outro.nome}${i}`);
    });
    A.correias.filter((o) => o.a === p || o.b === p).forEach((o) => rel.push(`${o.con.nome} para ${(o.a === p ? o.b : o.a)?.nome}`));
    A.cames.filter((o) => o.came === p || o.seg === p).forEach((o) => rel.push(o.came === p ? `aciona ${o.seg.nome}` : `segue ${o.came.nome}`));
    A.pistoes.filter((o) => o.bm === p || o.pistao === p).forEach((o) => rel.push(o.bm === p ? `move ${o.pistao.nome}` : `movido por ${o.bm.nome}`));
    let html = '';
    if (rel.length) html += `<p class="pequeno mono">relações</p><ul class="eng-rel">${rel.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`;
    if (p.det?.nota) html += `<p class="eng-nota-ficha">${esc(p.det.nota)}</p>`;
    const acoes = [{ rotulo: 'Depurar', acao: () => { fecharFicha(); depurar(true); } }];
    if (!somenteLeitura) acoes.unshift({ rotulo: 'Detalhar…', acao: () => { fecharFicha(); detalhar(p); } });
    mostrarFicha(x, y, { titulo: p.nome, subtitulo: p.det?.subtitulo || t.nome, linhas, html, acoes });
}

/* ---------------- painel ---------------- */
// modelos prontos
MECANISMOS.forEach((m) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lab-chip';
    b.textContent = m.nome;
    b.title = m.texto;
    b.addEventListener('click', () => carregarModelo(m));
    el('eng-modelos').appendChild(b);
});
// biblioteca por categoria
CATEGORIAS.forEach(([cat, nomeCat]) => {
    const h = document.createElement('p');
    h.className = 'pequeno mono eng-cat';
    h.textContent = nomeCat;
    const box = document.createElement('div');
    box.className = 'eng-chips';
    Object.entries(TIPOS).filter(([, t]) => t.cat === cat).forEach(([tipo, t]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'lab-chip';
        b.textContent = '+ ' + t.nome;
        if (t.cin === 'conector') b.title = `Selecione duas peças do tipo ${TIPOS[t.conector].nome} (Shift+clique) e clique aqui.`;
        b.addEventListener('click', () => { const c = controles.target; criarEm(tipo, c.x + 40, c.z + 40); });
        box.appendChild(b);
    });
    el('eng-biblioteca').append(h, box);
});
Object.entries(MATERIAIS).forEach(([k, m]) => {
    const o = document.createElement('option');
    o.value = k;
    o.textContent = `${m.nome} (${fmt(m.densidade, 2)} g/cm³)`;
    el('eng-material').appendChild(o);
});

function atualizarLista() {
    const ul = el('eng-lista');
    ul.innerHTML = '';
    if (!pecas.length) { ul.innerHTML = '<li class="eng-vazio">Nenhuma peça. Carregue um modelo ou use “Adicionar peça”.</li>'; return; }
    pecas.forEach((p) => {
        const g = grupos.get(p.id);
        const li = document.createElement('li');
        li.className = sel.has(p.id) ? 'ativo' : '';
        const nome = document.createElement('span');
        nome.textContent = (p.motor ? '⚙ ' : p.saida ? '→ ' : '') + p.nome;
        const m = document.createElement('span');
        m.className = 'mono';
        m.textContent = fmtMassa(massaG(p, g?.userData.volume || 0));
        li.append(nome, m);
        li.addEventListener('click', (e) => {
            if (e.shiftKey) { const s = new Set(sel); if (s.has(p.id)) s.delete(p.id); else s.add(p.id); selecionar([...s]); }
            else selecionar([p.id]);
        });
        li.addEventListener('dblclick', () => enquadrar([p.id]));
        ul.appendChild(li);
    });
}

function atualizarEditor() {
    const lista = selecionadas();
    const p = lista.length === 1 ? lista[0] : null;
    el('eng-sem-selecao').hidden = lista.length > 0;
    el('eng-multi').hidden = lista.length < 2;
    el('eng-campos').hidden = !p;
    if (lista.length > 1) el('eng-multi-txt').textContent = `${lista.length} peças selecionadas · ${fmtMassa(lista.reduce((s, x) => s + massaG(x, grupos.get(x.id)?.userData.volume || 0), 0))}`;
    if (!p) return;
    const t = tipoDe(p);
    el('eng-nome').value = p.nome;
    el('eng-material').value = p.mat;
    const box = el('eng-params');
    box.innerHTML = '';
    t.params.forEach((d) => {
        const l = document.createElement('label');
        l.className = 'lab-campo';
        l.textContent = d.r + (d.un ? ` (${d.un})` : '');
        let i;
        if (d.op) {
            i = document.createElement('select');
            d.op.forEach(([v, r]) => { const o = document.createElement('option'); o.value = v; o.textContent = r; i.appendChild(o); });
            i.value = Math.round(p.p[d.k]);
        } else {
            i = document.createElement('input');
            i.type = 'number';
            i.min = d.min;
            if (d.max) i.max = d.max;
            i.step = d.int ? 1 : d.passo || (d.un === 'N' ? 50 : 0.5);
            i.value = p.p[d.k];
        }
        i.disabled = somenteLeitura;
        i.addEventListener('change', () => {
            let v = parseFloat(String(i.value).replace(',', '.'));
            if (!isFinite(v)) v = d.v;
            v = Math.max(d.min, Math.min(v, d.max || 100000));
            if (d.int) v = Math.round(v);
            i.value = v;
            if (v === p.p[d.k]) return;
            mudar(() => { p.p[d.k] = v; }, { reconstruir: [p] });
        });
        l.appendChild(i);
        box.appendChild(l);
    });
    ['nome', 'material', 'px', 'py', 'pz', 'rx', 'ry', 'rz'].forEach((k) => { el('eng-' + k).disabled = somenteLeitura; });
    atualizarCampos();
    const g = grupos.get(p.id);
    el('eng-info-peca').textContent = `${t.nome} · ${g.userData.descricao} · ${fmt(g.userData.volume / 1000, 2)} cm³ · ${fmtMassa(massaG(p, g.userData.volume))}`;
}
function atualizarCampos() {
    const lista = selecionadas();
    if (lista.length !== 1) return;
    const p = lista[0];
    ['x', 'y', 'z'].forEach((eixo, i) => {
        if (document.activeElement !== el('eng-p' + eixo)) el('eng-p' + eixo).value = p.pos[i];
        if (document.activeElement !== el('eng-r' + eixo)) el('eng-r' + eixo).value = p.rot[i];
    });
}

el('eng-nome').addEventListener('change', () => {
    const p = selecionadas()[0]; if (!p) return;
    const v = el('eng-nome').value.trim().slice(0, 60) || tipoDe(p).nome;
    mudar(() => { p.nome = v; });
});
el('eng-material').addEventListener('change', () => {
    const p = selecionadas()[0]; if (!p) return;
    mudar(() => { p.mat = el('eng-material').value; }, { reconstruir: [p] });
});
['x', 'y', 'z'].forEach((eixo, i) => {
    el('eng-p' + eixo).addEventListener('change', (e) => { const p = selecionadas()[0]; if (p) mudar(() => { p.pos[i] = r2(parseFloat(e.target.value) || 0); }); });
    el('eng-r' + eixo).addEventListener('change', (e) => { const p = selecionadas()[0]; if (p) mudar(() => { p.rot[i] = r2(parseFloat(e.target.value) || 0); }); });
});
el('eng-duplicar').addEventListener('click', duplicarSel);
el('eng-excluir').addEventListener('click', excluirSel);
el('eng-pousar').addEventListener('click', pousarSel);
el('eng-m-duplicar').addEventListener('click', duplicarSel);
el('eng-m-excluir').addEventListener('click', excluirSel);
el('eng-m-pousar').addEventListener('click', pousarSel);
el('eng-desfazer').addEventListener('click', desfazer);
el('eng-refazer').addEventListener('click', refazer);
document.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => definirModo(b.dataset.modo || null)));
el('eng-grade').addEventListener('change', (e) => { grade = +e.target.value || 5; atualizarGizmo(); });
el('eng-explodir').addEventListener('input', (e) => { explodir = +e.target.value; posicionarTodas(); atualizarConectores(); atualizarGizmo(); atualizarCotas(); });
el('eng-cotas').addEventListener('change', () => atualizarCotas());
el('eng-animar').addEventListener('change', (e) => { animar = e.target.checked; tempo = 0; theta = 0; });
el('eng-vel').addEventListener('input', (e) => { velVis = +e.target.value; el('eng-vel-txt').textContent = `${velVis} rpm na entrada (visual)`; });
el('eng-enquadrar').addEventListener('click', () => enquadrar());
el('eng-depurar').addEventListener('click', () => depurar(true));
['rpm', 'torque'].forEach((k) => el('eng-' + k).addEventListener('change', (e) => {
    const v = parseFloat(String(e.target.value).replace(',', '.'));
    entrada[k] = isFinite(v) && v >= 0 ? v : entrada[k];
    e.target.value = entrada[k];
    sujo = true;
    atualizarResumo();
    if (depuracaoAtiva) depurar();
    marcarAlterado();
}));

function atualizarResumo() {
    const A = obterAnalise();
    const box = el('eng-resumo');
    if (!A.motor) { box.textContent = 'Sem peça girante para servir de entrada.'; return; }
    const S = A.saida;
    if (!S || A.travado) { box.textContent = `Entrada: ${A.motor.nome}${A.travado ? ' · mecanismo travado' : ' · nada acionado'}.`; return; }
    const g = A.ganho.get(S.id);
    box.textContent = tipoDe(S).cin === 'rot'
        ? `${A.motor.nome} → ${S.nome}: i = ${fmt(1 / Math.abs(g.g), 3)} · ${fmt(entrada.rpm * Math.abs(g.g), 1)} rpm · ${fmt(entrada.torque * g.eta / Math.abs(g.g), 2)} N·m`
        : `${A.motor.nome} → ${S.nome}: ${fmt(Math.abs(g.g) * 2 * Math.PI, 1)} mm por volta`;
}

function atualizarFicha() {
    const box = el('eng-ficha');
    if (!pecas.length) { box.innerHTML = '<p class="eng-vazio">Sem peças.</p>'; return; }
    const linhas = {};
    let total = 0;
    pecas.forEach((p) => {
        const mm = massaG(p, grupos.get(p.id)?.userData.volume || 0);
        total += mm;
        linhas[p.mat] = (linhas[p.mat] || 0) + mm;
    });
    const b = new THREE.Box3();
    pecas.filter((p) => !ehConector(p)).forEach((p) => b.union(caixaBase(p)));
    const t = b.isEmpty() ? new V3() : b.getSize(new V3());
    let html = '<table class="tabela-lab"><thead><tr><th>Material</th><th class="num">Massa</th></tr></thead><tbody>';
    Object.entries(linhas).forEach(([m, g]) => { html += `<tr><td>${esc((MATERIAIS[m] || MATERIAIS.aco).nome)}</td><td class="num">${fmtMassa(g)}</td></tr>`; });
    html += `<tr><td><strong>Total (${pecas.length} peças)</strong></td><td class="num"><strong>${fmtMassa(total)}</strong></td></tr></tbody></table>`;
    html += `<p class="mono pequeno">envelope: ${fmt(t.x, 0)} × ${fmt(t.y, 0)} × ${fmt(t.z, 0)} mm</p>`;
    html += '<p class="nota">Massa pelo volume geométrico (sem roscas, chanfros nem folgas) e densidades típicas.</p>';
    box.innerHTML = html;
}

function atualizarPainel() {
    atualizarLista();
    atualizarEditor();
    atualizarFicha();
    atualizarResumo();
    atualizarCotas();
}

/* ---------------- depuração ---------------- */
let tDep = 0;
function agendarDepuracao() { clearTimeout(tDep); tDep = setTimeout(() => depurar(false), 250); }
function depurar(rolar = false) {
    depuracaoAtiva = true;
    sujo = true;
    const A = obterAnalise();
    const D = A.diagnosticos;
    const box = el('eng-debug');
    const icone = { ok: '✓', aviso: '!', erro: '✕', info: 'i' };
    const ordem = { erro: 0, aviso: 1, info: 2, ok: 3 };
    const itens = D.map((d, i) => ({ d, i })).sort((x, y) => ordem[x.d.nivel] - ordem[y.d.nivel] || x.i - y.i);
    const v = D.veredito;
    let html = v ? `<div class="eng-veredito eng-${v.nivel}"><strong>${v.nivel === 'ok' ? 'Veredito: funciona' : v.nivel === 'aviso' ? 'Veredito: funciona com ressalvas' : 'Veredito: não funciona'}</strong><p>${esc(v.texto)}</p></div>` : '';
    const cont = { erro: 0, aviso: 0, ok: 0, info: 0 };
    D.forEach((d) => cont[d.nivel]++);
    html += `<p class="mono pequeno">${cont.erro} erro(s) · ${cont.aviso} aviso(s) · ${cont.ok} ok</p><ul class="eng-diags">`;
    itens.forEach(({ d, i }) => {
        html += `<li class="eng-diag eng-${d.nivel}"><span class="eng-ico">${icone[d.nivel]}</span><div><strong>${esc(d.titulo)}</strong><p>${esc(d.texto)}</p>`;
        if (d.linhas?.length) html += `<ul class="eng-estagios">${d.linhas.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
        const bts = [];
        if (d.ids?.length) bts.push(`<button type="button" class="botao botao-fantasma botao-pequeno" data-destacar="${i}">Destacar</button>`);
        if (d.corrigir && !somenteLeitura) bts.push(`<button type="button" class="botao botao-pequeno" data-corrigir="${i}">Corrigir</button>`);
        if (bts.length) html += `<div class="lab-linha">${bts.join('')}</div>`;
        html += '</div></li>';
    });
    html += '</ul><p class="nota">Verificações geométricas por caixas e cilindros envolventes; resistência por fórmulas clássicas (torção τ = 16T/πd³, flexão σ = Mc/I). Referências: Shigley/Budynas, Elementos de Máquinas; Norton, Projeto de Máquinas; Melconian, Elementos de Máquinas.</p>';
    box.innerHTML = html;
    box.querySelectorAll('[data-destacar]').forEach((b) => b.addEventListener('click', () => destacar(D[b.dataset.destacar].ids)));
    box.querySelectorAll('[data-corrigir]').forEach((b) => b.addEventListener('click', () => corrigir(D[b.dataset.corrigir].corrigir)));
    if (rolar) {
        box.scrollIntoView({ behavior: 'smooth', block: 'start' });
        aviso(v?.nivel === 'erro' ? 'Depuração: há problemas no conjunto.' : v?.nivel === 'aviso' ? 'Depuração: funciona com ressalvas.' : 'Depuração: funciona como esperado.', v?.nivel === 'erro' ? 'erro' : 'ok');
    }
    atualizarResumo();
}
function destacar(ids) {
    const validos = ids.filter((id) => porId(id));
    destaque = new Set(validos);
    destaqueAte = performance.now() + 2600;
    selecionar(validos);
    enquadrar(validos);
}

/* ---------------- cotas ---------------- */
let rotulos = [];
function rotulo(texto, pos) {
    const d = document.createElement('div');
    d.className = 'lab-rotulo3d';
    d.textContent = texto;
    camadaRotulos.appendChild(d);
    rotulos.push({ el: d, pos });
}
function atualizarCotas() {
    rotulos.forEach((r) => r.el.remove());
    rotulos = [];
    caixaSelecao.visible = false;
    const lista = selecionadas();
    if (!el('eng-cotas').checked || lista.length !== 1) return;
    const g = grupos.get(lista[0].id);
    if (!g) return;
    const b = new THREE.Box3().setFromObject(g);
    if (b.isEmpty()) return;
    caixaSelecao.box.copy(b);
    caixaSelecao.visible = true;
    const t = b.getSize(new V3()), c = b.getCenter(new V3());
    rotulo(`X ${fmt(t.x)}`, new V3(c.x, b.min.y, b.max.z));
    rotulo(`Y ${fmt(t.y)}`, new V3(b.max.x, c.y, b.max.z));
    rotulo(`Z ${fmt(t.z)}`, new V3(b.max.x, b.min.y, c.z));
}
function projetarRotulos() {
    if (!rotulos.length) return;
    const w = palco.clientWidth, h = palco.clientHeight, v = new V3();
    rotulos.forEach((r) => {
        v.copy(r.pos).project(camera);
        r.el.style.display = v.z < 1 && Math.abs(v.x) <= 1.1 && Math.abs(v.y) <= 1.1 ? '' : 'none';
        r.el.style.left = ((v.x + 1) / 2) * w + 'px';
        r.el.style.top = ((1 - v.y) / 2) * h + 'px';
    });
}

/* ---------------- enquadrar ---------------- */
function enquadrar(ids = null) {
    const b = new THREE.Box3();
    raizPecas.updateMatrixWorld(true);
    grupos.forEach((g, id) => { if (!ids || ids.includes(id)) b.expandByObject(g); });
    if (b.isEmpty()) { controles.target.set(0, 50, 0); camera.position.set(260, 230, 340); return; }
    const c = b.getCenter(new V3());
    const raioC = b.getSize(new V3()).length() / 2;
    const d = (raioC / Math.sin(rad(camera.fov / 2))) * 1.05;
    const dir = camera.position.clone().sub(controles.target).normalize();
    controles.target.copy(c);
    camera.position.copy(c.clone().add(dir.multiplyScalar(Math.max(d, 140))));
}

/* ---------------- exportar ---------------- */
function gerarSTL() {
    raizPecas.updateMatrixWorld(true);
    const linhas = ['solid artifice'];
    const a = new V3(), b = new V3(), c = new V3(), n = new V3(), mi = new THREE.Matrix4(), mm = new THREE.Matrix4();
    raizPecas.traverse((o) => {
        if (!o.isMesh) return;
        const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
        const pos = geo.getAttribute('position');
        const vezes = o.isInstancedMesh ? o.count : 1;
        for (let k = 0; k < vezes; k++) {
            if (o.isInstancedMesh) { o.getMatrixAt(k, mi); mm.multiplyMatrices(o.matrixWorld, mi); } else mm.copy(o.matrixWorld);
            for (let i = 0; i < pos.count; i += 3) {
                a.fromBufferAttribute(pos, i).applyMatrix4(mm);
                b.fromBufferAttribute(pos, i + 1).applyMatrix4(mm);
                c.fromBufferAttribute(pos, i + 2).applyMatrix4(mm);
                n.subVectors(c, b).cross(new V3().subVectors(a, b)).normalize();
                linhas.push(`facet normal ${n.x.toExponential(5)} ${n.y.toExponential(5)} ${n.z.toExponential(5)}`, ' outer loop',
                    `  vertex ${a.x.toFixed(4)} ${a.y.toFixed(4)} ${a.z.toFixed(4)}`,
                    `  vertex ${b.x.toFixed(4)} ${b.y.toFixed(4)} ${b.z.toFixed(4)}`,
                    `  vertex ${c.x.toFixed(4)} ${c.y.toFixed(4)} ${c.z.toFixed(4)}`, ' endloop', 'endfacet');
            }
        }
        if (geo !== o.geometry) geo.dispose();
    });
    linhas.push('endsolid artifice');
    return linhas.join('\n');
}
function arquivoBase() {
    return nomeProjeto().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'projeto';
}
el('eng-stl').addEventListener('click', () => {
    if (!pecas.length) { aviso('Não há peças para exportar.', 'erro'); return; }
    baixar(arquivoBase() + '.stl', gerarSTL(), 'model/stl');
    aviso('STL gerado (mm).');
});
el('eng-json').addEventListener('click', () => baixar(arquivoBase() + '.json', JSON.stringify(obterDados(), null, 2), 'application/json'));

/* ---------------- serialização ---------------- */
function obterDados() {
    return {
        versao: 2,
        unidade: 'mm',
        // durante o modo preencher pode haver um mecanismo de treino carregado só na tela: salva o conjunto real
        pecas: pre.temp ? JSON.parse(pre.temp.json) : pecas.map(serialPeca),
        entrada: { ...entrada },
        grade,
        camera: { pos: camera.position.toArray().map((v) => +v.toFixed(1)), alvo: controles.target.toArray().map((v) => +v.toFixed(1)) },
    };
}

function aplicarDados(dados) {
    if (pr.ativo()) pr.sair();
    limparCena();
    const lista = Array.isArray(dados?.pecas) ? dados.pecas : [];
    const usados = new Set();
    const brutos = [];
    lista.forEach((d) => {
        if (!d || !TIPOS[d.tipo]) return;
        const t = TIPOS[d.tipo];
        const p = {};
        t.params.forEach((x) => { const v = d.p?.[x.k]; p[x.k] = isFinite(v) && v !== null && v !== '' ? Math.max(x.min, Math.min(+v, x.max || 100000)) : x.v; });
        const num = (arr) => [0, 1, 2].map((i) => { const v = +(arr || [])[i]; return isFinite(v) ? v : 0; });
        const o = {
            id: Number.isInteger(d.id) && d.id > 0 && !usados.has(d.id) ? d.id : null,
            tipo: d.tipo,
            nome: String(d.nome || t.nome).slice(0, 60),
            mat: MATERIAIS[d.mat] ? d.mat : t.mat,
            p, pos: num(d.pos), rot: num(d.rot),
        };
        if (o.id) usados.add(o.id);
        if (typeof d.cor === 'string' && /^#[0-9a-f]{6}$/i.test(d.cor)) o.cor = d.cor;
        if (d.det && typeof d.det === 'object') {
            o.det = {
                subtitulo: String(d.det.subtitulo || '').slice(0, 120),
                nota: String(d.det.nota || '').slice(0, 2000),
                campos: (Array.isArray(d.det.campos) ? d.det.campos : []).slice(0, 30).map((c) => ({ chave: String(c?.chave || '').slice(0, 40), valor: String(c?.valor || '').slice(0, 200) })),
            };
        }
        if (d.motor) o.motor = true;
        if (d.saida) o.saida = true;
        if (Array.isArray(d.liga)) o.liga = d.liga.slice(0, 2).map(Number);
        brutos.push(o);
    });
    proximoId = Math.max(0, ...usados) + 1;
    brutos.forEach((o) => { if (!o.id) o.id = proximoId++; });
    pecas = brutos;
    if (dados?.entrada) {
        if (isFinite(dados.entrada.rpm)) entrada.rpm = Math.max(0, +dados.entrada.rpm);
        if (isFinite(dados.entrada.torque)) entrada.torque = Math.max(0, +dados.entrada.torque);
    }
    el('eng-rpm').value = entrada.rpm;
    el('eng-torque').value = entrada.torque;
    if ([1, 5, 10].includes(+dados?.grade)) { grade = +dados.grade; el('eng-grade').value = String(grade); }
    reconstruirTodas();
    pilhaDesfazer.length = 0;
    pilhaRefazer.length = 0;
    atualizarBotoesHist();
    depois();
    if (dados?.camera?.pos && dados?.camera?.alvo) {
        camera.position.fromArray(dados.camera.pos);
        controles.target.fromArray(dados.camera.alvo);
    } else enquadrar();
}

iniciarLab({
    obterDados,
    aplicarDados,
    limpar: () => {
        if (pr.ativo()) pr.sair();
        limparCena();
        el('eng-explodir').value = 0;
        explodir = 0;
        pilhaDesfazer.length = 0;
        pilhaRefazer.length = 0;
        atualizarBotoesHist();
        el('eng-debug').innerHTML = '';
        depuracaoAtiva = false;
        depois();
        controles.target.set(0, 50, 0);
        camera.position.set(260, 230, 340);
    },
});
if (somenteLeitura) document.body.classList.add('eng-leitura');

/* ---------------- movimento ---------------- */
function aplicarMovimento(th) {
    const A = obterAnalise();
    pecas.forEach((p) => {
        const g = grupos.get(p.id);
        const sub = g?.userData.sub;
        if (!sub) return;
        const t = tipoDe(p);
        const gg = A.ganho.get(p.id);
        const ang = gg && !A.travado ? gg.g * th : 0;
        if (t.animar) t.animar(sub, p.p, ang);
        else if (t.cin === 'rot' && sub.rotor) sub.rotor.rotation.z = ang;
        else if (t.cin === 'linX' && sub.movel) sub.movel.position.x = ang;
        else if (t.cin === 'linZ' && sub.movel) sub.movel.position.z = 0;
    });
    const angDe = (p) => { const gg = A.ganho.get(p.id); return gg && !A.travado ? gg.g * th : 0; };
    A.cames.forEach((o) => {
        const sub = grupos.get(o.seg.id)?.userData.sub;
        if (sub?.movel && o.liga) sub.movel.position.z = Math.max(0, deslocSeguidor(o, angDe(o.came)));
    });
    A.pistoes.forEach((o) => {
        const sub = grupos.get(o.pistao.id)?.userData.sub;
        if (sub?.movel) sub.movel.position.z = o.base + TIPOS.biela.xCruzeta(o.bm.p, angDe(o.bm));
    });
    A.correias.forEach((o) => {
        const g = grupos.get(o.con.id);
        if (g && o.a) atualizarCorreia(g, o.liga ? angDe(o.a) * o.ra : 0);
    });
}

function redimensionar() {
    const w = palco.clientWidth, h = palco.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
}
new ResizeObserver(redimensionar).observe(palco);
redimensionar();

let ultimo = performance.now();
renderer.setAnimationLoop((t) => {
    const dt = Math.min((t - ultimo) / 1000, 0.05);
    ultimo = t;
    if (animar) {
        tempo += dt;
        const A = obterAnalise();
        const w = velVis * Math.PI / 30;
        const lineares = pecas.filter((p) => tipoDe(p).cin === 'linX' && A.ganho.has(p.id));
        if (lineares.length) {
            const amp = Math.min(...lineares.map((p) => (0.3 * p.p.L) / Math.max(Math.abs(A.ganho.get(p.id).g), 1e-6)));
            theta = amp * Math.sin(tempo * w / Math.max(amp, 1e-6));
        } else theta += w * dt;
    } else theta = 0;
    aplicarMovimento(theta);
    if (destaque.size && performance.now() > destaqueAte) { destaque = new Set(); atualizarRealces(); }
    controles.update();
    renderer.render(cena, camera);
    projetarRotulos();
});

/* ---------------- início ---------------- */
atualizarBotoesHist();
definirModo('translate');
if (!somenteLeitura) {
    carregarModelo(MECANISMOS[0], null, true);
    pilhaDesfazer.length = 0;
    atualizarBotoesHist();
}
