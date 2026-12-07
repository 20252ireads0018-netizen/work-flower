import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import {
    iniciarLab, aviso, baixar, marcarAlterado, nomeProjeto, menuContexto, pedirTexto, pedirCor, pedirDetalhes,
    mostrarFicha, fecharFicha, somenteLeitura, zoomSuave, PALETA, modoPreencher,
} from 'lab-comum';
import { SISTEMA_ACEITOS, OSSOS, MUSCULOS, ORGAOS, VASOS_PRE, variacoesNome } from './medicina-preencher.js';
import { ESTRUTURAS, SISTEMAS, CAMADAS, REFERENCIAS, ESPECIES, porId, filhosDe, descendentes, ancestrais, raizDe } from './medicina-estruturas.js';
import { construirModelo } from './medicina-modelo.js';
import { VASOS, TRAJETOS, CAPILARES } from './medicina-vasos.js';

const palco = document.getElementById('palco');
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ================= cena ================= */
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio((window.artificeDPR || 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.sortObjects = true;
palco.prepend(renderer.domElement);

const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.005, 50);
const CAM_INICIAL = new THREE.Vector3(0.9, 1.25, 2.6), ALVO_INICIAL = new THREE.Vector3(0, 0.95, 0);
camera.position.copy(CAM_INICIAL);
const controles = new OrbitControls(camera, renderer.domElement);
controles.target.copy(ALVO_INICIAL);
controles.enableDamping = true;
controles.dampingFactor = 0.09;
controles.rotateSpeed = 0.7;
controles.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: null };
zoomSuave(controles, camera, { min: 0.06, max: 6, intensidade: 0.0011, suavidade: 0.12 });
// Shift + arrastar = mover a vista (pan)
palco.addEventListener('pointerdown', (e) => { controles.mouseButtons.LEFT = e.shiftKey ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE; }, true);

cena.add(new THREE.HemisphereLight(0xe6edff, 0x22141c, 1.0));
const luz = new THREE.DirectionalLight(0xffffff, 1.7);
luz.position.set(1.5, 3, 2.5);
cena.add(luz);
const contra = new THREE.DirectionalLight(0x8fb3ff, 0.8);
contra.position.set(-2, 1.5, -2);
cena.add(contra);
const frente = new THREE.DirectionalLight(0xfff1e6, 0.45);
frente.position.set(0, 1, 3);
cena.add(frente);

const base = new THREE.Group();
const disco = new THREE.Mesh(new THREE.CircleGeometry(0.7, 64), new THREE.MeshBasicMaterial({ color: 0x0f1220 }));
disco.rotation.x = -Math.PI / 2;
base.add(disco);
for (const r of [0.35, 0.55, 0.7]) {
    const a = new THREE.Mesh(new THREE.RingGeometry(r - 0.003, r, 96), new THREE.MeshBasicMaterial({ color: 0xff5d73, transparent: true, opacity: 0.12 }));
    a.rotation.x = -Math.PI / 2;
    a.position.y = 0.001;
    base.add(a);
}
cena.add(base);

/* ================= modelo ================= */
const { geos, cores, curvas } = construirModelo();
const malhas = new Map(); // id (peça) -> Mesh
const corpo = new THREE.Group();
cena.add(corpo);

const ORDEM = { pele: 0, musculos: 1, esqueleto: 2, vasos: 3, orgaos: 3 };
const OPAC_PADRAO = { pele: 0.2, musculos: 0.85, esqueleto: 1, vasos: 1, orgaos: 1 };
const estadoCamadas = {};
const resetCamadas = () => { for (const k of Object.keys(CAMADAS)) estadoCamadas[k] = { visivel: true, opacidade: OPAC_PADRAO[k] }; };
resetCamadas();

for (const e of ESTRUTURAS) {
    if (e.grupo) continue;
    const geo = geos.get(e.id);
    if (!geo) { console.warn('Estrutura sem geometria:', e.id); continue; }
    const cor = new THREE.Color(cores[e.id] || e.cor || SISTEMAS[e.sistema].cor);
    const mat = new THREE.MeshStandardMaterial({
        color: cor,
        roughness: e.camada === 'esqueleto' ? 0.6 : e.camada === 'pele' ? 0.55 : 0.42,
        metalness: 0.02,
        transparent: true,
        opacity: OPAC_PADRAO[e.camada],
        depthWrite: e.camada !== 'pele',
        side: e.camada === 'pele' ? THREE.FrontSide : THREE.DoubleSide,
    });
    const m = new THREE.Mesh(geo, mat);
    m.userData = { id: e.id, corBase: cor.clone(), especie: e.especie || 'humano' };
    m.renderOrder = { pele: 10, musculos: 5, esqueleto: 1, vasos: 2, orgaos: 0 }[e.camada];
    if (e.camada === 'pele') {
        // pré-passe só de profundidade: a pele translúcida mostra apenas a superfície mais externa,
        // sem as costuras internas (encontro do tronco com braços e coxas) aparecendo como "fantasmas"
        const pre = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true }));
        pre.renderOrder = 9;
        pre.raycast = () => {};
        m.add(pre);
    }
    malhas.set(e.id, m);
    corpo.add(m);
}

/* ================= estado ================= */
let det = {};          // personalização por estrutura: {nome, subtitulo, nota, campos, cor, escala, oculto}
let pinos = [];        // {id, titulo, texto, cor, pos, normal, estrutura}
let selecionada = null;
let isolada = null;
let fluxo = false;
let especie = 'humano';
const corpoVar = { tipo: 'homem', altura: 175 };
let velFluxo = 1;
const modo = { mover: null };

const caches = { centro: new Map(), raio: new Map() };
const folhas = (id) => descendentes(id).filter((i) => malhas.has(i));
function caixaDe(id) {
    const b = new THREE.Box3();
    // estruturas pares: enquadra só o lado esquerdo (x > 0), senão o foco cairia no meio do corpo
    const soEsquerdo = porId(id)?.par && folhas(id).every((f) => porId(f).par);
    const v = new THREE.Vector3();
    for (const f of folhas(id)) {
        const g = malhas.get(f).geometry;
        if (!soEsquerdo) { if (!g.boundingBox) g.computeBoundingBox(); b.union(g.boundingBox); continue; }
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getX(i) > 0.002) b.expandByPoint(v.fromBufferAttribute(p, i));
    }
    if (b.isEmpty()) for (const f of folhas(id)) { const g = malhas.get(f).geometry; if (!g.boundingBox) g.computeBoundingBox(); b.union(g.boundingBox); }
    return b;
}
function centroDe(id) {
    if (!caches.centro.has(id)) { const b = caixaDe(id); caches.centro.set(id, b.getCenter(new THREE.Vector3())); caches.raio.set(id, b.getSize(new THREE.Vector3()).length() / 2); }
    return caches.centro.get(id).clone();
}
function centroTotal(id) {
    const b = new THREE.Box3();
    for (const f of folhas(id)) { const g = malhas.get(f).geometry; if (!g.boundingBox) g.computeBoundingBox(); b.union(g.boundingBox); }
    return b.getCenter(new THREE.Vector3());
}
function raioDe(id) { centroDe(id); return caches.raio.get(id); }
function camadaDe(id) { const f = folhas(id)[0]; return f ? porId(f).camada : porId(id)?.camada; }
const nomeDe = (id) => det[id]?.nome || porId(id)?.nome || id;
function herdado(id, chave) { for (const i of [id, ...ancestrais(id)]) if (det[i] && det[i][chave] != null && det[i][chave] !== '') return [det[i][chave], i]; return [null, null]; }

/* ================= visual ================= */
const rotulo = document.createElement('div');
rotulo.className = 'lab-rotulo3d';
rotulo.hidden = true;
palco.appendChild(rotulo);

function aplicarVisual() {
    const filtro = $('filtro-sistema').value;
    const selSet = selecionada ? new Set(descendentes(selecionada)) : null;
    const isoSet = isolada ? new Set(descendentes(isolada)) : null;
    const camSel = selecionada ? camadaDe(selecionada) : null;
    const raizSel = selecionada ? raizDe(selecionada) : null;
    const tourSet = trajeto.ativo ? trajeto.conjunto : null;
    const preSet = pre.id ? new Set(descendentes(pre.id)) : null;
    for (const [id, m] of malhas) {
        const e = porId(id);
        const c = estadoCamadas[e.camada];
        let vis = (e.especie || 'humano') === especie && c.visivel && (!filtro || e.sistema === filtro || (filtro === 'tegumentar' && e.camada === 'pele')) && !herdado(id, 'oculto')[0];
        if (isoSet) vis = isoSet.has(id);
        let op = c.opacidade;
        if (selSet && !selSet.has(id)) {
            if (ORDEM[e.camada] < ORDEM[camSel]) op = Math.min(op, 0.07);
            else if (raizDe(id) === raizSel) op = Math.min(op, 0.28);
            else if (camSel === 'vasos' && e.camada === 'orgaos') op = Math.min(op, 0.3);
            else if (e.camada === camSel) op = Math.min(op, 0.45);
        }
        if (isoSet && isoSet.has(id)) op = Math.max(op, 0.95);
        if (tourSet) {
            if (tourSet.has(id)) { op = 1; vis = true; }
            else op = Math.min(op, e.camada === 'vasos' ? 0.3 : e.camada === 'orgaos' ? 0.12 : 0.04);
        }
        if (preSet) {
            // modo preencher: a estrutura perguntada fica sólida e realçada, o resto vira fantasma (ainda clicável)
            if (preSet.has(id)) { vis = true; op = 1; } else op = Math.min(op, e.camada === 'pele' ? 0.03 : e.camada === 'musculos' ? 0.07 : 0.1);
        }
        const destaque = (selSet && selSet.has(id)) || (preSet && preSet.has(id));
        const corDestaque = preSet && preSet.has(id) ? 0xffc84a : 0xff5d73;
        if (destaque) op = Math.max(op, 0.92);
        m.visible = vis && op > 0.01;
        m.material.opacity = op;
        m.material.transparent = op < 0.999;
        m.material.depthWrite = op > 0.6;
        const [cor] = herdado(id, 'cor');
        m.material.color.set(cor || m.userData.corBase);
        m.material.emissive.set(destaque ? corDestaque : 0x000000);
        m.material.emissiveIntensity = destaque ? (preSet && preSet.has(id) ? 0.22 : 0.32) : 0;
        const [esc_, dono] = herdado(id, 'escala');
        m.userData.escala = esc_ || 1;
        m.userData.centroEscala = dono ? centroTotal(dono) : null;
        aplicarEscala(m, m.userData.escala);
    }
}
function aplicarEscala(m, s) {
    m.scale.setScalar(s);
    if (m.userData.centroEscala && s !== 1) m.position.copy(m.userData.centroEscala).multiplyScalar(1 - s);
    else m.position.set(0, 0, 0);
}

