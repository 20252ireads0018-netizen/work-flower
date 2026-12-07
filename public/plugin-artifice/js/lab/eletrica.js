/*
 * Laboratório de engenharia elétrica — Bancada de circuitos.
 * Editor de esquemas 2D em SVG (grade, pan, zoom suave), simulador MNA em tempo real (eletrica-sim.js),
 * depurador (eletrica-depurar.js), modelos e teoria (eletrica-dados.js), osciloscópio, exportação SVG/PNG/netlist SPICE.
 */
import {
    iniciarLab, aviso, baixar, marcarAlterado, menuContexto, pedirTexto, pedirCor, pedirDetalhes,
    mostrarFicha, fecharFicha, somenteLeitura, nomeProjeto, PALETA,
} from 'lab-comum';
import { G, TIPOS, CATEGORIAS, CORES_LED, si, lerSI, terminais, caixaMundo, caminhoFio, novoComponente, normalizar, nomesTerminais } from './eletrica-pecas.js';
import { montarRede, Simulador, passoAutomatico, paramDiodo } from './eletrica-sim.js';
import { depurar, e12 } from './eletrica-depurar.js';
import { MODELOS as CIRCUITOS, CONTEUDO, LIVROS, LIVROS_CURTO } from './eletrica-dados.js';
import { instalarPreencher } from './eletrica-preencher.js';
import { instalarArduino } from './eletrica-arduino.js';

const RO = somenteLeitura;
const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const snap = (v) => Math.round(v / G) * G;
const mesmo = (p, q) => p[0] === q[0] && p[1] === q[1];
const CORES_OSC = ['#ffd166', '#4de2c5', '#ff8a5b', '#8fb3ff', '#e879f9', '#7bd88f'];

/* ---------- estado ---------- */

let circ = { comps: [], fios: [] };
let seq = 1;
const vista = { x: 0, y: 0, z: 1 };
const alvo = { x: 0, y: 0, z: 1 };
let sel = new Set();
let pilhaDesfazer = [], pilhaRefazer = [];
let rede = null, sim = null;
let rodando = true;
const cfg = { vel: 'auto', dt: 'auto', metodo: 'be', janela: 'auto', coresTensao: false, valores: true, correntes: true };
let canais = [];
let amostras = [], ultimaAmostra = -Infinity;
let modoFio = false, espaco = false;
let arr = null;          // arrasto em andamento
let grudado = null;      // componentes presos ao cursor (colocar/mover)
let areaTransf = null;
let destaque = new Set(), destaqueAte = 0;
let offsets = new Float64Array(0);
let queimadosAvisados = new Set();
let assinatura = '';
let ultimoMouse = [0, 0];
let preencher = null;    // modo preencher (montado no fim)

/* ---------- palco SVG ---------- */

const palco = $('palco');
const svg = document.createElementNS(NS, 'svg');
svg.id = 'el-svg';
svg.setAttribute('tabindex', '0');
svg.innerHTML = `<defs><pattern id="el-grade" patternUnits="userSpaceOnUse" width="${5 * G}" height="${5 * G}">
    <path class="el-grade-fina" d="${[1, 2, 3, 4].map((i) => `M${i * G} 0V${5 * G}M0 ${i * G}H${5 * G}`).join('')}" vector-effect="non-scaling-stroke"/>
    <path class="el-grade-forte" d="M0 0V${5 * G}M0 0H${5 * G}" vector-effect="non-scaling-stroke"/></pattern></defs>
    <rect class="el-fundo" width="100%" height="100%" fill="url(#el-grade)"/>
    <g id="el-mundo"><g id="el-c-fios"></g><g id="el-c-nos"></g><path id="el-pontos"/><g id="el-c-comps"></g><g id="el-c-rot"></g><g id="el-c-sel"></g><g id="el-c-temp"></g></g>`;
palco.prepend(svg);
const mundo = $('el-mundo'), padrao = $('el-grade');
const camFios = $('el-c-fios'), camNos = $('el-c-nos'), camComps = $('el-c-comps'), camRot = $('el-c-rot'), camSel = $('el-c-sel'), camTemp = $('el-c-temp');
const pathPontos = $('el-pontos');

function aplicarVista() {
    const t = `translate(${vista.x} ${vista.y}) scale(${vista.z})`;
    mundo.setAttribute('transform', t);
    padrao.setAttribute('patternTransform', t);
}

function mundoDe(e) {
    const r = svg.getBoundingClientRect();
    return [(e.clientX - r.left - vista.x) / vista.z, (e.clientY - r.top - vista.y) / vista.z];
}
function telaDe(wx, wy) {
    const r = svg.getBoundingClientRect();
    return [r.left + vista.x + wx * vista.z, r.top + vista.y + wy * vista.z];
}

/* ---------- utilidades do circuito ---------- */

const porId = (id) => circ.comps.find((c) => c.id === id);
const fioPorId = (id) => circ.fios.find((f) => f.id === id);
const nomeTipo = (c) => TIPOS[c.tipo].nome;

function novoId(pref) { return pref + (seq++); }

function rotuloLivre(tipo) {
    const pre = TIPOS[tipo].prefixo;
    const usados = new Set(circ.comps.map((c) => c.rotulo));
    let n = 1;
    while (usados.has(pre + n)) n++;
    return pre + n;
}

function serializar(c) {
    const o = { id: c.id, tipo: c.tipo, x: c.x, y: c.y, rot: c.rot, esp: c.esp, rotulo: c.rotulo, p: { ...c.p } };
    if (c.cor) o.cor = c.cor;
    if (c.det) o.det = c.det;
    return o;
}
const estadoAtual = () => JSON.stringify({ comps: circ.comps.map(serializar), fios: circ.fios.map((f) => ({ ...f })) });

function registrar() {
    pilhaDesfazer.push(estadoAtual());
    if (pilhaDesfazer.length > 120) pilhaDesfazer.shift();
    pilhaRefazer = [];
}
function restaurar(json) {
    const d = JSON.parse(json);
    circ = { comps: d.comps.map(normalizar).filter(Boolean), fios: d.fios };
    sel = new Set([...sel].filter((id) => porId(id) || fioPorId(id)));
    mudou();
}
function desfazer() {
    if (RO || !pilhaDesfazer.length) return;
    pilhaRefazer.push(estadoAtual());
    restaurar(pilhaDesfazer.pop());
}
function refazer() {
    if (RO || !pilhaRefazer.length) return;
    pilhaDesfazer.push(estadoAtual());
    restaurar(pilhaRefazer.pop());
}

/** Depois de qualquer mudança no circuito: refaz a rede, o simulador (mantendo estados) e o desenho. */
function mudou({ marcar = true } = {}) {
    rede = montarRede(circ);
    sim = new Simulador(circ, rede, sim);
    offsets = new Float64Array(rede.arestas.length);
    canais = canais.filter((k) => k.id.startsWith('n:') || porId(k.id));
    render();
    painelSelecao();
    if (marcar) marcarAlterado();
    $('el-vazio').hidden = circ.comps.length > 0;
}

function adicionar(tipo, x, y, extra = {}) {
    const c = normalizar(novoComponente(tipo, x, y, extra));
    c.id = novoId('c');
    if (!c.rotulo && !TIPOS[tipo].semRotulo) c.rotulo = rotuloLivre(tipo);
    circ.comps.push(c);
    return c;
}

function adicionarFio(a, b, dobra = 'h', extra = {}) {
    if (mesmo(a, b)) return null;
    const f = { id: novoId('f'), a: [snap(a[0]), snap(a[1])], b: [snap(b[0]), snap(b[1])], dobra, ...extra };
    circ.fios.push(f);
    return f;
}

/** Move as pontas de fios que estavam em `antes[k]` para `depois[k]` (fios "elásticos"). */
function reconectar(antes, depois, ignorar = new Set()) {
    for (const f of circ.fios) {
        if (ignorar.has(f.id)) continue;
        for (const ponta of ['a', 'b']) {
            const k = antes.findIndex((p) => mesmo(p, f[ponta]));
            if (k >= 0) f[ponta] = [...depois[k]];
        }
    }
    circ.fios = circ.fios.filter((f) => !mesmo(f.a, f.b));
}

/** Parâmetro principal (o "valor") de um tipo. */
function paramPrincipal(c) {
    return Object.entries(TIPOS[c.tipo].params).find(([, d]) => !d.tipo && d.unid !== undefined && d.unid !== '°')?.[0];
}

/* ---------- desenho ---------- */

function estadoVisual(c) {
    const it = sim?.porId.get(c.id);
    return { ...(it?.e || {}), apertado: c.apertado };
}

function svgComp(c, exportar = false) {
    const t = TIPOS[c.tipo];
    const [x0, y0, x1, y1] = t.caixa;
    const e = exportar ? {} : estadoVisual(c);
    const classes = ['el-c'];
    if (!exportar) {
        if (e.queimado) classes.push('queimado');
        if (destaque.has(c.id)) classes.push('destaque');
        if (t.alternavel) classes.push('alternavel');
    }
    const trans = `translate(${c.x} ${c.y}) rotate(${c.rot * 90}) scale(${c.esp ? -1 : 1} 1)`;
    let h = `<g class="${classes.join(' ')}" data-id="${c.id}" transform="${trans}"${c.cor ? ` style="--el-traco:${esc(c.cor)}"` : ''}>`;
    if (!exportar) h += `<rect class="el-hit" x="${x0 - 4}" y="${y0 - 4}" width="${x1 - x0 + 8}" height="${y1 - y0 + 8}"/>`;
    h += t.desenhar(c, e);
    if (!exportar) {
        const terms = typeof t.terms === 'function' ? t.terms(c) : t.terms;
        terms.forEach(([tx, ty], k) => { h += `<circle class="el-term" data-term="${k}" cx="${tx}" cy="${ty}" r="6"/>`; });
        if (e.queimado && c.tipo !== 'fusivel') h += `<g class="el-fumaca"><circle cx="0" cy="-4" r="5"/><circle cx="6" cy="-12" r="4"/><circle cx="-2" cy="-19" r="3"/></g>`;
    }
    return h + '</g>';
}

function posRotulo(c) {
    const [x0, y0, x1, y1] = caixaMundo(c);
    if (x1 - x0 >= y1 - y0) return { x: (x0 + x1) / 2, y: y0 - 7, anc: 'middle', lx: (x0 + x1) / 2, ly: y1 + 15 };
    return { x: x1 + 7, y: (y0 + y1) / 2 - 4, anc: 'start', lx: x1 + 7, ly: (y0 + y1) / 2 + 12 };
}

function svgRotulo(c, exportar = false) {
    const t = TIPOS[c.tipo];
    if (t.semRotulo) return '';
    const p = posRotulo(c);
    const nom = t.nominal ? t.nominal(c) : '';
    let h = `<text class="el-rotulo"${exportar ? '' : ` data-rot="${c.id}"`} x="${p.x}" y="${p.y}" text-anchor="${p.anc}"><tspan class="el-rotulo-nome">${esc(c.rotulo)}</tspan>${nom ? ` <tspan class="el-rotulo-valor">${esc(nom)}</tspan>` : ''}</text>`;
    if (!exportar) h += `<text class="el-leitura${t.medidor ? ' medidor' : ''}" data-leit="${c.id}" x="${p.lx}" y="${p.ly}" text-anchor="${p.anc}"></text>`;
    return h;
}

function svgFio(f, exportar = false) {
    const pts = caminhoFio(f).map((p) => p.join(',')).join(' ');
    const st = f.cor ? ` style="stroke:${esc(f.cor)}"` : '';
    let h = `<polyline class="el-fio${sel.has(f.id) && !exportar ? ' sel' : ''}" data-fio="${f.id}" points="${pts}"${st}/>`;
    if (!exportar) h += `<polyline class="el-fio-hit" data-fio="${f.id}" points="${pts}"/>`;
    return h;
}

