{{-- Plugin "Pixel": pixel art com camadas e animação quadro a quadro (papel-cebola, prévia em loop, PNG e folha de sprites),
     texto digitado (pixelado ou suave) e imagem base com opacidade (referência só na tela, não sai no PNG).
     Cada camada de cada quadro é guardada como PNG (data URL) dentro do documento (DocumentosController, plugin "pixel"). --}}
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<meta name="robots" content="noindex">
<title>Pixel · Work Flower</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  :root { --fundo:#0c0d10; --painel:#14161b; --linha:#262a33; --tinta:#e8ecf1; --tinta2:#8c97a6; --cor:#f97316; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: var(--fundo); color: var(--tinta); font: 14px 'DM Sans', system-ui, sans-serif; }
  body { display: grid; grid-template-rows: auto 1fr auto; }
  button, input, select { font: inherit; color: inherit; }
  .btn { background: var(--painel); border: 1px solid var(--linha); border-radius: .5rem; padding: .3rem .6rem; cursor: pointer; }
  .btn:hover { border-color: var(--cor); } .btn.on { background: var(--cor); border-color: var(--cor); color: #111; }
  .campo { background: var(--painel); border: 1px solid var(--linha); border-radius: .5rem; padding: .3rem .5rem; }
  header { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; padding: .45rem .6rem; border-bottom: 1px solid var(--linha); }
  header .sep { width: 1px; height: 1.4rem; background: var(--linha); margin: 0 .2rem; }
  main { display: grid; grid-template-columns: 3.2rem minmax(0, 1fr) 15rem; min-height: 0; }
  @media (max-width: 760px) { main { grid-template-columns: 3rem minmax(0, 1fr) 8.5rem; } aside.dir { padding: .4rem; gap: .5rem; } aside.dir section:last-child { display: none; } #corHex { display: none; } }
  /* janela pequena: barra numa linha só, sem os controles menos usados */
  @media (max-width: 700px), (max-height: 560px) {
    header { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding: .3rem .4rem; gap: .25rem; }
    header::-webkit-scrollbar { display: none; }
    header .sep, #salvo, #expFolha, header label:has(#grade), header label:has(#cebola) { display: none; }
    #titulo { min-width: 6rem !important; }
  }
  .ferr { display: flex; flex-direction: column; gap: .3rem; padding: .4rem; border-right: 1px solid var(--linha); }
  .ferr .btn { padding: .35rem 0; font-size: 1.05rem; }
  #txtCampo { position: absolute; z-index: 5; display: none; min-width: 7rem; padding: .15rem .3rem; background: #000c; color: #fff; border: 1px dashed var(--cor); border-radius: .3rem; font: 14px 'DM Sans', sans-serif; }
  .palco { position: relative; overflow: auto; display: grid; place-items: center; background:
     repeating-conic-gradient(#191b21 0 25%, #121318 0 50%) 0 0 / 22px 22px; }
  #tela { image-rendering: pixelated; cursor: none; box-shadow: 0 0 0 1px var(--linha), 0 10px 40px #0008; touch-action: none; }
  aside.dir { border-left: 1px solid var(--linha); padding: .6rem; overflow: auto; display: flex; flex-direction: column; gap: .8rem; }
  h3 { margin: 0 0 .35rem; font-size: .7rem; text-transform: uppercase; letter-spacing: .08em; color: var(--tinta2); }
  .paleta { display: grid; grid-template-columns: repeat(8, 1fr); gap: 3px; }
  .paleta button { aspect-ratio: 1; border: 1px solid #0006; border-radius: 3px; cursor: pointer; padding: 0; }
  .paleta button.on { outline: 2px solid #fff; outline-offset: 1px; }
  .camada { display: flex; align-items: center; gap: .3rem; padding: .25rem .35rem; border-radius: .4rem; cursor: pointer; border: 1px solid transparent; }
  .camada.on { border-color: var(--cor); background: var(--painel); }
  .camada input[type=text] { flex: 1; min-width: 0; background: none; border: 0; padding: 0; }
  .camada button { background: none; border: 0; cursor: pointer; padding: 0 .15rem; color: var(--tinta2); }
  footer { border-top: 1px solid var(--linha); padding: .45rem .6rem; display: flex; gap: .5rem; align-items: center; overflow-x: auto; }
  .quadros { display: flex; gap: .35rem; }
  .quadros canvas { width: 46px; height: 46px; image-rendering: pixelated; background: #1c1f26; border: 2px solid var(--linha); border-radius: .35rem; cursor: pointer; }
  .quadros canvas.on { border-color: var(--cor); }
  #previa { width: 64px; height: 64px; image-rendering: pixelated; background: #1c1f26; border-radius: .35rem; border: 1px solid var(--linha); }
  .pequeno { font-size: .78rem; color: var(--tinta2); }
  #aviso { position: fixed; bottom: 5rem; left: 50%; transform: translateX(-50%); background: var(--cor); color: #111; padding: .4rem .85rem; border-radius: .55rem; opacity: 0; transition: opacity .3s; pointer-events: none; }
  #aviso.ver { opacity: 1; }
  input[type=range] { accent-color: var(--cor); }
  #selBarra { position: absolute; top: .5rem; left: 50%; transform: translateX(-50%); display: flex; flex-wrap: wrap; gap: .25rem; background: #14161bee; border: 1px solid var(--linha); border-radius: .6rem; padding: .3rem; z-index: 2; max-width: calc(100% - 1rem); }
  #selBarra[hidden] { display: none; }
  #selBarra .btn { padding: .2rem .45rem; font-size: .8rem; }
  #salvo { min-width: 5.5rem; }
  /* celular em pé: ferramentas numa faixa no topo, tela no meio e o painel embaixo (rolando) */
  @media (max-width: 560px) and (orientation: portrait) {
    main { grid-template-columns: minmax(0, 1fr) !important; grid-template-rows: auto minmax(0, 1fr) auto; }
    .ferr { flex-direction: row; overflow-x: auto; overflow-y: hidden; border-right: 0; border-bottom: 1px solid var(--linha); scrollbar-width: none; }
    .ferr .btn { flex: 0 0 auto; min-width: 2.4rem; padding: .3rem .45rem; }
    aside.dir { border-left: 0; border-top: 1px solid var(--linha); max-height: 34vh; padding: .5rem; }
    aside.dir section:last-child { display: block; }
    body.cartao aside.dir { display: none !important; }
  }
</style>
    <script src="{{ asset('js/i18n.js') }}?v={{ @filemtime(public_path('js/i18n.js')) }}" data-base="{{ asset('i18n') }}/" data-v="{{ @filemtime(public_path('i18n/en.json')) }}"></script>
</head>
<body>
<header>
  <input id="titulo" class="campo" placeholder="Nome do desenho" maxlength="120" style="flex:1;min-width:8rem">
  <select id="lista" class="campo" style="max-width:11rem"><option value="">Meus desenhos…</option></select>
  <button class="btn" id="novo" type="button">Novo</button>
  <button class="btn" id="salvar" type="button" title="Ctrl+S" style="background:var(--cor);color:#111;border-color:var(--cor)">Salvar</button>
  <span class="pequeno" id="salvo" aria-live="polite"></span>
  <span class="sep"></span>
  <button class="btn" id="desfazer" type="button" title="Ctrl+Z">↶</button>
  <button class="btn" id="refazer" type="button" title="Ctrl+Y">↷</button>
  <span class="sep"></span>
  <label class="pequeno">Zoom <input type="range" id="zoom" min="2" max="40" value="16" style="width:6rem"></label>
  <label class="pequeno"><input type="checkbox" id="grade" checked> grade</label>
  <label class="pequeno"><input type="checkbox" id="cebola" checked> papel-cebola</label>
  <span class="sep"></span>
  <button class="btn" id="expPng" type="button" title="Quadro atual em PNG, ampliado">PNG</button>
  <button class="btn" id="expFolha" type="button" title="Todos os quadros lado a lado">Folha de sprites</button>
  <button class="btn" id="excluir" type="button" hidden>Excluir</button>
</header>
<main>
  <nav class="ferr" aria-label="Ferramentas">
    <button class="btn on" data-f="lapis" title="Lápis (B)">✏️</button>
    <button class="btn" data-f="borracha" title="Borracha (E)">🧽</button>
    <button class="btn" data-f="balde" title="Balde (G)">🪣</button>
    <button class="btn" data-f="conta" title="Conta-gotas (I)">💧</button>
    <button class="btn" data-f="linha" title="Linha (L)">╱</button>
    <button class="btn" data-f="ret" title="Retângulo (R)">▭</button>
    <button class="btn" data-f="texto" title="Texto (T): clique e digite; Enter fixa">T</button>
    <button class="btn" data-f="sel" title="Selecionar parte (S): arraste para marcar, depois mova, aumente, copie ou apague">⬚</button>
    <button class="btn" id="espelho" title="Espelho horizontal (M)">⇋</button>
  </nav>
  <div class="palco" id="palco"><canvas id="tela"></canvas>
    <input id="txtCampo" type="text" maxlength="120" placeholder="Digite e Enter…" aria-label="Texto">
    <div id="selBarra" hidden>
      <button class="btn" data-s="copiar" type="button" title="Ctrl+C">Copiar</button>
      <button class="btn" data-s="recortar" type="button" title="Ctrl+X">Recortar</button>
      <button class="btn" data-s="colar" type="button" title="Ctrl+V">Colar</button>
      <button class="btn" data-s="duplicar" type="button" title="Carimba uma cópia e continua com a seleção (Ctrl+D)">Duplicar</button>
      <button class="btn" data-s="maior" type="button" title="Aumentar 2× (+)">×2</button>
      <button class="btn" data-s="menor" type="button" title="Diminuir pela metade (−)">÷2</button>
      <button class="btn" data-s="girar" type="button" title="Girar 90°">⟳</button>
      <button class="btn" data-s="espH" type="button" title="Espelhar na horizontal">⇋</button>
      <button class="btn" data-s="espV" type="button" title="Espelhar na vertical">⇵</button>
      <button class="btn" data-s="apagar" type="button" title="Delete">Apagar</button>
      <button class="btn" data-s="ok" type="button" title="Enter: fixa no desenho">OK</button>
    </div>
  </div>
  <aside class="dir">
    <section>
      <h3>Cor</h3>
      <div style="display:flex;gap:.4rem;align-items:center;margin-bottom:.4rem"><input type="color" id="cor" value="#f97316" style="width:2.4rem;height:2rem;border:0;background:none;padding:0">
        <span class="pequeno" id="corHex">#f97316</span></div>
      <div class="paleta" id="paleta"></div>
    </section>
    <section>
      <h3>Camadas</h3>
      <div id="camadas"></div>
      <div style="display:flex;gap:.3rem;margin-top:.35rem"><button class="btn" id="addCamada" type="button">+ Camada</button><button class="btn" id="opac" type="button" title="Opacidade da camada">◐</button></div>
    </section>
    <section>
      <h3>Texto</h3>
      <div style="display:flex;gap:.3rem;align-items:center"><select id="txtFonte" class="campo" style="flex:1;min-width:0">
        <option value="monospace">Mono</option><option value="'DM Sans', sans-serif">Sem serifa</option><option value="Georgia, serif">Com serifa</option><option value="'Comic Sans MS', cursive">Quadrinhos</option>
      </select><input id="txtTam" type="number" min="4" max="64" value="8" class="campo" style="width:3.6rem" title="Altura da letra em pixels"></div>
      <label class="pequeno" style="display:flex;gap:.3rem;align-items:center;margin-top:.3rem">Tamanho do pixel <select id="txtBloco" class="campo" style="width:4.2rem" title="Cada pixel da letra vira um bloco N×N"><option value="1">1×</option><option value="2">2×</option><option value="3">3×</option><option value="4">4×</option><option value="6">6×</option><option value="8">8×</option></select></label>
      <label class="pequeno" style="display:block;margin-top:.3rem"><input type="checkbox" id="txtPixel" checked> pixelado (sem suavização)</label>
    </section>
    <section>
      <h3>Imagem base</h3>
      <div style="display:flex;gap:.3rem"><button class="btn" id="baseEscolher" type="button" title="Uma imagem de referência por baixo do desenho, só na tela">Escolher…</button><button class="btn" id="baseTirar" type="button" hidden>Tirar</button></div>
      <label class="pequeno" style="display:block;margin-top:.3rem">Opacidade <span id="baseOpTxt">40</span>%</label><input type="range" id="baseOp" min="5" max="100" value="40" style="width:100%;accent-color:var(--cor)">
      <p class="pequeno" style="margin:.2rem 0 0">Serve para decalcar. Não sai no PNG nem na folha de sprites.</p>
      <input type="file" id="arqBase" accept="image/*" hidden>
    </section>
    <section>
      <h3>Tamanho</h3>
      <div style="display:flex;gap:.3rem;align-items:center"><input id="larg" type="number" min="4" max="256" value="32" class="campo" style="width:4.2rem">×<input id="alt" type="number" min="4" max="256" value="32" class="campo" style="width:4.2rem"><button class="btn" id="redim" type="button">Aplicar</button></div>
      <p class="pequeno" style="margin:.3rem 0 0">Mudar o tamanho mantém o desenho no canto de cima.</p>
    </section>
  </aside>
</main>
<footer>
  <button class="btn" id="tocar" type="button">▶</button>
  <label class="pequeno">FPS <input id="fps" type="number" min="1" max="30" value="8" class="campo" style="width:3.5rem"></label>
  <canvas id="previa" title="Prévia da animação"></canvas>
  <div class="quadros" id="quadros"></div>
  <button class="btn" id="addQuadro" type="button" title="Quadro novo vazio">+</button>
  <button class="btn" id="dupQuadro" type="button" title="Duplicar o quadro atual">⧉</button>
  <button class="btn" id="delQuadro" type="button" title="Apagar o quadro atual">🗑</button>
</footer>
<div id="aviso"></div>
<script>
(function () {
  'use strict';
  const URL_DOCS = @json($urlDocs);
  const CSRF = document.querySelector('meta[name=csrf-token]').content;
  const $ = (id) => document.getElementById(id);
  const PALETA = ['#000000','#1d2b53','#7e2553','#008751','#ab5236','#5f574f','#c2c3c7','#fff1e8','#ff004d','#ffa300','#ffec27','#00e436','#29adff','#83769c','#ff77a8','#ffccaa',
                  '#291814','#111d35','#422136','#125359','#742f29','#49333b','#a28879','#f3ef7d','#be1250','#ff6c24','#a8e72e','#00b543','#065ab5','#754665','#ff6e59','#ff9d81'];
  const tela = $('tela'), cx = tela.getContext('2d');
  let W = 32, H = 32, zoom = 16, ferr = 'lapis', cor = '#f97316', espelho = false;
  // doc: camadas [{nome, visivel, opac}], quadros [[ImageData por camada]]
  let camadas = [{ nome: 'Camada 1', visivel: true, opac: 1 }], quadros = [[new ImageData(W, H)]], qAtual = 0, cAtual = 0;
  let atual = null, alterado = false, hist = [], futuro = [];
  let base = { img: null, el: null, op: .4 }, mouse = null; // imagem base (só na tela) e pixel sob o ponteiro

  const aviso = (m) => { const a = $('aviso'); a.textContent = m; a.classList.add('ver'); clearTimeout(a._t); a._t = setTimeout(() => a.classList.remove('ver'), 2200); };
  const api = async (u, o = {}) => {
    const r = await fetch(u, { credentials: 'same-origin', ...o, headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF, ...(o.headers || {}) } });
    if (r.status === 204) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || 'Não deu certo agora.');
    return j;
  };
  const hexRgba = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
  const img = () => quadros[qAtual][cAtual];

  /* ---------- desenho ---------- */
  const off = document.createElement('canvas'), ox = off.getContext('2d');
  function compor(q, alvo, ctx2, escala, cebola) {
    ctx2.imageSmoothingEnabled = false;
    ctx2.clearRect(0, 0, alvo.width, alvo.height);
    if (ctx2 === cx && base.el) { // imagem base: inteira dentro da tela, suavizada, com a opacidade escolhida
      const im = base.el, s = Math.min(alvo.width / im.width, alvo.height / im.height), w = im.width * s, h = im.height * s;
      ctx2.imageSmoothingEnabled = true; ctx2.globalAlpha = base.op; ctx2.drawImage(im, (alvo.width - w) / 2, (alvo.height - h) / 2, w, h); ctx2.globalAlpha = 1; ctx2.imageSmoothingEnabled = false;
    }
    off.width = W; off.height = H;
    const pintar = (qi, alfa) => {
      camadas.forEach((c, i) => {
        if (!c.visivel) return;
        ox.putImageData(quadros[qi][i], 0, 0);
        ctx2.globalAlpha = c.opac * alfa;
        ctx2.drawImage(off, 0, 0, W * escala, H * escala);
      });
    };
    if (cebola && q > 0) pintar(q - 1, .25);
    pintar(q, 1);
    ctx2.globalAlpha = 1;
  }
  function render() {
    tela.width = W * zoom; tela.height = H * zoom;
    compor(qAtual, tela, cx, zoom, $('cebola').checked);
    if ($('grade').checked && zoom >= 6) {
      cx.strokeStyle = 'rgba(255,255,255,.07)'; cx.lineWidth = 1; cx.beginPath();
      for (let x = 0; x <= W; x++) { cx.moveTo(x * zoom + .5, 0); cx.lineTo(x * zoom + .5, H * zoom); }
      for (let y = 0; y <= H; y++) { cx.moveTo(0, y * zoom + .5); cx.lineTo(W * zoom, y * zoom + .5); }
      cx.stroke();
    }
    desenharSel();
    desenharCursor();
    if (previa) desenharPrevia(qAtual);
  }
  // cursor: contorno do pixel sob o ponteiro em preto e branco (visível em qualquer cor de fundo), e o espelhado
  function desenharCursor() {
    if (!mouse || ferr === 'sel') return;
    const [x, y] = mouse; if (x < 0 || y < 0 || x >= W || y >= H) return;
    const marca = (px) => { cx.strokeStyle = '#000'; cx.lineWidth = 3; cx.strokeRect(px * zoom + .5, y * zoom + .5, zoom - 1, zoom - 1); cx.strokeStyle = '#fff'; cx.lineWidth = 1; cx.strokeRect(px * zoom + .5, y * zoom + .5, zoom - 1, zoom - 1); };
    cx.save(); marca(x); if (espelho && ferr !== 'texto' && W - 1 - x !== x) { cx.globalAlpha = .5; marca(W - 1 - x); } cx.restore();
  }
  function pixel(x, y, rgba) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const d = img().data, i = (y * W + x) * 4;
    d[i] = rgba[0]; d[i + 1] = rgba[1]; d[i + 2] = rgba[2]; d[i + 3] = rgba[3];
    if (espelho) { const j = (y * W + (W - 1 - x)) * 4; d[j] = rgba[0]; d[j + 1] = rgba[1]; d[j + 2] = rgba[2]; d[j + 3] = rgba[3]; }
  }
  function linha(x0, y0, x1, y1, rgba) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { pixel(x0, y0, rgba); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  function balde(x, y, rgba) {
    const d = img().data, i0 = (y * W + x) * 4, alvo = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
    if (alvo.every((v, k) => v === rgba[k])) return;
    const pilha = [[x, y]];
    while (pilha.length) {
      const [px, py] = pilha.pop(); if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const i = (py * W + px) * 4; if (d[i] !== alvo[0] || d[i + 1] !== alvo[1] || d[i + 2] !== alvo[2] || d[i + 3] !== alvo[3]) continue;
      d[i] = rgba[0]; d[i + 1] = rgba[1]; d[i + 2] = rgba[2]; d[i + 3] = rgba[3];
      pilha.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
  }
  /* ---------- histórico (só do quadro/camada mexidos) ---------- */
  function guardar() { hist.push({ q: qAtual, c: cAtual, d: new ImageData(new Uint8ClampedArray(img().data), W, H) }); if (hist.length > 80) hist.shift(); futuro = []; alterado = true; }
  function voltar(de, para) {
    sel = null; marcando = null;
    const s = de.pop(); if (!s || !quadros[s.q] || !quadros[s.q][s.c]) return;
    para.push({ q: s.q, c: s.c, d: new ImageData(new Uint8ClampedArray(quadros[s.q][s.c].data), W, H) });
    quadros[s.q][s.c] = s.d; qAtual = s.q; cAtual = s.c; alterado = true; tudo();
  }
  $('desfazer').onclick = () => voltar(hist, futuro); $('refazer').onclick = () => voltar(futuro, hist);

  /* ---------- ponteiro ---------- */
  let inicio = null, ultimo = null, copia = null;
  const pos = (e) => { const r = tela.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * W), Math.floor((e.clientY - r.top) / r.height * H)]; };
  tela.addEventListener('pointerdown', (e) => {
    if (ferr === 'texto') { e.preventDefault(); if (sel) fixarSel(); return abrirTexto(e); }
    tela.setPointerCapture(e.pointerId);
    if (ferr === 'sel') return selDown(e);
    if (sel) fixarSel();
    const [x, y] = pos(e), rgba = ferr === 'borracha' || e.button === 2 ? [0, 0, 0, 0] : hexRgba(cor);
    if (ferr === 'conta') { const d = img().data, i = (y * W + x) * 4; if (d[i + 3]) escolherCor('#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')); return; }
    guardar();
    if (ferr === 'balde') { balde(x, y, rgba); tudo(); return; }
    inicio = [x, y]; ultimo = [x, y];
    if (ferr === 'linha' || ferr === 'ret') { copia = new Uint8ClampedArray(img().data); return; }
    pixel(x, y, rgba); render();
  });
  tela.addEventListener('pointerleave', () => { mouse = null; render(); });
  tela.addEventListener('pointermove', (e) => {
    const m = pos(e), mudouPixel = !mouse || m[0] !== mouse[0] || m[1] !== mouse[1]; mouse = m;
    if (ferr === 'sel') return selMove(e);
    if (!inicio) { if (mudouPixel) render(); return; }
    const [x, y] = pos(e), rgba = ferr === 'borracha' || (e.buttons & 2) ? [0, 0, 0, 0] : hexRgba(cor);
    if (ferr === 'linha' || ferr === 'ret') {
      img().data.set(copia);
      if (ferr === 'linha') linha(inicio[0], inicio[1], x, y, rgba);
      else { const [a, b] = inicio; linha(a, b, x, b, rgba); linha(x, b, x, y, rgba); linha(x, y, a, y, rgba); linha(a, y, a, b, rgba); }
    } else { linha(ultimo[0], ultimo[1], x, y, rgba); ultimo = [x, y]; }
    render();
  });
  tela.addEventListener('pointerup', (e) => { if (ferr === 'sel') return selUp(e); if (inicio) { inicio = null; copia = null; miniaturas(); } });
  tela.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- ferramentas e cores ---------- */
  document.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { if (b.dataset.f !== 'sel' && sel) fixarSel(); fecharTexto(); ferr = b.dataset.f; tela.style.cursor = ferr === 'sel' ? 'default' : 'none'; document.querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('on', x === b)); });
  $('espelho').onclick = () => { espelho = !espelho; $('espelho').classList.toggle('on', espelho); };
  function escolherCor(h) { cor = h; $('cor').value = h; $('corHex').textContent = h; document.querySelectorAll('#paleta button').forEach((b) => b.classList.toggle('on', b.dataset.c === h)); }
  PALETA.forEach((h) => { const b = document.createElement('button'); b.type = 'button'; b.style.background = h; b.dataset.c = h; b.title = h; b.onclick = () => escolherCor(h); $('paleta').appendChild(b); });
  $('cor').oninput = () => escolherCor($('cor').value);
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input[type=text], input:not([type]), input[type=number]')) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); salvar(); return; }
    if (selTecla(e, k)) { e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? $('refazer').click() : $('desfazer').click(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); $('refazer').click(); return; }
    const m = { b: 'lapis', e: 'borracha', g: 'balde', i: 'conta', l: 'linha', r: 'ret', s: 'sel', t: 'texto' }[k];
    if (m) document.querySelector('[data-f="' + m + '"]').click();
    if (k === 'm') $('espelho').click();
    if (k === ',' ) irQuadro(qAtual - 1); if (k === '.') irQuadro(qAtual + 1);
  });

  /* ---------- seleção: marcar uma parte, mover, aumentar, copiar, apagar ---------- */
  // sel = { x, y, w, h, img: ImageData (pixels originais), base: [x0, y0] onde foram tirados }
  let sel = null, selArr = null, selModo = '', selDe = null, prancheta = null, marcando = null;
  const selCanvas = () => { const c = document.createElement('canvas'); c.width = sel.img.width; c.height = sel.img.height; c.getContext('2d').putImageData(sel.img, 0, 0); return c; };
  function desenharSel() {
    const r = marcando || sel; $('selBarra').hidden = !sel;
    if (!r) return;
    if (sel && !marcando) { cx.imageSmoothingEnabled = false; cx.drawImage(selCanvas(), sel.x * zoom, sel.y * zoom, sel.w * zoom, sel.h * zoom); }
    cx.save(); cx.setLineDash([6, 4]); cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.strokeRect(r.x * zoom + 1, r.y * zoom + 1, r.w * zoom - 2, r.h * zoom - 2);
    cx.lineDashOffset = 5; cx.strokeStyle = '#111'; cx.strokeRect(r.x * zoom + 1, r.y * zoom + 1, r.w * zoom - 2, r.h * zoom - 2); cx.restore();
    if (sel && !marcando) { cx.fillStyle = '#f97316'; cx.fillRect((sel.x + sel.w) * zoom - 7, (sel.y + sel.h) * zoom - 7, 12, 12); }
  }
  const dentro = (x, y) => sel && x >= sel.x && y >= sel.y && x < sel.x + sel.w && y < sel.y + sel.h;
  function naAlca(e) { if (!sel) return false; const r = tela.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W, py = (e.clientY - r.top) / r.height * H; return Math.abs(px - (sel.x + sel.w)) < Math.max(.8, 10 / zoom) && Math.abs(py - (sel.y + sel.h)) < Math.max(.8, 10 / zoom); }
  function selDown(e) {
    const [x, y] = pos(e);
    if (naAlca(e)) { selModo = 'tam'; selDe = [sel.w, sel.h, x, y]; return; }
    if (dentro(x, y)) { selModo = 'mover'; selDe = [x - sel.x, y - sel.y]; return; }
    if (sel) fixarSel();
    selModo = 'marcar'; selArr = [x, y]; marcando = { x, y, w: 1, h: 1 }; render();
  }
  function selMove(e) {
    const [x, y] = pos(e);
    tela.style.cursor = naAlca(e) ? 'nwse-resize' : (dentro(x, y) ? 'move' : 'default');
    if (selModo === 'marcar') { const cxx = Math.max(0, Math.min(W - 1, x)), cyy = Math.max(0, Math.min(H - 1, y)); marcando = { x: Math.min(selArr[0], cxx), y: Math.min(selArr[1], cyy), w: Math.abs(cxx - selArr[0]) + 1, h: Math.abs(cyy - selArr[1]) + 1 }; render(); }
    else if (selModo === 'mover') { sel.x = x - selDe[0]; sel.y = y - selDe[1]; render(); }
    else if (selModo === 'tam') { const prop = e.shiftKey; let w = Math.max(1, selDe[0] + x - selDe[2]), h = Math.max(1, selDe[1] + y - selDe[3]); if (prop) { const f = Math.max(w / selDe[0], h / selDe[1]); w = Math.round(selDe[0] * f); h = Math.round(selDe[1] * f); } sel.w = w; sel.h = h; render(); }
  }
  function selUp() {
    if (selModo === 'marcar' && marcando) { const r = marcando; marcando = null; levantar(r.x, r.y, r.w, r.h); }
    else if (selModo) alterado = true;
    selModo = ''; render();
  }
  function levantar(x, y, w, h) {
    guardar();
    off.width = W; off.height = H; ox.putImageData(img(), 0, 0);
    sel = { x, y, w, h, img: ox.getImageData(x, y, w, h) };
    const d = img().data; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = (j * W + i) * 4; d[k] = d[k + 1] = d[k + 2] = d[k + 3] = 0; }
    tudoSemSel();
  }
  function fixarSel() {
    if (!sel) return;
    off.width = W; off.height = H; ox.clearRect(0, 0, W, H); ox.putImageData(img(), 0, 0); ox.imageSmoothingEnabled = false;
    ox.drawImage(selCanvas(), sel.x, sel.y, sel.w, sel.h);
    quadros[qAtual][cAtual] = ox.getImageData(0, 0, W, H); sel = null; alterado = true; tudoSemSel();
  }
  function escalar(f) { sel.w = Math.max(1, Math.round(sel.w * f)); sel.h = Math.max(1, Math.round(sel.h * f)); alterado = true; render(); }
  function transformar(fn) {
    const c = document.createElement('canvas'), s0 = selCanvas(), giro = fn === 'girar';
    c.width = giro ? s0.height : s0.width; c.height = giro ? s0.width : s0.height; const k = c.getContext('2d'); k.imageSmoothingEnabled = false;
    if (fn === 'espH') { k.translate(c.width, 0); k.scale(-1, 1); } else if (fn === 'espV') { k.translate(0, c.height); k.scale(1, -1); } else { k.translate(c.width, 0); k.rotate(Math.PI / 2); }
    k.drawImage(s0, 0, 0); sel.img = k.getImageData(0, 0, c.width, c.height); if (giro) [sel.w, sel.h] = [sel.h, sel.w]; alterado = true; render();
  }
  function selAcao(a) {
    if (a === 'colar') { if (!prancheta) return aviso('Copie uma parte antes.'); if (sel) fixarSel(); guardar(); sel = { x: prancheta.x, y: prancheta.y, w: prancheta.w, h: prancheta.h, img: new ImageData(new Uint8ClampedArray(prancheta.img.data), prancheta.img.width, prancheta.img.height) }; ferramenta('sel'); alterado = true; render(); return; }
    if (!sel) return;
    if (a === 'copiar' || a === 'recortar') { prancheta = { ...sel, img: new ImageData(new Uint8ClampedArray(sel.img.data), sel.img.width, sel.img.height) }; aviso(a === 'copiar' ? 'Parte copiada.' : 'Parte recortada.'); }
    if (a === 'recortar' || a === 'apagar') { sel = null; alterado = true; tudoSemSel(); }
    if (a === 'duplicar') { const c = { ...sel, img: new ImageData(new Uint8ClampedArray(sel.img.data), sel.img.width, sel.img.height) }; fixarSel(); guardar(); sel = { ...c, x: c.x + 2, y: c.y + 2 }; alterado = true; render(); }
    if (a === 'maior') escalar(2); if (a === 'menor') escalar(.5);
    if (a === 'girar' || a === 'espH' || a === 'espV') transformar(a);
    if (a === 'ok') fixarSel();
  }
  document.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => selAcao(b.dataset.s));
  function selTecla(e, k) {
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && k === 'v') { selAcao('colar'); return true; }
    if (!sel) return false;
    if (ctrl && k === 'c') { selAcao('copiar'); return true; }
    if (ctrl && k === 'x') { selAcao('recortar'); return true; }
    if (ctrl && k === 'd') { selAcao('duplicar'); return true; }
    if (k === 'delete' || k === 'backspace') { selAcao('apagar'); return true; }
    if (k === 'enter') { selAcao('ok'); return true; }
    if (k === 'escape') { fixarSel(); return true; }
    if (k === '+' || k === '=') { selAcao('maior'); return true; }
    if (k === '-') { selAcao('menor'); return true; }
    const mv = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (mv) { sel.x += mv[0] * (e.shiftKey ? 4 : 1); sel.y += mv[1] * (e.shiftKey ? 4 : 1); alterado = true; render(); return true; }
    return false;
  }
  function ferramenta(f) { const b = document.querySelector('[data-f="' + f + '"]'); ferr = f; document.querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('on', x === b)); tela.style.cursor = f === 'sel' ? 'default' : 'none'; }

  /* ---------- texto: clique, digite e Enter. Pixelado = cada pixel fica cheio ou vazio; suave = mantém a borda translúcida ---------- */
  let textoEm = null;
  function abrirTexto(e) {
    fixarTexto();
    const c = $('txtCampo'), r = $('palco').getBoundingClientRect(), p = $('palco');
    textoEm = pos(e); c.value = ''; c.style.display = 'block';
    c.style.left = (e.clientX - r.left + p.scrollLeft) + 'px'; c.style.top = (e.clientY - r.top + p.scrollTop - 30) + 'px';
    setTimeout(() => c.focus(), 0);
  }
  function fecharTexto() { $('txtCampo').style.display = 'none'; textoEm = null; }
  function fixarTexto() {
    const c = $('txtCampo'); if (!textoEm || c.style.display === 'none') return;
    const v = c.value, [x, y] = textoEm; fecharTexto();
    if (!v.trim()) return;
    const tam = Math.max(4, Math.min(64, +$('txtTam').value || 8)), pix = $('txtPixel').checked, rgb = hexRgba(cor);
    const t = document.createElement('canvas'); t.width = W; t.height = H; const tc = t.getContext('2d', { willReadFrequently: true });
    const bl = Math.max(1, +$('txtBloco').value || 1);
    if (bl === 1) { tc.font = tam + 'px ' + $('txtFonte').value; tc.textBaseline = 'top'; tc.fillStyle = '#000'; tc.fillText(v, x, y); }
    else {
      /* desenha pequeno e amplia sem suavizar: cada pixel da letra vira um bloco bl×bl */
      const p = document.createElement('canvas'); p.width = Math.ceil(W / bl) + 1; p.height = Math.ceil(H / bl) + 1;
      const pc = p.getContext('2d'); pc.font = tam + 'px ' + $('txtFonte').value; pc.textBaseline = 'top'; pc.fillStyle = '#000'; pc.fillText(v, 0, 0);
      if (pix) { const q = pc.getImageData(0, 0, p.width, p.height); for (let i = 3; i < q.data.length; i += 4) q.data[i] = q.data[i] >= 110 ? 255 : 0; pc.putImageData(q, 0, 0); }
      tc.imageSmoothingEnabled = false; tc.drawImage(p, x, y, p.width * bl, p.height * bl);
    }
    const a = tc.getImageData(0, 0, W, H).data; guardar(); const d = img().data;
    for (let i = 0; i < W * H; i++) {
      let al = a[i * 4 + 3]; if (pix) al = al >= 110 ? 255 : 0; if (!al) continue;
      const k = i * 4, s = al / 255, da = d[k + 3] / 255, oa = s + da * (1 - s);
      for (let j = 0; j < 3; j++) d[k + j] = Math.round((rgb[j] * s + d[k + j] * da * (1 - s)) / oa);
      d[k + 3] = Math.round(oa * 255);
    }
    tudo();
  }
  $('txtCampo').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); fixarTexto(); } if (e.key === 'Escape') fecharTexto(); });
  $('txtCampo').addEventListener('blur', fixarTexto);

  /* ---------- imagem base ---------- */
  function mostrarBase() { $('baseTirar').hidden = !base.img; $('baseOp').value = Math.round(base.op * 100); $('baseOpTxt').textContent = $('baseOp').value; }
  $('baseEscolher').onclick = () => $('arqBase').click();
  $('baseTirar').onclick = () => { base = { img: null, el: null, op: base.op }; alterado = true; mostrarBase(); render(); };
  $('baseOp').oninput = () => { base.op = +$('baseOp').value / 100; $('baseOpTxt').textContent = $('baseOp').value; alterado = true; render(); };
  const carregar = (src) => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });
  $('arqBase').onchange = async () => {
    const f = $('arqBase').files[0]; if (!f) return; $('arqBase').value = '';
    try {
      const u = URL.createObjectURL(f), im = await carregar(u); URL.revokeObjectURL(u);
      const s = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      base.img = c.toDataURL('image/webp', .8); base.el = await carregar(base.img); alterado = true; mostrarBase(); render();
    } catch (e) { aviso('Não deu para abrir essa imagem.'); }
  };

  /* ---------- camadas ---------- */
  function listaCamadas() {
    const el = $('camadas'); el.innerHTML = '';
    camadas.map((c, i) => [c, i]).reverse().forEach(([c, i]) => {
      const d = document.createElement('div'); d.className = 'camada' + (i === cAtual ? ' on' : '');
      d.innerHTML = '<button type="button" title="Mostrar/esconder">' + (c.visivel ? '👁' : '◌') + '</button><input type="text" maxlength="30"><button type="button" title="Subir">↑</button><button type="button" title="Descer">↓</button><button type="button" title="Apagar">✕</button>';
      const [olho, nome, sobe, desce, apaga] = d.children;
      nome.value = c.nome; nome.oninput = () => { c.nome = nome.value; alterado = true; };
      d.onclick = (e) => { if (e.target === d || e.target === nome) { cAtual = i; listaCamadas(); } };
      olho.onclick = () => { c.visivel = !c.visivel; alterado = true; tudo(); };
      sobe.onclick = () => mover(i, i + 1); desce.onclick = () => mover(i, i - 1);
      apaga.onclick = () => { if (camadas.length === 1) return aviso('Precisa de pelo menos uma camada.'); if (!confirm('Apagar a camada “' + c.nome + '” em todos os quadros?')) return; camadas.splice(i, 1); quadros.forEach((q) => q.splice(i, 1)); cAtual = Math.min(cAtual, camadas.length - 1); hist = []; futuro = []; alterado = true; tudo(); };
      el.appendChild(d);
    });
  }
  function mover(i, j) {
    if (j < 0 || j >= camadas.length) return;
    [camadas[i], camadas[j]] = [camadas[j], camadas[i]]; quadros.forEach((q) => { [q[i], q[j]] = [q[j], q[i]]; });
    if (cAtual === i) cAtual = j; else if (cAtual === j) cAtual = i; hist = []; futuro = []; alterado = true; tudo();
  }
  $('addCamada').onclick = () => { camadas.push({ nome: 'Camada ' + (camadas.length + 1), visivel: true, opac: 1 }); quadros.forEach((q) => q.push(new ImageData(W, H))); cAtual = camadas.length - 1; alterado = true; tudo(); };
  $('opac').onclick = () => { const v = prompt('Opacidade da camada (0 a 100)', Math.round(camadas[cAtual].opac * 100)); if (v === null) return; camadas[cAtual].opac = Math.max(0, Math.min(100, +v || 0)) / 100; alterado = true; tudo(); };

  /* ---------- quadros e animação ---------- */
  function miniaturas() {
    const el = $('quadros'); el.innerHTML = '';
    quadros.forEach((_, qi) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.className = qi === qAtual ? 'on' : ''; c.title = 'Quadro ' + (qi + 1);
      compor(qi, c, c.getContext('2d'), 1, false); c.onclick = () => irQuadro(qi); el.appendChild(c);
    });
  }
  function irQuadro(q) { if (q < 0 || q >= quadros.length) return; qAtual = q; tudo(); }
  $('addQuadro').onclick = () => { quadros.splice(qAtual + 1, 0, camadas.map(() => new ImageData(W, H))); qAtual++; alterado = true; tudo(); };
  $('dupQuadro').onclick = () => { quadros.splice(qAtual + 1, 0, quadros[qAtual].map((d) => new ImageData(new Uint8ClampedArray(d.data), W, H))); qAtual++; alterado = true; tudo(); };
  $('delQuadro').onclick = () => { if (quadros.length === 1) return aviso('Precisa de pelo menos um quadro.'); quadros.splice(qAtual, 1); qAtual = Math.max(0, qAtual - 1); hist = []; futuro = []; alterado = true; tudo(); };
  const previa = $('previa'), pcx = previa.getContext('2d');
  function desenharPrevia(q) { previa.width = W; previa.height = H; compor(q, previa, pcx, 1, false); }
  let tocando = 0, pq = 0;
  $('tocar').onclick = () => {
    if (tocando) { clearInterval(tocando); tocando = 0; $('tocar').textContent = '▶'; desenharPrevia(qAtual); return; }
    $('tocar').textContent = '⏸';
    tocando = setInterval(() => { pq = (pq + 1) % quadros.length; desenharPrevia(pq); }, 1000 / Math.max(1, +$('fps').value || 8));
  };
  $('fps').onchange = () => { alterado = true; if (tocando) { $('tocar').click(); $('tocar').click(); } };

  /* ---------- tamanho, zoom ---------- */
  function ajustarZoom() { const p = $('palco'); zoom = Math.max(2, Math.min(40, Math.floor(Math.min((p.clientWidth - 40) / W, (p.clientHeight - 40) / H)))); $('zoom').value = zoom; }
  $('zoom').oninput = () => { zoom = +$('zoom').value; render(); };
  $('grade').onchange = render; $('cebola').onchange = render;
  $('redim').onclick = () => {
    const nw = Math.max(4, Math.min(256, +$('larg').value || 32)), nh = Math.max(4, Math.min(256, +$('alt').value || 32));
    if (nw === W && nh === H) return;
    quadros = quadros.map((q) => q.map((d) => { off.width = W; off.height = H; ox.putImageData(d, 0, 0); const n = document.createElement('canvas'); n.width = nw; n.height = nh; const nx = n.getContext('2d'); nx.drawImage(off, 0, 0); return nx.getImageData(0, 0, nw, nh); }));
    W = nw; H = nh; hist = []; futuro = []; alterado = true; ajustarZoom(); tudo();
  };
  function tudoSemSel() { $('larg').value = W; $('alt').value = H; render(); miniaturas(); desenharPrevia(qAtual); }
  function tudo() { if (sel && !selModo) { const s = sel; sel = null; if (quadros[qAtual] && quadros[qAtual][cAtual]) { sel = s; fixarSel(); } } $('larg').value = W; $('alt').value = H; render(); listaCamadas(); miniaturas(); desenharPrevia(qAtual); }

  /* ---------- exportar ---------- */
  function baixar(canvas, nome) { canvas.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }); }
  const nomeArq = () => ($('titulo').value.trim() || 'pixel').replace(/[^\w\- ]+/g, '').slice(0, 40) || 'pixel';
  $('expPng').onclick = () => { const e = Math.max(1, Math.round(512 / Math.max(W, H))), c = document.createElement('canvas'); c.width = W * e; c.height = H * e; compor(qAtual, c, c.getContext('2d'), e, false); baixar(c, nomeArq() + '.png'); };
  $('expFolha').onclick = () => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W * quadros.length; c.height = H; quadros.forEach((_, qi) => { const t = document.createElement('canvas'); t.width = W; t.height = H; compor(qi, t, t.getContext('2d'), 1, false); x.drawImage(t, qi * W, 0); }); baixar(c, nomeArq() + '-folha-' + quadros.length + 'x' + W + 'x' + H + '.png'); };

  /* ---------- salvar e abrir (cada camada de cada quadro vira um PNG) ---------- */
  const paraPng = (d) => { off.width = W; off.height = H; ox.clearRect(0, 0, W, H); ox.putImageData(d, 0, 0); return off.toDataURL('image/png'); };
  const dePng = (url) => new Promise((ok) => { const im = new Image(); im.onload = () => { off.width = W; off.height = H; ox.clearRect(0, 0, W, H); ox.drawImage(im, 0, 0); ok(ox.getImageData(0, 0, W, H)); }; im.onerror = () => ok(new ImageData(W, H)); im.src = url; });
  async function listar() {
    try {
      const l = await api(URL_DOCS); const s = $('lista');
      s.innerHTML = '<option value="">Meus desenhos…</option>' + l.map((d) => '<option value="' + d.id + '">' + String(d.titulo).replace(/[<>&"]/g, '') + '</option>').join('');
      s.value = atual ? String(atual) : '';
    } catch (e) { /* lista vazia */ }
  }
  function avisarCartao() { if (window.parent === window) return; const b = new URL(location.href).searchParams.get('bloco'); if (b) window.parent.postMessage({ wfPlugin: 'pixel', bloco: b, projeto: atual }, location.origin); }
  let salvando = false, tAuto = 0;
  function comSel() { off.width = W; off.height = H; ox.clearRect(0, 0, W, H); ox.putImageData(img(), 0, 0); ox.imageSmoothingEnabled = false; ox.drawImage(selCanvas(), sel.x, sel.y, sel.w, sel.h); return ox.getImageData(0, 0, W, H); }
  // a seleção que ainda está flutuando entra no arquivo salvo sem ser fixada na tela
  function dadosAtuais() { const fixa = sel ? comSel() : null; return { w: W, h: H, fps: +$('fps').value || 8, camadas, base: base.img ? { img: base.img, op: base.op } : null, quadros: quadros.map((q, qi) => q.map((d, ci) => paraPng(fixa && qi === qAtual && ci === cAtual ? fixa : d))) }; }
  async function salvar(silencioso, manter) {
    if (salvando) return; salvando = true; $('salvo').textContent = 'Salvando…';
    try {
      const corpo = JSON.stringify({ id: atual, titulo: $('titulo').value || 'Desenho', resumo: W + '×' + H + ', ' + quadros.length + ' quadro(s)', dados: dadosAtuais() });
      alterado = false;
      if (manter && corpo.length < 60000) { fetch(URL_DOCS, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF }, body: corpo }); return; }
      const novo = !atual, r = await api(URL_DOCS, { method: 'POST', body: corpo });
      atual = r.id; if (document.activeElement !== $('titulo')) $('titulo').value = r.titulo; $('excluir').hidden = false;
      $('salvo').textContent = 'Salvo ✓'; if (!silencioso) aviso('Desenho salvo.'); if (novo || !silencioso) listar(); avisarCartao();
    } catch (e) { alterado = true; $('salvo').textContent = 'Não salvou'; aviso(e.message); } finally { salvando = false; }
  }
  // salva sozinho: 2 s depois da última mudança e ao sair da aba ou fechar
  setInterval(() => { if (alterado && !inicio && !selModo && !salvando && Date.now() - (window.__pxUlt || 0) > 1500) salvar(true); }, 1000);
  document.addEventListener('pointerup', () => { window.__pxUlt = Date.now(); }, true);
  document.addEventListener('keyup', () => { window.__pxUlt = Date.now(); }, true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && alterado) salvar(true); });
  window.addEventListener('pagehide', () => { if (alterado) salvar(true, true); });
  async function abrir(id) {
    if (alterado) await salvar(true);
    try {
      const d = await api(URL_DOCS + '/' + id), x = d.dados;
      W = x.w; H = x.h; camadas = x.camadas; $('fps').value = x.fps || 8;
      base = { img: x.base?.img || null, el: x.base?.img ? await carregar(x.base.img).catch(() => null) : null, op: x.base?.op ?? .4 }; mostrarBase();
      quadros = []; for (const q of x.quadros) { const l = []; for (const u of q) l.push(await dePng(u)); quadros.push(l); }
      atual = d.id; $('titulo').value = d.titulo; qAtual = 0; cAtual = camadas.length - 1; hist = []; futuro = []; alterado = false; $('excluir').hidden = false;
      ajustarZoom(); tudo(); listar(); avisarCartao();
    } catch (e) { aviso(e.message); }
  }
  $('salvar').onclick = () => salvar(false);
  $('titulo').addEventListener('input', () => { alterado = true; window.__pxUlt = Date.now(); });
  $('lista').onchange = () => $('lista').value && abrir(+$('lista').value);
  $('novo').onclick = async () => {
    if (alterado) await salvar(true);
    sel = null;
    W = H = 32; camadas = [{ nome: 'Camada 1', visivel: true, opac: 1 }]; quadros = [[new ImageData(W, H)]]; qAtual = cAtual = 0;
    base = { img: null, el: null, op: .4 }; mostrarBase(); fecharTexto();
    atual = null; $('titulo').value = ''; hist = []; futuro = []; alterado = false; $('excluir').hidden = true; ajustarZoom(); tudo(); listar();
  };
  $('excluir').onclick = async () => { if (!atual || !confirm('Excluir este desenho? Não dá para desfazer.')) return; await api(URL_DOCS + '/' + atual, { method: 'DELETE' }); alterado = false; $('novo').click(); aviso('Desenho excluído.'); };
  window.addEventListener('resize', () => { ajustarZoom(); render(); });

  escolherCor(cor); ajustarZoom(); tudo(); listar();
  const inicial = new URL(location.href).searchParams.get('projeto') || @json($docInicial);
  if (inicial) abrir(+inicial);
  // o endereço acompanha o documento aberto (atalhos e "abrir em outra aba" levam direto a ele)
  setInterval(() => { try { const u = new URL(location.href); if (atual && u.searchParams.get('doc') !== String(atual)) { u.searchParams.set('doc', atual); history.replaceState(history.state, '', u); } } catch (e) { /* ok */ } }, 1000);
})();
</script>
</body>
</html>
