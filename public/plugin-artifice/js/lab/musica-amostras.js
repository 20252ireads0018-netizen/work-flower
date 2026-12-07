/*
 * Música — sampler com amostras reais (FluidR3 GM, de Frank Wen, via midi-js-soundfonts de Benjamin Gleitzman).
 * Amostras: CC BY 3.0 (FluidR3_GM.sf2); repositório midi-js-soundfonts: MIT. Arquivos em public/audio/fluidr3/<instrumento>/.
 * Só um subconjunto de notas (uma a cada 3 semitons: C, E♭, G♭, A + extremidades); as outras alturas saem por playbackRate.
 *
 *   preparar(timbre | [timbres])  → Promise (nunca rejeita); carrega e decodifica uma vez, guarda em cache
 *   pronto(timbre)                → true quando as amostras do timbre já estão decodificadas
 *   tocar(c, destino, timbre, midi, t, dur, vel)        → voz (ou null se ainda não carregou)
 *   segurar(c, destino, timbre, midi, vel)              → { deslizar, soltar } (ou null)
 * Os AudioBuffers servem em qualquer contexto (AudioContext ou OfflineAudioContext).
 */
const BASE = new URL('../../audio/fluidr3/', import.meta.url);
const NOMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/* pasta GM, extensão (MIDI) das amostras baixadas, comportamento ao soltar e ajuste de volume */
const MAPA = {
    piano: { pasta: 'acoustic_grand_piano', min: 21, max: 108, tipo: 'abafa', solta: 0.1, ganho: 1 },
    violao: { pasta: 'acoustic_guitar_nylon', min: 40, max: 83, tipo: 'dedilha', solta: 0.25, ganho: 1.05, minDur: 0.6 },
    baixo: { pasta: 'electric_bass_finger', min: 28, max: 63, tipo: 'dedilha', solta: 0.07, ganho: 1.15 },
    harpa: { pasta: 'orchestral_harp', min: 24, max: 103, tipo: 'dedilha', solta: 0.7, ganho: 1, minDur: 1.2 },
    kalimba: { pasta: 'kalimba', min: 60, max: 88, tipo: 'dedilha', solta: 0.5, ganho: 0.9, minDur: 1.2 },
    xilofone: { pasta: 'xylophone', min: 65, max: 108, tipo: 'dedilha', solta: 0.35, ganho: 0.85, minDur: 0.8 },
    marimba: { pasta: 'marimba', min: 45, max: 96, tipo: 'dedilha', solta: 0.4, ganho: 0.95, minDur: 1 },
    flauta: { pasta: 'flute', min: 60, max: 96, tipo: 'sustenta', solta: 0.1, ganho: 0.9 },
    flautaDoce: { pasta: 'recorder', min: 72, max: 96, tipo: 'sustenta', solta: 0.06, ganho: 0.85 },
    clarinete: { pasta: 'clarinet', min: 50, max: 94, tipo: 'sustenta', solta: 0.08, ganho: 0.9 },
    sax: { pasta: 'alto_sax', min: 49, max: 81, tipo: 'sustenta', solta: 0.1, ganho: 0.85 },
    saxTenor: { pasta: 'tenor_sax', min: 44, max: 76, tipo: 'sustenta', solta: 0.1, ganho: 0.85 },
    trompete: { pasta: 'trumpet', min: 52, max: 82, tipo: 'sustenta', solta: 0.08, ganho: 0.8 },
    trombone: { pasta: 'trombone', min: 40, max: 72, tipo: 'sustenta', solta: 0.1, ganho: 0.85 },
    violino: { pasta: 'violin', min: 55, max: 100, tipo: 'sustenta', solta: 0.15, ganho: 0.9 },
    viola: { pasta: 'viola', min: 48, max: 88, tipo: 'sustenta', solta: 0.15, ganho: 0.9 },
    cello: { pasta: 'cello', min: 36, max: 81, tipo: 'sustenta', solta: 0.18, ganho: 0.95 },
    // no FluidR3 o contrabaixo é mudo acima de A3 e a flauta doce em D7: essas notas saem por transposição
    contrabaixo: { pasta: 'contrabass', min: 28, max: 57, tipo: 'sustenta', solta: 0.18, ganho: 1 },
    voz: { pasta: 'choir_aahs', min: 60, max: 84, tipo: 'sustenta', solta: 0.18, ganho: 0.85 },
};
export const TIMBRES_COM_AMOSTRA = Object.keys(MAPA);

