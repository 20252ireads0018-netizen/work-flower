/*
 * Área para escritores (laboratório "escrita"): mesa de escrita configurável.
 *
 *  - Editor com imagens no meio do texto: o texto contorna (float), a imagem é arrastada para outro ponto do texto
 *    (perto da margem esquerda/direita = contorno daquele lado; no meio = centralizada), redimensionada pelo canto,
 *    recortada em círculo ou com o texto contornando a forma (shape-outside com o próprio PNG) e com legenda.
 *  - Expansor de texto: atalhos do usuário (";ass" → assinatura), com {data}, {data_extenso}, {hora} e {cursor}.
 *  - Imagens de inspiração orbitando (ou flutuando) nas laterais da folha, com pausa.
 *  - Mesa: papel, fundo, fonte, tamanho, entrelinha, largura da coluna, meta de palavras, modo foco, rolagem de máquina
 *    de escrever e som ambiente sintetizado com Web Audio (nenhum arquivo de som de terceiros).
 *
 * Salva como projeto comum dos laboratórios (lab-comum): { v: 1, b64, imagens: {id: dataURL}, inspiracoes: [{id, src}] }.
 * b64 = base64(JSON { html, mesa, atalhos }): o texto vai codificado para o firewall (Waf, regra de XSS no campo "dados")
 * não confundir prosa ("<script" escrito num conto) com ataque. Ao abrir, o HTML é reconstruído por lista branca
 * de tags, pois projetos públicos (/p/{codigo}) são de outras pessoas.
 */
import { iniciarLab, aviso, baixar, marcarAlterado, menuContexto, abrirMenu, somenteLeitura, nomeProjeto } from 'lab-comum';

const $ = (id) => document.getElementById(id);
const palco = $('esc-palco');
const mesaEl = $('esc-mesa');
const folha = $('esc-folha');
const ed = $('esc-texto');
const orbita = $('esc-orbita');
const figbarra = $('esc-figbarra');
const LIMITE = 1_500_000;

/* ---------- utilidades ---------- */

const b64 = {
    de: (txt) => { const bytes = new TextEncoder().encode(txt); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); },
    para: (b) => new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0))),
};
const RE_IMG = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const novoId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const lerLocal = (k, padrao) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } };
const gravarLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

/** Reduz a imagem (lado maior até `max` px) e devolve data URL webp (mantém transparência) ou jpeg. */
async function comprimir(arquivo, max) {
    const url = URL.createObjectURL(arquivo);
    try {
        const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k));
        c.height = Math.max(1, Math.round(img.naturalHeight * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        let d = c.toDataURL('image/webp', 0.82);
        if (!d.startsWith('data:image/webp') || d.length > 420_000) d = c.toDataURL('image/jpeg', 0.8);
        return d;
    } finally { URL.revokeObjectURL(url); }
}

/* ---------- configuração da mesa ---------- */

const MESA_PADRAO = {
    papel: 'noite', fundo: 'escuro', fonte: 'fraunces', tamanho: 19, entrelinha: 1.75, largura: 720, meta: 1000,
    foco: false, maquina: false, skin: 'nenhuma', som: 'nenhum', volume: 0.45, teclas: false,
    insp: { modo: 'orbita', vel: 1, tam: 120, opac: 0.85, pausado: matchMedia('(prefers-reduced-motion: reduce)').matches },
    expansor: { ativo: true, imediato: false },
};
const FONTES = {
    fraunces: "'Fraunces', Georgia, serif", georgia: "Georgia, 'Times New Roman', serif", garamond: "'EB Garamond', Garamond, 'Times New Roman', serif",
    plex: "'IBM Plex Sans', system-ui, sans-serif", maquina: "'Courier New', Courier, monospace", mono: "'JetBrains Mono', ui-monospace, monospace",
};
const misturarMesa = (m) => ({ ...MESA_PADRAO, ...(m || {}), insp: { ...MESA_PADRAO.insp, ...(m?.insp || {}) }, expansor: { ...MESA_PADRAO.expansor, ...(m?.expansor || {}) } });
let mesa = misturarMesa(lerLocal('artifice-escrita-mesa', null));

function aplicarMesa() {
    folha.dataset.papel = ['noite', 'papel', 'sepia', 'pergaminho', 'caderno', 'lousa'].includes(mesa.papel) ? mesa.papel : 'noite';
    palco.dataset.fundo = ['escuro', 'madeira', 'feltro', 'estrelas', 'claro'].includes(mesa.fundo) ? mesa.fundo : 'escuro';
    const tam = limitar(+mesa.tamanho || 19, 12, 32);
    const lh = limitar(+mesa.entrelinha || 1.75, 1, 3);
    folha.style.setProperty('--largura', limitar(+mesa.largura || 720, 320, 1400) + 'px');
    ed.style.setProperty('--fonte', FONTES[mesa.fonte] || FONTES.fraunces);
    ed.style.setProperty('--tamanho', tam + 'px');
    ed.style.setProperty('--entrelinha', lh);
    palco.style.setProperty('--lh', (tam * lh).toFixed(2) + 'px');
    document.body.classList.toggle('esc-foco', !!mesa.foco);
    palco.classList.toggle('maquina', !!mesa.maquina);
    // skin de máquina de escrever: muda só o visual (papel, tipos e o corpo da máquina), o texto continua o mesmo
    palco.dataset.skin = ['maquina', 'maquina-verde', 'maquina-vermelha'].includes(mesa.skin) ? mesa.skin : 'nenhuma';
    $('esc-bt-skin')?.classList.toggle('ativo', palco.dataset.skin !== 'nenhuma');
    // campos do painel
    const campos = { 'esc-skin': mesa.skin, 'esc-papel': mesa.papel, 'esc-fundo': mesa.fundo, 'esc-fonte': mesa.fonte, 'esc-tamanho': tam, 'esc-entrelinha': lh,
        'esc-largura': mesa.largura, 'esc-meta-n': mesa.meta, 'esc-som': mesa.som, 'esc-volume': mesa.volume, 'esc-insp-modo': mesa.insp.modo,
        'esc-insp-vel': mesa.insp.vel, 'esc-insp-tam': mesa.insp.tam, 'esc-insp-opac': mesa.insp.opac };
    for (const [id, v] of Object.entries(campos)) if ($(id) && document.activeElement !== $(id)) $(id).value = v;
    $('esc-foco').checked = !!mesa.foco;
    $('esc-maquina').checked = !!mesa.maquina;
    $('esc-teclas').checked = !!mesa.teclas;
    $('esc-exp-ativo').checked = !!mesa.expansor.ativo;
    $('esc-exp-imediato').checked = !!mesa.expansor.imediato;
    $('esc-tamanho-v').value = tam + ' px';
    $('esc-entrelinha-v').value = lh.toFixed(2).replace('.', ',');
    $('esc-largura-v').value = mesa.largura + ' px';
    $('esc-volume-v').value = Math.round(mesa.volume * 100) + '%';
    $('esc-insp-vel-v').value = (+mesa.insp.vel).toFixed(1).replace('.', ',') + '×';
    $('esc-insp-tam-v').value = mesa.insp.tam + ' px';
    $('esc-insp-opac-v').value = Math.round(mesa.insp.opac * 100) + '%';
    $('esc-pausar').textContent = mesa.insp.pausado ? 'Soltar' : 'Pausar';
    $('esc-bt-pausa').textContent = mesa.insp.pausado ? '▶' : '❚❚';
    $('esc-bt-pausa').classList.toggle('ativo', !!mesa.insp.pausado);
    $('esc-bt-foco').classList.toggle('ativo', !!mesa.foco);
    Som.volume(mesa.volume);
    medirLayout();
    contar();
}

function mudarMesa(alteracao, { projeto = true } = {}) {
    alteracao(mesa);
    gravarLocal('artifice-escrita-mesa', mesa);
    aplicarMesa();
    if (projeto) marcarAlterado();
}

const ligarCampo = (id, chave, conv = (v) => v, evento = 'input') => $(id).addEventListener(evento, (e) => mudarMesa((m) => { m[chave] = conv(e.target.value); }));
ligarCampo('esc-papel', 'papel', String, 'change');
ligarCampo('esc-skin', 'skin', String, 'change');
$('esc-bt-skin')?.addEventListener('click', () => mudarMesa((m) => { m.skin = m.skin && m.skin !== 'nenhuma' ? 'nenhuma' : 'maquina'; }));
ligarCampo('esc-fundo', 'fundo', String, 'change');
ligarCampo('esc-fonte', 'fonte', String, 'change');
ligarCampo('esc-tamanho', 'tamanho', Number);
ligarCampo('esc-entrelinha', 'entrelinha', Number);
ligarCampo('esc-largura', 'largura', Number);
ligarCampo('esc-meta-n', 'meta', (v) => limitar(parseInt(v, 10) || 0, 0, 500000));
$('esc-foco').addEventListener('change', (e) => alternarFoco(e.target.checked));
$('esc-maquina').addEventListener('change', (e) => mudarMesa((m) => { m.maquina = e.target.checked; }));
$('esc-teclas').addEventListener('change', (e) => { Som.iniciar(); mudarMesa((m) => { m.teclas = e.target.checked; }, { projeto: false }); });
$('esc-som').addEventListener('change', (e) => { mudarMesa((m) => { m.som = e.target.value; }, { projeto: false }); Som.tocar(mesa.som); });
$('esc-volume').addEventListener('input', (e) => mudarMesa((m) => { m.volume = +e.target.value; }, { projeto: false }));
$('esc-insp-modo').addEventListener('change', (e) => mudarMesa((m) => { m.insp.modo = e.target.value; }));
$('esc-insp-vel').addEventListener('input', (e) => mudarMesa((m) => { m.insp.vel = +e.target.value; }));
$('esc-insp-tam').addEventListener('input', (e) => mudarMesa((m) => { m.insp.tam = +e.target.value; }));
$('esc-insp-opac').addEventListener('input', (e) => mudarMesa((m) => { m.insp.opac = +e.target.value; }));
const alternarPausa = () => mudarMesa((m) => { m.insp.pausado = !m.insp.pausado; }, { projeto: false });
$('esc-pausar').addEventListener('click', alternarPausa);
$('esc-bt-pausa').addEventListener('click', alternarPausa);
$('esc-exp-ativo').addEventListener('change', (e) => mudarMesa((m) => { m.expansor.ativo = e.target.checked; }, { projeto: false }));
$('esc-exp-imediato').addEventListener('change', (e) => mudarMesa((m) => { m.expansor.imediato = e.target.checked; }, { projeto: false }));

function alternarFoco(ligar = !mesa.foco) {
    mudarMesa((m) => { m.foco = ligar; }, { projeto: false });
    if (ligar) { ed.focus(); aviso('Modo foco: Esc para sair · Ctrl+S salva.'); }
}
$('esc-bt-foco').addEventListener('click', () => alternarFoco());
$('esc-sair-foco').addEventListener('click', () => alternarFoco(false));
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mesa.foco && !document.querySelector('.esc-luz')) alternarFoco(false);
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); alternarFoco(); }
});

/* ---------- som ambiente sintetizado (Web Audio) ---------- */