/* ================= ficha ================= */
function linhasFicha(e) {
    const l = [];
    if (e.tipo) l.push(['Tipo', e.tipo === 'capilar' ? 'capilar' : e.tipo + (e.camada === 'vasos' ? (VASOS[e.id]?.oxi === false && e.tipo === 'artéria' ? ' (sangue pobre em O₂)' : VASOS[e.id]?.oxi && e.tipo === 'veia' ? ' (sangue rico em O₂)' : '') : '')]);
    if (e.tipo && e.tipo !== 'capilar') { l.push(['Origem', e.origem], ['Destino', e.destino], [e.tipo === 'veia' ? 'Drena' : 'Irriga', e.territorio]); }
    else l.push(['Localização', e.local], ['Função', e.funcao]);
    l.push(['Relações', e.relacoes]);
    return l;
}
function selecionar(id, focar = false) {
    selecionada = id && porId(id) ? id : null;
    const ficha = $('ficha');
    $('bt-isolar').disabled = !selecionada;
    $('bt-focar').disabled = !selecionada;
    $('bt-detalhar').disabled = !selecionada || somenteLeitura;
    if (!selecionada) {
        ficha.innerHTML = '<p class="nota">Clique numa estrutura do corpo ou procure pelo nome. Botão direito abre o menu com mais ações.</p>';
        rotulo.hidden = true;
        aplicarVisual();
        marcarLista();
        return;
    }
    const e = porId(selecionada);
    const d = det[selecionada] || {};
    const pai = e.pai ? porId(e.pai) : null;
    const partes = filhosDe(selecionada);
    let h = '';
    if (pai) h += `<p class="pequeno mono migalha">parte de <a href="#" data-ir="${esc(pai.id)}">${esc(nomeDe(pai.id))}</a></p>`;
    h += `<h3>${esc(nomeDe(selecionada))}</h3>`;
    if (d.nome) h += `<p class="pequeno">nome original: ${esc(e.nome)}</p>`;
    if (d.subtitulo) h += `<p class="subtitulo-pessoal">${esc(d.subtitulo)}</p>`;
    h += `<p class="mono pequeno latim">${esc(e.latim || '')}</p>`;
    h += `<p class="mono pequeno">sistema ${esc(SISTEMAS[e.sistema].nome.toLowerCase())} · camada ${esc((CAMADAS[camadaDe(selecionada)] || '').toLowerCase())}${e.par ? ' · par (direito e esquerdo)' : ''}</p>`;
    h += '<dl class="ficha-dl">' + linhasFicha(e).filter(([, v]) => v).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('') + '</dl>';
    h += `<p class="clinica"><strong>Correlação clínica.</strong> ${esc(e.clinica)}</p>`;
    if (e.extra) h += `<p class="extra">${esc(e.extra)}</p>`;
    if (partes.length) h += `<p class="pequeno mono" style="margin-bottom:4px">partes</p><div class="lab-linha partes">${partes.map((p) => `<button type="button" class="lab-chip" data-ir="${esc(p)}">${esc(nomeDe(p))}</button>`).join('')}</div>`;
    if (d.campos?.length) h += '<dl class="ficha-dl pessoal">' + d.campos.map((c) => `<dt>${esc(c.chave)}</dt><dd>${esc(c.valor)}</dd>`).join('') + '</dl>';
    h += `<p class="pequeno ref">Referências: ${esc(e.ref || REFERENCIAS[e.sistema] || REFERENCIAS.padrao)}</p>`;
    ficha.innerHTML = h;
    const lab = document.createElement('label');
    lab.className = 'lab-campo';
    lab.textContent = 'Minhas anotações';
    const ta = document.createElement('textarea');
    ta.value = d.nota || '';
    ta.readOnly = somenteLeitura;
    ta.placeholder = somenteLeitura ? '' : 'Escreva o que quer lembrar sobre esta estrutura…';
    const alvo = selecionada;
    ta.addEventListener('input', () => { definirDet(alvo, { nota: ta.value }); listarNotas(); });
    lab.appendChild(ta);
    ficha.appendChild(lab);
    ficha.querySelectorAll('[data-ir]').forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); selecionar(a.dataset.ir, true); }));
    rotulo.textContent = nomeDe(selecionada);
    rotulo.hidden = false;
    aplicarVisual();
    if (focar) focarEm(selecionada);
    marcarLista();
}

function definirDet(id, mudancas) {
    const d = { ...(det[id] || {}), ...mudancas };
    for (const [k, v] of Object.entries(d)) if (v == null || v === '' || (Array.isArray(v) && !v.length) || (k === 'escala' && v === 1) || (k === 'oculto' && !v)) delete d[k];
    if (Object.keys(d).length) det[id] = d; else delete det[id];
    marcarAlterado();
}

function fichaBalao(id, x, y) {
    const e = porId(id);
    const d = det[id] || {};
    const linhas = [];
    if (e.latim) linhas.push(['Latim', e.latim]);
    linhas.push(['Sistema', SISTEMAS[e.sistema].nome]);
    if (e.tipo && e.tipo !== 'capilar') linhas.push(['Tipo', e.tipo], ['Origem', e.origem], ['Destino', e.destino]);
    else linhas.push(['Localização', e.local]);
    if (e.pai) linhas.push(['Parte de', nomeDe(e.pai)]);
    for (const c of d.campos || []) linhas.push([c.chave || '—', c.valor || '']);
    const html = `<p class="pequeno">${esc(e.funcao)}</p><p class="pequeno"><strong>Clínica:</strong> ${esc(e.clinica)}</p>${d.nota ? `<p class="pequeno"><strong>Minha nota:</strong> ${esc(d.nota)}</p>` : ''}`;
    const acoes = [{ rotulo: 'Focar', acao: () => { fecharFicha(); focarEm(id); } }];
    if (e.pai) acoes.push({ rotulo: 'Órgão inteiro', acao: () => { fecharFicha(); selecionar(raizDe(id), true); } });
    if (!somenteLeitura) acoes.push({ rotulo: 'Detalhar…', acao: () => { fecharFicha(); detalhar(id); } });
    mostrarFicha(x, y, { titulo: nomeDe(id), subtitulo: d.subtitulo || (CAMADAS[e.camada] || ''), linhas, html, acoes });
}

/* ================= câmera ================= */
let anim = null;
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function animarCamera(destCam, destAlvo, dur = 950) {
    const ini = { cam: camera.position.clone(), alvo: controles.target.clone() };
    const t0 = performance.now();
    anim = (agora) => {
        const t = Math.min(1, (agora - t0) / dur), s = suave(t);
        camera.position.lerpVectors(ini.cam, destCam, s);
        controles.target.lerpVectors(ini.alvo, destAlvo, s);
        if (t >= 1) anim = null;
    };
}
function enquadrar(centro, raio) {
    const r = Math.max(raio, 0.05);
    const dist = (r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.5;
    const dir = camera.position.clone().sub(controles.target).normalize();
    animarCamera(centro.clone().addScaledVector(dir, dist), centro);
}
function focarEm(id) { enquadrar(centroDe(id), raioDe(id)); }
function focarCorpo() {
    if (especie === 'humano' && corpoVar.tipo === 'homem' && corpoVar.altura === 175) return animarCamera(CAM_INICIAL.clone(), ALVO_INICIAL.clone());
    const b = new THREE.Box3();
    for (const [, m] of malhas) if (m.userData.especie === especie) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); }
    const c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    const dist = (r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 0.95;
    const dir = especie === 'humano' ? CAM_INICIAL.clone().sub(ALVO_INICIAL).normalize() : new THREE.Vector3(1, 0.3, 0.55).normalize();
    animarCamera(c.clone().addScaledVector(dir, dist), c);
}
function girarPara(vista) {
    const d = camera.position.distanceTo(controles.target);
    const dirs = { frente: [0, 0.15, 1], costas: [0, 0.15, -1], direita: [-1, 0.15, 0], esquerda: [1, 0.15, 0] };
    animarCamera(new THREE.Vector3(...dirs[vista]).normalize().multiplyScalar(d).add(controles.target), controles.target.clone(), 750);
}
renderer.domElement.addEventListener('wheel', () => { anim = null; }, { capture: true, passive: true });

