{{-- Plugin Memória dentro do Work Flower (aba /plugins/memoria ou cartão do quadro). Estilo e script do Memória
     em public/plugin-memoria; os dados ficam na conta do Work Flower (App\Plugins\Memoria\Estado). --}}
@php($perfilMem = \App\Plugins\Memoria\Estado::de(auth()->user())->perfil())
@php($vencidasMem = \App\Plugins\Memoria\Estado::de(auth()->user())->revisoes()->filter->vencida()->count())
<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="robots" content="noindex">
    <title>@yield('titulo', 'Treino de memória') · Memória</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="{{ asset('plugin-memoria/css/app.css') }}?v={{ @filemtime(public_path('plugin-memoria/css/app.css')) }}">
    <style>
        .topo { position: static; }
        body.wf-cartao .topo-in { padding-block: .35rem; }
        body.wf-cartao .rodape { display: none; }
    </style>
    @stack('head')
    <script src="{{ asset('js/i18n.js') }}?v={{ @filemtime(public_path('js/i18n.js')) }}" data-base="{{ asset('i18n') }}/" data-v="{{ @filemtime(public_path('i18n/en.json')) }}"></script>
</head>
<body class="{{ request()->boolean('cartao') ? 'wf-cartao' : '' }}">
<header class="topo">
    <div class="topo-in">
        <nav class="menu" aria-label="Memória">
            <a href="{{ route('plugins.memoria.painel') }}" @class(['ativo' => request()->routeIs('plugins.memoria.painel')])>Painel</a>
            <a href="{{ route('plugins.memoria.textos') }}" @class(['ativo' => request()->routeIs('plugins.memoria.textos', 'plugins.memoria.texto')])>Textos</a>
            <a href="{{ route('plugins.memoria.coringas') }}" @class(['ativo' => request()->routeIs('plugins.memoria.coringas', 'plugins.memoria.coringa')])>Exercícios</a>
            <a href="{{ route('plugins.memoria.revisar') }}" @class(['ativo' => request()->routeIs('plugins.memoria.revisar')])>Revisar @if($vencidasMem)<span class="selo">{{ $vencidasMem }}</span>@endif</a>
            <a href="{{ route('plugins.memoria.ciencia') }}" @class(['ativo' => request()->routeIs('plugins.memoria.ciencia')])>Ciência</a>
        </nav>
        <div class="conta">
            <a href="{{ route('plugins.memoria.painel') }}" class="status" title="Seu painel">
                <span class="seq" title="Sequência de dias">
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 1c1 3 4 4.5 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 1.5.7 2.3 1.5 2.5C7 5.5 7 3 8 1z" fill="currentColor"/></svg>
                    {{ $perfilMem->sequenciaAtual() }}
                </span>
                <span class="pts" data-total>{{ number_format($perfilMem->pontos, 0, ',', '.') }}</span>
                <span class="nv">nv {{ $perfilMem->nivel() }}</span>
            </a>
        </div>
    </div>
</header>
<main class="pagina">
    @yield('conteudo')
</main>
<footer class="rodape">
    <p>Todos os textos são de obras em domínio público. <a href="{{ route('plugins.memoria.fontes') }}">Fontes</a> · <a href="{{ route('plugins.memoria.ciencia') }}">A ciência por trás</a></p>
</footer>
<script>window.MEMORIA = { logado: true, base: @json(url('plugins/memoria')), entrar: @json(route('login')), cadastro: @json(route('login')) };</script>
<script src="{{ asset('plugin-memoria/js/memoria.js') }}?v={{ @filemtime(public_path('plugin-memoria/js/memoria.js')) }}"></script>
@stack('scripts')
@include('partials.escritorzinho-conta')
</body>
</html>
