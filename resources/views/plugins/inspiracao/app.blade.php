{{-- Plugin "Canto de Escrita" (inspiracao): editor de foco com sons ambiente sintetizados (Web Audio, sem arquivos),
     inspirações sorteadas e meta de palavras. Textos guardados na conta (DocumentosController). Abre como aba ou cartão. --}}
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<meta name="robots" content="noindex">
<title>Canto de Escrita · Work Flower</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  :root { --fundo:#0d0b14; --papel:#15121f; --linha:#2a2438; --tinta:#ece8f5; --tinta2:#9a92ad; --cor:#8b5cf6; --cor2:#c4b5fd; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: var(--fundo); color: var(--tinta); font-family: 'DM Sans', system-ui, sans-serif; }
  body { display: grid; grid-template-rows: auto 1fr; transition: background 1.2s; }
  body[data-amb="chuva"] { --fundo:#0b1018; } body[data-amb="lareira"] { --fundo:#170d08; } body[data-amb="floresta"] { --fundo:#0a130c; }
  body[data-amb="ondas"] { --fundo:#081218; } body[data-amb="cafe"] { --fundo:#14100c; }
  header { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; padding: .55rem .7rem; border-bottom: 1px solid var(--linha); }
  input, select, button, textarea { font: inherit; color: inherit; }
  .campo { background: var(--papel); border: 1px solid var(--linha); border-radius: .55rem; padding: .35rem .55rem; }
  .btn { background: var(--papel); border: 1px solid var(--linha); border-radius: .55rem; padding: .35rem .7rem; cursor: pointer; }
  .btn:hover { border-color: var(--cor); } .btn.on { background: var(--cor); border-color: var(--cor); color: #fff; }
  .prim { background: var(--cor); border-color: var(--cor); color: #fff; }
  #titulo { flex: 1; min-width: 9rem; }
  main { display: grid; grid-template-columns: minmax(0, 1fr) 17rem; min-height: 0; }
  @media (max-width: 760px) { main { grid-template-columns: 1fr; } aside { order: -1; max-height: 40vh; } }
  body.foco aside, body.foco header .so-normal { display: none; } body.foco main { grid-template-columns: 1fr; }
  .folha { overflow: auto; padding: 2rem clamp(1rem, 6vw, 5rem); }
  #texto { width: 100%; min-height: 100%; resize: none; border: 0; outline: 0; background: transparent; font: 1.15rem/1.85 'Literata', Georgia, serif; caret-color: var(--cor2); }
  aside { border-left: 1px solid var(--linha); overflow: auto; padding: .8rem; display: flex; flex-direction: column; gap: .9rem; }
  h3 { margin: 0 0 .4rem; font-size: .72rem; text-transform: uppercase; letter-spacing: .08em; color: var(--tinta2); }
  .sons { display: grid; grid-template-columns: repeat(3, 1fr); gap: .35rem; }
  .sons .btn { font-size: .8rem; padding: .45rem .2rem; text-align: center; }
  .insp { background: var(--papel); border: 1px dashed var(--cor); border-radius: .7rem; padding: .7rem; font: italic .98rem/1.5 'Literata', serif; min-height: 4.5rem; }
  .insp small { display: block; font: 600 .68rem 'DM Sans'; text-transform: uppercase; letter-spacing: .08em; color: var(--cor2); margin-bottom: .3rem; font-style: normal; }
  .barra { height: .45rem; border-radius: 9px; background: var(--linha); overflow: hidden; } .barra i { display: block; height: 100%; width: 0; background: var(--cor); transition: width .3s; }
  .pequeno { font-size: .78rem; color: var(--tinta2); }
  #lista { display: flex; flex-direction: column; gap: .25rem; }
  #lista button { text-align: left; background: none; border: 0; padding: .3rem .4rem; border-radius: .4rem; cursor: pointer; color: var(--tinta2); font-size: .85rem; }
  #lista button:hover, #lista button.on { background: var(--papel); color: var(--tinta); }
  #aviso { position: fixed; bottom: 1rem; left: 50%; transform: translateX(-50%); background: var(--cor); color: #fff; padding: .45rem .9rem; border-radius: .6rem; font-size: .85rem; opacity: 0; transition: opacity .3s; pointer-events: none; }
  #aviso.ver { opacity: 1; }
  input[type=range] { accent-color: var(--cor); width: 100%; }
  #lista .pasta { display: flex; align-items: center; gap: .2rem; margin-top: .35rem; border-radius: .45rem; }
  #lista .pasta.on .nomePasta { color: var(--cor, #c4b5fd); font-weight: 700; }
  #lista .pasta button { background: none; border: 0; color: inherit; cursor: pointer; font: inherit; padding: .15rem .2rem; }
  #lista .nomePasta { flex: 1; text-align: left; } #lista .mini { opacity: .55; font-size: .75rem; } #lista .mini:hover { opacity: 1; }
  #lista .arquivos { margin-left: 1.1rem; display: grid; gap: .15rem; }
  #lista .arq { display: flex; gap: .25rem; align-items: center; } #lista .arq > button { flex: 1; }
  #lista .mover { width: 2.2rem; background: transparent; color: inherit; border: 1px solid #ffffff22; border-radius: .35rem; font-size: .75rem; }
</style>
    <script src="{{ asset('js/i18n.js') }}?v={{ @filemtime(public_path('js/i18n.js')) }}" data-base="{{ asset('i18n') }}/" data-v="{{ @filemtime(public_path('i18n/en.json')) }}"></script>
</head>
<body data-amb="">
<header>
  <input id="titulo" class="campo" placeholder="Título do texto" maxlength="120">
  <span class="pequeno" id="contagem">0 palavras</span>
  <button class="btn so-normal" id="novo" type="button">Novo</button>
  <button class="btn prim" id="salvar" type="button" title="Ctrl+S">Salvar</button>
  <button class="btn" id="foco" type="button" title="Esconde tudo menos o texto (Esc sai)">Foco</button>
</header>
<main>
  <div class="folha" id="folha-canto" style="position:relative"><textarea id="texto" placeholder="Comece por qualquer lugar. Se travar, sorteie uma inspiração ao lado." spellcheck="true"></textarea></div>
  <aside>
    <section>
      <h3>Som ambiente</h3>
      <div class="sons" id="sons">
        <button class="btn" data-som="chuva" type="button">🌧 Chuva</button>
        <button class="btn" data-som="cafe" type="button">☕ Café</button>
        <button class="btn" data-som="lareira" type="button">🔥 Lareira</button>
        <button class="btn" data-som="floresta" type="button">🌲 Floresta</button>
        <button class="btn" data-som="ondas" type="button">🌊 Ondas</button>
        <button class="btn" data-som="passaros" type="button">🐦 Pássaros</button>
        <button class="btn" data-som="rio" type="button">🏞 Rio</button>
        <button class="btn" data-som="" type="button">🔇 Silêncio</button>
      </div>
      <label class="pequeno">Volume <input type="range" id="volume" min="0" max="1" step="0.01" value="0.5"></label>
    </section>
    <section>
      <h3>Inspiração</h3>
      <div class="insp" id="insp"><small>Clique em sortear</small>Uma frase, uma cena ou um personagem para destravar.</div>
      <div style="display:flex;gap:.35rem;margin-top:.4rem;flex-wrap:wrap">
        <select id="tipoInsp" class="campo" style="flex:1"><option value="">Qualquer</option><option value="cena">Cena</option><option value="personagem">Personagem</option><option value="frase">Primeira frase</option><option value="palavras">Três palavras</option><option value="restricao">Desafio</option></select>
        <button class="btn" id="sortear" type="button">Sortear</button>
        <button class="btn" id="usar" type="button" title="Põe a inspiração no texto">Usar</button>
      </div>
    </section>
    <section>
      <h3>Meta de hoje</h3>
      <div class="barra"><i id="metaBarra"></i></div>
      <div class="pequeno" style="display:flex;justify-content:space-between;margin-top:.3rem"><span id="metaTxt">0 de 500</span>
        <span>meta <input id="meta" type="number" min="50" max="20000" step="50" value="500" class="campo" style="width:5.5rem;padding:.1rem .3rem"></span></div>
    </section>
    <section>
      <h3 style="display:flex;justify-content:space-between;align-items:center">Projetos <button class="btn" id="novaPasta" type="button" style="padding:.15rem .5rem;font-size:.75rem">+ Projeto</button></h3>
      <div id="lista"><span class="pequeno">Carregando…</span></div>
      <button class="btn" id="excluir" type="button" hidden style="margin-top:.5rem">Excluir este texto</button>
    </section>
    <section id="insp-din-config"></section>
  </aside>
</main>
<div id="aviso"></div>
<script>
(function () {
  'use strict';
  const URL_DOCS = @json($urlDocs);
  const CSRF = document.querySelector('meta[name=csrf-token]').content;
  const $ = (id) => document.getElementById(id);
  const texto = $('texto'), titulo = $('titulo');
  let atual = null, alterado = false, tSalvar = 0;

  const aviso = (m) => { const a = $('aviso'); a.textContent = m; a.classList.add('ver'); clearTimeout(a._t); a._t = setTimeout(() => a.classList.remove('ver'), 2200); };
  const api = async (u, o = {}) => {
    const r = await fetch(u, { credentials: 'same-origin', ...o, headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF, ...(o.headers || {}) } });
    if (r.status === 204) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || 'Não deu certo agora.');
    return j;
  };
  const palavras = (s) => (s.trim().match(/\S+/g) || []).length;

  /* ---------- meta do dia (no navegador) ---------- */
  const hoje = () => new Date().toISOString().slice(0, 10);
  const lerMeta = () => { try { return JSON.parse(localStorage.getItem('wf-canto-meta') || '{}'); } catch { return {}; } };
  let meta = lerMeta(); if (meta.dia !== hoje()) meta = { dia: hoje(), feitas: 0, alvo: meta.alvo || 500 };
  $('meta').value = meta.alvo;
  let base = palavras(texto.value);
  const gravarMeta = () => { try { localStorage.setItem('wf-canto-meta', JSON.stringify(meta)); } catch {} };
  function contar() {
    const n = palavras(texto.value);
    $('contagem').textContent = n + (n === 1 ? ' palavra' : ' palavras');
    if (n > base) { meta.feitas += n - base; gravarMeta(); }
    base = n;
    const p = Math.min(100, Math.round(100 * meta.feitas / meta.alvo));
    $('metaBarra').style.width = p + '%';
    $('metaTxt').textContent = meta.feitas + ' de ' + meta.alvo + (p >= 100 ? ' ✓' : '');
  }
  $('meta').addEventListener('change', () => { meta.alvo = Math.max(50, +$('meta').value || 500); gravarMeta(); contar(); });

  /* ---------- textos ---------- */
  /* projetos: pastas que organizam os arquivos de escrita (guardadas na conta) */
  const URL_PASTAS = @json(route('plugins.inspiracao.pastas'));
  let pastas = [], pastaAtual = null, docsCache = [];
  const fechadas = new Set(JSON.parse(localStorage.getItem('wf-canto-fechadas') || '[]'));
  const guardarFechadas = () => { try { localStorage.setItem('wf-canto-fechadas', JSON.stringify([...fechadas])); } catch (e) {} };
  async function gravarPastas() { pastas = await api(URL_PASTAS, { method: 'POST', body: JSON.stringify({ pastas }) }); }
  function el(tag, props = {}, filhos = []) { const e = Object.assign(document.createElement(tag), props); filhos.forEach((f) => e.append(f)); return e; }
  function desenharLista() {
    const caixa = $('lista'); caixa.innerHTML = '';
    const grupos = [...pastas.map((p) => ({ ...p })), { id: null, nome: 'Sem projeto' }];
    grupos.forEach((g) => {
      const docs = docsCache.filter((d) => (d.pasta || null) === g.id);
      if (g.id === null && !docs.length && pastas.length) return;
      const chave = String(g.id), aberto = !fechadas.has(chave);
      const cab = el('div', { className: 'pasta' + (pastaAtual === g.id ? ' on' : '') });
      const seta = el('button', { type: 'button', className: 'seta', textContent: aberto ? '▾' : '▸', title: aberto ? 'Recolher' : 'Abrir' });
      seta.onclick = () => { aberto ? fechadas.add(chave) : fechadas.delete(chave); guardarFechadas(); desenharLista(); };
      const nome = el('button', { type: 'button', className: 'nomePasta', textContent: (g.id ? '📁 ' : '') + g.nome + ' (' + docs.length + ')', title: 'Novos textos vão para este projeto' });
      nome.onclick = () => { pastaAtual = g.id; desenharLista(); };
      cab.append(seta, nome);
      if (g.id) {
        const ren = el('button', { type: 'button', className: 'mini', textContent: '✎', title: 'Renomear projeto' });
        ren.onclick = async () => { const n = prompt('Nome do projeto', g.nome); if (!n) return; pastas.find((p) => p.id === g.id).nome = n.slice(0, 80); await gravarPastas(); desenharLista(); };
        const del = el('button', { type: 'button', className: 'mini', textContent: '✕', title: 'Apagar projeto (os textos ficam em “Sem projeto”)' });
        del.onclick = async () => { if (!confirm('Apagar o projeto “' + g.nome + '”? Os textos continuam, sem projeto.')) return; pastas = pastas.filter((p) => p.id !== g.id); if (pastaAtual === g.id) pastaAtual = null; await gravarPastas(); listar(); };
        cab.append(ren, del);
      }
      caixa.append(cab);
      if (!aberto) return;
      const ul = el('div', { className: 'arquivos' });
      if (!docs.length) ul.append(el('span', { className: 'pequeno', textContent: 'Vazio. Escreva com este projeto marcado.' }));
      docs.forEach((d) => {
        const linha = el('div', { className: 'arq' });
        const b = el('button', { type: 'button', textContent: d.titulo, className: d.id === atual ? 'on' : '' }); b.onclick = () => abrir(d.id);
        const mv = el('select', { className: 'mover', title: 'Mover para outro projeto' });
        mv.append(el('option', { value: '', textContent: '→' }));
        [...pastas, { id: 0, nome: 'Sem projeto' }].filter((p) => (p.id || null) !== (d.pasta || null)).forEach((p) => mv.append(el('option', { value: String(p.id), textContent: p.nome })));
        mv.onchange = async () => { if (mv.value === '') return; await api(URL_DOCS + '/' + d.id + '/mover', { method: 'POST', body: JSON.stringify({ pasta: +mv.value || null }) }); listar(); };
        linha.append(b, mv); ul.append(linha);
      });
      caixa.append(ul);
    });
    if (!docsCache.length && !pastas.length) caixa.innerHTML = '<span class="pequeno">Nenhum texto ainda. Crie um projeto para organizar capítulos, contos ou ideias.</span>';
  }
  async function listar() {
    try {
      [docsCache, pastas] = await Promise.all([api(URL_DOCS), api(URL_PASTAS)]);
      if (pastaAtual === null && atual) pastaAtual = docsCache.find((d) => d.id === atual)?.pasta || null;
      desenharLista();
    } catch (e) { $('lista').textContent = e.message; }
  }
  $('novaPasta').onclick = async () => {
    const n = prompt('Nome do projeto (ex.: Romance, Contos, Roteiro)'); if (!n) return;
    const id = (pastas.reduce((m, p) => Math.max(m, p.id), 0) || 0) + 1;
    pastas.push({ id, nome: n.slice(0, 80) }); pastaAtual = id; await gravarPastas(); desenharLista();
  };
  function avisarCartao() {
    if (window.parent === window) return;
    const b = new URL(location.href).searchParams.get('bloco');
    if (b) window.parent.postMessage({ wfPlugin: 'inspiracao', bloco: b, projeto: atual }, location.origin);
  }
  async function abrir(id) {
    if (alterado) await salvar(true);
    try {
      const d = await api(URL_DOCS + '/' + id);
      atual = d.id; titulo.value = d.titulo; texto.value = d.dados.texto || ''; base = palavras(texto.value);
      alterado = false; $('excluir').hidden = false; contar(); listar(); avisarCartao();
    } catch (e) { aviso(e.message); }
  }
  async function salvar(silencioso) {
    clearTimeout(tSalvar);
    if (!texto.value.trim() && !titulo.value.trim()) return;
    try {
      const corpo = { id: atual, titulo: titulo.value || primeiraLinha(), resumo: texto.value.slice(0, 180), dados: { texto: texto.value } };
      if (!atual) corpo.pasta = pastaAtual; // texto novo entra no projeto marcado
      const r = await api(URL_DOCS, { method: 'POST', body: JSON.stringify(corpo) });
      const novo = !atual; atual = r.id; titulo.value = r.titulo; alterado = false; $('excluir').hidden = false;
      if (!silencioso) aviso('Texto salvo.');
      if (novo || !silencioso) listar();
      avisarCartao();
    } catch (e) { aviso(e.message); }
  }
  const primeiraLinha = () => (texto.value.trim().split('\n')[0] || 'Sem título').slice(0, 60);
  texto.addEventListener('input', () => { alterado = true; contar(); clearTimeout(tSalvar); tSalvar = setTimeout(() => salvar(true), 1500); });
  titulo.addEventListener('input', () => { alterado = true; clearTimeout(tSalvar); tSalvar = setTimeout(() => salvar(true), 1500); });
  $('salvar').onclick = () => salvar(false);
  $('novo').onclick = async () => { if (alterado) await salvar(true); atual = null; titulo.value = ''; texto.value = ''; base = 0; alterado = false; $('excluir').hidden = true; contar(); listar(); texto.focus(); };
  $('excluir').onclick = async () => { if (!atual || !confirm('Excluir este texto? Não dá para desfazer.')) return; await api(URL_DOCS + '/' + atual, { method: 'DELETE' }); atual = null; $('novo').click(); aviso('Texto excluído.'); };
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); salvar(false); }
    if (e.key === 'Escape') document.body.classList.remove('foco');
  });
  $('foco').onclick = () => { document.body.classList.toggle('foco'); texto.focus(); };
  // salva sozinho ao sair da aba, trocar de área ou fechar
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && alterado) salvar(true); });
  window.addEventListener('pagehide', () => {
    if (!alterado || (!texto.value.trim() && !titulo.value.trim())) return;
    fetch(URL_DOCS, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF },
      body: JSON.stringify({ id: atual, titulo: titulo.value || primeiraLinha(), resumo: texto.value.slice(0, 180), dados: { texto: texto.value } }) });
  });

  /* ---------- inspirações ---------- */
  const INSP = {
    cena: ['Uma carta chega com vinte anos de atraso.', 'A última pessoa da cidade apaga a luz da praça.', 'Dois estranhos dividem um guarda-chuva e descobrem que já se conheciam.', 'O elevador para entre andares e alguém começa a confessar.', 'Uma criança encontra um mapa desenhado na parte de trás de uma receita.', 'Na feira, alguém vende lembranças em potes de vidro.', 'O trem passa por uma estação que não existe em nenhum mapa.', 'A casa da avó é vendida e, na mudança, aparece um quarto que ninguém conhecia.', 'Uma tempestade obriga o vilarejo inteiro a dormir na igreja.', 'O farol volta a acender depois de trinta anos apagado.'],
    personagem: ['Uma relojoeira que não suporta atrasos, mas sempre chega tarde aos próprios sonhos.', 'Um carteiro que lê, escondido, todas as cartas de amor que entrega.', 'Uma cozinheira que tempera cada prato com uma lembrança.', 'Um ladrão aposentado chamado para devolver tudo o que roubou.', 'Uma bibliotecária que sabe exatamente qual livro cada pessoa precisa.', 'Um menino que coleciona sons em fitas cassete.', 'Uma cartógrafa que desenha lugares antes que eles existam.', 'Um gigante tímido que trabalha como jardineiro.', 'Uma médica de plantão que conversa com os fantasmas do hospital.', 'Um velho pescador que jura ter visto a mesma sereia três vezes.'],
    frase: ['Ninguém na família falava sobre o verão de 1998.', 'A primeira coisa que ela notou foi que os pássaros tinham parado de cantar.', 'Eu deveria ter desconfiado quando o cachorro se recusou a entrar.', 'Era a terceira vez naquele mês que a cidade acordava sem cor.', 'O bilhete dizia apenas: “não abra a porta azul”.', 'Ele contou os passos até a saída; eram treze, e ontem eram doze.', 'Quando o relógio da praça bateu catorze horas, todos fingiram não ouvir.', 'Minha mãe guardava o mar numa caixa de sapatos.'],
    palavras: [['farol', 'segredo', 'canela'], ['espelho', 'trem', 'promessa'], ['chave', 'inverno', 'riso'], ['mapa', 'navalha', 'jardim'], ['vela', 'eco', 'herança'], ['pássaro', 'fronteira', 'mel'], ['ferrugem', 'carta', 'lua'], ['ponte', 'sussurro', 'laranja']],
    restricao: ['Escreva uma cena só com diálogos.', 'Conte a história de trás para frente.', 'Escreva 100 palavras sem usar a letra “a”.', 'Descreva um lugar usando os cinco sentidos.', 'Um personagem mente em todas as falas; o leitor precisa perceber.', 'Escreva a mesma cena do ponto de vista do vilão.', 'Use exatamente cinco frases, cada uma maior que a anterior.', 'Comece pelo fim e termine pela primeira frase.'],
  };
  const NOMES = { cena: 'Cena', personagem: 'Personagem', frase: 'Primeira frase', palavras: 'Três palavras', restricao: 'Desafio' };
  let inspAtual = '';
  $('sortear').onclick = () => {
    const tipos = Object.keys(INSP), t = $('tipoInsp').value || tipos[Math.floor(Math.random() * tipos.length)];
    const l = INSP[t]; let v = l[Math.floor(Math.random() * l.length)];
    if (Array.isArray(v)) v = v.join(' · ');
    inspAtual = v;
    $('insp').innerHTML = '<small>' + NOMES[t] + '</small>';
    $('insp').appendChild(document.createTextNode(v));
  };
  $('usar').onclick = () => { if (!inspAtual) return $('sortear').click(); texto.value += (texto.value && !texto.value.endsWith('\n') ? '\n\n' : '') + inspAtual + '\n'; texto.dispatchEvent(new Event('input')); texto.focus(); };

  /* ---------- sons ambiente (Web Audio, tudo sintetizado) ---------- */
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
  function filtro(tipo, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; return b; }
  function ganho(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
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
    nos.forEach((n) => { try { n.stop && n.stop(); } catch {} try { n.disconnect && n.disconnect(); } catch {} }); nos = [];
    ativo = qual; document.body.dataset.amb = qual;
    document.querySelectorAll('#sons .btn').forEach((b) => b.classList.toggle('on', b.dataset.som === qual && !!qual));
    if (!qual) return;
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (!saida) { saida = ctx.createGain(); saida.connect(ctx.destination); }
    saida.gain.value = +$('volume').value * .6;
    ctx.resume(); somReal(qual);
  }
  // sons gravados de verdade (public/sons/ambiente, ver CREDITOS.txt), em laço sem emenda; sem internet, cai no sintetizado
  const BASE_SONS = @json(asset('sons/ambiente')) + '/', buffers = {};
  async function somReal(qual) {
    try {
      buffers[qual] ??= fetch(BASE_SONS + qual + '.mp3').then((r) => { if (!r.ok) throw new Error(); return r.arrayBuffer(); }).then((a) => ctx.decodeAudioData(a));
      const buf = await buffers[qual];
      if (ativo !== qual) return;
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(saida); s.start(); nos.push(s);
    } catch (e) { delete buffers[qual]; if (ativo === qual && SONS[qual]) SONS[qual](); }
  }
  document.querySelectorAll('#sons .btn').forEach((b) => b.onclick = () => tocar(b.dataset.som === ativo ? '' : b.dataset.som));
  $('volume').oninput = () => { if (saida) saida.gain.value = +$('volume').value * .6; };

  contar(); listar();
  const inicial = new URL(location.href).searchParams.get('projeto') || @json($docInicial);
  if (inicial) abrir(+inicial);
  // o endereço acompanha o documento aberto (atalhos e "abrir em outra aba" levam direto a ele)
  setInterval(() => { try { const u = new URL(location.href); if (atual && u.searchParams.get('doc') !== String(atual)) { u.searchParams.set('doc', atual); history.replaceState(history.state, '', u); } } catch (e) { /* ok */ } }, 1000);
})();
</script>
@include('partials.escritorzinho-conta')
<script src="{{ asset('js/inspiracao-dinamica.js') }}?v={{ @filemtime(public_path('js/inspiracao-dinamica.js')) }}"></script>
<script>
  // Canto de Escrita: trechos do mundo e de outros textos flutuando na folha
  WFInspDin.iniciar({
    url: @json(route('plugins.mesa-escrita.inspiracao-dinamica')),
    palco: document.getElementById('folha-canto'),
    evitar: () => { const r = document.getElementById('texto').getBoundingClientRect(); const w = Math.min(r.width, 760); return { left: r.left + (r.width - w) / 2, right: r.left + (r.width + w) / 2, top: r.top, bottom: r.bottom }; },
    config: document.getElementById('insp-din-config'),
    sem: () => { const m = location.search.match(/[?&]doc=(\d+)/); return m ? 'canto:' + m[1] : ''; },
    inserir: (txt) => { const t = document.getElementById('texto'); t.focus(); t.setRangeText(txt, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); },
  });
</script>
</body>
</html>
