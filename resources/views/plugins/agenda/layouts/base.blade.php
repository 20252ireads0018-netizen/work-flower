<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>@yield('titulo', 'Agenda Online') · Agenda Online</title>
    <meta name="description" content="@yield('descricao', 'Agenda Online: agendamento online para salões, barbearias, clínicas, estúdios e qualquer negócio com hora marcada.')">
    <meta name="theme-color" content="@yield('cor', '#0f766e')">
        <link rel="stylesheet" href="{{ asset('plugin-agenda/css/app.css') }}?v={{ @filemtime(public_path('plugin-agenda/css/app.css')) }}">
    @if (request()->boolean('cartao'))<style>.lateral{display:none!important}.painel{grid-template-columns:1fr!important}</style>@endif
    @stack('cabeca')
    <script defer src="{{ asset('plugin-agenda/js/alpine.min.js') }}"></script>
    <script src="{{ asset('js/i18n.js') }}?v={{ @filemtime(public_path('js/i18n.js')) }}" data-base="{{ asset('i18n') }}/" data-v="{{ @filemtime(public_path('i18n/en.json')) }}"></script>
</head>
<body data-cartao="{{ request()->boolean('cartao') ? 1 : 0 }}" @hasSection('cor') style="--marca: @yield('cor'); --marca-escura: @yield('cor');" @endif class="@yield('classe')">
@yield('corpo')
@stack('scripts')
</body>
</html>