const Som = (() => {
    let ctx = null, mestre = null, atual = null, timers = [];
    const ruidos = {};
    function iniciar() {
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return false;
            ctx = new AC();
            mestre = ctx.createGain();
            mestre.gain.value = mesa.volume;
            mestre.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') ctx.resume();
        return true;
    }
    function buffer(tipo) {
        if (ruidos[tipo]) return ruidos[tipo];
        const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
        let ult = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < n; i++) {
            const w = Math.random() * 2 - 1;
            if (tipo === 'marrom') { ult = (ult + 0.02 * w) / 1.02; d[i] = ult * 3.5; }
            else if (tipo === 'rosa') {
                b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
                b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
                d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
            } else d[i] = w;
        }
        // emenda suave no fim do laço
        for (let i = 0; i < 2000; i++) d[n - 1 - i] *= i / 2000;
        return (ruidos[tipo] = b);
    }
    function fonte(tipo, destino, grupo) {
        const s = ctx.createBufferSource();
        s.buffer = buffer(tipo); s.loop = true;
        s.loopEnd = s.buffer.duration - 0.05;
        s.connect(destino); s.start(ctx.currentTime, Math.random() * 3);
        grupo.fontes.push(s);
        return s;
    }
    const filtro = (tipo, freq, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.Q.value = q; return f; };
    const ganho = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    function lfo(freq, profundidade, alvo, grupo) {
        const o = ctx.createOscillator(); o.frequency.value = freq;
        const g = ganho(profundidade); o.connect(g); g.connect(alvo); o.start(); grupo.fontes.push(o);
    }
    /** estalo/gota curta: ruído com envelope exponencial passando por um filtro */
    function estalo(grupo, { dur = 0.02, freq = 3000, tipo = 'bandpass', q = 2, vol = 0.2 } = {}) {
        if (!atual || atual !== grupo) return;
        const t = ctx.currentTime, n = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-6 * i / n);
        const s = ctx.createBufferSource(); s.buffer = b;
        const f = filtro(tipo, freq, q), g = ganho(vol);
        s.connect(f); f.connect(g); g.connect(grupo.saida); s.start(t);
    }
    function repetir(grupo, fn, min, max) {
        const passo = () => { if (atual !== grupo) return; fn(); timers.push(setTimeout(passo, min + Math.random() * (max - min))); };
        timers.push(setTimeout(passo, min));
    }
    function parar() {
        timers.forEach(clearTimeout); timers = [];
        if (!atual) return;
        const g = atual; atual = null;
        g.saida.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
        setTimeout(() => { g.fontes.forEach((s) => { try { s.stop(); } catch (e) { /* já parou */ } }); g.saida.disconnect(); }, 1800);
    }
    function tocar(tipo) {
        parar();
        if (!tipo || tipo === 'nenhum' || !iniciar()) return;
        const grupo = { fontes: [], saida: ganho(0) };
        grupo.saida.connect(mestre);
        atual = grupo;
        const s = grupo.saida;
        if (tipo === 'chuva') {
            const hp = filtro('highpass', 350), lp = filtro('lowpass', 5200), g = ganho(0.55);
            fonte('rosa', hp, grupo); hp.connect(lp); lp.connect(g); g.connect(s);
            repetir(grupo, () => estalo(grupo, { dur: 0.012 + Math.random() * 0.02, freq: 1800 + Math.random() * 3500, q: 3, vol: 0.05 + Math.random() * 0.18 }), 25, 110);
        } else if (tipo === 'lareira') {
            const lp = filtro('lowpass', 420), g = ganho(0.8);
            fonte('marrom', lp, grupo); lp.connect(g); g.connect(s);
            lfo(0.3, 0.18, g.gain, grupo);
            repetir(grupo, () => {
                const n = Math.random() < 0.2 ? 2 + Math.floor(Math.random() * 4) : 1;
                for (let i = 0; i < n; i++) setTimeout(() => estalo(grupo, { dur: 0.003 + Math.random() * 0.01, freq: 1200 + Math.random() * 2500, tipo: 'highpass', q: 0.5, vol: 0.12 + Math.random() * 0.4 }), i * (20 + Math.random() * 60));
            }, 60, 520);
        } else if (tipo === 'ondas') {
            const lp = filtro('lowpass', 750), g = ganho(0.45);
            fonte('marrom', lp, grupo); lp.connect(g); g.connect(s);
            lfo(0.085, 0.38, g.gain, grupo);
            const hp = filtro('highpass', 1800), espuma = ganho(0.05);
            fonte('rosa', hp, grupo); hp.connect(espuma); espuma.connect(s);
            lfo(0.085, 0.045, espuma.gain, grupo);
        } else if (tipo === 'vento') {
            const bp = filtro('bandpass', 420, 0.9), g = ganho(0.9);
            fonte('rosa', bp, grupo); bp.connect(g); g.connect(s);
            lfo(0.07, 260, bp.frequency, grupo);
            lfo(0.13, 0.35, g.gain, grupo);
        } else if (tipo === 'cafe') {
            for (const [f, v, r] of [[320, 0.35, 0.21], [620, 0.25, 0.17], [1100, 0.12, 0.29]]) {
                const bp = filtro('bandpass', f, 1.2), g = ganho(v);
                fonte('rosa', bp, grupo); bp.connect(g); g.connect(s);
                lfo(r, v * 0.6, g.gain, grupo);
            }
            repetir(grupo, () => { // xícara/colher
                const t = ctx.currentTime, o = ctx.createOscillator(), g = ganho(0);
                o.frequency.value = 2200 + Math.random() * 1800; o.type = 'sine';
                o.connect(g); g.connect(s);
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.04 + Math.random() * 0.04, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
                o.start(t); o.stop(t + 0.55);
            }, 1800, 7000);
        } else if (tipo === 'marrom') {
            const lp = filtro('lowpass', 1000), g = ganho(0.7);
            fonte('marrom', lp, grupo); lp.connect(g); g.connect(s);
        }
        s.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    }
    /** clique de máquina de escrever (e o sino no Enter) */
    function tecla(tipoTecla) {
        if (!iniciar()) return;
        const t = ctx.currentTime, saida = ganho(Math.max(0.15, mesa.volume) * 0.9);
        saida.connect(ctx.destination);
        if (tipoTecla === 'Enter') {
            const o = ctx.createOscillator(), g = ganho(0);
            o.frequency.value = 2093; o.connect(g); g.connect(saida);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
            o.start(t); o.stop(t + 0.95);
            return;
        }
        const n = Math.floor(ctx.sampleRate * 0.035), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-9 * i / n);
        const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = 0.85 + Math.random() * 0.3;
        const f = filtro('bandpass', tipoTecla === ' ' ? 900 : 2200 + Math.random() * 800, 1.4);
        s.connect(f); f.connect(saida); s.start(t);
        const o = ctx.createOscillator(), g = ganho(0); // batida grave do tipo no papel
        o.frequency.value = 140; o.connect(g); g.connect(saida);
        g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
        o.start(t); o.stop(t + 0.05);
    }
    return { iniciar, tocar, parar, tecla, volume: (v) => { if (mestre) mestre.gain.setTargetAtTime(v, ctx.currentTime, 0.05); } };
})();

/* ---------- imagens dentro do texto ---------- */

const imagens = new Map(); // id → data URL
let figSel = null;

function criarFigura({ id, pos = 'dir', forma = 'ret', larg = 40, legenda = '', leg = '1' }) {
    const src = imagens.get(id);
    if (!src) return null;
    const f = document.createElement('span');
    f.className = 'esc-fig';
    f.contentEditable = 'false';
    f.dataset.id = id;
    f.dataset.pos = ['esq', 'dir', 'centro'].includes(pos) ? pos : 'dir';
    f.dataset.forma = ['ret', 'circulo', 'forma'].includes(forma) ? forma : 'ret';
    f.dataset.larg = String(limitar(parseInt(larg, 10) || 40, 10, 100));
    f.dataset.leg = leg === '0' ? '0' : '1';
    const img = document.createElement('img');
    img.src = src; img.alt = legenda || 'Imagem do texto'; img.draggable = false;
    const l = document.createElement('span');
    l.className = 'esc-leg';
    l.contentEditable = somenteLeitura ? 'false' : 'true';
    l.textContent = legenda;
    const alca = document.createElement('span');
    alca.className = 'esc-alca';
    alca.title = 'Arraste para mudar o tamanho';
    f.append(img, l, alca);
    estilizarFigura(f);
    return f;
}

function estilizarFigura(f) {
    f.style.width = f.dataset.larg + '%';
    const src = imagens.get(f.dataset.id);
    f.style.shapeOutside = f.dataset.pos === 'centro' ? 'none'
        : f.dataset.forma === 'circulo' ? 'circle(50%)'
        : f.dataset.forma === 'forma' && src ? `url("${src}")` : 'none';
    f.style.shapeImageThreshold = '0.3';
}

function inserirNoCursor(no, range) {
    let r = range;
    if (!r || !ed.contains(r.startContainer) || r.startContainer.parentElement?.closest('.esc-fig')) {
        // sem cursor no texto: vai para o fim
        r = document.createRange();
        const ult = ed.lastElementChild && !ed.lastElementChild.classList.contains('esc-fig') ? ed.lastElementChild : null;
        if (ult) { r.selectNodeContents(ult); r.collapse(false); } else { const p = document.createElement('p'); ed.appendChild(p); r.setStart(p, 0); }
    }
    r.deleteContents();
    r.insertNode(no);
    if (ed.firstChild === no) ed.insertBefore(document.createElement('p'), null);
    atualizarVazio();
}

async function inserirImagens(arquivos, range) {
    const lista = [...arquivos].filter((a) => a.type.startsWith('image/'));
    if (!lista.length) return;
    for (const a of lista) {
        try {
            const src = await comprimir(a, 1400);
            const id = novoId('i');
            imagens.set(id, src);
            const f = criarFigura({ id, pos: 'dir', larg: 40 });
            inserirNoCursor(f, range);
            selecionarFigura(f);
        } catch (e) { aviso('Não consegui ler a imagem ' + a.name + '.', 'erro'); }
    }
    marcarAlterado();
    contar();
}

let ultimoRange = null;
document.addEventListener('selectionchange', () => {
    const s = getSelection();
    if (s.rangeCount && ed.contains(s.anchorNode)) {
        ultimoRange = s.getRangeAt(0).cloneRange();
        marcarParagrafoAtual();
    }
});

$('esc-inserir-img').addEventListener('click', () => $('esc-arq-texto').click());
$('esc-arq-texto').addEventListener('change', (e) => { inserirImagens(e.target.files, ultimoRange); e.target.value = ''; });

function selecionarFigura(f) {
    if (figSel && figSel !== f) figSel.classList.remove('sel');
    figSel = f;
    if (!f || somenteLeitura) { figbarra.hidden = true; return; }
    f.classList.add('sel');
    figbarra.hidden = false;
    figbarra.querySelectorAll('[data-pos]').forEach((b) => b.classList.toggle('ativo', b.dataset.pos === f.dataset.pos));
    figbarra.querySelectorAll('[data-forma]').forEach((b) => b.classList.toggle('ativo', b.dataset.forma === f.dataset.forma));
    $('esc-fig-larg').value = f.dataset.larg;
    $('esc-fig-leg').classList.toggle('ativo', f.dataset.leg !== '0');
    posicionarFigbarra();
}

