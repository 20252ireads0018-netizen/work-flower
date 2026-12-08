{{-- Plugin Artifice dentro do Work Flower: página própria (sem o cabeçalho do Work Flower) que aparece numa aba ou num
     cartão do quadro. Os arquivos do Artifice ficam em public/plugin-artifice (laboratórios, three.js, sons, áudio). --}}
@php($cspNonceArtifice = '')
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="robots" content="noindex">
    <title>@yield('titulo', 'Artifice') · Work Flower</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=IBM+Plex+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
    <script>
        try { if (localStorage.getItem('af-aprender') === '1') document.documentElement.classList.add('aprender'); } catch (e) {}
        window.artificeDPR = Math.min(window.devicePixelRatio || 1, window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2);
    </script>
    <script src="{{ asset('plugin-artifice/js/sons.js') }}?v={{ @filemtime(public_path('plugin-artifice/js/sons.js')) }}" defer></script>
    <script src="{{ asset('plugin-artifice/js/aprendizado.js') }}?v={{ @filemtime(public_path('plugin-artifice/js/aprendizado.js')) }}" defer></script>
    <link rel="stylesheet" href="{{ asset('plugin-artifice/css/app.css') }}?v={{ @filemtime(public_path('plugin-artifice/css/app.css')) }}">
    <style>
        /* dentro do Work Flower: sem cabeçalho e rodapé do site antigo; ocupa toda a aba ou o cartão */
        html, body { height: 100%; }
        body.wf-plugin { min-height: 0; }
        body.wf-plugin .lab-main { padding: 0; max-width: none; height: 100%; }
        body.wf-plugin .lab { height: 100vh; }
        body.wf-cartao .lab-barra { padding: 4px 8px; gap: 6px; }
        body.wf-cartao .lab-voltar { display: none; }
    </style>
    @stack('head')
    <script src="{{ asset('js/i18n.js') }}?v={{ @filemtime(public_path('js/i18n.js')) }}" data-base="{{ asset('i18n') }}/" data-v="{{ @filemtime(public_path('i18n/en.json')) }}"></script>
</head>
<body class="@yield('classe_body') wf-plugin {{ request()->boolean('cartao') ? 'wf-cartao' : '' }}" @isset($slug) data-area="{{ $slug }}" @endisset @isset($area) style="--acento: {{ $area['cor'] }}" @endisset>
    <main class="@yield('classe_main', 'conteudo')">
        @yield('conteudo')
    </main>
    @stack('scripts')
    @if ($pena ?? false)
        <script src="{{ asset('plugin-artifice/js/pena.js') }}?v={{ @filemtime(public_path('plugin-artifice/js/pena.js')) }}" defer></script>
        <script src="{{ asset('js/canto-painel.js') }}?v={{ @filemtime(public_path('js/canto-painel.js')) }}" defer></script>
    @endif
    <script>
        // cartão do quadro do Work Flower: avisa a página de fora qual laboratório está aberto (para reabrir o mesmo)
        (function () {
            if (window.parent === window) return;
            const avisar = () => {
                const p = new URL(location.href).searchParams.get('projeto');
                window.parent.postMessage({ wfPlugin: @json(($pena ?? false) ? 'mesa-escrita' : 'artifice'), bloco: @json(request('bloco')), projeto: p ? Number(p) : null }, location.origin);
            };
            for (const k of ['replaceState', 'pushState']) {
                const orig = history[k];
                history[k] = function () { const r = orig.apply(this, arguments); setTimeout(avisar, 0); return r; };
            }
        })();
    </script>
@include('partials.escritorzinho-conta')
</body>
</html>
