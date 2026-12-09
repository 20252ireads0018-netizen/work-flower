{{-- Plugin "Editor de Telas": construtor visual de telas no estilo do editor de formulários do NetBeans.
     Arraste componentes da paleta, mova, redimensione, anime e programe eventos; o código HTML, CSS e JS da tela
     aparece ao lado e pode ser copiado, baixado ou executado. Cada tela é um documento do plugin "telas"
     (DocumentosController): {w, h, fundo, prox, els: [...]}. Salva sozinho. --}}
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<meta name="robots" content="noindex">
<title>Editor de Telas · Work Flower</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<style>
  :root { --fundo:#0d1016; --painel:#151922; --linha:#272d39; --tinta:#e6e9ef; --tinta2:#8f98a8; --cor:#6366f1; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: var(--fundo); color: var(--tinta); font: 14px 'DM Sans', system-ui, sans-serif; }
  body { display: grid; grid-template-rows: auto 1fr; }
  button, input, select, textarea { font: inherit; color: inherit; }
  .btn { background: var(--painel); border: 1px solid var(--linha); border-radius: .5rem; padding: .3rem .6rem; cursor: pointer; white-space: nowrap; }
  .btn:hover { border-color: var(--cor); } .btn.on { background: var(--cor); border-color: var(--cor); color: #fff; }
  .campo { background: var(--painel); border: 1px solid var(--linha); border-radius: .5rem; padding: .3rem .5rem; }
  header { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; padding: .45rem .6rem; border-bottom: 1px solid var(--linha); }
  header .sep { width: 1px; height: 1.4rem; background: var(--linha); margin: 0 .15rem; }
  .pequeno { font-size: .78rem; color: var(--tinta2); }
  main { display: grid; grid-template-columns: 10.5rem minmax(0, 1fr) 15rem minmax(16rem, 28%); min-height: 0; }
  main.sem-codigo { grid-template-columns: 10.5rem minmax(0, 1fr) 15rem; } main.sem-codigo #codigo { display: none; }
  @media (max-width: 1100px) { main { grid-template-columns: 9rem minmax(0, 1fr) 13.5rem; grid-template-rows: minmax(0, 1fr) 38%; } main #codigo { grid-column: 1 / -1; border-left: 0; border-top: 1px solid var(--linha); } main.sem-codigo { grid-template-rows: 1fr; } }
  @media (max-width: 700px), (max-height: 520px) {
    header { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding: .3rem .4rem; gap: .25rem; }
    header::-webkit-scrollbar { display: none; }
    header .sep, #novo, #salvo, #dupl, #frente, #tras, #grade, #tam { display: none; }
    #titulo { width: 7.5rem !important; }
    main, main.sem-codigo { grid-template-columns: 7.5rem minmax(0, 1fr); } aside.dir { display: none; }
  }
  aside { padding: .55rem; overflow: auto; border-right: 1px solid var(--linha); }
  aside.dir { border-right: 0; border-left: 1px solid var(--linha); }
  aside h3 { margin: .45rem 0 .35rem; font-size: .7rem; text-transform: uppercase; letter-spacing: .08em; color: var(--tinta2); }
  .paleta { display: grid; gap: .22rem; }
  .paleta button { text-align: left; background: var(--painel); border: 1px solid var(--linha); border-radius: .45rem; padding: .3rem .45rem; cursor: grab; font-size: .83rem; }
  .paleta button:hover { border-color: var(--cor); }
  #area { position: relative; overflow: auto; background: #0f131b; }
  #area.grade #tela { background-image: radial-gradient(#0002 1px, transparent 1px); background-size: 10px 10px; }
  #tela { position: relative; margin: 1.2rem; box-shadow: 0 8px 30px #0008; overflow: hidden; }
  #tela .el { position: absolute; }
  #tela .el.sel { outline: 2px solid var(--cor); outline-offset: 1px; }
  #tela .el > .ct { pointer-events: none; }
  #tela .el .capa { position: absolute; inset: 0; cursor: move; touch-action: none; z-index: 2; }
  #tela .el:hover { outline: 1px dashed #6366f1aa; }
  #tela { transform-origin: 0 0; }
  .fantasma { position: fixed; z-index: 40; pointer-events: none; padding: .3rem .6rem; border-radius: .45rem; background: var(--cor); color: #fff; font-size: .82rem; opacity: .9; transform: translate(-50%, -50%); }
  #fonte .ln-sel { background: #6366f133; display: inline-block; width: 100%; }
  .rapidos { display: flex; gap: .25rem; flex-wrap: wrap; }
  #tela .el .alca { position: absolute; width: 10px; height: 10px; right: -6px; bottom: -6px; background: var(--cor); border: 2px solid #fff; border-radius: 2px; cursor: nwse-resize; z-index: 3; }
  .prop label { display: block; margin: .35rem 0 .12rem; font-size: .74rem; color: var(--tinta2); }
  .prop input, .prop select, .prop textarea { width: 100%; }
  .prop .duas { display: grid; grid-template-columns: 1fr 1fr; gap: .3rem; }
  .prop textarea { min-height: 4.5rem; font: 12px 'JetBrains Mono', monospace; background: #0b0e14; border: 1px solid var(--linha); border-radius: .4rem; padding: .35rem; }
  .prop input[type=color] { height: 1.9rem; padding: .1rem; }
  #codigo { display: flex; flex-direction: column; min-height: 0; border-left: 1px solid var(--linha); background: #0b0e14; }
  #codigo nav { display: flex; gap: .25rem; padding: .4rem; border-bottom: 1px solid var(--linha); align-items: center; }
  #codigo pre { margin: 0; flex: 1; overflow: auto; padding: .6rem; font: 12px/1.5 'JetBrains Mono', monospace; color: #cbd5e1; white-space: pre; tab-size: 2; }
  .tk-t { color: #7dd3fc } .tk-a { color: #c4b5fd } .tk-s { color: #86efac } .tk-c { color: #64748b }
  #lista button { display: block; width: 100%; text-align: left; background: none; border: 0; padding: .26rem .35rem; border-radius: .35rem; cursor: pointer; color: var(--tinta2); font-size: .83rem; }
  #lista button:hover, #lista button.on { background: var(--painel); color: var(--tinta); }
  #arvore button { display: block; width: 100%; text-align: left; background: none; border: 0; padding: .18rem .35rem; border-radius: .3rem; cursor: pointer; color: var(--tinta2); font: 12px 'JetBrains Mono', monospace; }
  #arvore button.on { background: var(--painel); color: var(--tinta); }
  #exec { position: fixed; inset: 0; background: #000c; display: none; z-index: 20; align-items: center; justify-content: center; flex-direction: column; gap: .5rem; }
  #exec.ver { display: flex; } #exec iframe { border: 0; background: #fff; box-shadow: 0 10px 40px #000; max-width: 96vw; max-height: 86vh; }
  #aviso { position: fixed; bottom: 1rem; left: 50%; transform: translateX(-50%); background: var(--painel); border: 1px solid var(--linha); padding: .45rem .9rem; border-radius: .6rem; opacity: 0; transition: opacity .2s; pointer-events: none; z-index: 30; }
  #aviso.ver { opacity: 1; }
  .dica { font-size: .74rem; color: var(--tinta2); line-height: 1.45; }
  body.cartao aside.dir .so-grande { display: none; }
</style>
<style id="anims">
  @keyframes wf-aparecer { from { opacity: 0 } to { opacity: 1 } }
  @keyframes wf-deslizar { from { opacity: 0; transform: translateY(24px) } to { opacity: 1; transform: none } }
  @keyframes wf-zoom { from { opacity: 0; transform: scale(.6) } to { opacity: 1; transform: none } }
  @keyframes wf-pulsar { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.08) } }
  @keyframes wf-quicar { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-14px) } }
  @keyframes wf-girar { to { transform: rotate(360deg) } }
  @keyframes wf-tremer { 0%, 100% { transform: translateX(0) } 25% { transform: translateX(-5px) } 75% { transform: translateX(5px) } }
</style>
</head>
<body class="{{ request()->boolean('cartao') ? 'cartao' : '' }}">
<header>
  <input class="campo" id="titulo" placeholder="Nome da tela" style="width:11rem" maxlength="120">
  <span class="sep"></span>
  <button class="btn" id="desfazer" title="Desfazer (Ctrl+Z)">↶</button>
  <button class="btn" id="refazer" title="Refazer (Ctrl+Y)">↷</button>
  <button class="btn" id="dupl" title="Duplicar (Ctrl+D)">Duplicar</button>
  <button class="btn" id="frente" title="Trazer para a frente">Frente</button>
  <button class="btn" id="tras" title="Mandar para trás">Trás</button>
  <button class="btn" id="apagar" title="Excluir componente (Delete)">Excluir</button>
  <span class="sep"></span>
  <select class="campo" id="tam" title="Tamanho da tela">
    <option value="800x500">Janela 800×500</option><option value="1024x640">Desktop 1024×640</option>
    <option value="1280x720">HD 1280×720</option><option value="390x780">Celular 390×780</option><option value="768x1024">Tablet 768×1024</option>
  </select>
  <button class="btn on" id="grade" title="Grade e encaixe de 10px">Grade</button>
  <span class="sep"></span>
  <button class="btn" id="rodar" title="Executar a tela de verdade">▶ Executar</button>
  <button class="btn on" id="verCodigo" title="Mostrar/esconder o código">&lt;/&gt; Código</button>
  <span class="sep"></span>
  <button class="btn" id="novo">Nova</button>
  <button class="btn" id="salvar">Salvar</button>
  <button class="btn" id="excluir" hidden>Excluir tela</button>
  <span class="pequeno" id="salvo"></span>
</header>
<main id="main">
  <aside>
    <h3>Componentes</h3>
    <div class="paleta" id="paleta"></div>
    <h3 class="so-grande">Minhas telas</h3>
    <div id="lista" class="so-grande"></div>
  </aside>
  <section id="area" class="grade"><div id="tela"></div></section>
  <aside class="dir prop" id="props"></aside>
  <section id="codigo">
    <nav>
      <button class="btn on" data-aba="html">HTML</button><button class="btn" data-aba="css">CSS</button><button class="btn" data-aba="js">JS</button>
      <span style="flex:1"></span>
      <button class="btn" id="copiar" title="Copiar">Copiar</button><button class="btn" id="baixar" title="Baixar a tela como .html">⤓ .html</button>
    </nav>
    <pre id="fonte"></pre>
  </section>
</main>
<div id="exec"><iframe id="execFr" sandbox="allow-scripts allow-modals"></iframe><button class="btn" id="fecharExec">Fechar (Esc)</button></div>
<div id="aviso"></div>
<script>
(function () {
  'use strict';
  const URL_DOCS = @json($urlDocs);
  const CSRF = document.querySelector('meta[name=csrf-token]').content;
  const $ = (id) => document.getElementById(id);
  const aviso = (t) => { const a = $('aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), 2200); };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  async function api(url, op = {}) {
    const r = await fetch(url, { credentials: 'same-origin', ...op, headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF, ...(op.headers || {}) } });
    if (r.status === 401 || r.status === 419) { location.reload(); throw new Error('Sessão expirada.'); }
    if (!r.ok) { let m = 'Não deu certo (' + r.status + ').'; try { m = (await r.json()).message || m; } catch (e) {} throw new Error(m); }
    return r.status === 204 ? null : r.json();
  }

  /* ================= componentes ================= */
  const COMP = {
    botao:     { nome: 'Botão', pref: 'botao', w: 120, h: 38, texto: 'Clique aqui', fundo: '#6366f1', cor: '#ffffff', raio: 8, fonte: 15 },
    rotulo:    { nome: 'Rótulo', pref: 'rotulo', w: 160, h: 26, texto: 'Rótulo', fundo: '', cor: '#1f2937', raio: 0, fonte: 15 },
    titulo:    { nome: 'Título', pref: 'titulo', w: 320, h: 44, texto: 'Minha tela', fundo: '', cor: '#111827', raio: 0, fonte: 30, negrito: true },
    campo:     { nome: 'Campo de texto', pref: 'campo', w: 220, h: 36, texto: '', dica: 'Digite aqui…', fundo: '#ffffff', cor: '#111827', raio: 6, fonte: 14, borda: '#cbd5e1' },
    senha:     { nome: 'Campo de senha', pref: 'senha', w: 220, h: 36, texto: '', dica: 'Senha', fundo: '#ffffff', cor: '#111827', raio: 6, fonte: 14, borda: '#cbd5e1' },
    numero:    { nome: 'Campo numérico', pref: 'numero', w: 120, h: 36, texto: '0', fundo: '#ffffff', cor: '#111827', raio: 6, fonte: 14, borda: '#cbd5e1' },
    area:      { nome: 'Área de texto', pref: 'area', w: 260, h: 100, texto: '', dica: 'Escreva…', fundo: '#ffffff', cor: '#111827', raio: 6, fonte: 14, borda: '#cbd5e1' },
    caixa:     { nome: 'Caixa de seleção', pref: 'caixa', w: 180, h: 26, texto: 'Aceito os termos', fundo: '', cor: '#1f2937', fonte: 14 },
    radio:     { nome: 'Botão de opção', pref: 'opcao', w: 160, h: 26, texto: 'Opção A', fundo: '', cor: '#1f2937', fonte: 14, grupo: 'grupo1' },
    lista:     { nome: 'Lista suspensa', pref: 'lista', w: 200, h: 36, itens: 'Item 1\nItem 2\nItem 3', fundo: '#ffffff', cor: '#111827', raio: 6, fonte: 14, borda: '#cbd5e1' },
    deslizar:  { nome: 'Controle deslizante', pref: 'deslizante', w: 200, h: 26, min: 0, max: 100, texto: '50' },
    progresso: { nome: 'Barra de progresso', pref: 'progresso', w: 220, h: 18, max: 100, texto: '60' },
    imagem:    { nome: 'Imagem', pref: 'imagem', w: 180, h: 130, src: '', fundo: '#e2e8f0', raio: 8 },
    painel:    { nome: 'Painel', pref: 'painel', w: 300, h: 180, fundo: '#f1f5f9', raio: 12, borda: '#e2e8f0' },
    link:      { nome: 'Link', pref: 'link', w: 140, h: 24, texto: 'Saiba mais', href: '#', cor: '#4f46e5', fonte: 14 },
    tabela:    { nome: 'Tabela', pref: 'tabela', w: 340, h: 130, itens: 'Nome;Idade\nAna;24\nBruno;31', fundo: '#ffffff', cor: '#111827', fonte: 13, borda: '#cbd5e1' },
  };
  const ANIM = { '': 'Nenhuma', aparecer: 'Aparecer', deslizar: 'Deslizar para cima', zoom: 'Zoom', pulsar: 'Pulsar', quicar: 'Quicar', girar: 'Girar', tremer: 'Tremer' };
  const EVENTOS = { clique: 'click', mudar: 'change', digitar: 'input', passar: 'mouseenter' };

  const novoDoc = (w = 800, h = 500) => ({ w, h, fundo: '#ffffff', prox: 1, els: [] });
  let doc = novoDoc(), atual = null, sel = null, alterado = false, salvando = false, ultimo = 0, arrasto = null, aba = 'html', grade = true;
  const hist = [], futuro = [];
  const snap = (v) => grade ? Math.round(v / 10) * 10 : Math.round(v);
  const porId = (id) => doc.els.find((e) => e.id === id);
  function guardar() { hist.push(JSON.stringify(doc)); if (hist.length > 80) hist.shift(); futuro.length = 0; }
  function mudou() { alterado = true; ultimo = Date.now(); $('salvo').textContent = ''; render(); }

  function nomeLivre(pref) { let i = 1; while (doc.els.some((e) => e.nome === pref + i)) i++; return pref + i; }
  function adicionar(tipo, x, y) {
    const c = COMP[tipo]; guardar();
    const el = { ...JSON.parse(JSON.stringify(c)), id: doc.prox++, tipo, nome: nomeLivre(c.pref), x: snap(Math.max(0, Math.min(doc.w - c.w, x))), y: snap(Math.max(0, Math.min(doc.h - c.h, y))), anim: '', dur: 1, rep: false, ev: {} };
    delete el.pref;
    doc.els.push(el); sel = el.id; mudou();
  }

  /* ================= paleta ================= */
  Object.entries(COMP).forEach(([k, c]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = '＋ ' + c.nome; b.title = 'Clique para pôr no meio da tela ou arraste até onde quiser';
    b.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return; ev.preventDefault();
      const x0 = ev.clientX, y0 = ev.clientY; let f = null;
      const mover = (m) => {
        if (!f && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
        if (!f) { f = document.createElement('div'); f.className = 'fantasma'; f.textContent = c.nome; document.body.appendChild(f); }
        f.style.left = m.clientX + 'px'; f.style.top = m.clientY + 'px';
      };
      const soltar = (u) => {
        removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar);
        if (!f) { // clique: no meio do que está visível
          const a = $('area'), r = $('tela').getBoundingClientRect(), ra = a.getBoundingClientRect();
          const cx = (Math.max(r.left, ra.left) + Math.min(r.right, ra.right)) / 2, cy = (Math.max(r.top, ra.top) + Math.min(r.bottom, ra.bottom)) / 2;
          adicionar(k, Math.max(0, (cx - r.left) / escala - c.w / 2 + (doc.els.length % 5) * 10), Math.max(0, (cy - r.top) / escala - c.h / 2 + (doc.els.length % 5) * 10)); return;
        }
        f.remove();
        const r = $('tela').getBoundingClientRect();
        if (u.clientX >= r.left && u.clientX <= r.right && u.clientY >= r.top && u.clientY <= r.bottom) adicionar(k, (u.clientX - r.left) / escala - c.w / 2, (u.clientY - r.top) / escala - c.h / 2);
        else aviso('Solte o componente em cima da tela.');
      };
      addEventListener('pointermove', mover); addEventListener('pointerup', soltar);
    });
    $('paleta').appendChild(b);
  });

  /* ================= HTML/CSS de cada componente ================= */
  function estilo(e, abs = true) {
    const s = [];
    if (abs) s.push(`left:${e.x}px`, `top:${e.y}px`, `width:${e.w}px`, `height:${e.h}px`);
    if (e.fundo) s.push(`background:${e.fundo}`);
    if (e.cor) s.push(`color:${e.cor}`);
    if (e.fonte) s.push(`font-size:${e.fonte}px`);
    if (e.negrito) s.push('font-weight:700');
    if (e.raio) s.push(`border-radius:${e.raio}px`);
    if (e.borda) s.push(`border:1px solid ${e.borda}`);
    if (e.anim) s.push(`animation:wf-${e.anim} ${e.dur || 1}s ease ${e.rep ? 'infinite' : 'both'}`);
    return s.join(';');
  }
  function interno(e) {
    const t = esc(e.texto), d = e.dica ? ` placeholder="${esc(e.dica)}"` : '';
    switch (e.tipo) {
      case 'botao': return `<button id="${e.nome}">${t}</button>`;
      case 'rotulo': return `<span id="${e.nome}">${t}</span>`;
      case 'titulo': return `<h1 id="${e.nome}">${t}</h1>`;
      case 'campo': return `<input id="${e.nome}" type="text" value="${t}"${d}>`;
      case 'senha': return `<input id="${e.nome}" type="password"${d}>`;
      case 'numero': return `<input id="${e.nome}" type="number" value="${t}">`;
      case 'area': return `<textarea id="${e.nome}"${d}>${t}</textarea>`;
      case 'caixa': return `<label id="${e.nome}"><input type="checkbox"> ${t}</label>`;
      case 'radio': return `<label id="${e.nome}"><input type="radio" name="${esc(e.grupo || 'grupo1')}"> ${t}</label>`;
      case 'lista': return `<select id="${e.nome}">${String(e.itens || '').split('\n').filter(Boolean).map((i) => `<option>${esc(i)}</option>`).join('')}</select>`;
      case 'deslizar': return `<input id="${e.nome}" type="range" min="${+e.min || 0}" max="${+e.max || 100}" value="${t}">`;
      case 'progresso': return `<progress id="${e.nome}" max="${+e.max || 100}" value="${t}"></progress>`;
      case 'imagem': return e.src ? `<img id="${e.nome}" src="${esc(e.src)}" alt="">` : `<div id="${e.nome}" class="vazio">Imagem</div>`;
      case 'painel': return `<div id="${e.nome}"></div>`;
      case 'link': return `<a id="${e.nome}" href="${esc(e.href || '#')}">${t}</a>`;
      case 'tabela': {
        const l = String(e.itens || '').split('\n').filter(Boolean).map((x) => x.split(';'));
        return `<table id="${e.nome}">${l.map((r, i) => '<tr>' + r.map((c) => i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`).join('') + '</tr>').join('')}</table>`;
      }
    }
    return '';
  }
  const BASE_CSS = `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; }
#tela { position: relative; overflow: hidden; }
#tela > * { position: absolute; margin: 0; }
button { border: 0; cursor: pointer; }
input, textarea, select { padding: 0 .5rem; font: inherit; }
textarea { padding: .4rem .5rem; resize: none; }
label { display: flex; align-items: center; gap: .4rem; }
img { object-fit: cover; }
.vazio { display: grid; place-items: center; color: #64748b; }
table { border-collapse: collapse; overflow: auto; display: block; }
th, td { border: 1px solid #cbd5e1; padding: .25rem .5rem; text-align: left; }
th { background: #f1f5f9; }
progress, input[type=range] { padding: 0; }
h1 { display: flex; align-items: center; }
`;
  // o componente gerado: o próprio elemento leva id, posição e estilo
  function htmlEl(e) { return interno(e).replace(/^<(\w+)( id="[^"]*")?/, (m, t, id) => `<${t}${id || ''} style="${estilo(e)}"`); }
  function gerar() {
    const corpo = doc.els.map((e) => '    ' + htmlEl(e)).join('\n');
    const keyf = [...new Set(doc.els.map((e) => e.anim).filter(Boolean))].map((a) => [...$('anims').sheet.cssRules].find((r) => r.name === 'wf-' + a)?.cssText).filter(Boolean).join('\n');
    const css = BASE_CSS + `#tela { width: ${doc.w}px; height: ${doc.h}px; background: ${doc.fundo}; }\n` + (keyf ? keyf + '\n' : '');
    const js = doc.els.flatMap((e) => Object.entries(e.ev || {}).filter(([, c]) => c && c.trim()).map(([k, c]) =>
      `document.getElementById('${e.nome}').addEventListener('${EVENTOS[k]}', function (evento) {\n${c.split('\n').map((l) => '  ' + l).join('\n')}\n});`)).join('\n\n');
    const titulo = esc($('titulo').value || 'Tela');
    const html = `<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n  <meta charset="utf-8">\n  <title>${titulo}</title>\n  <link rel="stylesheet" href="tela.css">\n</head>\n<body>\n  <div id="tela">\n${corpo}\n  </div>\n  <script src="tela.js"><\/script>\n</body>\n</html>`;
    const tudo = html.replace('<link rel="stylesheet" href="tela.css">', '<style>\n' + css + '</style>').replace('<script src="tela.js"><\/script>', '<script>\n' + js + '\n<\/script>');
    return { html, css, js: js || '// Programe os eventos dos componentes no painel da direita (aba "Eventos").', tudo };
  }
  function realce(txt, tipo) {
    let s = esc(txt);
    if (tipo === 'html') s = s.replace(/(&lt;\/?)(\w+)/g, '$1<span class="tk-t">$2</span>').replace(/(\w[\w-]*)=(&quot;.*?&quot;)/g, '<span class="tk-a">$1</span>=<span class="tk-s">$2</span>');
    else if (tipo === 'css') s = s.replace(/([\w-]+)(\s*:)/g, '<span class="tk-a">$1</span>$2').replace(/^([^{\n]+)\{/gm, '<span class="tk-t">$1</span>{');
    else s = s.replace(/(\/\/.*)$/gm, '<span class="tk-c">$1</span>').replace(/('[^'\n]*')/g, '<span class="tk-s">$1</span>').replace(/\b(function|const|let|var|if|else|return|document|alert)\b/g, '<span class="tk-t">$1</span>');
    return s;
  }

  /* ================= desenho ================= */
  let escala = 1;
  function ajustarZoom() {
    const a = $('area'); if (!a) return;
    const w = a.clientWidth - 40, h = a.clientHeight - 40;
    escala = Math.max(.25, Math.min(1, w / doc.w, h / doc.h));
    $('tela').style.transform = escala < 1 ? `scale(${escala})` : '';
    $('tela').style.marginBottom = escala < 1 ? (-(1 - escala) * doc.h + 20) + 'px' : '';
    $('tela').style.marginRight = escala < 1 ? (-(1 - escala) * doc.w + 20) + 'px' : '';
  }
  addEventListener('resize', ajustarZoom);
  function render(semProps) {
    const tela = $('tela');
    tela.style.width = doc.w + 'px'; tela.style.height = doc.h + 'px'; tela.style.background = doc.fundo;
    tela.innerHTML = '';
    const st = document.createElement('style'); st.textContent = BASE_CSS.replace(/#tela > \*/g, '#tela .el > *') + '#tela .el > .ct { width: 100%; height: 100%; position: static; }'; tela.appendChild(st);
    doc.els.forEach((e) => {
      const d = document.createElement('div'); d.className = 'el' + (e.id === sel ? ' sel' : '');
      d.style.cssText = `left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px`;
      d.innerHTML = interno(e).replace(/^<(\w+)/, `<$1 class="ct" style="${estilo(e, false)}"`);
      const capa = document.createElement('div'); capa.className = 'capa'; d.appendChild(capa);
      capa.addEventListener('pointerdown', (ev) => iniciar(ev, e, 'mover'));
      capa.addEventListener('dblclick', () => { const c = $('p-texto') || $('p-itens'); if (c) { c.focus(); c.select?.(); } });
      if (e.id === sel) { const a = document.createElement('div'); a.className = 'alca'; a.addEventListener('pointerdown', (ev) => iniciar(ev, e, 'tam')); d.appendChild(a); }
      tela.appendChild(d);
    });
    if (!semProps) props(); codigo(); arvore(); ajustarZoom();
  }
  function codigo() {
    const g = gerar(), e = porId(sel);
    const linhas = realce(g[aba], aba).split('\n');
    const marca = e ? (aba === 'js' ? `'${e.nome}'` : aba === 'css' ? null : `id="${e.nome}"`) : null;
    let primeira = -1;
    const html = linhas.map((l, i) => { const txt = l.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'"); if (marca && txt.includes(marca)) { if (primeira < 0) primeira = i; return '<span class="ln-sel">' + l + '</span>'; } return l; }).join('\n');
    $('fonte').innerHTML = html;
    if (primeira >= 0) { const alvo = $('fonte').querySelectorAll('.ln-sel')[0]; if (alvo) $('fonte').scrollTop = Math.max(0, alvo.offsetTop - $('fonte').clientHeight / 3); }
  }
  function arvore() {
    let a = $('arvore'); if (!a) return;
    a.innerHTML = '';
    doc.els.forEach((e) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = e.nome + ' [' + COMP[e.tipo].nome + ']'; b.className = e.id === sel ? 'on' : ''; b.onclick = () => { sel = e.id; render(); }; a.appendChild(b); });
  }
  $('tela').addEventListener('pointerdown', (ev) => { if (ev.target === $('tela')) { document.activeElement?.blur?.(); sel = null; render(); } });

  function iniciar(ev, e, modo) {
    ev.preventDefault(); ev.stopPropagation();
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (sel !== e.id) { sel = e.id; render(); }
    guardar();
    arrasto = { modo, e, x0: ev.clientX, y0: ev.clientY, ox: e.x, oy: e.y, ow: e.w, oh: e.h, mexeu: false };
  }
  addEventListener('pointermove', (ev) => {
    if (!arrasto) return;
    const { e, x0, y0 } = arrasto, dx = (ev.clientX - x0) / escala, dy = (ev.clientY - y0) / escala;
    if (arrasto.modo === 'mover') { e.x = Math.max(0, Math.min(doc.w - 10, snap(arrasto.ox + dx))); e.y = Math.max(0, Math.min(doc.h - 10, snap(arrasto.oy + dy))); }
    else { e.w = Math.max(20, snap(arrasto.ow + dx)); e.h = Math.max(14, snap(arrasto.oh + dy)); }
    arrasto.mexeu = true;
    const d = $('tela').querySelector('.el.sel'); if (d) d.style.cssText = `left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px`;
  });
  addEventListener('pointerup', () => { if (!arrasto) return; const m = arrasto.mexeu; arrasto = null; if (m) mudou(); else hist.pop(); });

  /* ================= propriedades ================= */
  let abaProp = 'prop';
  function campo(rot, chave, tipo = 'text', extra = '') {
    const e = porId(sel), v = e[chave] ?? '';
    if (tipo === 'textarea') return `<label>${rot}</label><textarea id="p-${chave}" data-k="${chave}">${esc(v)}</textarea>`;
    if (tipo === 'check') return `<label><input type="checkbox" data-k="${chave}" style="width:auto" ${v ? 'checked' : ''}> ${rot}</label>`;
    return `<label>${rot}</label><input class="campo" id="p-${chave}" type="${tipo}" data-k="${chave}" value="${esc(v)}" ${extra}>`;
  }
  function props() {
    const p = $('props'), e = porId(sel);
    if (document.activeElement && p.contains(document.activeElement) && e && document.activeElement.dataset.k && p.dataset.sel === String(sel) && p.dataset.aba === abaProp) return; // não perde o foco ao digitar
    p.dataset.sel = String(sel); p.dataset.aba = abaProp;
    if (!e) {
      p.innerHTML = `<h3>Tela</h3><label>Largura</label><input class="campo" type="number" data-t="w" value="${doc.w}"><label>Altura</label><input class="campo" type="number" data-t="h" value="${doc.h}">
        <label>Cor de fundo</label><input class="campo" type="color" data-t="fundo" value="${doc.fundo}">
        <h3 class="so-grande">Componentes da tela</h3><div id="arvore" class="so-grande"></div>
        <p class="dica so-grande">Clique num componente da paleta para pô-lo na tela, ou arraste até o lugar certo. Clique para selecionar, arraste para mover e use o quadradinho do canto para redimensionar. Na aba “Eventos” você programa o que acontece ao clicar, digitar ou mudar, em JavaScript de verdade.</p>`;
      p.querySelectorAll('[data-t]').forEach((i) => i.onchange = () => { guardar(); doc[i.dataset.t] = i.type === 'number' ? Math.max(120, Math.min(4000, +i.value || 0)) : i.value; mudou(); });
      arvore(); return;
    }
    const c = COMP[e.tipo];
    let h = `<div style="display:flex;gap:.25rem"><button class="btn ${abaProp === 'prop' ? 'on' : ''}" data-ab="prop">Propriedades</button><button class="btn ${abaProp === 'ev' ? 'on' : ''}" data-ab="ev">Eventos</button></div>
      <h3>${esc(c.nome)}</h3>`;
    if (abaProp === 'prop') {
      h += campo('Nome (id no código)', 'nome');
      if ('texto' in c) h += campo(e.tipo === 'deslizar' || e.tipo === 'progresso' ? 'Valor' : 'Texto', 'texto', e.tipo === 'area' ? 'textarea' : 'text');
      if ('dica' in c) h += campo('Dica (placeholder)', 'dica');
      if ('itens' in c) h += campo(e.tipo === 'tabela' ? 'Linhas (colunas separadas por ;)' : 'Itens (um por linha)', 'itens', 'textarea');
      if ('href' in c) h += campo('Endereço do link', 'href');
      if ('src' in c) h += campo('Endereço da imagem', 'src');
      if ('grupo' in c) h += campo('Grupo', 'grupo');
      if ('min' in c) h += `<div class="duas"><div>${campo('Mínimo', 'min', 'number')}</div><div>${campo('Máximo', 'max', 'number')}</div></div>`;
      else if ('max' in c) h += campo('Máximo', 'max', 'number');
      h += `<div class="duas"><div>${campo('X', 'x', 'number')}</div><div>${campo('Y', 'y', 'number')}</div><div>${campo('Largura', 'w', 'number')}</div><div>${campo('Altura', 'h', 'number')}</div></div>`;
      if ('fundo' in c) h += `<div class="duas"><div>${campo('Fundo', 'fundo', 'color')}</div><div>${'cor' in c ? campo('Texto', 'cor', 'color') : ''}</div></div>`;
      else if ('cor' in c) h += campo('Cor do texto', 'cor', 'color');
      if ('fonte' in c) h += `<div class="duas"><div>${campo('Fonte (px)', 'fonte', 'number')}</div><div>${'raio' in c ? campo('Cantos (px)', 'raio', 'number') : ''}</div></div>` + campo('Negrito', 'negrito', 'check');
      else if ('raio' in c) h += campo('Cantos (px)', 'raio', 'number');
      if ('borda' in c) h += campo('Borda', 'borda', 'color');
      h += `<h3>Animação</h3><label>Efeito</label><select class="campo" data-k="anim">${Object.entries(ANIM).map(([k, n]) => `<option value="${k}" ${e.anim === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <div class="duas"><div>${campo('Duração (s)', 'dur', 'number', 'step="0.1" min="0.1"')}</div><div style="padding-top:1.3rem">${campo('Repetir', 'rep', 'check')}</div></div>
        <button class="btn" id="verAnim" style="margin-top:.4rem;width:100%">▶ Ver animação</button>`;
    } else {
      h += `<p class="dica">JavaScript que roda no evento. <code>this</code> é o componente e <code>evento</code> o evento. Pegue outros componentes pelo nome: <code>document.getElementById('${esc(e.nome)}')</code>.</p>`;
      Object.keys(EVENTOS).forEach((k) => { const n = { clique: 'Ao clicar', mudar: 'Ao mudar', digitar: 'Ao digitar', passar: 'Ao passar o mouse' }[k];
        h += `<label>${n} (${EVENTOS[k]})</label><textarea data-ev="${k}" spellcheck="false" placeholder="${k === 'clique' ? "alert('Olá!');" : ''}">${esc((e.ev || {})[k] || '')}</textarea>`; });
      h += `<button class="btn" id="exemploEv" style="margin-top:.4rem;width:100%">Exemplo: mostrar o texto de um campo</button>`;
    }
    p.innerHTML = h;
    p.querySelectorAll('[data-ab]').forEach((b) => b.onclick = () => { abaProp = b.dataset.ab; props(); });
    p.querySelectorAll('[data-k]').forEach((i) => {
      const k = i.dataset.k, num = i.type === 'number';
      const aplicar = () => {
        let v = i.type === 'checkbox' ? i.checked : num ? (+i.value || 0) : i.value;
        if (k === 'nome') {
          // id válido em HTML e JS: sem acento, espaço vira camelCase ("meu botão" -> meuBotao)
          v = String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/[\s-]+(\w)/g, (m, c) => c.toUpperCase()).replace(/[^\w]/g, '').replace(/^(\d)/, '_$1') || e.nome;
          if (doc.els.some((o) => o !== e && o.nome === v)) { aviso('Já existe um componente com esse nome.'); i.value = e.nome; return; }
          const antigo = e.nome; i.value = v;
          if (antigo !== v) doc.els.forEach((o) => Object.keys(o.ev || {}).forEach((ev) => { o.ev[ev] = o.ev[ev].split("'" + antigo + "'").join("'" + v + "'").split('"' + antigo + '"').join('"' + v + '"'); }));
        }
        e[k] = v; alterado = true; ultimo = Date.now();
        render(true); // o painel fica como está: refazê-lo tiraria o foco do campo em que a pessoa está
      };
      i.addEventListener('focus', guardar);
      i.addEventListener(i.tagName === 'SELECT' || i.type === 'checkbox' || i.type === 'color' || k === 'nome' ? 'change' : 'input', aplicar);
      if (k === 'nome') i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') i.blur(); });
      if (i.type === 'color') i.addEventListener('input', aplicar);
    });
    p.querySelectorAll('[data-ev]').forEach((t) => { if (t.value) checarJs(t); t.addEventListener('focus', guardar); t.addEventListener('input', () => { e.ev ??= {}; e.ev[t.dataset.ev] = t.value; alterado = true; ultimo = Date.now(); checarJs(t); codigo(); }); });
    if ($('verAnim')) $('verAnim').onclick = () => { const d = $('tela').querySelector('.el.sel > .ct'); if (!d) return; d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; };
    if ($('exemploEv')) $('exemploEv').onclick = () => {
      const campoTxt = doc.els.find((o) => o.tipo === 'campo'), rot = doc.els.find((o) => o.tipo === 'rotulo');
      e.ev ??= {}; e.ev.clique = campoTxt && rot ? `const valor = document.getElementById('${campoTxt.nome}').value;\ndocument.getElementById('${rot.nome}').textContent = 'Olá, ' + valor + '!';`
        : `alert('Você clicou em ${e.nome}!');`;
      mudou(); props();
    };
  }

  function checarJs(t) {
    let erro = '';
    try { new Function('evento', t.value); } catch (x) { erro = x.message; }
    t.style.borderColor = erro ? '#f87171' : '';
    let m = t.nextElementSibling && t.nextElementSibling.classList.contains('erro-js') ? t.nextElementSibling : null;
    if (erro && !m) { m = document.createElement('div'); m.className = 'erro-js dica'; m.style.color = '#f87171'; t.after(m); }
    if (m) { if (erro) m.textContent = 'Erro de sintaxe: ' + erro; else m.remove(); }
  }

  /* ================= ações ================= */
  function remover() { if (!sel) return; guardar(); doc.els = doc.els.filter((e) => e.id !== sel); sel = null; mudou(); }
  function duplicar() { const e = porId(sel); if (!e) return; guardar(); const n = { ...JSON.parse(JSON.stringify(e)), id: doc.prox++, nome: nomeLivre(e.nome.replace(/\d+$/, '')), x: e.x + 20, y: e.y + 20 }; doc.els.push(n); sel = n.id; mudou(); }
  function camada(frente) { const e = porId(sel); if (!e) return; guardar(); doc.els = doc.els.filter((o) => o !== e); frente ? doc.els.push(e) : doc.els.unshift(e); mudou(); }
  function desfazer() { if (!hist.length) return; futuro.push(JSON.stringify(doc)); doc = JSON.parse(hist.pop()); if (!porId(sel)) sel = null; mudou(); }
  function refazer() { if (!futuro.length) return; hist.push(JSON.stringify(doc)); doc = JSON.parse(futuro.pop()); mudou(); }
  $('apagar').onclick = remover; $('dupl').onclick = duplicar; $('frente').onclick = () => camada(true); $('tras').onclick = () => camada(false);
  $('desfazer').onclick = desfazer; $('refazer').onclick = refazer;
  $('grade').onclick = () => { grade = !grade; $('grade').classList.toggle('on', grade); $('area').classList.toggle('grade', grade); };
  $('tam').onchange = () => { const [w, h] = $('tam').value.split('x').map(Number); guardar(); doc.w = w; doc.h = h; mudou(); };
  $('verCodigo').onclick = () => { const m = $('main'); m.classList.toggle('sem-codigo'); $('verCodigo').classList.toggle('on', !m.classList.contains('sem-codigo')); setTimeout(ajustarZoom, 30); };

  document.querySelectorAll('#codigo [data-aba]').forEach((b) => b.onclick = () => { aba = b.dataset.aba; document.querySelectorAll('#codigo [data-aba]').forEach((o) => o.classList.toggle('on', o === b)); codigo(); });
  $('copiar').onclick = async () => { try { await navigator.clipboard.writeText(gerar()[aba]); aviso('Código copiado.'); } catch (e) { aviso('Não deu para copiar.'); } };
  const nomeArq = () => ($('titulo').value || 'tela').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'tela';
  $('baixar').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([gerar().tudo], { type: 'text/html' })); a.download = nomeArq() + '.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  $('rodar').onclick = () => { const f = $('execFr'); f.style.width = doc.w + 'px'; f.style.height = doc.h + 'px'; f.srcdoc = gerar().tudo; $('exec').classList.add('ver'); };
  $('fecharExec').onclick = () => { $('exec').classList.remove('ver'); $('execFr').srcdoc = ''; };
  addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && $('exec').classList.contains('ver')) { $('fecharExec').click(); return; }
    const t = ev.target, digitando = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT';
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); salvar(false); return; }
    if (digitando) return;
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); remover(); }
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); ev.shiftKey ? refazer() : desfazer(); }
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') { ev.preventDefault(); refazer(); }
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'd') { ev.preventDefault(); duplicar(); }
    else if (sel && ev.key.startsWith('Arrow')) {
      ev.preventDefault(); const e = porId(sel), p = ev.shiftKey ? 10 : 1; guardar();
      if (ev.key === 'ArrowLeft') e.x -= p; if (ev.key === 'ArrowRight') e.x += p; if (ev.key === 'ArrowUp') e.y -= p; if (ev.key === 'ArrowDown') e.y += p; mudou();
    }
  });

  /* ================= salvar / abrir ================= */
  const resumo = () => doc.w + '×' + doc.h + ' · ' + doc.els.length + ' componente(s)';
  async function salvar(silencioso, manter) {
    if (salvando) return; salvando = true; $('salvo').textContent = 'Salvando…';
    const corpo = JSON.stringify({ id: atual, titulo: $('titulo').value || 'Tela', resumo: resumo(), dados: doc });
    alterado = false;
    try {
      if (manter) { fetch(URL_DOCS, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF }, body: corpo }); return; }
      const novo = !atual, r = await api(URL_DOCS, { method: 'POST', body: corpo });
      atual = r.id; if (document.activeElement !== $('titulo')) $('titulo').value = r.titulo; $('excluir').hidden = false; $('salvo').textContent = 'Salvo ✓';
      if (!silencioso) aviso('Tela salva.'); if (novo || !silencioso) listar(); avisarCartao();
    } catch (e) { alterado = true; $('salvo').textContent = 'Não salvou'; aviso(e.message); } finally { salvando = false; }
  }
  setInterval(() => { if (alterado && !arrasto && Date.now() - ultimo > 1500) salvar(true); }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && alterado) salvar(true); });
  addEventListener('pagehide', () => { if (alterado) salvar(true, true); });
  $('titulo').addEventListener('input', () => { alterado = true; ultimo = Date.now(); codigo(); });
  $('salvar').onclick = () => salvar(false);
  function avisarCartao() { if (window.parent === window) return; const b = new URL(location.href).searchParams.get('bloco'); if (b) window.parent.postMessage({ wfPlugin: 'telas', bloco: b, projeto: atual }, location.origin); }
  async function listar() {
    try {
      const l = await api(URL_DOCS); const c = $('lista'); c.innerHTML = l.length ? '' : '<span class="pequeno">Nenhuma tela ainda.</span>';
      l.forEach((d) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d.titulo; b.title = d.resumo || ''; b.className = d.id === atual ? 'on' : ''; b.onclick = () => abrir(d.id); c.appendChild(b); });
    } catch (e) { $('lista').textContent = e.message; }
  }
  async function abrir(id) {
    if (alterado) await salvar(true);
    try {
      const r = await api(URL_DOCS + '/' + id); atual = r.id; $('titulo').value = r.titulo;
      doc = Object.assign(novoDoc(), r.dados); doc.els = Array.isArray(doc.els) ? doc.els : [];
      hist.length = 0; futuro.length = 0; sel = null; alterado = false; $('excluir').hidden = false; render(); listar(); avisarCartao();
    } catch (e) { aviso(e.message); }
  }
  $('novo').onclick = async () => { if (alterado) await salvar(true); atual = null; doc = novoDoc(); $('titulo').value = ''; hist.length = 0; sel = null; $('excluir').hidden = true; exemplo(); render(); listar(); };
  $('excluir').onclick = async () => {
    if (!atual || !confirm('Excluir esta tela?')) return;
    try { await api(URL_DOCS + '/' + atual, { method: 'DELETE' }); atual = null; doc = novoDoc(); alterado = false; $('titulo').value = ''; $('excluir').hidden = true; sel = null; render(); listar(); aviso('Tela excluída.'); } catch (e) { aviso(e.message); }
  };
  // tela de exemplo: um formulário de boas-vindas que já funciona ao executar
  function exemplo() {
    if (doc.els.length) return;
    const add = (tipo, nome, x, y, extra = {}) => doc.els.push({ ...JSON.parse(JSON.stringify(COMP[tipo])), id: doc.prox++, tipo, nome, x, y, anim: '', dur: 1, rep: false, ev: {}, ...extra });
    add('titulo', 'titulo1', 40, 30, { texto: 'Boas-vindas!', anim: 'deslizar', dur: .8 });
    add('rotulo', 'rotulo1', 40, 100, { texto: 'Como você se chama?' });
    add('campo', 'campoNome', 40, 130, { w: 260 });
    add('botao', 'botaoOla', 320, 130, { w: 120, texto: 'Dizer olá', ev: { clique: "const nome = document.getElementById('campoNome').value || 'pessoa';\ndocument.getElementById('resposta').textContent = 'Olá, ' + nome + '!';" } });
    add('rotulo', 'resposta', 40, 190, { w: 400, h: 30, fonte: 20, cor: '#4f46e5', negrito: true, texto: '' });
    doc.els.forEach((e) => delete e.pref);
  }
  setInterval(() => { try { const u = new URL(location.href); if (atual && u.searchParams.get('doc') !== String(atual)) { u.searchParams.set('doc', atual); history.replaceState(history.state, '', u); } } catch (e) {} }, 1000);

  const inicial = new URL(location.href).searchParams.get('projeto') || @json($docInicial);
  if (inicial) abrir(+inicial); else { exemplo(); render(); }
  listar();
})();
</script>
@include('partials.escritorzinho-conta')
</body>
</html>
