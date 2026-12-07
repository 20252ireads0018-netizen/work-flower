/*
 * Música — som dos instrumentos (Web Audio). Funciona com AudioContext e OfflineAudioContext.
 * Usa amostras reais (musica-amostras.js, FluidR3 GM) quando o timbre já foi carregado; enquanto carrega,
 * ou se a carga falhar, cai na síntese própria abaixo.
 *   preparar(timbres) → Promise           — carrega as amostras (chame antes de exportar WAV)
 *   tocarNota(c, destino, timbre, midi, t, dur, vel)
 *   segurarNota(c, destino, timbre, midi, vel) → { deslizar | null, soltar }
 *   tocarPeca(c, destino, peca, t, vel)        — bateria sintetizada
 *   clique(c, destino, t, forte)               — metrônomo
 */
const V = '?v=' + (document.getElementById('mus-cena')?.dataset.v || '1');
const [{ freq }, A] = await Promise.all([import('./musica-teoria.js' + V), import('./musica-amostras.js' + V)]);
export const preparar = (timbres) => A.preparar(timbres);
export const amostraPronta = (timbre) => A.pronto(timbre);

/* ---------- contexto ao vivo ---------- */
let ctx = null, mestre = null, volume = 0.7;
export function audio() {
    if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4;
        mestre = ctx.createGain();
        mestre.gain.value = volume;
        mestre.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return { c: ctx, mestre };
}
export function definirVolume(v) { volume = v; if (mestre) mestre.gain.value = v; }

/* ---------- utilidades ---------- */
const cacheRuido = new WeakMap();
function ruido(c) {
    if (cacheRuido.has(c)) return cacheRuido.get(c);
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    cacheRuido.set(c, b);
    return b;
}
/** Envelope ADSR num GainNode. Devolve o instante em que o som acaba. */
function adsr(g, t, dur, { a = 0.01, d = 0.1, s = 0.7, r = 0.2 }, vel) {
    const p = g.gain;
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(vel, t + a);
    p.setTargetAtTime(vel * s, t + a, d / 3);
    const fim = t + Math.max(dur, a + 0.02);
    p.cancelScheduledValues(fim);
    p.setTargetAtTime(0.0001, fim, r / 4);
    return fim + r * 1.5;
}
function osc(c, tipo, f, t, fim, destino, amp = 1, detune = 0) {
    const o = c.createOscillator();
    o.type = tipo;
    o.frequency.value = f;
    o.detune.value = detune;
    const g = c.createGain();
    g.gain.value = amp;
    o.connect(g).connect(destino);
    o.start(t); o.stop(fim);
    return o;
}
function vibrato(c, alvos, f, t, fim, { taxa = 5.2, prof = 0.006, atraso = 0.25 } = {}) {
    const lfo = c.createOscillator();
    lfo.frequency.value = taxa;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(f * prof, t + atraso + 0.2);
    lfo.connect(g);
    alvos.forEach((o) => g.connect(o.frequency));
    lfo.start(t); lfo.stop(fim);
}
function filtro(c, tipo, f, q = 0.8) {
    const b = c.createBiquadFilter();
    b.type = tipo; b.frequency.value = f; b.Q.value = q;
    return b;
}
function ar(c, destino, t, fim, f, q, amp) {
    const n = c.createBufferSource();
    n.buffer = ruido(c);
    n.loop = true;
    const bp = filtro(c, 'bandpass', f, q);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.04);
    g.gain.setTargetAtTime(amp * 0.35, t + 0.05, 0.08);
    g.gain.setTargetAtTime(0.0001, fim - 0.05, 0.04);
    n.connect(bp).connect(g).connect(destino);
    n.start(t); n.stop(fim);
}