function svgNos() {
    let h = '';
    rede.pontos.forEach((p, i) => {
        const g = rede.grau[i];
        if (g >= 3) h += `<circle class="el-no" cx="${p[0]}" cy="${p[1]}" r="3.6"/>`;
    });
    for (const p of rede.pontasSoltas) { const [x, y] = rede.pontos[p]; h += `<circle class="el-solto" cx="${x}" cy="${y}" r="3.5"/>`; }
    return h;
}

const refs = { leit: new Map(), brilho: new Map(), rotor: new Map(), sonda: new Map(), fios: new Map() };

function render() {
    camFios.innerHTML = circ.fios.map((f) => svgFio(f)).join('');
    camNos.innerHTML = svgNos();
    camComps.innerHTML = circ.comps.map((c) => svgComp(c)).join('');
    camRot.innerHTML = circ.comps.map((c) => svgRotulo(c)).join('');
    renderSel();
    refs.leit.clear(); refs.brilho.clear(); refs.rotor.clear(); refs.sonda.clear(); refs.fios.clear();
    camRot.querySelectorAll('[data-leit]').forEach((el) => refs.leit.set(el.dataset.leit, el));
    camComps.querySelectorAll('.el-c').forEach((g) => {
        const id = g.dataset.id;
        const b = g.querySelector('.din-brilho'); if (b) refs.brilho.set(id, b);
        const r = g.querySelector('.din-rotor'); if (r) refs.rotor.set(id, r);
        const s = g.querySelector('.din-sonda'); if (s) refs.sonda.set(id, [s, g.querySelector('.din-sonda-txt')]);
    });
    camFios.querySelectorAll('polyline.el-fio').forEach((p) => refs.fios.set(p.dataset.fio, p));
    assinatura = assinar();
}

function renderSel() {
    let h = '';
    for (const id of sel) {
        const c = porId(id);
        if (c) {
            const [x0, y0, x1, y1] = caixaMundo(c);
            h += `<rect class="el-sel" x="${x0 - 6}" y="${y0 - 6}" width="${x1 - x0 + 12}" height="${y1 - y0 + 12}" rx="5"/>`;
        }
        const f = fioPorId(id);
        if (f && !RO) h += `<circle class="el-ponta" data-fio="${f.id}" data-ponta="a" cx="${f.a[0]}" cy="${f.a[1]}" r="5"/><circle class="el-ponta" data-fio="${f.id}" data-ponta="b" cx="${f.b[0]}" cy="${f.b[1]}" r="5"/>`;
    }
    camSel.innerHTML = h;
    camFios.querySelectorAll('polyline.el-fio').forEach((p) => p.classList.toggle('sel', sel.has(p.dataset.fio)));
}

function assinar() {
    if (!sim) return '';
    return circ.comps.map((c) => {
        const e = sim.porId.get(c.id)?.e || {};
        return (e.queimado ? 1 : 0) + '' + (e.ligado ? 1 : 0) + (c.apertado ? 1 : 0);
    }).join('');
}

/* ---------- leituras e animação ---------- */

function textoLeitura(c, m) {
    if (!m) return '';
    if (TIPOS[c.tipo].leitura) return TIPOS[c.tipo].leitura(c, m);
    switch (c.tipo) {
        case 'amperimetro': return si(m.I, 'A');
        case 'voltimetro': return si(m.V, 'V');
        case 'ohmimetro': { const R = m.V / 1e-3; return R > 4e7 || R < 0 ? 'OL' : si(R, 'Ω'); }
        case 'terra': return '';
    }
    if (!cfg.valores) return '';
    if (TIPOS[c.tipo].porta || c.tipo === 'entrada' || c.tipo === 'saida') return '';
    if (c.tipo === 'npn') return `Ic ${si(m.Ic, 'A')}`;
    if (c.tipo === 'motor') return `${Math.round(Math.abs((sim.porId.get(c.id).e.w || 0)) * 60 / (2 * Math.PI))} rpm`;
    if (['fonte_cc', 'bateria', 'fonte_ca', 'fonte_i'].includes(c.tipo)) return si(Math.abs(m.I), 'A');
    return `${si(m.V, 'V')} · ${si(m.I, 'A')}`;
}

function atualizarLeituras() {
    if (!sim) return;
    for (const c of circ.comps) {
        const it = sim.porId.get(c.id);
        if (!it) continue;
        const m = sim.medir(it);
        const el = refs.leit.get(c.id);
        if (el) el.textContent = textoLeitura(c, m);
        const b = refs.brilho.get(c.id);
        if (b) {
            let k = 0;
            if (c.tipo === 'led') k = it.e.queimado ? 0 : Math.min(1, Math.max(0, (it.e.imed ?? m.I) / c.p.In));
            else if (c.tipo === 'lampada') k = Math.min(1, Math.max(0, m.P / c.p.Pn));
            b.setAttribute('opacity', (k > 0.01 ? 0.15 + 0.7 * Math.sqrt(k) : 0).toFixed(3));
        }
        const s = refs.sonda.get(c.id);
        if (s) {
            const alto = m.v[0] > 2.5;
            s[0].classList.toggle('el-aceso', alto);
            if (s[1]) s[1].textContent = alto ? '1' : '0';
        }
    }
    if (cfg.coresTensao) {
        let vmax = 1e-9;
        for (let n = 1; n <= rede.N; n++) vmax = Math.max(vmax, Math.abs(sim.v(n)));
        for (const f of circ.fios) {
            const el = refs.fios.get(f.id);
            const i = rede.indice.get(f.a[0] + ',' + f.a[1]);
            if (!el || i === undefined) continue;
            const v = sim.v(rede.no[i]) / vmax;
            el.style.stroke = v >= 0 ? `color-mix(in srgb, #4fd1a1 ${Math.round(v * 100)}%, #6b7080)` : `color-mix(in srgb, #f2667a ${Math.round(-v * 100)}%, #6b7080)`;
        }
    }
}

function animarCorrentes(dtReal) {
    if (!sim || !cfg.correntes || sim.falhou) { pathPontos.setAttribute('d', ''); return; }
    const cur = sim.correntesFios();
    let imax = 0;
    for (const i of cur) imax = Math.max(imax, Math.abs(i));
    if (imax < 1e-7) { pathPontos.setAttribute('d', ''); return; }
    const passo = 16;
    let d = '';
    rede.arestas.forEach((e, k) => {
        const I = cur[k];
        if (Math.abs(I) < imax * 1e-3 || Math.abs(I) < 1e-7) return;
        const [ax, ay] = rede.pontos[e.a], [bx, by] = rede.pontos[e.b];
        const L = Math.hypot(bx - ax, by - ay);
        if (!L) return;
        if (rodando) offsets[k] = (offsets[k] + 90 * (I / imax) * dtReal) % passo;
        let s = offsets[k];
        if (s < 0) s += passo;
        for (; s < L; s += passo) {
            const x = ax + (bx - ax) * s / L, y = ay + (by - ay) * s / L;
            d += `M${x.toFixed(1)} ${y.toFixed(1)}h0.01`;
        }
    });
    pathPontos.setAttribute('d', d);
}

/* ---------- simulação contínua ---------- */

function velocidade() {
    if (cfg.vel !== 'auto') return Number(cfg.vel);
    return circ.comps.some((c) => c.tipo === 'fonte_ca') ? 0.02 : 1;
}
function passoDt() {
    const vel = velocidade();
    const base = cfg.dt === 'auto' ? passoAutomatico(circ) : Number(cfg.dt);
    return cfg.dt === 'auto' ? Math.max(base, vel / 60 / 300) : base;
}
function janela() {
    if (cfg.janela !== 'auto') return Number(cfg.janela);
    let f = 0;
    for (const c of circ.comps) if (c.tipo === 'fonte_ca') f = Math.max(f, c.p.f);
    return f > 0 ? 4 / f : 2;
}

let acumulado = 0, ultimoQuadro = performance.now(), ultimaLeitura = 0;
function quadro(agora) {
    const dtReal = Math.min(0.05, (agora - ultimoQuadro) / 1000);
    ultimoQuadro = agora;
    // vista suave
    for (const k of ['x', 'y', 'z']) {
        const d = alvo[k] - vista[k];
        vista[k] = Math.abs(d) < (k === 'z' ? 1e-4 : 0.05) ? alvo[k] : vista[k] + d * 0.2;
    }
    aplicarVista();
    if (rodando && sim && circ.comps.length) {
        const dt = passoDt();
        acumulado += velocidade() * dtReal;
        let n = Math.floor(acumulado / dt);
        const t0 = performance.now();
        let feitos = 0;
        while (feitos < n && feitos < 600) {
            if (!sim.passo(dt, cfg.metodo)) break;
            amostrar();
            feitos++;
            if ((feitos & 15) === 0 && performance.now() - t0 > 14) break;
        }
        acumulado = feitos < n ? 0 : acumulado - n * dt;
        for (const ev of sim.eventos.splice(0)) if (ev.tipo === 'fusivel') aviso(`O fusível ${ev.c.rotulo} queimou e abriu o circuito.`, 'erro');
        $('el-falha').hidden = !sim.falhou;
    }
    if (agora - ultimaLeitura > 90) {
        ultimaLeitura = agora;
        atualizarLeituras();
        const nova = assinar();
        if (nova !== assinatura) {
            for (const it of sim?.inst || []) {
                if (it.e.queimado && !queimadosAvisados.has(it.c.id) && it.c.tipo !== 'fusivel') {
                    queimadosAvisados.add(it.c.id);
                    aviso(`${it.c.rotulo} queimou! Use "Depurar" para ver por quê.`, 'erro');
                }
            }
            render();
        }
        if (destaque.size && agora > destaqueAte) { destaque.clear(); render(); }
        $('el-tempo').textContent = 't = ' + si(sim?.t || 0, 's', 4);
        if (abaAtual === 'simular' && agora - ultimaTabela > 400) { ultimaTabela = agora; tabelaMedicoes(); }
    }
    for (const [id, el] of refs.rotor) {
        const it = sim?.porId.get(id);
        if (!it) continue;
        it.e.ang = ((it.e.ang || 0) + Math.max(-0.6, Math.min(0.6, (it.e.w || 0) * velocidade() * dtReal))) % (2 * Math.PI);
        el.setAttribute('transform', `rotate(${(it.e.ang * 180 / Math.PI).toFixed(1)})`);
    }
    animarCorrentes(dtReal);
    desenharOsc();
    requestAnimationFrame(quadro);
}
let ultimaTabela = 0;

function definirRodando(v) {
    rodando = v;
    $('el-play').textContent = v ? '❚❚ Pausar' : '▶ Simular';
    $('el-play').classList.toggle('ativo', v);
    const b2 = $('el-sim-play');
    if (b2) b2.textContent = v ? '❚❚ Pausar' : '▶ Simular';
}
function reiniciarSim() {
    sim?.reiniciar();
    for (const c of circ.comps) delete c.apertado;
    queimadosAvisados.clear();
    amostras = []; ultimaAmostra = -Infinity; acumulado = 0;
    render();
}

/* ---------- osciloscópio ---------- */

function valorCanal(k) {
    if (k.id.startsWith('n:')) {
        const i = rede.indice.get(k.id.slice(2));
        return i === undefined ? NaN : sim.v(rede.no[i]);
    }
    const m = sim.medir(k.id);
    return m ? m[k.g] : NaN;
}
function nomeCanal(k) {
    if (k.id.startsWith('n:')) return 'V(nó ' + k.id.slice(2) + ')';
    const c = porId(k.id);
    return (k.g === 'P' ? 'P' : k.g) + '(' + (c?.rotulo || '?') + ')';
}
const UNID = { V: 'V', I: 'A', P: 'W' };
const unidCanal = (k) => (k.id.startsWith('n:') ? 'V' : UNID[k.g]);

