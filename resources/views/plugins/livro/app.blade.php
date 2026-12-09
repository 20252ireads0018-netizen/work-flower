{{-- Plugin "Livro" (subcampo da Mesa de Escrita): mesma estética da Mesa, mas o texto vira livro.
     Livro 3D com capa, lombada e contracapa; capítulos com cenas. Cada cena pode ser planejada (pontos, intenção,
     planejamento, detalhes) ou escrita no campo de texto da Mesa (ou os dois, alternando).
     Documento do plugin "livro" (DocumentosController): {papel, capa{...}, contracapa{sinopse}, capitulos[{id,titulo,cenas[...]}]}.
     Salva sozinho. Inspiração dinâmica flutua nas margens. --}}
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<meta name="robots" content="noindex">
<title>Livro · Mesa de Escrita · Work Flower</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,800;1,9..144,400&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  :root { --fundo:#120e0a; --painel:#1b1510; --linha:#3a2c1e; --tinta:#f1e7d2; --tinta2:#b6a58a; --acento:#e7c77a; --serif:'Fraunces', Georgia, serif; --sans:'DM Sans', system-ui, sans-serif; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; color: var(--tinta); font-family: var(--sans); background: var(--fundo); }
  body { display: grid; grid-template-rows: auto 1fr; }
  button, input, select, textarea { font: inherit; color: inherit; }
  .btn { background: var(--painel); border: 1px solid var(--linha); border-radius: .55rem; padding: .32rem .65rem; cursor: pointer; white-space: nowrap; }
  .btn:hover { border-color: var(--acento); } .btn.on { background: var(--acento); color: #2a1d0e; border-color: var(--acento); font-weight: 600; }
  .campo { background: var(--painel); border: 1px solid var(--linha); border-radius: .55rem; padding: .32rem .55rem; }
  header { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; padding: .45rem .6rem; border-bottom: 1px solid var(--linha); background: #0f0b08; }
  header .sep { width: 1px; height: 1.4rem; background: var(--linha); }
  .pequeno { font-size: .78rem; color: var(--tinta2); }
  main { display: grid; grid-template-columns: 17rem minmax(0, 1fr); min-height: 0; }
  @media (max-width: 760px) { main { grid-template-columns: 1fr; } #sumario { max-height: 34vh; border-right: 0; border-bottom: 1px solid var(--linha); } }
  body.cartao main { grid-template-columns: 13rem minmax(0, 1fr); }

  /* sumário */
  #sumario { border-right: 1px solid var(--linha); overflow: auto; padding: .6rem; background: #150f0b; }
  #sumario h3 { margin: .5rem 0 .3rem; font: 700 .68rem var(--sans); letter-spacing: .1em; text-transform: uppercase; color: var(--tinta2); }
  .cap { margin-bottom: .45rem; border: 1px solid var(--linha); border-radius: .6rem; background: var(--painel); }
  .cap-cab { display: flex; align-items: center; gap: .25rem; padding: .35rem .45rem; }
  .cap-cab input { flex: 1; min-width: 0; background: transparent; border: 0; font: 600 .92rem var(--serif); color: var(--tinta); outline: none; }
  .mini { background: none; border: 0; color: var(--tinta2); cursor: pointer; padding: 0 .2rem; font-size: .85rem; } .mini:hover { color: var(--acento); }
  .cena-item { display: flex; align-items: center; gap: .3rem; padding: .28rem .5rem .28rem 1rem; cursor: pointer; font-size: .85rem; color: var(--tinta2); border-top: 1px solid #2a2016; }
  .cena-item:hover { color: var(--tinta); } .cena-item.on { color: #2a1d0e; background: var(--acento); font-weight: 600; }
  .cena-item .tag { margin-left: auto; font-size: .65rem; opacity: .8; }
  .add { width: 100%; margin-top: .2rem; text-align: left; background: none; border: 1px dashed var(--linha); color: var(--tinta2); border-radius: .5rem; padding: .3rem .5rem; cursor: pointer; font-size: .8rem; }
  .add:hover { border-color: var(--acento); color: var(--acento); }

  /* palco (mesa de madeira como a da Mesa de Escrita) */
  #palco { position: relative; overflow: auto; background: repeating-linear-gradient(92deg, #3a2716 0 14px, #432d1a 14px 31px, #36240f 31px 40px, #3f2a17 40px 62px), #3a2716; }
  #palco[data-mesa="escura"] { background: radial-gradient(ellipse at 50% 0, #2a2016, #120e0a 70%); }
  .vista { display: none; min-height: 100%; } .vista.ver { display: block; }

  /* ---------- livro 3D ---------- */
  #vista-livro { padding: 1.5rem; }
  .estante { display: grid; grid-template-columns: minmax(260px, 1fr) minmax(250px, 22rem); gap: 1.5rem; align-items: start; max-width: 1100px; margin: 0 auto; }
  @media (max-width: 900px) { .estante { grid-template-columns: 1fr; } }
  .cena3d { perspective: 1600px; display: grid; place-items: center; min-height: 470px; cursor: grab; user-select: none; }
  .cena3d:active { cursor: grabbing; }
  .livro3d { --w: 270px; --h: 400px; --d: 46px; position: relative; width: var(--w); height: var(--h); transform-style: preserve-3d; transform: rotateX(-8deg) rotateY(var(--ry, -28deg)); transition: transform .9s cubic-bezier(.2,.8,.2,1); }
  .livro3d.arrastando { transition: none; }
  .face { position: absolute; backface-visibility: hidden; overflow: hidden; }
  .capa, .contra { width: var(--w); height: var(--h); border-radius: 3px 8px 8px 3px; }
  .capa { transform: translateZ(calc(var(--d) / 2)); box-shadow: inset 6px 0 10px rgba(0,0,0,.35), inset -1px 0 0 rgba(255,255,255,.12); }
  .contra { transform: rotateY(180deg) translateZ(calc(var(--d) / 2)); border-radius: 8px 3px 3px 8px; box-shadow: inset -6px 0 10px rgba(0,0,0,.35); }
  .lombada { width: var(--d); height: var(--h); left: calc(50% - var(--d) / 2); transform: rotateY(-90deg) translateZ(calc(var(--w) / 2)); display: grid; place-items: center; }
  .lombada span { writing-mode: vertical-rl; transform: rotate(180deg); font: 700 .9rem var(--serif); letter-spacing: .06em; white-space: nowrap; overflow: hidden; max-height: 90%; }
  .paginas { width: calc(var(--d) - 4px); height: calc(var(--h) - 8px); top: 4px; left: calc(50% - var(--d) / 2 + 2px); transform: rotateY(90deg) translateZ(calc(var(--w) / 2 - 3px));
    background: repeating-linear-gradient(90deg, #efe4cc 0 1px, #d9cbad 1px 2px); }
  .topo { width: var(--w); height: calc(var(--d) - 4px); top: calc(50% - var(--d) / 2 + 2px); transform: rotateX(90deg) translateZ(calc(var(--h) / 2 - 3px)); background: repeating-linear-gradient(0deg, #efe4cc 0 1px, #d9cbad 1px 2px); }
  .base { width: var(--w); height: calc(var(--d) - 4px); top: calc(50% - var(--d) / 2 + 2px); transform: rotateX(-90deg) translateZ(calc(var(--h) / 2 - 3px)); background: #d9cbad; }
  .sombra { position: absolute; left: 50%; bottom: -28px; width: 320px; height: 40px; transform: translateX(-50%); background: radial-gradient(ellipse, rgba(0,0,0,.55), transparent 70%); filter: blur(4px); }
  .capa-arte { position: absolute; inset: 0; background-size: cover; background-position: center; }
  .capa-txt { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 2.2rem 1.4rem 1.6rem 1.8rem; text-align: center; }
  .capa-txt h1 { margin: 0; font: 800 1.9rem/1.08 var(--serif); text-wrap: balance; text-shadow: 0 2px 12px rgba(0,0,0,.35); }
  .capa-txt h2 { margin: .5rem 0 0; font: italic 400 .98rem/1.3 var(--serif); opacity: .9; }
  .capa-txt .autor { font: 600 .82rem var(--sans); letter-spacing: .22em; text-transform: uppercase; }
  .capa-fio { position: absolute; inset: 12px 12px 12px 18px; border: 1px solid currentColor; opacity: .28; border-radius: 4px; pointer-events: none; }
  .contra-txt { position: absolute; inset: 0; padding: 2rem 1.5rem; font: 400 .86rem/1.55 var(--serif); display: flex; flex-direction: column; gap: .8rem; }
  .contra-txt p { margin: 0; white-space: pre-wrap; }
  .contra-txt .cod { margin-top: auto; align-self: flex-end; width: 74px; height: 38px; background: repeating-linear-gradient(90deg, #111 0 2px, #fff 2px 3px, #111 3px 4px, #fff 4px 6px); border: 3px solid #fff; }
  .giro { display: flex; gap: .35rem; justify-content: center; margin-top: 1.2rem; }
  .ficha { background: rgba(18,14,10,.88); border: 1px solid var(--linha); border-radius: 1rem; padding: 1rem; backdrop-filter: blur(6px); }
  .ficha h3 { margin: 0 0 .6rem; font: 700 .7rem var(--sans); letter-spacing: .1em; text-transform: uppercase; color: var(--tinta2); }
  .ficha label { display: block; font-size: .76rem; color: var(--tinta2); margin: .5rem 0 .15rem; }
  .ficha input, .ficha textarea, .ficha select { width: 100%; }
  .ficha textarea { min-height: 6rem; resize: vertical; background: var(--painel); border: 1px solid var(--linha); border-radius: .55rem; padding: .45rem .55rem; font-family: var(--serif); }
  .ficha .duas { display: grid; grid-template-columns: 1fr 1fr; gap: .4rem; }
  .ficha input[type=color] { height: 2rem; padding: .1rem; }
  .estilos { display: flex; gap: .3rem; flex-wrap: wrap; }
  .resumo-livro { display: flex; gap: 1rem; flex-wrap: wrap; margin-top: .8rem; font-size: .8rem; color: var(--tinta2); }
  .resumo-livro b { display: block; font: 700 1.25rem var(--serif); color: var(--tinta); }

  /* ---------- cena ---------- */
  #vista-cena { padding: 1.4rem 1rem 4rem; }
  .folha { position: relative; z-index: 2; margin: 0 auto; width: min(100%, 760px); border-radius: 4px; padding: 2.2rem clamp(1.2rem, 5vw, 3.4rem) 3rem; min-height: calc(100% - 1rem); box-shadow: 0 18px 50px rgba(0,0,0,.55); }
  .folha[data-papel="noite"] { background: #14161d; color: #e6e7eb; } .folha[data-papel="papel"] { background: #fbfaf6; color: #1f1d1a; }
  .folha[data-papel="sepia"] { background: #f3e9d2; color: #3a2e20; } .folha[data-papel="pergaminho"] { background: radial-gradient(ellipse at 30% 20%, #f6e8c5, #e5cf9e); color: #3d2b14; }
  .cena-topo { display: flex; align-items: baseline; gap: .6rem; flex-wrap: wrap; border-bottom: 1px solid color-mix(in srgb, currentColor 18%, transparent); padding-bottom: .6rem; margin-bottom: 1rem; }
  .cena-topo .onde { font: 600 .72rem var(--sans); letter-spacing: .1em; text-transform: uppercase; opacity: .6; width: 100%; }
  #cena-titulo { flex: 1; min-width: 10rem; background: transparent; border: 0; outline: none; font: 700 1.7rem/1.2 var(--serif); }
  .modos { display: inline-flex; border: 1px solid color-mix(in srgb, currentColor 30%, transparent); border-radius: 999px; overflow: hidden; }
  .modos button { background: transparent; border: 0; padding: .3rem .8rem; cursor: pointer; font: 600 .8rem var(--sans); opacity: .65; }
  .modos button.on { opacity: 1; background: color-mix(in srgb, var(--acento) 45%, transparent); }
  .plano h4 { margin: 1.1rem 0 .35rem; font: 700 .72rem var(--sans); letter-spacing: .1em; text-transform: uppercase; opacity: .65; display: flex; align-items: center; gap: .4rem; }
  .plano textarea { width: 100%; min-height: 4.2rem; resize: vertical; background: color-mix(in srgb, currentColor 5%, transparent); border: 1px solid color-mix(in srgb, currentColor 16%, transparent); border-radius: .6rem; padding: .55rem .7rem; font: 1.02rem/1.6 var(--serif); outline: none; }
  .plano textarea:focus { border-color: var(--acento); }
  .pontos { list-style: none; margin: 0; padding: 0; }
  .pontos li { display: flex; align-items: flex-start; gap: .45rem; padding: .18rem 0; }
  .pontos li::before { content: '•'; color: var(--acento); font: 700 1.3rem/1.2 var(--serif); }
  .pontos li[contenteditable] { outline: none; font: 1.04rem/1.55 var(--serif); flex: 1; }
  .ponto { flex: 1; outline: none; font: 1.04rem/1.55 var(--serif); min-height: 1.5em; }
  .ponto:empty::before { content: attr(data-dica); opacity: .4; }
  #texto { outline: none; min-height: 55vh; font: 19px/1.8 var(--serif); caret-color: var(--acento); }
  #texto:empty::before { content: 'Escreva a cena aqui. O planejamento continua guardado na outra aba.'; opacity: .4; }
  #texto p { margin: 0 0 .9em; } #texto h2 { font: 700 1.4em var(--serif); }
  .ferr { position: sticky; top: .5rem; z-index: 5; display: flex; gap: .2rem; justify-content: center; margin: 0 auto .8rem; width: fit-content; background: rgba(18,14,10,.9); border: 1px solid var(--linha); border-radius: 999px; padding: .25rem .4rem; color: var(--tinta); }
  .ferr button { background: none; border: 0; padding: .2rem .5rem; border-radius: 999px; cursor: pointer; font-weight: 600; } .ferr button:hover { background: var(--linha); }
  .rodape-cena { display: flex; gap: .8rem; justify-content: space-between; margin-top: 1.2rem; font: .78rem var(--sans); opacity: .6; }
  #aviso { position: fixed; bottom: 1rem; left: 50%; transform: translateX(-50%); background: var(--painel); border: 1px solid var(--linha); padding: .45rem .9rem; border-radius: .6rem; opacity: 0; transition: opacity .2s; pointer-events: none; z-index: 30; }
  #aviso.ver { opacity: 1; }
  #pop-insp { position: absolute; top: 2.8rem; right: .6rem; z-index: 20; width: 17rem; background: #18120d; border: 1px solid var(--linha); border-radius: .8rem; padding: .7rem; display: none; box-shadow: 0 16px 40px #000a; }
  #pop-insp.ver { display: block; }
</style>
</head>
<body class="{{ $cartao ? 'cartao' : '' }}">
<header>
  <select class="campo" id="livros" title="Seus livros" style="max-width:13rem"></select>
  <button class="btn" id="novo">+ Livro</button>
  <span class="sep"></span>
  <button class="btn on" id="ver-livro">📕 Livro</button>
  <button class="btn" id="ver-cena" disabled>✒️ Cena</button>
  <span class="sep"></span>
  <select class="campo" id="papel" title="Papel">
    <option value="noite">Papel: noite</option><option value="papel">Papel branco</option><option value="sepia">Sépia</option><option value="pergaminho">Pergaminho</option>
  </select>
  <button class="btn" id="btn-insp" title="Inspiração dinâmica">✦ Inspiração</button>
  <span style="flex:1"></span>
  <button class="btn" id="exportar" title="Baixar o livro como .html">⤓ Baixar</button>
  <button class="btn" id="excluir" hidden>Excluir</button>
  <span class="pequeno" id="salvo"></span>
  <div id="pop-insp"></div>
</header>
<main>
  <aside id="sumario">
    <h3>Sumário</h3>
    <div id="caps"></div>
    <button class="add" id="add-cap">+ Capítulo</button>
  </aside>
  <section id="palco" data-mesa="madeira">
    <div class="vista ver" id="vista-livro">
      <div class="estante">
        <div>
          <div class="cena3d" id="cena3d">
            <div class="livro3d" id="livro3d">
              <div class="face capa" id="f-capa"><div class="capa-arte" id="capa-arte"></div><div class="capa-fio"></div>
                <div class="capa-txt"><div><h1 id="c-titulo"></h1><h2 id="c-sub"></h2></div><div class="autor" id="c-autor"></div></div></div>
              <div class="face contra" id="f-contra"><div class="contra-txt"><p id="c-sinopse"></p><div class="cod"></div></div></div>
              <div class="face lombada" id="f-lombada"><span id="c-lombada"></span></div>
              <div class="face paginas"></div><div class="face topo"></div><div class="face base"></div>
              <div class="sombra"></div>
            </div>
          </div>
          <div class="giro">
            <button class="btn" data-giro="-28">Capa</button><button class="btn" data-giro="-90">Lombada</button><button class="btn" data-giro="-180">Contracapa</button>
            <button class="btn" id="abrir-livro">Abrir na 1ª cena →</button>
          </div>
        </div>
        <div class="ficha">
          <h3>Capa</h3>
          <label>Título</label><input class="campo" id="i-titulo" maxlength="120">
          <label>Subtítulo</label><input class="campo" id="i-sub" maxlength="160">
          <label>Autor(a)</label><input class="campo" id="i-autor" maxlength="80">
          <div class="duas">
            <div><label>Cor da capa</label><input type="color" class="campo" id="i-cor"></div>
            <div><label>Cor das letras</label><input type="color" class="campo" id="i-cortxt"></div>
          </div>
          <label>Acabamento</label>
          <div class="estilos" id="estilos"></div>
          <label>Imagem da capa</label>
          <div class="duas"><button class="btn" id="i-img">Escolher imagem…</button><button class="btn" id="i-img-tirar">Tirar imagem</button></div>
          <input type="file" id="i-arq" accept="image/*" hidden>
          <h3 style="margin-top:1rem">Contracapa</h3>
          <label>Sinopse</label><textarea id="i-sinopse" maxlength="2000" placeholder="O que espera quem vira o livro?"></textarea>
          <div class="resumo-livro" id="resumo"></div>
        </div>
      </div>
    </div>
    <div class="vista" id="vista-cena">
      <article class="folha" id="folha" data-papel="noite">
        <div class="cena-topo">
          <div class="onde" id="onde"></div>
          <input id="cena-titulo" maxlength="140" placeholder="Título da cena">
          <div class="modos"><button id="m-cenas" class="on">Planejar</button><button id="m-texto">Escrever</button></div>
        </div>
        <div class="plano" id="plano">
          <h4>Pontos da cena</h4>
          <ul class="pontos" id="pontos"></ul>
          <h4>Intenção · o que a cena precisa fazer</h4>
          <textarea id="p-intencao" placeholder="Ex.: mostrar que a capitã já desconfia do irmão, sem dizer."></textarea>
          <h4>Planejamento · o que acontece, em ordem</h4>
          <textarea id="p-planejamento" placeholder="Começo, virada, saída da cena…"></textarea>
          <h4>Detalhes · cenário, sentidos, objetos, falas soltas</h4>
          <textarea id="p-detalhes" placeholder="Cheiro de pólvora molhada, o relógio parado às 3h…"></textarea>
        </div>
        <div id="escrita" hidden>
          <div class="ferr">
            <button data-c="bold" title="Negrito"><b>N</b></button><button data-c="italic" title="Itálico"><i>I</i></button><button data-c="underline" title="Sublinhado"><u>S</u></button>
            <button data-c="h2" title="Título">T</button><button data-c="quote" title="Citação">❝</button><button data-c="sep" title="Separador de cena">✦</button>
          </div>
          <div id="texto" contenteditable="true" spellcheck="true" lang="pt-BR"></div>
        </div>
        <div class="rodape-cena"><span id="palavras"></span><span><button class="mini" id="cena-ant">← cena anterior</button> <button class="mini" id="cena-prox">próxima cena →</button></span></div>
      </article>
    </div>
  </section>
</main>
<div id="aviso"></div>
<script src="{{ asset('js/inspiracao-dinamica.js') }}?v={{ @filemtime(public_path('js/inspiracao-dinamica.js')) }}"></script>
<script>
(function () {
  'use strict';
  const URL_DOCS = @json($urlDocs);
  const CSRF = document.querySelector('meta[name=csrf-token]').content;
  const $ = (id) => document.getElementById(id);
  const aviso = (t) => { const a = $('aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), 2400); };
  const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  async function api(url, op = {}) {
    const r = await fetch(url, { credentials: 'same-origin', ...op, headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF } });
    if (r.status === 401 || r.status === 419) { location.reload(); throw new Error('Sessão expirada.'); }
    if (!r.ok) { let m = 'Não deu certo (' + r.status + ').'; try { m = (await r.json()).message || m; } catch (e) {} throw new Error(m); }
    return r.status === 204 ? null : r.json();
  }

  /* ================= dados ================= */
  const ESTILOS = { liso: 'Liso', couro: 'Couro', linho: 'Linho', dourado: 'Dourado', moderno: 'Moderno' };
  const novaCena = (t) => ({ id: uid('c'), titulo: t || 'Nova cena', modo: 'cenas', pontos: [''], intencao: '', planejamento: '', detalhes: '', texto: '' });
  const novoLivro = () => ({ papel: 'noite', capa: { titulo: 'Meu livro', subtitulo: '', autor: '', cor: '#5b1a1a', corTexto: '#f3e3b8', estilo: 'couro', imagem: '' },
    contracapa: { sinopse: '' }, capitulos: [{ id: uid('k'), titulo: 'Capítulo 1', aberto: true, cenas: [novaCena('Abertura')] }] });
  let doc = novoLivro(), atual = null, cenaSel = null, alterado = false, ultimo = 0, salvando = false;
  const cena = () => { for (const k of doc.capitulos) for (const c of k.cenas) if (c.id === cenaSel) return [k, c]; return [null, null]; };
  const todas = () => doc.capitulos.flatMap((k) => k.cenas.map((c) => [k, c]));
  function mudou() { alterado = true; ultimo = Date.now(); $('salvo').textContent = ''; }

  // HTML do texto: só tags de prosa (o texto é da própria pessoa, mas vale manter limpo)
  const OK = { P: 1, DIV: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, H2: 1, H3: 1, BLOCKQUOTE: 1, HR: 1 };
  function limpar(html) {
    const t = document.createElement('template'); t.innerHTML = html || '';
    const andar = (n) => [...n.childNodes].forEach((c) => {
      if (c.nodeType === 1) { if (!OK[c.tagName]) { andar(c); c.replaceWith(...c.childNodes); return; } [...c.attributes].forEach((a) => c.removeAttribute(a.name)); andar(c); }
      else if (c.nodeType !== 3) c.remove();
    });
    andar(t.content); return t.innerHTML;
  }
  const semTags = (h) => { const d = document.createElement('div'); d.innerHTML = h || ''; return d.textContent || ''; };
  const contar = (s) => (s.trim().match(/\S+/g) || []).length;
  const palavrasCena = (c) => contar(semTags(c.texto));

  /* ================= livro 3D ================= */
  const TEXTURAS = {
    liso: '', moderno: 'linear-gradient(135deg, rgba(255,255,255,.12), transparent 45%, rgba(0,0,0,.25))',
    couro: 'radial-gradient(circle at 30% 20%, rgba(255,255,255,.10), transparent 40%), repeating-radial-gradient(circle at 10% 10%, rgba(0,0,0,.06) 0 2px, transparent 2px 5px)',
    linho: 'repeating-linear-gradient(0deg, rgba(255,255,255,.05) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(0,0,0,.07) 0 1px, transparent 1px 3px)',
    dourado: 'linear-gradient(transparent 0 calc(100% - 26px), rgba(231,199,122,.0) calc(100% - 26px)), radial-gradient(circle at 50% 40%, rgba(231,199,122,.22), transparent 60%)',
  };
  function desenharLivro() {
    const c = doc.capa;
    const fundo = [c.imagem ? `linear-gradient(rgba(0,0,0,.08), rgba(0,0,0,.45)), url("${c.imagem}")` : '', TEXTURAS[c.estilo] || ''].filter(Boolean).join(',');
    for (const id of ['f-capa', 'f-contra', 'f-lombada']) { $(id).style.background = c.cor; $(id).style.color = c.corTexto; }
    $('capa-arte').style.backgroundImage = fundo || 'none';
    $('f-contra').style.backgroundImage = TEXTURAS[c.estilo] || 'none';
    $('f-lombada').style.backgroundImage = 'linear-gradient(90deg, rgba(0,0,0,.35), rgba(255,255,255,.08) 40%, rgba(0,0,0,.3))';
    $('c-titulo').textContent = c.titulo || 'Sem título';
    $('c-sub').textContent = c.subtitulo || '';
    $('c-autor').textContent = c.autor || '';
    $('c-lombada').textContent = [c.titulo, c.autor].filter(Boolean).join('  ·  ');
    $('c-sinopse').textContent = doc.contracapa.sinopse || 'Escreva a sinopse ao lado: ela aparece aqui, na contracapa.';
    $('f-capa').querySelector('.capa-fio').style.display = c.estilo === 'dourado' || c.estilo === 'couro' ? '' : 'none';
    if (c.estilo === 'dourado') $('f-capa').querySelector('.capa-fio').style.borderColor = '#e7c77a';
    // espessura cresce com o texto
    const pal = todas().reduce((s, [, x]) => s + palavrasCena(x), 0);
    $('livro3d').style.setProperty('--d', Math.round(Math.min(90, 26 + pal / 1500)) + 'px');
    $('resumo').innerHTML = '';
    [[doc.capitulos.length, 'capítulos'], [todas().length, 'cenas'], [pal.toLocaleString('pt-BR'), 'palavras']].forEach(([n, r]) => { const s = document.createElement('span'); s.innerHTML = '<b></b>'; s.querySelector('b').textContent = n; s.append(r); $('resumo').appendChild(s); });
  }
  function preencherFicha() {
    const c = doc.capa;
    $('i-titulo').value = c.titulo; $('i-sub').value = c.subtitulo; $('i-autor').value = c.autor;
    $('i-cor').value = c.cor; $('i-cortxt').value = c.corTexto; $('i-sinopse').value = doc.contracapa.sinopse;
    $('estilos').innerHTML = '';
    Object.entries(ESTILOS).forEach(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (c.estilo === k ? ' on' : ''); b.textContent = n; b.onclick = () => { c.estilo = k; mudou(); preencherFicha(); desenharLivro(); }; $('estilos').appendChild(b); });
  }
  [['i-titulo', 'titulo'], ['i-sub', 'subtitulo'], ['i-autor', 'autor'], ['i-cor', 'cor'], ['i-cortxt', 'corTexto']].forEach(([id, k]) => $(id).addEventListener('input', (e) => { doc.capa[k] = e.target.value; mudou(); desenharLivro(); if (k === 'titulo') listarLivros(); }));
  $('i-sinopse').addEventListener('input', (e) => { doc.contracapa.sinopse = e.target.value; mudou(); desenharLivro(); });
  $('i-img').onclick = () => $('i-arq').click();
  $('i-img-tirar').onclick = () => { doc.capa.imagem = ''; mudou(); desenharLivro(); };
  $('i-arq').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const url = URL.createObjectURL(f);
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
    const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url); doc.capa.imagem = cv.toDataURL('image/jpeg', .84); mudou(); desenharLivro(); e.target.value = '';
  };
  // girar: botões e arrastar
  let ry = -28;
  const girar = (v) => { ry = v; $('livro3d').style.setProperty('--ry', ry + 'deg'); };
  document.querySelectorAll('[data-giro]').forEach((b) => b.onclick = () => girar(+b.dataset.giro));
  $('cena3d').addEventListener('pointerdown', (e) => {
    const x0 = e.clientX, r0 = ry; $('livro3d').classList.add('arrastando'); $('cena3d').setPointerCapture(e.pointerId);
    const mv = (m) => girar(r0 + (m.clientX - x0) * .6);
    const up = () => { $('livro3d').classList.remove('arrastando'); $('cena3d').removeEventListener('pointermove', mv); $('cena3d').removeEventListener('pointerup', up); };
    $('cena3d').addEventListener('pointermove', mv); $('cena3d').addEventListener('pointerup', up);
  });
  $('cena3d').addEventListener('dblclick', () => { const p = todas()[0]; if (p) abrirCena(p[1].id); });
  $('abrir-livro').onclick = () => { const p = todas()[0]; if (p) abrirCena(p[1].id); };

  /* ================= sumário ================= */
  function desenharSumario() {
    const box = $('caps'); box.innerHTML = '';
    doc.capitulos.forEach((k, ki) => {
      const cap = document.createElement('div'); cap.className = 'cap';
      const cab = document.createElement('div'); cab.className = 'cap-cab';
      const seta = document.createElement('button'); seta.className = 'mini'; seta.textContent = k.aberto === false ? '▸' : '▾'; seta.onclick = () => { k.aberto = k.aberto === false; mudou(); desenharSumario(); };
      const nome = document.createElement('input'); nome.value = k.titulo; nome.oninput = () => { k.titulo = nome.value; mudou(); atualizarOnde(); };
      const sobe = document.createElement('button'); sobe.className = 'mini'; sobe.textContent = '↑'; sobe.title = 'Subir capítulo'; sobe.onclick = () => { if (ki) { doc.capitulos.splice(ki - 1, 0, doc.capitulos.splice(ki, 1)[0]); mudou(); desenharSumario(); } };
      const tira = document.createElement('button'); tira.className = 'mini'; tira.textContent = '✕'; tira.title = 'Excluir capítulo';
      tira.onclick = () => { if (!confirm('Excluir "' + k.titulo + '" e suas ' + k.cenas.length + ' cena(s)?')) return; doc.capitulos.splice(ki, 1); if (!cena()[1]) mostrar('livro'); mudou(); desenharSumario(); desenharLivro(); };
      cab.append(seta, nome, sobe, tira); cap.appendChild(cab);
      if (k.aberto !== false) {
        k.cenas.forEach((c, ci) => {
          const it = document.createElement('div'); it.className = 'cena-item' + (c.id === cenaSel ? ' on' : '');
          const t = document.createElement('span'); t.textContent = c.titulo || 'Sem título';
          const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = palavrasCena(c) ? palavrasCena(c) + ' pal.' : (c.modo === 'texto' ? 'texto' : 'plano');
          const sobe2 = document.createElement('button'); sobe2.className = 'mini'; sobe2.textContent = '↑'; sobe2.title = 'Subir cena';
          sobe2.onclick = (e) => { e.stopPropagation(); if (ci) { k.cenas.splice(ci - 1, 0, k.cenas.splice(ci, 1)[0]); } else if (ki) { doc.capitulos[ki - 1].cenas.push(k.cenas.splice(0, 1)[0]); } mudou(); desenharSumario(); };
          const tira2 = document.createElement('button'); tira2.className = 'mini'; tira2.textContent = '✕'; tira2.title = 'Excluir cena';
          tira2.onclick = (e) => { e.stopPropagation(); if (!confirm('Excluir a cena "' + c.titulo + '"?')) return; k.cenas.splice(ci, 1); if (c.id === cenaSel) mostrar('livro'); mudou(); desenharSumario(); };
          it.append(t, tag, sobe2, tira2); it.onclick = () => abrirCena(c.id); cap.appendChild(it);
        });
        const add = document.createElement('button'); add.className = 'add'; add.style.cssText = 'margin:.2rem .5rem .45rem 1rem;width:calc(100% - 1.5rem)'; add.textContent = '+ Cena';
        add.onclick = () => { const c = novaCena('Cena ' + (k.cenas.length + 1)); k.cenas.push(c); mudou(); abrirCena(c.id); };
        cap.appendChild(add);
      }
      box.appendChild(cap);
    });
  }
  $('add-cap').onclick = () => { const k = { id: uid('k'), titulo: 'Capítulo ' + (doc.capitulos.length + 1), aberto: true, cenas: [novaCena('Cena 1')] }; doc.capitulos.push(k); mudou(); abrirCena(k.cenas[0].id); };

  /* ================= cena ================= */
  function mostrar(qual) {
    $('vista-livro').classList.toggle('ver', qual === 'livro'); $('vista-cena').classList.toggle('ver', qual === 'cena');
    $('ver-livro').classList.toggle('on', qual === 'livro'); $('ver-cena').classList.toggle('on', qual === 'cena');
    if (qual === 'livro') { desenharLivro(); }
  }
  $('ver-livro').onclick = () => mostrar('livro');
  $('ver-cena').onclick = () => { if (cena()[1]) mostrar('cena'); };
  function atualizarOnde() { const [k, c] = cena(); if (!c) return; $('onde').textContent = (doc.capa.titulo || 'Livro') + ' · ' + k.titulo; }
  function desenharPontos(c) {
    const ul = $('pontos'); ul.innerHTML = '';
    if (!c.pontos.length) c.pontos.push('');
    c.pontos.forEach((p, i) => {
      const li = document.createElement('li'); const d = document.createElement('div'); d.className = 'ponto'; d.contentEditable = 'true'; d.dataset.dica = i ? 'Outro ponto…' : 'Um acontecimento, uma revelação, uma emoção…'; d.textContent = p;
      d.oninput = () => { c.pontos[i] = d.textContent; mudou(); };
      d.onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); c.pontos.splice(i + 1, 0, ''); mudou(); desenharPontos(c); ul.children[i + 1].querySelector('.ponto').focus(); }
        else if (e.key === 'Backspace' && !d.textContent && c.pontos.length > 1) { e.preventDefault(); c.pontos.splice(i, 1); mudou(); desenharPontos(c); const ant = ul.children[Math.max(0, i - 1)].querySelector('.ponto'); ant.focus(); getSelection().selectAllChildren(ant); getSelection().collapseToEnd(); }
      };
      li.appendChild(d); ul.appendChild(li);
    });
  }
  function modo(m) {
    const [, c] = cena(); if (!c) return; c.modo = m; mudou();
    $('m-cenas').classList.toggle('on', m === 'cenas'); $('m-texto').classList.toggle('on', m === 'texto');
    $('plano').hidden = m !== 'cenas'; $('escrita').hidden = m !== 'texto';
    if (m === 'texto') $('texto').focus();
  }
  $('m-cenas').onclick = () => modo('cenas'); $('m-texto').onclick = () => modo('texto');
  function abrirCena(id) {
    cenaSel = id; const [k, c] = cena(); if (!c) return;
    k.aberto = true; $('ver-cena').disabled = false;
    $('cena-titulo').value = c.titulo; atualizarOnde();
    $('p-intencao').value = c.intencao; $('p-planejamento').value = c.planejamento; $('p-detalhes').value = c.detalhes;
    desenharPontos(c); $('texto').innerHTML = limpar(c.texto);
    modo(c.modo || 'cenas'); alterado = alterado; contarCena(); desenharSumario(); mostrar('cena');
    $('palco').scrollTop = 0;
  }
  $('cena-titulo').oninput = (e) => { const [, c] = cena(); if (c) { c.titulo = e.target.value; mudou(); desenharSumario(); } };
  [['p-intencao', 'intencao'], ['p-planejamento', 'planejamento'], ['p-detalhes', 'detalhes']].forEach(([id, k]) => $(id).addEventListener('input', (e) => { const [, c] = cena(); if (c) { c[k] = e.target.value; mudou(); } }));
  function contarCena() { const [, c] = cena(); if (!c) return; const n = palavrasCena(c), tot = todas().reduce((s, [, x]) => s + palavrasCena(x), 0); $('palavras').textContent = n + ' palavras nesta cena · ' + tot.toLocaleString('pt-BR') + ' no livro'; }
  $('texto').addEventListener('input', () => { const [, c] = cena(); if (!c) return; c.texto = $('texto').innerHTML; mudou(); contarCena(); clearTimeout(contarCena.t); contarCena.t = setTimeout(desenharSumario, 1200); });
  $('texto').addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
  document.querySelectorAll('.ferr [data-c]').forEach((b) => b.onmousedown = (e) => {
    e.preventDefault(); const c = b.dataset.c;
    if (c === 'h2') document.execCommand('formatBlock', false, 'h2');
    else if (c === 'quote') document.execCommand('formatBlock', false, 'blockquote');
    else if (c === 'sep') document.execCommand('insertHTML', false, '<p style="text-align:center">✦ ✦ ✦</p><p><br></p>');
    else document.execCommand(c);
    $('texto').dispatchEvent(new Event('input'));
  });
  const vizinha = (d) => { const l = todas(), i = l.findIndex(([, c]) => c.id === cenaSel); return l[i + d]; };
  $('cena-ant').onclick = () => { const v = vizinha(-1); if (v) abrirCena(v[1].id); };
  $('cena-prox').onclick = () => { const v = vizinha(1); if (v) abrirCena(v[1].id); else aviso('Esta é a última cena. Crie outra no sumário.'); };
  $('papel').onchange = (e) => { doc.papel = e.target.value; $('folha').dataset.papel = doc.papel; mudou(); };

  /* ================= salvar / abrir ================= */
  const resumo = () => doc.capitulos.length + ' cap. · ' + todas().length + ' cenas · ' + todas().reduce((s, [, x]) => s + palavrasCena(x), 0) + ' palavras';
  async function salvar(silencioso, manter) {
    if (salvando) return; salvando = true; $('salvo').textContent = 'Salvando…';
    const corpo = JSON.stringify({ id: atual, titulo: doc.capa.titulo || 'Livro', resumo: resumo(), dados: doc });
    alterado = false;
    try {
      if (manter) { fetch(URL_DOCS, { method: 'POST', keepalive: corpo.length < 60000, credentials: 'same-origin', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF }, body: corpo }); return; }
      const novo = !atual, r = await api(URL_DOCS, { method: 'POST', body: corpo });
      atual = r.id; $('excluir').hidden = false; $('salvo').textContent = 'Salvo ✓';
      if (!silencioso) aviso('Livro salvo.'); if (novo) listarLivros(); avisarCartao();
    } catch (e) { alterado = true; $('salvo').textContent = 'Não salvou'; aviso(e.message); } finally { salvando = false; }
  }
  setInterval(() => { if (alterado && Date.now() - ultimo > 1500) salvar(true); }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && alterado) salvar(true); });
  addEventListener('pagehide', () => { if (alterado) salvar(true, true); });
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); salvar(false); } });
  function avisarCartao() { if (window.parent === window) return; const b = new URL(location.href).searchParams.get('bloco'); if (b) window.parent.postMessage({ wfPlugin: 'livro', bloco: b, projeto: atual }, location.origin); }
  let lista = [];
  async function listarLivros() {
    try { lista = await api(URL_DOCS); } catch (e) { return; }
    const s = $('livros'); s.innerHTML = '';
    const tem = lista.some((l) => l.id === atual);
    if (!tem) { const o = document.createElement('option'); o.value = ''; o.textContent = (doc.capa.titulo || 'Livro novo') + (atual ? '' : ' (novo)'); s.appendChild(o); }
    lista.forEach((l) => { const o = document.createElement('option'); o.value = l.id; o.textContent = l.id === atual ? (doc.capa.titulo || l.titulo) : l.titulo; o.selected = l.id === atual; s.appendChild(o); });
  }
  $('livros').onchange = (e) => { if (e.target.value) abrir(+e.target.value); };
  function carregar(d) {
    doc = Object.assign(novoLivro(), d || {});
    doc.capa = Object.assign(novoLivro().capa, doc.capa || {}); doc.contracapa = Object.assign({ sinopse: '' }, doc.contracapa || {});
    doc.capitulos = Array.isArray(doc.capitulos) && doc.capitulos.length ? doc.capitulos : novoLivro().capitulos;
    doc.capitulos.forEach((k) => { k.cenas = (k.cenas || []).map((c) => Object.assign(novaCena(), c, { pontos: Array.isArray(c.pontos) ? c.pontos : [''] })); });
    $('papel').value = doc.papel; $('folha').dataset.papel = doc.papel;
    cenaSel = null; $('ver-cena').disabled = true;
    preencherFicha(); desenharLivro(); desenharSumario(); mostrar('livro');
  }
  async function abrir(id) {
    if (alterado) await salvar(true);
    try { const r = await api(URL_DOCS + '/' + id); atual = r.id; carregar(r.dados); alterado = false; $('excluir').hidden = false; listarLivros(); avisarCartao(); }
    catch (e) { aviso(e.message); }
  }
  $('novo').onclick = async () => { if (alterado) await salvar(true); atual = null; carregar(null); $('excluir').hidden = true; mudou(); listarLivros(); };
  $('excluir').onclick = async () => {
    if (!atual || !confirm('Excluir o livro "' + doc.capa.titulo + '" inteiro?')) return;
    try { await api(URL_DOCS + '/' + atual, { method: 'DELETE' }); atual = null; alterado = false; carregar(null); $('excluir').hidden = true; listarLivros(); aviso('Livro excluído.'); } catch (e) { aviso(e.message); }
  };
  $('exportar').onclick = () => {
    const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let h = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(doc.capa.titulo)}</title><style>body{max-width:42rem;margin:3rem auto;padding:0 1rem;font:19px/1.8 Georgia,serif;color:#222}h1,h2{text-align:center}h1{font-size:2.4rem;margin-bottom:.2rem}.autor{text-align:center;letter-spacing:.2em;text-transform:uppercase;font-size:.85rem}h2{margin-top:4rem;page-break-before:always}h3{font-size:1.05rem;text-align:center;opacity:.7}.sinopse{font-style:italic;margin:3rem 0}</style></head><body>`;
    h += `<h1>${esc(doc.capa.titulo)}</h1>${doc.capa.subtitulo ? `<p style="text-align:center;font-style:italic">${esc(doc.capa.subtitulo)}</p>` : ''}<p class="autor">${esc(doc.capa.autor)}</p>`;
    if (doc.contracapa.sinopse) h += `<p class="sinopse">${esc(doc.contracapa.sinopse)}</p>`;
    doc.capitulos.forEach((k) => { h += `<h2>${esc(k.titulo)}</h2>`; k.cenas.forEach((c, i) => { if (i) h += '<h3>✦</h3>'; h += c.texto ? limpar(c.texto) : `<p><em>${esc(c.titulo)}</em> (cena ainda planejada)</p>`; }); });
    h += '</body></html>';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([h], { type: 'text/html' })); a.download = (doc.capa.titulo || 'livro').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').toLowerCase() + '.html'; a.click();
  };

  /* ================= inspiração dinâmica ================= */
  $('btn-insp').onclick = (e) => { e.stopPropagation(); $('pop-insp').classList.toggle('ver'); };
  document.addEventListener('click', (e) => { if (!$('pop-insp').contains(e.target) && e.target !== $('btn-insp')) $('pop-insp').classList.remove('ver'); });
  if (window.WFInspDin) WFInspDin.iniciar({
    url: @json(route('plugins.mesa-escrita.inspiracao-dinamica')),
    palco: $('palco'),
    evitar: () => { if ($('vista-cena').classList.contains('ver')) return $('folha').getBoundingClientRect(); const l = $('livro3d').getBoundingClientRect(), e = document.querySelector('.estante').getBoundingClientRect(); return { left: l.left - 20, right: e.right, top: e.top, bottom: e.bottom }; },
    config: $('pop-insp'),
    sem: () => (atual ? 'livro:' + atual : ''),
    inserir: (txt) => {
      const [, c] = cena(); if (!c) { aviso('Abra uma cena para usar o trecho.'); return; }
      if (c.modo === 'texto') { $('texto').focus(); document.execCommand('insertText', false, txt); $('texto').dispatchEvent(new Event('input')); }
      else { c.detalhes = (c.detalhes ? c.detalhes + '\n' : '') + txt; $('p-detalhes').value = c.detalhes; mudou(); aviso('Trecho guardado nos detalhes da cena.'); }
    },
    tema: { fundo: 'rgba(20,16,12,.92)', borda: 'rgba(212,175,95,.5)', tinta: '#f3ead7', destaque: '#e7c77a' },
  });

  const inicial = new URL(location.href).searchParams.get('projeto') || @json($docInicial);
  carregar(null);
  if (inicial) abrir(+inicial); else listarLivros();
})();
</script>
{{-- Escritorzinho: as palavras escritas nas cenas também contam na meta do dia --}}
@include('partials.escritorzinho-conta')
</body>
</html>