/* ---------- Karplus-Strong (cordas dedilhadas) ---------- */
const cacheKS = new WeakMap();
function bufferKS(c, midi, { decai = 0.996, brilho = 0.5, dur = 2.6 } = {}, chave = '') {
    let mapa = cacheKS.get(c);
    if (!mapa) { mapa = new Map(); cacheKS.set(c, mapa); }
    const k = midi + chave;
    if (mapa.has(k)) return mapa.get(k);
    const sr = c.sampleRate;
    const buf = c.createBuffer(1, Math.floor(sr * dur), sr);
    const d = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / freq(midi)));
    const linha = new Float32Array(N);
    // excitação: ruído suavizado (brilho baixo = palheta mais macia / dedo)
    let ant = 0;
    for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; ant = ant + brilho * (r - ant); linha[i] = ant; }
    let p = 0;
    for (let i = 0; i < d.length; i++) {
        const prox = (p + 1) % N;
        const v = linha[p];
        d[i] = v;
        linha[p] = decai * 0.5 * (v + linha[prox]);
        p = prox;
    }
    mapa.set(k, buf);
    return buf;
}
function dedilhado(c, destino, midi, t, dur, vel, o) {
    const s = c.createBufferSource();
    s.buffer = bufferKS(c, midi, o, o.chave);
    const g = c.createGain();
    let ultimo = s;
    if (o.corpo) { const b = filtro(c, 'peaking', o.corpo, 1.2); b.gain.value = 5; s.connect(b); ultimo = b; }
    if (o.lp) { const b = filtro(c, 'lowpass', o.lp, 0.7); ultimo.connect(b); ultimo = b; }
    g.gain.setValueAtTime(vel, t);
    g.gain.setTargetAtTime(0.0001, t + dur, o.solta ?? 0.25);
    ultimo.connect(g).connect(destino);
    s.start(t);
    s.stop(t + Math.min(o.dur ?? 2.6, dur + 1.4));
}

/* ---------- vozes ---------- */
function piano(c, destino, midi, t, dur, vel) {
    const f = freq(midi);
    const g = c.createGain();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(9000, f * 14), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 3), t + 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.35);
    g.gain.setTargetAtTime(vel * 0.2, t + 0.36, 0.8);
    g.gain.cancelScheduledValues(t + dur);
    g.gain.setTargetAtTime(0.0001, t + dur, 0.12);
    lp.connect(g).connect(destino);
    const fim = t + dur + 0.8;
    [[1, 'triangle', 0.6], [2, 'sine', 0.22], [3, 'sine', 0.08], [1.003, 'sawtooth', 0.05]].forEach(([m, tipo, amp]) => osc(c, tipo, f * m, t, fim, lp, amp));
}

