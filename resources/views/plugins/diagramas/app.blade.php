{{-- Plugin "Melhores Diagramas": editor de diagramas UML (classes, componentes, casos de uso, sequência, atividades,
     estados, implantação, pacotes e objetos). O diagrama inteiro é um JSON {tipo, nos, ligacoes} guardado como documento
     do plugin (DocumentosController, plugin "diagramas"); salva sozinho e exporta SVG e PNG. --}}
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<meta name="robots" content="noindex">
<title>Melhores Diagramas · Work Flower</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<style>
  :root { --fundo:#0d1016; --painel:#151922; --linha:#272d39; --tinta:#e6e9ef; --tinta2:#8f98a8; --cor:#38bdf8; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: var(--fundo); color: var(--tinta); font: 14px 'DM Sans', system-ui, sans-serif; }
  body { display: grid; grid-template-rows: auto 1fr; }
  button, input, select, textarea { font: inherit; color: inherit; }
  .btn { background: var(--painel); border: 1px solid var(--linha); border-radius: .5rem; padding: .3rem .6rem; cursor: pointer; white-space: nowrap; }
  .btn:hover { border-color: var(--cor); } .btn.on { background: var(--cor); border-color: var(--cor); color: #06121a; }
  .campo { background: var(--painel); border: 1px solid var(--linha); border-radius: .5rem; padding: .3rem .5rem; }
  header { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; padding: .45rem .6rem; border-bottom: 1px solid var(--linha); }
  header .sep { width: 1px; height: 1.4rem; background: var(--linha); margin: 0 .15rem; }
  .pequeno { font-size: .78rem; color: var(--tinta2); }
  main { display: grid; grid-template-columns: 11.5rem minmax(0, 1fr) 15.5rem; min-height: 0; }
  @media (max-width: 860px) { main { grid-template-columns: 10rem minmax(0, 1fr); } aside.dir { display: none; } }
  /* janela pequena: barra numa linha só (rola para o lado), sem os botões menos usados nem a ajuda */
  @media (max-width: 700px), (max-height: 560px) {
    header { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding: .3rem .4rem; gap: .25rem; }
    header::-webkit-scrollbar { display: none; }
    header .sep, #duplicar, #ajustar, #grade, #rota, #svgBt, #novo, #salvo, #zoomTxt { display: none; }
    #titulo { width: 8rem !important; } #tipo { max-width: 9rem; }
    main { grid-template-columns: 8.5rem minmax(0, 1fr); }
    aside .dica { display: none; }
    .paleta button { font-size: .76rem; padding: .25rem .35rem; }
  }
  aside { padding: .55rem; overflow-y: auto; overflow-x: hidden; min-width: 0; border-right: 1px solid var(--linha); }
  aside.dir { border-right: 0; border-left: 1px solid var(--linha); }
  aside h3 { margin: .3rem 0 .4rem; font-size: .7rem; text-transform: uppercase; letter-spacing: .08em; color: var(--tinta2); }
  .paleta { display: grid; gap: .25rem; }
  .paleta button { text-align: left; background: var(--painel); border: 1px solid var(--linha); border-radius: .45rem; padding: .32rem .45rem; cursor: grab; font-size: .84rem; }
  .paleta button:hover { border-color: var(--cor); }
  /* os nomes das ligações nunca passam da coluna: duas colunas só quando cabem (~5rem cada), senão uma */
  .lig { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 5rem), 1fr)); gap: .25rem; }
  .lig button { font-size: .74rem; padding: .28rem .3rem; text-align: center; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .paleta button { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #palco { position: relative; overflow: hidden; background: #0f131b; touch-action: none; }
  #palco.grade { background-image: radial-gradient(#2a3140 1px, transparent 1px); background-size: 20px 20px; }
  svg#svg { width: 100%; height: 100%; display: block; user-select: none; }
  .no { cursor: move; } .no.sel .borda { stroke: var(--cor) !important; stroke-width: 2.4; }
  .ligacao { cursor: pointer; } .ligacao.sel path.linha { stroke: var(--cor) !important; }
  .ligacao path.toque { stroke: transparent; stroke-width: 12; fill: none; }
  .alca { fill: var(--cor); stroke: #06121a; cursor: nwse-resize; }
  .porto { fill: var(--cor); opacity: 0; cursor: crosshair; } .no:hover .porto { opacity: .85; }
  #editor { position: absolute; z-index: 5; display: none; background: var(--painel); border: 1px solid var(--cor); border-radius: .5rem; padding: .4rem; box-shadow: 0 10px 30px #000a; width: 18rem; }
  #editor textarea { width: 100%; min-height: 8rem; background: #0b0e14; border: 1px solid var(--linha); border-radius: .4rem; padding: .4rem; font: 13px 'JetBrains Mono', monospace; resize: vertical; }
  #editor .linha { display: flex; gap: .3rem; justify-content: flex-end; margin-top: .3rem; }
  .prop label { display: block; margin: .35rem 0 .15rem; font-size: .75rem; color: var(--tinta2); }
  .prop input, .prop select, .prop textarea { width: 100%; }
  .prop textarea { min-height: 5.5rem; font: 12.5px 'JetBrains Mono', monospace; }
  #aviso { position: fixed; bottom: 1rem; left: 50%; transform: translateX(-50%); background: var(--painel); border: 1px solid var(--linha); padding: .45rem .9rem; border-radius: .6rem; opacity: 0; transition: opacity .2s; pointer-events: none; z-index: 9; }
  #aviso.ver { opacity: 1; }
  #lista button { display: block; width: 100%; text-align: left; background: none; border: 0; padding: .28rem .35rem; border-radius: .35rem; cursor: pointer; color: var(--tinta2); font-size: .84rem; }
  #lista button:hover, #lista button.on { background: var(--painel); color: var(--tinta); }
  .dica { font-size: .74rem; color: var(--tinta2); line-height: 1.45; }
  body.cartao aside.dir { display: none; } body.cartao main { grid-template-columns: 9.5rem 1fr; }
</style>
</head>
<body class="{{ request()->boolean('cartao') ? 'cartao' : '' }}">
<header>
  <input class="campo" id="titulo" placeholder="Nome do diagrama" style="width:12rem" maxlength="120">
  <select class="campo" id="tipo" title="Tipo de diagrama UML">
    <option value="classe">Diagrama de classes</option>
    <option value="componente">Diagrama de componentes</option>
    <option value="caso">Casos de uso</option>
    <option value="sequencia">Diagrama de sequência</option>
    <option value="atividade">Diagrama de atividades</option>
    <option value="estado">Máquina de estados</option>
    <option value="implantacao">Diagrama de implantação</option>
    <option value="pacote">Diagrama de pacotes</option>
    <option value="objeto">Diagrama de objetos</option>
  </select>
  <span class="sep"></span>
  <button class="btn" id="desfazer" type="button" title="Ctrl+Z">↶</button>
  <button class="btn" id="refazer" type="button" title="Ctrl+Y">↷</button>
  <button class="btn" id="apagar" type="button" title="Delete">Apagar</button>
  <button class="btn" id="duplicar" type="button" title="Ctrl+D">Duplicar</button>
  <span class="sep"></span>
  <button class="btn" id="menos" type="button" title="Afastar">−</button>
  <span class="pequeno" id="zoomTxt">100%</span>
  <button class="btn" id="mais" type="button" title="Aproximar">+</button>
  <button class="btn" id="ajustar" type="button" title="Mostrar tudo">Ajustar</button>
  <button class="btn on" id="grade" type="button" title="Grade e encaixe">Grade</button>
  <select class="campo" id="rota" title="Desenho das ligações"><option value="reta">Ligações retas</option><option value="orto">Ligações em ângulo</option></select>
  <span class="sep"></span>
  <button class="btn" id="svgBt" type="button">SVG</button>
  <button class="btn" id="pngBt" type="button">PNG</button>
  <button class="btn" id="novo" type="button">Novo</button>
  <button class="btn" id="salvar" type="button" style="background:var(--cor);color:#06121a;border-color:var(--cor)">Salvar</button>
  <span class="pequeno" id="salvo"></span>
</header>
<main>
  <aside>
    <h3>Elementos</h3>
    <div class="paleta" id="paleta"></div>
    <h3 style="margin-top:.8rem">Ligações</h3>
    <div class="lig" id="ligs"></div>
    <p class="dica" style="margin-top:.6rem">Arraste um elemento para o quadro. Para ligar: escolha o tipo e arraste do ponto azul de um elemento até outro. Duplo clique edita o texto.</p>
  </aside>
  <div id="palco" class="grade">
    <svg id="svg" xmlns="http://www.w3.org/2000/svg"><defs id="defs"></defs><g id="mundo"></g></svg>
    <div id="editor"><textarea id="editorTxt" spellcheck="false"></textarea><div class="pequeno" id="editorDica"></div><div class="linha"><button class="btn" id="editorNao" type="button">Cancelar</button><button class="btn on" id="editorOk" type="button">OK (Ctrl+Enter)</button></div></div>
  </div>
  <aside class="dir">
    <h3>Seleção</h3>
    <div class="prop" id="prop"><p class="dica">Clique num elemento ou numa ligação para ver e mudar as propriedades.</p></div>
    <h3 style="margin-top:1rem">Meus diagramas</h3>
    <div id="lista"><span class="pequeno">Carregando…</span></div>
    <button class="btn" id="excluir" type="button" hidden style="margin-top:.4rem">Excluir este diagrama</button>
  </aside>
</main>
<div id="aviso"></div>
<script>
(function () {
  'use strict';
  const URL_DOCS = @json($urlDocs);
  const CSRF = document.querySelector('meta[name=csrf-token]').content;
  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const svg = $('svg'), mundo = $('mundo');
  const aviso = (t) => { const a = $('aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), 2200); };
  async function api(url, op = {}) {
    const r = await fetch(url, { credentials: 'same-origin', ...op, headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF, ...(op.headers || {}) } });
    if (r.status === 401 || r.status === 419) { location.reload(); throw new Error('Sessão expirada.'); }
    if (!r.ok) { let m = 'Não deu certo (' + r.status + ').'; try { m = (await r.json()).message || m; } catch (e) {} throw new Error(m); }
    return r.status === 204 ? null : r.json();
  }

  /* ================= elementos de cada diagrama ================= */
  // texto: para classes, "Nome\n--\natributos\n--\nmétodos" (linhas "--" separam os compartimentos)
  const EL = {
    classe:     { nome: 'Classe', w: 190, h: 110, texto: 'Pedido\n--\n- id: int\n- total: float\n--\n+ fechar(): void' },
    abstrata:   { nome: 'Classe abstrata', w: 190, h: 100, texto: 'Forma\n--\n# cor: string\n--\n+ area(): float', estereo: 'abstract' },
    interface:  { nome: 'Interface', w: 180, h: 80, texto: 'Pagavel\n--\n--\n+ pagar(valor: float): bool', estereo: 'interface' },
    enum:       { nome: 'Enumeração', w: 150, h: 100, texto: 'Status\n--\nABERTO\nPAGO\nCANCELADO', estereo: 'enumeration' },
    objeto:     { nome: 'Objeto', w: 180, h: 80, texto: 'pedido1 : Pedido\n--\nid = 42\ntotal = 99.90' },
    componente: { nome: 'Componente', w: 170, h: 70, texto: 'API de pagamentos' },
    interfaceBola: { nome: 'Interface fornecida', w: 26, h: 26, texto: 'IPagamento' },
    porta:      { nome: 'Porta', w: 18, h: 18, texto: '' },
    ator:       { nome: 'Ator', w: 60, h: 100, texto: 'Cliente' },
    caso:       { nome: 'Caso de uso', w: 170, h: 70, texto: 'Fazer pedido' },
    sistema:    { nome: 'Limite do sistema', w: 320, h: 300, texto: 'Loja virtual', fundo: true },
    vida:       { nome: 'Linha de vida', w: 130, h: 320, texto: ':Pedido' },
    vidaAtor:   { nome: 'Ator (sequência)', w: 90, h: 320, texto: 'Cliente' },
    ativacao:   { nome: 'Ativação', w: 14, h: 80, texto: '' },
    fragmento:  { nome: 'Fragmento (alt/loop)', w: 300, h: 140, texto: 'alt [pagamento aprovado]', fundo: true },
    inicio:     { nome: 'Início', w: 26, h: 26, texto: '' },
    fim:        { nome: 'Fim', w: 30, h: 30, texto: '' },
    acao:       { nome: 'Ação', w: 160, h: 56, texto: 'Validar pedido' },
    decisao:    { nome: 'Decisão', w: 70, h: 70, texto: '' },
    barra:      { nome: 'Bifurcação / junção', w: 160, h: 8, texto: '' },
    raia:       { nome: 'Raia', w: 240, h: 420, texto: 'Financeiro', fundo: true },
    estado:     { nome: 'Estado', w: 150, h: 64, texto: 'Aguardando pagamento\n--\nentry / avisar cliente' },
    no:         { nome: 'Nó', w: 200, h: 120, texto: '«device»\nServidor web' },
    artefato:   { nome: 'Artefato', w: 160, h: 60, texto: 'loja.war' },
    banco:      { nome: 'Banco de dados', w: 110, h: 90, texto: 'MySQL' },
    pacote:     { nome: 'Pacote', w: 220, h: 150, texto: 'dominio', fundo: true },
    nota:       { nome: 'Nota', w: 170, h: 70, texto: 'Comentário' },
  };
  const PALETA = {
    classe: ['classe', 'abstrata', 'interface', 'enum', 'pacote', 'nota'],
    componente: ['componente', 'interfaceBola', 'porta', 'artefato', 'banco', 'pacote', 'nota'],
    caso: ['ator', 'caso', 'sistema', 'nota'],
    sequencia: ['vidaAtor', 'vida', 'ativacao', 'fragmento', 'nota'],
    atividade: ['inicio', 'acao', 'decisao', 'barra', 'fim', 'raia', 'nota'],
    estado: ['inicio', 'estado', 'decisao', 'barra', 'fim', 'nota'],
    implantacao: ['no', 'artefato', 'componente', 'banco', 'nota'],
    pacote: ['pacote', 'classe', 'interface', 'nota'],
    objeto: ['objeto', 'classe', 'nota'],
  };
  // ligações: traço, ponta no destino, ponta na origem, rótulo padrão
  const LIG = {
    associacao:  { nome: 'Associação', traco: '', fim: '', ini: '' },
    navegavel:   { nome: 'Associação →', traco: '', fim: 'seta', ini: '' },
    heranca:     { nome: 'Herança', traco: '', fim: 'triangulo', ini: '' },
    realizacao:  { nome: 'Realização', traco: '7 5', fim: 'triangulo', ini: '' },
    dependencia: { nome: 'Dependência', traco: '7 5', fim: 'seta', ini: '' },
    agregacao:   { nome: 'Agregação', traco: '', fim: '', ini: 'losango' },
    composicao:  { nome: 'Composição', traco: '', fim: '', ini: 'losangoCheio' },
    include:     { nome: '«include»', traco: '7 5', fim: 'seta', ini: '', rotulo: '«include»' },
    extend:      { nome: '«extend»', traco: '7 5', fim: 'seta', ini: '', rotulo: '«extend»' },
    sincrona:    { nome: 'Mensagem', traco: '', fim: 'cheia', ini: '', rotulo: 'pagar()' },
    assincrona:  { nome: 'Assíncrona', traco: '', fim: 'seta', ini: '', rotulo: 'avisar()' },
    retorno:     { nome: 'Retorno', traco: '7 5', fim: 'seta', ini: '', rotulo: 'ok' },
    transicao:   { nome: 'Transição', traco: '', fim: 'cheia', ini: '' },
    ancora:      { nome: 'Nota (âncora)', traco: '3 4', fim: '', ini: '' },
  };
  const LIGS_DE = {
    classe: ['associacao', 'navegavel', 'heranca', 'realizacao', 'dependencia', 'agregacao', 'composicao', 'ancora'],
    componente: ['associacao', 'dependencia', 'realizacao', 'navegavel', 'ancora'],
    caso: ['associacao', 'include', 'extend', 'heranca', 'ancora'],
    sequencia: ['sincrona', 'assincrona', 'retorno', 'ancora'],
    atividade: ['transicao', 'ancora'], estado: ['transicao', 'ancora'],
    implantacao: ['associacao', 'dependencia', 'ancora'], pacote: ['dependencia', 'associacao', 'ancora'],
    objeto: ['associacao', 'navegavel', 'ancora'],
  };

  /* ================= estado ================= */
  let doc = novoDoc('classe'), atual = null, alterado = false, salvando = false, ultimo = 0;
  let sel = null; // {tipo:'no'|'lig', id}
  let ligTipo = 'associacao', zoom = 1, px = 0, py = 0, comGrade = true;
  const hist = [], futuro = [];
  function novoDoc(tipo) { return { tipo, nos: [], ligacoes: [], prox: 1, rota: 'reta' }; }
  const copia = (o) => JSON.parse(JSON.stringify(o));
  function guardar() { hist.push(JSON.stringify(doc)); if (hist.length > 80) hist.shift(); futuro.length = 0; }
  function mudou() { alterado = true; ultimo = Date.now(); $('salvo').textContent = ''; }
  const no = (id) => doc.nos.find((n) => n.id === id);
  const encaixe = (v) => comGrade ? Math.round(v / 10) * 10 : v;

  /* ================= desenho ================= */
  function el(tag, at = {}, pai) { const e = document.createElementNS(NS, tag); for (const k in at) if (at[k] !== undefined && at[k] !== null) e.setAttribute(k, at[k]); if (pai) pai.appendChild(e); return e; }
  function texto(pai, x, y, s, op = {}) {
    const t = el('text', { x, y, fill: op.cor || '#e6e9ef', 'font-size': op.tam || 13, 'font-family': op.mono ? 'JetBrains Mono, monospace' : 'DM Sans, sans-serif', 'font-weight': op.peso || 400, 'text-anchor': op.ancora || 'start', 'font-style': op.italico ? 'italic' : 'normal', 'text-decoration': op.sublinhado ? 'underline' : 'none', 'dominant-baseline': 'middle' }, pai);
    t.textContent = s; return t;
  }
  function marcadores() {
    const d = $('defs'); d.innerHTML = '';
    const m = (id, pathD, cheio, w = 12, h = 12, rx = 11) => { const mk = el('marker', { id, viewBox: '0 0 ' + w + ' ' + h, refX: rx, refY: h / 2, markerWidth: w, markerHeight: h, orient: 'auto-start-reverse', markerUnits: 'userSpaceOnUse' }, d); el('path', { d: pathD, fill: cheio ? '#cfd6e3' : '#0f131b', stroke: '#cfd6e3', 'stroke-width': 1.4 }, mk); };
    m('seta', 'M1 1 L11 6 L1 11', false); d.querySelector('#seta path').setAttribute('fill', 'none');
    m('cheia', 'M1 1 L11 6 L1 11 Z', true);
    m('triangulo', 'M1 1 L13 7 L1 13 Z', false, 14, 14, 13);
    m('losango', 'M1 7 L8 1 L15 7 L8 13 Z', false, 16, 14, 15);
    m('losangoCheio', 'M1 7 L8 1 L15 7 L8 13 Z', true, 16, 14, 15);
  }
  function compart(t) { const p = [[]]; for (const l of String(t || '').split('\n')) { if (l.trim() === '--') p.push([]); else p[p.length - 1].push(l); } return p; }

  function desenharNo(n, g) {
    const { x, y, w, h } = n, tp = n.el, cor = n.cor || '#1b2230', borda = n.borda || '#5b6b85';
    const B = (at) => el('rect', { x, y, width: w, height: h, fill: cor, stroke: borda, 'stroke-width': 1.5, class: 'borda', ...at }, g);
    if (['classe', 'abstrata', 'interface', 'enum', 'objeto', 'estado'].includes(tp)) {
      const partes = compart(n.texto), lh = 17, est = tp === 'estado';
      B(est ? { rx: 14 } : {});
      let cy = y + 8;
      const estereo = EL[tp].estereo || n.estereo;
      if (estereo) { texto(g, x + w / 2, cy + 6, '«' + estereo + '»', { ancora: 'middle', tam: 11, cor: '#9fb0c8' }); cy += lh; }
      const titulo = partes[0].join(' ') || EL[tp].nome;
      texto(g, x + w / 2, cy + 7, titulo, { ancora: 'middle', peso: 700, italico: tp === 'abstrata', sublinhado: tp === 'objeto' });
      cy += lh + 6;
      for (let i = 1; i < partes.length; i++) {
        el('line', { x1: x, y1: cy - 3, x2: x + w, y2: cy - 3, stroke: borda, 'stroke-width': 1.2 }, g);
        for (const l of partes[i]) { texto(g, x + 8, cy + 8, l, { mono: !est, tam: 12, italico: /\babstract\b|\{abstract\}/.test(l), sublinhado: /\bstatic\b|^\s*_/.test(l) }); cy += lh; }
        cy += 6;
      }
      if (tp !== 'estado' && partes.length < 3 && tp !== 'enum' && tp !== 'objeto') el('line', { x1: x, y1: Math.min(y + h - 4, cy + 4), x2: x + w, y2: Math.min(y + h - 4, cy + 4), stroke: borda, 'stroke-width': 1.2 }, g);
      n._hMin = cy - y + 6;
      return;
    }
    switch (tp) {
      case 'componente': {
        B({ rx: 3 }); const ix = x + w - 26, iy = y + 8;
        el('rect', { x: ix, y: iy, width: 16, height: 20, fill: cor, stroke: borda }, g); el('rect', { x: ix - 4, y: iy + 4, width: 8, height: 4, fill: cor, stroke: borda }, g); el('rect', { x: ix - 4, y: iy + 12, width: 8, height: 4, fill: cor, stroke: borda }, g);
        texto(g, x + w / 2 - 6, y + 14, '«component»', { ancora: 'middle', tam: 11, cor: '#9fb0c8' });
        linhasCentro(g, n, y + 22); break;
      }
      case 'interfaceBola': el('circle', { cx: x + w / 2, cy: y + h / 2, r: w / 2, fill: cor, stroke: borda, 'stroke-width': 1.5, class: 'borda' }, g); texto(g, x + w / 2, y + h + 12, n.texto, { ancora: 'middle', tam: 12 }); break;
      case 'porta': B({}); break;
      case 'ator': {
        const cx = x + w / 2, s = borda; el('rect', { x, y, width: w, height: h, fill: 'transparent', class: 'borda', stroke: 'transparent' }, g);
        el('circle', { cx, cy: y + 13, r: 11, fill: 'none', stroke: '#cfd6e3', 'stroke-width': 1.6 }, g);
        el('path', { d: `M${cx} ${y + 24} V${y + 56} M${x + 6} ${y + 36} H${x + w - 6} M${cx} ${y + 56} L${x + 8} ${y + 80} M${cx} ${y + 56} L${x + w - 8} ${y + 80}`, stroke: '#cfd6e3', 'stroke-width': 1.6, fill: 'none' }, g);
        texto(g, cx, y + 92, n.texto, { ancora: 'middle' }); void s; break;
      }
      case 'caso': el('ellipse', { cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2, fill: cor, stroke: borda, 'stroke-width': 1.5, class: 'borda' }, g); linhasCentro(g, n, y + h / 2, true); break;
      case 'sistema': case 'raia': case 'fragmento': {
        B({ fill: 'rgba(120,140,170,.05)' });
        if (tp === 'fragmento') { const t = n.texto.split('\n')[0]; const op = t.split(' ')[0]; el('path', { d: `M${x} ${y + 22} H${x + op.length * 8 + 16} l8 -8 V${y}`, fill: 'none', stroke: borda, 'stroke-width': 1.3 }, g); texto(g, x + 6, y + 11, op, { peso: 700, tam: 12 }); texto(g, x + op.length * 8 + 30, y + 11, t.slice(op.length).trim(), { tam: 12, cor: '#9fb0c8' }); }
        else if (tp === 'raia') { el('line', { x1: x, y1: y + 30, x2: x + w, y2: y + 30, stroke: borda }, g); texto(g, x + w / 2, y + 15, n.texto, { ancora: 'middle', peso: 700 }); }
        else texto(g, x + w / 2, y + 16, n.texto, { ancora: 'middle', peso: 700 });
        break;
      }
      case 'vida': case 'vidaAtor': {
        const cx = x + w / 2;
        if (tp === 'vida') { el('rect', { x, y, width: w, height: 40, fill: cor, stroke: borda, 'stroke-width': 1.5, class: 'borda' }, g); texto(g, cx, y + 20, n.texto, { ancora: 'middle', sublinhado: true }); }
        else { el('rect', { x, y, width: w, height: 70, fill: 'transparent', stroke: 'transparent', class: 'borda' }, g); el('circle', { cx, cy: y + 10, r: 9, fill: 'none', stroke: '#cfd6e3', 'stroke-width': 1.5 }, g); el('path', { d: `M${cx} ${y + 19} V${y + 42} M${cx - 14} ${y + 28} H${cx + 14} M${cx} ${y + 42} L${cx - 12} ${y + 58} M${cx} ${y + 42} L${cx + 12} ${y + 58}`, stroke: '#cfd6e3', 'stroke-width': 1.5, fill: 'none' }, g); texto(g, cx, y + 66, n.texto, { ancora: 'middle' }); }
        const topo = tp === 'vida' ? y + 40 : y + 74;
        el('line', { x1: cx, y1: topo, x2: cx, y2: y + h, stroke: '#7c8aa3', 'stroke-dasharray': '6 5', 'stroke-width': 1.3 }, g);
        el('rect', { x: cx - 8, y: topo, width: 16, height: y + h - topo, fill: 'transparent' }, g);
        break;
      }
      case 'ativacao': B({ fill: '#d7dde8', stroke: '#5b6b85' }); break;
      case 'inicio': el('circle', { cx: x + w / 2, cy: y + h / 2, r: w / 2, fill: '#e6e9ef', class: 'borda', stroke: '#e6e9ef' }, g); break;
      case 'fim': el('circle', { cx: x + w / 2, cy: y + h / 2, r: w / 2, fill: 'none', stroke: '#e6e9ef', 'stroke-width': 2, class: 'borda' }, g); el('circle', { cx: x + w / 2, cy: y + h / 2, r: w / 2 - 6, fill: '#e6e9ef' }, g); break;
      case 'acao': B({ rx: 16 }); linhasCentro(g, n, y + h / 2, true); break;
      case 'decisao': el('path', { d: `M${x + w / 2} ${y} L${x + w} ${y + h / 2} L${x + w / 2} ${y + h} L${x} ${y + h / 2} Z`, fill: cor, stroke: borda, 'stroke-width': 1.5, class: 'borda' }, g); if (n.texto) texto(g, x + w / 2, y + h / 2, n.texto, { ancora: 'middle', tam: 11 }); break;
      case 'barra': el('rect', { x, y, width: w, height: h, fill: '#e6e9ef', class: 'borda', stroke: '#e6e9ef' }, g); break;
      case 'no': {
        const d = 14; el('path', { d: `M${x} ${y + d} L${x + d} ${y} H${x + w} V${y + h - d} L${x + w - d} ${y + h} M${x + w} ${y} L${x + w - d} ${y + d}`, fill: '#141a25', stroke: borda, 'stroke-width': 1.4 }, g);
        el('rect', { x, y: y + d, width: w - d, height: h - d, fill: cor, stroke: borda, 'stroke-width': 1.5, class: 'borda' }, g);
        const ls = n.texto.split('\n'); ls.forEach((l, i) => texto(g, x + (w - d) / 2, y + d + 16 + i * 17, l, { ancora: 'middle', peso: i === ls.length - 1 ? 700 : 400, cor: i < ls.length - 1 ? '#9fb0c8' : '#e6e9ef', tam: i < ls.length - 1 ? 11 : 13 }));
        break;
      }
      case 'artefato': { B({}); const ix = x + w - 22, iy = y + 6; el('path', { d: `M${ix} ${iy} h10 l5 5 v15 h-15 Z M${ix + 10} ${iy} v5 h5`, fill: 'none', stroke: borda }, g); texto(g, x + w / 2 - 6, y + 14, '«artifact»', { ancora: 'middle', tam: 11, cor: '#9fb0c8' }); linhasCentro(g, n, y + 22); break; }
      case 'banco': { const ry = 10; el('path', { d: `M${x} ${y + ry} A${w / 2} ${ry} 0 0 1 ${x + w} ${y + ry} V${y + h - ry} A${w / 2} ${ry} 0 0 1 ${x} ${y + h - ry} Z`, fill: cor, stroke: borda, 'stroke-width': 1.5, class: 'borda' }, g); el('path', { d: `M${x} ${y + ry} A${w / 2} ${ry} 0 0 0 ${x + w} ${y + ry}`, fill: 'none', stroke: borda, 'stroke-width': 1.5 }, g); linhasCentro(g, n, y + h / 2 + 4, true); break; }
      case 'pacote': { const tw = Math.min(w * .45, 110); el('rect', { x, y, width: tw, height: 20, fill: cor, stroke: borda, 'stroke-width': 1.4 }, g); el('rect', { x, y: y + 20, width: w, height: h - 20, fill: 'rgba(120,140,170,.06)', stroke: borda, 'stroke-width': 1.5, class: 'borda' }, g); texto(g, x + 8, y + 10, n.texto, { peso: 700, tam: 12 }); break; }
      case 'nota': { const d = 14; el('path', { d: `M${x} ${y} H${x + w - d} L${x + w} ${y + d} V${y + h} H${x} Z M${x + w - d} ${y} V${y + d} H${x + w}`, fill: '#2b2a1c', stroke: '#9b9566', 'stroke-width': 1.3, class: 'borda' }, g); n.texto.split('\n').forEach((l, i) => texto(g, x + 8, y + 14 + i * 16, l, { tam: 12, cor: '#f2ecc0' })); break; }
      default: B({});
    }
  }
  function linhasCentro(g, n, cy, meio) {
    const ls = String(n.texto || '').split('\n'), lh = 16, ini = meio ? cy - (ls.length - 1) * lh / 2 : cy + 12;
    ls.forEach((l, i) => texto(g, n.x + n.w / 2, ini + i * lh, l, { ancora: 'middle', peso: i === 0 ? 600 : 400 }));
  }

  // ponto da borda do nó na direção de (tx, ty)
  function borda(n, tx, ty) {
    const cx = n.x + n.w / 2, cy = n.y + n.h / 2, dx = tx - cx, dy = ty - cy;
    if (!dx && !dy) return [cx, cy];
    if (['caso', 'inicio', 'fim', 'interfaceBola'].includes(n.el)) { const a = Math.atan2(dy, dx); return [cx + Math.cos(a) * n.w / 2, cy + Math.sin(a) * n.h / 2]; }
    if (n.el === 'vida' || n.el === 'vidaAtor') return [cx, Math.max(n.y + 50, Math.min(n.y + n.h, ty))];
    const sx = dx ? (n.w / 2) / Math.abs(dx) : Infinity, sy = dy ? (n.h / 2) / Math.abs(dy) : Infinity, s = Math.min(sx, sy);
    return [cx + dx * s, cy + dy * s];
  }
  function caminho(l) {
    const a = no(l.de), b = no(l.para); if (!a || !b) return null;
    // sequência: mensagens são horizontais, na altura escolhida
    if (doc.tipo === 'sequencia' && (a.el.startsWith('vida') || a.el === 'ativacao') && (b.el.startsWith('vida') || b.el === 'ativacao')) {
      const y = l.y ?? (Math.max(a.y, b.y) + 90), ax = a.x + a.w / 2, bx = b.x + b.w / 2;
      if (a === b) return { d: `M${ax} ${y} h40 v22 h-40`, mx: ax + 46, my: y + 11, pts: [[ax, y], [ax, y + 22]] };
      const x1 = ax + (bx > ax ? 8 : -8), x2 = bx + (bx > ax ? -8 : 8);
      return { d: `M${x1} ${y} L${x2} ${y}`, mx: (x1 + x2) / 2, my: y - 10, pts: [[x1, y], [x2, y]] };
    }
    const ac = [a.x + a.w / 2, a.y + a.h / 2], bc = [b.x + b.w / 2, b.y + b.h / 2];
    if (a === b) { const x = a.x + a.w, y = a.y + 14; return { d: `M${x} ${y} h30 v30 h-30`, mx: x + 34, my: y + 15, pts: [[x, y], [x, y + 30]] }; }
    if ((l.rota || doc.rota) === 'orto') {
      const horiz = Math.abs(bc[0] - ac[0]) > Math.abs(bc[1] - ac[1]);
      const p1 = horiz ? [bc[0] > ac[0] ? a.x + a.w : a.x, ac[1]] : [ac[0], bc[1] > ac[1] ? a.y + a.h : a.y];
      const p2 = horiz ? [bc[0] > ac[0] ? b.x : b.x + b.w, bc[1]] : [bc[0], bc[1] > ac[1] ? b.y : b.y + b.h];
      const m = horiz ? (p1[0] + p2[0]) / 2 : (p1[1] + p2[1]) / 2;
      const d = horiz ? `M${p1[0]} ${p1[1]} H${m} V${p2[1]} H${p2[0]}` : `M${p1[0]} ${p1[1]} V${m} H${p2[0]} V${p2[1]}`;
      return { d, mx: horiz ? m : (p1[0] + p2[0]) / 2, my: horiz ? (p1[1] + p2[1]) / 2 : m, pts: [p1, p2] };
    }
    const p1 = borda(a, bc[0], bc[1]), p2 = borda(b, ac[0], ac[1]);
    return { d: `M${p1[0]} ${p1[1]} L${p2[0]} ${p2[1]}`, mx: (p1[0] + p2[0]) / 2, my: (p1[1] + p2[1]) / 2, pts: [p1, p2] };
  }
  function desenharLig(l, g) {
    const c = caminho(l); if (!c) return;
    const t = LIG[l.tipo] || LIG.associacao;
    el('path', { d: c.d, class: 'toque' }, g);
    el('path', { d: c.d, class: 'linha', fill: 'none', stroke: '#cfd6e3', 'stroke-width': 1.5, 'stroke-dasharray': t.traco || null, 'marker-end': t.fim ? `url(#${t.fim})` : null, 'marker-start': t.ini ? `url(#${t.ini})` : null }, g);
    const rot = l.rotulo ?? t.rotulo;
    if (rot) { const tt = texto(g, c.mx, c.my - 9, rot, { ancora: 'middle', tam: 12, cor: '#dfe6f1' }); tt.setAttribute('paint-order', 'stroke'); tt.setAttribute('stroke', '#0f131b'); tt.setAttribute('stroke-width', 4); }
    const pontaTxt = (p, q, s) => { if (!s) return; const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1; const tx = texto(g, p[0] + dx / L * 18 - dy / L * 12, p[1] + dy / L * 18 + dx / L * 12, s, { ancora: 'middle', tam: 11.5, cor: '#b9c4d6' }); tx.setAttribute('paint-order', 'stroke'); tx.setAttribute('stroke', '#0f131b'); tx.setAttribute('stroke-width', 3); };
    pontaTxt(c.pts[0], c.pts[1], l.mIni); pontaTxt(c.pts[1], c.pts[0], l.mFim);
  }
  function render() {
    mundo.setAttribute('transform', `translate(${px} ${py}) scale(${zoom})`);
    mundo.innerHTML = '';
    const camadaFundo = el('g', {}, mundo), camadaLig = el('g', {}, mundo), camadaNos = el('g', {}, mundo);
    for (const n of doc.nos) {
      const g = el('g', { class: 'no' + (sel && sel.tipo === 'no' && sel.id === n.id ? ' sel' : ''), 'data-no': n.id }, EL[n.el]?.fundo ? camadaFundo : camadaNos);
      desenharNo(n, g);
      if (n._hMin && n.h < n._hMin) { n.h = n._hMin; return render(); }
      if (n.el !== 'porta') el('circle', { class: 'porto', cx: n.x + n.w, cy: n.y + n.h / 2, r: 6, 'data-porto': n.id }, g);
      if (sel && sel.tipo === 'no' && sel.id === n.id) el('rect', { class: 'alca', x: n.x + n.w - 5, y: n.y + n.h - 5, width: 10, height: 10, 'data-alca': n.id }, g);
    }
    for (const l of doc.ligacoes) desenharLig(l, el('g', { class: 'ligacao' + (sel && sel.tipo === 'lig' && sel.id === l.id ? ' sel' : ''), 'data-lig': l.id }, camadaLig));
    if (rascunho) el('path', { d: `M${rascunho.x1} ${rascunho.y1} L${rascunho.x2} ${rascunho.y2}`, stroke: '#38bdf8', 'stroke-width': 1.5, 'stroke-dasharray': '5 4', fill: 'none' }, mundo);
    $('zoomTxt').textContent = Math.round(zoom * 100) + '%';
    propriedades();
  }

  /* ================= paleta ================= */
  function montarPaleta() {
    const p = $('paleta'); p.innerHTML = '';
    for (const k of PALETA[doc.tipo]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = EL[k].nome; b.title = EL[k].nome; b.draggable = true;
      b.ondragstart = (e) => e.dataTransfer.setData('text/wf-uml', k);
      b.onclick = () => { const r = $('palco').getBoundingClientRect(); adicionar(k, (r.width / 2 - px) / zoom - EL[k].w / 2 + (Math.random() * 40 - 20), (r.height / 2 - py) / zoom - EL[k].h / 2 + (Math.random() * 40 - 20)); };
      p.appendChild(b);
    }
    const l = $('ligs'); l.innerHTML = '';
    if (!LIGS_DE[doc.tipo].includes(ligTipo)) ligTipo = LIGS_DE[doc.tipo][0];
    for (const k of LIGS_DE[doc.tipo]) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (k === ligTipo ? ' on' : ''); b.textContent = LIG[k].nome; b.title = LIG[k].nome;
      b.onclick = () => { ligTipo = k; if (sel && sel.tipo === 'lig') { guardar(); doc.ligacoes.find((x) => x.id === sel.id).tipo = k; mudou(); render(); } montarPaleta(); };
      l.appendChild(b);
    }
  }
  function adicionar(k, x, y) {
    guardar();
    const n = { id: doc.prox++, el: k, x: encaixe(x), y: encaixe(y), w: EL[k].w, h: EL[k].h, texto: EL[k].texto };
    doc.nos.push(n); sel = { tipo: 'no', id: n.id }; mudou(); render();
  }
  $('palco').addEventListener('dragover', (e) => e.preventDefault());
  $('palco').addEventListener('drop', (e) => { const k = e.dataTransfer.getData('text/wf-uml'); if (!EL[k]) return; e.preventDefault(); const [x, y] = mundoDe(e); adicionar(k, x - EL[k].w / 2, y - EL[k].h / 2); });

  /* ================= interação ================= */
  function mundoDe(e) { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left - px) / zoom, (e.clientY - r.top - py) / zoom]; }
  let arrasto = null, rascunho = null;
  svg.addEventListener('pointerdown', (e) => {
    fecharEditor(true);
    const alvo = e.target, [mx, my] = mundoDe(e);
    svg.setPointerCapture(e.pointerId);
    const porto = alvo.closest('[data-porto]'), alca = alvo.closest('[data-alca]'), g = alvo.closest('[data-no]'), lg = alvo.closest('[data-lig]');
    if (porto) { const n = no(+porto.dataset.porto); arrasto = { modo: 'ligar', de: n.id }; rascunho = { x1: n.x + n.w, y1: n.y + n.h / 2, x2: mx, y2: my }; return; }
    if (alca) { const n = no(+alca.dataset.alca); guardar(); arrasto = { modo: 'tam', n, w0: n.w, h0: n.h, mx, my }; return; }
    if (g) { const n = no(+g.dataset.no); sel = { tipo: 'no', id: n.id }; guardar(); arrasto = { modo: 'mover', n, dx: mx - n.x, dy: my - n.y, filhos: filhosDe(n), moveu: false }; render(); return; }
    if (lg) { sel = { tipo: 'lig', id: +lg.dataset.lig }; const l = doc.ligacoes.find((x) => x.id === sel.id); if (doc.tipo === 'sequencia') { guardar(); arrasto = { modo: 'msg', l, moveu: false }; } render(); return; }
    sel = null; arrasto = { modo: 'pan', x: e.clientX - px, y: e.clientY - py }; render();
  });
  // elementos de fundo (pacote, limite do sistema, raia, fragmento) levam junto o que está dentro
  function filhosDe(n) { if (!EL[n.el]?.fundo) return []; return doc.nos.filter((m) => m !== n && m.x >= n.x && m.y >= n.y && m.x + m.w <= n.x + n.w && m.y + m.h <= n.y + n.h).map((m) => ({ m, dx: m.x - n.x, dy: m.y - n.y })); }
  svg.addEventListener('pointermove', (e) => {
    if (!arrasto) return;
    const [mx, my] = mundoDe(e);
    if (arrasto.modo === 'pan') { px = e.clientX - arrasto.x; py = e.clientY - arrasto.y; render(); return; }
    if (arrasto.modo === 'mover') { const n = arrasto.n; n.x = encaixe(mx - arrasto.dx); n.y = encaixe(my - arrasto.dy); for (const f of arrasto.filhos) { f.m.x = n.x + f.dx; f.m.y = n.y + f.dy; } arrasto.moveu = true; render(); return; }
    if (arrasto.modo === 'tam') { const n = arrasto.n; n.w = Math.max(14, encaixe(arrasto.w0 + mx - arrasto.mx)); n.h = Math.max(8, encaixe(arrasto.h0 + my - arrasto.my)); render(); return; }
    if (arrasto.modo === 'msg') { arrasto.l.y = encaixe(my); arrasto.moveu = true; render(); return; }
    if (arrasto.modo === 'ligar') { rascunho.x2 = mx; rascunho.y2 = my; render(); }
  });
  svg.addEventListener('pointerup', (e) => {
    if (!arrasto) return;
    const a = arrasto; arrasto = null;
    if (a.modo === 'ligar') {
      rascunho = null;
      const alvo = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-no]');
      if (alvo) {
        guardar(); const [, my] = mundoDe(e);
        const l = { id: doc.prox++, de: a.de, para: +alvo.dataset.no, tipo: ligTipo };
        if (doc.tipo === 'sequencia') l.y = encaixe(my);
        doc.ligacoes.push(l); sel = { tipo: 'lig', id: l.id }; mudou();
      }
      render(); return;
    }
    if (a.modo === 'mover' && !a.moveu) hist.pop();
    if (a.modo === 'msg' && !a.moveu) hist.pop();
    if (a.modo !== 'pan' && (a.moveu || a.modo === 'tam')) mudou();
  });
  svg.addEventListener('dblclick', (e) => {
    const g = e.target.closest('[data-no]'), lg = e.target.closest('[data-lig]');
    if (g) editar(no(+g.dataset.no), e); else if (lg) editarLig(doc.ligacoes.find((x) => x.id === +lg.dataset.lig), e);
  });
  svg.addEventListener('wheel', (e) => {
    e.preventDefault(); const r = svg.getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top;
    const z = Math.max(.2, Math.min(4, zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
    px = cx - (cx - px) * z / zoom; py = cy - (cy - py) * z / zoom; zoom = z; render();
  }, { passive: false });

  /* edição de texto no lugar */
  let editando = null;
  const DICAS = { classe: 'Nome, depois "--" e os atributos, depois "--" e os métodos. Ex.: + nome: String · # calcular(): int · static em sublinhado.', abstrata: 'Métodos abstratos: escreva abstract no começo.', interface: 'Nome, "--", "--" e as operações.', enum: 'Nome, "--" e um valor por linha.', objeto: 'nome : Classe, "--" e atributo = valor.', estado: 'Nome, "--" e entry / do / exit.' };
  function editar(n, e) {
    const ed = $('editor'), r = $('palco').getBoundingClientRect();
    editando = { n }; $('editorTxt').value = n.texto; $('editorDica').textContent = DICAS[n.el] || '';
    ed.style.display = 'block'; ed.style.left = Math.min(r.width - 300, Math.max(4, e.clientX - r.left)) + 'px'; ed.style.top = Math.min(r.height - 220, Math.max(4, e.clientY - r.top)) + 'px';
    $('editorTxt').focus(); $('editorTxt').select();
  }
  function editarLig(l, e) {
    const r = $('palco').getBoundingClientRect(), ed = $('editor');
    editando = { l }; $('editorTxt').value = (l.rotulo ?? LIG[l.tipo]?.rotulo ?? '') + '\n' + (l.mIni || '') + '\n' + (l.mFim || '');
    $('editorDica').textContent = '1ª linha: rótulo · 2ª: multiplicidade na origem (ex.: 1) · 3ª: no destino (ex.: 0..*).';
    ed.style.display = 'block'; ed.style.left = Math.min(r.width - 300, Math.max(4, e.clientX - r.left)) + 'px'; ed.style.top = Math.min(r.height - 220, Math.max(4, e.clientY - r.top)) + 'px'; $('editorTxt').focus();
  }
  function fecharEditor(gravar) {
    if (!editando) return; const v = $('editorTxt').value;
    if (gravar) { guardar(); if (editando.n) editando.n.texto = v; else { const [r, a, b] = v.split('\n'); editando.l.rotulo = r || ''; editando.l.mIni = (a || '').trim(); editando.l.mFim = (b || '').trim(); } mudou(); }
    editando = null; $('editor').style.display = 'none'; render();
  }
  $('editorOk').onclick = () => fecharEditor(true); $('editorNao').onclick = () => fecharEditor(false);
  $('editorTxt').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); fecharEditor(true); } if (e.key === 'Escape') fecharEditor(false); e.stopPropagation(); });

  /* propriedades da seleção */
  function propriedades() {
    const p = $('prop');
    if (!sel) { p.innerHTML = '<p class="dica">Clique num elemento ou numa ligação para ver e mudar as propriedades. Arraste o fundo para mover a vista; a roda do mouse aproxima.</p>'; return; }
    if (p.dataset.de === sel.tipo + sel.id && p.contains(document.activeElement)) return;
    p.dataset.de = sel.tipo + sel.id;
    if (sel.tipo === 'no') {
      const n = no(sel.id); if (!n) { sel = null; return propriedades(); }
      p.innerHTML = `<div class="pequeno">${EL[n.el].nome}</div><label>Texto</label><textarea id="pTexto"></textarea><label>Cor de fundo</label><input type="color" id="pCor"><label>Largura × altura</label><div style="display:flex;gap:.3rem"><input class="campo" type="number" id="pW" min="8"><input class="campo" type="number" id="pH" min="8"></div><div style="display:flex;gap:.3rem;margin-top:.5rem"><button class="btn" id="pFrente" type="button">Para a frente</button><button class="btn" id="pTras" type="button">Para trás</button></div>`;
      $('pTexto').value = n.texto; $('pCor').value = n.cor || '#1b2230'; $('pW').value = n.w; $('pH').value = n.h;
      $('pTexto').oninput = () => { n.texto = $('pTexto').value; mudou(); render(); };
      $('pTexto').onfocus = () => guardar();
      $('pCor').oninput = () => { n.cor = $('pCor').value; mudou(); render(); };
      $('pW').onchange = () => { guardar(); n.w = Math.max(8, +$('pW').value || n.w); mudou(); render(); };
      $('pH').onchange = () => { guardar(); n.h = Math.max(8, +$('pH').value || n.h); mudou(); render(); };
      $('pFrente').onclick = () => { guardar(); doc.nos = doc.nos.filter((x) => x !== n).concat(n); mudou(); render(); };
      $('pTras').onclick = () => { guardar(); doc.nos = [n].concat(doc.nos.filter((x) => x !== n)); mudou(); render(); };
    } else {
      const l = doc.ligacoes.find((x) => x.id === sel.id); if (!l) { sel = null; return propriedades(); }
      p.innerHTML = `<label>Tipo</label><select class="campo" id="lTipo"></select><label>Rótulo</label><input class="campo" id="lRot"><label>Multiplicidade na origem</label><input class="campo" id="lIni" placeholder="ex.: 1"><label>Multiplicidade no destino</label><input class="campo" id="lFim" placeholder="ex.: 0..*"><label>Desenho</label><select class="campo" id="lRota"><option value="">Como o diagrama</option><option value="reta">Reta</option><option value="orto">Em ângulo</option></select><button class="btn" id="lInv" type="button" style="margin-top:.5rem">Inverter sentido</button>`;
      for (const k of Object.keys(LIG)) { const o = document.createElement('option'); o.value = k; o.textContent = LIG[k].nome; $('lTipo').appendChild(o); }
      $('lTipo').value = l.tipo; $('lRot').value = l.rotulo ?? LIG[l.tipo]?.rotulo ?? ''; $('lIni').value = l.mIni || ''; $('lFim').value = l.mFim || ''; $('lRota').value = l.rota || '';
      const muda = (f) => () => { guardar(); f(); mudou(); render(); };
      $('lTipo').onchange = muda(() => { l.tipo = $('lTipo').value; delete l.rotulo; });
      $('lRot').oninput = () => { l.rotulo = $('lRot').value; mudou(); render(); };
      $('lIni').oninput = () => { l.mIni = $('lIni').value; mudou(); render(); };
      $('lFim').oninput = () => { l.mFim = $('lFim').value; mudou(); render(); };
      $('lRota').onchange = muda(() => { l.rota = $('lRota').value || undefined; });
      $('lInv').onclick = muda(() => { [l.de, l.para] = [l.para, l.de]; [l.mIni, l.mFim] = [l.mFim, l.mIni]; });
    }
  }

  /* ================= ações ================= */
  function apagar() {
    if (!sel) return; guardar();
    if (sel.tipo === 'no') { doc.nos = doc.nos.filter((n) => n.id !== sel.id); doc.ligacoes = doc.ligacoes.filter((l) => l.de !== sel.id && l.para !== sel.id); }
    else doc.ligacoes = doc.ligacoes.filter((l) => l.id !== sel.id);
    sel = null; mudou(); render();
  }
  function duplicar() { if (!sel || sel.tipo !== 'no') return; const n = no(sel.id); guardar(); const c = { ...copia(n), id: doc.prox++, x: n.x + 30, y: n.y + 30 }; doc.nos.push(c); sel = { tipo: 'no', id: c.id }; mudou(); render(); }
  function voltar(de, para) { if (!de.length) return; para.push(JSON.stringify(doc)); doc = JSON.parse(de.pop()); sel = null; $('tipo').value = doc.tipo; montarPaleta(); mudou(); render(); }
  $('desfazer').onclick = () => voltar(hist, futuro); $('refazer').onclick = () => voltar(futuro, hist);
  $('apagar').onclick = apagar; $('duplicar').onclick = duplicar;
  $('mais').onclick = () => { zoom = Math.min(4, zoom * 1.2); render(); }; $('menos').onclick = () => { zoom = Math.max(.2, zoom / 1.2); render(); };
  $('grade').onclick = () => { comGrade = !comGrade; $('grade').classList.toggle('on', comGrade); $('palco').classList.toggle('grade', comGrade); };
  $('rota').onchange = () => { guardar(); doc.rota = $('rota').value; mudou(); render(); };
  function limites() { if (!doc.nos.length) return { x: 0, y: 0, w: 600, h: 400 }; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const n of doc.nos) { a = Math.min(a, n.x); b = Math.min(b, n.y); c = Math.max(c, n.x + n.w); d = Math.max(d, n.y + n.h + 20); } return { x: a - 30, y: b - 30, w: c - a + 60, h: d - b + 60 }; }
  function ajustar() { const r = svg.getBoundingClientRect(), L = limites(); zoom = Math.max(.2, Math.min(1.6, Math.min(r.width / L.w, r.height / L.h))); px = (r.width - L.w * zoom) / 2 - L.x * zoom; py = (r.height - L.h * zoom) / 2 - L.y * zoom; render(); }
  $('ajustar').onclick = ajustar;
  $('tipo').onchange = () => { guardar(); doc.tipo = $('tipo').value; montarPaleta(); mudou(); render(); };
  document.addEventListener('keydown', (e) => {
    if (editando || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (c && k === 'z') { e.preventDefault(); voltar(hist, futuro); }
    else if (c && (k === 'y' || (e.shiftKey && k === 'z'))) { e.preventDefault(); voltar(futuro, hist); }
    else if (c && k === 'd') { e.preventDefault(); duplicar(); }
    else if (c && k === 's') { e.preventDefault(); salvar(false); }
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); apagar(); }
    else if (sel && sel.tipo === 'no' && k.startsWith('arrow')) { e.preventDefault(); const n = no(sel.id), p = e.shiftKey ? 10 : 1; guardar(); if (k === 'arrowleft') n.x -= p; if (k === 'arrowright') n.x += p; if (k === 'arrowup') n.y -= p; if (k === 'arrowdown') n.y += p; mudou(); render(); }
  });

  /* exportar */
  function svgTexto() {
    const L = limites(), c = svg.cloneNode(true);
    c.querySelector('#mundo').setAttribute('transform', `translate(${-L.x} ${-L.y})`);
    c.querySelectorAll('.porto, .alca, .toque').forEach((x) => x.remove());
    c.setAttribute('width', L.w); c.setAttribute('height', L.h); c.setAttribute('viewBox', `0 0 ${L.w} ${L.h}`);
    c.insertBefore(Object.assign(document.createElementNS(NS, 'rect'), {}), c.firstChild).setAttribute('style', '');
    const fundo = c.firstChild; fundo.setAttribute('width', '100%'); fundo.setAttribute('height', '100%'); fundo.setAttribute('fill', '#0f131b');
    return { txt: '<'+'?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(c), L };
  }
  const nomeArq = () => ($('titulo').value.trim() || 'diagrama').replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'diagrama';
  function baixar(url, nome) { const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); }
  $('svgBt').onclick = () => { const { txt } = svgTexto(); baixar(URL.createObjectURL(new Blob([txt], { type: 'image/svg+xml' })), nomeArq() + '.svg'); };
  $('pngBt').onclick = () => {
    const { txt, L } = svgTexto(), img = new Image(), esc = 2;
    img.onload = () => { const cv = document.createElement('canvas'); cv.width = L.w * esc; cv.height = L.h * esc; const cx = cv.getContext('2d'); cx.scale(esc, esc); cx.drawImage(img, 0, 0); cv.toBlob((b) => baixar(URL.createObjectURL(b), nomeArq() + '.png'), 'image/png'); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt);
  };

  /* ================= salvar / abrir ================= */
  const resumo = () => ($('tipo').selectedOptions[0]?.textContent || '') + ' · ' + doc.nos.length + ' elemento(s)';
  async function salvar(silencioso, manter) {
    if (salvando) return; salvando = true; $('salvo').textContent = 'Salvando…';
    const corpo = JSON.stringify({ id: atual, titulo: $('titulo').value || 'Diagrama', resumo: resumo(), dados: { ...doc, nos: doc.nos.map(({ _hMin, ...n }) => n) } });
    alterado = false;
    try {
      if (manter) { fetch(URL_DOCS, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF }, body: corpo }); return; }
      const novo = !atual, r = await api(URL_DOCS, { method: 'POST', body: corpo });
      atual = r.id; if (document.activeElement !== $('titulo')) $('titulo').value = r.titulo; $('excluir').hidden = false; $('salvo').textContent = 'Salvo ✓';
      if (!silencioso) aviso('Diagrama salvo.'); if (novo || !silencioso) listar(); avisarCartao();
    } catch (e) { alterado = true; $('salvo').textContent = 'Não salvou'; aviso(e.message); } finally { salvando = false; }
  }
  setInterval(() => { if (alterado && !arrasto && !editando && Date.now() - ultimo > 1500) salvar(true); }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && alterado) salvar(true); });
  addEventListener('pagehide', () => { if (alterado) salvar(true, true); });
  $('titulo').addEventListener('input', mudou);
  $('salvar').onclick = () => salvar(false);
  function avisarCartao() { if (window.parent === window) return; const b = new URL(location.href).searchParams.get('bloco'); if (b) window.parent.postMessage({ wfPlugin: 'diagramas', bloco: b, projeto: atual }, location.origin); }
  async function listar() {
    try {
      const l = await api(URL_DOCS); const c = $('lista'); c.innerHTML = l.length ? '' : '<span class="pequeno">Nenhum diagrama ainda.</span>';
      l.forEach((d) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d.titulo; b.title = d.resumo || ''; b.className = d.id === atual ? 'on' : ''; b.onclick = () => abrir(d.id); c.appendChild(b); });
    } catch (e) { $('lista').textContent = e.message; }
  }
  async function abrir(id) {
    if (alterado) await salvar(true);
    try {
      const r = await api(URL_DOCS + '/' + id); atual = r.id; $('titulo').value = r.titulo;
      doc = Object.assign(novoDoc(r.dados.tipo || 'classe'), r.dados); hist.length = 0; futuro.length = 0; sel = null; alterado = false;
      $('tipo').value = doc.tipo; $('rota').value = doc.rota || 'reta'; $('excluir').hidden = false; montarPaleta(); render(); ajustar(); listar(); avisarCartao();
    } catch (e) { aviso(e.message); }
  }
  $('novo').onclick = async () => { if (alterado) await salvar(true); atual = null; doc = novoDoc($('tipo').value); $('titulo').value = ''; hist.length = 0; sel = null; $('excluir').hidden = true; montarPaleta(); exemplo(); render(); listar(); };
  $('excluir').onclick = async () => {
    if (!atual || !confirm('Excluir este diagrama?')) return;
    try { await api(URL_DOCS + '/' + atual, { method: 'DELETE' }); atual = null; doc = novoDoc(doc.tipo); alterado = false; $('titulo').value = ''; $('excluir').hidden = true; render(); listar(); aviso('Diagrama excluído.'); } catch (e) { aviso(e.message); }
  };
  // diagrama inicial de exemplo (só quando não há nenhum aberto)
  function exemplo() {
    if (doc.tipo !== 'classe' || doc.nos.length) return;
    const a = { id: doc.prox++, el: 'classe', x: 60, y: 60, w: 200, h: 120, texto: 'Pedido\n--\n- id: int\n- total: float\n--\n+ fechar(): void\n+ pagar(p: Pagamento): bool' };
    const b = { id: doc.prox++, el: 'classe', x: 360, y: 60, w: 190, h: 100, texto: 'ItemPedido\n--\n- quantidade: int\n- preco: float\n--\n+ subtotal(): float' };
    const c = { id: doc.prox++, el: 'interface', x: 60, y: 260, w: 200, h: 80, texto: 'Pagamento\n--\n--\n+ processar(): bool' };
    const d = { id: doc.prox++, el: 'classe', x: 60, y: 420, w: 200, h: 80, texto: 'PagamentoPix\n--\n- chave: string\n--\n+ processar(): bool' };
    doc.nos.push(a, b, c, d);
    doc.ligacoes.push({ id: doc.prox++, de: a.id, para: b.id, tipo: 'composicao', mIni: '1', mFim: '1..*' }, { id: doc.prox++, de: a.id, para: c.id, tipo: 'dependencia', rotulo: 'usa' }, { id: doc.prox++, de: d.id, para: c.id, tipo: 'realizacao' });
  }
  // o endereço acompanha o diagrama aberto (atalhos levam direto a ele)
  setInterval(() => { try { const u = new URL(location.href); if (atual && u.searchParams.get('doc') !== String(atual)) { u.searchParams.set('doc', atual); history.replaceState(history.state, '', u); } } catch (e) {} }, 1000);

  marcadores(); montarPaleta();
  const inicial = new URL(location.href).searchParams.get('projeto') || @json($docInicial);
  if (inicial) abrir(+inicial); else { exemplo(); render(); setTimeout(ajustar, 50); }
  listar();
})();
</script>
@include('partials.escritorzinho-conta')
</body>
</html>
