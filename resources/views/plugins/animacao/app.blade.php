{{-- Plugin "Animação": estúdio de animação quadro a quadro no estilo FlipaClip. Pincel, lápis, marca-texto, borracha,
     balde, laço (mover, escalar, copiar, apagar), formas, texto e conta-gotas; camadas; papel-cebola; linha do tempo;
     fundo em cor ou imagem; imagem base (referência para decalcar, com opacidade, não sai na exportação); áudio; exportação em vídeo (MP4/WebM), GIF, PNG e folha de sprites.
     O projeto é guardado como documento do plugin (DocumentosController, plugin "animacao"): cada camada de cada quadro
     vira uma imagem WebP (data URL). Salva sozinho. --}}
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<meta name="robots" content="noindex">
<title>Animação · Work Flower</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  :root { --fundo:#101114; --painel:#18191e; --linha:#2b2d35; --tinta:#eceef2; --tinta2:#959aa6; --cor:#f43f5e; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: var(--fundo); color: var(--tinta); font: 14px 'DM Sans', system-ui, sans-serif; overflow: hidden; }
  body { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; }
  button, input, select { font: inherit; color: inherit; }
  .btn { background: var(--painel); border: 1px solid var(--linha); border-radius: .5rem; padding: .3rem .55rem; cursor: pointer; white-space: nowrap; }
  .btn:hover { border-color: var(--cor); } .btn.on { background: var(--cor); border-color: var(--cor); color: #fff; }
  .btn:disabled { opacity: .45; cursor: default; }
  .campo { background: var(--painel); border: 1px solid var(--linha); border-radius: .5rem; padding: .28rem .45rem; }
  .pequeno { font-size: .76rem; color: var(--tinta2); }
  header { display: flex; flex-wrap: wrap; gap: .3rem; align-items: center; padding: .4rem .55rem; border-bottom: 1px solid var(--linha); }
  header .sep { width: 1px; height: 1.4rem; background: var(--linha); margin: 0 .1rem; }
  main { display: grid; grid-template-columns: 3.3rem minmax(0, 1fr) 15rem; min-height: 0; }
  @media (max-width: 820px) { main { grid-template-columns: 3rem 1fr; } aside.dir { display: none; } }
  .ferr { display: flex; flex-direction: column; gap: .28rem; padding: .4rem; border-right: 1px solid var(--linha); overflow: auto; }
  .ferr .btn { padding: .38rem 0; font-size: 1.05rem; }
  #palco { position: relative; overflow: hidden; background: repeating-conic-gradient(#17181c 0 25%, #121316 0 50%) 0 0 / 24px 24px; touch-action: none; }
  #vista { position: absolute; left: 0; top: 0; transform-origin: 0 0; box-shadow: 0 0 0 1px #3a3d47, 0 14px 50px #000a; }
  #vista canvas { position: absolute; left: 0; top: 0; }
  #sobre { cursor: none; }
  aside.dir { border-left: 1px solid var(--linha); padding: .55rem; overflow: auto; }
  aside h3 { margin: .2rem 0 .4rem; font-size: .68rem; text-transform: uppercase; letter-spacing: .08em; color: var(--tinta2); }
  aside label { display: block; font-size: .76rem; color: var(--tinta2); margin: .3rem 0 .12rem; }
  aside input[type=range] { width: 100%; accent-color: var(--cor); }
  .cores { display: grid; grid-template-columns: repeat(8, 1fr); gap: .2rem; margin-bottom: .35rem; }
  .cores button { aspect-ratio: 1; border-radius: 50%; border: 2px solid #0006; cursor: pointer; padding: 0; }
  .cores button.on { outline: 2px solid #fff; }
  .camada { display: grid; grid-template-columns: 1.4rem 2.6rem 1fr 1.4rem; gap: .3rem; align-items: center; padding: .25rem; border-radius: .45rem; border: 1px solid transparent; cursor: pointer; }
  .camada.on { border-color: var(--cor); background: #f43f5e14; }
  .camada canvas { width: 2.6rem; height: auto; background: #fff1; border-radius: .2rem; }
  .camada input[type=text] { width: 100%; background: transparent; border: 0; padding: 0; font-size: .82rem; }
  .camada button { background: none; border: 0; cursor: pointer; padding: 0; font-size: .9rem; }
  footer { border-top: 1px solid var(--linha); padding: .35rem .5rem; display: grid; grid-template-columns: auto 1fr; gap: .5rem; align-items: center; }
  .controles { display: flex; gap: .25rem; align-items: center; flex-wrap: wrap; max-width: 30rem; }
  #linha { display: flex; gap: .3rem; overflow-x: auto; padding: .2rem .1rem .35rem; }
  .quadro { flex: none; position: relative; border: 2px solid var(--linha); border-radius: .4rem; cursor: pointer; background: #fff; }
  .quadro.on { border-color: var(--cor); }
  .quadro canvas { display: block; height: 54px; width: auto; border-radius: .2rem; }
  .quadro span { position: absolute; left: 3px; top: 1px; font-size: .65rem; color: #111; background: #fffc; border-radius: 3px; padding: 0 3px; }
  .quadro.mais { background: var(--painel); display: grid; place-items: center; width: 54px; color: var(--tinta2); font-size: 1.4rem; }
  #selBarra { position: absolute; top: .5rem; left: 50%; transform: translateX(-50%); display: flex; gap: .25rem; flex-wrap: wrap; background: #18191eee; border: 1px solid var(--linha); border-radius: .6rem; padding: .3rem; z-index: 3; }
  #selBarra[hidden] { display: none; } #selBarra .btn { font-size: .8rem; padding: .2rem .45rem; }
  #aviso { position: fixed; bottom: 6rem; left: 50%; transform: translateX(-50%); background: var(--painel); border: 1px solid var(--linha); padding: .45rem .9rem; border-radius: .6rem; opacity: 0; transition: opacity .2s; pointer-events: none; z-index: 9; }
  #aviso.ver { opacity: 1; }
  #lista button { display: block; width: 100%; text-align: left; background: none; border: 0; padding: .26rem .35rem; border-radius: .35rem; cursor: pointer; color: var(--tinta2); font-size: .84rem; }
  #lista button:hover, #lista button.on { background: var(--painel); color: var(--tinta); }
  dialog { background: var(--painel); color: var(--tinta); border: 1px solid var(--linha); border-radius: .8rem; padding: 1rem; width: min(26rem, 92vw); }
  dialog::backdrop { background: #0009; }
  dialog .linhaB { display: flex; gap: .4rem; flex-wrap: wrap; margin-top: .6rem; }
  #texto { position: absolute; z-index: 4; display: none; background: #000a; color: #fff; border: 1px dashed var(--cor); min-width: 6rem; padding: .1rem .2rem; font: 32px 'DM Sans'; }
  body.cartao aside.dir { display: none; } body.cartao main { grid-template-columns: 3rem 1fr; }
  /* celular em pé: ferramentas numa faixa no topo, tela no meio e o painel embaixo (rolando) */
  @media (max-width: 560px) and (orientation: portrait) {
    main { grid-template-columns: minmax(0, 1fr) !important; grid-template-rows: auto minmax(0, 1fr) auto; }
    .ferr { flex-direction: row; overflow-x: auto; overflow-y: hidden; border-right: 0; border-bottom: 1px solid var(--linha); scrollbar-width: none; }
    .ferr .btn { flex: 0 0 auto; min-width: 2.4rem; padding: .3rem .45rem; }
    aside.dir { display: block !important; border-left: 0; border-top: 1px solid var(--linha); max-height: 34vh; padding: .5rem; }
    aside.dir section:last-child { display: block; }
    body.cartao aside.dir { display: none !important; }
  }
</style>
</head>
<body class="{{ request()->boolean('cartao') ? 'cartao' : '' }}">
<header>
  <input class="campo" id="titulo" placeholder="Nome da animação" maxlength="120" style="width:11rem">
  <select class="campo" id="lista2" title="Abrir outra animação"><option value="">Minhas animações…</option></select>
  <button class="btn" id="novo" type="button">Nova</button>
  <span class="sep"></span>
  <button class="btn" id="desfazer" type="button" title="Ctrl+Z">↶</button>
  <button class="btn" id="refazer" type="button" title="Ctrl+Y">↷</button>
  <span class="sep"></span>
  <button class="btn on" id="cebola" type="button" title="Papel-cebola: mostra o quadro anterior e o próximo">🧅 Cebola</button>
  <select class="campo" id="cebolaN" title="Quantos quadros antes e depois"><option value="1">1</option><option value="2">2</option><option value="3">3</option></select>
  <button class="btn" id="fundoBt" type="button" title="Cor ou imagem de fundo">Fundo</button>
  <button class="btn" id="baseBt" type="button" title="Imagem base: uma referência para desenhar por cima, com opacidade ajustável (não sai na exportação)">Imagem base</button>
  <span class="sep"></span>
  <button class="btn" id="audioBt" type="button" title="Põe uma música ou áudio que toca junto com a animação">♪ Áudio</button>
  <button class="btn" id="exportar" type="button">Exportar</button>
  <button class="btn" id="salvar" type="button" style="background:var(--cor);color:#fff;border-color:var(--cor)">Salvar</button>
  <span class="pequeno" id="salvo"></span>
</header>
<main>
  <div class="ferr" id="ferr">
    <button class="btn on" data-f="pincel" title="Pincel (B): traço macio, sente a pressão da caneta">🖌</button>
    <button class="btn" data-f="lapis" title="Lápis (P): traço fino e firme">✏️</button>
    <button class="btn" data-f="marca" title="Marca-texto (H): translúcido">🖍</button>
    <button class="btn" data-f="borracha" title="Borracha (E)">⌫</button>
    <button class="btn" data-f="borrar" title="Borrar (U): desfoca onde você passar (o tamanho define a área)">🌫</button>
    <button class="btn" data-f="balde" title="Balde (G): pinta a área">🪣</button>
    <button class="btn" data-f="laco" title="Laço (L): contorne para selecionar; depois mova, aumente, copie ou apague">➰</button>
    <button class="btn" data-f="linha" title="Linha (Shift: ângulos de 15°)">／</button>
    <button class="btn" data-f="ret" title="Retângulo (Shift: quadrado)">▭</button>
    <button class="btn" data-f="elipse" title="Elipse (Shift: círculo)">◯</button>
    <button class="btn" data-f="texto" title="Texto (T)">T</button>
    <button class="btn" data-f="conta" title="Conta-gotas (I)">💧</button>
    <button class="btn" data-f="mao" title="Mão: mover a vista (ou segure Espaço)">✋</button>
  </div>
  <div id="palco">
    <div id="vista"><canvas id="base"></canvas><canvas id="sobre"></canvas></div>
    <input id="texto" type="text" placeholder="Texto…">
    <div id="selBarra" hidden>
      <button class="btn" data-s="copiar" type="button">Copiar</button><button class="btn" data-s="recortar" type="button">Recortar</button>
      <button class="btn" data-s="colar" type="button">Colar</button><button class="btn" data-s="duplicar" type="button">Duplicar</button>
      <button class="btn" data-s="maior" type="button">+</button><button class="btn" data-s="menor" type="button">−</button>
      <button class="btn" data-s="girar" type="button">⟳</button><button class="btn" data-s="espH" type="button">⇋</button>
      <button class="btn" data-s="apagar" type="button">Apagar</button><button class="btn" data-s="ok" type="button">OK</button>
    </div>
  </div>
  <aside class="dir">
    <h3>Cor</h3>
    <div class="cores" id="cores"></div>
    <input type="color" id="cor" value="#111111" style="width:100%;height:2rem;border:0;background:none">
    <label>Tamanho <span id="tamTxt">8</span> px</label><input type="range" id="tam" min="1" max="120" value="8">
    <label>Opacidade <span id="opTxt">100</span>%</label><input type="range" id="op" min="5" max="100" value="100">
    <label>Tipo de pincel</label>
    <select id="tipoPincel" class="campo" style="width:100%">
      <option value="macio">Macio (pressão)</option><option value="nanquim">Caneta nanquim (velocidade)</option>
      <option value="caligrafia">Caligrafia (ponta chata)</option><option value="aerografo">Aerógrafo (spray)</option>
      <option value="giz">Giz / carvão (textura)</option><option value="aquarela">Aquarela (manchas suaves)</option>
    </select>
    <label>Suavizar traço</label><input type="range" id="suave" min="0" max="10" value="4">
    <label><input type="checkbox" id="preencher"> Preencher formas</label>
    <label>Texto (T): fonte</label>
    <select id="txtFonte" class="campo" style="width:100%">
      <option value="'DM Sans', sans-serif">Sem serifa</option><option value="Georgia, serif">Com serifa</option>
      <option value="'Courier New', monospace">Máquina de escrever</option><option value="'Comic Sans MS', 'Comic Neue', cursive">Quadrinhos</option>
    </select>
    <label><input type="checkbox" id="txtPixel"> Texto pixelado</label>
    <h3 style="margin-top:.8rem;display:flex;justify-content:space-between">Camadas <span><button class="btn" id="camMais" type="button" style="padding:.05rem .4rem">+</button></span></h3>
    <div id="camadas"></div>
    <label>Modo da camada (iluminação)</label>
    <select id="camModo" class="campo" style="width:100%">
      <option value="normal">Normal</option><option value="screen">Luz (clarear)</option><option value="lighter">Luz forte (somar)</option>
      <option value="brilho">Brilho (luz que irradia)</option><option value="multiply">Sombra (multiplicar)</option>
      <option value="overlay">Sobrepor (contraste)</option><option value="color-dodge">Cor brilhante</option>
    </select>
    <label>Opacidade da camada</label><input type="range" id="camOp" min="0" max="100" value="100">
    <div style="display:flex;gap:.25rem;margin-top:.3rem;flex-wrap:wrap"><button class="btn" id="camCima" type="button" title="Subir camada">↑</button><button class="btn" id="camBaixo" type="button" title="Descer camada">↓</button><button class="btn" id="camJuntar" type="button" title="Juntar com a de baixo">Juntar</button><button class="btn" id="camApagar" type="button" title="Apagar camada">Apagar</button></div>
    <h3 style="margin-top:.8rem">Projeto</h3>
    <div class="pequeno" id="info"></div>
    <div id="lista" style="margin-top:.4rem"></div>
    <button class="btn" id="excluir" type="button" hidden style="margin-top:.4rem">Excluir esta animação</button>
  </aside>
</main>
<footer>
  <div class="controles">
    <button class="btn" id="tocar" type="button" title="Tocar / parar (Enter)">▶</button>
    <button class="btn" id="ant" type="button" title="Quadro anterior (,)">⏮</button>
    <button class="btn" id="prox" type="button" title="Próximo quadro (.)">⏭</button>
    <label class="pequeno">FPS <input class="campo" type="number" id="fps" min="1" max="30" value="12" style="width:3.4rem"></label>
    <button class="btn" id="loop" type="button" title="Repetir">🔁</button>
    <span class="sep" style="width:1px;height:1.3rem;background:var(--linha)"></span>
    <button class="btn" id="qNovo" type="button" title="Novo quadro depois deste (N)">+ Quadro</button>
    <button class="btn" id="qDup" type="button" title="Duplicar quadro (D)">Duplicar</button>
    <button class="btn" id="qEsq" type="button" title="Mover para trás">◀</button>
    <button class="btn" id="qDir" type="button" title="Mover para frente">▶</button>
    <button class="btn" id="qApagar" type="button" title="Apagar quadro">🗑</button>
    <span class="pequeno" id="qInfo"></span>
  </div>
  <div id="linha"></div>
</footer>
<input type="file" id="arqAudio" accept="audio/*" hidden>
<input type="file" id="arqFundo" accept="image/*" hidden>
<input type="file" id="arqBase" accept="image/*" hidden>
<dialog id="dlgNovo">
  <h3 style="margin-top:0">Nova animação</h3>
  <label class="pequeno">Formato</label>
  <select class="campo" id="formato" style="width:100%">
    <option value="960x540">Vídeo 16:9 (960 × 540)</option><option value="1280x720">HD 16:9 (1280 × 720)</option>
    <option value="540x960">Vertical 9:16, Reels e TikTok (540 × 960)</option><option value="720x720">Quadrado 1:1 (720 × 720)</option>
    <option value="800x600">4:3 (800 × 600)</option>
  </select>
  <div class="linhaB"><button class="btn" value="nao" id="novoNao" type="button">Cancelar</button><button class="btn on" id="novoOk" type="button">Criar</button></div>
</dialog>
<dialog id="dlgFundo">
  <h3 style="margin-top:0">Fundo</h3>
  <input type="color" id="fundoCor" value="#ffffff" style="width:100%;height:2.2rem;border:0;background:none">
  <div class="linhaB"><button class="btn" id="fundoImg" type="button">Imagem…</button><button class="btn" id="fundoSem" type="button">Transparente</button><button class="btn" id="fundoTirarImg" type="button">Tirar imagem</button><button class="btn on" id="fundoOk" type="button">OK</button></div>
</dialog>
<dialog id="dlgBase">
  <h3 style="margin-top:0">Imagem base</h3>
  <p class="pequeno" style="margin-top:0">Uma imagem para usar de referência: aparece por baixo do desenho, só na tela. Não entra no vídeo, GIF ou PNG.</p>
  <label class="pequeno">Opacidade <span id="baseOpTxt">40</span>%</label><input type="range" id="baseOp" min="5" max="100" value="40" style="width:100%">
  <label class="pequeno"><input type="checkbox" id="baseCima"> Mostrar por cima do desenho</label>
  <div class="linhaB"><button class="btn" id="baseEscolher" type="button">Escolher imagem…</button><button class="btn" id="baseTirar" type="button">Tirar</button><button class="btn on" id="baseOk" type="button">OK</button></div>
</dialog>
<dialog id="dlgAudio">
  <h3 style="margin-top:0">Áudio</h3>
  <p class="pequeno" id="audioNome">Nenhum áudio.</p>
  <label class="pequeno">Começa no quadro</label><input class="campo" type="number" id="audioIni" min="1" value="1" style="width:6rem">
  <label class="pequeno">Volume</label><input type="range" id="audioVol" min="0" max="1" step=".01" value="1" style="width:100%">
  <div class="linhaB"><button class="btn" id="audioEscolher" type="button">Escolher arquivo…</button><button class="btn" id="audioTirar" type="button">Tirar</button><button class="btn on" id="audioOk" type="button">OK</button></div>
  <p class="pequeno">Até 4 MB. Vai junto no vídeo exportado.</p>
</dialog>
<dialog id="dlgExportar">
  <h3 style="margin-top:0">Exportar</h3>
  <div class="linhaB" style="flex-direction:column;align-items:stretch">
    <button class="btn" id="exVideo" type="button">🎬 Vídeo (MP4 ou WebM, com áudio)</button>
    <button class="btn" id="exGif" type="button">🖼 GIF animado</button>
    <button class="btn" id="exPng" type="button">PNG deste quadro</button>
    <button class="btn" id="exFolha" type="button">Folha de sprites (PNG)</button>
  </div>
  <label class="pequeno" style="margin-top:.6rem">Tamanho</label>
  <select class="campo" id="exEscala"><option value="1">100%</option><option value=".5">50%</option><option value="2">200%</option></select>
  <p class="pequeno" id="exProg"></p>
  <div class="linhaB"><button class="btn" id="exFechar" type="button">Fechar</button></div>
</dialog>
<div id="aviso"></div>
<script>
(function () {
  'use strict';
  const URL_DOCS = @json($urlDocs);
  const CSRF = document.querySelector('meta[name=csrf-token]').content;
  const $ = (id) => document.getElementById(id);
  const aviso = (t) => { const a = $('aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), 2400); };
  async function api(url, op = {}) {
    const r = await fetch(url, { credentials: 'same-origin', ...op, headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF, ...(op.headers || {}) } });
    if (r.status === 401 || r.status === 419) { location.reload(); throw new Error('Sessão expirada.'); }
    if (!r.ok) { let m = 'Não deu certo (' + r.status + ').'; try { m = (await r.json()).message || m; } catch (e) {} throw new Error(m); }
    return r.status === 204 ? null : r.json();
  }
  const novaTela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const carregarImg = (src) => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });

  /* ================= projeto ================= */
  // quadros[q].c[cam] = canvas; .url[cam] = data URL em cache (null = mudou e precisa gerar de novo)
  let W = 960, H = 540, camadas = [], quadros = [], q = 0, cam = 0;
  let fundo = { cor: '#ffffff', img: null, imgEl: null }, audio = null; // audio = {nome, url, ini, vol}
  let refImg = { img: null, imgEl: null, op: .4, cima: false }; // imagem base: só na tela, para decalcar
  let atual = null, alterado = false, ultimo = 0, salvando = false;
  function quadroVazio() { return { c: camadas.map(() => novaTela(W, H)), url: camadas.map(() => '') }; }
  function novoProjeto(w, h) {
    W = w; H = h; camadas = [{ nome: 'Camada 1', vis: true, op: 1 }]; quadros = [quadroVazio()]; q = 0; cam = 0;
    fundo = { cor: '#ffffff', img: null, imgEl: null }; refImg = { img: null, imgEl: null, op: .4, cima: false }; $('baseBt').classList.remove('on'); audio = null; hist = []; futuro = []; atual = null; $('titulo').value = '';
    montarTela(); tudo();
  }
  function mudou(qi = q, ci = cam) { alterado = true; ultimo = Date.now(); $('salvo').textContent = ''; if (quadros[qi]) quadros[qi].url[ci] = null; miniDepois(qi); }

  /* ================= tela e vista ================= */
  const base = $('base'), sobre = $('sobre'), bx = base.getContext('2d'), sx = sobre.getContext('2d');
  let zoom = 1, panX = 0, panY = 0;
  function montarTela() { base.width = sobre.width = W; base.height = sobre.height = H; $('vista').style.width = W + 'px'; $('vista').style.height = H + 'px'; ajustarVista(); }
  function ajustarVista() { const r = $('palco').getBoundingClientRect(); zoom = Math.min((r.width - 40) / W, (r.height - 40) / H, 2); panX = (r.width - W * zoom) / 2; panY = (r.height - H * zoom) / 2; aplicarVista(); }
  function aplicarVista() { $('vista').style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`; }
  addEventListener('resize', ajustarVista);
  function pontoDe(e) { const r = sobre.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }

  let tocando = false, cebola = true;
  function compor(ctx, qi, comCebola, semFundo) {
    ctx.clearRect(0, 0, W, H);
    if (!semFundo) { if (fundo.cor) { ctx.fillStyle = fundo.cor; ctx.fillRect(0, 0, W, H); } if (fundo.imgEl) desenharCobrindo(ctx, fundo.imgEl); }
    if (comCebola) {
      const n = +$('cebolaN').value;
      for (let d = n; d >= 1; d--) for (const [k, tom] of [[qi - d, 'rgba(244,63,94,'], [qi + d, 'rgba(34,197,94,']]) {
        if (!quadros[k]) continue;
        const t = novaTela(W, H), tx = t.getContext('2d');
        camadas.forEach((c, i) => { if (c.vis) tx.drawImage(quadros[k].c[i], 0, 0); });
        tx.globalCompositeOperation = 'source-in'; tx.fillStyle = tom + '1)'; tx.fillRect(0, 0, W, H);
        ctx.globalAlpha = .28 / d; ctx.drawImage(t, 0, 0); ctx.globalAlpha = 1;
      }
    }
    if (ctx === bx && !refImg.cima) desenharBase(ctx);
    camadas.forEach((c, i) => { if (!c.vis) return; desenharCamada(ctx, c, quadros[qi].c[i]); });
    if (ctx === bx && refImg.cima) desenharBase(ctx);
  }
  // imagem base (referência): inteira dentro do quadro, com a opacidade escolhida; só aparece na tela de desenho
  function desenharBase(ctx) {
    if (!refImg.imgEl) return;
    const im = refImg.imgEl, s = Math.min(W / im.width, H / im.height), w = im.width * s, h = im.height * s;
    ctx.save(); ctx.globalAlpha = refImg.op; ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); ctx.restore();
  }
  // modos de camada para iluminação: luz, sombra, sobrepor e "brilho" (a camada irradia um halo desfocado)
  function desenharCamada(ctx, c, tela) {
    ctx.save(); ctx.globalAlpha = c.op;
    const m = c.modo || 'normal';
    if (m === 'brilho') {
      ctx.globalCompositeOperation = 'lighter'; ctx.filter = 'blur(' + Math.max(6, Math.round(W / 70)) + 'px)'; ctx.drawImage(tela, 0, 0);
      ctx.filter = 'blur(' + Math.max(2, Math.round(W / 220)) + 'px)'; ctx.drawImage(tela, 0, 0); ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(tela, 0, 0);
    } else { ctx.globalCompositeOperation = m === 'normal' ? 'source-over' : m; ctx.drawImage(tela, 0, 0); }
    ctx.restore();
  }
  function desenharCobrindo(ctx, img) { const s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s; ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); }
  function render() { compor(bx, q, cebola && !tocando); sobreRender(); }

  /* ================= ferramentas ================= */
  let ferr = 'pincel', corAtual = '#111111', traco = null, espaco = false, mouse = null;
  const PALETA = ['#111111', '#ffffff', '#9ca3af', '#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#a16207', '#fde68a', '#bbf7d0', '#bfdbfe', '#fecdd3'];
  PALETA.forEach((c) => { const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.title = c; b.onclick = () => escolherCor(c); $('cores').appendChild(b); });
  function escolherCor(c) { corAtual = c; $('cor').value = c; document.querySelectorAll('#cores button').forEach((b) => b.classList.toggle('on', b.title === c)); }
  $('cor').oninput = () => escolherCor($('cor').value);
  $('tam').oninput = () => { $('tamTxt').textContent = $('tam').value; sobreRender(); }; $('op').oninput = () => $('opTxt').textContent = $('op').value;
  function ferramenta(f) { if (f !== 'laco' && sel) fixarSel(); ferr = f; document.querySelectorAll('[data-f]').forEach((b) => b.classList.toggle('on', b.dataset.f === f)); sobre.style.cursor = f === 'mao' ? 'grab' : (f === 'laco' ? 'default' : 'none'); sobreRender(); }
  document.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => ferramenta(b.dataset.f));
  const ctxCam = () => quadros[q].c[cam].getContext('2d', { willReadFrequently: true });

  let hist = [], futuro = [];
  function guardar() { hist.push({ q: quadros[q], qi: q, ci: cam, d: ctxCam().getImageData(0, 0, W, H) }); if (hist.length > 40) hist.shift(); futuro = []; }
  function voltar(de, para) {
    const s = de.pop(); if (!s) return; if (sel) { sel = null; }
    const qi = quadros.indexOf(s.q); if (qi < 0) return voltar(de, para);
    const cx = s.q.c[s.ci].getContext('2d'); para.push({ ...s, d: cx.getImageData(0, 0, W, H) }); cx.putImageData(s.d, 0, 0);
    q = qi; cam = s.ci; mudou(qi, s.ci); tudo();
  }

  function estiloTraco(ctx, f, pressao) {
    const tam = +$('tam').value, op = +$('op').value / 100;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = f === 'borracha' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = ctx.fillStyle = corAtual;
    if (f === 'pincel') { ctx.lineWidth = Math.max(.5, tam * (0.35 + 0.65 * pressao)); ctx.globalAlpha = op; }
    else if (f === 'lapis') { ctx.lineWidth = Math.max(1, tam * .45); ctx.globalAlpha = op * .9; }
    else if (f === 'marca') { ctx.lineWidth = tam * 2; ctx.globalAlpha = Math.min(op, .35); ctx.lineCap = 'butt'; }
    else if (f === 'borracha') { ctx.lineWidth = tam * 1.5; ctx.globalAlpha = 1; }
    else { ctx.lineWidth = tam; ctx.globalAlpha = op; }
  }
  // o traço é desenhado inteiro numa tela temporária (sem emendas de opacidade) e só no fim vai para a camada
  sobre.addEventListener('pointerdown', (e) => {
    if (tocando) parar();
    sobre.setPointerCapture(e.pointerId);
    const [x, y] = pontoDe(e);
    if (ferr === 'mao' || espaco || e.button === 1) { traco = { pan: true, x0: e.clientX - panX, y0: e.clientY - panY }; return; }
    if (ferr === 'conta') { const t = novaTela(W, H); compor(t.getContext('2d'), q, false); const d = t.getContext('2d').getImageData(x | 0, y | 0, 1, 1).data; escolherCor('#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')); return; }
    if (ferr === 'balde') { guardar(); balde(x | 0, y | 0); mudou(); render(); return; }
    if (ferr === 'texto') { abrirTexto(e, x, y); return; }
    if (ferr === 'laco') { lacoDown(e, x, y); return; }
    if (!camadas[cam].vis) { aviso('Esta camada está escondida.'); return; }
    guardar();
    traco = { pts: [[x, y, e.pressure || .5, performance.now()]], f: ferr, tipo: $('tipoPincel').value, ini: [x, y], tmp: novaTela(W, H) };
  });
  // cursor desenhado na tela: anel do tamanho do pincel (ou mira) em preto e branco, visível em fundo claro e escuro
  sobre.addEventListener('pointerleave', () => { mouse = null; sobreRender(); });
  sobre.addEventListener('pointermove', (e) => {
    mouse = pontoDe(e);
    if (ferr === 'laco' && !traco) return lacoMove(e);
    if (!traco) { sobreRender(); return; }
    if (!traco) return;
    if (traco.pan) { panX = e.clientX - traco.x0; panY = e.clientY - traco.y0; aplicarVista(); return; }
    if (traco.laco) return lacoMove(e);
    const [x, y] = pontoDe(e), ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (['linha', 'ret', 'elipse'].includes(traco.f)) { traco.fim = [x, y, e.shiftKey]; desenharTraco(); return; }
    const k = +$('suave').value / 12;
    for (const c of ev) { const [cx, cy] = pontoDe(c), u = traco.pts[traco.pts.length - 1]; traco.pts.push([u[0] + (cx - u[0]) * (1 - k), u[1] + (cy - u[1]) * (1 - k), c.pressure || .5, c.timeStamp || performance.now()]); }
    desenharTraco(); sobreRender();
  });
  sobre.addEventListener('pointerup', (e) => {
    if (traco && traco.laco) return lacoUp(e);
    if (!traco) return; const t = traco; traco = null;
    if (t.pan) return;
    desenharTraco(t);
    if (t.f === 'borrar') { borrar(t.tmp); mudou(); render(); return; }
    const cx = ctxCam(); cx.save(); if (t.f === 'borracha') cx.globalCompositeOperation = 'destination-out'; cx.drawImage(t.tmp, 0, 0); cx.restore();
    mudou(); render();
  });
  // borrar: a camada desfocada só onde o traço passou (máscara)
  function borrar(mascara) {
    const camT = quadros[q].c[cam], r = Math.max(2, Math.round(+$('tam').value / 3));
    const b = novaTela(W, H), bc = b.getContext('2d'); bc.filter = 'blur(' + r + 'px)'; bc.drawImage(camT, 0, 0); bc.filter = 'none';
    bc.globalCompositeOperation = 'destination-in'; bc.drawImage(mascara, 0, 0);
    const cx = camT.getContext('2d'); cx.save(); cx.globalCompositeOperation = 'destination-out'; cx.drawImage(mascara, 0, 0); cx.restore();
    cx.drawImage(b, 0, 0);
  }
  // pincéis com textura: carimbos ao longo do traço
  function pincelEspecial(c, t) {
    const p = t.pts, tam = +$('tam').value, rnd = (a) => (Math.random() * 2 - 1) * a;
    c.globalAlpha = 1; c.fillStyle = c.strokeStyle = corAtual;
    if (t.tipo === 'nanquim') { // fino quando rápido, grosso quando devagar
      for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), dt = Math.max(1, (p[i][3] || 0) - (p[i - 1][3] || 0)), v = d / dt;
        c.lineWidth = Math.max(.6, tam * Math.min(1.3, 1.2 / (1 + v * 1.6)) * (0.5 + p[i][2])); c.lineCap = 'round'; c.beginPath(); c.moveTo(p[i - 1][0], p[i - 1][1]); c.lineTo(p[i][0], p[i][1]); c.stroke(); }
      return;
    }
    if (t.tipo === 'caligrafia') { // ponta chata a 45°
      const ang = -Math.PI / 4, dx = Math.cos(ang) * tam / 2, dy = Math.sin(ang) * tam / 2;
      for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]]; c.beginPath(); c.moveTo(a[0] - dx, a[1] - dy); c.lineTo(a[0] + dx, a[1] + dy); c.lineTo(b[0] + dx, b[1] + dy); c.lineTo(b[0] - dx, b[1] - dy); c.closePath(); c.fill(); }
      return;
    }
    // carimbos espaçados
    const passo = t.tipo === 'aerografo' ? Math.max(1, tam / 6) : t.tipo === 'aquarela' ? Math.max(2, tam / 3) : Math.max(1, tam / 5);
    let resto = 0;
    const carimbo = (x, y, pr) => {
      if (t.tipo === 'aerografo') { for (let k = 0; k < 14; k++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * tam * (0.6 + pr * .6); c.globalAlpha = .35; c.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.2, 1.2); } }
      else if (t.tipo === 'giz') { for (let k = 0; k < 10; k++) { c.globalAlpha = .25 + Math.random() * .5; const s = .8 + Math.random() * 1.8; c.fillRect(x + rnd(tam / 2), y + rnd(tam / 2), s, s); } }
      else { const g = c.createRadialGradient(x, y, 0, x, y, tam); g.addColorStop(0, corAtual + '22'); g.addColorStop(1, corAtual + '00'); c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(x + rnd(tam * .15), y + rnd(tam * .15), tam * (0.8 + pr * .5), 0, 6.283); c.fill(); c.fillStyle = corAtual; }
    };
    carimbo(p[0][0], p[0][1], p[0][2]);
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let s = passo - resto;
      while (s <= d) { const f = s / d; carimbo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, b[2]); s += passo; }
      resto = d - (s - passo);
    }
  }
  function desenharTraco(t = traco) {
    const c = t.tmp.getContext('2d'); c.clearRect(0, 0, W, H); c.save();
    if (['linha', 'ret', 'elipse'].includes(t.f)) {
      if (!t.fim) { c.restore(); return; }
      estiloTraco(c, 'forma', 1); c.globalCompositeOperation = 'source-over';
      let [x0, y0] = t.ini, [x1, y1, sh] = t.fim;
      if (t.f === 'linha' && sh) { const a = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 12)) * Math.PI / 12, d = Math.hypot(x1 - x0, y1 - y0); x1 = x0 + Math.cos(a) * d; y1 = y0 + Math.sin(a) * d; }
      if (t.f !== 'linha' && sh) { const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); x1 = x0 + Math.sign(x1 - x0) * d; y1 = y0 + Math.sign(y1 - y0) * d; }
      c.beginPath();
      if (t.f === 'linha') { c.moveTo(x0, y0); c.lineTo(x1, y1); }
      else if (t.f === 'ret') c.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      else c.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
      if ($('preencher').checked && t.f !== 'linha') c.fill(); c.stroke();
    } else {
      const p = t.pts; estiloTraco(c, t.f, p[0][2]);
      if (t.f === 'borracha') { c.globalCompositeOperation = 'source-over'; c.strokeStyle = c.fillStyle = '#000'; }
      const a = c.globalAlpha; c.globalAlpha = 1;
      if (p.length === 1) { c.beginPath(); c.arc(p[0][0], p[0][1], c.lineWidth / 2, 0, Math.PI * 2); c.fill(); }
      else if (t.f === 'pincel' && t.tipo && t.tipo !== 'macio') { pincelEspecial(c, t); }
      else if (t.f === 'borrar') { c.globalAlpha = .9; c.strokeStyle = c.fillStyle = '#000'; c.lineWidth = +$('tam').value * 2; c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); c.stroke(); t.alfa = .25; c.restore(); compor(bx, q, cebola); bx.save(); bx.globalAlpha = .25; bx.drawImage(t.tmp, 0, 0); bx.restore(); return; }
      else if (t.f === 'pincel') {
        for (let i = 1; i < p.length; i++) { estiloTraco(c, 'pincel', p[i][2]); c.globalAlpha = 1; c.beginPath(); const m0 = i > 1 ? [(p[i - 2][0] + p[i - 1][0]) / 2, (p[i - 2][1] + p[i - 1][1]) / 2] : p[0]; const m1 = [(p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2]; c.moveTo(m0[0], m0[1]); c.quadraticCurveTo(p[i - 1][0], p[i - 1][1], m1[0], m1[1]); c.stroke(); }
      } else { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); c.lineTo(p[p.length - 1][0], p[p.length - 1][1]); c.stroke(); }
      t.alfa = a;
    }
    c.restore();
    // pré-visualização: a camada atual com o traço por cima
    compor(bx, q, cebola);
    bx.save(); bx.globalAlpha = t.alfa ?? 1;
    if (t.f === 'borracha') { const tmp = novaTela(W, H), tx = tmp.getContext('2d'); tx.drawImage(quadros[q].c[cam], 0, 0); tx.globalCompositeOperation = 'destination-out'; tx.drawImage(t.tmp, 0, 0); compor(bx, q, cebola); bx.restore(); return previaBorracha(tmp); }
    bx.drawImage(t.tmp, 0, 0); bx.restore();
    if (t.alfa !== undefined && t.alfa < 1) { const c2 = t.tmp.getContext('2d'); const d = novaTela(W, H), dx = d.getContext('2d'); dx.globalAlpha = t.alfa; dx.drawImage(t.tmp, 0, 0); c2.clearRect(0, 0, W, H); c2.drawImage(d, 0, 0); t.alfa = 1; }
  }
  function previaBorracha(tmp) { bx.clearRect(0, 0, W, H); if (fundo.cor) { bx.fillStyle = fundo.cor; bx.fillRect(0, 0, W, H); } if (fundo.imgEl) desenharCobrindo(bx, fundo.imgEl); if (!refImg.cima) desenharBase(bx); camadas.forEach((c, i) => { if (c.vis) desenharCamada(bx, c, i === cam ? tmp : quadros[q].c[i]); }); if (refImg.cima) desenharBase(bx); }

  function balde(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    // a cor de referência vem do desenho visível (todas as camadas), a tinta vai para a camada atual
    const ref = novaTela(W, H), rx = ref.getContext('2d'); camadas.forEach((c, i) => { if (c.vis) rx.drawImage(quadros[q].c[i], 0, 0); });
    const r = rx.getImageData(0, 0, W, H).data, cx = ctxCam(), alvo = cx.getImageData(0, 0, W, H), d = alvo.data;
    const k0 = (y * W + x) * 4, R = r[k0], G = r[k0 + 1], B = r[k0 + 2], A = r[k0 + 3], tol = 40;
    const cor = parseInt(corAtual.slice(1), 16), nr = cor >> 16 & 255, ng = cor >> 8 & 255, nb = cor & 255, na = Math.round(255 * +$('op').value / 100);
    const igual = (k) => Math.abs(r[k] - R) + Math.abs(r[k + 1] - G) + Math.abs(r[k + 2] - B) + Math.abs(r[k + 3] - A) <= tol;
    const visto = new Uint8Array(W * H), pilha = [x, y], marcados = [];
    while (pilha.length) {
      const py = pilha.pop(), px0 = pilha.pop(); let i = px0;
      while (i >= 0 && !visto[py * W + i] && igual((py * W + i) * 4)) i--;
      i++; let acima = false, abaixo = false;
      while (i < W && !visto[py * W + i] && igual((py * W + i) * 4)) {
        visto[py * W + i] = 1; marcados.push(py * W + i);
        if (py > 0) { const a = !visto[(py - 1) * W + i] && igual(((py - 1) * W + i) * 4); if (a && !acima) pilha.push(i, py - 1); acima = a; }
        if (py < H - 1) { const b = !visto[(py + 1) * W + i] && igual(((py + 1) * W + i) * 4); if (b && !abaixo) pilha.push(i, py + 1); abaixo = b; }
        i++;
      }
    }
    // cresce 1 px para não deixar fresta clara junto do traço (antisserrilhado)
    const marca = new Uint8Array(W * H); for (const p of marcados) marca[p] = 1;
    for (const p of marcados) for (const v of [p - 1, p + 1, p - W, p + W]) if (v >= 0 && v < W * H) marca[v] = 1;
    for (let p = 0; p < W * H; p++) if (marca[p]) { const k = p * 4; d[k] = nr; d[k + 1] = ng; d[k + 2] = nb; d[k + 3] = Math.max(d[k + 3], na); }
    cx.putImageData(alvo, 0, 0);
  }

  /* texto */
  let textoEm = null;
  function abrirTexto(e, x, y) {
    const t = $('texto'), r = $('palco').getBoundingClientRect();
    textoEm = [x, y]; t.value = ''; t.style.display = 'block'; t.style.left = (e.clientX - r.left) + 'px'; t.style.top = (e.clientY - r.top - 20) + 'px';
    t.style.color = corAtual; t.style.fontSize = Math.max(12, +$('tam').value * 3 * zoom) + 'px'; setTimeout(() => t.focus(), 0);
  }
  function fixarTexto() {
    const t = $('texto'); if (!textoEm || t.style.display === 'none') return; const v = t.value.trim(); t.style.display = 'none';
    if (v) { guardar(); escreverTexto(ctxCam(), v, textoEm[0], textoEm[1] - 4); mudou(); render(); }
    textoEm = null;
  }
  // texto normal (suave) ou pixelado: escrito pequeno, sem suavização, e ampliado em blocos
  function escreverTexto(c, v, x, y) {
    const px = +$('tam').value * 3, fonte = $('txtFonte').value, op = +$('op').value / 100;
    if (!$('txtPixel').checked) { c.save(); c.fillStyle = corAtual; c.globalAlpha = op; c.font = `600 ${px}px ${fonte}`; c.textBaseline = 'top'; c.fillText(v, x, y); c.restore(); return; }
    const bloco = Math.max(2, Math.round(px / 10)), pq = Math.max(5, Math.round(px / bloco));
    const m = novaTela(1, 1).getContext('2d'); m.font = `600 ${pq}px ${fonte}`;
    const t = novaTela(Math.ceil(m.measureText(v).width) + 2, Math.ceil(pq * 1.3) + 2), tc = t.getContext('2d', { willReadFrequently: true });
    tc.font = `600 ${pq}px ${fonte}`; tc.textBaseline = 'top'; tc.fillStyle = corAtual; tc.fillText(v, 1, 1);
    const d = tc.getImageData(0, 0, t.width, t.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] >= 110 ? 255 : 0; tc.putImageData(d, 0, 0);
    c.save(); c.imageSmoothingEnabled = false; c.globalAlpha = op; c.drawImage(t, Math.round(x), Math.round(y), t.width * bloco, t.height * bloco); c.restore();
  }
  $('texto').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') fixarTexto(); if (e.key === 'Escape') { $('texto').style.display = 'none'; textoEm = null; } });
  $('texto').addEventListener('blur', fixarTexto);

  /* ================= laço: selecionar, mover, escalar, copiar ================= */
  let sel = null, prancheta = null; // sel = {img: canvas, x, y, w, h, giro}
  function lacoDown(e, x, y) {
    if (sel) {
      const al = alcaSel(x, y);
      if (al) { traco = { laco: 'tam', w0: sel.w, h0: sel.h, x0: x, y0: y }; return; }
      if (x >= sel.x && y >= sel.y && x <= sel.x + sel.w && y <= sel.y + sel.h) { traco = { laco: 'mover', dx: x - sel.x, dy: y - sel.y }; return; }
      fixarSel();
    }
    traco = { laco: 'marcar', pts: [[x, y]] };
  }
  const alcaSel = (x, y) => sel && Math.abs(x - (sel.x + sel.w)) < 14 / zoom && Math.abs(y - (sel.y + sel.h)) < 14 / zoom;
  function lacoMove(e) {
    const [x, y] = pontoDe(e);
    if (!traco) { sobre.style.cursor = alcaSel(x, y) ? 'nwse-resize' : (sel && x >= sel.x && y >= sel.y && x <= sel.x + sel.w && y <= sel.y + sel.h ? 'move' : 'default'); return; }
    if (traco.laco === 'marcar') traco.pts.push([x, y]);
    else if (traco.laco === 'mover') { sel.x = x - traco.dx; sel.y = y - traco.dy; }
    else if (traco.laco === 'tam') { let w = Math.max(4, traco.w0 + x - traco.x0), h = Math.max(4, traco.h0 + y - traco.y0); if (!e.shiftKey) { const f = Math.max(w / traco.w0, h / traco.h0); w = traco.w0 * f; h = traco.h0 * f; } sel.w = w; sel.h = h; }
    sobreRender();
  }
  function lacoUp() {
    const t = traco; traco = null;
    if (t.laco === 'marcar' && t.pts.length > 3) {
      const xs = t.pts.map((p) => p[0]), ys = t.pts.map((p) => p[1]);
      const x0 = Math.max(0, Math.floor(Math.min(...xs))), y0 = Math.max(0, Math.floor(Math.min(...ys))), x1 = Math.min(W, Math.ceil(Math.max(...xs))), y1 = Math.min(H, Math.ceil(Math.max(...ys)));
      if (x1 - x0 < 2 || y1 - y0 < 2) { sobreRender(); return; }
      guardar();
      const recorte = novaTela(x1 - x0, y1 - y0), rc = recorte.getContext('2d');
      rc.beginPath(); t.pts.forEach(([px, py], i) => i ? rc.lineTo(px - x0, py - y0) : rc.moveTo(px - x0, py - y0)); rc.closePath(); rc.save(); rc.clip(); rc.drawImage(quadros[q].c[cam], -x0, -y0); rc.restore();
      const cx = ctxCam(); cx.save(); cx.beginPath(); t.pts.forEach(([px, py], i) => i ? cx.lineTo(px, py) : cx.moveTo(px, py)); cx.closePath(); cx.clip(); cx.clearRect(x0, y0, x1 - x0, y1 - y0); cx.restore();
      sel = { img: recorte, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      mudou(); render();
    } else if (t.laco !== 'marcar') { mudou(); sobreRender(); }
    else sobreRender();
  }
  function fixarSel() { if (!sel) return; const cx = ctxCam(); cx.drawImage(sel.img, sel.x, sel.y, sel.w, sel.h); sel = null; mudou(); render(); }
  function sobreRender() {
    sx.clearRect(0, 0, W, H); $('selBarra').hidden = !sel;
    if (traco && traco.laco === 'marcar') { sx.save(); sx.setLineDash([6, 4]); sx.strokeStyle = '#f43f5e'; sx.lineWidth = 1.5 / zoom; sx.beginPath(); traco.pts.forEach(([x, y], i) => i ? sx.lineTo(x, y) : sx.moveTo(x, y)); sx.stroke(); sx.restore(); }
    if (sel) { sx.drawImage(sel.img, sel.x, sel.y, sel.w, sel.h); sx.save(); sx.setLineDash([6, 4]); sx.strokeStyle = '#f43f5e'; sx.lineWidth = 1.5 / zoom; sx.strokeRect(sel.x, sel.y, sel.w, sel.h); sx.fillStyle = '#f43f5e'; sx.fillRect(sel.x + sel.w - 6 / zoom, sel.y + sel.h - 6 / zoom, 12 / zoom, 12 / zoom); sx.restore(); }
    desenharCursor();
  }
  // raio do anel = metade da largura real do traço de cada ferramenta (ver estiloTraco)
  function raioCursor() {
    const tam = +$('tam').value;
    return { pincel: tam / 2, lapis: Math.max(1, tam * .45) / 2, marca: tam, borracha: tam * .75, borrar: tam }[ferr];
  }
  function desenharCursor() {
    if (!mouse || ferr === 'mao' || ferr === 'laco' || espaco || (traco && traco.pan)) return;
    const [x, y] = mouse, r = raioCursor(), u = 1 / zoom;
    sx.save(); sx.beginPath();
    if (r !== undefined) { sx.arc(x, y, Math.max(r, 2 * u), 0, Math.PI * 2); sx.moveTo(x - 2 * u, y); sx.lineTo(x + 2 * u, y); sx.moveTo(x, y - 2 * u); sx.lineTo(x, y + 2 * u); }
    else { const m = 9 * u, v = 3 * u; sx.moveTo(x - m, y); sx.lineTo(x - v, y); sx.moveTo(x + v, y); sx.lineTo(x + m, y); sx.moveTo(x, y - m); sx.lineTo(x, y - v); sx.moveTo(x, y + v); sx.lineTo(x, y + m); }
    sx.strokeStyle = '#000'; sx.lineWidth = 3 * u; sx.globalAlpha = .75; sx.stroke();
    sx.strokeStyle = '#fff'; sx.lineWidth = 1.4 * u; sx.globalAlpha = 1; sx.stroke();
    sx.restore();
  }
  function girarSel(espelho) { const s = sel.img, t = espelho ? novaTela(s.width, s.height) : novaTela(s.height, s.width), c = t.getContext('2d'); if (espelho) { c.translate(s.width, 0); c.scale(-1, 1); } else { c.translate(t.width, 0); c.rotate(Math.PI / 2); } c.drawImage(s, 0, 0); sel.img = t; if (!espelho) { const cxm = sel.x + sel.w / 2, cym = sel.y + sel.h / 2; [sel.w, sel.h] = [sel.h, sel.w]; sel.x = cxm - sel.w / 2; sel.y = cym - sel.h / 2; } mudou(); sobreRender(); }
  const copiaSel = () => { const c = novaTela(sel.img.width, sel.img.height); c.getContext('2d').drawImage(sel.img, 0, 0); return { ...sel, img: c }; };
  function selAcao(a) {
    if (a === 'colar') { if (!prancheta) return aviso('Copie uma parte antes.'); if (sel) fixarSel(); guardar(); sel = { ...prancheta, img: prancheta.img }; prancheta = copiaSelDe(prancheta); ferramenta('laco'); mudou(); sobreRender(); return; }
    if (!sel) return;
    if (a === 'copiar' || a === 'recortar') { prancheta = copiaSel(); aviso('Copiado.'); }
    if (a === 'recortar' || a === 'apagar') { sel = null; mudou(); render(); }
    if (a === 'duplicar') { const c = copiaSel(); fixarSel(); guardar(); sel = { ...c, x: c.x + 15, y: c.y + 15 }; mudou(); sobreRender(); }
    if (a === 'maior' || a === 'menor') { const f = a === 'maior' ? 1.25 : .8, cxm = sel.x + sel.w / 2, cym = sel.y + sel.h / 2; sel.w *= f; sel.h *= f; sel.x = cxm - sel.w / 2; sel.y = cym - sel.h / 2; mudou(); sobreRender(); }
    if (a === 'girar') girarSel(false); if (a === 'espH') girarSel(true);
    if (a === 'ok') fixarSel();
  }
  const copiaSelDe = (s) => { const c = novaTela(s.img.width, s.img.height); c.getContext('2d').drawImage(s.img, 0, 0); return { ...s, img: c }; };
  document.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => selAcao(b.dataset.s));

  /* ================= quadros e camadas ================= */
  function irPara(i) { if (sel) fixarSel(); q = Math.max(0, Math.min(quadros.length - 1, i)); tudo(); }
  function tudo() { render(); linhaTempo(); listaCamadas(); info(); }
  $('qNovo').onclick = () => { if (sel) fixarSel(); quadros.splice(q + 1, 0, quadroVazio()); q++; alterado = true; tudo(); };
  $('qDup').onclick = () => { if (sel) fixarSel(); const n = quadroVazio(); n.c.forEach((c, i) => c.getContext('2d').drawImage(quadros[q].c[i], 0, 0)); n.url = quadros[q].url.slice(); quadros.splice(q + 1, 0, n); q++; alterado = true; tudo(); };
  $('qApagar').onclick = () => { if (quadros.length === 1) { guardar(); quadros[0].c.forEach((c) => c.getContext('2d').clearRect(0, 0, W, H)); mudou(0, 0); quadros[0].url = quadros[0].url.map(() => null); tudo(); return; } if (!confirm('Apagar este quadro?')) return; quadros.splice(q, 1); q = Math.min(q, quadros.length - 1); alterado = true; tudo(); };
  $('qEsq').onclick = () => { if (q === 0) return; [quadros[q - 1], quadros[q]] = [quadros[q], quadros[q - 1]]; q--; alterado = true; tudo(); };
  $('qDir').onclick = () => { if (q >= quadros.length - 1) return; [quadros[q + 1], quadros[q]] = [quadros[q], quadros[q + 1]]; q++; alterado = true; tudo(); };
  $('ant').onclick = () => irPara(q - 1); $('prox').onclick = () => irPara(q + 1);
  const minis = new WeakMap();
  function mini(qi) { const t = minis.get(quadros[qi]) || novaTela(Math.round(54 * W / H), 54); minis.set(quadros[qi], t); const c = t.getContext('2d'); c.save(); c.scale(t.width / W, t.height / H); compor(c, qi, false); c.restore(); return t; }
  let tMini = 0; const pendMini = new Set();
  function miniDepois(qi) { pendMini.add(qi); clearTimeout(tMini); tMini = setTimeout(() => { for (const i of pendMini) if (quadros[i]) mini(i); pendMini.clear(); }, 250); }
  function linhaTempo() {
    const l = $('linha'); l.innerHTML = '';
    quadros.forEach((f, i) => { const d = document.createElement('div'); d.className = 'quadro' + (i === q ? ' on' : ''); d.appendChild(mini(i)); const s = document.createElement('span'); s.textContent = i + 1; d.appendChild(s); d.onclick = () => irPara(i); l.appendChild(d); if (i === q) setTimeout(() => d.scrollIntoView({ inline: 'nearest', block: 'nearest' }), 0); });
    const m = document.createElement('div'); m.className = 'quadro mais'; m.textContent = '+'; m.title = 'Novo quadro no fim'; m.onclick = () => { quadros.push(quadroVazio()); q = quadros.length - 1; alterado = true; tudo(); }; l.appendChild(m);
    $('qInfo').textContent = (q + 1) + ' / ' + quadros.length;
  }
  function listaCamadas() {
    const box = $('camadas'); box.innerHTML = '';
    for (let i = camadas.length - 1; i >= 0; i--) {
      const c = camadas[i], d = document.createElement('div'); d.className = 'camada' + (i === cam ? ' on' : '');
      const v = document.createElement('button'); v.type = 'button'; v.textContent = c.vis ? '👁' : '◌'; v.title = 'Mostrar/esconder'; v.onclick = (e) => { e.stopPropagation(); c.vis = !c.vis; alterado = true; tudo(); };
      const t = novaTela(52, Math.round(52 * H / W)); t.getContext('2d').drawImage(quadros[q].c[i], 0, 0, t.width, t.height);
      const n = document.createElement('input'); n.type = 'text'; n.value = c.nome; n.onchange = () => { c.nome = n.value.slice(0, 30); alterado = true; };
      const tr = document.createElement('button'); tr.type = 'button'; tr.textContent = c.trava ? '🔒' : '🔓'; tr.title = 'Travar a camada'; tr.onclick = (e) => { e.stopPropagation(); c.trava = !c.trava; alterado = true; listaCamadas(); };
      d.append(v, t, n, tr); d.onclick = () => { if (sel) fixarSel(); cam = i; $('camOp').value = Math.round(c.op * 100); listaCamadas(); };
      box.appendChild(d);
    }
    $('camOp').value = Math.round(camadas[cam].op * 100);
    $('camModo').value = camadas[cam].modo || 'normal';
  }
  $('camModo').onchange = () => { camadas[cam].modo = $('camModo').value; alterado = true; render(); };
  $('camOp').oninput = () => { camadas[cam].op = +$('camOp').value / 100; alterado = true; render(); };
  $('camMais').onclick = () => { if (camadas.length >= 10) return aviso('Até 10 camadas.'); camadas.splice(cam + 1, 0, { nome: 'Camada ' + (camadas.length + 1), vis: true, op: 1 }); quadros.forEach((f) => { f.c.splice(cam + 1, 0, novaTela(W, H)); f.url.splice(cam + 1, 0, ''); }); cam++; alterado = true; tudo(); };
  $('camApagar').onclick = () => { if (camadas.length === 1) return aviso('A animação precisa de pelo menos uma camada.'); if (!confirm('Apagar a camada “' + camadas[cam].nome + '” em todos os quadros?')) return; camadas.splice(cam, 1); quadros.forEach((f) => { f.c.splice(cam, 1); f.url.splice(cam, 1); }); cam = Math.max(0, cam - 1); hist = []; futuro = []; alterado = true; tudo(); };
  const trocar = (a, b) => { [camadas[a], camadas[b]] = [camadas[b], camadas[a]]; quadros.forEach((f) => { [f.c[a], f.c[b]] = [f.c[b], f.c[a]]; [f.url[a], f.url[b]] = [f.url[b], f.url[a]]; }); };
  $('camCima').onclick = () => { if (cam >= camadas.length - 1) return; trocar(cam, cam + 1); cam++; alterado = true; tudo(); };
  $('camBaixo').onclick = () => { if (cam === 0) return; trocar(cam, cam - 1); cam--; alterado = true; tudo(); };
  $('camJuntar').onclick = () => { if (cam === 0) return; if (!confirm('Juntar com a camada de baixo em todos os quadros?')) return; quadros.forEach((f) => { const c = f.c[cam - 1].getContext('2d'); c.globalAlpha = camadas[cam].op; c.drawImage(f.c[cam], 0, 0); c.globalAlpha = 1; f.url[cam - 1] = null; f.c.splice(cam, 1); f.url.splice(cam, 1); }); camadas.splice(cam, 1); cam--; hist = []; futuro = []; alterado = true; tudo(); };
  // camada travada não aceita desenho
  sobre.addEventListener('pointerdown', (e) => { if (camadas[cam]?.trava && !['mao', 'conta'].includes(ferr) && !espaco) { e.stopImmediatePropagation(); aviso('Camada travada (🔓 para destravar).'); } }, true);
  function info() { const kb = Math.round(tamanhoEstimado() / 1024); $('info').textContent = W + ' × ' + H + ' · ' + quadros.length + ' quadro(s) · ' + camadas.length + ' camada(s) · ' + (+$('fps').value || 12) + ' fps' + (kb ? ' · ~' + (kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB') : ''); }
  function tamanhoEstimado() { let s = 0; for (const f of quadros) for (const u of f.url) s += u ? u.length : 0; return s; }

  $('cebola').onclick = () => { cebola = !cebola; $('cebola').classList.toggle('on', cebola); render(); };
  $('cebolaN').onchange = render;

  /* ================= tocar ================= */
  let loop = true, tPlay = 0, audioEl = null;
  $('loop').classList.add('on');
  $('loop').onclick = () => { loop = !loop; $('loop').classList.toggle('on', loop); };
  function tocar() {
    if (sel) fixarSel();
    tocando = true; $('tocar').textContent = '⏸'; const fps = Math.max(1, Math.min(30, +$('fps').value || 12));
    if (audio) { audioEl = audioEl || new Audio(); audioEl.src = audio.url; audioEl.volume = audio.vol ?? 1; audioEl.currentTime = Math.max(0, (q - (audio.ini - 1)) / fps); if (q >= audio.ini - 1) audioEl.play().catch(() => {}); }
    let ult = performance.now();
    const passo = (t) => {
      if (!tocando) return;
      if (t - ult >= 1000 / fps) {
        ult = t; let n = q + 1;
        if (n >= quadros.length) { if (!loop) { parar(); return; } n = 0; if (audioEl && audio) { audioEl.currentTime = 0; if (audio.ini <= 1) audioEl.play().catch(() => {}); else audioEl.pause(); } }
        q = n; if (audioEl && audio && q === audio.ini - 1 && audioEl.paused) { audioEl.currentTime = 0; audioEl.play().catch(() => {}); }
        compor(bx, q, false); $('qInfo').textContent = (q + 1) + ' / ' + quadros.length;
      }
      tPlay = requestAnimationFrame(passo);
    };
    tPlay = requestAnimationFrame(passo);
  }
  function parar() { tocando = false; cancelAnimationFrame(tPlay); $('tocar').textContent = '▶'; if (audioEl) audioEl.pause(); tudo(); }
  $('tocar').onclick = () => tocando ? parar() : tocar();
  $('fps').onchange = () => { $('fps').value = Math.max(1, Math.min(30, +$('fps').value || 12)); alterado = true; info(); };

  /* ================= fundo e áudio ================= */
  $('fundoBt').onclick = () => { $('fundoCor').value = fundo.cor || '#ffffff'; $('dlgFundo').showModal(); };
  $('fundoCor').oninput = () => { fundo.cor = $('fundoCor').value; alterado = true; render(); };
  $('fundoSem').onclick = () => { fundo.cor = ''; alterado = true; render(); };
  $('fundoOk').onclick = () => { $('dlgFundo').close(); linhaTempo(); };
  $('fundoImg').onclick = () => $('arqFundo').click();
  $('fundoTirarImg').onclick = () => { fundo.img = null; fundo.imgEl = null; alterado = true; render(); };
  $('arqFundo').onchange = async () => {
    const f = $('arqFundo').files[0]; if (!f) return; $('arqFundo').value = '';
    const img = await carregarImg(URL.createObjectURL(f)), t = novaTela(W, H); desenharCobrindo(t.getContext('2d'), img);
    fundo.img = t.toDataURL('image/webp', .82); fundo.imgEl = await carregarImg(fundo.img); alterado = true; render();
  };
  $('baseBt').onclick = () => { $('baseOp').value = Math.round(refImg.op * 100); $('baseOpTxt').textContent = $('baseOp').value; $('baseCima').checked = refImg.cima; $('dlgBase').showModal(); };
  $('baseOp').oninput = () => { refImg.op = +$('baseOp').value / 100; $('baseOpTxt').textContent = $('baseOp').value; alterado = true; render(); };
  $('baseCima').onchange = () => { refImg.cima = $('baseCima').checked; alterado = true; render(); };
  $('baseEscolher').onclick = () => $('arqBase').click();
  $('baseTirar').onclick = () => { refImg.img = null; refImg.imgEl = null; $('baseBt').classList.remove('on'); alterado = true; render(); };
  $('baseOk').onclick = () => $('dlgBase').close();
  $('arqBase').onchange = async () => {
    const f = $('arqBase').files[0]; if (!f) return; $('arqBase').value = '';
    try {
      const u = URL.createObjectURL(f), im = await carregarImg(u); URL.revokeObjectURL(u);
      const s = Math.min(1, Math.max(W, H) / Math.max(im.width, im.height)), t = novaTela(Math.max(1, Math.round(im.width * s)), Math.max(1, Math.round(im.height * s)));
      t.getContext('2d').drawImage(im, 0, 0, t.width, t.height);
      refImg.img = t.toDataURL('image/webp', .8); refImg.imgEl = await carregarImg(refImg.img); $('baseBt').classList.add('on'); alterado = true; render();
    } catch (e) { aviso('Não deu para abrir essa imagem.'); }
  };
  $('audioBt').onclick = () => { $('audioNome').textContent = audio ? '♪ ' + audio.nome : 'Nenhum áudio.'; $('audioIni').value = audio?.ini || 1; $('audioVol').value = audio?.vol ?? 1; $('dlgAudio').showModal(); };
  $('audioEscolher').onclick = () => $('arqAudio').click();
  $('arqAudio').onchange = () => {
    const f = $('arqAudio').files[0]; if (!f) return; $('arqAudio').value = '';
    if (f.size > 4 * 1024 * 1024) return aviso('Áudio grande demais (até 4 MB).');
    const r = new FileReader(); r.onload = () => { audio = { nome: f.name.slice(0, 60), url: r.result, ini: +$('audioIni').value || 1, vol: +$('audioVol').value }; $('audioNome').textContent = '♪ ' + audio.nome; alterado = true; }; r.readAsDataURL(f);
  };
  $('audioTirar').onclick = () => { audio = null; $('audioNome').textContent = 'Nenhum áudio.'; alterado = true; };
  $('audioOk').onclick = () => { if (audio) { audio.ini = Math.max(1, +$('audioIni').value || 1); audio.vol = +$('audioVol').value; alterado = true; } $('dlgAudio').close(); $('audioBt').classList.toggle('on', !!audio); };

  /* ================= exportar ================= */
  const nomeArq = () => ($('titulo').value.trim() || 'animacao').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'animacao';
  function baixar(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  $('exportar').onclick = () => { if (sel) fixarSel(); $('exProg').textContent = ''; $('dlgExportar').showModal(); };
  $('exFechar').onclick = () => $('dlgExportar').close();
  const escala = () => +$('exEscala').value || 1;
  function quadroFinal(qi, s, comFundoBranco) { const t = novaTela(Math.round(W * s), Math.round(H * s)), c = t.getContext('2d'); if (comFundoBranco && !fundo.cor && !fundo.imgEl) { c.fillStyle = '#fff'; c.fillRect(0, 0, t.width, t.height); } c.scale(s, s); compor(c, qi, false); return t; }
  $('exPng').onclick = () => quadroFinal(q, escala()).toBlob((b) => baixar(b, nomeArq() + '-quadro-' + (q + 1) + '.png'), 'image/png');
  $('exFolha').onclick = () => { const s = escala(), cols = Math.ceil(Math.sqrt(quadros.length)), lin = Math.ceil(quadros.length / cols), t = novaTela(Math.round(W * s) * cols, Math.round(H * s) * lin), c = t.getContext('2d'); quadros.forEach((f, i) => c.drawImage(quadroFinal(i, s), (i % cols) * Math.round(W * s), Math.floor(i / cols) * Math.round(H * s))); t.toBlob((b) => baixar(b, nomeArq() + '-sprites.png'), 'image/png'); };
  $('exVideo').onclick = async () => {
    const s = escala(), fps = Math.max(1, Math.min(30, +$('fps').value || 12)), t = novaTela(Math.round(W * s) & ~1, Math.round(H * s) & ~1), c = t.getContext('2d');
    const tipos = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const tipo = tipos.find((x) => window.MediaRecorder && MediaRecorder.isTypeSupported(x)); if (!tipo) return aviso('Este navegador não grava vídeo. Use o GIF.');
    const stream = t.captureStream(fps); let actx = null, som = null;
    if (audio) { try { actx = new AudioContext(); const buf = await actx.decodeAudioData(await (await fetch(audio.url)).arrayBuffer()); const dest = actx.createMediaStreamDestination(); som = actx.createBufferSource(); som.buffer = buf; const g = actx.createGain(); g.gain.value = audio.vol ?? 1; som.connect(g).connect(dest); dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr)); } catch (e) { aviso('Áudio não entrou no vídeo.'); } }
    const rec = new MediaRecorder(stream, { mimeType: tipo, videoBitsPerSecond: 6_000_000 }), partes = [];
    rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
    const fim = new Promise((ok) => rec.onstop = ok);
    rec.start(); $('exProg').textContent = 'Gravando o vídeo…';
    const dt = 1000 / fps, t0 = performance.now();
    for (let i = 0; i < quadros.length; i++) {
      if (som && i === (audio.ini - 1)) som.start();
      c.drawImage(quadroFinal(i, s, true), 0, 0); $('exProg').textContent = 'Gravando: quadro ' + (i + 1) + ' de ' + quadros.length;
      const alvo = t0 + (i + 1) * dt; await new Promise((ok) => setTimeout(ok, Math.max(0, alvo - performance.now())));
    }
    rec.stop(); await fim; if (som) try { som.stop(); } catch (e) {} if (actx) actx.close();
    baixar(new Blob(partes, { type: tipo.split(';')[0] }), nomeArq() + (tipo.includes('mp4') ? '.mp4' : '.webm')); $('exProg').textContent = 'Vídeo pronto.';
  };
  $('exGif').onclick = async () => {
    const s = escala(), fps = Math.max(1, Math.min(30, +$('fps').value || 12)), w = Math.round(W * s), h = Math.round(H * s), fr = [];
    for (let i = 0; i < quadros.length; i++) { fr.push(quadroFinal(i, s, true).getContext('2d').getImageData(0, 0, w, h)); $('exProg').textContent = 'Preparando ' + (i + 1) + '/' + quadros.length; await new Promise((ok) => setTimeout(ok)); }
    $('exProg').textContent = 'Montando o GIF…'; await new Promise((ok) => setTimeout(ok, 20));
    baixar(new Blob([gif(fr, w, h, Math.round(100 / fps), loop)], { type: 'image/gif' }), nomeArq() + '.gif'); $('exProg').textContent = 'GIF pronto.';
  };
  // codificador GIF89a: paleta fixa 6×7×6 com pontilhado leve, LZW, repetição infinita
  function gif(frames, w, h, atraso, repetir) {
    const out = []; const b = (...x) => out.push(...x); const s16 = (v) => b(v & 255, v >> 8 & 255); const str = (t) => { for (const ch of t) b(ch.charCodeAt(0)); };
    const pal = []; for (let r = 0; r < 6; r++) for (let g = 0; g < 7; g++) for (let bl = 0; bl < 6; bl++) pal.push([Math.round(r * 255 / 5), Math.round(g * 255 / 6), Math.round(bl * 255 / 5)]);
    while (pal.length < 256) pal.push([0, 0, 0]);
    str('GIF89a'); s16(w); s16(h); b(0xF7, 0, 0); pal.forEach((c) => b(...c));
    if (repetir) { b(0x21, 0xFF, 11); str('NETSCAPE2.0'); b(3, 1, 0, 0, 0); }
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (const f of frames) {
      b(0x21, 0xF9, 4, 0x04); s16(Math.max(2, atraso)); b(0, 0);
      b(0x2C); s16(0); s16(0); s16(w); s16(h); b(0);
      const idx = new Uint8Array(w * h), d = f.data;
      for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
        const t = (bayer[(y & 3) * 4 + (x & 3)] / 16 - .5) * 40;
        const r = Math.max(0, Math.min(5, Math.round((d[k * 4] + t) * 5 / 255))), g = Math.max(0, Math.min(6, Math.round((d[k * 4 + 1] + t) * 6 / 255))), bl = Math.max(0, Math.min(5, Math.round((d[k * 4 + 2] + t) * 5 / 255)));
        idx[k] = r * 42 + g * 6 + bl;
      }
      lzw(idx, 8, b);
    }
    b(0x3B); return new Uint8Array(out);
  }
  function lzw(idx, min, b) {
    b(min); const clear = 1 << min, eoi = clear + 1; let tam = min + 1, prox = eoi + 1, dic = new Map(), acc = 0, nb = 0; const bloco = [];
    const emitir = (c) => { acc |= c << nb; nb += tam; while (nb >= 8) { bloco.push(acc & 255); acc >>= 8; nb -= 8; if (bloco.length === 255) { b(255, ...bloco); bloco.length = 0; } } };
    emitir(clear); let w = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const k = idx[i], ch = w * 4096 + k, v = dic.get(ch);
      if (v !== undefined) { w = v; continue; }
      emitir(w); if (prox < 4096) { dic.set(ch, prox++); if (prox > (1 << tam) && tam < 12) tam++; } else { emitir(clear); dic = new Map(); tam = min + 1; prox = eoi + 1; }
      w = k;
    }
    emitir(w); emitir(eoi); if (nb > 0) { bloco.push(acc & 255); } if (bloco.length) b(bloco.length, ...bloco); b(0);
  }

  /* ================= salvar e abrir ================= */
  function serializar() {
    return {
      w: W, h: H, fps: +$('fps').value || 12, loop, camadas, fundo: { cor: fundo.cor, img: fundo.img }, base: refImg.img ? { img: refImg.img, op: refImg.op, cima: refImg.cima } : null, audio,
      quadros: quadros.map((f) => f.c.map((c, i) => { if (f.url[i] === null) { f.url[i] = vazio(c) ? '' : c.toDataURL('image/webp', .9); } return f.url[i]; })),
    };
  }
  function vazio(c) { const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 16) if (d[i]) return false; return true; }
  async function salvar(silencioso) {
    if (salvando) return; if (sel && !silencioso) fixarSel();
    salvando = true; $('salvo').textContent = 'Salvando…'; alterado = false;
    try {
      const dados = serializar(), corpo = JSON.stringify({ id: atual, titulo: $('titulo').value || 'Animação', resumo: W + '×' + H + ', ' + quadros.length + ' quadro(s)', dados });
      if (corpo.length > 13_500_000) { alterado = true; $('salvo').textContent = 'Grande demais'; aviso('A animação passou do limite para guardar na conta (cerca de 13 MB). Apague quadros ou use um formato menor.'); return; }
      const novo = !atual, r = await api(URL_DOCS, { method: 'POST', body: corpo });
      atual = r.id; if (document.activeElement !== $('titulo')) $('titulo').value = r.titulo; $('excluir').hidden = false; $('salvo').textContent = 'Salvo ✓'; info();
      if (!silencioso) aviso('Animação salva.'); if (novo || !silencioso) listar(); avisarCartao();
    } catch (e) { alterado = true; $('salvo').textContent = 'Não salvou'; aviso(e.message); } finally { salvando = false; }
  }
  setInterval(() => { if (alterado && !traco && !tocando && Date.now() - ultimo > 2500) salvar(true); }, 1500);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && alterado) salvar(true); });
  addEventListener('beforeunload', (e) => { if (alterado) { salvar(true); e.preventDefault(); e.returnValue = ''; } });
  $('titulo').addEventListener('input', () => { alterado = true; ultimo = Date.now(); });
  $('salvar').onclick = () => salvar(false);
  function avisarCartao() { if (window.parent === window) return; const b = new URL(location.href).searchParams.get('bloco'); if (b) window.parent.postMessage({ wfPlugin: 'animacao', bloco: b, projeto: atual }, location.origin); }
  async function listar() {
    try {
      const l = await api(URL_DOCS), c = $('lista'), s = $('lista2'); c.innerHTML = l.length ? '' : '<span class="pequeno">Nenhuma animação salva.</span>';
      s.innerHTML = '<option value="">Minhas animações…</option>';
      l.forEach((d) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d.titulo; b.title = d.resumo || ''; b.className = d.id === atual ? 'on' : ''; b.onclick = () => abrir(d.id); c.appendChild(b); const o = document.createElement('option'); o.value = d.id; o.textContent = d.titulo; s.appendChild(o); });
      s.value = atual ? String(atual) : '';
    } catch (e) { $('lista').textContent = e.message; }
  }
  $('lista2').onchange = () => { if ($('lista2').value) abrir(+$('lista2').value); };
  async function abrir(id) {
    if (alterado) await salvar(true);
    try {
      $('salvo').textContent = 'Abrindo…';
      const r = await api(URL_DOCS + '/' + id), d = r.dados;
      W = d.w || 960; H = d.h || 540; camadas = d.camadas?.length ? d.camadas : [{ nome: 'Camada 1', vis: true, op: 1 }];
      $('fps').value = d.fps || 12; loop = d.loop !== false; $('loop').classList.toggle('on', loop);
      fundo = { cor: d.fundo?.cor ?? '#ffffff', img: d.fundo?.img || null, imgEl: d.fundo?.img ? await carregarImg(d.fundo.img) : null };
      refImg = { img: d.base?.img || null, imgEl: d.base?.img ? await carregarImg(d.base.img) : null, op: d.base?.op ?? .4, cima: !!d.base?.cima }; $('baseBt').classList.toggle('on', !!refImg.img);
      audio = d.audio || null; $('audioBt').classList.toggle('on', !!audio);
      quadros = [];
      for (const f of (d.quadros?.length ? d.quadros : [[]])) {
        const n = { c: [], url: [] };
        for (let i = 0; i < camadas.length; i++) { const c = novaTela(W, H), u = f[i] || ''; if (u) c.getContext('2d').drawImage(await carregarImg(u), 0, 0); n.c.push(c); n.url.push(u); }
        quadros.push(n);
      }
      atual = r.id; $('titulo').value = r.titulo; q = 0; cam = 0; hist = []; futuro = []; sel = null; alterado = false;
      $('excluir').hidden = false; $('salvo').textContent = ''; montarTela(); tudo(); listar(); avisarCartao();
    } catch (e) { aviso(e.message); $('salvo').textContent = ''; }
  }
  $('novo').onclick = () => $('dlgNovo').showModal();
  $('novoNao').onclick = () => $('dlgNovo').close();
  $('novoOk').onclick = async () => { $('dlgNovo').close(); if (alterado) await salvar(true); const [w, h] = $('formato').value.split('x').map(Number); novoProjeto(w, h); listar(); };
  $('excluir').onclick = async () => {
    if (!atual || !confirm('Excluir esta animação?')) return;
    try { await api(URL_DOCS + '/' + atual, { method: 'DELETE' }); alterado = false; novoProjeto(W, H); listar(); aviso('Animação excluída.'); } catch (e) { aviso(e.message); }
  };

  /* ================= atalhos e zoom ================= */
  $('desfazer').onclick = () => voltar(hist, futuro); $('refazer').onclick = () => voltar(futuro, hist);
  $('palco').addEventListener('wheel', (e) => {
    e.preventDefault(); const r = $('palco').getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top;
    const z = Math.max(.1, Math.min(8, zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12))); panX = cx - (cx - panX) * z / zoom; panY = cy - (cy - panY) * z / zoom; zoom = z; aplicarVista();
  }, { passive: false });
  document.addEventListener('keydown', (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (c && k === 's') { e.preventDefault(); salvar(false); return; }
    if (c && k === 'z') { e.preventDefault(); voltar(hist, futuro); return; }
    if (c && (k === 'y' || (e.shiftKey && k === 'z'))) { e.preventDefault(); voltar(futuro, hist); return; }
    if (sel) {
      if (c && k === 'c') { e.preventDefault(); return selAcao('copiar'); } if (c && k === 'x') { e.preventDefault(); return selAcao('recortar'); }
      if (k === 'delete' || k === 'backspace') { e.preventDefault(); return selAcao('apagar'); } if (k === 'enter' || k === 'escape') { e.preventDefault(); return selAcao('ok'); }
    }
    if (c && k === 'v') { e.preventDefault(); return selAcao('colar'); }
    if (k === ' ') { e.preventDefault(); if (!e.repeat) { if (ferr === 'mao') return; espaco = true; sobre.style.cursor = 'grab'; } return; }
    if (c) return;
    const m = { b: 'pincel', p: 'lapis', h: 'marca', e: 'borracha', u: 'borrar', g: 'balde', l: 'laco', t: 'texto', i: 'conta' }[k];
    if (m) return ferramenta(m);
    if (k === ',') irPara(q - 1); else if (k === '.') irPara(q + 1); else if (k === 'n') $('qNovo').click(); else if (k === 'd') $('qDup').click(); else if (k === 'enter') tocando ? parar() : tocar();
    else if (k === '[') { $('tam').value = Math.max(1, +$('tam').value - 2); $('tamTxt').textContent = $('tam').value; sobreRender(); } else if (k === ']') { $('tam').value = Math.min(120, +$('tam').value + 2); $('tamTxt').textContent = $('tam').value; sobreRender(); }
  });
  document.addEventListener('keyup', (e) => { if (e.key === ' ' && espaco) { espaco = false; ferramenta(ferr); } });
  // o endereço acompanha a animação aberta (atalhos levam direto a ela)
  setInterval(() => { try { const u = new URL(location.href); if (atual && u.searchParams.get('doc') !== String(atual)) { u.searchParams.set('doc', atual); history.replaceState(history.state, '', u); } } catch (e) {} }, 1000);

  escolherCor('#111111'); novoProjeto(960, 540);
  const inicial = new URL(location.href).searchParams.get('projeto') || @json($docInicial);
  if (inicial) abrir(+inicial); else listar();
})();
</script>
@include('partials.escritorzinho-conta')
</body>
</html>