function barra(c, destino, midi, t, dur, vel, { parciais, decai, brilho = 1 }) {
    const f = freq(midi);
    parciais.forEach(([m, amp, k], i) => {
        const g = c.createGain();
        const d = decai * (k ?? 1) * Math.min(1.4, 500 / f + 0.5);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vel * amp, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        g.connect(destino);
        if (f * m < 18000) osc(c, 'sine', f * m, t, t + d + 0.02, g);
    });
    // golpe da baqueta
    const n = c.createBufferSource();
    n.buffer = ruido(c);
    const g = c.createGain();
    g.gain.setValueAtTime(vel * 0.25 * brilho, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    n.connect(filtro(c, 'bandpass', Math.min(9000, f * 4), 1)).connect(g).connect(destino);
    n.start(t); n.stop(t + 0.04);
}

function sopro(c, destino, midi, t, dur, vel, o) {
    const f = freq(midi);
    const g = c.createGain();
    const fim = adsr(g, t, dur, o.env, vel * (o.ganho ?? 1));
    let entrada = g;
    if (o.lp) {
        const lp = filtro(c, 'lowpass', Math.min(o.lpMax ?? 12000, f * o.lp), o.q ?? 0.7);
        if (o.abre) { lp.frequency.setValueAtTime(f * 1.2, t); lp.frequency.exponentialRampToValueAtTime(Math.min(o.lpMax ?? 12000, f * o.lp), t + o.abre); }
        lp.connect(g); entrada = lp;
    }
    let pre = entrada;
    for (const [fc, ganho, q] of o.formantes || []) {
        const pk = filtro(c, 'peaking', fc, q); pk.gain.value = ganho; pk.connect(pre); pre = pk;
    }
    g.connect(destino);
    const oscs = o.ondas.map(([tipo, m, amp, det]) => osc(c, tipo, f * m, t, fim, pre, amp, det || 0));
    if (o.vib) vibrato(c, oscs, f, t, fim, o.vib);
    if (o.ar) ar(c, g, t, fim, Math.min(10000, f * o.ar[0]), o.ar[1], o.ar[2]);
    return { oscs, g, f, mult: o.ondas.map(([, m]) => m) };
}

const TIMBRES = {
    piano: (c, d, m, t, dur, v) => piano(c, d, m, t, dur, v),
    violao: (c, d, m, t, dur, v) => dedilhado(c, d, m, t, Math.max(dur, 0.25), v * 0.95, { decai: m < 52 ? 0.997 : m < 64 ? 0.995 : 0.993, brilho: 0.55, corpo: 220 }),
    baixo: (c, d, m, t, dur, v) => dedilhado(c, d, m, t, Math.max(dur, 0.2), v * 1.25, { decai: 0.998, brilho: 0.25, lp: 1600, chave: 'b', solta: 0.08 }),
    harpa: (c, d, m, t, dur, v) => dedilhado(c, d, m, t, Math.max(dur, 1.2), v, { decai: 0.9975, brilho: 0.35, corpo: 300, dur: 3.2, chave: 'h', solta: 0.6 }),
    kalimba: (c, d, m, t, dur, v) => barra(c, d, m, t, dur, v * 0.8, { parciais: [[1, 0.8, 1.6], [5.4, 0.12, 0.25], [2, 0.05, 0.6]], decai: 1.6, brilho: 0.4 }),
    xilofone: (c, d, m, t, dur, v) => barra(c, d, m, t, dur, v * 0.8, { parciais: [[1, 0.8, 1], [3, 0.3, 0.5], [6.1, 0.08, 0.3]], decai: 0.55, brilho: 1.4 }),
    marimba: (c, d, m, t, dur, v) => barra(c, d, m, t, dur, v * 0.9, { parciais: [[1, 0.9, 1], [4, 0.22, 0.35], [9.9, 0.04, 0.2]], decai: 1.1, brilho: 0.6 }),
    flauta: (c, d, m, t, dur, v) => sopro(c, d, m, t, dur, v, {
        env: { a: 0.06, d: 0.15, s: 0.85, r: 0.12 }, ganho: 0.55,
        ondas: [['sine', 1, 0.8], ['sine', 2, 0.18], ['sine', 3, 0.06]], vib: { taxa: 5, prof: 0.005 }, ar: [1, 2, 0.12],
    }),
    flautaDoce: (c, d, m, t, dur, v) => sopro(c, d, m, t, dur, v, {
        env: { a: 0.03, d: 0.1, s: 0.9, r: 0.06 }, ganho: 0.45,
        ondas: [['triangle', 1, 0.8], ['sine', 2, 0.12]], ar: [1.5, 1.5, 0.08],
    }),
    clarinete: (c, d, m, t, dur, v) => sopro(c, d, m, t, dur, v, {
        env: { a: 0.04, d: 0.1, s: 0.85, r: 0.08 }, ganho: 0.35, lp: 5, q: 1,
        ondas: [['square', 1, 0.6], ['sine', 1, 0.4]], vib: { taxa: 4.5, prof: 0.002, atraso: 0.4 },
    }),
    sax: (c, d, m, t, dur, v) => sopro(c, d, m, t, dur, v, {
        env: { a: 0.03, d: 0.15, s: 0.8, r: 0.1 }, ganho: 0.3, lp: 7, lpMax: 4500, q: 1.2,
        formantes: [[800, 6, 1.5], [1700, 4, 2]],
        ondas: [['sawtooth', 1, 0.6], ['sawtooth', 1, 0.3, 7]], vib: { taxa: 5.5, prof: 0.007, atraso: 0.3 }, ar: [3, 1, 0.04],
    }),
    trompete: (c, d, m, t, dur, v) => sopro(c, d, m, t, dur, v, {
        env: { a: 0.03, d: 0.12, s: 0.8, r: 0.08 }, ganho: 0.3, lp: 9, lpMax: 7000, q: 1.5, abre: 0.06,
        formantes: [[1300, 5, 1.2]],
        ondas: [['sawtooth', 1, 0.7], ['sawtooth', 1, 0.3, -5]], vib: { taxa: 5, prof: 0.003, atraso: 0.4 },
    }),
    trombone: (c, d, m, t, dur, v) => sopro(c, d, m, t, dur, v, {
        env: { a: 0.05, d: 0.15, s: 0.8, r: 0.1 }, ganho: 0.4, lp: 7, lpMax: 3500, q: 1.2, abre: 0.08,
        formantes: [[600, 5, 1.2]],
        ondas: [['sawtooth', 1, 0.7], ['sawtooth', 1, 0.3, 6]],
    }),
    violino: (c, d, m, t, dur, v) => sopro(c, d, m, t, dur, v, {
        env: { a: 0.07, d: 0.2, s: 0.85, r: 0.15 }, ganho: 0.28, lp: 10, lpMax: 6000, q: 0.8,
        formantes: [[500, 4, 1.5], [3000, 5, 2]],
        ondas: [['sawtooth', 1, 0.5], ['sawtooth', 1, 0.5, 8]], vib: { taxa: 5.8, prof: 0.006, atraso: 0.2 }, ar: [4, 1, 0.02],
    }),
    cello: (c, d, m, t, dur, v) => sopro(c, d, m, t, dur, v, {
        env: { a: 0.09, d: 0.2, s: 0.85, r: 0.18 }, ganho: 0.35, lp: 9, lpMax: 3500, q: 0.8,
        formantes: [[250, 5, 1.5], [1500, 3, 2]],
        ondas: [['sawtooth', 1, 0.5], ['sawtooth', 1, 0.5, 6]], vib: { taxa: 5, prof: 0.005, atraso: 0.25 },
    }),
    voz: (c, d, m, t, dur, v) => sopro(c, d, m, t, dur, v, {
        env: { a: 0.08, d: 0.2, s: 0.85, r: 0.15 }, ganho: 0.25, lp: 14, lpMax: 5000,
        formantes: [[800, 12, 5], [1150, 9, 6], [2900, 6, 7]], // vogal "a"
        ondas: [['sawtooth', 1, 0.7], ['triangle', 1, 0.3, 4]], vib: { taxa: 5.5, prof: 0.012, atraso: 0.3 },
    }),
};

// variantes que têm amostra própria mas usam a síntese de um parente
TIMBRES.viola = TIMBRES.violino;
TIMBRES.contrabaixo = TIMBRES.cello;
TIMBRES.saxTenor = TIMBRES.sax;

function sintetizar(c, destino, timbre, midi, t, dur, vel) {
    return (TIMBRES[timbre] || TIMBRES.piano)(c, destino, midi, t, dur, vel);
}
export function tocarNota(c, destino, timbre, midi, t, dur = 0.6, vel = 0.6) {
    const v = A.tocar(c, destino, timbre, midi, t, dur, vel);
    if (v) return v;
    A.preparar(timbre); // primeiro toque: carrega em segundo plano; esta nota sai sintetizada
    return sintetizar(c, destino, timbre, midi, t, dur, vel);
}

/** Timbres de som sustentado (sopros, cordas friccionadas, voz): dá para deslizar a altura sem reatacar. */
export const CONTINUOS = new Set(["flauta", "flautaDoce", "clarinete", "sax", "saxTenor", "trompete", "trombone", "violino", "viola", "cello", "contrabaixo", "voz"]);

/**
 * Nota segurada: soa enquanto o botão estiver apertado e para ao soltar (com um pequeno fade).
 * Timbres contínuos (sopros, arco, voz) também deslizam a altura sem reatacar: deslizar(midi) aceita meio-termo
 * (ex.: 61,4), o que dá o glissando "gradiente". Os outros timbres devolvem deslizar = null (quem chama reataca).
 */
export function segurarNota(c, destino, timbre, midi, vel = 0.6) {
    const amostra = A.segurar(c, destino, timbre, midi, vel);
    if (amostra) return amostra;
    A.preparar(timbre);
    const saida = c.createGain();
    saida.connect(destino);
    const agora0 = c.currentTime + 0.01;
    const continua = CONTINUOS.has(timbre);
    // dura até 30 s (contínuos) ou o tempo natural de decaimento longo (piano, cordas dedilhadas, barras)
    const v = sintetizar(c, saida, timbre, midi, agora0, continua ? 30 : 6, vel);
    let solta = false;
    return {
        deslizar: continua && v && v.oscs ? (m, tempo = 0.06) => {
            if (solta) return;
            const agora = c.currentTime, nova = freq(m);
            v.oscs.forEach((o, i) => { o.frequency.cancelScheduledValues(agora); o.frequency.setTargetAtTime(nova * v.mult[i], agora, tempo); });
        } : null,
        soltar(fade = continua ? 0.07 : 0.12) {
            if (solta) return;
            solta = true;
            const agora = c.currentTime;
            saida.gain.setValueAtTime(saida.gain.value, agora);
            saida.gain.setTargetAtTime(0, agora, fade);
            v?.oscs?.forEach((o) => { try { o.stop(agora + fade * 8); } catch (e) { /* já parou */ } });
            setTimeout(() => { try { saida.disconnect(); } catch (e) { /* já desligado */ } }, (fade * 8 + 0.2) * 1000);
        },
    };
}

/** Compatível com a versão anterior: só para timbres contínuos. */
export function vozDeslizante(c, destino, timbre, midi, vel = 0.6) {
    return CONTINUOS.has(timbre) ? segurarNota(c, destino, timbre, midi, vel) : null;
}

/* ---------- bateria ---------- */
function ruidoFiltrado(c, destino, t, { tipo = 'highpass', f = 1000, q = 0.7, amp = 0.5, dec = 0.2 }) {
    const n = c.createBufferSource();
    n.buffer = ruido(c);
    const g = c.createGain();
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    n.connect(filtro(c, tipo, f, q)).connect(g).connect(destino);
    n.start(t); n.stop(t + dec + 0.02);
}
function pele(c, destino, t, f0, f1, dec, amp, ruidoAmp = 0) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dec * 0.4);
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    o.connect(g).connect(destino);
    o.start(t); o.stop(t + dec + 0.02);
    if (ruidoAmp) ruidoFiltrado(c, destino, t, { tipo: 'lowpass', f: 2500, amp: ruidoAmp, dec: 0.05 });
}
/** Clique do batedor/baqueta: ruído curtíssimo + seno agudo que some em poucos ms. */
function clique1(c, destino, t, amp, f = 3500) {
    ruidoFiltrado(c, destino, t, { tipo: 'bandpass', f, q: 0.9, amp, dec: 0.012 });
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f * 0.5, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.15, t + 0.01);
    g.gain.setValueAtTime(amp * 0.6, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
    o.connect(g).connect(destino);
    o.start(t); o.stop(t + 0.02);
}
/** Prato: ruído em várias faixas (brilho e "chiado") + parciais metálicos inarmônicos que decaem em tempos diferentes. */
function prato(c, destino, t, { dec, amp, hp, base = 340 }) {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.003);
    g.gain.exponentialRampToValueAtTime(amp * 0.4, t + Math.min(0.08, dec * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    const saida = filtro(c, 'highpass', hp, 0.6);
    saida.connect(g).connect(destino);
    [[1, 0.12], [1.47, 0.1], [2.09, 0.09], [2.56, 0.08], [3.31, 0.07], [4.07, 0.06], [5.18, 0.05], [6.41, 0.05]].forEach(([m, a], i) => {
        const fo = c.createGain();
        fo.gain.setValueAtTime(a, t);
        fo.gain.exponentialRampToValueAtTime(0.0001, t + dec * (1 - i * 0.07));
        fo.connect(saida);
        osc(c, 'square', base * m * 4.1, t, t + dec + 0.02, fo, 1);
    });
    [[6000, 1.2, 0.5], [9500, 1, 0.45], [13000, 0.8, 0.3]].forEach(([f, q, a], i) => {
        const n = c.createBufferSource();
        n.buffer = ruido(c);
        const gn = c.createGain();
        gn.gain.setValueAtTime(a, t);
        gn.gain.exponentialRampToValueAtTime(0.0001, t + dec * (0.7 + i * 0.15));
        n.connect(filtro(c, 'bandpass', f, q)).connect(gn).connect(saida);
        n.start(t, Math.random()); n.stop(t + dec + 0.02);
    });
}
const PECAS_SOM = {
    bumbo: (c, d, t, v) => {
        clique1(c, d, t, v * 0.35, 3000);                      // batedor na pele
        pele(c, d, t, 110, 48, 0.5, v * 1.5);                   // corpo (fundamental que cai)
        pele(c, d, t, 180, 70, 0.08, v * 0.5);                  // "soco" inicial
        ruidoFiltrado(c, d, t, { tipo: 'lowpass', f: 900, amp: v * 0.25, dec: 0.04 });
    },
    caixa: (c, d, t, v) => {
        clique1(c, d, t, v * 0.3, 4500);
        pele(c, d, t, 240, 185, 0.14, v * 0.55);                // modos da pele
        pele(c, d, t, 400, 330, 0.07, v * 0.25);
        ruidoFiltrado(c, d, t, { tipo: 'bandpass', f: 5000, q: 0.6, amp: v * 0.75, dec: 0.22 }); // esteira
        ruidoFiltrado(c, d, t, { tipo: 'highpass', f: 1800, amp: v * 0.35, dec: 0.16 });
        ruidoFiltrado(c, d, t, { tipo: 'bandpass', f: 9000, q: 1, amp: v * 0.2, dec: 0.12 });
    },
    tom1: (c, d, t, v) => { clique1(c, d, t, v * 0.2, 3000); pele(c, d, t, 260, 190, 0.35, v * 1.1, v * 0.2); },
    tom2: (c, d, t, v) => { clique1(c, d, t, v * 0.2, 2500); pele(c, d, t, 190, 130, 0.4, v * 1.1, v * 0.2); },
    surdo: (c, d, t, v) => { clique1(c, d, t, v * 0.2, 2000); pele(c, d, t, 130, 85, 0.55, v * 1.2, v * 0.2); },
    chimbal: (c, d, t, v) => prato(c, d, t, { dec: 0.07, amp: v * 0.55, hp: 7000, base: 420 }),
    chimbalAberto: (c, d, t, v) => prato(c, d, t, { dec: 0.45, amp: v * 0.45, hp: 6000, base: 420 }),
    prato: (c, d, t, v) => prato(c, d, t, { dec: 1.9, amp: v * 0.45, hp: 3000, base: 300 }),
    conducao: (c, d, t, v) => {
        prato(c, d, t, { dec: 1.1, amp: v * 0.28, hp: 3500, base: 360 });
        // "ping" da cúpula
        const g = c.createGain();
        g.gain.setValueAtTime(v * 0.12, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
        g.connect(d);
        osc(c, 'sine', 3150, t, t + 0.72, g, 1);
        osc(c, 'sine', 4870, t, t + 0.72, g, 0.5);
    },
};
export function tocarPeca(c, destino, peca, t, vel = 0.7) {
    (PECAS_SOM[peca] || PECAS_SOM.caixa)(c, destino, t, vel);
}

export function clique(c, destino, t, forte) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = forte ? 1600 : 1050;
    g.gain.setValueAtTime(forte ? 0.5 : 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(destino);
    o.start(t); o.stop(t + 0.06);
}

/* ---------- WAV ---------- */
export function paraWav(buf) {
    const nc = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate;
    const dados = new DataView(new ArrayBuffer(44 + n * nc * 2));
    const esc = (o, s) => { for (let i = 0; i < s.length; i++) dados.setUint8(o + i, s.charCodeAt(i)); };
    esc(0, 'RIFF'); dados.setUint32(4, 36 + n * nc * 2, true); esc(8, 'WAVE'); esc(12, 'fmt ');
    dados.setUint32(16, 16, true); dados.setUint16(20, 1, true); dados.setUint16(22, nc, true);
    dados.setUint32(24, sr, true); dados.setUint32(28, sr * nc * 2, true); dados.setUint16(32, nc * 2, true);
    dados.setUint16(34, 16, true); esc(36, 'data'); dados.setUint32(40, n * nc * 2, true);
    const canais = Array.from({ length: nc }, (_, k) => buf.getChannelData(k));
    let o = 44;
    for (let i = 0; i < n; i++) for (let k = 0; k < nc; k++) {
        const v = Math.max(-1, Math.min(1, canais[k][i]));
        dados.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
        o += 2;
    }
    return new Blob([dados], { type: 'audio/wav' });
}
