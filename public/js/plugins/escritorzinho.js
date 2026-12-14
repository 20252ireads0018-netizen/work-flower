/* Work Flower · plugin Escritorzinho (resources/views/plugins/escritorzinho.blade.php).
   O escritorzinho em pixel art (escritorzinho-sprite.js) escreve quando você escreve, pensa quando você para,
   dorme depois de 2 min e comemora a meta. Palavras escritas aqui vão para a conta (POST palavras, em lotes);
   as do app do computador chegam pela sincronia dele e somam no total. Textos salvos sozinhos na conta. */
(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    const U = window.EZ_URLS;
    const ini = JSON.parse($('ez-inicial').textContent || '{}');
    const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
    const pedir = (url, metodo = 'GET', corpo) => fetch(url, {
        method: metodo, credentials: 'same-origin',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf, 'X-Requested-With': 'XMLHttpRequest' },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
    }).then(async r => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || ('Erro ' + r.status)); return r.json(); });

    const pick = a => a[Math.floor(Math.random() * a.length)];
    const fmt = n => Number(n || 0).toLocaleString('pt-BR');
    const diaDe = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const contar = t => (String(t).match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
    const novoId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
    const SEGUIDOS_MIN = 50;
    const FALAS = {
        oi: ['Bora escrever?', 'Pena pronta!', 'Oi! Hoje sai capítulo.'],
        cem: ['+100! Já são {n}.', '{n} palavras!', 'Tá fluindo: {n}.'],
        meta: ['META BATIDA! {n}!', 'Meta do dia feita!', 'Conseguimos! {n} palavras.'],
        acorda: ['Hã? Voltou! Bora.', 'Acordei!'],
    };

    let cfg = ini.cfg || { goal: 500, look: {} };
    const web = Object.assign({}, ini.web || {}), pc = Object.assign({}, ini.desktop || {});
    const total = k => (web[k] || 0) + (pc[k] || 0);
    const hoje = () => total(diaDe());

    /* ---------- o escritorzinho ---------- */
    const boneco = new PixelWriter($('ez-boneco'), 5);
    boneco.start(10);
    let ultimaAtividade = 0, comemorarAte = 0, tBalao = 0;
    function falar(t, ms = 3500) {
        const b = $('ez-balao');
        b.textContent = t.replace('{n}', fmt(hoje()));
        b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
        clearTimeout(tBalao); tBalao = setTimeout(() => { b.hidden = true; }, ms);
    }
    setInterval(() => {
        const agora = Date.now();
        if (agora < comemorarAte) return boneco.set('celebrate');
        const parado = agora - ultimaAtividade;
        if (!ultimaAtividade) boneco.set('idle');
        else if (parado < 1500) boneco.set('writing');
        else if (parado < 20000) boneco.set('idle');
        else if (parado < 120000) boneco.set('thinking');
        else boneco.set('sleep');
    }, 250);
    function atividade() {
        if (boneco.state === 'sleep') falar(pick(FALAS.acorda));
        ultimaAtividade = Date.now();
        if (Date.now() >= comemorarAte) boneco.set('writing');
    }

    /* aparência: as cores padrão seguem as do Work Flower (cor principal da conta no chapéu) */
    const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const paraHex = c => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c || '#000'; return x.fillStyle; };
    const PADRAO = () => ({ beret: paraHex(cssVar('--prim')), shirt: paraHex(cssVar('--cab')), hair: '#4a2c2a', skin: '#f2c79b', desk: '#6b4a35', bgColor: paraHex(cssVar('--superficie-2')),
        chapeu: 'boina', cabelo: 'curto', roupa: 'lisa', view: 'side', bg: 'none' });
    const lookAtual = () => Object.assign(PADRAO(), cfg.look || {});
    function aplicarVisual(l = lookAtual()) {
        boneco.setColors(l);
        boneco.setEstilo({ chapeu: l.chapeu, cabelo: l.cabelo, roupa: l.roupa });
        boneco.setView(l.view || 'side');
        boneco.setBackground(l.bg || 'none', l.bgColor);
    }

    /* ---------- números ---------- */
    function seguidos() {
        let s = 0; const d = new Date();
        if (total(diaDe(d)) < SEGUIDOS_MIN) d.setDate(d.getDate() - 1);
        while (total(diaDe(d)) >= SEGUIDOS_MIN) { s++; d.setDate(d.getDate() - 1); }
        return s;
    }
    function todosDias() { const r = {}; for (const k of new Set([...Object.keys(web), ...Object.keys(pc)])) r[k] = total(k); return r; }
    function desenhar() {
        const t = hoje(), meta = cfg.goal || 500;
        $('ez-hoje').textContent = fmt(t);
        $('ez-meta-txt').textContent = t >= meta ? `meta ${fmt(meta)} ✓` : `faltam ${fmt(meta - t)} de ${fmt(meta)}`;
        $('ez-meta-barra').style.width = Math.min(100, t / meta * 100) + '%';
        $('ez-meta-barra').parentElement.classList.toggle('feita', t >= meta);
        boneco.setProgress(t / meta);
        const s = seguidos();
        $('ez-seguidos').textContent = `${s} dia${s === 1 ? '' : 's'} seguido${s === 1 ? '' : 's'}`;
        const v = Object.values(todosDias());
        $('ez-melhor').textContent = 'melhor dia: ' + fmt(v.length ? Math.max(...v) : 0);
        $('ez-total').textContent = 'total: ' + fmt(v.reduce((a, b) => a + b, 0));
        const k = diaDe();
        $('ez-origem').textContent = pc[k] ? `Hoje: ${fmt(web[k] || 0)} aqui + ${fmt(pc[k])} no computador` : '';
        const barras = $('ez-dias'); barras.innerHTML = '';
        const dias = [];
        for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); dias.push([d, total(diaDe(d))]); }
        const max = Math.max(meta, ...dias.map(x => x[1]));
        for (const [d, w] of dias) {
            const s = document.createElement('span');
            s.style.height = Math.max(4, w / max * 100) + '%';
            s.className = w >= meta ? 'meta' : (w > 0 ? 'algo' : '');
            if (diaDe(d) === k) s.classList.add('hoje');
            s.title = `${d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}: ${fmt(w)} palavras`;
            barras.appendChild(s);
        }
    }

    /* ---------- palavras escritas aqui (vão em lotes para a conta) ---------- */
    let fila = 0, tFila = 0;
    function somar(n) {
        if (n <= 0) return;
        const k = diaDe(), antes = hoje();
        web[k] = (web[k] || 0) + n;
        const depois = hoje(), meta = cfg.goal || 500;
        if (antes < meta && depois >= meta) { comemorarAte = Date.now() + 4000; falar(pick(FALAS.meta), 4500); }
        else if (Math.floor(depois / 100) > Math.floor(antes / 100)) falar(pick(FALAS.cem));
        const big = $('ez-hoje'); big.classList.remove('pula'); void big.offsetWidth; big.classList.add('pula');
        fila += n; clearTimeout(tFila); tFila = setTimeout(enviarFila, 2500);
        desenhar();
    }
    function enviarFila() {
        if (!fila) return;
        const n = Math.min(fila, 3000); fila -= n;
        pedir(U.palavras, 'POST', { dia: diaDe(), n }).catch(() => { fila += n; status('Sem conexão: as palavras vão quando voltar'); });
        if (fila) tFila = setTimeout(enviarFila, 1000);
    }
    addEventListener('pagehide', () => {
        if (!fila) return;
        fetch(U.palavras, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrf }, body: JSON.stringify({ dia: diaDe(), n: Math.min(fila, 3000) }) });
        fila = 0;
    });

    /* ---------- textos ---------- */
    const editor = $('ez-editor'), titulo = $('ez-titulo');
    let textos = Array.isArray(ini.textos) ? ini.textos : [];
    let atual = { id: null }, ultimas = 0, sujo = false, tSalvar = 0;
    const status = s => { $('ez-status').textContent = s; };
    const palavrasTexto = () => { const n = contar(editor.value); $('ez-palavras-texto').textContent = fmt(n) + ' no texto'; return n; };

    function listar() {
        const sel = $('ez-textos'); sel.innerHTML = '';
        if (!textos.length) { const o = new Option('Nenhum texto ainda', ''); o.disabled = true; sel.add(o); }
        for (const t of textos) sel.add(new Option(`${t.titulo} · ${fmt(t.palavras)} palavras`, t.id));
        if (atual.id && !textos.some(t => t.id === atual.id)) sel.add(new Option(titulo.value || 'Texto novo', atual.id));
        sel.value = atual.id || '';
    }
    editor.addEventListener('input', () => {
        const n = palavrasTexto(), delta = n - ultimas; ultimas = n;
        atividade();
        if (delta > 0 && delta < 400) somar(delta); // colar um texto grande não conta
        marcar();
    });
    titulo.addEventListener('input', marcar);
    titulo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); editor.focus(); } });
    editor.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); salvar(); }
        if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '\t'); }
    });
    function marcar() { sujo = true; status('Escrevendo…'); clearTimeout(tSalvar); tSalvar = setTimeout(salvar, 1200); }
    async function salvar() {
        clearTimeout(tSalvar);
        if (!sujo) return;
        if (!editor.value.trim() && !titulo.value.trim() && !atual.id) { sujo = false; status('Pronto'); return; }
        if (!atual.id) atual.id = novoId();
        sujo = false;
        try {
            const meta = await pedir(U.texto + '/' + atual.id, 'PUT', { titulo: titulo.value, texto: editor.value });
            textos = [meta, ...textos.filter(t => t.id !== meta.id)];
            listar();
            status('Salvo às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
        } catch (e) { sujo = true; status('Não consegui salvar: ' + e.message); }
    }
    setInterval(() => { if (sujo) salvar(); }, 15000);
    async function abrir(id) {
        await salvar();
        status('Abrindo…');
        try {
            const t = await pedir(U.texto + '/' + id);
            atual = { id: t.id }; titulo.value = t.titulo === 'Sem título' ? '' : t.titulo; editor.value = t.texto;
            ultimas = palavrasTexto(); sujo = false; listar(); status('Aberto');
            try { localStorage.setItem('ez-ultimo', t.id); } catch (_) { /* ok */ }
        } catch (e) { status('Não consegui abrir: ' + e.message); }
    }
    async function novo() {
        await salvar();
        atual = { id: null }; titulo.value = ''; editor.value = ''; ultimas = 0; palavrasTexto(); listar(); status('Texto novo'); titulo.focus();
    }
    $('ez-textos').onchange = e => { if (e.target.value && e.target.value !== atual.id) abrir(e.target.value); };
    $('ez-novo').onclick = novo;
    $('ez-apagar').onclick = async () => {
        if (!atual.id) { novo(); return; }
        if (!confirm('Apagar o texto "' + (titulo.value || 'Sem título') + '"? Não dá para desfazer.')) return;
        try { await pedir(U.texto + '/' + atual.id, 'DELETE'); textos = textos.filter(t => t.id !== atual.id); sujo = false; atual = { id: null }; novo(); status('Texto apagado'); }
        catch (e) { status('Não consegui apagar: ' + e.message); }
    };
    $('ez-baixar').onclick = () => {
        const nome = (titulo.value || 'texto').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'texto';
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([(titulo.value ? '# ' + titulo.value + '\n\n' : '') + editor.value], { type: 'text/markdown' }));
        a.download = nome + '.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    addEventListener('beforeunload', e => { if (sujo) { salvar(); e.preventDefault(); } });

    /* ---------- abas: aqui / no computador ---------- */
    function aba(qual) {
        $('ez-aba-aqui').setAttribute('aria-selected', qual === 'aqui');
        $('ez-aba-pc').setAttribute('aria-selected', qual === 'pc');
        $('ez-painel-aqui').hidden = qual !== 'aqui';
        $('ez-painel-pc').hidden = qual !== 'pc';
    }
    $('ez-aba-aqui').onclick = () => { aba('aqui'); editor.focus(); };
    $('ez-aba-pc').onclick = () => aba('pc');
    /* ---------- palavras escritas em outras partes do Work Flower (js/escritorzinho-conta.js) ---------- */
    if ('BroadcastChannel' in window) {
        new BroadcastChannel('wf-escritorzinho').onmessage = (e) => {
            const m = e.data || {}; if (m.tipo !== 'palavras' || !(m.n > 0)) return;
            const k = m.dia || diaDe(), antes = hoje();
            web[k] = (web[k] || 0) + m.n; // a outra página já manda para a conta
            const depois = hoje(), meta = cfg.goal || 500;
            if (antes < meta && depois >= meta) { comemorarAte = Date.now() + 4000; falar(pick(FALAS.meta), 4500); }
            else if (Math.floor(depois / 100) > Math.floor(antes / 100)) falar(pick(FALAS.cem));
            atividade(); desenhar();
        };
    }
    // as palavras de outros aparelhos chegam enquanto a página está aberta
    setInterval(async () => {
        if (document.hidden && !janela) return;
        try { const d = await pedir(U.dados); Object.assign(pc, d.desktop || {}); if (d.web) for (const [k, v] of Object.entries(d.web)) web[k] = Math.max(web[k] || 0, v); desenhar(); } catch (_) { /* tenta de novo */ }
    }, 60000);

    /* ---------- na tela: janela flutuante por cima de tudo (Document Picture-in-Picture) ---------- */
    let janela = null;
    const cartao = document.querySelector('section[aria-label="Seu dia"]'), lugar = document.createComment('ez');
    // Com o app do computador conectado, "Pôr na tela" abre ele (escritorzinho://na-tela, app 2.1+): janela sem fundo,
    // transparente, só com o escritorzinho e as palavras, por cima de tudo. Sem o app: janela do navegador (abaixo).
    const temApp = () => (ini.computadores || []).length > 0 && /Windows/i.test(navigator.userAgent);
    $('ez-flutuar').onclick = async (ev) => {
        if (janela) { janela.close(); return; }
        if (temApp() && !ev.shiftKey) {
            let saiu = false; const marca = () => { saiu = true; };
            addEventListener('blur', marca, { once: true });
            location.href = 'escritorzinho://na-tela';
            $('ez-flutuar-dica').innerHTML = 'Abrindo o Escritorzinho na tela (sem fundo, por cima de tudo)… Não abriu? <a href="#" id="ez-janela-nav" class="underline">usar a janela do navegador</a> ou atualize o app.';
            $('ez-janela-nav').onclick = e => { e.preventDefault(); abrirJanela(); };
            setTimeout(() => removeEventListener('blur', marca), 2500);
            return;
        }
        abrirJanela();
    };
    async function abrirJanela() {
        // dentro do bloco do Work Flower a página roda num iframe, e o Chrome só abre a janela por cima de tudo
        // a partir da página principal: pede pela janela de cima (mesmo site; o clique vale para ela também)
        let dono = window;
        try { if (window.top !== window && window.top.location.origin === location.origin && 'documentPictureInPicture' in window.top) dono = window.top; } catch (_) { /* outro site em volta */ }
        if (!('documentPictureInPicture' in dono)) { $('ez-flutuar-dica').textContent = 'Este navegador ainda não abre janelas por cima de tudo. Use o Chrome ou o Edge do computador.'; return; }
        try {
            if (dono.documentPictureInPicture.window) dono.documentPictureInPicture.window.close();
            janela = await dono.documentPictureInPicture.requestWindow({ width: 300, height: 430 });
            for (const css of document.querySelectorAll('style, link[rel=stylesheet]')) janela.document.head.appendChild(css.cloneNode(true));
            janela.document.documentElement.style.cssText = document.documentElement.style.cssText;
            janela.document.body.style.cssText = 'margin:0;padding:.6rem;background:var(--papel);color:var(--tinta);font-family:DM Sans,system-ui,sans-serif';
            cartao.before(lugar); janela.document.body.appendChild(cartao);
            $('ez-flutuar').textContent = 'Tirar da tela';
            janela.addEventListener('pagehide', () => { lugar.replaceWith(cartao); janela = null; $('ez-flutuar').textContent = 'Pôr na tela'; });
        } catch (e) { $('ez-flutuar-dica').textContent = 'Não consegui abrir a janela: ' + e.message; }
    }
    /* ---------- aparência e meta ---------- */
    const dlg = $('ez-visual');
    $('ez-abrir-visual').onclick = () => {
        const l = lookAtual();
        $('ez-meta').value = cfg.goal || 500;
        dlg.querySelectorAll('[data-look]').forEach(el => { el.value = l[el.dataset.look] || ''; });
        dlg.showModal();
    };
    const lerVisual = () => { const l = {}; dlg.querySelectorAll('[data-look]').forEach(el => { l[el.dataset.look] = el.value; }); return l; };
    dlg.querySelectorAll('[data-look]').forEach(el => { el.oninput = el.onchange = () => aplicarVisual(Object.assign(PADRAO(), lerVisual())); });
    $('ez-visual-padrao').onclick = () => { const p = PADRAO(); dlg.querySelectorAll('[data-look]').forEach(el => { el.value = p[el.dataset.look] || ''; }); aplicarVisual(p); };
    dlg.addEventListener('close', async () => {
        let g = parseInt($('ez-meta').value, 10); g = Number.isFinite(g) ? Math.min(20000, Math.max(50, g)) : 500;
        cfg.goal = g; cfg.look = lerVisual(); aplicarVisual(); desenhar();
        try { cfg = await pedir(U.cfg, 'PUT', { goal: g, look: cfg.look }); } catch (e) { status('Não consegui salvar a aparência: ' + e.message); }
    });

    /* ---------- histórico ---------- */
    $('ez-ver-hist').onclick = () => {
        const lista = $('ez-hist-lista'); lista.innerHTML = '';
        const dias = Object.entries(todosDias()).filter(x => x[1] > 0).sort((a, b) => b[0].localeCompare(a[0]));
        const max = Math.max(1, ...dias.map(e => e[1]));
        if (!dias.length) lista.textContent = 'Nada ainda. Bora escrever!';
        for (const [k, w] of dias) {
            const [a, m, d] = k.split('-');
            const linha = document.createElement('div');
            const rot = document.createElement('span'); rot.textContent = new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit' });
            const barra = document.createElement('i'); barra.style.width = (w / max * 100) + '%'; if (w < (cfg.goal || 500)) barra.style.opacity = .5;
            const n = document.createElement('b'); n.textContent = fmt(w);
            linha.append(rot, barra, n); lista.appendChild(linha);
        }
        $('ez-historico').showModal();
    };

    /* virou o dia com a página aberta */
    let dia = diaDe();
    setInterval(() => { if (diaDe() !== dia) { dia = diaDe(); desenhar(); } }, 30000);

    /* ---------- início ---------- */
    aplicarVisual(); desenhar(); listar();
    let ultimo = null; try { ultimo = localStorage.getItem('ez-ultimo'); } catch (_) { /* ok */ }
    if (ultimo && textos.some(t => t.id === ultimo)) abrir(ultimo); else if (textos[0]) abrir(textos[0].id); else palavrasTexto();
    if (location.hash === '#computador' || location.hash === '#tela') aba('pc');
    falar(pick(FALAS.oi));
})();
