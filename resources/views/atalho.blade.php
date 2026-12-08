{{-- Página de um atalho: tem manifesto próprio (start_url = a tela escolhida). Aberta pelo atalho instalado, vai direto para a tela. --}}
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $nome }}</title>
    <link rel="manifest" href="{{ $manifesto }}">
    <meta name="theme-color" content="#0b0f14">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="{{ $nome }}">
    <link rel="apple-touch-icon" href="{{ asset('icons/apple-touch-icon.png') }}">
    <link rel="icon" href="{{ asset('icons/work-flower.ico') }}">
    <script>
        // aberto pelo ícone (app instalado ou atalho do iPhone): vai direto para a tela
        if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) location.replace(@json($alvo));
    </script>
    <style>
        body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0b0f14; color: #e7e9ee; font: 15px/1.5 'DM Sans', system-ui, sans-serif; }
        .c { width: min(30rem, 92vw); background: #14181f; border: 1px solid #262c36; border-radius: 1rem; padding: 1.4rem; }
        h1 { font-size: 1.25rem; margin: 0 0 .3rem; } p { color: #a3a9b6; margin: .4rem 0; }
        .b { display: block; width: 100%; box-sizing: border-box; text-align: center; margin-top: .6rem; padding: .65rem; border-radius: .7rem; border: 1px solid #333a46; background: #1b2029; color: inherit; text-decoration: none; font-weight: 600; cursor: pointer; font-size: .95rem; }
        .b.pri { background: #8b5cf6; border-color: #8b5cf6; color: #fff; }
        .b[hidden] { display: none; } small { color: #7c8392; display: block; margin-top: .8rem; }
    </style>
</head>
<body>
<div class="c">
    <h1>Atalho: {{ $nome }}</h1>
    <p>Crie um ícone que abre direto esta tela, sem passar pelo painel.</p>
    <button class="b pri" id="instalar" hidden type="button">Criar atalho (instalar como app)</button>
    <a class="b" id="win" href="{{ $arquivo }}">Baixar atalho para a área de trabalho (Windows)</a>
    <p id="ios" hidden>No iPhone ou iPad: toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.</p>
    <p id="android" hidden>No Android: abra o menu <b>⋮</b> do navegador e toque em <b>Adicionar à tela inicial</b> (ou <b>Instalar app</b>).</p>
    <a class="b" href="{{ $alvo }}">Abrir a tela agora</a>
    <small>No Windows, depois de baixar, arraste o arquivo para a área de trabalho. O atalho guarda este endereço: {{ $alvo }}</small>
</div>
<script>
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua)) { document.getElementById('ios').hidden = false; document.getElementById('win').hidden = true; }
    else if (/Android/.test(ua)) { document.getElementById('android').hidden = false; document.getElementById('win').hidden = true; }
    let pedido = null;
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedido = e; document.getElementById('instalar').hidden = false; });
    document.getElementById('instalar').onclick = async () => { if (!pedido) return; pedido.prompt(); await pedido.userChoice; pedido = null; document.getElementById('instalar').hidden = true; };
</script>
</body>
</html>
