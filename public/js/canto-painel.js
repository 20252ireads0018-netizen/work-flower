/**
 * Canto (plugin Escrita): painel flutuante com som ambiente, inspirações sorteadas e meta de palavras do dia.
 * Usado na Mesa (laboratório de escrita). A meta conta palavras novas digitadas em qualquer campo de texto da página
 * e fica guardada neste navegador (a mesma do Canto: localStorage "wf-canto-meta").
 */
(function () {
    'use strict';
    if (window.__wfCanto) return;
    window.__wfCanto = true;

    const css = `
    .wfc-bt{position:fixed;right:14px;bottom:14px;z-index:9000;background:#8b5cf6;color:#fff;border:0;border-radius:999px;padding:.5rem .85rem;font:600 13px 'DM Sans',system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 20px #0007}
    .wfc{position:fixed;right:14px;bottom:58px;z-index:9000;width:min(19rem,calc(100vw - 28px));max-height:70vh;overflow:auto;background:#15121f;color:#ece8f5;border:1px solid #2a2438;border-radius:.9rem;padding:.8rem;font:13px 'DM Sans',system-ui,sans-serif;box-shadow:0 12px 40px #000a;display:none}
    .wfc.ver{display:block}
    .wfc h4{margin:.2rem 0 .4rem;font-size:.68rem;text-transform:uppercase;letter-spacing:.08em;color:#9a92ad}
    .wfc .g{display:grid;grid-template-columns:repeat(3,1fr);gap:.3rem}
    .wfc button,.wfc select,.wfc input{font:inherit;color:inherit}
    .wfc .b{background:#0d0b14;border:1px solid #2a2438;border-radius:.5rem;padding:.35rem .3rem;cursor:pointer}
    .wfc .b:hover{border-color:#8b5cf6}.wfc .b.on{background:#8b5cf6;border-color:#8b5cf6;color:#fff}
    .wfc .insp{background:#0d0b14;border:1px dashed #8b5cf6;border-radius:.6rem;padding:.55rem;font:italic .9rem/1.45 Georgia,serif;min-height:3.6rem}
    .wfc .insp small{display:block;font:600 .62rem 'DM Sans';text-transform:uppercase;letter-spacing:.08em;color:#c4b5fd;font-style:normal;margin-bottom:.2rem}
    .wfc .barra{height:.4rem;border-radius:9px;background:#2a2438;overflow:hidden}.wfc .barra i{display:block;height:100%;width:0;background:#8b5cf6;transition:width .3s}
    .wfc input[type=range]{width:100%;accent-color:#8b5cf6}
    .wfc .campo{background:#0d0b14;border:1px solid #2a2438;border-radius:.45rem;padding:.2rem .35rem}
    .wfc .lin{display:flex;gap:.3rem;align-items:center;margin-top:.35rem}`;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

    const bt = Object.assign(document.createElement('button'), { type: 'button', className: 'wfc-bt', textContent: '🎧 Canto', title: 'Som ambiente, inspirações e meta do dia' });
    const p = document.createElement('div'); p.className = 'wfc';
    p.innerHTML = `
      <h4>Som ambiente</h4>
      <div class="g" data-sons>
        <button class="b" data-som="chuva" type="button">🌧 Chuva</button><button class="b" data-som="cafe" type="button">☕ Café</button><button class="b" data-som="lareira" type="button">🔥 Lareira</button>
        <button class="b" data-som="floresta" type="button">🌲 Floresta</button><button class="b" data-som="ondas" type="button">🌊 Ondas</button><button class="b" data-som="passaros" type="button">🐦 Pássaros</button><button class="b" data-som="rio" type="button">🏞 Rio</button><button class="b" data-som="" type="button">🔇 Silêncio</button>
      </div>
      <label style="display:block;margin-top:.35rem;color:#9a92ad">Volume <input type="range" data-vol min="0" max="1" step="0.01" value="0.5"></label>
      <h4 style="margin-top:.7rem">Inspiração</h4>
      <div class="insp" data-insp><small>Clique em sortear</small>Uma frase, uma cena ou um personagem para destravar.</div>
      <div class="lin"><select class="campo" data-tipo style="flex:1"><option value="">Qualquer</option><option value="cena">Cena</option><option value="personagem">Personagem</option><option value="frase">Primeira frase</option><option value="palavras">Três palavras</option><option value="restricao">Desafio</option></select>
        <button class="b" data-sortear type="button">Sortear</button><button class="b" data-usar type="button" title="Põe a inspiração no texto">Usar</button></div>
      <h4 style="margin-top:.7rem">Meta de hoje</h4>
      <div class="barra"><i data-barra></i></div>
      <div class="lin" style="justify-content:space-between;color:#9a92ad"><span data-meta-txt>0 de 500</span><span>meta <input type="number" class="campo" data-meta min="50" max="20000" step="50" value="500" style="width:5rem"></span></div>`;
    document.body.append(bt, p);
    bt.onclick = () => p.classList.toggle('ver');
    const q = (s) => p.querySelector(s);

    /* meta do dia */
    const hoje = () => new Date().toISOString().slice(0, 10);
    let meta; try { meta = JSON.parse(localStorage.getItem('wf-canto-meta') || '{}'); } catch { meta = {}; }
    if (meta.dia !== hoje()) meta = { dia: hoje(), feitas: 0, alvo: meta.alvo || 500 };
    const gravar = () => { try { localStorage.setItem('wf-canto-meta', JSON.stringify(meta)); } catch { /* sem armazenamento */ } };
    function mostrar() {
        const pc = Math.min(100, Math.round(100 * meta.feitas / meta.alvo));
        q('[data-barra]').style.width = pc + '%';
        q('[data-meta-txt]').textContent = meta.feitas + ' de ' + meta.alvo + (pc >= 100 ? ' ✓' : '');
    }
    q('[data-meta]').value = meta.alvo;
    q('[data-meta]').onchange = () => { meta.alvo = Math.max(50, +q('[data-meta]').value || 500); gravar(); mostrar(); };
    const palavras = (s) => (String(s).trim().match(/\S+/g) || []).length;
    const base = new WeakMap();
    const textoDe = (el) => (el.isContentEditable ? el.innerText : el.value) || '';
    document.addEventListener('focusin', (e) => { const el = e.target; if (el.isContentEditable || el.tagName === 'TEXTAREA') base.set(el, palavras(textoDe(el))); }, true);
    document.addEventListener('input', (e) => {
        const el = e.target.closest ? (e.target.closest('[contenteditable=true],[contenteditable=""],textarea') || e.target) : e.target;
        if (!(el.isContentEditable || el.tagName === 'TEXTAREA') || p.contains(el)) return;
        if (meta.dia !== hoje()) meta = { dia: hoje(), feitas: 0, alvo: meta.alvo };
        const n = palavras(textoDe(el)), b = base.has(el) ? base.get(el) : n;
        if (n > b && n - b < 400) { meta.feitas += n - b; gravar(); mostrar(); } // colar textos grandes não conta
        base.set(el, n);
    }, true);
    mostrar();

    /* inspirações */
    const INSP = {
        cena: ['Uma carta chega com vinte anos de atraso.', 'A última pessoa da cidade apaga a luz da praça.', 'Dois estranhos dividem um guarda-chuva e descobrem que já se conheciam.', 'O elevador para entre andares e alguém começa a confessar.', 'Uma criança encontra um mapa desenhado na parte de trás de uma receita.', 'Na feira, alguém vende lembranças em potes de vidro.', 'O trem passa por uma estação que não existe em nenhum mapa.', 'A casa da avó é vendida e, na mudança, aparece um quarto que ninguém conhecia.', 'Uma tempestade obriga o vilarejo inteiro a dormir na igreja.', 'O farol volta a acender depois de trinta anos apagado.'],
        personagem: ['Uma relojoeira que não suporta atrasos, mas sempre chega tarde aos próprios sonhos.', 'Um carteiro que lê, escondido, todas as cartas de amor que entrega.', 'Uma cozinheira que tempera cada prato com uma lembrança.', 'Um ladrão aposentado chamado para devolver tudo o que roubou.', 'Uma bibliotecária que sabe exatamente qual livro cada pessoa precisa.', 'Um menino que coleciona sons em fitas cassete.', 'Uma cartógrafa que desenha lugares antes que eles existam.', 'Um gigante tímido que trabalha como jardineiro.'],
        frase: ['Ninguém na família falava sobre o verão de 1998.', 'A primeira coisa que ela notou foi que os pássaros tinham parado de cantar.', 'Eu deveria ter desconfiado quando o cachorro se recusou a entrar.', 'O bilhete dizia apenas: “não abra a porta azul”.', 'Ele contou os passos até a saída; eram treze, e ontem eram doze.', 'Minha mãe guardava o mar numa caixa de sapatos.'],
        palavras: [['farol', 'segredo', 'canela'], ['espelho', 'trem', 'promessa'], ['chave', 'inverno', 'riso'], ['mapa', 'navalha', 'jardim'], ['vela', 'eco', 'herança'], ['ponte', 'sussurro', 'laranja']],
        restricao: ['Escreva uma cena só com diálogos.', 'Conte a história de trás para frente.', 'Descreva um lugar usando os cinco sentidos.', 'Escreva a mesma cena do ponto de vista do vilão.', 'Use exatamente cinco frases, cada uma maior que a anterior.'],
    };
    const NOMES = { cena: 'Cena', personagem: 'Personagem', frase: 'Primeira frase', palavras: 'Três palavras', restricao: 'Desafio' };
    let inspAtual = '', ultimoCampo = null;
    document.addEventListener('focusin', (e) => { const el = e.target; if ((el.isContentEditable || el.tagName === 'TEXTAREA') && !p.contains(el)) ultimoCampo = el; }, true);
    q('[data-sortear]').onclick = () => {
        const tipos = Object.keys(INSP), t = q('[data-tipo]').value || tipos[Math.floor(Math.random() * tipos.length)];
        let v = INSP[t][Math.floor(Math.random() * INSP[t].length)];
        if (Array.isArray(v)) v = v.join(' · ');
        inspAtual = v;
        q('[data-insp]').innerHTML = '<small>' + NOMES[t] + '</small>';
        q('[data-insp]').appendChild(document.createTextNode(v));
    };
    q('[data-usar]').onclick = async () => {
        if (!inspAtual) { q('[data-sortear]').click(); return; }
        if (ultimoCampo && document.contains(ultimoCampo)) {
            ultimoCampo.focus();
            if (!document.execCommand('insertText', false, inspAtual)) {
                if (ultimoCampo.tagName === 'TEXTAREA') { ultimoCampo.value += '\n' + inspAtual; ultimoCampo.dispatchEvent(new Event('input', { bubbles: true })); }
            }
            return;
        }
        try { await navigator.clipboard.writeText(inspAtual); q('[data-insp] small').textContent = 'Copiada: cole no texto'; } catch { /* sem área de transferência */ }
    };

    /* sons ambiente (Web Audio, sintetizados) */
    let ctx = null, saida = null, nos = [], ativo = '';
    function ruido(tipo) {
        const len = 2 * ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, ult = 0;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            if (tipo === 'rosa') { b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * .1848) * .18; }
            else if (tipo === 'marrom') { ult = (ult + .02 * w) / 1.02; d[i] = ult * 3.5; }
            else d[i] = w * .5;
        }
        const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; return s;
    }
    const filtro = (tipo, f, qq = 1) => { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = qq; return b; };
    const ganho = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    function lfo(alvo, freq, prof) { const o = ctx.createOscillator(), g = ganho(prof); o.frequency.value = freq; o.connect(g).connect(alvo); o.start(); nos.push(o); }
    function cadeia(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); n[n.length - 1].connect(saida); n.forEach((x) => nos.push(x)); if (n[0].start) n[0].start(); }
    function estalos(intervalo, dur, freq, vol) {
        const t = setInterval(() => {
            if (Math.random() > .55) return;
            const s = ruido('branco'), f = filtro('bandpass', freq * (0.6 + Math.random()), 3), g = ganho(0);
            s.connect(f).connect(g).connect(saida); s.start();
            const n = ctx.currentTime; g.gain.setValueAtTime(vol * (0.3 + Math.random()), n); g.gain.exponentialRampToValueAtTime(0.0001, n + dur * (0.5 + Math.random()));
            s.stop(n + dur + .1);
        }, intervalo);
        nos.push({ stop: () => clearInterval(t), disconnect() {} });
    }
    function piados() {
        const t = setInterval(() => {
            if (Math.random() > .3) return;
            const o = ctx.createOscillator(), g = ganho(0), n = ctx.currentTime, f = 2200 + Math.random() * 1800;
            o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(f * (1.2 + Math.random() * .5), n + .12);
            o.connect(g).connect(saida); o.start(n); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.05, n + .02); g.gain.exponentialRampToValueAtTime(.0001, n + .18); o.stop(n + .2);
        }, 700);
        nos.push({ stop: () => clearInterval(t), disconnect() {} });
    }
    const SONS = {
        chuva() { cadeia(ruido('rosa'), filtro('highpass', 400), filtro('lowpass', 7000), ganho(.9)); estalos(40, .05, 4000, .25); },
        cafe() { cadeia(ruido('marrom'), filtro('bandpass', 500, .7), ganho(.9)); const g = ganho(.25); cadeia(ruido('rosa'), filtro('bandpass', 1200, 2), g); lfo(g.gain, .3, .15); estalos(900, .08, 3500, .15); },
        lareira() { cadeia(ruido('marrom'), filtro('lowpass', 600), ganho(1.2)); estalos(120, .04, 2500, .5); },
        floresta() { const g = ganho(.5); cadeia(ruido('rosa'), filtro('bandpass', 900, .5), g); lfo(g.gain, .08, .35); piados(); },
        ondas() { const g = ganho(.6); cadeia(ruido('rosa'), filtro('lowpass', 1200), g); lfo(g.gain, .09, .55); },
    };
    function tocar(qual) {
        nos.forEach((n) => { try { n.stop && n.stop(); } catch { /* já parado */ } try { n.disconnect && n.disconnect(); } catch { /* ok */ } }); nos = [];
        ativo = qual;
        p.querySelectorAll('[data-som]').forEach((b) => b.classList.toggle('on', b.dataset.som === qual && !!qual));
        bt.textContent = qual ? '🎧 Canto ♪' : '🎧 Canto';
        if (!qual) return;
        ctx ??= new (window.AudioContext || window.webkitAudioContext)();
        if (!saida) { saida = ctx.createGain(); saida.connect(ctx.destination); }
        saida.gain.value = +q('[data-vol]').value * .6;
        ctx.resume(); somReal(qual);
    }
    // sons gravados de verdade (public/sons/ambiente), em laço sem emenda; sem internet, cai no sintetizado
    const BASE_SONS = (document.currentScript?.src || '').replace(/js\/canto-painel\.js.*$/, 'sons/ambiente/');
    const buffers = {};
    async function somReal(qual) {
        try {
            buffers[qual] ??= fetch(BASE_SONS + qual + '.mp3').then((r) => { if (!r.ok) throw new Error(); return r.arrayBuffer(); }).then((a) => ctx.decodeAudioData(a));
            const buf = await buffers[qual];
            if (ativo !== qual) return;
            const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(saida); s.start(); nos.push(s);
        } catch (e) { delete buffers[qual]; if (ativo === qual && SONS[qual]) SONS[qual](); }
    }
    p.querySelectorAll('[data-som]').forEach((b) => b.onclick = () => tocar(b.dataset.som === ativo ? '' : b.dataset.som));
    q('[data-vol]').oninput = () => { if (saida) saida.gain.value = +q('[data-vol]').value * .6; };
})();
