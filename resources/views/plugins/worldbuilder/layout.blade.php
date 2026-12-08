{{-- Plugin Worldbuilder no Work Flower (aba /plugins/worldbuilder ou cartão do quadro). Estilo em public/plugin-worldbuilder. --}}
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#140d07">
    <title>@yield('title', 'Worldbuilder')</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=IM+Fell+English:ital@0;1&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="{{ asset('plugin-worldbuilder/css/worldbuilder.css') }}?v={{ @filemtime(public_path('plugin-worldbuilder/css/worldbuilder.css')) ?: 1 }}">
    <script src="{{ asset('js/i18n.js') }}?v={{ @filemtime(public_path('js/i18n.js')) }}" data-base="{{ asset('i18n') }}/" data-v="{{ @filemtime(public_path('i18n/en.json')) }}"></script>
</head>
<body class="wb">
    <header class="wb-topo">
        <a class="wb-marca" href="{{ route('plugins.worldbuilder.index') }}">
            @include('plugins.worldbuilder.bussola')
            <span>Worldbuilder</span>
        </a>
        <nav class="wb-menu" aria-label="Worldbuilder">
            <a href="{{ route('plugins.worldbuilder.index') }}" @class(['on' => request()->routeIs('plugins.worldbuilder.index')])>Meus mundos</a>
            <a href="{{ route('plugins.worldbuilder.explorar') }}" @class(['on' => request()->routeIs('plugins.worldbuilder.explorar')])>Explorar</a>
        </nav>
    </header>
    <main>
        @yield('conteudo')
    </main>
    @stack('scripts')
</body>
</html>