/* ================= seleção por clique ================= */
const ray = new THREE.Raycaster();
const ponteiro = new THREE.Vector2();
function lancar(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ponteiro.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ponteiro, camera);
    const hp = ray.intersectObjects(grupoPinos.children, true)[0];
    const alvos = [...malhas.values()].filter((m) => m.visible && m.material.opacity > (pre.id ? 0.05 : 0.1));
    const hits = ray.intersectObjects(alvos, false);
    const solido = hits.find((h) => h.object.material.opacity > 0.3 && porId(h.object.userData.id).camada !== 'pele');
    const hit = solido || hits.find((h) => porId(h.object.userData.id).camada !== 'pele') || hits[0] || null;
    if (hp && (!hit || hp.distance < hit.distance + 0.02)) return { pino: hp.object.userData.pino, hits };
    return { hit, hits };
}
function normalDe(hit) {
    if (!hit?.face) return new THREE.Vector3(0, 0, 1);
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (n.dot(ray.ray.direction) > 0) n.negate();
    return n;
}

let baixou = null;
renderer.domElement.addEventListener('pointerdown', (ev) => { baixou = ev.button === 0 ? [ev.clientX, ev.clientY] : null; anim = null; });
renderer.domElement.addEventListener('pointerup', (ev) => {
    if (!baixou || ev.button !== 0 || Math.hypot(ev.clientX - baixou[0], ev.clientY - baixou[1]) > 5) return;
    const { hit, hits, pino } = lancar(ev);
    if (modo.mover) {
        if (hit) {
            const p = pinos.find((q) => q.id === modo.mover);
            if (p) { p.pos = hit.point.toArray().map(arred); p.normal = normalDe(hit).toArray().map(arred); p.estrutura = hit.object.userData.id; montarPinos(); marcarAlterado(); aviso('Pino movido.'); }
            modo.mover = null;
            palco.classList.remove('modo-mover');
        } else aviso('Clique sobre o corpo para colocar o pino (Esc cancela).', 'erro');
        return;
    }
    if (pr.ativo()) {
        const id = hit?.object.userData.id;
        const alvo = id && [id, ...ancestrais(id)].find((i) => pre.pool.includes(i));
        if (alvo) pr.perguntar(alvo);
        else if (id) aviso('Essa estrutura não entra no modo preencher.', 'erro');
        return;
    }
    if (quiz.ativo) {
        const certo = hits.find((h) => estaEm(h.object.userData.id, quiz.atual));
        responderQuiz(certo ? quiz.atual : hit?.object.userData.id || null);
        return;
    }
    if (pino) { abrirPino(pino, ev.clientX, ev.clientY); return; }
    const id = hit ? hit.object.userData.id : null;
    selecionar(id);
    if (id) fichaBalao(id, ev.clientX, ev.clientY); else fecharFicha();
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modo.mover) { modo.mover = null; palco.classList.remove('modo-mover'); aviso('Movimento do pino cancelado.'); }
});
const estaEm = (id, alvo) => id === alvo || ancestrais(id).includes(alvo);
const arred = (v) => Math.round(v * 10000) / 10000;

/* ================= menu do botão direito ================= */
function menuCores(id) {
    const atual = herdado(id, 'cor')[0];
    return [
        ...PALETA.map((c) => ({ rotulo: c === atual ? c + ' ✓' : c, cor: c, acao: () => { definirDet(id, { cor: c }); aplicarVisual(); } })),
        '-',
        { rotulo: 'Escolher outra cor…', acao: async () => { const c = await pedirCor(atual || '#' + malhas.get(folhas(id)[0]).userData.corBase.getHexString()); if (c) { definirDet(id, { cor: c }); aplicarVisual(); } } },
        { rotulo: 'Cor original', desativado: !det[id]?.cor, acao: () => { definirDet(id, { cor: null }); aplicarVisual(); } },
    ];
}
function mudarEscala(id, f) {
    const s = Math.min(3, Math.max(0.5, Math.round((det[id]?.escala || 1) * f * 100) / 100));
    definirDet(id, { escala: s });
    aplicarVisual();
    aviso(`Destaque: ${Math.round(s * 100)}%`);
}
async function detalhar(id) {
    const d = det[id] || {};
    const r = await pedirDetalhes({ titulo: porId(id).nome, nome: d.nome || '', subtitulo: d.subtitulo || '', nota: d.nota || '', campos: d.campos || [] });
    if (!r) return;
    definirDet(id, r);
    if (selecionada === id) selecionar(id); else listarNotas();
    rotulo.textContent = selecionada ? nomeDe(selecionada) : '';
}
async function renomear(id) {
    const v = await pedirTexto({ titulo: 'Dar nome / título', rotulo: `Rótulo próprio para "${porId(id).nome}" (vazio = nome original)`, valor: det[id]?.nome || '' });
    if (v == null) return;
    definirDet(id, { nome: v });
    selecionar(id);
    listarNotas();
}
function menuEstrutura(id, ponto, normal) {
    const e = porId(id);
    const raiz = raizDe(id);
    const itens = [{ titulo: nomeDe(id) + (e.latim ? ' · ' + e.latim : '') }];
    itens.push({ rotulo: 'Ver ficha', acao: () => { selecionar(id); const r = renderer.domElement.getBoundingClientRect(); const p = centroDe(id).project(camera); fichaBalao(id, r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height); } });
    itens.push({ rotulo: 'Focar (zoom suave)', atalho: 'F', acao: () => { selecionar(id); focarEm(id); } });
    if (raiz !== id) itens.push({ rotulo: 'Selecionar ' + nomeDe(raiz), acao: () => selecionar(raiz, true) });
    if (!somenteLeitura) {
        itens.push('-');
        itens.push({ rotulo: 'Detalhar (anotações e campos)…', acao: () => detalhar(id) });
        itens.push({ rotulo: 'Dar nome / título…', atalho: 'F2', acao: () => renomear(id) });
        itens.push({ rotulo: 'Colorir', itens: menuCores(id) });
        if (raiz !== id) itens.push({ rotulo: 'Colorir o órgão inteiro', itens: menuCores(raiz) });
        itens.push({ rotulo: 'Aumentar destaque', acao: () => mudarEscala(id, 1.2) });
        itens.push({ rotulo: 'Reduzir destaque', desativado: (det[id]?.escala || 1) <= 0.5, acao: () => mudarEscala(id, 1 / 1.2) });
        if (det[id]?.escala) itens.push({ rotulo: 'Tamanho original', acao: () => { definirDet(id, { escala: null }); aplicarVisual(); } });
    }
    itens.push('-');
    itens.push(isolada ? { rotulo: 'Mostrar tudo', acao: mostrarTudo } : { rotulo: 'Isolar (esconde o resto)', acao: () => isolar(id) });
    if (raiz !== id && !isolada) itens.push({ rotulo: 'Isolar ' + nomeDe(raiz), acao: () => isolar(raiz) });
    itens.push({ rotulo: 'Esconder', acao: () => { definirDet(id, { oculto: true }); if (selecionada && estaEm(selecionada, id)) selecionar(null); aplicarVisual(); aviso(`"${nomeDe(id)}" escondido. Use "Mostrar tudo" para voltar.`); } });
    if (temOcultos()) itens.push({ rotulo: 'Mostrar tudo', acao: mostrarTudo });
    if (!somenteLeitura) {
        itens.push('-');
        itens.push({ rotulo: 'Marcar com pino aqui', acao: () => criarPino(ponto, normal, id) });
    }
    return itens;
}
function menuPino(p, x, y) {
    const itens = [{ titulo: 'Pino: ' + (p.titulo || 'sem título') }, { rotulo: 'Ver', acao: () => abrirPino(p.id, x, y) }, { rotulo: 'Focar', acao: () => enquadrar(new THREE.Vector3(...p.pos), 0.05) }];
    if (!somenteLeitura) {
        itens.push('-',
            { rotulo: 'Editar título e texto…', acao: () => editarPino(p) },
            { rotulo: 'Renomear…', atalho: 'F2', acao: async () => { const v = await pedirTexto({ titulo: 'Título do pino', valor: p.titulo }); if (v != null) { p.titulo = v; montarPinos(); marcarAlterado(); } } },
            { rotulo: 'Colorir', itens: [...PALETA.map((c) => ({ rotulo: c, cor: c, acao: () => { p.cor = c; montarPinos(); marcarAlterado(); } })), '-', { rotulo: 'Outra cor…', acao: async () => { const c = await pedirCor(p.cor); if (c) { p.cor = c; montarPinos(); marcarAlterado(); } } }] },
            { rotulo: 'Mover (clique no novo lugar)', acao: () => { modo.mover = p.id; palco.classList.add('modo-mover'); aviso('Clique no corpo onde o pino deve ficar (Esc cancela).'); } },
            '-',
            { rotulo: 'Excluir pino', perigo: true, acao: () => { pinos = pinos.filter((q) => q !== p); montarPinos(); marcarAlterado(); fecharFicha(); } });
    }
    return itens;
}
function menuVazio(ev) {
    const itens = [{ titulo: 'Atlas anatômico' }];
    itens.push(pr.ativo() ? { rotulo: 'Sair do modo preencher', acao: () => pr.sair() } : { rotulo: 'Modo preencher', acao: iniciarPreencher }, '-');
    if (!somenteLeitura) itens.push({ rotulo: 'Criar pino aqui', acao: () => {
        const r = renderer.domElement.getBoundingClientRect();
        ponteiro.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ponteiro, camera);
        const plano = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()).negate(), controles.target);
        const p = ray.ray.intersectPlane(plano, new THREE.Vector3()) || controles.target.clone();
        criarPino(p, camera.position.clone().sub(p).normalize(), null);
    } });
    itens.push({ rotulo: 'Mostrar / ocultar camadas', itens: Object.entries(CAMADAS).map(([k, n]) => ({ rotulo: (estadoCamadas[k].visivel ? '✓ ' : '   ') + n, acao: () => { estadoCamadas[k].visivel = !estadoCamadas[k].visivel; sincronizarCamadas(); aplicarVisual(); marcarAlterado(); } })) });
    if (isolada || temOcultos()) itens.push({ rotulo: 'Mostrar tudo', acao: mostrarTudo });
    itens.push({ rotulo: 'Vistas', itens: [['frente', 'Frente'], ['costas', 'Costas'], ['direita', 'Lado direito'], ['esquerda', 'Lado esquerdo']].map(([k, n]) => ({ rotulo: n, acao: () => girarPara(k) })) });
    itens.push({ rotulo: 'Enquadrar o corpo', acao: () => { selecionar(null); focarCorpo(); } });
    if (selecionada) itens.push({ rotulo: 'Enquadrar a seleção', acao: () => focarEm(selecionada) });
    itens.push('-', { rotulo: fluxo ? 'Parar fluxo sanguíneo' : 'Ligar fluxo sanguíneo', acao: () => ligarFluxo(!fluxo) });
    return itens;
}
menuContexto(renderer.domElement, (ev) => {
    if (modo.mover) return [];
    const { hit, pino } = lancar(ev);
    if (pr.ativo()) {
        // durante o exercício o menu não pode mostrar o nome da estrutura
        const id = hit?.object.userData.id;
        const alvo = id && [id, ...ancestrais(id)].find((i) => pre.pool.includes(i));
        return [{ titulo: 'Modo preencher' },
            { rotulo: 'Perguntar sobre esta estrutura', desativado: !alvo, acao: () => pr.perguntar(alvo) },
            { rotulo: 'Enquadrar a estrutura perguntada', desativado: !pre.id, acao: () => pre.id && focarEm(pre.id) },
            '-', { rotulo: 'Sair do modo preencher', acao: () => pr.sair() }];
    }
    if (pino) { const p = pinos.find((q) => q.id === pino); return p ? menuPino(p, ev.clientX, ev.clientY) : []; }
    if (hit) return menuEstrutura(hit.object.userData.id, hit.point.clone(), normalDe(hit));
    return menuVazio(ev);
});