/** Notas baixadas: classe 0, 3, 6, 9 dentro da extensão, mais as extremidades. */
function notasDe(m) {
    const lista = [];
    for (let n = m.min; n <= m.max; n++) if (n === m.min || n === m.max || n % 3 === 0) lista.push(n);
    return lista;
}
const nomeArquivo = (n) => NOMES[n % 12] + (Math.floor(n / 12) - 1) + '.mp3';

/* ---------- carga ---------- */
const cache = new Map(); // timbre → { estado: 'carregando'|'pronto'|'falhou', amostras, promessa }
let decodificador = null;
function ctxDecodificar() {
    if (!decodificador) decodificador = new OfflineAudioContext(1, 1, 44100);
    return decodificador;
}

/** Analisa a amostra: início do som (pula o silêncio do MP3), pico e trecho estável para o loop (com crossfade embutido). */
function analisar(buf, sustenta) {
    const sr = buf.sampleRate, n = buf.length;
    const canais = Array.from({ length: buf.numberOfChannels }, (_, k) => buf.getChannelData(k));
    const d0 = canais[0];
    let pico = 0;
    for (const d of canais) for (let i = 0; i < n; i++) { const a = Math.abs(d[i]); if (a > pico) pico = a; }
    let ini = 0;
    const lim = pico * 0.02;
    while (ini < n && Math.abs(d0[ini]) < lim) ini++;
    ini = Math.max(0, ini - Math.floor(sr * 0.002));
    const info = { ini: ini / sr, pico: pico || 1, dur: n / sr, loop: null };
    if (!sustenta) return info;
    // fim do som "cheio": última janela com RMS acima de 30% do maior RMS
    const J = Math.floor(sr * 0.02);
    let maxR = 0; const rms = [];
    for (let i = ini; i + J <= n; i += J) {
        let s = 0;
        for (let k = i; k < i + J; k++) s += d0[k] * d0[k];
        const r = Math.sqrt(s / J); rms.push(r); if (r > maxR) maxR = r;
    }
    let ult = rms.length - 1;
    while (ult > 0 && rms[ult] < maxR * 0.3) ult--;
    const fimSom = ini + (ult + 1) * J;
    const util = fimSom - ini;
    if (util < sr * 0.3) return info;
    // passagem por zero subindo, perto do alvo
    const zero = (alvo) => {
        for (let k = 0; k < sr * 0.01; k++) {
            for (const i of [alvo + k, alvo - k]) if (i > 0 && i < n && d0[i - 1] <= 0 && d0[i] > 0) return i;
        }
        return alvo;
    };
    const a = zero(ini + Math.floor(util * 0.4));
    const b = zero(ini + Math.floor(util * 0.9));
    const X = Math.min(Math.floor(sr * 0.12), Math.floor((b - a) * 0.3), a);
    if (b - a < sr * 0.15 || X < 64) return info;
    // crossfade embutido: o fim do loop vai se transformando no que vem antes do início do loop,
    // então o salto b → a fica contínuo.
    for (const d of canais) {
        for (let k = 0; k < X; k++) {
            const w = k / X, wa = Math.sqrt(1 - w), wb = Math.sqrt(w);
            d[b - X + k] = d[b - X + k] * wa + d[a - X + k] * wb;
        }
    }
    info.loop = [a / sr, b / sr];
    return info;
}