function posicionarFigbarra() {
    if (!figSel || figbarra.hidden) return;
    if (!ed.contains(figSel)) { selecionarFigura(null); return; }
    const r = figSel.getBoundingClientRect(), p = palco.getBoundingClientRect();
    const w = figbarra.offsetWidth, h = figbarra.offsetHeight;
    let x = r.left + r.width / 2 - p.left - w / 2;
    let y = r.top - p.top - h - 10;
    if (y < 52) y = r.bottom - p.top + 10;
    figbarra.style.left = limitar(x, 6, p.width - w - 6) + 'px';
    figbarra.style.top = limitar(y, 6, p.height - h - 6) + 'px';
}
mesaEl.addEventListener('scroll', posicionarFigbarra, { passive: true });

figbarra.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
figbarra.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !figSel) return;
    if (b.dataset.pos) figSel.dataset.pos = b.dataset.pos;
    else if (b.dataset.forma) figSel.dataset.forma = b.dataset.forma;
    else if (b.id === 'esc-fig-leg') figSel.dataset.leg = figSel.dataset.leg === '0' ? '1' : '0';
    else if (b.id === 'esc-fig-del') { removerFigura(figSel); return; }
    estilizarFigura(figSel);
    selecionarFigura(figSel);
    marcarAlterado();
});
$('esc-fig-larg').addEventListener('input', (e) => {
    if (!figSel) return;
    figSel.dataset.larg = e.target.value;
    estilizarFigura(figSel);
    posicionarFigbarra();
    marcarAlterado();
});

function removerFigura(f) {
    f.remove();
    selecionarFigura(null);
    marcarAlterado();
    atualizarVazio();
    contar();
}

/** Range do texto no ponto (x, y) da tela (Chrome/Safari: caretRangeFromPoint; Firefox: caretPositionFromPoint). */
function rangeNoPonto(x, y) {
    let r = null;
    if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
    else if (document.caretPositionFromPoint) {
        const p = document.caretPositionFromPoint(x, y);
        if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset); r.collapse(true); }
    }
    if (!r || !ed.contains(r.startContainer)) return null;
    const el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    if (el?.closest('.esc-fig')) return null;
    return r;
}

const zonaDoPonto = (x) => {
    const r = ed.getBoundingClientRect();
    const k = (x - r.left) / Math.max(1, r.width);
    return k < 0.36 ? 'esq' : k > 0.64 ? 'dir' : 'centro';
};
const NOMES_ZONA = { esq: 'à esquerda · texto contorna', dir: 'à direita · texto contorna', centro: 'centralizada' };

// arrastar (mover no texto) e redimensionar pelo canto
ed.addEventListener('pointerdown', (e) => {
    const f = e.target.closest('.esc-fig');
    if (!f || e.button !== 0 || somenteLeitura) return;
    if (e.target.closest('.esc-leg')) { selecionarFigura(f); return; }
    e.preventDefault();
    selecionarFigura(f);
    const x0 = e.clientX, y0 = e.clientY;
    if (e.target.classList.contains('esc-alca')) {
        const w0 = f.getBoundingClientRect().width, total = ed.getBoundingClientRect().width;
        const sinal = f.dataset.pos === 'dir' ? -1 : 1;
        const mover = (ev) => {
            f.dataset.larg = String(Math.round(limitar((w0 + (ev.clientX - x0) * sinal * (f.dataset.pos === 'centro' ? 2 : 1)) / total * 100, 10, 100)));
            estilizarFigura(f);
            $('esc-fig-larg').value = f.dataset.larg;
            posicionarFigbarra();
        };
        const soltar = () => { removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); marcarAlterado(); };
        addEventListener('pointermove', mover);
        addEventListener('pointerup', soltar);
        return;
    }
    let arrastando = false, fantasma = null, cursor = null, zona = null, alvo = null;
    const mover = (ev) => {
        if (!arrastando) {
            if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
            arrastando = true;
            f.classList.add('esc-arrastando');
            figbarra.hidden = true;
            fantasma = Object.assign(document.createElement('img'), { src: imagens.get(f.dataset.id), className: 'esc-fantasma' });
            cursor = Object.assign(document.createElement('div'), { className: 'esc-cursor-solta' });
            zona = Object.assign(document.createElement('div'), { className: 'esc-zona' });
            document.body.append(fantasma, cursor, zona);
        }
        fantasma.style.left = ev.clientX + 'px';
        fantasma.style.top = ev.clientY + 'px';
        zona.style.left = ev.clientX + 'px';
        zona.style.top = ev.clientY - 40 + 'px';
        zona.textContent = NOMES_ZONA[zonaDoPonto(ev.clientX)];
        alvo = rangeNoPonto(ev.clientX, ev.clientY);
        const rr = alvo && (alvo.getClientRects()[0] || alvo.getBoundingClientRect());
        if (rr && rr.height) Object.assign(cursor.style, { display: 'block', left: rr.left - 1 + 'px', top: rr.top + 'px', height: rr.height + 'px' });
        else cursor.style.display = 'none';
        // rolagem automática perto das bordas
        const m = mesaEl.getBoundingClientRect();
        if (ev.clientY < m.top + 60) mesaEl.scrollTop -= 14; else if (ev.clientY > m.bottom - 60) mesaEl.scrollTop += 14;
    };
    const soltar = (ev) => {
        removeEventListener('pointermove', mover);
        removeEventListener('pointerup', soltar);
        if (!arrastando) return;
        fantasma.remove(); cursor.remove(); zona.remove();
        f.classList.remove('esc-arrastando');
        f.dataset.pos = zonaDoPonto(ev.clientX);
        if (alvo && !f.contains(alvo.startContainer)) {
            alvo.insertNode(f);
            ed.normalize();
        }
        estilizarFigura(f);
        selecionarFigura(f);
        marcarAlterado();
    };
    addEventListener('pointermove', mover);
    addEventListener('pointerup', soltar);
});

document.addEventListener('pointerdown', (e) => {
    if (figSel && !e.target.closest('.esc-fig') && !figbarra.contains(e.target)) selecionarFigura(null);
});

document.addEventListener('keydown', (e) => {
    if (!figSel || somenteLeitura || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
    const a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.classList?.contains('esc-leg'))) return;
    const s = getSelection();
    if (s.anchorNode && figSel.querySelector('.esc-leg')?.contains(s.anchorNode)) return;
    e.preventDefault();
    removerFigura(figSel);
});

// colar: imagens viram figuras; texto entra sem a formatação de fora
ed.addEventListener('paste', (e) => {
    if (somenteLeitura) return;
    const arqs = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    e.preventDefault();
    if (arqs.length) { inserirImagens(arqs, getSelection().rangeCount ? getSelection().getRangeAt(0) : ultimoRange); return; }
    const txt = e.clipboardData?.getData('text/plain') || '';
    if (txt) inserirTextoMultilinha(txt);
});

// arrastar arquivo de imagem: na folha entra no texto; no resto da mesa vira inspiração
palco.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files') && !somenteLeitura) e.preventDefault(); });
palco.addEventListener('drop', (e) => {
    const arqs = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'));
    if (!arqs.length || somenteLeitura) return; // .json segue para o importador comum
    e.preventDefault();
    e.stopPropagation();
    document.getElementById('lab')?.classList.remove('lab-soltando');
    if (folha.contains(e.target)) inserirImagens(arqs, rangeNoPonto(e.clientX, e.clientY));
    else adicionarInspiracoes(arqs);
});

/* ---------- texto: estado vazio, contagem, parágrafo atual, máquina de escrever ---------- */

function atualizarVazio() {
    const vazio = !ed.textContent.trim() && !ed.querySelector('.esc-fig');
    if (vazio) ed.dataset.vazio = ''; else delete ed.dataset.vazio;
}

let palavrasInicio = null, metaAvisada = false;
// conta direto nos nós de texto (sem clonar a folha inteira a cada pausa): em textos longos clonar travava a digitação
const BLOCOS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'BLOCKQUOTE', 'LI', 'BR']);
function contarPalavras() {
    let txt = '';
    const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
        acceptNode: (n) => (n.nodeType === 1 && n.classList.contains('esc-fig') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (n.nodeType === 3) txt += n.data; else if (BLOCOS.has(n.nodeName)) txt += '\n';
    }
    tamanhoTexto = txt.length;
    return { palavras: (txt.match(/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu) || []).length, caracteres: txt.replace(/\n/g, '').length };
}
// texto grande: espera mais para contar/medir/guardar rascunho e liga o modo leve da folha
let tamanhoTexto = 0;
const GRANDE = 60000, ENORME = 250000;
const espera = (base) => (tamanhoTexto > ENORME ? base * 8 : tamanhoTexto > GRANDE ? base * 3 : base);
const quandoOcioso = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 1));
function modoLeve() {
    ed.classList.toggle('esc-grande', tamanhoTexto > GRANDE);
    // o corretor do navegador relê o documento inteiro a cada tecla: em textos enormes ele trava, então desliga
    const corretor = tamanhoTexto <= ENORME;
    if (ed.spellcheck !== corretor) ed.spellcheck = corretor;
}
let tContar = 0;
function contar() {
    clearTimeout(tContar);
    tContar = setTimeout(() => quandoOcioso(() => {
        const { palavras, caracteres } = contarPalavras();
        modoLeve();
        if (palavrasInicio === null) palavrasInicio = palavras;
        const min = Math.max(1, Math.round(palavras / 200));
        const sessao = palavras - palavrasInicio;
        $('esc-contagem').textContent = `${palavras.toLocaleString('pt-BR')} palavra${palavras === 1 ? '' : 's'} · ${caracteres.toLocaleString('pt-BR')} caracteres · ~${min} min de leitura`
            + (sessao > 0 ? ` · +${sessao.toLocaleString('pt-BR')} hoje aqui` : '');
        const meta = +mesa.meta || 0;
        const k = meta ? Math.min(1, palavras / meta) : 0;
        $('esc-meta').hidden = !meta;
        $('esc-meta').querySelector('i').style.width = (k * 100).toFixed(1) + '%';
        $('esc-meta').classList.toggle('feita', k >= 1);
        $('esc-meta-txt').textContent = meta ? `${Math.round(k * 100)}% de ${meta.toLocaleString('pt-BR')}` : 'sem meta';
        if (meta && k >= 1 && !metaAvisada && sessao > 0) { metaAvisada = true; aviso(`Meta de ${meta.toLocaleString('pt-BR')} palavras alcançada!`); }
        if (k < 1) metaAvisada = false;
    }), espera(150));
}

function marcarParagrafoAtual() {
    const s = getSelection();
    let n = s.anchorNode;
    while (n && n.parentNode !== ed) n = n.parentNode;
    ed.querySelectorAll(':scope > .esc-atual').forEach((p) => { if (p !== n) p.classList.remove('esc-atual'); });
    if (n && n.nodeType === 1) n.classList.add('esc-atual');
}

