@extends('plugins.cobrancas.layouts.publico')
@section('titulo', 'Cobrança · '.$empresa->nome)
@section('noindex', '1')
@section('sem_topo', '1')
@section('conteudo')
<div class="caixa caixa-media">
    <div class="cartao">
        <div class="suave pequeno">Cobrança de</div>
        <h1>{{ $empresa->nome }}</h1>
        <p class="suave">Para {{ $cobranca->cliente->nome }}</p>

        @if (session('ok')) <div class="aviso aviso-ok">{{ session('ok') }}</div> @endif

        <dl class="dados" style="margin-bottom:14px;">
            <dt>Referente a</dt><dd>{{ $cobranca->descricao }}</dd>
            <dt>Vencimento</dt><dd>{{ $cobranca->vencimento->format('d/m/Y') }}</dd>
            @if ($cobranca->status === 'aberta' && $encargos['dias'] > 0)
                <dt>Valor original</dt><dd class="num">@brl($cobranca->valor_centavos)</dd>
                <dt>Multa e juros</dt><dd class="num">@brl($encargos['multa'] + $encargos['juros']) ({{ $encargos['dias'] }} dia(s) de atraso)</dd>
            @endif
        </dl>

        @if ($cobranca->status === 'paga')
            <div class="aviso aviso-ok"><strong>Pagamento confirmado</strong> em {{ $cobranca->pago_em->format('d/m/Y') }}. Obrigado!</div>
            <div class="valor-grande">@brl($cobranca->valor_pago_centavos)</div>
            <p style="margin-top:14px;"><a class="btn" href="{{ route('cobranca.publica.recibo', $cobranca->codigo) }}">Ver recibo</a></p>
        @else
            <div class="suave pequeno">{{ $encargos['dias'] > 0 ? 'Valor atualizado para hoje' : 'Valor' }}</div>
            <div class="valor-grande" style="margin-bottom:14px;">@brl($cobranca->totalAtualizado())</div>

            @if ($pix)
                @include('plugins.cobrancas.partials.pix', ['pix' => $pix])
                @if ($cobranca->avisou_pagamento_em)
                    <div class="aviso aviso-info">Você avisou o pagamento em {{ $cobranca->avisou_pagamento_em->format('d/m/Y H:i') }}. Aguarde a confirmação de {{ $empresa->nome }}.</div>
                @else
                    <form method="post" action="{{ route('cobranca.publica.paguei', $cobranca->codigo) }}">@csrf
                        <button class="btn btn-primario btn-bloco btn-g" type="submit">Já paguei</button>
                    </form>
                    <p class="pequeno suave centro" style="margin:8px 0 0;">Avisa {{ $empresa->nome }} para conferir e confirmar seu pagamento.</p>
                @endif
            @else
                <div class="aviso aviso-alerta">O pagamento por Pix ainda não está disponível nesta cobrança. Entre em contato com {{ $empresa->nome }}@if ($empresa->telefone) pelo telefone {{ $empresa->telefone }}@endif.</div>
            @endif
        @endif
    </div>
    <p class="pequeno suave centro">Em caso de dúvida sobre esta cobrança, fale com {{ $empresa->nome }}@if ($empresa->telefone) · {{ $empresa->telefone }} @endif @if ($empresa->email) · {{ $empresa->email }} @endif</p>
</div>
@endsection