function amostrar() {
    if (!canais.length) return;
    const J = janela();
    if (sim.t - ultimaAmostra < J / 700) return;
    ultimaAmostra = sim.t;
    amostras.push([sim.t, ...canais.map(valorCanal)]);
    let corte = 0;
    while (corte < amostras.length && amostras[corte][0] < sim.t - J) corte++;
    if (corte > 50) amostras.splice(0, corte);
}

function adicionarCanal(id, g) {
    if (canais.some((k) => k.id === id && k.g === g)) return aviso('Esse sinal já está no osciloscópio.');
    if (canais.length >= 6) canais.shift();
    canais.push({ id, g, cor: CORES_OSC.find((c) => !canais.some((k) => k.cor === c)) || CORES_OSC[0] });
    amostras = []; ultimaAmostra = -Infinity;
    $('el-osc').hidden = false;
    $('el-mostrar-osc').checked = true;
    listaCanais();
    marcarAlterado();
}

const oscCanvas = $('el-osc-tela');
function desenharOsc() {
    const caixa = $('el-osc');
    palco.classList.toggle('com-osc', !caixa.hidden);
    if (caixa.hidden) return;
    const dpr = window.artificeDPR || 1;
    const W = oscCanvas.clientWidth, H = oscCanvas.clientHeight;
    if (oscCanvas.width !== Math.round(W * dpr) || oscCanvas.height !== Math.round(H * dpr)) { oscCanvas.width = Math.round(W * dpr); oscCanvas.height = Math.round(H * dpr); }
    const g = oscCanvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(143,179,255,.10)';
    g.lineWidth = 1;
    for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(i * W / 10, 0); g.lineTo(i * W / 10, H); g.stroke(); }
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * H / 6); g.lineTo(W, i * H / 6); g.stroke(); }
    const J = janela(), t1 = sim?.t || 0, t0 = t1 - J;
    g.font = '11px "JetBrains Mono", monospace';
    g.fillStyle = '#6b7080';
    g.fillText(`janela ${si(J, 's')} · ${si(J / 10, 's')}/div`, W - 170, H - 8);
    if (!canais.length) { g.fillStyle = '#a2a6b3'; g.fillText('Sem canais. Botão direito num componente → Medir aqui.', 12, H / 2); return; }
    canais.forEach((k, ci) => {
        let lo = Infinity, hi = -Infinity;
        for (const a of amostras) { const v = a[ci + 1]; if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
        if (!Number.isFinite(lo)) { lo = -1; hi = 1; }
        lo = Math.min(lo, 0); hi = Math.max(hi, 0);
        if (hi - lo < 1e-12) { hi += 1e-3; lo -= 1e-3; }
        const pad = (hi - lo) * 0.08;
        lo -= pad; hi += pad;
        g.strokeStyle = k.cor;
        g.lineWidth = 1.6;
        g.beginPath();
        let primeiro = true;
        for (const a of amostras) {
            const v = a[ci + 1];
            if (!Number.isFinite(v)) continue;
            const x = (a[0] - t0) / J * W, y = H - (v - lo) / (hi - lo) * H;
            if (primeiro) { g.moveTo(x, y); primeiro = false; } else g.lineTo(x, y);
        }
        g.stroke();
        const atual = amostras.length ? amostras[amostras.length - 1][ci + 1] : NaN;
        g.fillStyle = k.cor;
        g.fillText(`${nomeCanal(k)} = ${si(atual, unidCanal(k))}   [${si(lo + pad, '')}… ${si(hi - pad, unidCanal(k))}]`, 10, 16 + ci * 15);
    });
}

function listaCanais() {
    const ul = $('el-canais');
    if (!ul) return;
    ul.innerHTML = canais.length ? canais.map((k, i) => `<li><span><i class="el-amostra" style="background:${k.cor}"></i>${esc(nomeCanal(k))}</span><button type="button" class="botao botao-fantasma botao-pequeno" data-i="${i}" aria-label="Remover">×</button></li>`).join('')
        : '<li class="pequeno">Nenhum canal. Use “Medir aqui” no botão direito de um componente ou fio.</li>';
    ul.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { canais.splice(Number(b.dataset.i), 1); amostras = []; ultimaAmostra = -Infinity; listaCanais(); }));
}

/* ---------- vista ---------- */

function enquadrar(ids = null) {
    const cs = ids ? circ.comps.filter((c) => ids.includes(c.id)) : circ.comps;
    const fs = ids ? circ.fios.filter((f) => ids.includes(f.id)) : circ.fios;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of cs) { const b = caixaMundo(c); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
    for (const f of fs) for (const p of [f.a, f.b]) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    const topo = 50, W = svg.clientWidth || 800, H = (svg.clientHeight || 600) - topo - ($('el-osc').hidden ? 0 : 190);
    if (!Number.isFinite(x0)) { alvo.z = 1; alvo.x = W / 2; alvo.y = H / 2; return; }
    const m = 50;
    const z = Math.min(2.2, Math.max(0.25, Math.min((W - 2 * m) / Math.max(x1 - x0, 1), (H - 2 * m) / Math.max(y1 - y0, 1))));
    alvo.z = z;
    alvo.x = W / 2 - (x0 + x1) / 2 * z;
    alvo.y = topo + H / 2 - (y0 + y1) / 2 * z;
}

svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const wx = (sx - alvo.x) / alvo.z, wy = (sy - alvo.y) / alvo.z;
    const z = Math.min(4, Math.max(0.15, alvo.z * Math.exp(-e.deltaY * 0.0015 * (e.deltaMode === 1 ? 16 : 1))));
    alvo.z = z;
    alvo.x = sx - wx * z;
    alvo.y = sy - wy * z;
}, { passive: false });

/* ---------- interação com o mouse ---------- */

function alvoDe(e) {
    const t = e.target;
    return {
        ponta: t.closest?.('[data-ponta]'),
        term: t.closest?.('[data-term]'),
        comp: t.closest?.('.el-c'),
        fio: t.closest?.('[data-fio]'),
    };
}

function selecionar(ids, somar = false) {
    if (!somar) sel = new Set();
    for (const id of ids) sel.add(id);
    renderSel();
    painelSelecao();
}

svg.addEventListener('pointerdown', (e) => {
    svg.focus({ preventScroll: true });
    fecharFicha();
    const w = mundoDe(e);
    if (grudado) {
        if (e.button === 0) soltarGrudado();
        else if (e.button === 2) cancelarGrudado();
        return;
    }
    if (e.button === 1 || (e.button === 0 && (e.shiftKey || espaco))) {
        e.preventDefault();
        arr = { tipo: 'pan', sx: e.clientX, sy: e.clientY, vx: alvo.x, vy: alvo.y };
        svg.setPointerCapture(e.pointerId);
        svg.classList.add('arrastando');
        return;
    }
    if (e.button !== 0) return;
    if (preencher?.clicar(e)) return; // modo preencher: o clique pergunta sobre o componente (no soltar)
    svg.setPointerCapture(e.pointerId);
    const a = alvoDe(e);
    if (a.ponta && !RO) {
        const f = fioPorId(a.ponta.dataset.fio);
        arr = { tipo: 'ponta', f, ponta: a.ponta.dataset.ponta, orig: [...f[a.ponta.dataset.ponta]], moveu: false };
        return;
    }
    if (a.term && a.comp && !RO && !e.ctrlKey) {
        const c = porId(a.comp.dataset.id);
        const p = terminais(c)[Number(a.term.dataset.term)];
        arr = { tipo: 'fio', a: p, b: p, dobra: null };
        return;
    }
    if (a.comp) {
        const c = porId(a.comp.dataset.id);
        if (TIPOS[c.tipo].momentaneo) { c.apertado = true; render(); }
        if (e.ctrlKey) { if (sel.has(c.id)) sel.delete(c.id); else sel.add(c.id); renderSel(); painelSelecao(); } else if (!sel.has(c.id)) selecionar([c.id]);
        arr = { tipo: 'mover', c, ini: w, moveu: false, ex: e };
        return;
    }
    if (a.fio) {
        const f = fioPorId(a.fio.dataset.fio);
        if (e.ctrlKey) { if (sel.has(f.id)) sel.delete(f.id); else sel.add(f.id); renderSel(); } else if (!sel.has(f.id)) selecionar([f.id]);
        arr = { tipo: 'mover', f, ini: w, moveu: false, ex: e };
        return;
    }
    if (modoFio && !RO) {
        const p = [snap(w[0]), snap(w[1])];
        arr = { tipo: 'fio', a: p, b: p, dobra: null };
        return;
    }
    if (!e.ctrlKey) selecionar([]);
    arr = { tipo: 'caixa', a: w, b: w };
});

function iniciarMover() {
    registrar();
    const ids = [...sel];
    const comps = ids.map(porId).filter(Boolean);
    const fiosSel = new Set(ids.filter((id) => fioPorId(id)));
    // pontas de fios não selecionados presas aos terminais dos componentes movidos acompanham (fio elástico)
    const pontas = [];
    for (const c of comps) for (const p of terminais(c)) {
        for (const f of circ.fios) {
            if (fiosSel.has(f.id)) continue;
            for (const k of ['a', 'b']) if (mesmo(f[k], p)) pontas.push({ f, k, orig: [...f[k]] });
        }
    }
    arr.comps = comps.map((c) => ({ c, x: c.x, y: c.y }));
    arr.fios = [...fiosSel].map((id) => { const f = fioPorId(id); return { f, a: [...f.a], b: [...f.b] }; });
    arr.pontas = pontas;
    arr.moveu = true;
}

svg.addEventListener('pointermove', (e) => {
    const w = mundoDe(e);
    ultimoMouse = w;
    if (grudado) { moverGrudado(w); return; }
    if (!arr) return;
    if (arr.tipo === 'pan') {
        alvo.x = vista.x = arr.vx + e.clientX - arr.sx;
        alvo.y = vista.y = arr.vy + e.clientY - arr.sy;
        return;
    }
    if (arr.tipo === 'fio') {
        const b = [snap(w[0]), snap(w[1])];
        if (!arr.dobra) {
            const dx = Math.abs(w[0] - arr.a[0]), dy = Math.abs(w[1] - arr.a[1]);
            if (Math.max(dx, dy) > G * 0.6) arr.dobra = dx >= dy ? 'h' : 'v';
        }
        arr.b = b;
        const pts = caminhoFio({ a: arr.a, b, dobra: arr.dobra || 'h' }).map((p) => p.join(',')).join(' ');
        camTemp.innerHTML = `<polyline class="el-fio el-fio-novo" points="${pts}"/><circle class="el-ponta" cx="${b[0]}" cy="${b[1]}" r="4"/>`;
        return;
    }
    if (arr.tipo === 'ponta') {
        const p = [snap(w[0]), snap(w[1])];
        if (!mesmo(p, arr.f[arr.ponta])) {
            if (!arr.moveu) { registrar(); arr.moveu = true; }
            arr.f[arr.ponta] = p;
            camFios.innerHTML = circ.fios.map((f) => svgFio(f)).join('');
            renderSel();
        }
        return;
    }
    if (arr.tipo === 'mover') {
        if (RO) return;
        const dx = snap(w[0] - arr.ini[0]), dy = snap(w[1] - arr.ini[1]);
        if (!arr.moveu && Math.hypot(w[0] - arr.ini[0], w[1] - arr.ini[1]) * vista.z < 5) return;
        if (!arr.moveu) {
            if (arr.c?.apertado) { arr.c.apertado = false; }
            iniciarMover();
        }
        for (const o of arr.comps) { o.c.x = o.x + dx; o.c.y = o.y + dy; }
        for (const o of arr.fios) { o.f.a = [o.a[0] + dx, o.a[1] + dy]; o.f.b = [o.b[0] + dx, o.b[1] + dy]; }
        for (const o of arr.pontas) o.f[o.k] = [o.orig[0] + dx, o.orig[1] + dy];
        camFios.innerHTML = circ.fios.map((f) => svgFio(f)).join('');
        camComps.innerHTML = circ.comps.map((c) => svgComp(c)).join('');
        camRot.innerHTML = '';
        camNos.innerHTML = '';
        pathPontos.setAttribute('d', '');
        renderSel();
        return;
    }
    if (arr.tipo === 'caixa') {
        arr.b = w;
        const [x0, x1] = [Math.min(arr.a[0], w[0]), Math.max(arr.a[0], w[0])], [y0, y1] = [Math.min(arr.a[1], w[1]), Math.max(arr.a[1], w[1])];
        camTemp.innerHTML = `<rect class="el-caixa-sel" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>`;
    }
});

