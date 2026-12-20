{{-- Plugin "Navegador": abas da web dentro de um bloco do Work Flower. Cada bloco guarda as suas abas na conta
     (NavegadorController). YouTube, Vimeo, Google Docs/Drive, Spotify e Figma entram pelo player próprio; sites que
     não deixam ser mostrados dentro de outro viram um cartão com "Abrir em janela" (a aba continua guardada). --}}
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<meta name="robots" content="noindex">
<title>Navegador · Work Flower</title>
<style>
  :root { --fundo:#0d1016; --painel:#151922; --painel2:#1c2230; --linha:#272d39; --tinta:#e6e9ef; --tinta2:#8f98a8; --cor:#06b6d4; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; background: var(--fundo); color: var(--tinta); font: 14px system-ui, 'DM Sans', sans-serif; }
  body { display: grid; grid-template-rows: auto auto 1fr; }
  button, input { font: inherit; color: inherit; }
  .abas { display: flex; gap: 2px; padding: 6px 6px 0; overflow-x: auto; scrollbar-width: thin; background: #090b10; }
  .aba { display: flex; align-items: center; gap: 6px; max-width: 200px; min-width: 90px; padding: 6px 8px; border-radius: 8px 8px 0 0; background: var(--painel); border: 1px solid var(--linha); border-bottom: 0; cursor: pointer; color: var(--tinta2); }
  .aba.on { background: var(--painel2); color: var(--tinta); border-color: var(--cor); }
  .aba img { width: 14px; height: 14px; flex: none; }
  .aba span { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .aba b { flex: none; width: 18px; height: 18px; border-radius: 4px; display: grid; place-items: center; font-weight: 400; opacity: .6; }
  .aba b:hover { background: #fff2; opacity: 1; }
  .aba[draggable] { user-select: none; }
  .mais { flex: none; width: 30px; border: 0; background: none; color: var(--tinta2); font-size: 18px; cursor: pointer; border-radius: 8px; }
  .mais:hover { background: var(--painel); color: var(--tinta); }
  .barra { display: flex; gap: 6px; align-items: center; padding: 6px; background: var(--painel2); border-bottom: 1px solid var(--linha); }
  .barra input { flex: 1; min-width: 0; padding: 6px 10px; border-radius: 999px; border: 1px solid var(--linha); background: var(--fundo); outline: none; }
  .barra input:focus { border-color: var(--cor); }
  .bt { flex: none; height: 30px; min-width: 30px; padding: 0 8px; border: 1px solid var(--linha); border-radius: 8px; background: var(--painel); cursor: pointer; white-space: nowrap; }
  .bt:hover { border-color: var(--cor); }
  .palco { position: relative; min-height: 0; }
  .palco iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: #fff; }
  .palco iframe[hidden] { display: none; }
  .cartao-fora { position: absolute; inset: 0; display: grid; place-items: center; padding: 20px; text-align: center; }
  .cartao-fora div { max-width: 420px; padding: 22px; border-radius: 14px; border: 1px solid var(--linha); background: var(--painel); }
  .cartao-fora h2 { margin: 6px 0 8px; font-size: 17px; word-break: break-all; }
  .cartao-fora p { color: var(--tinta2); margin: 0 0 14px; line-height: 1.45; }
  .cartao-fora .bt { height: 36px; padding: 0 14px; background: var(--cor); color: #031417; border-color: var(--cor); font-weight: 600; }
  .vazio { position: absolute; inset: 0; display: grid; place-items: center; color: var(--tinta2); text-align: center; padding: 20px; }
  .vazio .sug { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 12px; }
  body.cartao .barra .opc { display: none; }
  @media (max-width: 520px) { .aba { min-width: 70px; } .barra .opc:not(#sair) { display: none; } }
</style>
</head>
<body class="{{ $cartao ? 'cartao' : '' }}">
<div class="abas" id="abas" role="tablist"></div>
<form class="barra" id="barra" autocomplete="off">
  <a class="bt opc" id="sair" href="{{ route('plugins.index') }}" target="_top" title="Sair do Navegador" style="text-decoration:none;display:inline-flex;align-items:center">← Sair</a>
  <button type="button" class="bt" id="recarregar" title="Recarregar">↻</button>
  <input id="endereco" type="text" inputmode="url" placeholder="Digite um endereço ou cole um link do YouTube, Google Docs, Tinkercad…" aria-label="Endereço">
  <button type="button" class="bt" id="janela" title="Abrir esta aba numa janela do navegador">↗</button>
  <button type="button" class="bt opc" id="nova" title="Nova aba">+ Aba</button>
</form>
<div class="palco" id="palco"></div>
<script>
(function () {
  'use strict';
  const ESTADO = @json($estado), BLOCO = @json($bloco);
  const URL_ESTADO = @json(route('plugins.navegador.estado')), URL_CONF = @json(route('plugins.navegador.conferir'));
  const CSRF = document.querySelector('meta[name=csrf-token]').content;
  const $ = (id) => document.getElementById(id);
  let abas = (ESTADO.abas || []).map((a) => ({ url: a.url, titulo: a.titulo || '' }));
  let ativa = Math.min(ESTADO.ativa || 0, Math.max(0, abas.length - 1));
  const quadros = new Map(); // aba → {el, embutivel}: cada aba mantém sua página carregada ao trocar
  const dominio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  const icone = (u) => { try { return 'https://www.google.com/s2/favicons?sz=32&domain=' + new URL(u).hostname; } catch (e) { return ''; } };

  function normalizar(t) {
    t = t.trim();
    if (!t) return '';
    if (/^https?:\/\//i.test(t)) return t;
    if (/^[\w-]+(\.[\w-]+)+(\/|$|:\d)/.test(t)) return 'https://' + t;
    return 'https://duckduckgo.com/?q=' + encodeURIComponent(t); // texto solto vira busca
  }

  let tGravar = 0;
  function gravar() {
    clearTimeout(tGravar);
    tGravar = setTimeout(() => fetch(URL_ESTADO, { method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': CSRF },
      body: JSON.stringify({ bloco: BLOCO, abas, ativa }) }).catch(() => {}), 500);
  }

  function desenharAbas() {
    const c = $('abas'); c.innerHTML = '';
    abas.forEach((a, i) => {
      const el = document.createElement('div');
      el.className = 'aba' + (i === ativa ? ' on' : ''); el.setAttribute('role', 'tab'); el.title = a.url; el.draggable = true;
      const img = document.createElement('img'); img.src = icone(a.url); img.alt = ''; img.onerror = () => img.remove();
      const s = document.createElement('span'); s.textContent = a.titulo || dominio(a.url);
      const x = document.createElement('b'); x.textContent = '×'; x.title = 'Fechar aba';
      x.onclick = (e) => { e.stopPropagation(); fechar(i); };
      el.append(img, s, x);
      el.onclick = () => mostrar(i);
      el.onauxclick = (e) => { if (e.button === 1) fechar(i); };
      el.ondragstart = (e) => e.dataTransfer.setData('text/x-aba', String(i));
      el.ondragover = (e) => e.preventDefault();
      el.ondrop = (e) => { e.preventDefault(); const de = +e.dataTransfer.getData('text/x-aba'); if (Number.isNaN(de) || de === i) return; const [m] = abas.splice(de, 1); abas.splice(i, 0, m); ativa = i; desenharAbas(); gravar(); };
      c.appendChild(el);
    });
    const mais = document.createElement('button'); mais.type = 'button'; mais.className = 'mais'; mais.textContent = '+'; mais.title = 'Nova aba';
    mais.onclick = novaAba; c.appendChild(mais);
  }

  async function quadroDe(a) {
    if (quadros.has(a)) return quadros.get(a);
    const q = { el: null, embutivel: true, url: a.url };
    quadros.set(a, q);
    try {
      const r = await fetch(URL_CONF + '?url=' + encodeURIComponent(a.url), { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then((x) => x.json());
      if (r.ok) { q.embutivel = r.embutivel; q.url = r.url || a.url; }
    } catch (e) { /* sem resposta: tenta mostrar */ }
    if (q.embutivel) {
      q.el = document.createElement('iframe');
      q.el.src = q.url;
      q.el.allow = 'autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture';
      q.el.referrerPolicy = 'strict-origin-when-cross-origin';
      q.el.setAttribute('allowfullscreen', '');
    } else {
      q.el = document.createElement('div'); q.el.className = 'cartao-fora';
      q.el.innerHTML = '<div><img alt="" width="32" height="32"><h2></h2><p>Este site não deixa ser mostrado dentro de outros sites (proteção dele, comum em Google, cPanel e bancos). A aba fica guardada aqui: é só abrir numa janela quando precisar.</p><button type="button" class="bt">Abrir em janela ↗</button></div>';
      q.el.querySelector('img').src = icone(a.url); q.el.querySelector('h2').textContent = dominio(a.url);
      q.el.querySelector('button').onclick = () => abrirJanela(a.url);
    }
    q.el.hidden = true;
    $('palco').appendChild(q.el);
    return q;
  }

  async function mostrar(i) {
    ativa = i; desenharAbas(); gravar();
    const a = abas[i];
    $('palco').querySelector('.vazio')?.remove();
    for (const q of quadros.values()) if (q.el) q.el.hidden = true;
    if (!a) { vazio(); return; }
    $('endereco').value = a.url;
    const q = await quadroDe(a);
    if (abas[ativa] === a && q.el) q.el.hidden = false;
  }

  function vazio() {
    $('endereco').value = '';
    const v = document.createElement('div'); v.className = 'vazio';
    v.innerHTML = '<div><p>Nenhuma aba aberta neste bloco.<br>Digite um endereço acima ou escolha um:</p><div class="sug"></div></div>';
    for (const [n, u] of [['YouTube', 'https://www.youtube.com/watch?v=jNQXAC9IVRw'], ['Tinkercad', 'https://www.tinkercad.com'], ['Wikipédia', 'https://pt.wikipedia.org'], ['Google Docs', 'https://docs.google.com']]) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'bt'; b.textContent = n; b.onclick = () => abrir(u, true); v.querySelector('.sug').appendChild(b);
    }
    $('palco').appendChild(v);
  }

  function abrir(url, nova) {
    url = normalizar(url); if (!url) return;
    if (nova || !abas.length) { abas.push({ url, titulo: '' }); mostrar(abas.length - 1); return; }
    const velha = abas[ativa];
    const q = quadros.get(velha); if (q?.el) q.el.remove(); quadros.delete(velha);
    abas[ativa] = { url, titulo: '' };
    mostrar(ativa);
  }
  function fechar(i) {
    const a = abas[i]; const q = quadros.get(a); if (q?.el) q.el.remove(); quadros.delete(a);
    abas.splice(i, 1);
    mostrar(Math.max(0, Math.min(ativa >= i ? ativa - 1 : ativa, abas.length - 1)));
  }
  function novaAba() { abas.push({ url: '', titulo: '' }); abas.pop(); $('endereco').value = ''; $('endereco').focus(); $('endereco').dataset.nova = '1'; }
  function abrirJanela(u) { window.open(u, '_blank', 'noopener'); }

  $('barra').onsubmit = (e) => { e.preventDefault(); const nova = $('endereco').dataset.nova === '1'; delete $('endereco').dataset.nova; abrir($('endereco').value, nova); };
  $('nova').onclick = novaAba;
  $('janela').onclick = () => abas[ativa] && abrirJanela(abas[ativa].url);
  $('recarregar').onclick = () => { const q = quadros.get(abas[ativa]); if (q?.el?.tagName === 'IFRAME') q.el.src = q.url; };
  // renomear aba: duplo clique
  $('abas').ondblclick = (e) => { const el = e.target.closest('.aba'); if (!el) return; const i = [...$('abas').children].indexOf(el); const t = prompt('Nome da aba', abas[i].titulo || dominio(abas[i].url)); if (t !== null) { abas[i].titulo = t.slice(0, 120); desenharAbas(); gravar(); } };

  desenharAbas();
  if (abas.length) mostrar(ativa); else vazio();
})();
</script>
@include('partials.escritorzinho-conta')
</body>
</html>