function isolar(id) { isolada = id; selecionar(id); $('bt-isolar').classList.add('ativo'); $('bt-isolar').textContent = 'Mostrar tudo'; focarEm(id); }
function temOcultos() { return Object.values(det).some((d) => d.oculto); }
function mostrarTudo() {
    isolada = null;
    for (const id of Object.keys(det)) if (det[id].oculto) definirDet(id, { oculto: null });
    $('bt-isolar').classList.remove('ativo');
    $('bt-isolar').textContent = 'Isolar';
    aplicarVisual();
}

/* ================= pinos ================= */
const grupoPinos = new THREE.Group();
cena.add(grupoPinos);
const camadaRotulos = document.createElement('div');
camadaRotulos.className = 'pinos-rotulos';
palco.appendChild(camadaRotulos);
const geoCabeca = new THREE.SphereGeometry(0.0065, 16, 12);
const geoHaste = new THREE.CylinderGeometry(0.0009, 0.0009, 1, 6);

function criarPino(ponto, normal, estrutura) {
    const p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), titulo: estrutura ? 'Pino em ' + nomeDe(estrutura) : 'Pino', texto: '', cor: '#ffd166', pos: ponto.toArray().map(arred), normal: normal.toArray().map(arred), estrutura };
    pinos.push(p);
    montarPinos();
    marcarAlterado();
    editarPino(p);
}
async function editarPino(p) {
    const r = await pedirDetalhes({ titulo: 'Pino', nome: p.titulo, subtitulo: p.estrutura ? nomeDe(p.estrutura) : '', nota: p.texto, campos: p.campos || [] });
    if (!r) return;
    Object.assign(p, { titulo: r.nome || 'Pino', texto: r.nota, campos: r.campos });
    montarPinos();
    marcarAlterado();
}
function abrirPino(id, x, y) {
    const p = pinos.find((q) => q.id === id);
    if (!p) return;
    const linhas = [];
    if (p.estrutura && porId(p.estrutura)) linhas.push(['Estrutura', nomeDe(p.estrutura)]);
    for (const c of p.campos || []) linhas.push([c.chave, c.valor]);
    const acoes = [{ rotulo: 'Focar', acao: () => { fecharFicha(); enquadrar(new THREE.Vector3(...p.pos), 0.05); } }];
    if (!somenteLeitura) acoes.push({ rotulo: 'Editar…', acao: () => { fecharFicha(); editarPino(p); } });
    mostrarFicha(x, y, { titulo: p.titulo || 'Pino', subtitulo: 'pino', linhas, texto: p.texto || '', acoes });
}
function montarPinos() {
    grupoPinos.clear();
    camadaRotulos.innerHTML = '';
    for (const p of pinos) {
        const pos = new THREE.Vector3(...p.pos), n = new THREE.Vector3(...(p.normal || [0, 0, 1])).normalize();
        const topo = pos.clone().addScaledVector(n, 0.035);
        const mat = new THREE.MeshStandardMaterial({ color: p.cor || '#ffd166', emissive: p.cor || '#ffd166', emissiveIntensity: 0.35, roughness: 0.35 });
        const cab = new THREE.Mesh(geoCabeca, mat);
        cab.position.copy(topo);
        cab.userData.pino = p.id;
        const haste = new THREE.Mesh(geoHaste, mat);
        haste.scale.y = 0.035;
        haste.position.copy(pos.clone().lerp(topo, 0.5));
        haste.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
        haste.userData.pino = p.id;
        cab.renderOrder = haste.renderOrder = 20;
        grupoPinos.add(cab, haste);
        const div = document.createElement('div');
        div.className = 'pino-rotulo';
        div.textContent = p.titulo || 'Pino';
        div.style.borderColor = p.cor || '#ffd166';
        div.dataset.id = p.id;
        div._topo = topo;
        camadaRotulos.appendChild(div);
    }
    const ul = $('lista-pinos');
    ul.innerHTML = '';
    for (const p of pinos) {
        const li = document.createElement('li');
        li.innerHTML = `<span></span><span class="ponto" style="background:${esc(p.cor || '#ffd166')}"></span>`;
        li.firstChild.textContent = p.titulo || 'Pino';
        li.addEventListener('click', () => { enquadrar(new THREE.Vector3(...p.pos), 0.06); const r = li.getBoundingClientRect(); abrirPino(p.id, r.left - 300, r.top); });
        ul.appendChild(li);
    }
    $('pinos-vazio').hidden = pinos.length > 0;
}

/* ================= fluxo sanguíneo ================= */
const amostras = []; // {id, pts: Vector3[], L, oxi, r, veia}
for (const [id, cs] of curvas) {
    const v = VASOS[id];
    for (const c of cs) amostras.push({ id, pts: c.getSpacedPoints(80), L: c.getLength(), oxi: v.oxi, r: v.r, veia: id.startsWith('v-') });
}
const pulsos = [];
for (let i = 0; i < amostras.length; i++) {
    const a = amostras[i];
    const n = Math.max(1, Math.round(a.L / 0.05));
    for (let k = 0; k < n; k++) pulsos.push({ a: i, fase: k / n });
}
const malhaPulsos = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), pulsos.length);
malhaPulsos.frustumCulled = false;
malhaPulsos.renderOrder = 3;
{
    const cA = new THREE.Color('#ff7070'), cV = new THREE.Color('#7fa8ff');
    pulsos.forEach((p, i) => malhaPulsos.setColorAt(i, amostras[p.a].oxi ? cA : cV));
}
malhaPulsos.visible = false;
cena.add(malhaPulsos);
const MAX_TRAC = 420;
const tracadores = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, transparent: true }), MAX_TRAC);
for (let i = 0; i < MAX_TRAC; i++) tracadores.setColorAt(i, new THREE.Color('#ffffff'));
tracadores.frustumCulled = false;
tracadores.renderOrder = 4;
tracadores.visible = false;
cena.add(tracadores);