function fimArrasto(e) {
    if (preencher?.soltar(e)) return;
    if (!arr) return;
    const a = arr;
    arr = null;
    svg.classList.remove('arrastando');
    camTemp.innerHTML = '';
    if (a.tipo === 'fio') {
        if (!mesmo(a.a, a.b)) {
            registrar();
            const f = adicionarFio(a.a, a.b, a.dobra || 'h');
            mudou();
            if (f) selecionar([f.id]);
        }
        return;
    }
    if (a.tipo === 'ponta') {
        if (a.moveu) { circ.fios = circ.fios.filter((f) => !mesmo(f.a, f.b)); mudou(); }
        return;
    }
    if (a.tipo === 'mover') {
        if (a.c?.apertado) { a.c.apertado = false; render(); }
        if (a.moveu) {
            circ.fios = circ.fios.filter((f) => !mesmo(f.a, f.b));
            mudou();
            return;
        }
        // clique simples
        if (a.c) {
            const t = TIPOS[a.c.tipo];
            if (t.alternavel && !t.momentaneo) { alternar(a.c); return; }
            if (!t.momentaneo) mostrarFichaComp(a.c, e.clientX, e.clientY);
        }
        return;
    }
    if (a.tipo === 'caixa') {
        const [x0, x1] = [Math.min(a.a[0], a.b[0]), Math.max(a.a[0], a.b[0])], [y0, y1] = [Math.min(a.a[1], a.b[1]), Math.max(a.a[1], a.b[1])];
        if (x1 - x0 < 3 && y1 - y0 < 3) return;
        const dentro = (p) => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
        const ids = [
            ...circ.comps.filter((c) => { const b = caixaMundo(c); return b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0; }).map((c) => c.id),
            ...circ.fios.filter((f) => dentro(f.a) && dentro(f.b)).map((f) => f.id),
        ];
        selecionar(ids, e.ctrlKey);
    }
}
svg.addEventListener('pointerup', fimArrasto);
svg.addEventListener('pointercancel', fimArrasto);
svg.addEventListener('dblclick', (e) => {
    if (preencher?.ativo()) return;
    const a = alvoDe(e);
    if (a.comp) { const c = porId(a.comp.dataset.id); if (TIPOS[c.tipo].abrir) TIPOS[c.tipo].abrir(c); else mostrarFichaComp(c, e.clientX, e.clientY); }
});

function alternar(c) {
    if (c.tipo === 'chave') c.p.fechada = !c.p.fechada;
    else if (c.tipo === 'entrada') c.p.nivel = !c.p.nivel;
    else return;
    render();
    painelSelecao();
    marcarAlterado();
}

/* ---------- colocar componentes presos ao cursor ---------- */

function prender(comps, novo) {
    if (RO || !comps.length) return;
    const [cx, cy] = [comps[0].x, comps[0].y];
    grudado = { itens: comps.map((c) => ({ c, dx: c.x - cx, dy: c.y - cy, x: c.x, y: c.y })), novo };
    svg.classList.add('colocando');
    moverGrudado(ultimoMouse);
}
function moverGrudado(w) {
    const bx = snap(w[0]), by = snap(w[1]);
    for (const o of grudado.itens) { o.c.x = bx + o.dx; o.c.y = by + o.dy; }
    camComps.innerHTML = circ.comps.map((c) => svgComp(c)).join('');
    camRot.innerHTML = circ.comps.map((c) => svgRotulo(c)).join('');
    renderSel();
}
function soltarGrudado() {
    const g = grudado;
    grudado = null;
    svg.classList.remove('colocando');
    if (!g.novo) {
        const antes = g.itens.map((o) => terminais({ ...o.c, x: o.x, y: o.y }));
        const depois = g.itens.map((o) => terminais(o.c));
        reconectar(antes.flat(), depois.flat());
    }
    mudou();
}
function cancelarGrudado() {
    const g = grudado;
    grudado = null;
    svg.classList.remove('colocando');
    if (g.novo) {
        const ids = new Set(g.itens.map((o) => o.c.id));
        circ.comps = circ.comps.filter((c) => !ids.has(c.id));
        pilhaDesfazer.pop();
    } else for (const o of g.itens) { o.c.x = o.x; o.c.y = o.y; }
    sel = new Set([...sel].filter((id) => porId(id) || fioPorId(id)));
    mudou({ marcar: false });
}

function criar(tipo, x = null, y = null) {
    if (RO) return;
    registrar();
    if (x === null) {
        const c = adicionar(tipo, snap(ultimoMouse[0]), snap(ultimoMouse[1]));
        selecionar([c.id]);
        prender([c], true);
        aviso('Clique na bancada para posicionar (Esc cancela).');
    } else {
        const c = adicionar(tipo, snap(x), snap(y));
        selecionar([c.id]);
        mudou();
    }
}

/* ---------- edição ---------- */

function excluirSelecao() {
    if (RO || !sel.size) return;
    registrar();
    circ.comps = circ.comps.filter((c) => !sel.has(c.id));
    circ.fios = circ.fios.filter((f) => !sel.has(f.id));
    sel = new Set();
    mudou();
}

function girar(ids = [...sel], espelhar = false) {
    if (RO) return;
    const comps = ids.map(porId).filter(Boolean);
    if (!comps.length) return;
    registrar();
    for (const c of comps) {
        const antes = terminais(c);
        if (espelhar) c.esp = !c.esp; else c.rot = (c.rot + 1) % 4;
        reconectar(antes, terminais(c), new Set(ids));
    }
    mudou();
}

function copiar() {
    const comps = circ.comps.filter((c) => sel.has(c.id)).map(serializar);
    const fios = circ.fios.filter((f) => sel.has(f.id)).map((f) => ({ ...f }));
    if (!comps.length && !fios.length) return false;
    areaTransf = { comps, fios };
    return true;
}
function colar(pos = null) {
    if (RO || !areaTransf) return;
    registrar();
    const todos = [...areaTransf.comps.map((c) => [c.x, c.y]), ...areaTransf.fios.flatMap((f) => [f.a, f.b])];
    const minx = Math.min(...todos.map((p) => p[0])), miny = Math.min(...todos.map((p) => p[1]));
    const [dx, dy] = pos ? [snap(pos[0]) - minx, snap(pos[1]) - miny] : [2 * G, 2 * G];
    const novos = [];
    for (const o of areaTransf.comps) {
        const c = normalizar(JSON.parse(JSON.stringify(o)));
        c.id = novoId('c'); c.x += dx; c.y += dy;
        if (!TIPOS[c.tipo].semRotulo) c.rotulo = circ.comps.some((k) => k.rotulo === c.rotulo) ? rotuloLivre(c.tipo) : c.rotulo;
        circ.comps.push(c);
        novos.push(c.id);
    }
    for (const o of areaTransf.fios) {
        const f = adicionarFio([o.a[0] + dx, o.a[1] + dy], [o.b[0] + dx, o.b[1] + dy], o.dobra, o.cor ? { cor: o.cor } : {});
        if (f) novos.push(f.id);
    }
    areaTransf = { comps: areaTransf.comps.map((c) => ({ ...c, x: c.x + dx, y: c.y + dy })), fios: areaTransf.fios.map((f) => ({ ...f, a: [f.a[0] + dx, f.a[1] + dy], b: [f.b[0] + dx, f.b[1] + dy] })) };
    sel = new Set(novos);
    mudou();
}
function duplicar() { if (copiar()) colar(); }

function escalarValor(c, fator) {
    const k = paramPrincipal(c);
    if (!k || RO) return;
    const d = TIPOS[c.tipo].params[k];
    registrar();
    let v = c.p[k] * fator;
    if (d.min !== undefined) v = Math.max(d.min, v);
    if (d.max !== undefined) v = Math.min(d.max, v);
    c.p[k] = v;
    mudou();
    aviso(`${c.rotulo}: ${d.rotulo.toLowerCase()} = ${si(v, d.unid)}`);
}

async function editarValor(c) {
    const k = paramPrincipal(c);
    if (!k) { selecionar([c.id]); abrirAba('montar'); return; }
    const d = TIPOS[c.tipo].params[k];
    const txt = await pedirTexto({ titulo: `${c.rotulo} · ${d.rotulo}`, valor: si(c.p[k], d.unid).replace(/\s/g, ''), rotulo: `Valor em ${d.unid || 'unidades'} (aceita prefixos: 4k7, 100u, 2,2 m, 1M)` });
    if (txt === null) return;
    const v = lerSI(txt);
    if (v === null) return aviso('Valor inválido. Exemplos: 470, 4k7, 10u, 2.2m', 'erro');
    registrar();
    c.p[k] = v;
    normalizar(c);
    mudou();
}

async function renomear(c) {
    const t = await pedirTexto({ titulo: 'Rótulo', valor: c.rotulo, rotulo: 'Ex.: R1, C2, LED3', max: 24 });
    if (t === null || !t) return;
    registrar();
    c.rotulo = t;
    mudou();
}

async function detalhar(c) {
    const d = c.det || {};
    const r = await pedirDetalhes({ titulo: `Detalhes de ${c.rotulo || nomeTipo(c)}`, nome: d.nome || c.rotulo, subtitulo: d.subtitulo || nomeTipo(c), nota: d.nota || '', campos: d.campos || [] });
    if (!r) return;
    registrar();
    c.det = r;
    if (r.nome && r.nome !== c.rotulo && r.nome.length <= 24) c.rotulo = r.nome;
    mudou();
}

async function colorir(alvoC, cor) {
    if (cor === undefined) cor = await pedirCor(alvoC.cor || '#8fb3ff');
    if (cor === null) return;
    registrar();
    alvoC.cor = cor || '';
    mudou();
}

function menuCores(alvoC) {
    return [
        ...PALETA.map((c) => ({ rotulo: c, cor: c, acao: () => colorir(alvoC, c) })),
        '-',
        { rotulo: 'Personalizada…', acao: () => colorir(alvoC) },
        { rotulo: 'Cor padrão', acao: () => colorir(alvoC, '') },
    ];
}

/* ---------- ficha de um componente ---------- */

function regiaoNPN(m) {
    if (m.Ib < 1e-6) return 'corte';
    if (m.Vce < 0.3) return 'saturação';
    return 'ativa';
}