// a tela acompanha o cursor quando o texto passa da parte de baixo (ou de cima) da mesa
function acompanharCursor() {
    const s = getSelection();
    if (!s.rangeCount || !ed.contains(s.anchorNode)) return;
    const rg = s.getRangeAt(0);
    let r = rg.getClientRects()[0];
    if (!r || !r.height) { const el = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement; r = el?.getBoundingClientRect(); }
    if (!r) return;
    const m = mesaEl.getBoundingClientRect();
    const folgaBaixo = Math.min(160, m.height * 0.25), folgaCima = 70;
    if (r.bottom > m.bottom - folgaBaixo) mesaEl.scrollTop += r.bottom - (m.bottom - folgaBaixo);
    else if (r.top < m.top + folgaCima) mesaEl.scrollTop -= (m.top + folgaCima) - r.top;
}

function rolarMaquina() {
    if (!mesa.maquina) { acompanharCursor(); return; }
    const s = getSelection();
    if (!s.rangeCount) return;
    const r = s.getRangeAt(0).getClientRects()[0] || s.anchorNode?.parentElement?.getBoundingClientRect();
    if (!r) return;
    const m = mesaEl.getBoundingClientRect();
    mesaEl.scrollTop += (r.top + r.height / 2) - (m.top + m.height * 0.45);
}

ed.addEventListener('input', (e) => {
    marcarAlterado();
    atualizarVazio();
    contar();
    rascunhoDepois();
    if (mesa.expansor.ativo && mesa.expansor.imediato && e.inputType === 'insertText') expandir(null);
    requestAnimationFrame(rolarMaquina);
    posicionarFigbarra();
});

/* ---------- expansor de texto ---------- */

const ATALHOS_PADRAO = [
    { g: ';ass', t: 'Atenciosamente,\nSeu nome' },
    { g: ';data', t: '{data_extenso}' },
    { g: ';tr', t: '— ' },
    { g: ';asp', t: '“{cursor}”' },
    { g: ';cena', t: '\n⁂\n' },
];
let atalhos = lerLocal('artifice-escrita-atalhos', null) || ATALHOS_PADRAO.map((a) => ({ ...a }));
const salvarAtalhos = () => gravarLocal('artifice-escrita-atalhos', atalhos);

function preencherModelo(t) {
    const agora = new Date();
    return t.replace(/\{data\}/g, agora.toLocaleDateString('pt-BR'))
        .replace(/\{data_extenso\}/g, agora.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }))
        .replace(/\{hora\}/g, agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
}

function inserirTextoMultilinha(txt) {
    const linhas = txt.replace(/\r\n?/g, '\n').split('\n');
    linhas.forEach((l, i) => {
        if (l) document.execCommand('insertText', false, l);
        if (i < linhas.length - 1) document.execCommand('insertLineBreak');
    });
}

/** Troca o atalho que termina no cursor pelo texto. Devolve true se expandiu. */
function expandir(delimitador) {
    const s = getSelection();
    if (!s.isCollapsed || !s.anchorNode || s.anchorNode.nodeType !== 3 || !ed.contains(s.anchorNode)) return false;
    const no = s.anchorNode, off = s.anchorOffset, antes = no.data.slice(0, off);
    const candidatos = atalhos.filter((a) => a.g && antes.endsWith(a.g)).sort((a, b) => b.g.length - a.g.length);
    for (const a of candidatos) {
        const ini = off - a.g.length;
        const anterior = ini > 0 ? no.data[ini - 1] : '';
        if (anterior && /[\p{L}\p{N}]/u.test(anterior) && /^[\p{L}\p{N}]/u.test(a.g)) continue; // não expande no meio de palavra
        s.setBaseAndExtent(no, ini, no, off);
        const texto = preencherModelo(a.t || '');
        const [pre, pos = null] = texto.split('{cursor}');
        const completo = pos === null ? pre : pre + pos;
        if (completo) inserirTextoMultilinha(completo); else document.execCommand('delete');
        if (delimitador === ' ' && pos === null && !/\s$/.test(completo)) document.execCommand('insertText', false, ' ');
        if (delimitador === 'Enter') document.execCommand('insertParagraph');
        if (pos) for (let i = 0; i < [...pos].length; i++) s.modify('move', 'backward', 'character');
        return true;
    }
    return false;
}

ed.addEventListener('keyup', (e) => { if (/^(Arrow|Page|Home|End|Enter)/.test(e.key)) requestAnimationFrame(rolarMaquina); });

ed.addEventListener('keydown', (e) => {
    if (mesa.teclas && !e.ctrlKey && !e.metaKey && (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace')) Som.tecla(e.key);
    if (palco.dataset.skin && palco.dataset.skin !== 'nenhuma' && e.key.length === 1) {
        const ts = palco.querySelectorAll('.esc-maq-corpo .teclas i');
        const t = ts[(e.key.toLowerCase().charCodeAt(0) * 7) % (ts.length || 1)];
        if (t) { t.classList.add('bat'); setTimeout(() => t.classList.remove('bat'), 90); }
    }
    if (!mesa.expansor.ativo || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'Tab') {
        if (expandir(e.key)) { e.preventDefault(); marcarAlterado(); contar(); }
    }
});

function desenharAtalhos() {
    const caixa = $('esc-atalhos');
    caixa.innerHTML = '';
    atalhos.forEach((a, i) => {
        const linha = document.createElement('div');
        linha.className = 'esc-atalho';
        const g = Object.assign(document.createElement('input'), { value: a.g, maxLength: 24, placeholder: ';atalho', title: 'O que você digita' });
        g.setAttribute('aria-label', 'Atalho');
        const t = Object.assign(document.createElement('textarea'), { value: a.t, maxLength: 4000, placeholder: 'Texto que entra no lugar', rows: 1 });
        t.setAttribute('aria-label', 'Texto expandido');
        const x = Object.assign(document.createElement('button'), { type: 'button', textContent: '✕', title: 'Apagar atalho' });
        g.addEventListener('input', () => { a.g = g.value.replace(/\s/g, ''); salvarAtalhos(); marcarAlterado(); });
        t.addEventListener('input', () => { a.t = t.value; salvarAtalhos(); marcarAlterado(); });
        x.addEventListener('click', () => { atalhos.splice(i, 1); salvarAtalhos(); desenharAtalhos(); marcarAlterado(); });
        linha.append(g, t, x);
        caixa.appendChild(linha);
    });
    if (!atalhos.length) caixa.innerHTML = '<p class="nota">Nenhum atalho. Crie um abaixo.</p>';
}
$('esc-novo-atalho').addEventListener('click', () => {
    atalhos.push({ g: ';', t: '' });
    salvarAtalhos();
    desenharAtalhos();
    const ins = $('esc-atalhos').querySelectorAll('input');
    ins[ins.length - 1]?.focus();
});
$('esc-atalho-selecao').addEventListener('click', () => {
    const txt = (ultimoRange && ultimoRange.toString().trim()) || '';
    if (!txt) return aviso('Selecione um trecho do texto primeiro.', 'erro');
    atalhos.push({ g: ';' + (txt.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/gi, '').slice(0, 4).toLowerCase() || 'x'), t: txt.slice(0, 4000) });
    salvarAtalhos();
    desenharAtalhos();
    aviso('Atalho criado. Ajuste o nome dele no painel.');
});

/* ---------- imagens de inspiração (órbita ao redor da folha) ---------- */

let inspiracoes = []; // { id, src, el, ang, fase, parado }

async function adicionarInspiracoes(arquivos) {
    const lista = [...arquivos].filter((a) => a.type.startsWith('image/'));
    for (const a of lista) {
        try { addInspiracao({ id: novoId('n'), src: await comprimir(a, 360) }); } catch (e) { aviso('Não consegui ler ' + a.name + '.', 'erro'); }
    }
    if (lista.length) { distribuirFases(); marcarAlterado(); desenharMiniaturas(); aviso(lista.length === 1 ? 'Imagem de inspiração adicionada.' : lista.length + ' imagens de inspiração adicionadas.'); }
}

function addInspiracao({ id, src }) {
    if (!RE_IMG.test(src || '')) return;
    const el = Object.assign(document.createElement('img'), { src, alt: 'Imagem de inspiração', draggable: false, className: 'esc-insp' });
    const item = { id, src, el, ang: 0, fase: Math.random() * Math.PI * 2, parado: false };
    el.addEventListener('pointerenter', () => { item.parado = true; });
    el.addEventListener('pointerleave', () => { item.parado = false; });
    el.addEventListener('click', () => ampliar(item));
    inspiracoes.push(item);
    orbita.appendChild(el);
}

function distribuirFases() {
    const lados = [[], []];
    inspiracoes.forEach((it, i) => lados[i % 2].push(it));
    for (const lado of lados) lado.forEach((it, k) => { it.ang = (k / Math.max(1, lado.length)) * Math.PI * 2; });
}

function removerInspiracao(item) {
    item.el.remove();
    inspiracoes = inspiracoes.filter((i) => i !== item);
    distribuirFases();
    desenharMiniaturas();
    marcarAlterado();
}

function desenharMiniaturas() {
    const c = $('esc-miniaturas');
    c.innerHTML = '';
    for (const it of inspiracoes) {
        const d = document.createElement('div');
        const img = Object.assign(document.createElement('img'), { src: it.src, alt: '' });
        img.addEventListener('click', () => ampliar(it));
        d.appendChild(img);
        if (!somenteLeitura) {
            const x = Object.assign(document.createElement('button'), { type: 'button', textContent: '✕', title: 'Tirar da mesa' });
            x.addEventListener('click', () => removerInspiracao(it));
            d.appendChild(x);
        }
        c.appendChild(d);
    }
    if (!inspiracoes.length) c.innerHTML = '<p class="nota" style="grid-column:1/-1">Nenhuma imagem ainda.</p>';
}

function ampliar(item) {
    const luz = document.createElement('div');
    luz.className = 'esc-luz';
    luz.innerHTML = '<figure style="margin:0"><img alt="Imagem de inspiração"><div></div></figure>';
    luz.querySelector('img').src = item.src;
    const bar = luz.querySelector('div');
    const fechar = () => { luz.remove(); removeEventListener('keydown', tecla, true); };
    const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } };
    if (!somenteLeitura) {
        const r = Object.assign(document.createElement('button'), { type: 'button', className: 'botao botao-fantasma botao-pequeno', textContent: 'Tirar da mesa' });
        r.addEventListener('click', () => { removerInspiracao(item); fechar(); });
        bar.appendChild(r);
    }
    const f = Object.assign(document.createElement('button'), { type: 'button', className: 'botao botao-pequeno', textContent: 'Fechar' });
    f.addEventListener('click', fechar);
    bar.appendChild(f);
    luz.addEventListener('click', (e) => { if (e.target === luz) fechar(); });
    addEventListener('keydown', tecla, true);
    document.body.appendChild(luz);
}

$('esc-add-insp').addEventListener('click', () => $('esc-arq-insp').click());
$('esc-arq-insp').addEventListener('change', (e) => { adicionarInspiracoes(e.target.files); e.target.value = ''; });
orbita.addEventListener('wheel', (e) => { mesaEl.scrollTop += e.deltaY; }, { passive: true });