const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
function pontoEm(a, u) {
    const f = u * (a.pts.length - 1), i = Math.min(Math.floor(f), a.pts.length - 2);
    return tmpV.copy(a.pts[i]).lerp(a.pts[i + 1], f - i);
}
const EIXO_Y = new THREE.Vector3(0, 1, 0), tmpT = new THREE.Vector3();
function tangenteEm(a, u) {
    const i = Math.min(Math.floor(u * (a.pts.length - 1)), a.pts.length - 2);
    return tmpT.copy(a.pts[i + 1]).sub(a.pts[i]).normalize();
}
const BPM = 70;
function deslocamento(t, veia) {
    if (veia) return t * 0.55;
    const f = BPM / 60, b = t * f, fase = b - Math.floor(b);
    return (Math.floor(b) + fase - Math.sin(2 * Math.PI * fase) / (2 * Math.PI)) / f;
}
function atualizarFluxo(tempo) {
    if (!malhaPulsos.visible) return;
    const t = tempo / 1000 * velFluxo;
    const dA = deslocamento(t, false) * 0.22, dV = deslocamento(t, true) * 0.16;
    for (let i = 0; i < pulsos.length; i++) {
        const p = pulsos[i], a = amostras[p.a];
        const m = malhas.get(a.id);
        if (!m || !m.visible || m.material.opacity < 0.5) { tmpM.makeScale(0, 0, 0); malhaPulsos.setMatrixAt(i, tmpM); continue; }
        const u = ((a.veia ? dV : dA) / a.L + p.fase) % 1;
        const pos = pontoEm(a, u);
        const s = a.r * 1.18 * (m.userData.escala || 1);
        if (m.userData.escala && m.userData.escala !== 1 && m.userData.centroEscala) pos.sub(m.userData.centroEscala).multiplyScalar(m.userData.escala).add(m.userData.centroEscala);
        tmpQ.setFromUnitVectors(EIXO_Y, tangenteEm(a, u));
        tmpM.compose(pos, tmpQ, tmpS.set(s, s * 2.6, s));
        malhaPulsos.setMatrixAt(i, tmpM);
    }
    malhaPulsos.instanceMatrix.needsUpdate = true;
}
function ligarFluxo(on) {
    fluxo = on;
    malhaPulsos.visible = on;
    $('bt-fluxo').textContent = on ? 'Parar fluxo' : 'Ligar fluxo sanguíneo';
    $('bt-fluxo').classList.toggle('ativo', on);
    if (on && !estadoCamadas.vasos.visivel) { estadoCamadas.vasos.visivel = true; sincronizarCamadas(); aplicarVisual(); }
    if (!on) for (const id of ['atrio-direito', 'atrio-esquerdo', 'ventriculo-direito', 'ventriculo-esquerdo']) { const m = malhas.get(id); if (m) aplicarEscala(m, m.userData.escala || 1); }
}
const CORACAO = ['atrio-direito', 'atrio-esquerdo', 'ventriculo-direito', 'ventriculo-esquerdo'];
const centroCoracao = {};
function baterCoracao(tempo) {
    if (!fluxo) return;
    const b = (tempo / 1000 * velFluxo) * BPM / 60, fase = b - Math.floor(b);
    const sistole = Math.pow(Math.max(0, Math.sin(fase * Math.PI * 2)), 2);
    const atrial = Math.pow(Math.max(0, Math.sin((fase - 0.82) * Math.PI * 2 * 2)), 2) * (fase > 0.82 ? 1 : 0);
    for (const id of CORACAO) {
        const m = malhas.get(id);
        if (!m) continue;
        const k = id.startsWith('ventriculo') ? 1 - 0.06 * sistole : 1 - 0.07 * atrial;
        const s = (m.userData.escala || 1) * k;
        const c = m.userData.centroEscala || (centroCoracao[id] ||= centroDe(id));
        m.scale.setScalar(s);
        m.position.copy(c).multiplyScalar(1 - s);
    }
}

/* ================= seguir o trajeto do sangue ================= */
const trajeto = { ativo: false, rota: null, i: 0, conjunto: new Set(), curvas: [], ultimo: 0, auto: true };
function iniciarTrajeto(chave) {
    if (pr.ativo()) pr.sair();
    Object.assign(trajeto, { ativo: true, rota: TRAJETOS[chave], i: 0, auto: true });
    if (!fluxo) ligarFluxo(true);
    $('trajeto').hidden = false;
    palco.classList.add('em-trajeto');
    $('bt-trajeto').textContent = 'Parar trajeto';
    irPasso(0);
}
function pararTrajeto() {
    trajeto.ativo = false;
    trajeto.conjunto = new Set();
    $('trajeto').hidden = true;
    palco.classList.remove('em-trajeto');
    $('bt-trajeto').textContent = 'Seguir o trajeto do sangue';
    tracadores.visible = false;
    for (const m of malhas.values()) m.material.emissiveIntensity = 0;
    aplicarVisual();
}
/* Etapas do ciclo para o mapa da caixa e o que cada passo "faz" (rótulo no 3D, cor do sangue, pulso da estrutura). */
const ETAPAS = [
    ['ad', 'Átrio D', false], ['vd', 'Ventrículo D', false], ['pulm', 'Pulmões', false], ['ae', 'Átrio E', true],
    ['ve', 'Ventrículo E', true], ['art', 'Artérias', true], ['tec', 'Tecidos', true], ['veias', 'Veias', false],
];
function analisarPasso(p) {
    const tem = (id) => p.ids.includes(id), algum = (re) => p.ids.some((id) => re.test(id));
    if (tem('atrio-direito')) return { etapa: 'ad', oxi: false, acao: '⇣ recebe o sangue venoso', pulso: ['atrio-direito'], tipo: 'camara' };
    if (tem('atrio-esquerdo')) return { etapa: 'ae', oxi: true, acao: '⇣ recebe o sangue oxigenado', pulso: ['atrio-esquerdo'], tipo: 'camara' };
    if (tem('valva-tricuspide')) return { etapa: 'vd', oxi: false, acao: '⇕ valva abre: sangue desce', pulso: ['valva-tricuspide'], tipo: 'valva' };
    if (tem('ventriculo-direito')) return { etapa: 'vd', oxi: false, acao: '⇑ contrai e empurra', pulso: ['ventriculo-direito'], tipo: 'camara' };
    if (tem('valva-mitral')) return { etapa: 've', oxi: true, acao: '⇕ valva abre: sangue desce', pulso: ['valva-mitral'], tipo: 'valva' };
    if (tem('ventriculo-esquerdo')) return { etapa: 've', oxi: true, acao: '⇑ contrai com força', pulso: ['ventriculo-esquerdo'], tipo: 'camara' };
    if (tem('valva-pulmonar')) return { etapa: 'pulm', oxi: false, acao: '⇕ valva abre: sangue sobe', pulso: ['valva-pulmonar'], tipo: 'vasos' };
    if (tem('valva-aortica')) return { etapa: 'art', oxi: true, acao: '⇕ valva abre: sangue sobe', pulso: ['valva-aortica'], tipo: 'vasos' };
    if (tem('capilares-pulmonares')) return { etapa: 'pulm', oxi: false, troca: true, acao: 'CO₂ sai · O₂ entra', pulso: [], tipo: 'capilar', capilar: 'capilares-pulmonares' };
    if (tem('capilares-sistemicos')) return { etapa: 'tec', oxi: true, troca: true, acao: 'O₂ sai · CO₂ entra', pulso: [], tipo: 'capilar', capilar: 'capilares-sistemicos' };
    if (algum(/^a-pulmonares|^a-tronco-pulmonar/)) return { etapa: 'pulm', oxi: false, acao: '→ sangue venoso aos pulmões', pulso: [], tipo: 'vasos' };
    if (tem('v-pulmonares')) return { etapa: 'pulm', oxi: true, acao: '→ sangue oxigenado volta', pulso: [], tipo: 'vasos' };
    if (algum(/^a-/)) return { etapa: 'art', oxi: true, acao: '→ sangue arterial', pulso: [], tipo: 'vasos' };
    return { etapa: 'veias', oxi: false, acao: '→ sangue venoso volta', pulso: [], tipo: 'vasos' };
}
const COR_OXI = new THREE.Color('#ff4d4d'), COR_VEN = new THREE.Color('#4f86ff'), tmpC = new THREE.Color();
const acaoDiv = document.createElement('div');
acaoDiv.className = 'trajeto-acao';
acaoDiv.hidden = true;
palco.appendChild(acaoDiv);
function centroDoPasso(p) {
    const b = new THREE.Box3();
    for (const id of p.ids) { const c = centroDe(id), r = raioDe(id); b.expandByPoint(c.clone().addScalar(r * 0.6)); b.expandByPoint(c.clone().addScalar(-r * 0.6)); }
    return { centro: b.getCenter(new THREE.Vector3()), raio: Math.max(b.getSize(new THREE.Vector3()).length() / 2, 0.12) };
}
// passo sem vasos (câmara, valva): um "jato" de sangue que vem da estrutura do passo anterior e entra nesta
function jato(de, para) {
    const meio = de.clone().lerp(para, 0.5).add(new THREE.Vector3(0, 0, 0.02));
    const c = new THREE.QuadraticBezierCurve3(de, meio, para);
    return { id: null, pts: c.getSpacedPoints(40), L: c.getLength(), r: 0.004 };
}
function irPasso(i) {
    const passos = trajeto.rota.passos;
    trajeto.i = (i + passos.length) % passos.length;
    const p = passos[trajeto.i];
    const info = analisarPasso(p);
    trajeto.info = info;
    trajeto.conjunto = new Set(p.ids.flatMap((id) => descendentes(id)));
    trajeto.curvas = amostras.filter((a) => trajeto.conjunto.has(a.id));
    const alvo = centroDoPasso(p);
    trajeto.centro = alvo.centro;
    trajeto.nuvem = [];
    if (info.tipo === 'capilar') {
        trajeto.nuvem = (CAPILARES[info.capilar] || []).flatMap(([c, t]) => Array.from({ length: 10 }, () => ({
            c: new THREE.Vector3(...c), t, a: Math.random() * Math.PI * 2, b: Math.random() * Math.PI, v: 0.6 + Math.random(),
        })));
    } else if (!trajeto.curvas.length || info.tipo === 'camara' || info.tipo === 'valva') {
        const prev = passos[(trajeto.i - 1 + passos.length) % passos.length];
        trajeto.curvas = [...trajeto.curvas, jato(centroDoPasso(prev).centro, alvo.centro.clone())];
    }
    trajeto.ultimo = performance.now();
    $('trajeto-titulo').textContent = trajeto.rota.nome;
    $('trajeto-passo').textContent = `${trajeto.i + 1}/${passos.length} · ${p.ids.map((id) => nomeDe(id)).slice(0, 4).join(', ')}${p.ids.length > 4 ? '…' : ''}`;
    $('trajeto-texto').textContent = p.texto;
    $('trajeto-pausa').textContent = trajeto.auto ? 'Pausar' : 'Continuar';
    const k = ETAPAS.findIndex((e) => e[0] === info.etapa);
    $('trajeto-mapa').innerHTML = '';
    ETAPAS.forEach(([, nome, oxi], j) => {
        const s = document.createElement('span');
        s.textContent = nome;
        if (j === k) s.className = 'agora ' + ((info.troca ? !info.oxi : oxi) ? 'oxi' : 'ven');
        else if (j < k) s.className = 'feito';
        $('trajeto-mapa').appendChild(s);
    });
    acaoDiv.textContent = info.acao;
    acaoDiv.hidden = false;
    aplicarVisual();
    enquadrar(alvo.centro, alvo.raio);
}
function animarTrajeto(tempo) {
    if (!trajeto.ativo) { acaoDiv.hidden = true; return; }
    const dt = tempo - trajeto.ultimo;
    if (trajeto.auto && dt > 6500) irPasso(trajeto.i + 1);
    $('trajeto-progresso').style.width = trajeto.auto ? Math.min(100, dt / 65) + '%' : '0';
    posicionar(acaoDiv, trajeto.centro);
    const info = trajeto.info;
    const brilho = 0.35 + 0.3 * Math.sin(tempo / 180);
    for (const id of trajeto.conjunto) { const m = malhas.get(id); if (m) { m.material.emissive.set(0xfff0a0); m.material.emissiveIntensity = brilho * (porId(id).camada === 'vasos' ? 0.5 : 0.6); } }
    // a estrutura do passo "trabalha": câmara contrai/enche, valva abre e fecha (ritmo de ~1 ciclo por segundo)
    const ciclo = (dt / 1000) % 1, onda = Math.pow(Math.sin(ciclo * Math.PI), 2);
    for (const id of info.pulso) {
        for (const f of folhas(id)) {
            const m = malhas.get(f);
            if (!m) continue;
            const base = m.userData.escala || 1;
            const kk = info.tipo === 'valva' ? 1 + 0.35 * onda : id.startsWith('ventriculo') ? 1 - 0.14 * onda : 1 + 0.1 * onda;
            const c = m.userData.centroEscala || (centroCoracao[f] ||= centroDe(f));
            m.scale.setScalar(base * kk);
            m.position.copy(c).multiplyScalar(1 - base * kk);
        }
    }
    // partículas do sangue na cor certa (vermelho = rico em O₂, azul = pobre), andando no sentido do fluxo
    let n = 0;
    const u0 = (dt / 1800) % 1;
    const cor = info.oxi ? COR_OXI : COR_VEN;
    for (const a of trajeto.curvas) {
        const q = a.id ? 5 : 9;
        for (let k = 0; k < q && n < MAX_TRAC; k++) {
            const pos = pontoEm(a, (u0 + k / q) % 1);
            const s = Math.max(a.r * 1.1, 0.0035);
            tmpM.compose(pos, tmpQ, tmpS.set(s, s, s));
            tracadores.setColorAt(n, cor);
            tracadores.setMatrixAt(n++, tmpM);
        }
    }
    // capilares: as partículas giram na rede e mudam de cor (troca de gases)
    if (trajeto.nuvem.length) {
        const mix = Math.min(1, (dt % 3000) / 2200);
        tmpC.copy(info.oxi ? COR_OXI : COR_VEN).lerp(info.oxi ? COR_VEN : COR_OXI, mix);
        for (const p of trajeto.nuvem) {
            if (n >= MAX_TRAC) break;
            const a = p.a + tempo / 1000 * p.v;
            tmpV.set(Math.cos(a) * Math.sin(p.b), Math.cos(p.b), Math.sin(a) * Math.sin(p.b)).multiplyScalar(p.t * 0.8).add(p.c);
            const s = 0.0045;
            tmpM.compose(tmpV, tmpQ, tmpS.set(s, s, s));
            tracadores.setColorAt(n, tmpC);
            tracadores.setMatrixAt(n++, tmpM);
        }
    }
    tracadores.count = n;
    tracadores.visible = n > 0;
    tracadores.instanceMatrix.needsUpdate = true;
    if (tracadores.instanceColor) tracadores.instanceColor.needsUpdate = true;
}
$('trajeto-ant').addEventListener('click', () => { trajeto.auto = false; irPasso(trajeto.i - 1); });
$('trajeto-prox').addEventListener('click', () => { trajeto.auto = false; irPasso(trajeto.i + 1); });
$('trajeto-pausa').addEventListener('click', () => { trajeto.auto = !trajeto.auto; trajeto.ultimo = performance.now(); $('trajeto-pausa').textContent = trajeto.auto ? 'Pausar' : 'Continuar'; });
$('trajeto-fechar').addEventListener('click', pararTrajeto);
$('bt-trajeto').addEventListener('click', () => (trajeto.ativo ? pararTrajeto() : iniciarTrajeto($('rota').value)));
$('bt-fluxo').addEventListener('click', () => ligarFluxo(!fluxo));
$('vel-fluxo').addEventListener('input', (e) => { velFluxo = e.target.value / 100; });

