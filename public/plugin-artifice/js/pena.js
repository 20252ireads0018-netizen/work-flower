/* Modo pena-tinteiro: letra cursiva cor de tinta, papel de carta e o som da pena arranhando o papel (sintetizado). */
(function () {
    const ed = document.getElementById('esc-texto'), folha = document.getElementById('esc-folha');
    if (!ed) return;
    const fonte = document.createElement('link');
    fonte.rel = 'stylesheet'; fonte.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@500&display=swap';
    document.head.appendChild(fonte);
    const css = document.createElement('style');
    css.textContent = 'body.modo-pena #esc-texto{font-family:Caveat,cursive !important;font-size:1.55rem !important;line-height:34px !important;color:#1d2a5c !important;caret-color:#1d2a5c}'
        + 'body.modo-pena #esc-texto *{color:inherit !important}'
        + '#me-pena.ativo{background:#1d2a5c;border-color:#1d2a5c;color:#fff}'
        + '.me-tinta{animation:meTinta .5s ease-out}@keyframes meTinta{from{opacity:.15;filter:blur(1.5px)}to{opacity:1;filter:none}}';
    document.head.appendChild(css);
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'me-pena'; b.className = 'botao botao-fantasma botao-pequeno'; b.title = 'Escrever com pena-tinteiro: letra cursiva e som da pena';
    b.textContent = '🖋 Pena';
    document.querySelector('.lab-projeto')?.prepend(b);
    let A = null, ruido = null, ligado = false;
    try { ligado = localStorage.getItem('mesa-pena') === '1'; } catch (e) {}
    function prepararAudio() {
        if (A) return; A = new (window.AudioContext || window.webkitAudioContext)();
        const n = A.sampleRate * 0.25; ruido = A.createBuffer(1, n, A.sampleRate);
        const d = ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    }
    function arranhar(longo) {
        if (!A) return; const t = A.currentTime;
        const s = A.createBufferSource(); s.buffer = ruido; s.playbackRate.value = 0.8 + Math.random() * 0.6;
        const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600 + Math.random() * 2200; f.Q.value = 2.5;
        const g = A.createGain(); const dur = longo ? 0.16 : 0.06 + Math.random() * 0.05;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(A.destination); s.start(t); s.stop(t + dur + 0.02);
    }
    let papelAntes = null;
    function aplicar() { document.body.classList.toggle('modo-pena', ligado);
        const sel = document.querySelector('select[id*="papel"]');
        const trocar = (v) => { if (!sel) { folha.dataset.papel = v; return; } sel.value = v; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); };
        const atual = sel ? sel.value : folha.dataset.papel;
        if (ligado && atual !== 'papel') { papelAntes = atual; trocar('papel'); }
        else if (!ligado && papelAntes) { trocar(papelAntes); papelAntes = null; } b.classList.toggle('ativo', ligado); try { localStorage.setItem('mesa-pena', ligado ? '1' : '0'); } catch (e) {} }
    b.addEventListener('click', () => { ligado = !ligado; if (ligado) prepararAudio(); aplicar(); ed.focus(); });
    ed.addEventListener('keydown', (e) => {
        if (!ligado || e.ctrlKey || e.metaKey || e.altKey) return;
        prepararAudio(); if (A.state === 'suspended') A.resume();
        if (e.key.length === 1 && e.key !== ' ') arranhar(false); else if (e.key === 'Enter') arranhar(true);
    });
    setTimeout(aplicar, 400);
})();