async function carregarUma(pasta, nota, sustenta) {
    const r = await fetch(new URL(pasta + '/' + nomeArquivo(nota), BASE));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = await ctxDecodificar().decodeAudioData(await r.arrayBuffer());
    return { midi: nota, buf, ...analisar(buf, sustenta) };
}

export function pronto(timbre) { return cache.get(timbre)?.estado === 'pronto'; }

export function preparar(timbres) {
    const lista = (Array.isArray(timbres) ? timbres : [timbres]).filter((t) => MAPA[t]);
    return Promise.all(lista.map((timbre) => {
        let e = cache.get(timbre);
        if (e) return e.promessa;
        const m = MAPA[timbre];
        e = { estado: 'carregando', amostras: [] };
        e.promessa = Promise.allSettled(notasDe(m).map((n) => carregarUma(m.pasta, n, m.tipo === 'sustenta'))).then((rs) => {
            const ok = rs.filter((r) => r.status === 'fulfilled').map((r) => r.value);
            if (ok.length < rs.length) console.warn(`Amostras de ${timbre}: ${rs.length - ok.length} arquivo(s) não carregaram.`);
            e.amostras = ok.filter((a) => a.pico > 0.003).sort((x, y) => x.midi - y.midi); // descarta amostra muda
            if (!e.amostras.length) { e.estado = 'falhou'; return false; }
            // normalização: pelo pico do instrumento, compensando metade da diferença de volume entre as amostras
            const pico = Math.max(...e.amostras.map((a) => a.pico));
            for (const a of e.amostras) a.norm = (0.9 / pico) * Math.sqrt(pico / a.pico);
            e.estado = 'pronto';
            return true;
        }).catch(() => { e.estado = 'falhou'; return false; });
        cache.set(timbre, e);
        return e.promessa;
    })).then((r) => r.every(Boolean), () => false);
}

/* ---------- reprodução ---------- */
function maisProxima(amostras, midi) {
    let melhor = amostras[0];
    for (const a of amostras) if (Math.abs(a.midi - midi) < Math.abs(melhor.midi - midi)) melhor = a;
    return melhor;
}
const taxa = (midi, base) => Math.pow(2, (midi - base) / 12);
const corteVel = (vel, midi) => {
    const x = Math.min(1, Math.max(0, (vel - 0.2) / 0.6));
    return Math.max(440 * Math.pow(2, (midi - 69) / 12) * 4, 2200 + 17800 * x * x);
};

/** Cria uma fonte (amostra + ganho de crossfade) ligada a `entrada`. */
function fonte(c, entrada, a, midi, t, sustenta, offset = a.ini) {
    const s = c.createBufferSource();
    s.buffer = a.buf;
    s.playbackRate.setValueAtTime(taxa(midi, a.midi), t);
    if (sustenta && a.loop) { s.loop = true; s.loopStart = a.loop[0]; s.loopEnd = a.loop[1]; }
    const g = c.createGain();
    s.connect(g).connect(entrada);
    s.start(t, offset);
    return { s, g, a };
}

/**
 * Toca uma nota com a amostra. Devolve a voz ou null (sem amostra carregada: quem chama usa a síntese).
 * segurar = true: a nota não termina sozinha (até 30 s); use a voz devolvida para deslizar/soltar.
 */