function infoComp(c) {
    const it = sim?.porId.get(c.id);
    const m = it ? sim.medir(it) : null;
    const linhas = [['Tipo', nomeTipo(c)]];
    for (const [k, d] of Object.entries(TIPOS[c.tipo].params)) {
        if (d.tipo === 'texto') continue;
        const v = c.p[k];
        linhas.push([d.rotulo, d.tipo === 'bool' ? (v ? 'sim' : 'não') : d.tipo === 'sel' ? d.opcoes[v] : (d.unid && d.unid !== '°' ? si(v, d.unid) : String(v).replace('.', ','))]);
    }
    let formula = '';
    if (m) {
        const P = m.P;
        switch (c.tipo) {
            case 'resistor':
                linhas.push(['Tensão', si(m.V, 'V')], ['Corrente', si(m.I, 'A')], ['Potência', si(P, 'W') + ` (${Math.round(P / c.p.Pmax * 100)}% da nominal)`]);
                formula = `V = R·I = ${si(c.p.R, 'Ω')} × ${si(m.I, 'A')} = ${si(c.p.R * m.I, 'V')}\nP = R·I² = ${si(P, 'W')}`;
                break;
            case 'potenciometro':
                linhas.push(['V(A–B)', si(m.V, 'V')], ['V(cursor–B)', si(m.Vw, 'V')], ['Potência', si(P, 'W')]);
                formula = `R_A-cursor = pos·R = ${si(c.p.R * c.p.pos, 'Ω')}; R_cursor-B = ${si(c.p.R * (1 - c.p.pos), 'Ω')}`;
                break;
            case 'capacitor':
                linhas.push(['Tensão', si(m.V, 'V')], ['Corrente', si(m.I, 'A')], ['Energia', si(0.5 * c.p.C * m.V * m.V, 'J')]);
                formula = `i = C·dv/dt   E = ½·C·V² = ${si(0.5 * c.p.C * m.V * m.V, 'J')}\nCarga Q = C·V = ${si(c.p.C * m.V, 'C')}`;
                break;
            case 'indutor':
                linhas.push(['Tensão', si(m.V, 'V')], ['Corrente', si(m.I, 'A')], ['Energia', si(0.5 * c.p.L * m.I * m.I, 'J')]);
                formula = `v = L·di/dt   E = ½·L·I² = ${si(0.5 * c.p.L * m.I * m.I, 'J')}`;
                break;
            case 'led': {
                const d = paramDiodo(c);
                linhas.push(['Tensão (A–K)', si(m.V, 'V')], ['Corrente', si(m.I, 'A')], ['Brilho', Math.round(Math.max(0, Math.min(1, m.I / c.p.In)) * 100) + '%'], ['Potência', si(P, 'W')]);
                if (it.e.queimado) linhas.push(['Estado', 'QUEIMADO']);
                formula = `Vf ≈ ${si(d.vf, 'V')} (${CORES_LED[c.p.cor].nome.toLowerCase()})\nPara 5 V: R = (5 − ${String(d.vf).replace('.', ',')}) / ${si(c.p.In, 'A')} ≈ ${si(e12((5 - d.vf) / c.p.In), 'Ω')} (E12)`;
                break;
            }
            case 'diodo': case 'zener':
                linhas.push(['Tensão (A–K)', si(m.V, 'V')], ['Corrente', si(m.I, 'A')], ['Potência', si(P, 'W')]);
                formula = c.tipo === 'zener' ? `Em ruptura reversa: V(K–A) ≈ Vz = ${si(c.p.Vz, 'V')}` : 'Shockley: I = Is·(e^(V/VT) − 1), VT ≈ 25,9 mV';
                break;
            case 'npn':
                linhas.push(['Ib', si(m.Ib, 'A')], ['Ic', si(m.Ic, 'A')], ['Vbe', si(m.Vbe, 'V')], ['Vce', si(m.Vce, 'V')], ['Região', regiaoNPN(m)], ['Potência', si(P, 'W')]);
                formula = `Ativa: Ic = β·Ib = ${c.p.beta} × ${si(m.Ib, 'A')} = ${si(c.p.beta * m.Ib, 'A')}\nSaturação quando β·Ib > Ic (Vce ≈ 0,1–0,2 V)`;
                break;
            case 'fonte_cc': case 'bateria': case 'fonte_ca':
                linhas.push(['Tensão nos terminais', si(m.V, 'V')], ['Corrente fornecida', si(-m.I, 'A')], ['Potência entregue', si(-P, 'W')]);
                formula = c.tipo === 'fonte_ca' ? `v(t) = ${si(c.p.off, 'V')} + ${si(c.p.Vp, 'V')}·sen(2π·${si(c.p.f, 'Hz')}·t + ${c.p.fase}°)\nVef = Vp/√2 = ${si(c.p.Vp / Math.SQRT2, 'V')}` : c.tipo === 'bateria' ? `V_terminal = E − r·I = ${si(c.p.V, 'V')} − ${si(c.p.r, 'Ω')} × ${si(-m.I, 'A')}` : 'P = V·I';
                break;
            case 'fonte_i':
                linhas.push(['Tensão sobre a fonte', si(m.V, 'V')], ['Potência entregue', si(-P, 'W')]);
                formula = 'A fonte impõe I; a tensão depende do circuito: V = I · R_vista';
                break;
            case 'lampada':
                linhas.push(['Tensão', si(m.V, 'V')], ['Corrente', si(m.I, 'A')], ['Potência', si(P, 'W')], ['Brilho', Math.round(Math.min(1, Math.max(0, P / c.p.Pn)) * 100) + '%']);
                formula = `R = Vn²/Pn = ${si(c.p.Vn * c.p.Vn / c.p.Pn, 'Ω')}`;
                break;
            case 'motor': {
                const w = it.e.w || 0;
                linhas.push(['Tensão', si(m.V, 'V')], ['Corrente', si(m.I, 'A')], ['Velocidade', `${si(w, 'rad/s')} (${Math.round(w * 60 / (2 * Math.PI))} rpm)`], ['F.c.e.m.', si(c.p.k * w, 'V')], ['Potência', si(P, 'W')]);
                formula = `E = k·ω = ${c.p.k} × ${si(w, '')} = ${si(c.p.k * w, 'V')}\nI = (V − E)/Ra   J·dω/dt = k·I − b·ω`;
                break;
            }
            case 'amperimetro': linhas.push(['Leitura', si(m.I, 'A')]); formula = 'Em série; resistência interna ≈ 1 mΩ'; break;
            case 'voltimetro': linhas.push(['Leitura', si(m.V, 'V')]); formula = 'Em paralelo; resistência interna 10 MΩ'; break;
            case 'ohmimetro': linhas.push(['Leitura', textoLeitura(c, m)]); formula = 'R = V / I_teste (I_teste = 1 mA); meça com o circuito desligado'; break;
            case 'chave': case 'botao': linhas.push(['Corrente', si(m.I, 'A')], ['Tensão', si(m.V, 'V')]); break;
            case 'fusivel': linhas.push(['Corrente', si(m.I, 'A')], ['Estado', it.e.queimado ? 'aberto (queimado)' : 'inteiro']); break;
            case 'rele': linhas.push(['Corrente na bobina', si(m.Ib, 'A')], ['Contato', it.e.ligado ? 'fechado' : 'aberto'], ['Corrente no contato', si(m.Ic, 'A')]); formula = `Fecha com I_bobina ≥ ${si(c.p.Iat, 'A')}; solta abaixo de 60 %`; break;
            case 'entrada': linhas.push(['Saída', c.p.nivel ? '1 (5 V)' : '0 (0 V)']); break;
            case 'saida': linhas.push(['Tensão', si(m.v[0], 'V')], ['Nível', m.v[0] > 2.5 ? '1' : '0']); break;
            default:
                if (TIPOS[c.tipo].ficha) { const r = TIPOS[c.tipo].ficha(c, m); linhas.push(...r.linhas); formula = r.formula || ''; } else if (TIPOS[c.tipo].porta) {
                    const n = m.v.length;
                    linhas.push(['Entradas', m.v.slice(0, n - 1).map((v) => (v > 2.5 ? '1' : '0')).join(', ')], ['Saída', m.v[n - 1] > 2.5 ? '1 (5 V)' : '0 (0 V)']);
                    formula = { and: 'S = A·B', or: 'S = A + B', not: 'S = Ā', nand: 'S = (A·B)‾', nor: 'S = (A + B)‾', xor: 'S = A ⊕ B' }[c.tipo];
                }
        }
    }
    const d = c.det;
    if (d) { for (const k of d.campos || []) linhas.push([k.chave || '—', k.valor || '']); }
    return { linhas, formula, m };
}

function mostrarFichaComp(c, x, y) {
    const { linhas, formula } = infoComp(c);
    const d = c.det || {};
    const nomes = nomesTerminais(c);
    const html = (formula ? `<pre class="el-formula">${esc(formula)}</pre>` : '')
        + (nomes.length > 1 ? `<p class="pequeno mono">terminais: ${esc(nomes.join(' · '))}</p>` : '')
        + (d.nota ? `<p>${esc(d.nota)}</p>` : '');
    const acoes = [];
    if (!RO && paramPrincipal(c)) acoes.push({ rotulo: 'Editar valor', acao: () => { fecharFicha(); editarValor(c); } });
    acoes.push({ rotulo: 'Medir', acao: () => { fecharFicha(); adicionarCanal(c.id, c.tipo === 'amperimetro' ? 'I' : 'V'); } });
    if (!RO) acoes.push({ rotulo: 'Detalhar', acao: () => { fecharFicha(); detalhar(c); } });
    for (const x of TIPOS[c.tipo].acoes?.(c) || []) acoes.push({ rotulo: x.rotulo, acao: () => { fecharFicha(); x.acao(); } });
    mostrarFicha(x, y, { titulo: (c.rotulo ? c.rotulo + ' · ' : '') + nomeTipo(c), subtitulo: d.subtitulo && d.subtitulo !== nomeTipo(c) ? d.subtitulo : (TIPOS[c.tipo].nominal ? TIPOS[c.tipo].nominal(c) : ''), linhas, html, acoes });
}

/* ---------- menu do botão direito ---------- */