let layout = { W: 0, H: 0, esq: 0, dir: 0 };
function medirLayout() {
    const p = palco.getBoundingClientRect(), f = folha.getBoundingClientRect();
    layout = { W: p.width, H: p.height, esq: Math.max(0, f.left - p.left), dir: Math.max(0, p.right - f.right) };
}
new ResizeObserver(medirLayout).observe(palco);
new ResizeObserver(medirLayout).observe(folha);

let tAnterior = performance.now(), relogio = 0;
function animar(t) {
    // ~30 quadros por segundo e parado com a aba escondida: horas de Mesa aberta não podem pesar na placa de vídeo
    if (document.hidden || t - tAnterior < 32) { requestAnimationFrame(animar); return; }
    const dt = Math.min(0.1, (t - tAnterior) / 1000);
    tAnterior = t;
    const cfg = mesa.insp;
    if (!cfg.pausado && !document.hidden) relogio += dt * cfg.vel;
    const n = inspiracoes.length;
    if (n) {
        const { W, H, esq, dir } = layout;
        const s = cfg.tam;
        const cabe = (m) => m >= s * 0.75 + 16;
        const lados = cabe(esq) && cabe(dir) ? ['esq', 'dir'] : cabe(esq) ? ['esq'] : cabe(dir) ? ['dir'] : ['volta'];
        const grupos = Object.fromEntries(lados.map((l) => [l, []]));
        inspiracoes.forEach((it, i) => grupos[lados[i % lados.length]].push(it));
        for (const [lado, itens] of Object.entries(grupos)) {
            const margem = lado === 'esq' ? esq : lado === 'dir' ? dir : W;
            const tam = lado === 'volta' ? s : Math.min(s, margem - 16);
            const cx = lado === 'esq' ? esq / 2 : lado === 'dir' ? W - dir / 2 : W / 2;
            const cy = H / 2;
            const rx = Math.max(4, margem / 2 - tam / 2 - 8);
            const ry = Math.max(10, H / 2 - tam / 2 - 54);
            const sentido = lado === 'dir' ? -1 : 1;
            itens.forEach((it, k) => {
                if (!cfg.pausado && !it.parado && !document.hidden) it.ang += dt * cfg.vel * 0.16 * sentido;
                let x, y, esc = 1, op = cfg.opac, rot, z = 1;
                if (cfg.modo === 'flutuar') {
                    const passo = H / itens.length;
                    x = cx + Math.cos(relogio * 0.5 + it.fase) * Math.min(14, rx);
                    y = (k + 0.5) * passo + Math.sin(relogio * 0.7 + it.fase) * Math.min(16, passo / 4);
                    rot = Math.sin(relogio * 0.45 + it.fase) * 5;
                } else {
                    const a = it.ang;
                    x = cx + Math.cos(a) * rx;
                    y = cy + Math.sin(a) * ry;
                    const prof = (1 + Math.cos(a) * (lado === 'dir' ? -1 : 1)) / 2; // mais perto da folha = mais à frente
                    esc = 0.78 + 0.22 * prof;
                    op = cfg.opac * (0.5 + 0.5 * prof);
                    rot = Math.sin(a * 2 + it.fase) * 8;
                    z = 1 + Math.round(prof * 10);
                    if (lado === 'volta') op *= 0.6;
                }
                if (it.parado) { esc = Math.max(esc, 1.06); op = 1; }
                if (it.tam !== tam) { it.tam = tam; it.el.style.width = it.el.style.height = tam + 'px'; } // mudar tamanho a cada quadro refazia o layout da página
                it.el.style.transform = `translate(${(x - tam / 2).toFixed(1)}px, ${(y - tam / 2).toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${esc.toFixed(3)})`;
                const o = op.toFixed(2); if (it.op !== o) { it.op = o; it.el.style.opacity = o; }
                if (it.z !== z) { it.z = z; it.el.style.zIndex = z; }
            });
        }
    }
    requestAnimationFrame(animar);
}
requestAnimationFrame(animar);

/* ---------- barra de ferramentas (no estilo do Google Docs) ---------- */

const barra = $('esc-ferramentas');
barra.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); }); // não perde a seleção do texto
// volta a seleção que o texto tinha antes de clicar num select/campo da barra
function voltarSelecao() {
    ed.focus();
    const s = getSelection();
    if (ultimoRange && !(s.rangeCount && ed.contains(s.anchorNode))) { s.removeAllRanges(); s.addRange(ultimoRange); }
}
// comandos que precisam gravar a formatação como estilo (cor, fonte, recuo) e não como tag antiga
function comCss(cmd, valor) {
    document.execCommand('styleWithCSS', false, true);
    try { document.execCommand(cmd, false, valor); } finally { document.execCommand('styleWithCSS', false, false); }
}
function depoisDeFormatar() { marcarAlterado(); contar(); estadoBarra(); }

barra.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cmd]');
    if (!b || somenteLeitura) return;
    ed.focus();
    if (b.dataset.cmd === 'indent' || b.dataset.cmd === 'outdent') comCss(b.dataset.cmd, null);
    else if (b.dataset.cmd === 'removeFormat') { document.execCommand('removeFormat'); document.execCommand('unlink'); }
    else document.execCommand(b.dataset.cmd, false, null);
    depoisDeFormatar();
});
$('esc-bloco').addEventListener('change', (e) => {
    voltarSelecao();
    document.execCommand('formatBlock', false, e.target.value);
    depoisDeFormatar();
});

// fonte do trecho (vazio = volta para a fonte escolhida na mesa)
// cursor sem nada selecionado (linha vazia, começo de palavra): cria um trecho vazio com o estilo e põe o cursor dentro,
// para o que for digitado já sair na fonte/tamanho escolhidos
function estiloNoCursor(prop, valor) {
    const s = getSelection();
    if (!s.rangeCount || !s.isCollapsed || !ed.contains(s.anchorNode)) return false;
    const r = s.getRangeAt(0);
    let sp = r.startContainer.nodeType === 3 ? r.startContainer.parentElement : r.startContainer;
    // já está num trecho vazio criado aqui: só troca o estilo
    if (!(sp && sp.dataset && 'cursor' in sp.dataset && sp.textContent.replace(/\u200B/g, '') === '')) {
        sp = document.createElement('span');
        sp.dataset.cursor = '';
        sp.textContent = '\u200B';
        r.insertNode(sp);
        // tira o <br> de linha vazia que ficaria depois do trecho
        const br = sp.nextSibling;
        if (br && br.nodeName === 'BR' && !br.nextSibling) br.remove();
    }
    sp.style[prop] = valor;
    const nr = document.createRange();
    nr.setStart(sp.firstChild, sp.firstChild.length);
    nr.collapse(true);
    s.removeAllRanges();
    s.addRange(nr);
    ultimoRange = nr.cloneRange();
    return true;
}
// o caractere invisível do trecho some assim que algo é digitado nele
ed.addEventListener('input', () => {
    ed.querySelectorAll('span[data-cursor]').forEach((sp) => {
        const t = sp.textContent;
        if (t.replace(/\u200B/g, '') === '') return;
        const s = getSelection();
        const estava = s.rangeCount && sp.contains(s.anchorNode) ? s.anchorOffset : null;
        const tn = sp.firstChild;
        if (sp.childNodes.length === 1 && tn.nodeType === 3) {
            const antes = tn.nodeValue.slice(0, estava ?? 0).split('\u200B').length - 1;
            tn.nodeValue = tn.nodeValue.replace(/\u200B/g, '');
            if (estava !== null) { const r = document.createRange(); r.setStart(tn, Math.max(0, estava - antes)); r.collapse(true); s.removeAllRanges(); s.addRange(r); }
        }
        delete sp.dataset.cursor;
    });
});

$('esc-fonte').addEventListener('change', (e) => {
    voltarSelecao();
    if (e.target.value && estiloNoCursor('fontFamily', e.target.value)) { const v = e.target.value; depoisDeFormatar(); $('esc-fonte').value = v; ed.focus(); return; }
    if (e.target.value) comCss('fontName', e.target.value);
    else limparEstiloNaSelecao('fontFamily');
    depoisDeFormatar();
});

// tamanho em px no trecho: − / campo / +
// elemento onde a seleção começa (quando ela começa "antes" de um span, usa o próprio span)
function noDoCursor() {
    const s = getSelection();
    if (!s.rangeCount) return null;
    const r = s.getRangeAt(0);
    let n = r.startContainer;
    if (n.nodeType === 1 && n.childNodes[r.startOffset] && !r.collapsed) n = n.childNodes[r.startOffset];
    while (n && n.nodeType === 3 && !n.nodeValue.trim() && n.nextSibling && !r.collapsed) n = n.nextSibling;
    if (n && n.nodeType === 3) n = n.parentElement;
    return n;
}
const TAMANHOS = [8, 9, 10, 11, 12, 14, 16, 18, 19, 20, 22, 24, 28, 32, 36, 48, 60, 72];
function tamanhoAtual() {
    let n = noDoCursor();
    return n && ed.contains(n) ? Math.round(parseFloat(getComputedStyle(n).fontSize)) : limitar(+mesa.tamanho || 19, 12, 32);
}
function aplicarTamanho(px) {
    px = limitar(Math.round(+px || 0), 6, 120);
    voltarSelecao();
    const s = getSelection();
    if (s.rangeCount && s.isCollapsed && estiloNoCursor('fontSize', px + 'px')) { $('esc-tam').value = px; depoisDeFormatar(); $('esc-tam').value = px; ed.focus(); return; }
    if (!s.rangeCount || s.isCollapsed) { $('esc-tam').value = tamanhoAtual(); return; }
    // o fontSize 7 marca o trecho; depois troca por span com o tamanho certo
    document.execCommand('styleWithCSS', false, false);
    document.execCommand('fontSize', false, '7');
    const novos = [];
    ed.querySelectorAll('font[size="7"]').forEach((f) => {
        const sp = document.createElement('span');
        sp.style.fontSize = px + 'px';
        if (f.getAttribute('face')) sp.style.fontFamily = f.getAttribute('face');
        if (f.getAttribute('color')) sp.style.color = f.getAttribute('color');
        sp.append(...f.childNodes);
        f.replaceWith(sp);
        novos.push(sp);
        sp.querySelectorAll('span').forEach((d) => { d.style.fontSize = ''; if (!d.getAttribute('style')) d.replaceWith(...d.childNodes); });
    });
    ed.querySelectorAll('span[style*="font-size: xxx-large"], span[style*="font-size:xxx-large"]').forEach((sp) => { sp.style.fontSize = px + 'px'; });
    if (novos.length) { // mantém o trecho selecionado para os próximos cliques (+, negrito, cor…)
        const r = document.createRange();
        r.setStartBefore(novos[0]);
        r.setEndAfter(novos[novos.length - 1]);
        s.removeAllRanges();
        s.addRange(r);
        ultimoRange = r.cloneRange();
    }
    $('esc-tam').value = px;
    depoisDeFormatar();
}
const passoTamanho = (dir) => {
    const t = tamanhoAtual();
    const prox = dir > 0 ? TAMANHOS.find((x) => x > t) ?? t + 4 : [...TAMANHOS].reverse().find((x) => x < t) ?? Math.max(6, t - 1);
    aplicarTamanho(prox);
};
$('esc-tam-mais').addEventListener('click', () => passoTamanho(1));
$('esc-tam-menos').addEventListener('click', () => passoTamanho(-1));
$('esc-tam').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); aplicarTamanho(e.target.value); } });
$('esc-tam').addEventListener('change', (e) => aplicarTamanho(e.target.value));

