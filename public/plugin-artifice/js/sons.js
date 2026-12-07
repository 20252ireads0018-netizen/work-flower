/*
 * Efeitos sonoros do Artifice, sintetizados na hora (Web Audio, sem arquivos): acerto, erro, sequências de acertos,
 * vidas esgotadas e fim de lição. Liga/desliga em qualquer botão .botao-som (fica salvo no navegador).
 *   window.artificeSom.acerto() · .erro() · .combo(n) · .semVidas() · .fim(perfeita) · .incentivo(texto) · .ativo()
 * Cada chamada também dispara o evento "artifice:reacao" no document (o mascote, public/js/mascote.js, reage a ele).
 */
(function () {
    'use strict';
    const CHAVE = 'af-som';
    let ctx = null, mestre = null;
    const ativo = () => { try { return localStorage.getItem(CHAVE) !== '0'; } catch (e) { return true; } };

    function audio() {
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            ctx = new AC();
            mestre = ctx.createGain();
            mestre.gain.value = 0.32;
            const comp = ctx.createDynamicsCompressor();
            mestre.connect(comp).connect(ctx.destination);
        }
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
    }
    const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

    /** Nota curta com ataque rápido e decaimento exponencial. */
    function nota(midi, t, { dur = 0.18, tipo = 'triangle', vol = 0.5, deslizar = 0, brilho = 0 } = {}) {
        const c = ctx, o = c.createOscillator(), g = c.createGain();
        o.type = tipo;
        o.frequency.setValueAtTime(hz(midi), t);
        if (deslizar) o.frequency.exponentialRampToValueAtTime(hz(midi + deslizar), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(mestre);
        o.start(t); o.stop(t + dur + 0.02);
        if (brilho) { // harmônico suave por cima (som de "sininho")
            const o2 = c.createOscillator(), g2 = c.createGain();
            o2.type = 'sine'; o2.frequency.setValueAtTime(hz(midi + 24), t);
            g2.gain.setValueAtTime(0.0001, t);
            g2.gain.exponentialRampToValueAtTime(vol * brilho, t + 0.005);
            g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.7);
            o2.connect(g2).connect(mestre);
            o2.start(t); o2.stop(t + dur);
        }
    }
    /** Estalo curto de ruído filtrado (dá "corpo" ao acerto e o baque do erro). */
    function ruido(t, { dur = 0.06, freq = 3000, q = 1.2, vol = 0.2, tipo = "bandpass" } = {}) {
        const c = ctx, n = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
        const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        src.buffer = buf; f.type = tipo; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
        src.connect(f).connect(g).connect(mestre);
        src.start(t);
    }
    /** Eco curto (sala pequena): deixa os sons mais "vivos" sem arquivo de reverberação. */
    let eco = null;
    function saidaEco() {
        if (eco) return eco;
        const d = ctx.createDelay(0.5), fb = ctx.createGain(), filtro = ctx.createBiquadFilter(), mix = ctx.createGain();
        d.delayTime.value = 0.11; fb.gain.value = 0.28; filtro.type = "lowpass"; filtro.frequency.value = 2600; mix.gain.value = 0.35;
        d.connect(filtro).connect(fb).connect(d);
        filtro.connect(mix).connect(mestre);
        eco = d;
        return eco;
    }
    function notaEco(midi, t, o = {}) {
        nota(midi, t, o);
        const c = ctx, os = c.createOscillator(), g = c.createGain();
        os.type = o.tipo || "triangle"; os.frequency.setValueAtTime(hz(midi), t);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime((o.vol || 0.5) * 0.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (o.dur || 0.18));
        os.connect(g).connect(saidaEco()); os.start(t); os.stop(t + (o.dur || 0.18) + 0.02);
    }
    /** Avisa a página (mascote etc.) do que aconteceu, mesmo com o som desligado. */
    function avisar(tipo, extra) {
        try { document.dispatchEvent(new CustomEvent("artifice:reacao", { detail: Object.assign({ tipo }, extra || {}) })); } catch (e) { /* sem DOM */ }
    }
    function tocar(fn) {
        if (!ativo()) return;
        const c = audio();
        if (!c) return;
        fn(c.currentTime + 0.02);
    }

    const API = {
        ativo,
        /** Acerto: estalo + duas notas subindo (quinta justa) com brilho e eco. */
        acerto: () => { avisar("acerto"); tocar((t) => { ruido(t, { freq: 5200, q: 2, vol: 0.12, dur: 0.04 }); notaEco(76, t, { vol: 0.45, brilho: 0.3 }); notaEco(83, t + 0.08, { dur: 0.32, vol: 0.5, brilho: 0.4 }); nota(88, t + 0.16, { tipo: "sine", dur: 0.4, vol: 0.18 }); }); },
        /** Erro: baque abafado + duas notas graves descendo (sem ser estridente). */
        erro: () => { avisar("erro"); tocar((t) => { ruido(t, { tipo: "lowpass", freq: 420, q: 0.7, vol: 0.5, dur: 0.12 }); nota(52, t, { tipo: "sawtooth", vol: 0.15, dur: 0.16 }); nota(47, t + 0.13, { tipo: "sawtooth", vol: 0.15, dur: 0.36, deslizar: -1.5 }); nota(35, t, { tipo: "sine", vol: 0.35, dur: 0.22, deslizar: -5 }); }); },
        /** Sequência de acertos: arpejo que fica mais alto e mais longo a cada marco (3, 5, 10…), com eco. */
        combo: (n) => { avisar("combo", { n }); tocar((t) => {
            const base = 72 + Math.min(12, Math.floor(n / 3) * 2);
            const passos = n >= 10 ? [0, 4, 7, 12, 16, 19, 24] : n >= 5 ? [0, 4, 7, 12, 16] : [0, 4, 7, 12];
            passos.forEach((s, i) => notaEco(base + s, t + 0.22 + i * 0.065, { tipo: "square", vol: 0.11, dur: 0.15, brilho: 0.5 }));
            ruido(t + 0.22 + passos.length * 0.065, { freq: 7000, q: 0.8, vol: 0.08, dur: 0.25 });
        }); },
        /** Vidas esgotadas: descida lenta. */
        semVidas: () => { avisar("semVidas"); tocar((t) => { [64, 60, 57, 52].forEach((m, i) => notaEco(m, t + 0.35 + i * 0.16, { tipo: "triangle", vol: 0.3, dur: 0.32 })); }); },
        /** Fim de lição: fanfarra (maior, com acorde final e brilho quando perfeita). */
        fim: (perfeita) => { avisar("fim", { perfeita: !!perfeita }); tocar((t) => {
            const seq = perfeita ? [[72, 0], [76, 0.1], [79, 0.2], [84, 0.32], [88, 0.32], [91, 0.32]] : [[67, 0], [72, 0.12], [76, 0.24], [79, 0.24]];
            seq.forEach(([m, d]) => notaEco(m, t + d, { dur: d >= 0.24 ? 0.8 : 0.2, vol: 0.3, brilho: 0.35 }));
            if (perfeita) for (let i = 0; i < 6; i++) nota(96 + (i % 3) * 3, t + 0.45 + i * 0.07, { tipo: "sine", vol: 0.08, dur: 0.2 });
        }); },
        /** Incentivo (mascote fala, sem som próprio). */
        incentivo: (texto) => avisar("incentivo", { texto }),
    };
    window.artificeSom = API;

    // botões de som (ícone muda conforme o estado)
    function atualizar() {
        document.querySelectorAll('.botao-som:not(.botao-mascote)').forEach((b) => {
            b.setAttribute('aria-pressed', String(ativo()));
            b.title = ativo() ? 'Efeitos sonoros ligados (clique para silenciar)' : 'Efeitos sonoros desligados';
            b.textContent = ativo() ? '🔊' : '🔇';
        });
    }
    document.addEventListener('click', (e) => {
        const b = e.target.closest('.botao-som:not(.botao-mascote)');
        if (!b) return;
        try { localStorage.setItem(CHAVE, ativo() ? '0' : '1'); } catch (err) { /* sem storage */ }
        atualizar();
        if (ativo()) API.acerto();
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', atualizar); else atualizar();
})();
