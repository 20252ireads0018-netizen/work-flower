<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('titulo', 'Cobranças Recorrentes')</title>
    <meta name="description" content="@yield('descricao', 'Controle de mensalidades e cobranças recorrentes com Pix copia e cola, lembretes por WhatsApp e relatórios.')">
    @hasSection('noindex') <meta name="robots" content="noindex"> @endif
    <link rel="icon" href="{{ asset('favicon.svg') }}" type="image/svg+xml">
    <link rel="stylesheet" href="{{ asset('plugin-cobrancas/css/app.css') }}?v=1">
    <script defer src="{{ asset('plugin-cobrancas/js/alpine.min.js') }}"></script>
    <script src="{{ asset('js/i18n.js') }}?v={{ @filemtime(public_path('js/i18n.js')) }}" data-base="{{ asset('i18n') }}/" data-v="{{ @filemtime(public_path('i18n/en.json')) }}"></script>
</head>
<body>
<div class="publico">
    @hasSection('sem_topo')
    @else
        <header class="publico-topo nao-imprimir">
            <div class="faixa">
                <a href="{{ url('/') }}" class="marca" style="text-decoration:none;"><span class="marca-icone">R$</span> Cobranças · Work Flower</a>
                <div class="acoes">
                </div>
            </div>
        </header>
    @endif
    @yield('conteudo')
    <footer class="rodape-publico nao-imprimir">
        <div class="faixa">Cobranças pelo <a href="{{ url('/') }}">Work Flower</a>. O sistema não movimenta dinheiro: cada pagamento vai direto para a chave Pix de quem cobra.</div>
    </footer>
</div>
</body>
</html>