// tira uma propriedade de estilo dos spans dentro da seleção
function limparEstiloNaSelecao(prop) {
    const s = getSelection();
    if (!s.rangeCount) return;
    const r = s.getRangeAt(0);
    ed.querySelectorAll('span[style], font').forEach((el) => {
        if (!r.intersectsNode(el)) return;
        if (el.tagName === 'FONT') { el.removeAttribute('face'); return; }
        el.style[prop] = '';
        if (!el.getAttribute('style')) el.replaceWith(...el.childNodes);
    });
}

// cor do texto e marca-texto
$('esc-cor').addEventListener('input', (e) => { $('esc-cor-barra').style.background = e.target.value; });
$('esc-cor').addEventListener('change', (e) => { voltarSelecao(); comCss('foreColor', e.target.value); depoisDeFormatar(); });
$('esc-marca').addEventListener('input', (e) => { $('esc-marca-barra').style.background = e.target.value; });
$('esc-marca').addEventListener('change', (e) => { voltarSelecao(); comCss('hiliteColor', e.target.value); depoisDeFormatar(); });

// link (Ctrl+K): só http(s), mailto e tel
function inserirLink() {
    if (somenteLeitura) return;
    voltarSelecao();
    const s = getSelection();
    const atual = s.anchorNode?.parentElement?.closest('a');
    let url = prompt('Endereço do link (deixe vazio para tirar o link):', atual?.getAttribute('href') || 'https://');
    if (url === null) return;
    url = url.trim();
    voltarSelecao();
    if (!url || url === 'https://') { if (atual) { const r = document.createRange(); r.selectNodeContents(atual); s.removeAllRanges(); s.addRange(r); } document.execCommand('unlink'); depoisDeFormatar(); return; }
    if (!/^(https?:|mailto:|tel:)/i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
    if (s.isCollapsed) document.execCommand('insertHTML', false, `<a href="${url.replace(/[<>"']/g, encodeURIComponent)}">${url.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')}</a>&nbsp;`);
    else document.execCommand('createLink', false, url);
    ed.querySelectorAll('a').forEach((a) => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
    depoisDeFormatar();
}
$('esc-link').addEventListener('click', inserirLink);
// Ctrl+clique abre o link (clique comum só põe o cursor, como no Docs)
ed.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (a && (e.ctrlKey || e.metaKey || somenteLeitura) && /^(https?:|mailto:|tel:)/i.test(a.getAttribute('href'))) { e.preventDefault(); window.open(a.href, '_blank', 'noopener'); }
});

// espaçamento entre linhas do parágrafo
$('esc-entre').addEventListener('change', (e) => {
    voltarSelecao();
    const s = getSelection();
    if (!s.rangeCount) return;
    const r = s.getRangeAt(0);
    const blocos = [...ed.querySelectorAll('p, div, h1, h2, h3, blockquote, li')].filter((b) => r.intersectsNode(b));
    for (const b of blocos) b.style.lineHeight = e.target.value || '';
    depoisDeFormatar();
});

// zoom da folha (só na tela; não muda o texto)
$('esc-zoom').addEventListener('change', (e) => {
    folha.style.zoom = e.target.value === '1' ? '' : e.target.value;
    gravarLocal('artifice-escrita-zoom', e.target.value);
});
{ const z = lerLocal('artifice-escrita-zoom', '1'); if ($('esc-zoom').querySelector(`option[value="${z}"]`)) { $('esc-zoom').value = z; if (z !== '1') folha.style.zoom = z; } }

$('esc-bt-imprimir').addEventListener('click', () => window.print());

// pintar formatação: guarda negrito/itálico/sublinhado/cor/fonte/tamanho do cursor e aplica no próximo trecho selecionado
let pincel = null;
$('esc-bt-pincel').addEventListener('click', () => {
    if (pincel) { pincel = null; barra.classList.remove('pintando'); return; }
    voltarSelecao();
    const s = getSelection();
    let n = s.rangeCount ? s.getRangeAt(0).startContainer : null;
    if (n && n.nodeType === 3) n = n.parentElement;
    if (!n || !ed.contains(n)) return;
    const cs = getComputedStyle(n);
    pincel = {
        bold: document.queryCommandState('bold'), italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'), strikeThrough: document.queryCommandState('strikeThrough'),
        cor: cs.color, fonte: n.closest('[style*="font-family"]') ? cs.fontFamily : '', tam: Math.round(parseFloat(cs.fontSize)),
    };
    barra.classList.add('pintando');
});
ed.addEventListener('mouseup', () => {
    if (!pincel) return;
    const s = getSelection();
    if (!s.rangeCount || s.isCollapsed) return;
    const p = pincel; pincel = null; barra.classList.remove('pintando');
    document.execCommand('removeFormat');
    for (const c of ['bold', 'italic', 'underline', 'strikeThrough']) if (p[c] !== document.queryCommandState(c)) document.execCommand(c);
    comCss('foreColor', p.cor);
    if (p.fonte) comCss('fontName', p.fonte);
    if (p.tam !== limitar(+mesa.tamanho || 19, 12, 32)) aplicarTamanho(p.tam);
    depoisDeFormatar();
});