/* ================= espécie e variações do corpo humano ================= */
const ALTURA_PADRAO = { homem: 175, mulher: 163, crianca: 128 };
const ORIGINAIS = new Map(); // id -> posições originais (para refazer a deformação)
const gs_ = (x, c, s) => Math.exp(-(((x - c) / s) ** 2));
const passo = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Proporções de cada modelo, mantendo o topo da cabeça em ~1,75 m; a altura escolhida é aplicada depois. */
function deformar(p, tipo, pele) {
    if (tipo === 'mulher') {
        // ombros mais estreitos, cintura marcada, quadril (pelve) mais largo; mamas na pele
        p.x *= 1 - 0.1 * gs_(p.y, 1.42, 0.08) - 0.06 * gs_(p.y, 1.07, 0.06) + 0.085 * gs_(p.y, 0.92, 0.075);
        p.z *= 1 - 0.04 * gs_(p.y, 1.07, 0.08);
        if (pele && p.z > 0.02) for (const s of [1, -1]) {
            const d2 = ((p.x - s * 0.088) / 0.052) ** 2 + ((p.y - 1.295) / 0.05) ** 2;
            if (d2 < 4) p.z += 0.032 * Math.exp(-d2) * passo(0.02, 0.07, p.z);
        }
    } else if (tipo === 'crianca') {
        // cabeça proporcionalmente maior (≈ 1/6 da altura) e pernas mais curtas; tronco e membros mais finos
        const y = p.y;
        const ny = y < 0.9 ? y * 0.74 : y < 1.47 ? 0.666 + (y - 0.9) * 0.86 : 0.666 + 0.4902 + (y - 1.47);
        const k = 0.84 + 0.16 * passo(1.44, 1.52, y);
        p.x *= k; p.z *= k + (1 - k) * 0.35;
        p.y = ny * (1.75 / (1.1562 + 0.28));
    }
}
function aplicarCorpo() {
    const tipo = corpoVar.tipo, s = corpoVar.altura / 175;
    const v = new THREE.Vector3();
    for (const [id, m] of malhas) {
        if (m.userData.especie !== 'humano') continue;
        const pos = m.geometry.attributes.position;
        if (!ORIGINAIS.has(id)) { if (tipo === 'homem' && s === 1) continue; ORIGINAIS.set(id, pos.array.slice()); }
        const o = ORIGINAIS.get(id), a = pos.array, pele = porId(id).camada === 'pele';
        for (let i = 0; i < a.length; i += 3) {
            v.set(o[i], o[i + 1], o[i + 2]);
            deformar(v, tipo, pele);
            a[i] = v.x * s; a[i + 1] = v.y * s; a[i + 2] = v.z * s;
        }
        pos.needsUpdate = true;
        m.geometry.computeBoundingBox();
        m.geometry.computeBoundingSphere();
    }
    // trilhas do fluxo sanguíneo acompanham o corpo
    for (const a of amostras) {
        a.orig ||= a.pts.map((q) => q.clone());
        a.pts.forEach((q, i) => { q.copy(a.orig[i]); deformar(q, tipo, false); q.multiplyScalar(s); });
    }
    caches.centro.clear(); caches.raio.clear();
    $('corpo-altura-v').textContent = `${corpoVar.altura} cm`;
}
function mudarEspecie(nova, focar = true) {
    especie = ESPECIES[nova] ? nova : 'humano';
    $('especie').value = especie;
    $('var-humano').hidden = especie !== 'humano';
    $('especie-resumo').textContent = ESPECIES[especie].resumo;
    if (selecionada && (porId(selecionada).especie || 'humano') !== especie) selecionar(null);
    if (isolada) mostrarTudo();
    if (especie !== 'humano' && fluxo) ligarFluxo(false);
    if (especie !== 'humano' && trajeto.ativo) pararTrajeto();
    $('bt-fluxo').disabled = especie !== 'humano';
    aplicarVisual();
    montarLista();
    if (focar) focarCorpo();
}
for (const [k, v] of Object.entries(ESPECIES)) {
    const o = document.createElement('option');
    o.value = k; o.textContent = `${v.nome} (${v.latim})`;
    $('especie').appendChild(o);
}
$('especie').addEventListener('change', (e) => { mudarEspecie(e.target.value); marcarAlterado(); });
$('corpo-tipo').addEventListener('change', (e) => {
    corpoVar.tipo = e.target.value;
    corpoVar.altura = ALTURA_PADRAO[corpoVar.tipo];
    $('corpo-altura').value = corpoVar.altura;
    aplicarCorpo(); montarPinos(); focarCorpo(); marcarAlterado();
});
$('corpo-altura').addEventListener('input', (e) => { corpoVar.altura = +e.target.value; aplicarCorpo(); montarPinos(); marcarAlterado(); });
$('corpo-altura').addEventListener('change', () => focarCorpo());