export function tocar(c, destino, timbre, midi, t, dur = 0.6, vel = 0.6, segurar = false) {
    const e = cache.get(timbre);
    if (!e || e.estado !== 'pronto') return null;
    const m = MAPA[timbre];
    const sustenta = m.tipo === 'sustenta';
    const a = maisProxima(e.amostras, midi);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 0.5;
    lp.frequency.setValueAtTime(Math.min(20000, corteVel(vel, midi)), t);
    const env = c.createGain();
    const amp = vel * a.norm * m.ganho;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(amp, t + 0.004);
    lp.connect(env).connect(destino);
    const f = fonte(c, lp, a, midi, t, sustenta);
    const voz = { c, m, e, lp, env, atual: f, fontes: [f], midi, sustenta, amp, norm0: a.norm };
    if (segurar) {
        f.s.stop(t + (sustenta ? 30 : Math.min(a.dur, 12)));
        return voz;
    }
    // duração: sopros/arcos seguem `dur`; dedilhados/percutidos soam pelo menos minDur; o piano abafa ao soltar
    const d = Math.max(dur, m.minDur || 0);
    const fim = t + d;
    if (!sustenta && fim >= t + a.dur / taxa(midi, a.midi)) { f.s.stop(t + a.dur / taxa(midi, a.midi) + 0.05); return voz; }
    env.gain.setValueAtTime(amp, fim);
    env.gain.setTargetAtTime(0, fim, m.solta / 3);
    f.s.stop(fim + m.solta * 2.5 + 0.05);
    return voz;
}

/** Nota segurada com amostra: { deslizar(midiFracionario, tempo) | null, soltar(fade) } ou null se não carregou. */
export function segurar(c, destino, timbre, midi, vel = 0.6) {
    const t0 = c.currentTime + 0.01;
    const v = tocar(c, destino, timbre, midi, t0, 30, vel, true);
    if (!v) return null;
    let solta = false;
    return {
        deslizar: v.sustenta ? (m, tempo = 0.06) => {
            if (solta) return;
            const agora = c.currentTime;
            const melhor = maisProxima(v.e.amostras, m);
            if (melhor !== v.atual.a && Math.abs(m - v.atual.a.midi) > 2) {
                // longe demais da amostra atual: troca por crossfade, entrando já no trecho estável (sem novo ataque)
                const off = melhor.loop ? melhor.loop[0] : melhor.ini + 0.15;
                const nova = fonte(c, v.lp, melhor, m, agora, true, off);
                nova.g.gain.setValueAtTime(0, agora);
                nova.g.gain.linearRampToValueAtTime(melhor.norm / v.norm0, agora + 0.06);
                nova.s.stop(agora + 30);
                const velha = v.atual;
                velha.s.playbackRate.cancelScheduledValues(agora);
                velha.s.playbackRate.setTargetAtTime(taxa(m, velha.a.midi), agora, tempo);
                velha.g.gain.setValueAtTime(velha.g.gain.value, agora);
                velha.g.gain.linearRampToValueAtTime(0, agora + 0.06);
                try { velha.s.stop(agora + 0.1); } catch (err) { /* já parou */ }
                v.atual = nova;
                v.fontes = [nova];
            } else {
                const p = v.atual.s.playbackRate;
                p.cancelScheduledValues(agora);
                p.setValueAtTime(p.value, agora);
                p.setTargetAtTime(taxa(m, v.atual.a.midi), agora, tempo);
            }
            v.lp.frequency.setTargetAtTime(Math.min(20000, corteVel(0.6, m)), agora, 0.05);
        } : null,
        soltar(fade = v.sustenta ? 0.07 : v.m.solta / 3) {
            if (solta) return;
            solta = true;
            const agora = c.currentTime;
            v.env.gain.cancelScheduledValues(agora);
            v.env.gain.setValueAtTime(v.env.gain.value, agora);
            v.env.gain.setTargetAtTime(0, agora, fade);
            v.fontes.forEach((f) => { try { f.s.stop(agora + fade * 8 + 0.05); } catch (err) { /* já parou */ } });
            setTimeout(() => { try { v.env.disconnect(); } catch (err) { /* já desligado */ } }, (fade * 8 + 0.3) * 1000);
        },
        amostra: true,
    };
}

/** Para depuração: estado das amostras carregadas. */
export function estado() {
    const r = {};
    for (const [k, e] of cache) r[k] = { estado: e.estado, n: e.amostras.length, loops: e.amostras.filter((a) => a.loop).length };
    return r;
}