menuContexto(svg, (e) => {
    if (grudado || arr) return [];
    const a = alvoDe(e);
    const w = mundoDe(e);
    if (preencher?.ativo()) {
        const c = a.comp && porId(a.comp.dataset.id);
        return [{ titulo: 'Modo preencher' }, { rotulo: 'Perguntar sobre este componente', desativado: !c, acao: () => preencher.perguntarComp(c) },
            { rotulo: 'Enquadrar', atalho: 'F', acao: () => enquadrar() }, '-', { rotulo: 'Sair do modo preencher', acao: () => preencher.sair() }];
    }
    if (a.comp) {
        const c = porId(a.comp.dataset.id);
        if (!sel.has(c.id)) selecionar([c.id]);
        const t = TIPOS[c.tipo];
        const temValor = !!paramPrincipal(c);
        const medir = { rotulo: 'Medir aqui (osciloscópio)', itens: [
            { rotulo: 'Tensão', acao: () => adicionarCanal(c.id, 'V') },
            { rotulo: 'Corrente', acao: () => adicionarCanal(c.id, 'I') },
            { rotulo: 'Potência', acao: () => adicionarCanal(c.id, 'P') },
        ] };
        const ficha = { rotulo: 'Ver ficha (V, I, P)', acao: () => mostrarFichaComp(c, e.clientX, e.clientY) };
        const alt = t.alternavel && !t.momentaneo ? { rotulo: c.tipo === 'chave' ? (c.p.fechada ? 'Abrir chave' : 'Fechar chave') : 'Alternar 0/1', acao: () => alternar(c) } : null;
        if (RO) return [{ titulo: (c.rotulo || '') + ' · ' + t.nome }, ficha, medir, alt, ...(t.acoes ? t.acoes(c) : [])];
        return [
            { titulo: (c.rotulo || '') + ' · ' + t.nome },
            { rotulo: 'Detalhar…', acao: () => detalhar(c) },
            ficha,
            alt,
            ...(t.acoes ? t.acoes(c) : []),
            '-',
            { rotulo: 'Renomear…', atalho: 'F2', acao: () => renomear(c) },
            { rotulo: 'Editar valor…', atalho: 'Enter', acao: () => editarValor(c), desativado: !temValor && !Object.keys(t.params).length },
            { rotulo: 'Colorir', itens: menuCores(c) },
            { rotulo: 'Girar 90°', atalho: 'R', acao: () => girar([...sel]) },
            { rotulo: 'Espelhar', atalho: 'E', acao: () => girar([...sel], true) },
            { rotulo: 'Aumentar valor (×10)', atalho: '+', acao: () => escalarValor(c, 10), desativado: !temValor },
            { rotulo: 'Reduzir valor (÷10)', atalho: '−', acao: () => escalarValor(c, 0.1), desativado: !temValor },
            { rotulo: 'Mover', atalho: 'M', acao: () => { registrar(); prender(circ.comps.filter((k) => sel.has(k.id)), false); } },
            { rotulo: 'Duplicar', atalho: 'Ctrl+D', acao: duplicar },
            medir,
            '-',
            { rotulo: 'Excluir', atalho: 'Del', perigo: true, acao: excluirSelecao },
        ];
    }
    if (a.fio) {
        const f = fioPorId(a.fio.dataset.fio);
        if (!sel.has(f.id)) selecionar([f.id]);
        const medirNo = { rotulo: 'Medir tensão aqui', acao: () => adicionarCanal('n:' + f.a[0] + ',' + f.a[1], 'V') };
        const tensao = () => {
            const i = rede.indice.get(f.a[0] + ',' + f.a[1]);
            return i === undefined ? '' : ` (${si(sim.v(rede.no[i]), 'V')})`;
        };
        if (RO) return [{ titulo: 'Fio' + tensao() }, medirNo];
        return [
            { titulo: 'Fio' + tensao() },
            { rotulo: 'Colorir', itens: menuCores(f) },
            { rotulo: 'Inverter dobra', acao: () => { registrar(); f.dobra = f.dobra === 'v' ? 'h' : 'v'; mudou(); } },
            medirNo,
            '-',
            { rotulo: 'Excluir fio', atalho: 'Del', perigo: true, acao: excluirSelecao },
        ];
    }
    const comuns = [
        { rotulo: 'Enquadrar', atalho: 'F', acao: () => enquadrar() },
        { rotulo: 'Depurar circuito', atalho: 'D', acao: rodarDepurador },
        { rotulo: rodando ? 'Pausar simulação' : 'Simular', atalho: 'P', acao: () => definirRodando(!rodando) },
        { rotulo: 'Reiniciar simulação (t = 0)', acao: reiniciarSim },
        { rotulo: 'Modo preencher', atalho: 'componentes', acao: () => preencher.iniciar() },
    ];
    if (RO) return comuns;
    return [
        { rotulo: 'Criar aqui', itens: CATEGORIAS.map((cat) => ({ rotulo: cat, itens: Object.entries(TIPOS).filter(([, t]) => t.cat === cat).map(([k, t]) => ({ rotulo: t.nome, acao: () => criar(k, w[0], w[1]) })) })) },
        { rotulo: 'Colar', atalho: 'Ctrl+V', acao: () => colar(w), desativado: !areaTransf },
        { rotulo: modoFio ? 'Sair do modo fio' : 'Modo fio', atalho: 'W', acao: () => definirModoFio(!modoFio) },
        { rotulo: 'Selecionar tudo', atalho: 'Ctrl+A', acao: () => selecionar([...circ.comps.map((c) => c.id), ...circ.fios.map((f) => f.id)]) },
        '-',
        ...comuns,
    ];
});

/* ---------- teclado ---------- */

document.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, select, .janela, [contenteditable]')) return;
    const k = e.key.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (e.key === ' ') { if (!espaco) { espaco = true; svg.classList.add('pan'); } e.preventDefault(); return; }
    if (e.key === 'Escape') {
        if (grudado) cancelarGrudado();
        else if (arr) { arr = null; camTemp.innerHTML = ''; }
        else if (modoFio) definirModoFio(false);
        else selecionar([]);
        return;
    }
    if (ctrl && k === 'z' && !e.shiftKey) { e.preventDefault(); desfazer(); return; }
    if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); refazer(); return; }
    if (ctrl && k === 'c') { if (copiar()) aviso('Copiado.'); return; }
    if (ctrl && k === 'x') { if (copiar()) excluirSelecao(); return; }
    if (ctrl && k === 'v') { e.preventDefault(); colar(); return; }
    if (ctrl && k === 'd') { e.preventDefault(); duplicar(); return; }
    if (ctrl && k === 'a') { e.preventDefault(); selecionar([...circ.comps.map((c) => c.id), ...circ.fios.map((f) => f.id)]); return; }
    if (ctrl) return;
    const um = sel.size === 1 ? porId([...sel][0]) : null;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); excluirSelecao(); }
    else if (k === 'r') girar();
    else if (k === 'e') girar([...sel], true);
    else if (k === 'w') definirModoFio(!modoFio);
    else if (k === 'f') enquadrar();
    else if (k === 'd') rodarDepurador();
    else if (k === 'p') definirRodando(!rodando);
    else if (k === 'm' && sel.size && !RO) { registrar(); prender(circ.comps.filter((c) => sel.has(c.id)), false); }
    else if (e.key === 'F2' && um) { e.preventDefault(); renomear(um); }
    else if (e.key === 'Enter' && um) { e.preventDefault(); editarValor(um); }
    else if ((e.key === '+' || e.key === '=') && um) escalarValor(um, 10);
    else if (e.key === '-' && um) escalarValor(um, 0.1);
    else if (e.key.startsWith('Arrow') && sel.size && !RO) {
        e.preventDefault();
        const [dx, dy] = { ArrowLeft: [-G, 0], ArrowRight: [G, 0], ArrowUp: [0, -G], ArrowDown: [0, G] }[e.key];
        registrar();
        const comps = circ.comps.filter((c) => sel.has(c.id));
        const antes = comps.flatMap(terminais);
        for (const c of comps) { c.x += dx; c.y += dy; }
        for (const f of circ.fios) if (sel.has(f.id)) { f.a = [f.a[0] + dx, f.a[1] + dy]; f.b = [f.b[0] + dx, f.b[1] + dy]; }
        reconectar(antes, comps.flatMap(terminais), sel);
        mudou();
    }
});
document.addEventListener('keyup', (e) => { if (e.key === ' ') { espaco = false; svg.classList.remove('pan'); } });

function definirModoFio(v) {
    modoFio = v && !RO;
    svg.classList.toggle('modo-fio', modoFio);
    $('el-modo-fio').classList.toggle('ativo', modoFio);
    $('el-modo-sel').classList.toggle('ativo', !modoFio);
}

/* ---------- painel: abas ---------- */

let abaAtual = 'montar';
function abrirAba(nome) {
    abaAtual = nome;
    document.querySelectorAll('.el-aba').forEach((b) => b.classList.toggle('ativo', b.dataset.aba === nome));
    document.querySelectorAll('[data-painel]').forEach((p) => { p.hidden = p.dataset.painel !== nome; });
    if (nome === 'simular') tabelaMedicoes();
}
document.querySelectorAll('.el-aba').forEach((b) => b.addEventListener('click', () => abrirAba(b.dataset.aba)));

/* biblioteca */
function montarBiblioteca() {
    const box = $('el-biblioteca');
    box.innerHTML = CATEGORIAS.map((cat) => `<p class="pequeno mono el-cat">${cat.toLowerCase()}</p><div class="el-chips">${Object.entries(TIPOS).filter(([, t]) => t.cat === cat)
        .map(([k, t]) => `<button type="button" class="lab-chip el-peca" data-tipo="${k}" title="${esc(t.nome)}"><svg viewBox="${t.caixa[0] - 4} ${t.caixa[1] - 4} ${t.caixa[2] - t.caixa[0] + 8} ${t.caixa[3] - t.caixa[1] + 8}" aria-hidden="true">${t.desenhar(normalizar(novoComponente(k, 0, 0)), {})}</svg><span>${esc(t.nome.replace(/ \(.*\)$/, ''))}</span></button>`).join('')}</div>`).join('');
    box.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', () => criar(b.dataset.tipo)));
}

/* modelos */
function montarModelos() {
    const s = $('el-modelo');
    s.innerHTML = '<option value="">Escolha um circuito pronto…</option>' + CIRCUITOS.map((m) => `<option value="${m.id}">${esc(m.titulo)}</option>`).join('');
    s.addEventListener('change', () => {
        const m = CIRCUITOS.find((x) => x.id === s.value);
        $('el-modelo-nota').textContent = m ? m.nota : '';
    });
    $('el-carregar').addEventListener('click', () => {
        if (!s.value) return aviso('Escolha um modelo na lista.', 'erro');
        if (circ.comps.length && !confirm('Substituir o circuito atual pelo modelo? (Ctrl+Z desfaz)')) return;
        carregarModelo(s.value);
    });
}

function carregarModelo(id, { marcar = true } = {}) {
    const m = CIRCUITOS.find((x) => x.id === id);
    if (!m) return;
    if (marcar) registrar();
    circ = { comps: [], fios: [] };
    canais = []; amostras = []; ultimaAmostra = -Infinity;
    sim = null;
    const novos = [];
    const b = {
        c: (tipo, x, y, o = {}) => adicionar(tipo, x, y, o),
        t: (c, k) => terminais(c)[k],
        f: (p, q, dobra = 'h') => adicionarFio(p, q, dobra),
        osc: (c, g) => novos.push({ id: c.id, g }),
    };
    m.montar(b);
    canais = novos.map((k, i) => ({ ...k, cor: CORES_OSC[i] }));
    cfg.vel = m.sim?.vel ?? 'auto';
    cfg.janela = m.sim?.janela ?? 'auto';
    cfg.dt = 'auto';
    sincronizarControles();
    sel = new Set();
    mudou({ marcar });
    reiniciarSim();
    $('el-osc').hidden = !canais.length;
    $('el-mostrar-osc').checked = !!canais.length;
    listaCanais();
    definirRodando(true);
    requestAnimationFrame(() => enquadrar());
    if (marcar) aviso(`Modelo carregado: ${m.titulo}.`);
}