// atalhos de teclado do Docs
ed.addEventListener('keydown', (e) => {
    if (somenteLeitura || !(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    let feito = true;
    if (k === 'k' && !e.shiftKey) inserirLink();
    else if (k === '\\') { document.execCommand('removeFormat'); depoisDeFormatar(); }
    else if (e.shiftKey && (k === '>' || k === '.')) passoTamanho(1);
    else if (e.shiftKey && (k === '<' || k === ',')) passoTamanho(-1);
    else if (e.shiftKey && ['l', 'e', 'r', 'j'].includes(k)) { document.execCommand({ l: 'justifyLeft', e: 'justifyCenter', r: 'justifyRight', j: 'justifyFull' }[k]); depoisDeFormatar(); }
    else if (e.shiftKey && (e.code === 'Digit7' || e.code === 'Digit8')) { document.execCommand(e.code === 'Digit7' ? 'insertOrderedList' : 'insertUnorderedList'); depoisDeFormatar(); }
    else if (!e.shiftKey && (k === ']' || k === '[')) { comCss(k === ']' ? 'indent' : 'outdent'); depoisDeFormatar(); }
    else if (e.altKey && ['0', '1', '2', '3'].includes(k)) { document.execCommand('formatBlock', false, ['p', 'h1', 'h2', 'h3'][+k]); depoisDeFormatar(); }
    else feito = false;
    if (feito) e.preventDefault();
});
ed.addEventListener('keydown', (e) => { if (e.altKey && e.shiftKey && e.code === 'Digit5' && !somenteLeitura) { e.preventDefault(); document.execCommand('strikeThrough'); depoisDeFormatar(); } });

const FONTE_ROTULOS = [...$('esc-fonte').options].map((o) => [o.value.split(',')[0].replace(/'/g, '').trim().toLowerCase(), o.value]);
function estadoBarra() {
    for (const b of barra.querySelectorAll('button[data-cmd]')) {
        try { b.classList.toggle('ativo', /^(bold|italic|underline|strikeThrough|justify|insert(Un)?[Oo]rdered)/.test(b.dataset.cmd) && document.queryCommandState(b.dataset.cmd)); } catch (e) { /* comando sem estado */ }
    }
    try {
        const v = String(document.queryCommandValue('formatBlock') || 'p').toLowerCase();
        $('esc-bloco').value = ['h1', 'h2', 'h3', 'blockquote'].includes(v) ? v : 'p';
    } catch (e) { /* navegador sem formatBlock */ }
    if (document.activeElement !== $('esc-tam')) $('esc-tam').value = tamanhoAtual();
    const n = noDoCursor();
    const comFonte = n && ed.contains(n) ? n.closest('[style*="font-family"], font[face]') : null;
    if (!comFonte || !ed.contains(comFonte)) $('esc-fonte').value = '';
    else {
        const nome = getComputedStyle(n).fontFamily.split(',')[0].replace(/["']/g, '').trim().toLowerCase();
        const achou = FONTE_ROTULOS.find(([r]) => r === nome);
        $('esc-fonte').value = achou ? achou[1] : '';
    }
}
document.addEventListener('selectionchange', () => { if (ed.contains(getSelection().anchorNode)) estadoBarra(); });

$('esc-bt-baixar').addEventListener('click', () => {
    const r = $('esc-bt-baixar').getBoundingClientRect();
    abrirMenu([
        { rotulo: 'Texto puro (.txt)', acao: baixarTxt },
        { rotulo: 'Página com imagens (.html)', acao: baixarHtml },
        { rotulo: 'Imprimir / salvar em PDF', acao: () => window.print() },
        '-',
        { rotulo: 'Tela cheia', acao: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()) },
    ], r.left, r.bottom + 6);
});

/* ---------- exportar ---------- */

const nomeArquivo = () => nomeProjeto().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').toLowerCase().replace(/^-|-$/g, '') || 'texto';
function baixarTxt() {
    const c = ed.cloneNode(true);
    c.querySelectorAll('.esc-fig').forEach((f) => f.replaceWith(document.createTextNode('')));
    document.body.appendChild(Object.assign(c, { style: 'position:fixed;left:-9999px;top:0;white-space:pre-wrap' }));
    const txt = c.innerText;
    c.remove();
    baixar(nomeArquivo() + '.txt', txt, 'text/plain;charset=utf-8');
}
function htmlLimpoParaExportar() {
    const c = ed.cloneNode(true);
    c.querySelectorAll('.esc-atual').forEach((e) => e.classList.remove('esc-atual'));
    c.querySelectorAll('.esc-fig').forEach((f) => {
        const fig = document.createElement('figure');
        const pos = f.dataset.pos, larg = f.dataset.larg;
        fig.setAttribute('style', `width:${larg}%;margin:${pos === 'centro' ? '1em auto' : pos === 'dir' ? '.3em 0 .7em 1.3em' : '.3em 1.3em .7em 0'};float:${pos === 'centro' ? 'none' : pos === 'dir' ? 'right' : 'left'};`
            + (f.dataset.forma === 'circulo' ? 'shape-outside:circle(50%);' : ''));
        const img = document.createElement('img');
        img.src = imagens.get(f.dataset.id) || '';
        img.setAttribute('style', 'width:100%;display:block;' + (f.dataset.forma === 'circulo' ? 'border-radius:50%;aspect-ratio:1;object-fit:cover' : ''));
        fig.appendChild(img);
        const leg = f.querySelector('.esc-leg')?.textContent.trim();
        if (leg && f.dataset.leg !== '0' && f.dataset.forma === 'ret') fig.appendChild(Object.assign(document.createElement('figcaption'), { textContent: leg }));
        f.replaceWith(fig);
    });
    return c.innerHTML;
}
function baixarHtml() {
    const titulo = nomeProjeto().replace(/[<>&"]/g, '');
    const doc = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${titulo}</title><style>body{max-width:${mesa.largura}px;margin:40px auto;padding:0 20px;font:${mesa.tamanho}px/${mesa.entrelinha} ${FONTES[mesa.fonte]};color:#1d1d1f}figcaption{font:italic .8em sans-serif;text-align:center;opacity:.75}blockquote{border-left:3px solid #999;margin:1em 0;padding-left:1em;font-style:italic}hr{border:0;text-align:center}hr::before{content:'⁂'}</style></head><body><h1>${titulo}</h1>${htmlLimpoParaExportar()}</body></html>`;
    baixar(nomeArquivo() + '.html', doc, 'text/html;charset=utf-8');
}
$('esc-baixar-txt').addEventListener('click', baixarTxt);
$('esc-baixar-html').addEventListener('click', baixarHtml);
$('esc-imprimir').addEventListener('click', () => window.print());

/* ---------- serializar / reconstruir com lista branca ---------- */

function serializar() {
    const c = ed.cloneNode(true);
    c.querySelectorAll('.esc-atual').forEach((e) => e.classList.remove('esc-atual'));
    c.querySelectorAll('.esc-fig').forEach((f) => {
        const n = document.createElement('span');
        n.className = 'esc-fig';
        for (const k of ['id', 'pos', 'forma', 'larg', 'leg']) n.dataset[k] = f.dataset[k] || '';
        n.textContent = f.querySelector('.esc-leg')?.textContent || '';
        f.replaceWith(n);
    });
    return c.innerHTML;
}

const TAGS = { P: 'p', DIV: 'div', BR: 'br', B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's', H1: 'h1', H2: 'h2', H3: 'h3',
    BLOCKQUOTE: 'blockquote', UL: 'ul', OL: 'ol', LI: 'li', HR: 'hr', SUB: 'sub', SUP: 'sup', SPAN: 'span', FONT: 'span', A: 'a' };
// estilos que a barra grava (o resto é descartado ao abrir/colar)
const RE_COR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|transparent)$/i;
function copiarEstilos(n, el, tag) {
    const st = n.style;
    if (!st) return;
    if (st.color && RE_COR.test(st.color)) el.style.color = st.color;
    if (st.backgroundColor && RE_COR.test(st.backgroundColor)) el.style.backgroundColor = st.backgroundColor;
    if (st.fontFamily && /^[\w\s,'"-]{1,120}$/.test(st.fontFamily)) el.style.fontFamily = st.fontFamily;
    if (st.fontSize && /^\d{1,3}(\.\d+)?px$/.test(st.fontSize)) el.style.fontSize = st.fontSize;
    if (st.fontWeight && /^(bold|[5-9]00)$/.test(st.fontWeight)) el.style.fontWeight = 'bold';
    if (st.fontStyle === 'italic') el.style.fontStyle = 'italic';
    if (/^(underline|line-through)/.test(st.textDecorationLine || st.textDecoration || '')) el.style.textDecoration = (st.textDecorationLine || st.textDecoration).split(' ')[0];
    if (/^(p|div|h1|h2|h3|blockquote|li)$/.test(tag)) {
        if (st.lineHeight && /^[0-9.]{1,4}$/.test(st.lineHeight)) el.style.lineHeight = st.lineHeight;
        if (st.marginLeft && /^\d{1,3}px$/.test(st.marginLeft)) el.style.marginLeft = st.marginLeft;
    }
    if (n.tagName === 'FONT') {
        if (n.getAttribute('color') && RE_COR.test(n.getAttribute('color'))) el.style.color = n.getAttribute('color');
        if (n.getAttribute('face') && /^[\w\s,'"-]{1,120}$/.test(n.getAttribute('face'))) el.style.fontFamily = n.getAttribute('face');
    }
}
function reconstruir(origem, destino, nivel = 0) {
    for (const n of origem.childNodes) {
        if (n.nodeType === 3) { destino.appendChild(document.createTextNode(n.nodeValue)); continue; }
        if (n.nodeType !== 1 || nivel > 40) continue;
        if (n.tagName === 'SPAN' && n.classList.contains('esc-fig')) {
            const d = n.dataset;
            const f = criarFigura({ id: d.id, pos: d.pos, forma: d.forma, larg: d.larg, leg: d.leg, legenda: (n.textContent || '').slice(0, 300) });
            if (f) destino.appendChild(f);
            continue;
        }
        const tag = TAGS[n.tagName];
        if (!tag) { if (!/^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|EMBED|SVG|MATH|IMG|VIDEO|AUDIO)$/.test(n.tagName)) reconstruir(n, destino, nivel + 1); continue; }
        const el = document.createElement(tag);
        const al = n.style?.textAlign;
        if (al && /^(left|right|center|justify)$/.test(al) && /^(p|div|h1|h2|h3|blockquote|li)$/.test(tag)) el.style.textAlign = al;
        copiarEstilos(n, el, tag);
        if (tag === 'a') {
            const h = n.getAttribute('href') || '';
            if (/^(https?:|mailto:|tel:)/i.test(h)) { el.setAttribute('href', h); el.target = '_blank'; el.rel = 'noopener noreferrer'; }
        }
        if (tag !== 'br' && tag !== 'hr') reconstruir(n, el, nivel + 1);
        destino.appendChild(el);
    }
}
function carregarHtml(html) {
    const tpl = document.createElement('template'); // conteúdo inerte: nada executa nem carrega
    tpl.innerHTML = String(html || '');
    const frag = document.createDocumentFragment();
    reconstruir(tpl.content, frag);
    ed.replaceChildren(frag);
    if (!ed.firstChild) ed.appendChild(document.createElement('p')).appendChild(document.createElement('br'));
}

/* ---------- projeto (lab-comum) ---------- */

function obterDados() {
    const usados = new Set([...ed.querySelectorAll('.esc-fig')].map((f) => f.dataset.id));
    const imgs = {};
    for (const id of usados) if (imagens.has(id)) imgs[id] = imagens.get(id);
    return {
        v: 1,
        b64: b64.de(JSON.stringify({ html: serializar(), mesa, atalhos, drive: driveLigado })),
        imagens: imgs,
        inspiracoes: inspiracoes.map(({ id, src }) => ({ id, src })),
    };
}

function aplicarDados(d) {
    let corpo = {};
    try { corpo = d.b64 ? JSON.parse(b64.para(d.b64)) : { html: '' }; } catch (e) { corpo = {}; }
    for (const [id, src] of Object.entries(d.imagens || {})) if (/^[\w-]{1,40}$/.test(id) && RE_IMG.test(src)) imagens.set(id, src);
    carregarHtml(corpo.html);
    ligarDrive(corpo.drive && /^[\w-]{10,100}$/.test(corpo.drive.id || '') ? corpo.drive : null);
    if (corpo.mesa) { mesa = misturarMesa({ ...corpo.mesa, som: mesa.som, volume: mesa.volume, teclas: mesa.teclas, foco: mesa.foco }); }
    if (Array.isArray(corpo.atalhos)) {
        for (const a of corpo.atalhos) {
            if (!a || typeof a.g !== 'string' || typeof a.t !== 'string') continue;
            const igual = atalhos.find((x) => x.g === a.g);
            if (!igual) atalhos.push({ g: a.g.slice(0, 24), t: a.t.slice(0, 4000) });
        }
        if (!somenteLeitura) salvarAtalhos();
    }
    for (const it of (Array.isArray(d.inspiracoes) ? d.inspiracoes : []).slice(0, 40)) if (it && /^[\w-]{1,40}$/.test(it.id || '')) addInspiracao(it);
    distribuirFases();
    desenharMiniaturas();
    desenharAtalhos();
    aplicarMesa();
    atualizarVazio();
    palavrasInicio = null;
    contar();
    medirUso();
}

function limpar() {
    ligarDrive(null);
    selecionarFigura(null);
    imagens.clear();
    ed.replaceChildren();
    ed.appendChild(document.createElement('p')).appendChild(document.createElement('br'));
    inspiracoes.forEach((i) => i.el.remove());
    inspiracoes = [];
    desenharMiniaturas();
    atualizarVazio();
    palavrasInicio = null;
    contar();
    medirUso();
}

function medirUso() {
    // estimativa sem montar o JSON inteiro (que repetia o texto em base64 e todas as imagens a cada pausa)
    let tam = 0;
    try {
        tam = Math.ceil(serializar().length * 1.37) + 400; // base64 do corpo
        for (const f of ed.querySelectorAll('.esc-fig')) tam += (imagens.get(f.dataset.id) || '').length;
        for (const i of inspiracoes) tam += (i.src || '').length;
    } catch (e) { return; }
    const k = tam / LIMITE;
    $('esc-uso').querySelector('i').style.width = Math.min(100, k * 100).toFixed(1) + '%';
    $('esc-uso').classList.toggle('cheio', k > 0.9);
    $('esc-uso-txt').textContent = `Tamanho do projeto: ${(tam / 1024).toFixed(0)} KB de ${(LIMITE / 1024).toFixed(0)} KB` + (k > 1 ? ' · grande demais para salvar: tire ou diminua imagens' : '');
}
let tUso = 0;
const usoDepois = () => { clearTimeout(tUso); tUso = setTimeout(() => quandoOcioso(medirUso), espera(900)); };

// rascunho local do texto ainda não salvo (o navegador pode fechar sem aviso)
let tRasc = 0;
function rascunhoDepois() {
    usoDepois();
    if (somenteLeitura) return;
    clearTimeout(tRasc);
    tRasc = setTimeout(() => quandoOcioso(() => {
        if (new URLSearchParams(location.search).get('projeto')) { try { localStorage.removeItem('artifice-escrita-rascunho'); } catch (e) { /* sem storage */ } return; }
        if (!gravarLocal('artifice-escrita-rascunho', { titulo: $('lab-nome')?.value || '', dados: obterDados(), em: Date.now() })) {
            gravarLocal('artifice-escrita-rascunho', { titulo: $('lab-nome')?.value || '', dados: { ...obterDados(), imagens: {}, inspiracoes: [] }, em: Date.now() });
        }
    }), espera(2500));
}

// menu do botão direito: só sobre imagens (no texto fica o menu nativo, com as sugestões do corretor)
menuContexto(ed, (e) => {
    const f = e.target.closest?.('.esc-fig');
    if (!f || somenteLeitura) return null;
    selecionarFigura(f);
    const mudar = (k, v) => () => { f.dataset[k] = v; estilizarFigura(f); selecionarFigura(f); marcarAlterado(); };
    return [
        { titulo: 'Imagem no texto' },
        { rotulo: 'À esquerda (texto contorna)', acao: mudar('pos', 'esq') },
        { rotulo: 'Centralizada', acao: mudar('pos', 'centro') },
        { rotulo: 'À direita (texto contorna)', acao: mudar('pos', 'dir') },
        '-',
        { rotulo: 'Contorno', itens: [
            { rotulo: 'Retângulo', acao: mudar('forma', 'ret') },
            { rotulo: 'Círculo', acao: mudar('forma', 'circulo') },
            { rotulo: 'Forma da imagem (PNG transparente)', acao: mudar('forma', 'forma') },
        ] },
        { rotulo: 'Largura', itens: [25, 33, 50, 75, 100].map((p) => ({ rotulo: p + '%', acao: mudar('larg', String(p)) })) },
        { rotulo: f.dataset.leg === '0' ? 'Mostrar legenda' : 'Esconder legenda', acao: mudar('leg', f.dataset.leg === '0' ? '1' : '0') },
        '-',
        { rotulo: 'Remover imagem', perigo: true, acao: () => removerFigura(f) },
    ];
});

/* ---------- Google Drive (grava sempre numa cópia) e PDF do computador ---------- */

let driveLigado = null; // { id, nome } do arquivo de origem
const driveCfg = $('esc-drive')?.dataset || null;
const csrfToken = () => document.querySelector('meta[name="csrf-token"]')?.content || '';
const htmlSeguro = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function ligarDrive(d) {
    driveLigado = d ? { id: d.id, nome: String(d.nome || 'Documento').slice(0, 200) } : null;
    if (!driveCfg) return;
    $('esc-drive-ligado').hidden = !driveLigado;
    $('esc-drive-auto-l').hidden = !driveLigado;
    $('esc-drive-estado').textContent = driveLigado ? `Ligado a "${driveLigado.nome}" (as mudanças vão para a cópia).` : '';
}

async function salvarNoDrive(silencioso = false) {
    if (!driveLigado || !driveCfg || somenteLeitura) return;
    const est = $('esc-drive-estado');
    if (!silencioso) est.textContent = 'Salvando a cópia no Drive…';
    try {
        const r = await fetch(driveCfg.salvar, { method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrfToken() },
            body: JSON.stringify({ origem: driveLigado.id, nome: driveLigado.nome, html: serializar() }) }).then((x) => x.json());
        if (!r.ok) throw new Error(r.erro || r.message || 'erro');
        est.innerHTML = '';
        est.append(`Cópia salva no Drive às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. `);
        if (r.copia?.link) { const a = document.createElement('a'); a.href = r.copia.link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Abrir cópia'; est.append(a); }
    } catch (e) { est.textContent = 'Não salvou no Drive: ' + e.message; }
}
let tDrive = 0;
ed.addEventListener('input', () => {
    if (!driveLigado || !$('esc-drive-auto')?.checked) return;
    clearTimeout(tDrive); tDrive = setTimeout(() => salvarNoDrive(true), 20000);
});

async function abrirDoDrive(id, nome) {
    const est = $('esc-drive-estado');
    est.textContent = `Abrindo "${nome}"… (PDF e Word levam alguns segundos)`;
    try {
        const r = await fetch(driveCfg.abrir + '?id=' + encodeURIComponent(id), { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then((x) => x.json());
        if (!r.ok) throw new Error(r.erro || 'erro');
        carregarHtml(r.html);
        ligarDrive({ id, nome: r.nome });
        if ($('lab-nome') && !$('lab-nome').value) $('lab-nome').value = r.nome;
        atualizarVazio(); contar(); medirUso(); marcarAlterado();
        aviso('Arquivo aberto. As mudanças vão para uma cópia no seu Drive.');
    } catch (e) { est.textContent = 'Não abriu: ' + e.message; }
}

function escolherDoDrive() {
    const dlg = document.createElement('dialog');
    dlg.style.cssText = 'width:min(520px,92vw);max-height:80vh;padding:14px;border-radius:12px;border:1px solid var(--linha-forte);background:var(--painel);color:var(--texto)';
    dlg.innerHTML = '<div style="display:flex;gap:6px;margin-bottom:8px"><input type="search" placeholder="Buscar no Drive…" style="flex:1;padding:6px 8px"><button type="button" class="botao botao-fantasma botao-pequeno" data-x>Fechar</button></div><div class="pequeno" data-trilha style="margin-bottom:6px"></div><div data-lista style="overflow:auto;max-height:55vh"></div>';
    document.body.appendChild(dlg); dlg.showModal();
    const lista = dlg.querySelector('[data-lista]'), busca = dlg.querySelector('input'), trilha = dlg.querySelector('[data-trilha]');
    const caminho = [];
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    dlg.addEventListener('close', () => dlg.remove());
    const LEGIVEIS = /google-apps\.document|pdf|wordprocessingml|msword|opendocument\.text|rtf|text\/(plain|markdown|x-markdown)/;
    async function carregar() {
        trilha.textContent = '📁 Work Flower' + caminho.map((c) => ' › ' + c.nome).join('');
        lista.textContent = 'Carregando…';
        const u = new URL(driveCfg.lista, location.href);
        if (busca.value.trim()) u.searchParams.set('q', busca.value.trim());
        if (caminho.length) u.searchParams.set('pasta', caminho[caminho.length - 1].id);
        let r;
        try { r = await fetch(u, { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then((x) => x.json()); } catch (e) { lista.textContent = 'Não deu para falar com o Drive.'; return; }
        lista.innerHTML = '';
        if (!r.conectado) { lista.innerHTML = '<p>O Google Drive não está conectado. ' + (r.pagina ? '<a href="' + htmlSeguro(r.pagina) + '" target="_blank">Conectar em Armazenamento</a>' : '') + '</p>'; return; }
        if (!r.ok) { lista.textContent = r.erro || 'Erro no Drive.'; return; }
        if (caminho.length) { const v = document.createElement('button'); v.type = 'button'; v.className = 'botao botao-fantasma botao-pequeno'; v.textContent = '← Voltar'; v.onclick = () => { caminho.pop(); carregar(); }; lista.appendChild(v); }
        const itens = (r.arquivos || []).filter((a) => /folder/.test(a.mime) || LEGIVEIS.test(a.mime));
        if (!itens.length) lista.append(Object.assign(document.createElement('p'), { textContent: 'Nada que a Mesa abra aqui (Documentos, PDF, Word, .txt, .md).' }));
        for (const a of itens) {
            const b = document.createElement('button'); b.type = 'button';
            b.style.cssText = 'display:block;width:100%;text-align:left;padding:7px 8px;border:0;border-bottom:1px solid var(--linha);background:none;color:inherit;cursor:pointer';
            b.textContent = (/folder/.test(a.mime) ? '📁 ' : /pdf/.test(a.mime) ? '📕 ' : '📄 ') + a.nome;
            b.onclick = () => { if (/folder/.test(a.mime)) { caminho.push({ id: a.id, nome: a.nome }); carregar(); } else { dlg.close(); abrirDoDrive(a.id, a.nome); } };
            lista.appendChild(b);
        }
    }
    let tb = 0; busca.oninput = () => { clearTimeout(tb); tb = setTimeout(carregar, 400); };
    carregar();
}

// PDF do computador: o pdf.js (cdnjs, o mesmo do editor de PDF) tira o texto de cada página em parágrafos
async function abrirPdfLocal(arq) {
    const est = $('esc-drive-estado');
    est.textContent = 'Lendo o PDF…';
    try {
        if (!window.pdfjsLib) {
            await new Promise((ok, erro) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; sc.onload = ok; sc.onerror = erro; document.head.appendChild(sc); });
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }
        const pdf = await window.pdfjsLib.getDocument({ data: await arq.arrayBuffer() }).promise;
        const partes = [];
        for (let n = 1; n <= Math.min(pdf.numPages, 600); n++) {
            const c = await (await pdf.getPage(n)).getTextContent();
            let linha = '', ultY = null, pars = [], ultAlt = 12;
            for (const it of c.items) {
                const y = it.transform[5], alt = Math.abs(it.transform[3]) || ultAlt;
                if (ultY !== null && Math.abs(y - ultY) > alt * 1.8 && linha.trim()) { pars.push(linha.trim()); linha = ''; }
                linha += it.str + (it.hasEOL ? ' ' : '');
                ultY = y; ultAlt = alt;
            }
            if (linha.trim()) pars.push(linha.trim());
            partes.push(pars.map((p) => '<p>' + htmlSeguro(p.replace(/\s+/g, ' ')) + '</p>').join(''));
            if (n % 20 === 0) est.textContent = `Lendo o PDF… página ${n} de ${pdf.numPages}`;
        }
        carregarHtml(partes.join('<hr>'));
        ligarDrive(null);
        if ($('lab-nome') && !$('lab-nome').value) $('lab-nome').value = arq.name.replace(/\.pdf$/i, '');
        atualizarVazio(); contar(); medirUso(); marcarAlterado();
        est.textContent = `PDF aberto (${pdf.numPages} páginas). Salve para guardar como projeto.`;
    } catch (e) { est.textContent = 'Não consegui ler este PDF (se for escaneado, abra pelo Drive: o Google faz o OCR).'; }
}

if (driveCfg && !somenteLeitura) {
    $('esc-drive-abrir').onclick = () => (driveCfg.lista ? escolherDoDrive() : aviso('Google Drive indisponível.', 'erro'));
    $('esc-drive-salvar').onclick = () => salvarNoDrive();
    $('esc-drive-soltar').onclick = () => { ligarDrive(null); marcarAlterado(); };
    $('esc-pdf-abrir').onclick = () => $('esc-pdf-arq').click();
    $('esc-pdf-arq').onchange = (e) => { if (e.target.files[0]) abrirPdfLocal(e.target.files[0]); e.target.value = ''; };
} else if (driveCfg) { $('esc-drive').hidden = true; }

/* ---------- início ---------- */

document.execCommand('defaultParagraphSeparator', false, 'p');
document.execCommand('styleWithCSS', false, false);
if (somenteLeitura) {
    ed.contentEditable = 'false';
    barra.querySelectorAll('button[data-cmd], #esc-inserir-img, #esc-bloco, #esc-fonte, #esc-tam, #esc-tam-mais, #esc-tam-menos, .esc-cor, #esc-link, #esc-entre, #esc-bt-pincel').forEach((b) => { b.hidden = true; });
    barra.querySelectorAll('.esc-sep').forEach((s) => { s.hidden = true; });
    ['esc-add-insp', 'esc-novo-atalho', 'esc-atalho-selecao'].forEach((id) => { $(id).hidden = true; });
}
limpar();
desenharAtalhos();
aplicarMesa();

iniciarLab({ obterDados, aplicarDados, limpar });

// recupera o rascunho local se a página abriu vazia (sem ?projeto, sem arquivo importado)
let temUltimo = false;
try { temUltimo = !!localStorage.getItem('lab-ultimo:' + location.pathname); } catch (e) { /* sem storage */ }
if (!somenteLeitura && !new URLSearchParams(location.search).get('projeto') && (!temUltimo || new URLSearchParams(location.search).has('novo'))) {
    setTimeout(() => {
        const r = lerLocal('artifice-escrita-rascunho', null);
        if (!r?.dados || !('vazio' in ed.dataset) || inspiracoes.length) return;
        limpar();
        aplicarDados(r.dados);
        if ($('lab-nome') && !$('lab-nome').value) $('lab-nome').value = r.titulo || '';
        marcarAlterado();
        aviso('Rascunho recuperado. Salve para guardar como projeto.');
    }, 120);
}
medirUso();