/* ================= painel: camadas, filtros, lista ================= */
function montarCamadas() {
    const box = $('camadas');
    for (const [k, nome] of Object.entries(CAMADAS)) {
        const linha = document.createElement('div');
        linha.className = 'camada';
        linha.innerHTML = `<label class="caixa"><input type="checkbox" checked data-camada="${k}"> ${nome}</label>
            <input type="range" min="0" max="100" value="${Math.round(estadoCamadas[k].opacidade * 100)}" data-opac="${k}" aria-label="Opacidade de ${nome}">`;
        box.appendChild(linha);
    }
    box.addEventListener('input', (ev) => {
        const t = ev.target;
        if (t.dataset.camada) estadoCamadas[t.dataset.camada].visivel = t.checked;
        if (t.dataset.opac) estadoCamadas[t.dataset.opac].opacidade = t.value / 100;
        aplicarVisual();
        marcarAlterado();
    });
}
function sincronizarCamadas() {
    for (const [k, c] of Object.entries(estadoCamadas)) {
        const a = document.querySelector(`[data-camada="${k}"]`), b = document.querySelector(`[data-opac="${k}"]`);
        if (a) a.checked = c.visivel;
        if (b) b.value = Math.round(c.opacidade * 100);
    }
}
function montarFiltro() {
    const s = $('filtro-sistema');
    for (const [k, v] of Object.entries(SISTEMAS)) {
        const o = document.createElement('option');
        o.value = k;
        o.textContent = v.nome;
        s.appendChild(o);
    }
    s.addEventListener('change', () => { aplicarVisual(); montarLista(); });
}
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function montarLista() {
    const ul = $('lista-estruturas');
    const q = norm($('busca').value.trim());
    const filtro = $('filtro-sistema').value;
    ul.innerHTML = '';
    for (const e of ESTRUTURAS) {
        if ((e.especie || 'humano') !== especie) continue;
        const alvo = norm(e.nome + ' ' + (e.latim || '') + ' ' + (det[e.id]?.nome || ''));
        if (q && !alvo.includes(q)) continue;
        if (filtro && !descendentes(e.id).some((i) => porId(i).sistema === filtro)) continue;
        const prof = q ? 0 : ancestrais(e.id).length;
        const li = document.createElement('li');
        li.dataset.id = e.id;
        li.style.paddingLeft = 8 + prof * 14 + 'px';
        li.innerHTML = `<span></span><span class="ponto" style="background:${e.camada === 'vasos' && VASOS[e.id] ? (VASOS[e.id].oxi ? '#d8323f' : '#3a6fd6') : SISTEMAS[e.sistema].cor}"></span>`;
        li.firstChild.textContent = nomeDe(e.id) + (det[e.id]?.nota || det[e.id]?.campos ? ' ✎' : '') + (e.grupo ? ' ▸' : '');
        if (prof) li.classList.add('sub');
        li.classList.toggle('ativo', e.id === selecionada);
        li.addEventListener('click', () => selecionar(e.id, true));
        ul.appendChild(li);
    }
}
function marcarLista() { document.querySelectorAll('#lista-estruturas li').forEach((li) => li.classList.toggle('ativo', li.dataset.id === selecionada)); }
function listarNotas() {
    const n = Object.values(det).filter((d) => d.nota || d.campos?.length).length;
    $('total-notas').textContent = n ? `${n} estrutura(s) com anotações` : 'nenhuma anotação';
    montarLista();
}
$('busca').addEventListener('input', montarLista);
$('busca').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { const li = document.querySelector('#lista-estruturas li'); if (li) selecionar(li.dataset.id, true); }
});
$('bt-isolar').addEventListener('click', () => (isolada ? mostrarTudo() : selecionada && isolar(selecionada)));
$('bt-focar').addEventListener('click', () => selecionada && focarEm(selecionada));
$('bt-detalhar').addEventListener('click', () => selecionada && detalhar(selecionada));
$('bt-vista').addEventListener('click', () => { selecionar(null); focarCorpo(); });
document.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => girarPara(b.dataset.vista)));
document.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, select, .janela')) return;
    if (e.key === 'f' || e.key === 'F') { if (selecionada) focarEm(selecionada); }
    else if (e.key === 'F2' && selecionada && !somenteLeitura) { e.preventDefault(); renomear(selecionada); }
});

/* ================= quiz de localização ================= */
const quiz = { ativo: false, fila: [], atual: null, acertos: 0, rodada: 0, recorde: 0, tentativas: 0 };
function iniciarQuiz() {
    if (pr.ativo()) pr.sair();
    if (trajeto.ativo) pararTrajeto();
    const pool = ESTRUTURAS.filter((e) => (e.especie || 'humano') === especie && !e.pai && !e.id.endsWith('-pele') && !['pele', 'capilares', 'v-cardiacas'].includes(e.id) && folhas(e.id).length).map((e) => e.id).sort(() => Math.random() - 0.5);
    Object.assign(quiz, { ativo: true, fila: pool.slice(0, 10), acertos: 0, rodada: 0 });
    estadoCamadas.pele.visivel = false;
    sincronizarCamadas();
    selecionar(null);
    fecharFicha();
    $('quiz-area').hidden = false;
    $('bt-quiz').textContent = 'Encerrar quiz';
    proximaQuiz();
}
function proximaQuiz() {
    if (quiz.rodada >= quiz.fila.length) return fimQuiz();
    quiz.atual = quiz.fila[quiz.rodada];
    quiz.tentativas = 0;
    $('quiz-pergunta').textContent = `Clique em: ${porId(quiz.atual).nome}`;
    $('quiz-placar').textContent = `${quiz.rodada + 1}/10 · ${quiz.acertos} acerto(s) · as camadas por cima são atravessadas`;
}
function responderQuiz(id) {
    if (!id) return;
    const certo = id === quiz.atual;
    quiz.tentativas++;
    if (certo || quiz.tentativas >= 2) {
        if (certo && quiz.tentativas === 1) quiz.acertos++;
        selecionar(quiz.atual);
        aviso(certo ? (quiz.tentativas === 1 ? 'Acertou!' : 'Acertou na segunda tentativa.') : `Era: ${porId(quiz.atual).nome}`, certo ? 'ok' : 'erro');
        quiz.rodada++;
        setTimeout(() => { if (quiz.ativo) { selecionar(null); proximaQuiz(); } }, 1400);
    } else {
        aviso(`Isso é: ${nomeDe(id)}. Tente de novo.`, 'erro');
    }
}
function fimQuiz() {
    quiz.ativo = false;
    if (quiz.acertos > quiz.recorde) { quiz.recorde = quiz.acertos; marcarAlterado(); }
    $('quiz-pergunta').textContent = `Fim: ${quiz.acertos}/10. Recorde: ${quiz.recorde}/10.`;
    $('bt-quiz').textContent = 'Novo quiz';
}
$('bt-quiz').addEventListener('click', () => {
    if (quiz.ativo) { quiz.ativo = false; $('quiz-area').hidden = true; $('bt-quiz').textContent = 'Começar quiz'; selecionar(null); }
    else iniciarQuiz();
});