/* painel do componente selecionado */
function painelSelecao() {
    const box = $('el-sel');
    if (!box) return;
    const ids = [...sel];
    const c = ids.length === 1 ? porId(ids[0]) : null;
    if (!c) {
        const f = ids.length === 1 ? fioPorId(ids[0]) : null;
        box.innerHTML = f ? `<p>Fio de (${f.a.join(', ')}) a (${f.b.join(', ')}).</p>`
            : ids.length ? `<p>${ids.length} itens selecionados. R gira, Del exclui, Ctrl+D duplica, setas movem.</p>` : '<p class="pequeno">Nada selecionado. Clique num componente na bancada.</p>';
        return;
    }
    const t = TIPOS[c.tipo];
    const dis = RO ? 'disabled' : '';
    let h = `<p class="pequeno mono">${esc(t.nome)}</p>`;
    if (!t.semRotulo) h += `<label class="lab-campo">Rótulo <input data-campo="rotulo" maxlength="24" value="${esc(c.rotulo)}" ${dis}></label>`;
    for (const [k, d] of Object.entries(t.params)) {
        if (d.tipo === 'texto') continue;
        if (d.tipo === 'bool') h += `<label class="el-caixa"><input type="checkbox" data-p="${k}" ${c.p[k] ? 'checked' : ''} ${dis}> ${esc(d.rotulo)}</label>`;
        else if (d.tipo === 'sel') h += `<label class="lab-campo">${esc(d.rotulo)}<select data-p="${k}" ${dis}>${Object.entries(d.opcoes).map(([v, r]) => `<option value="${v}" ${c.p[k] === v ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></label>`;
        else if (k === 'pos') h += `<label class="lab-campo">${esc(d.rotulo)} <input type="range" min="0" max="1" step="0.01" data-p="${k}" value="${c.p[k]}" ${dis}></label>`;
        else h += `<label class="lab-campo">${esc(d.rotulo)}${d.unid ? ` (${esc(d.unid)})` : ''} <input data-p="${k}" value="${esc(d.unid && d.unid !== '°' ? si(c.p[k], '').replace(/\s/g, '') : String(c.p[k]).replace('.', ','))}" ${dis}></label>`;
    }
    if (!RO) h += `<div class="lab-linha"><button type="button" class="botao botao-fantasma botao-pequeno" data-acao="girar">Girar (R)</button><button type="button" class="botao botao-fantasma botao-pequeno" data-acao="esp">Espelhar</button><button type="button" class="botao botao-fantasma botao-pequeno" data-acao="cor">Cor</button><button type="button" class="botao botao-fantasma botao-pequeno" data-acao="dup">Duplicar</button><button type="button" class="botao botao-fantasma botao-pequeno lab-perigo" data-acao="del">Excluir</button></div>`;
    box.innerHTML = h;
    t.painel?.(c, box);
    box.querySelector('[data-campo="rotulo"]')?.addEventListener('change', (e) => { registrar(); c.rotulo = e.target.value.trim() || c.rotulo; mudou(); });
    box.querySelectorAll('[data-p]').forEach((el) => {
        const k = el.dataset.p, d = t.params[k];
        el.addEventListener(k === 'pos' ? 'input' : 'change', () => {
            let v;
            if (d.tipo === 'bool') v = el.checked; else if (d.tipo === 'sel') v = el.value; else {
                v = k === 'pos' ? Number(el.value) : lerSI(el.value);
                if (v === null || !Number.isFinite(v)) { aviso('Valor inválido. Ex.: 4k7, 100u, 2,2m', 'erro'); el.value = si(c.p[k], '').replace(/\s/g, ''); return; }
            }
            if (k !== 'pos' || !el._reg) { registrar(); el._reg = true; }
            c.p[k] = v;
            normalizar(c);
            if (k === 'pos') { render(); marcarAlterado(); } else mudou();
        });
        if (k === 'pos') el.addEventListener('change', () => { el._reg = false; painelSelecao(); });
    });
    box.querySelector('[data-acao="girar"]')?.addEventListener('click', () => girar([c.id]));
    box.querySelector('[data-acao="esp"]')?.addEventListener('click', () => girar([c.id], true));
    box.querySelector('[data-acao="cor"]')?.addEventListener('click', () => colorir(c));
    box.querySelector('[data-acao="dup"]')?.addEventListener('click', duplicar);
    box.querySelector('[data-acao="del"]')?.addEventListener('click', excluirSelecao);
}

/* tabela de medições */
function tabelaMedicoes() {
    const box = $('el-medicoes');
    if (!box || !sim) return;
    const linhas = circ.comps.filter((c) => c.tipo !== 'terra').map((c) => {
        const m = sim.medir(c.id);
        if (!m) return '';
        return `<tr data-id="${c.id}"><td>${esc(c.rotulo)}</td><td>${si(m.V, 'V')}</td><td>${si(m.I, 'A')}</td><td>${si(m.P, 'W')}</td></tr>`;
    }).join('');
    box.innerHTML = linhas ? `<table class="tabela-lab el-tabela"><thead><tr><th>Item</th><th>V</th><th>I</th><th>P</th></tr></thead><tbody>${linhas}</tbody></table><p class="nota">P &gt; 0: absorve; P &lt; 0: fornece. I entra pelo 1º terminal.</p>` : '<p class="pequeno">Sem componentes.</p>';
    box.querySelectorAll('tr[data-id]').forEach((tr) => tr.addEventListener('click', () => { selecionar([tr.dataset.id]); destaque = new Set([tr.dataset.id]); destaqueAte = performance.now() + 1500; render(); }));
}

/* ---------- depurador ---------- */

function rodarDepurador() {
    abrirAba('depurar');
    const r = depurar(circ);
    const icone = { ok: '✓', aviso: '!', erro: '✕' };
    $('el-veredito').className = 'el-veredito ' + r.veredito.nivel;
    $('el-veredito').innerHTML = `<strong>${icone[r.veredito.nivel]} ${esc(r.veredito.texto)}</strong><span class="pequeno">${r.itens.filter((i) => i.nivel === 'erro').length} erro(s) · ${r.itens.filter((i) => i.nivel === 'aviso').length} aviso(s) · ${r.itens.filter((i) => i.nivel === 'ok').length} ok</span>`;
    const ul = $('el-diagnosticos');
    ul.innerHTML = r.itens.map((it, i) => `<li class="el-diag ${it.nivel}"><div class="el-diag-cab"><b class="el-diag-ic">${icone[it.nivel]}</b><strong>${esc(it.titulo)}</strong></div>
        <p>${esc(it.texto)}</p>${it.formula ? `<code class="el-formula">${esc(it.formula)}</code>` : ''}
        ${it.ids.length ? `<button type="button" class="botao botao-fantasma botao-pequeno" data-i="${i}">Destacar</button>` : ''}</li>`).join('');
    ul.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
        const ids = r.itens[Number(b.dataset.i)].ids;
        destaque = new Set(ids);
        destaqueAte = performance.now() + 4500;
        selecionar(ids.filter((id) => porId(id) || fioPorId(id)));
        render();
        enquadrar(ids);
    }));
    destaque = new Set(r.itens.filter((i) => i.nivel === 'erro').flatMap((i) => i.ids));
    destaqueAte = performance.now() + 3000;
    render();
}

/* ---------- conteúdo ---------- */

function montarConteudo() {
    $('el-conteudo').innerHTML = CONTEUDO.map((t) => `<details class="el-topico"><summary>${esc(t.titulo)}</summary>
        <code class="el-formula">${esc(t.formula)}</code><p>${esc(t.texto)}</p>
        <p class="pequeno el-ref">Ver: ${t.ref.map(([l, cap]) => esc(LIVROS_CURTO[l]) + ', ' + esc(cap)).join('; ')}.</p></details>`).join('')
        + `<details class="el-topico"><summary>Referências</summary><ul class="el-refs">${Object.values(LIVROS).map((l) => `<li>${esc(l)}</li>`).join('')}</ul></details>`;
}

/* ---------- exportação ---------- */

function caixaTotal() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of circ.comps) { const b = caixaMundo(c); x0 = Math.min(x0, b[0] - 30); y0 = Math.min(y0, b[1] - 24); x1 = Math.max(x1, b[2] + 70); y1 = Math.max(y1, b[3] + 20); }
    for (const f of circ.fios) for (const p of [f.a, f.b]) { x0 = Math.min(x0, p[0] - 20); y0 = Math.min(y0, p[1] - 20); x1 = Math.max(x1, p[0] + 20); y1 = Math.max(y1, p[1] + 20); }
    return Number.isFinite(x0) ? [x0, y0, x1, y1] : [0, 0, 200, 100];
}

function svgExportado() {
    const [x0, y0, x1, y1] = caixaTotal();
    const w = x1 - x0, h = y1 - y0;
    const nos = rede.pontos.map((p, i) => (rede.grau[i] >= 3 ? `<circle cx="${p[0]}" cy="${p[1]}" r="3.6" fill="#111"/>` : '')).join('');
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${w} ${h}" width="${w}" height="${h}">
<title>${esc(nomeProjeto())}</title>
<style>
.el-tr{fill:none;stroke:var(--el-traco,#111);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.el-pr{fill:var(--el-traco,#111)} .el-fu{fill:#fff} .el-ativo{fill:#ffe9a8} .din-brilho{display:none}
.el-tx{fill:var(--el-traco,#111);font:600 12px Arial,sans-serif}
.el-fio{fill:none;stroke:#111;stroke-width:2;stroke-linejoin:round}
.el-rotulo{font:12px Arial,sans-serif;fill:#111}.el-rotulo-valor{fill:#555}
</style>
<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#fff"/>
${circ.fios.map((f) => svgFio(f, true)).join('')}${nos}
${circ.comps.map((c) => svgComp(c, true)).join('')}
${circ.comps.map((c) => svgRotulo(c, true)).join('')}
</svg>`;
}

const arquivo = () => nomeProjeto().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').toLowerCase().replace(/^-|-$/g, '') || 'circuito';

function exportarSVG() { baixar(arquivo() + '.svg', svgExportado(), 'image/svg+xml'); }

function exportarPNG() {
    const texto = svgExportado();
    const [x0, y0, x1, y1] = caixaTotal();
    const img = new Image();
    const url = URL.createObjectURL(new Blob([texto], { type: 'image/svg+xml' }));
    img.onload = () => {
        const k = 2;
        const cv = document.createElement('canvas');
        cv.width = Math.round((x1 - x0) * k); cv.height = Math.round((y1 - y0) * k);
        const g = cv.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
        g.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob((b) => baixar(arquivo() + '.png', b, 'image/png'), 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); aviso('Não consegui gerar o PNG.', 'erro'); };
    img.src = url;
}

function spice(v) {
    const a = Math.abs(v);
    const tab = [[1e9, 'G'], [1e6, 'Meg'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'u'], [1e-9, 'n'], [1e-12, 'p']];
    if (a === 0) return '0';
    const [f, s] = tab.find(([f]) => a >= f * 0.9995) || tab[tab.length - 1];
    return Number((v / f).toPrecision(4)) + s;
}

function netlist() {
    const N = (n) => String(n);
    const L = [`* ${nomeProjeto()} — netlist gerada pela Bancada de circuitos (Artifice)`, `* ${new Date().toLocaleString('pt-BR')} · nó 0 = terra`];
    const modelos = new Map();
    const nm = (c) => (c.rotulo || c.id).replace(/[^\w]/g, '');
    for (const c of circ.comps) {
        const n = rede.nosDe.get(c.id).map(N);
        const id = nm(c);
        const p = c.p;
        switch (c.tipo) {
            case 'resistor': L.push(`R${id.replace(/^R/, '')} ${n[0]} ${n[1]} ${spice(p.R)}`); break;
            case 'potenciometro': L.push(`R${id}_a ${n[0]} ${n[2]} ${spice(Math.max(p.R * p.pos, 1e-3))}`, `R${id}_b ${n[2]} ${n[1]} ${spice(Math.max(p.R * (1 - p.pos), 1e-3))}`); break;
            case 'capacitor': L.push(`C${id.replace(/^C/, '')} ${n[0]} ${n[1]} ${spice(p.C)} IC=0`); break;
            case 'indutor': L.push(`L${id.replace(/^L/, '')} ${n[0]} ${n[1]} ${spice(p.L)} IC=0`); break;
            case 'fonte_cc': L.push(`V${id.replace(/^V/, '')} ${n[0]} ${n[1]} DC ${spice(p.V)}`); break;
            case 'bateria': L.push(`V${id} ${n[0]} ${id}_int DC ${spice(p.V)}`, `R${id}_int ${id}_int ${n[1]} ${spice(Math.max(p.r, 1e-3))}`); break;
            case 'fonte_ca': L.push(`V${id.replace(/^V/, '')} ${n[0]} ${n[1]} SIN(${spice(p.off)} ${spice(p.Vp)} ${spice(p.f)} 0 0 ${p.fase})`); break;
            case 'fonte_i': L.push(`I${id.replace(/^I/, '')} ${n[1]} ${n[0]} DC ${spice(p.I)}`); break;
            case 'diodo': modelos.set('D1N4007', '.model D1N4007 D(IS=1e-14 N=1)'); L.push(`D${id.replace(/^D/, '')} ${n[0]} ${n[1]} D1N4007`); break;
            case 'led': {
                const d = paramDiodo(c);
                const mn = 'LED_' + c.p.cor.toUpperCase();
                modelos.set(mn, `.model ${mn} D(IS=${d.Is.toExponential(3)} N=${d.n}) ; Vf ≈ ${d.vf} V a ${spice(c.p.In)}A`);
                L.push(`D${id} ${n[0]} ${n[1]} ${mn}`);
                break;
            }
            case 'zener': { const mn = 'DZ' + String(p.Vz).replace('.', 'V'); modelos.set(mn, `.model ${mn} D(IS=1e-14 BV=${p.Vz} IBV=5m)`); L.push(`D${id} ${n[0]} ${n[1]} ${mn}`); break; }
            case 'npn': { const mn = 'QNPN_B' + p.beta; modelos.set(mn, `.model ${mn} NPN(IS=1e-14 BF=${p.beta} BR=1)`); L.push(`Q${id.replace(/^Q/, '')} ${n[1]} ${n[0]} ${n[2]} ${mn}`); break; }
            case 'lampada': L.push(`R${id} ${n[0]} ${n[1]} ${spice(p.Vn * p.Vn / p.Pn)} ; lâmpada ${p.Vn} V / ${p.Pn} W`); break;
            case 'chave': L.push(p.fechada ? `R${id} ${n[0]} ${n[1]} 1m ; chave fechada` : `* ${id}: chave aberta entre ${n[0]} e ${n[1]}`); break;
            case 'botao': L.push(`* ${id}: botão NA entre ${n[0]} e ${n[1]} (aberto)`); break;
            case 'fusivel': L.push(`R${id} ${n[0]} ${n[1]} 50m ; fusível ${spice(p.In)}A`); break;
            case 'motor': L.push(`R${id} ${n[0]} ${n[1]} ${spice(p.Ra)} ; motor CC: Ra (a f.c.e.m. k·ω não é representada)`); break;
            case 'rele': L.push(`R${id}_bob ${n[0]} ${n[1]} ${spice(p.Rb)} ; bobina do relé`, `* ${id}: contato NA entre ${n[2]} e ${n[3]} (fecha com ${spice(p.Iat)}A)`); break;
            case 'amperimetro': L.push(`V${id} ${n[0]} ${n[1]} DC 0 ; amperímetro`); break;
            case 'voltimetro': L.push(`R${id} ${n[0]} ${n[1]} 10Meg ; voltímetro`); break;
            case 'ohmimetro': L.push(`I${id} ${n[1]} ${n[0]} DC 1m ; ohmímetro (corrente de teste)`); break;
            case 'terra': break;
            case 'entrada': L.push(`V${id} ${n[0]} 0 DC ${p.nivel ? 5 : 0} ; entrada lógica`); break;
            case 'saida': L.push(`R${id} ${n[0]} 0 1Meg ; sonda lógica`); break;
            default:
                if (TIPOS[c.tipo].spice) L.push(...TIPOS[c.tipo].spice(c, n, id));
                else if (TIPOS[c.tipo].porta) L.push(`* ${id}: porta ${c.tipo.toUpperCase()} (5 V) entradas ${n.slice(0, -1).join(' ')} saída ${n[n.length - 1]}`);
        }
    }
    L.push('', ...modelos.values());
    const dt = passoDt();
    L.push(`.tran ${spice(dt)} ${spice(Math.max(janela(), dt * 100))}`, '.op', '.end');
    return L.join('\n');
}

/* ---------- controles do painel ---------- */

function sincronizarControles() {
    $('el-vel').value = String(cfg.vel);
    if ($('el-vel').value !== String(cfg.vel)) { $('el-vel').insertAdjacentHTML('beforeend', `<option value="${cfg.vel}">×${cfg.vel}</option>`); $('el-vel').value = String(cfg.vel); }
    $('el-dt').value = String(cfg.dt);
    $('el-metodo').value = cfg.metodo;
    $('el-janela').value = String(cfg.janela);
    if ($('el-janela').value !== String(cfg.janela)) { $('el-janela').insertAdjacentHTML('beforeend', `<option value="${cfg.janela}">${si(Number(cfg.janela), 's')}</option>`); $('el-janela').value = String(cfg.janela); }
    $('el-cores-tensao').checked = cfg.coresTensao;
    $('el-valores').checked = cfg.valores;
    $('el-correntes').checked = cfg.correntes;
}

function ligarControles() {
    const onClick = (id, f) => $(id)?.addEventListener('click', f);
    onClick('el-play', () => definirRodando(!rodando));
    onClick('el-sim-play', () => definirRodando(!rodando));
    onClick('el-reiniciar', reiniciarSim);
    onClick('el-sim-reiniciar', reiniciarSim);
    onClick('el-depurar', rodarDepurador);
    onClick('el-depurar-2', rodarDepurador);
    onClick('el-enquadrar', () => enquadrar());
    onClick('el-desfazer', desfazer);
    onClick('el-refazer', refazer);
    onClick('el-modo-fio', () => definirModoFio(true));
    onClick('el-modo-sel', () => definirModoFio(false));
    onClick('el-exp-svg', exportarSVG);
    onClick('el-exp-png', exportarPNG);
    onClick('el-exp-net', () => baixar(arquivo() + '.cir', netlist(), 'text/plain'));
    onClick('el-ver-net', () => { const t = $('el-netlist'); t.hidden = !t.hidden; t.textContent = netlist(); });
    onClick('el-osc-fechar', () => { $('el-osc').hidden = true; $('el-mostrar-osc').checked = false; });
    onClick('el-osc-limpar', () => { amostras = []; ultimaAmostra = -Infinity; });
    const ao = (id, f) => $(id)?.addEventListener('change', f);
    ao('el-vel', (e) => { cfg.vel = e.target.value; acumulado = 0; });
    ao('el-dt', (e) => { cfg.dt = e.target.value; });
    ao('el-metodo', (e) => { cfg.metodo = e.target.value; });
    ao('el-janela', (e) => { cfg.janela = e.target.value; amostras = []; ultimaAmostra = -Infinity; });
    ao('el-cores-tensao', (e) => { cfg.coresTensao = e.target.checked; if (!cfg.coresTensao) render(); });
    ao('el-valores', (e) => { cfg.valores = e.target.checked; });
    ao('el-correntes', (e) => { cfg.correntes = e.target.checked; });
    ao('el-mostrar-osc', (e) => { $('el-osc').hidden = !e.target.checked; });
}

/* ---------- salvar / abrir ---------- */

function limpar() {
    circ = { comps: [], fios: [] };
    seq = 1;
    sel = new Set();
    pilhaDesfazer = []; pilhaRefazer = [];
    canais = []; amostras = []; ultimaAmostra = -Infinity;
    destaque = new Set();
    Object.assign(cfg, { vel: 'auto', dt: 'auto', metodo: 'be', janela: 'auto' });
    sim = null;
    mudou({ marcar: false });
    reiniciarSim();
    sincronizarControles();
    listaCanais();
    $('el-osc').hidden = true;
    $('el-veredito').className = 'el-veredito';
    $('el-veredito').innerHTML = '<span class="pequeno">Clique em “Depurar circuito” para o sistema dizer se o circuito funcionaria como esperado.</span>';
    $('el-diagnosticos').innerHTML = '';
    const W = svg.clientWidth || 800, H = svg.clientHeight || 600;
    vista.z = alvo.z = 1; vista.x = alvo.x = W / 2; vista.y = alvo.y = H / 2;
}

function obterDados() {
    return {
        versao: 1,
        comps: circ.comps.map(serializar),
        fios: circ.fios.map((f) => ({ ...f })),
        vista: { x: Math.round(alvo.x), y: Math.round(alvo.y), z: Number(alvo.z.toFixed(3)) },
        sim: { vel: cfg.vel, dt: cfg.dt, metodo: cfg.metodo, janela: cfg.janela },
        opcoes: { coresTensao: cfg.coresTensao, valores: cfg.valores, correntes: cfg.correntes },
        osc: { canais: canais.map((k) => ({ id: k.id, g: k.g, cor: k.cor })), visivel: !$('el-osc').hidden },
    };
}

function aplicarDados(d) {
    d = d || {};
    const lc = d.comps || d.componentes || [];
    let max = 0;
    const comps = [];
    for (const o of lc) {
        if (!o || !TIPOS[o.tipo]) continue;
        const c = normalizar({ ...o, p: { ...(o.p || o.params || {}) } });
        if (!c) continue;
        c.id = String(o.id || 'c' + (comps.length + 1));
        c.rotulo = String(c.rotulo || '').slice(0, 24);
        if (c.det && typeof c.det !== 'object') delete c.det;
        comps.push(c);
    }
    const fios = [];
    for (const o of d.fios || []) {
        if (!Array.isArray(o?.a) || !Array.isArray(o?.b)) continue;
        const f = { id: String(o.id || 'f' + (fios.length + 1)), a: [snap(+o.a[0] || 0), snap(+o.a[1] || 0)], b: [snap(+o.b[0] || 0), snap(+o.b[1] || 0)], dobra: o.dobra === 'v' ? 'v' : 'h' };
        if (o.cor) f.cor = String(o.cor).slice(0, 30);
        if (!mesmo(f.a, f.b)) fios.push(f);
    }
    for (const x of [...comps, ...fios]) { const n = parseInt(String(x.id).replace(/\D/g, ''), 10); if (n > max) max = n; }
    for (const c of comps) if (!c.rotulo && !TIPOS[c.tipo].semRotulo) { circ = { comps, fios }; c.rotulo = rotuloLivre(c.tipo); }
    circ = { comps, fios };
    seq = max + 1;
    if (d.sim) Object.assign(cfg, { vel: d.sim.vel ?? 'auto', dt: d.sim.dt ?? 'auto', metodo: d.sim.metodo === 'trap' ? 'trap' : 'be', janela: d.sim.janela ?? 'auto' });
    if (d.opcoes) Object.assign(cfg, { coresTensao: !!d.opcoes.coresTensao, valores: d.opcoes.valores !== false, correntes: d.opcoes.correntes !== false });
    sincronizarControles();
    sim = null;
    mudou({ marcar: false });
    reiniciarSim();
    canais = (d.osc?.canais || []).filter((k) => k && (String(k.id).startsWith('n:') || porId(k.id)) && ['V', 'I', 'P'].includes(k.g)).map((k, i) => ({ id: String(k.id), g: k.g, cor: k.cor || CORES_OSC[i % 6] }));
    $('el-osc').hidden = !(d.osc?.visivel ?? canais.length);
    $('el-mostrar-osc').checked = !$('el-osc').hidden;
    listaCanais();
    if (d.vista && Number.isFinite(d.vista.z)) {
        alvo.x = vista.x = +d.vista.x || 0; alvo.y = vista.y = +d.vista.y || 0; alvo.z = vista.z = Math.min(4, Math.max(0.15, +d.vista.z || 1));
    } else requestAnimationFrame(() => enquadrar());
    definirRodando(true);
}

/* ---------- início ---------- */

if (RO) document.body.classList.add('el-leitura');
montarBiblioteca();
montarModelos();
montarConteudo();
ligarControles();
listaCanais();
definirModoFio(false);
abrirAba('montar');
limpar();
// demonstração inicial (substituída se um laboratório salvo for aberto ou importado)
let importando = false;
try { importando = !!sessionStorage.getItem('artifice-importar'); } catch (e) { /* sem storage */ }
/* modo preencher: nomear componentes e calcular grandezas (não altera o circuito) */
preencher = instalarPreencher({
    svg, mundo, TIPOS, si, lerSI, caixaMundo,
    circ: () => circ, sim: () => sim,
    rodando: () => rodando, definirRodando,
    obterDados, aplicarDados,
    carregarExemplo: () => carregarModelo('serie-paralelo', { marcar: false }),
});
$('el-preencher').addEventListener('click', () => preencher.iniciar());
/* Arduino Uno simulado (eletrica-arduino.js): editor do sketch, monitor serial e painel de pinos */
instalarArduino({ RO, circ: () => circ, sim: () => sim, registrar, marcarAlterado, aviso, painelSelecao });

iniciarLab({
    // durante a rodada com circuito de exemplo temporário, salva o projeto de verdade
    obterDados: () => preencher.projetoReal() || obterDados(),
    aplicarDados: (d) => { preencher.sair(); aplicarDados(d); },
    limpar: () => { preencher.sair(); limpar(); },
});
if (!RO && !importando && !new URLSearchParams(location.search).get('projeto')) {
    setTimeout(() => { if (!circ.comps.length) carregarModelo('led', { marcar: false }); }, 30);
}
requestAnimationFrame(quadro);
