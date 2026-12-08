<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>@yield('titulo', 'Painel') · Cobranças Recorrentes</title>
        <link rel="stylesheet" href="{{ asset('plugin-cobrancas/css/app.css') }}?v=1">
    <script defer src="{{ asset('plugin-cobrancas/js/alpine.min.js') }}"></script>
    <script src="{{ asset('js/i18n.js') }}?v={{ @filemtime(public_path('js/i18n.js')) }}" data-base="{{ asset('i18n') }}/" data-v="{{ @filemtime(public_path('i18n/en.json')) }}"></script>
</head>
<body>
@if (request()->boolean('cartao'))<style>.lateral{display:none!important}.app{grid-template-columns:1fr!important;display:block!important}</style>@endif
@php
    $usuario = auth()->user();
    $menu = [
        ['plugins.cobrancas.painel', 'Painel', 'plugins.cobrancas.painel'],
        ['plugins.cobrancas.cobrancas.index', 'Cobranças', 'plugins.cobrancas.cobrancas.*'],
        ['plugins.cobrancas.clientes.index', 'Clientes', 'plugins.cobrancas.clientes.*'],
        ['plugins.cobrancas.planos.index', 'Planos', 'plugins.cobrancas.planos.*'],
        ['plugins.cobrancas.lembretes.index', 'Lembretes', 'plugins.cobrancas.lembretes.*'],
    ];
@endphp
<div class="app">
    <aside class="lateral nao-imprimir" x-data="{ aberto: false }">
        <div class="marca">
            <span style="display:flex;align-items:center;gap:10px;"><span class="marca-icone">R$</span> Cobranças</span>
            <button type="button" class="menu-movel" @click="aberto = !aberto">Menu</button>
        </div>
        <div class="dobravel" :class="{ aberto: aberto }">
            <nav>
                @foreach ($menu as [$rota, $rotulo, $padrao])
                    <a href="{{ route($rota) }}" @class(['ativo' => request()->routeIs($padrao)])>{{ $rotulo }}</a>
                @endforeach
                <div class="grupo">Relatórios</div>
                <a href="{{ route('plugins.cobrancas.relatorios.inadimplencia') }}" @class(['ativo' => request()->routeIs('plugins.cobrancas.relatorios.inadimplencia')])>Inadimplência</a>
                <a href="{{ route('plugins.cobrancas.relatorios.receita') }}" @class(['ativo' => request()->routeIs('plugins.cobrancas.relatorios.receita')])>Receita</a>
                <div class="grupo">Conta</div>
                    <a href="{{ route('plugins.cobrancas.config.index') }}" @class(['ativo' => request()->routeIs('plugins.cobrancas.config.*')])>Configurações</a>
            </nav>
            <div class="rodape">
                <div><strong>{{ $empresaAtual->nome }}</strong></div>
                <div>{{ $usuario->name }}</div>
                <div class="pequeno" style="color:#8fb0ac;">{{ $empresaAtual->nomePlano() }}</div>
            </div>
        </div>
    </aside>
    <main class="conteudo">
        @if (session('ok')) <div class="aviso aviso-ok">{{ session('ok') }}</div> @endif
        @if (session('erro')) <div class="aviso aviso-erro">{{ session('erro') }}</div> @endif
        @if ($errors->any())
            <div class="aviso aviso-erro">@foreach ($errors->all() as $mensagem) <div>{{ $mensagem }}</div> @endforeach</div>
        @endif
        @yield('conteudo')
    </main>
</div>
</body>
</html>