/* ================= modo preencher ================= */
// Rodada de 10 estruturas das camadas visíveis: a pessoa escreve o nome, o sistema e um dado conforme o tipo.
// Só realça na cena (não mexe no projeto); ao sair volta a seleção, o isolamento e a câmera de antes.
const pre = { id: null, antes: null, pool: [] };
const primeiraFrase = (t) => { const s = String(t || '').split(/(?<=\.)\s/)[0]; return s.length > 220 ? s.slice(0, 217) + '…' : s; };
function alvoPreencher(id) {
    const e = porId(id), cam = camadaDe(id);
    const sistema = { rotulo: 'Sistema', aceitos: SISTEMA_ACEITOS[e.sistema] || [e.sistema] };
    const tabela = { esqueleto: OSSOS, musculos: MUSCULOS, orgaos: ORGAOS, vasos: VASOS_PRE }[cam];
    if (!tabela?.[id]) { // dentes, suturas e animais trazem a pergunta na própria ficha
        const p = e.pre || {};
        return { id, nome: [...variacoesNome(e), ...(p.sin || [])], pergunta: p.pergunta || 'Que estrutura é esta?', campos: [sistema, ...(p.campos || [])], explicacao: primeiraFrase(e.funcao || e.local) };
    }
    const [sin, dado] = tabela[id];
    const nome = [...variacoesNome(e), ...sin];
    if (cam === 'esqueleto') return { id, nome, pergunta: 'Que osso (ou conjunto de ossos) é este?', campos: [sistema, { rotulo: 'Região do corpo', aceitos: dado }], explicacao: primeiraFrase(e.local) };
    if (cam === 'musculos') return { id, nome, pergunta: 'Que músculo é este?', campos: [sistema, { rotulo: 'Ação principal', aceitos: dado }], explicacao: primeiraFrase(e.funcao) };
    if (cam === 'orgaos') return { id, nome, pergunta: 'Que órgão (ou parte de órgão) é este?', campos: [sistema, { rotulo: 'Função principal (1 a 3 palavras)', aceitos: dado }], explicacao: primeiraFrase(e.funcao) };
    const tipo = e.tipo === 'veia' ? ['veia', 'venoso', 'venosa'] : ['artéria', 'arterial'];
    return { id, nome, pergunta: 'Que vaso sanguíneo é este?', campos: [sistema, { rotulo: 'Artéria ou veia?', aceitos: tipo }, { rotulo: 'De onde vem ou para onde vai', aceitos: dado }],
        explicacao: `${e.tipo === 'veia' ? 'Veia' : 'Artéria'}. De: ${e.origem} Para: ${e.destino}` };
}
function poolPreencher() {
    const filtro = $('filtro-sistema').value;
    const visivel = (f) => { const e = porId(f); return estadoCamadas[e.camada].visivel && e.camada !== 'pele' && (!filtro || e.sistema === filtro) && !herdado(f, 'oculto')[0]; };
    const tabelas = { esqueleto: OSSOS, musculos: MUSCULOS, orgaos: ORGAOS, vasos: VASOS_PRE };
    const ids = new Set([...Object.values(tabelas).flatMap((t) => Object.keys(t)), ...ESTRUTURAS.filter((e) => e.pre).map((e) => e.id)]);
    return [...ids].filter((id) => porId(id) && (porId(id).especie || 'humano') === especie && folhas(id).length
        && (tabelas[camadaDe(id)]?.[id] || porId(id).pre) && folhas(id).some(visivel));
}
const pr = modoPreencher({
    titulo: 'Preencher o corpo',
    alvos: () => pre.pool.map(alvoPreencher),
    destacar: (alvo) => { pre.id = alvo.id; fecharFicha(); rotulo.hidden = true; aplicarVisual(); enquadrar(centroDe(alvo.id), Math.max(raioDe(alvo.id) * 1.4, 0.16)); },
    limpar: () => {
        pre.id = null;
        const a = pre.antes;
        pre.antes = null;
        $('bt-preencher').textContent = 'Modo preencher';
        if (!a) { aplicarVisual(); return; }
        isolada = a.iso;
        if (isolada) { $('bt-isolar').classList.add('ativo'); $('bt-isolar').textContent = 'Mostrar tudo'; }
        selecionar(a.sel);
        animarCamera(a.cam, a.alvo, 800);
    },
});
function iniciarPreencher() {
    if (pr.ativo()) { pr.sair(); return; }
    const pool = poolPreencher();
    if (!pool.length) { aviso('Deixe alguma camada visível (ossos, músculos, órgãos ou vasos) para praticar.', 'erro'); return; }
    if (quiz.ativo) { quiz.ativo = false; $('quiz-area').hidden = true; $('bt-quiz').textContent = 'Começar quiz'; }
    if (trajeto.ativo) pararTrajeto();
    if (modo.mover) { modo.mover = null; palco.classList.remove('modo-mover'); }
    pre.pool = pool;
    pre.antes = { sel: selecionada, iso: isolada, cam: camera.position.clone(), alvo: controles.target.clone() };
    isolada = null;
    $('bt-isolar').classList.remove('ativo');
    $('bt-isolar').textContent = 'Isolar';
    selecionar(null);
    $('bt-preencher').textContent = 'Sair do modo preencher';
    pr.iniciar();
}
$('bt-preencher').addEventListener('click', iniciarPreencher);

/* ================= exportar ================= */
$('bt-png').addEventListener('click', () => {
    renderer.render(cena, camera);
    renderer.domElement.toBlob((b) => baixar(nomeProjeto() + '.png', b), 'image/png');
});
$('bt-notas').addEventListener('click', () => {
    const linhas = [`# ${nomeProjeto()}`, ''];
    for (const e of ESTRUTURAS) {
        const d = det[e.id];
        if (!d || !(d.nota || d.campos?.length || d.nome || d.subtitulo)) continue;
        linhas.push(`## ${d.nome ? d.nome + ' (' + e.nome + ')' : e.nome} — ${SISTEMAS[e.sistema].nome}`);
        if (d.subtitulo) linhas.push(`*${d.subtitulo}*`);
        if (d.nota) linhas.push(d.nota);
        for (const c of d.campos || []) linhas.push(`- **${c.chave}:** ${c.valor}`);
        linhas.push('');
    }
    if (pinos.length) {
        linhas.push('## Pinos', '');
        for (const p of pinos) linhas.push(`- **${p.titulo}**${p.estrutura ? ' (' + nomeDe(p.estrutura) + ')' : ''}${p.texto ? ': ' + p.texto : ''}`);
    }
    if (linhas.length === 2) { aviso('Ainda não há anotações.', 'erro'); return; }
    baixar(nomeProjeto() + '.md', linhas.join('\n'), 'text/markdown');
});

/* ================= projetos ================= */
function limpar() {
    if (pr.ativo()) pr.sair();
    det = {};
    pinos = [];
    resetCamadas();
    quiz.recorde = 0;
    isolada = null;
    $('filtro-sistema').value = '';
    Object.assign(corpoVar, { tipo: 'homem', altura: 175 });
    $('corpo-tipo').value = 'homem'; $('corpo-altura').value = 175;
    aplicarCorpo();
    mudarEspecie('humano', false);
    sincronizarCamadas();
    if (trajeto.ativo) pararTrajeto();
    ligarFluxo(false);
    montarPinos();
    selecionar(null);
    listarNotas();
    focarCorpo();
}
const ehObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
iniciarLab({
    obterDados: () => {
        const notas = {};
        for (const [id, d] of Object.entries(det)) if (d.nota) notas[id] = d.nota;
        return {
            versao: 2, especie, corpo: { ...corpoVar }, notas, detalhes: det, pinos, camadas: estadoCamadas, recordeQuiz: quiz.recorde,
            selecionada: pre.antes ? pre.antes.sel : selecionada, isolada: pre.antes ? pre.antes.iso : isolada, fluxo,
            camera: camera.position.toArray().map(arred), alvo: controles.target.toArray().map(arred),
        };
    },
    aplicarDados: (d) => {
        det = {};
        if (ehObj(d.detalhes)) for (const [id, v] of Object.entries(d.detalhes)) if (porId(id) && ehObj(v)) det[id] = v;
        // formato antigo: { notas: { id: texto } }
        if (ehObj(d.notas)) for (const [id, txt] of Object.entries(d.notas)) if (porId(id) && typeof txt === 'string' && txt.trim() && !det[id]?.nota) det[id] = { ...(det[id] || {}), nota: txt };
        for (const k of Object.keys(estadoCamadas)) if (ehObj(d.camadas?.[k])) Object.assign(estadoCamadas[k], { visivel: d.camadas[k].visivel !== false, opacidade: Number(d.camadas[k].opacidade ?? estadoCamadas[k].opacidade) });
        pinos = Array.isArray(d.pinos) ? d.pinos.filter((p) => p && Array.isArray(p.pos) && p.pos.length === 3) : [];
        quiz.recorde = d.recordeQuiz || 0;
        if (ehObj(d.corpo) && ALTURA_PADRAO[d.corpo.tipo]) {
            corpoVar.tipo = d.corpo.tipo;
            corpoVar.altura = Math.min(210, Math.max(90, Math.round(+d.corpo.altura || ALTURA_PADRAO[d.corpo.tipo])));
        } else Object.assign(corpoVar, { tipo: 'homem', altura: 175 });
        $('corpo-tipo').value = corpoVar.tipo; $('corpo-altura').value = corpoVar.altura;
        aplicarCorpo();
        mudarEspecie(d.especie || 'humano', false);
        isolada = d.isolada && porId(d.isolada) ? d.isolada : null;
        sincronizarCamadas();
        if (Array.isArray(d.camera)) camera.position.fromArray(d.camera);
        if (Array.isArray(d.alvo)) controles.target.fromArray(d.alvo);
        montarPinos();
        listarNotas();
        ligarFluxo(!!d.fluxo);
        selecionar(d.selecionada && porId(d.selecionada) ? d.selecionada : null);
        if (isolada) { $('bt-isolar').classList.add('ativo'); $('bt-isolar').textContent = 'Mostrar tudo'; }
    },
    limpar,
});

/* ================= laço ================= */
function redimensionar() {
    const { clientWidth: w, clientHeight: h } = palco;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
}
new ResizeObserver(redimensionar).observe(palco);

const tmp = new THREE.Vector3();
function posicionar(div, p) {
    tmp.copy(p).project(camera);
    const vis = tmp.z < 1 && Math.abs(tmp.x) < 1.2 && Math.abs(tmp.y) < 1.2;
    div.style.display = vis ? '' : 'none';
    div.style.left = ((tmp.x + 1) / 2) * palco.clientWidth + 'px';
    div.style.top = ((1 - tmp.y) / 2) * palco.clientHeight + 'px';
}
function quadro(agora) {
    if (anim) anim(agora);
    controles.update();
    atualizarFluxo(agora);
    baterCoracao(agora);
    animarTrajeto(agora);
    renderer.render(cena, camera);
    if (selecionada && !rotulo.hidden) posicionar(rotulo, centroDe(selecionada));
    for (const div of camadaRotulos.children) posicionar(div, div._topo);
    requestAnimationFrame(quadro);
}

if (somenteLeitura) document.body.classList.add('medicina-leitura');
montarCamadas();
mudarEspecie('humano', false);
montarFiltro();
montarPinos();
listarNotas();
// link direto: /medicina/laboratorio?estrutura=coracao
const inicial = new URLSearchParams(location.search).get('estrutura');
selecionar(inicial && porId(inicial) ? inicial : null, !!(inicial && porId(inicial)));
redimensionar();
requestAnimationFrame(quadro);
