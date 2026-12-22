@php
    $precoTexto = 'R$ ' . number_format($preco, 2, ',', '.');
    $total = collect($empresas)->flatten()->count();
    $app = rtrim((string) config('app.url'), '/'); // a página abre em /vagas, fora da pasta do app: links do app usam o endereço dele
    $garantia = 'Trabalhando em um mês, ou devolvemos o seu dinheiro';
@endphp
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Joblinks: curso de candidatura home office</title>
<meta name="description" content="Passo a passo para se candidatar a {{ $total }} empresas e plataformas home office, sem entrevista. {{ $garantia }}. {{ $precoTexto }}.">
<meta property="og:title" content="Home office agora: {{ $total }} empresas, sem entrevista">
<meta property="og:description" content="{{ $garantia }}. Curso por {{ $precoTexto }}.">
<meta property="og:type" content="website">
<meta property="og:url" content="{{ config('vagas.url') }}">
<meta name="theme-color" content="#10131a">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap">
<style>
  /* Mesma linguagem do anúncio em vídeo: tinta, papel e vermelho; títulos condensados em caixa-alta. */
  :root { --tinta: #10131a; --tinta-2: #1a1f2a; --papel: #f4f1ea; --branco: #fff; --verm: #d01f24; --verm-claro: #ff6a6d; --cinza: #a9b0be; --cinza-esc: #555c69; --linha: #d5d0c4; color-scheme: light; }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body { margin: 0; background: var(--papel); color: var(--tinta); font: 400 17px/1.5 Archivo, system-ui, sans-serif; }
  h1, h2, h3, p, ul, ol { margin: 0; }
  [hidden] { display: none !important; }
  .faixa { padding: 0 max(20px, env(safe-area-inset-left)); }
  .largura { max-width: 1080px; margin: 0 auto; }
  .titulo { font-stretch: 68%; font-weight: 900; line-height: .95; text-transform: uppercase; text-wrap: balance; }
  h2.titulo { font-size: clamp(36px, 6vw, 60px); }
  a { color: inherit; }
  :focus-visible { outline: 3px solid var(--verm-claro); outline-offset: 2px; }

  .topo { background: var(--tinta); color: var(--papel); padding-block: 20px 56px; }
  .marca { display: flex; justify-content: space-between; align-items: center; font-weight: 800; font-size: 20px; }
  .marca a { font-size: 15px; font-weight: 600; }
  .heroi { display: grid; grid-template-columns: minmax(0, 1fr) 400px; gap: 56px; align-items: center; margin-top: 40px; }
  .heroi h1 { font-size: clamp(58px, 9vw, 116px); line-height: .88; }
  .heroi h1 em { font-style: normal; color: var(--verm-claro); display: block; }
  .heroi .sub { margin-top: 22px; font-size: 20px; max-width: 32em; }
  .garantia-topo { margin-top: 24px; padding-top: 20px; border-top: 1px solid #3a4150; font-size: 22px; font-weight: 800; line-height: 1.25; max-width: 24em; }

  .compra { background: var(--branco); color: var(--tinta); padding: 26px; }
  .preco { font-size: 72px; margin: 4px 0 2px; white-space: nowrap; }
  .preco small { font-size: .42em; vertical-align: .85em; }
  .nota { font-size: 14px; color: var(--cinza-esc); }
  label.campo { display: block; margin-top: 14px; font-size: 15px; font-weight: 600; }
  input:not([type=checkbox]), textarea { width: 100%; margin-top: 5px; padding: 12px; font: 400 16px/1.3 Archivo, system-ui, sans-serif; color: var(--tinta); background: #fff; border: 1.5px solid #868c98; border-radius: 0; }
  input[aria-invalid=true] { border-color: var(--verm); }
  .erro { display: block; min-height: 0; margin-top: 4px; font-size: 14px; font-weight: 600; color: #b3161b; }
  .erro:empty { display: none; }
  .aceite { display: flex; gap: 10px; align-items: flex-start; margin: 16px 0; font-size: 14px; line-height: 1.4; }
  .aceite input { flex: none; width: 20px; height: 20px; margin: 0; accent-color: var(--verm); }
  .botao { display: block; width: 100%; padding: 16px; border: 0; background: var(--verm); color: #fff; font: 800 18px/1.2 Archivo, system-ui, sans-serif; text-align: center; text-decoration: none; cursor: pointer; }
  .botao:hover { background: #ad161a; }
  .botao[disabled] { opacity: .65; cursor: wait; }
  .botao.sec { background: transparent; color: var(--tinta); box-shadow: inset 0 0 0 2px var(--tinta); }
  .botao.sec:hover { background: #ece8de; }
  .isca { position: absolute; left: -9999px; }
  .qr { width: 190px; height: 190px; margin: 16px auto; }
  #copiaPix { font: 13px/1.4 ui-monospace, monospace; resize: none; }
  .pilha { display: grid; gap: 10px; margin-top: 12px; }
  .aviso { margin-top: 14px; padding: 12px; background: #e6f3ea; font-size: 15px; font-weight: 600; }
  .aviso.ruim { background: #fbe6e5; }

  .secao { padding-block: 72px; }
  .areas { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px 56px; margin-top: 36px; }
  .areas h3 { font-size: 20px; font-weight: 800; padding-bottom: 10px; border-bottom: 3px solid var(--tinta); }
  .areas ul { list-style: none; padding: 0; }
  .areas li { display: grid; grid-template-columns: minmax(0, 13em) minmax(0, 1fr); gap: 16px; align-items: center; padding: 11px 0; border-bottom: 1px solid var(--linha); }
  .areas li b { font-weight: 700; display: flex; align-items: center; gap: 12px; }
  .areas li img { flex: none; width: 32px; height: 32px; padding: 2px; background: #fff; object-fit: contain; }
  .areas li span { color: var(--cinza-esc); font-size: 16px; }
  .secao .nota { margin-top: 28px; max-width: 60em; font-size: 15px; }

  .promessa { background: var(--verm); color: #fff; }
  .promessa .largura { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 48px; align-items: center; }
  .promessa h2.titulo { font-size: clamp(44px, 7vw, 84px); }
  .promessa p + p { margin-top: 14px; }

  .passos { padding: 0; list-style: none; counter-reset: p; margin-top: 32px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 36px; }
  .passos li { counter-increment: p; }
  .passos li::before { content: counter(p); display: block; font-stretch: 68%; font-weight: 900; font-size: 56px; line-height: 1; color: var(--verm); }
  .passos b { display: block; margin: 8px 0 4px; font-size: 20px; }
  .relatos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px; margin-top: 32px; }
  .relatos figure { margin: 0; padding-top: 18px; border-top: 3px solid var(--tinta); }
  .relatos blockquote { margin: 0; font-size: 21px; font-weight: 600; line-height: 1.35; }
  .relatos figcaption { margin-top: 12px; color: var(--cinza-esc); font-size: 16px; }
  .duvidas { background: var(--branco); }
  .duvidas details { border-bottom: 1px solid var(--linha); }
  .duvidas summary { padding: 18px 0; font-size: 19px; font-weight: 700; cursor: pointer; }
  .duvidas details p { padding: 0 0 20px; max-width: 42em; }
  .duvidas .lista { margin-top: 24px; }

  .fim { background: var(--tinta); color: var(--papel); }
  .fim .botao { max-width: 340px; margin-top: 26px; }
  footer { background: var(--tinta); color: var(--cinza); padding-block: 0 110px; font-size: 14px; }
  footer p { padding-top: 20px; border-top: 1px solid #3a4150; }
  footer button { font: inherit; color: inherit; background: none; border: 0; padding: 0; text-decoration: underline; cursor: pointer; }
  .cookies { position: fixed; z-index: 10; left: 12px; right: 12px; bottom: 12px; max-width: 620px; margin: 0 auto; padding: 14px 16px; background: #fff; border: 2px solid var(--tinta); display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; font-size: 14px; }
  .cookies p { flex: 1 1 340px; }
  .cookies button { padding: 10px 14px; border: 2px solid var(--tinta); background: #fff; color: var(--tinta); font: 700 14px Archivo, system-ui, sans-serif; cursor: pointer; }

  @media (max-width: 860px) {
    .topo { padding-bottom: 32px; }
    .heroi { grid-template-columns: minmax(0, 1fr); gap: 28px; margin-top: 26px; }
    .heroi .sub { font-size: 18px; margin-top: 16px; }
    .garantia-topo { font-size: 19px; margin-top: 18px; padding-top: 16px; }
    .secao { padding-block: 52px; }
    .areas, .promessa .largura, .passos { grid-template-columns: minmax(0, 1fr); gap: 30px; }
    .areas li { grid-template-columns: minmax(0, 1fr); gap: 0; }
    .areas li span { padding-left: 44px; }
    .relatos { grid-template-columns: minmax(0, 1fr); gap: 28px; }
  }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
</style>
@include('partials.meta-pixel')
</head>
<body>
<header class="topo faixa">
  <div class="largura">
    <div class="marca"><span>Joblinks</span><a href="{{ $whatsapp }}" target="_blank" rel="noopener">Falar no WhatsApp</a></div>
    <div class="heroi">
      <div>
        <h1 class="titulo">Home office <em>agora</em></h1>
        <p class="sub">O curso com o passo a passo para se candidatar a <b>{{ $total }} empresas e plataformas</b> que contratam para trabalhar de casa, sem entrevista.</p>
        <p class="garantia-topo">{{ $garantia }}.</p>
      </div>

      <div class="compra" id="comprar">
        <form id="cadastro" novalidate>
          <p style="font-weight:700">Curso completo por</p>
          <p class="titulo preco"><small>R$</small> {{ number_format($preco, 2, ',', '.') }}</p>
          <p class="nota">Pagamento único no Pix, sem mensalidade.</p>
          <label class="campo">Nome<input id="nome" name="nome" autocomplete="name" maxlength="120" aria-describedby="e-nome"></label><span class="erro" id="e-nome"></span>
          <label class="campo">E-mail<input id="email" name="email" type="email" autocomplete="email" maxlength="150" aria-describedby="e-email"></label><span class="erro" id="e-email"></span>
          <label class="campo">WhatsApp com DDD<input id="fone" name="fone" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="20" aria-describedby="e-fone"></label><span class="erro" id="e-fone"></span>
          <div class="isca" aria-hidden="true"><label>Site<input id="site" name="site" tabindex="-1" autocomplete="off"></label></div>
          <label class="aceite"><input type="checkbox" id="avisos"><span>Aceito receber até 3 e-mails sobre o curso. Posso sair quando quiser.</span></label>
          <button class="botao" id="enviar">Quero o curso</button>
          <span class="erro" id="e-geral" role="alert"></span>
          <p class="nota" style="margin-top:12px">Usamos seus dados para entregar o curso e falar com você sobre a compra. <a href="{{ $app }}/privacidade">Privacidade</a></p>
        </form>

        <div id="pagar" hidden>
          <h2 id="pagarTitulo" tabindex="-1" style="font-size:24px;line-height:1.2">Pague {{ $precoTexto }} no Pix</h2>
          <div id="pixAberto">
            <p class="nota" style="margin-top:6px">Aponte a câmera do app do banco ou copie o código. O valor já vai preenchido.</p>
            <div class="qr" id="qrPix"></div>
            <textarea id="copiaPix" rows="5" readonly aria-label="Código Pix copia e cola"></textarea>
            <div class="pilha"><button type="button" class="botao" id="copiar">Copiar código Pix</button></div>
            <div id="avisar">
              <label class="campo">Nome de quem pagou, se não foi você<input id="pagador" maxlength="120"></label>
              <div class="pilha"><button type="button" class="botao sec" id="paguei">Já paguei</button></div>
            </div>
          </div>
          <p class="aviso" id="avisoPix" role="status" hidden></p>
          <p class="nota" style="margin-top:14px">Dúvida no pagamento? <a href="{{ $whatsapp }}" target="_blank" rel="noopener">Chame no WhatsApp</a>. <a href="#" id="trocar">Usar outros dados</a></p>
        </div>
      </div>
    </div>
  </div>
</header>

<main>
<section class="secao faixa" id="empresas">
  <div class="largura">
    <h2 class="titulo">{{ $total }} lugares que podem contratar você</h2>
    <div class="areas">
      @foreach ($empresas as $area => $lista)
        <div>
          <h3>{{ $area }}</h3>
          <ul>@foreach ($lista as $nome => $oque)<li><b><img src="{{ $app }}/img/joblinks/logos/{{ \Illuminate\Support\Str::slug($nome) }}.png" alt="" width="32" height="32" loading="lazy">{{ $nome }}</b><span>{{ $oque }}</span></li>@endforeach</ul>
        </div>
      @endforeach
    </div>
    <p class="nota">O cadastro é feito no site de cada empresa, e algumas aplicam um teste escrito ou prático. Nas plataformas de freelancer, o cliente pode querer conversar antes de fechar um projeto. A aprovação e a quantidade de trabalho são decididas por elas. O Joblinks é um curso independente, sem vínculo com as empresas citadas.</p>
  </div>
</section>

<section class="promessa secao faixa">
  <div class="largura">
    <h2 class="titulo">{{ $garantia }}</h2>
    <div>
      <p>Você tem 30 dias, contados do dia em que recebe o curso. Se não estiver trabalhando até lá, peça a devolução pelo WhatsApp e devolvemos os {{ $precoTexto }}.</p>
      <p>Mudou de ideia antes? Nos primeiros 7 dias você pode desistir da compra por qualquer motivo.</p>
    </div>
  </div>
</section>

<section class="secao faixa" id="depoimentos" style="padding-bottom:0">
  <div class="largura">
    <h2 class="titulo">Quem já comprou</h2>
    <div class="relatos">
      @foreach ($depoimentos as $d)
        <figure><blockquote>“{{ $d['texto'] }}”</blockquote><figcaption>{{ $d['nome'] }}, {{ $d['idade'] }} anos</figcaption></figure>
      @endforeach
    </div>
  </div>
</section>

<section class="secao faixa">
  <div class="largura">
    <h2 class="titulo">Do Pix à candidatura</h2>
    <ol class="passos">
      <li><b>Você paga {{ $precoTexto }}</b>Preencha seus dados, pague no Pix e toque em “Já paguei”.</li>
      <li><b>Recebe o material</b>Conferimos o pagamento e enviamos o curso para o seu WhatsApp ou e-mail.</li>
      <li><b>Se candidata</b>Siga o tutorial de cada empresa e envie suas candidaturas.</li>
    </ol>
  </div>
</section>

<section class="duvidas secao faixa">
  <div class="largura">
    <h2 class="titulo">Dúvidas</h2>
    <div class="lista">
      <details><summary>Preciso falar inglês?</summary><p>Para algumas, sim, porque o site ou as tarefas são em inglês. Outras têm trabalho em português, como Workana, VintePila, Superprof e Userfeel.</p></details>
      <details><summary>É emprego com carteira assinada?</summary><p>Na maioria dos casos, não. São trabalhos remotos por tarefa ou por projeto, e você recebe pelo que faz.</p></details>
      <details><summary>O curso é uma vaga garantida?</summary><p>Não. O curso ensina a se candidatar e quem aprova é cada empresa. O que garantimos é a devolução: se você não estiver trabalhando em um mês, devolvemos o seu dinheiro.</p></details>
      <details><summary>Quando recebo o material?</summary><p>O envio é feito por uma pessoa, depois que o Pix é conferido. Se demorar, chame no <a href="{{ $whatsapp }}" target="_blank" rel="noopener">WhatsApp</a>.</p></details>
    </div>
  </div>
</section>

<section class="fim secao faixa">
  <div class="largura">
    <h2 class="titulo">Comece hoje por {{ $precoTexto }}</h2>
    <a class="botao" href="#comprar">Quero o curso</a>
  </div>
</section>
</main>
<footer class="faixa"><div class="largura"><p>Joblinks, da Web-Sight. <a href="{{ $app }}/vagas/cartoes">Vagas e cartões de candidatura</a> · <a href="{{ $app }}/privacidade">Privacidade</a> · <button type="button" id="abrirCookies">Cookies</button></p></div></footer>

<div class="cookies" id="cookies" role="dialog" aria-label="Aviso de cookies" hidden>
  <p>Podemos usar cookies para medir o resultado dos nossos anúncios?</p>
  <button type="button" data-v="essenciais">Não</button><button type="button" data-v="tudo">Aceitar</button>
</div>

<script>
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var URLS = @json(['cadastro' => route('vagas.store'), 'pedido' => route('vagas.curso.pedido'), 'paguei' => route('vagas.curso.paguei')]);
  var PRECO = @json($preco), CHAVE = 'joblinks_codigo';
  // sem localStorage (modo privado antigo) a compra segue; só não é retomada em outra visita
  var guarda = { ler: function () { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } },
    por: function (v) { try { v ? localStorage.setItem(CHAVE, v) : localStorage.removeItem(CHAVE); } catch (e) {} } };
  var codigo = guarda.ler();

  function postar(url, corpo) {
    return fetch(url, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(corpo) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, data: d }; }); });
  }
  function pixel(evento, id) { if (window.fbq) fbq('track', evento, { value: PRECO, currency: 'BRL', content_name: 'Curso Joblinks' }, { eventID: evento + '-' + id }); }
  function erro(campo, msg) { $('e-' + campo).textContent = msg || ''; if ($(campo)) $(campo).setAttribute('aria-invalid', msg ? 'true' : 'false'); }
  function aviso(msg, ruim) { var a = $('avisoPix'); a.textContent = msg; a.hidden = !msg; a.classList.toggle('ruim', !!ruim); }

  function desenharQr(texto) {
    var caixa = $('qrPix');
    function fazer() {
      try {
        var qr = qrcode(0, 'M'); qr.addData(texto); qr.make();
        caixa.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); caixa.hidden = false;
      } catch (e) { caixa.hidden = true; }
    }
    if (window.qrcode) return fazer();
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
    s.onload = fazer; s.onerror = function () { caixa.hidden = true; };
    document.head.appendChild(s);
  }

  function mostrar(d) {
    $('cadastro').hidden = true; $('pagar').hidden = false;
    var pago = d.status === 'confirmado', informado = d.status === 'informado';
    $('pixAberto').hidden = pago || informado;
    $('pagarTitulo').textContent = pago ? 'Pagamento confirmado' : informado ? 'Recebemos o seu aviso' : @json('Pague ' . $precoTexto . ' no Pix');
    if (!pago && !informado) { $('copiaPix').value = d.copia || ''; desenharQr(d.copia || ''); }
    if (pago) aviso('O material do curso é enviado para o seu WhatsApp ou e-mail.');
    else if (informado) aviso('Assim que conferirmos o Pix, enviamos o curso para o seu WhatsApp ou e-mail.');
    else if (d.status === 'recusado') aviso('Não encontramos este Pix' + (d.obs ? ': ' + d.obs : '') + '. Se já pagou, confira o valor e avise de novo.', true);
    else aviso('');
  }
  function gerarPix() {
    return postar(URLS.pedido, { codigo: codigo }).then(function (r) {
      if (r.data && r.data.ok) { mostrar(r.data); return true; }
      if (r.status === 404) { guarda.por(null); codigo = null; }
      $('e-geral').textContent = (r.data && r.data.erro) || 'Não foi possível gerar o Pix agora. Tente de novo em instantes.';
      return false;
    });
  }

  $('cadastro').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var b = $('enviar'); if (b.disabled) return;
    ['nome', 'email', 'fone', 'geral'].forEach(function (c) { erro(c, ''); });
    b.disabled = true; b.textContent = 'Gerando o Pix…';
    postar(URLS.cadastro, { nome: $('nome').value.trim(), email: $('email').value.trim(), fone: $('fone').value, site: $('site').value, avisos: $('avisos').checked })
      .then(function (r) {
        if (r.status === 422 && r.data.errors) {
          var campos = ['nome', 'email', 'fone'].filter(function (c) { return r.data.errors[c]; });
          campos.forEach(function (c) { erro(c, r.data.errors[c][0]); });
          if (campos[0]) $(campos[0]).focus();
          return;
        }
        if (r.status === 429) { $('e-geral').textContent = 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.'; return; }
        if (!r.data || !r.data.ok) { $('e-geral').textContent = 'Não foi possível enviar agora. Tente de novo em instantes.'; return; }
        codigo = r.data.codigo; guarda.por(codigo); pixel('Lead', codigo);
        return gerarPix().then(function (ok) { if (ok) { pixel('InitiateCheckout', codigo); $('pagarTitulo').focus({ preventScroll: true }); $('comprar').scrollIntoView({ block: 'start' }); } });
      })
      .catch(function () { $('e-geral').textContent = 'Sem conexão. Confira a internet e tente de novo.'; })
      .then(function () { b.disabled = false; b.textContent = 'Quero o curso'; });
  });

  $('copiar').addEventListener('click', function () {
    var b = this, t = $('copiaPix'); t.select();
    (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).catch(function () { document.execCommand('copy'); });
    b.textContent = 'Código copiado'; setTimeout(function () { b.textContent = 'Copiar código Pix'; }, 2000);
  });
  $('paguei').addEventListener('click', function () {
    var b = this; b.disabled = true;
    postar(URLS.paguei, { codigo: codigo, pagador: $('pagador').value.trim() }).then(function (r) {
      if (r.data && r.data.ok) mostrar(r.data); else aviso('Não foi possível avisar agora. Tente de novo.', true);
    }).catch(function () { aviso('Sem conexão. Tente de novo.', true); }).then(function () { b.disabled = false; });
  });
  $('trocar').addEventListener('click', function (ev) {
    ev.preventDefault(); guarda.por(null); codigo = null;
    $('pagar').hidden = true; $('cadastro').hidden = false; $('nome').focus();
  });

  // quem volta à página retoma a própria compra
  if (codigo) gerarPix().then(function (ok) { if (!ok) $('e-geral').textContent = ''; }).catch(function () {});

  var ck = $('cookies');
  if (!/(?:^|;\s*)wf_cookies=(tudo|essenciais)(?:;|$)/.test(document.cookie)) ck.hidden = false;
  $('abrirCookies').addEventListener('click', function () { ck.hidden = false; });
  ck.addEventListener('click', function (ev) {
    var v = ev.target.getAttribute('data-v'); if (!v) return;
    document.cookie = 'wf_cookies=' + v + '; max-age=31536000; path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
    ck.hidden = true;
    if (window.fbq) fbq('consent', v === 'tudo' ? 'grant' : 'revoke');
  });
})();
</script>
</body>
</html>
