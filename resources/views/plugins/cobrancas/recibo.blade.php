@extends('plugins.cobrancas.layouts.publico')
@section('titulo', 'Recibo · '.$cobranca->empresa->nome)
@section('noindex', '1')
@section('sem_topo', '1')
@section('conteudo')
@php $formas = config('plugin_cobrancas.formas_pagamento'); $empresa = $cobranca->empresa; @endphp
<div class="recibo">
    <div class="topo">
        <div>
            <h1>RECIBO</h1>
            <div class="suave">Nº {{ str_pad((string) $cobranca->id, 6, '0', STR_PAD_LEFT) }}</div>
        </div>
        <div class="direita">
            <strong>{{ $empresa->nome }}</strong>
            @if ($empresa->documento)<div class="pequeno">{{ $empresa->documento }}</div>@endif
            @if ($empresa->telefone)<div class="pequeno">{{ $empresa->telefone }}</div>@endif
            @if ($empresa->email)<div class="pequeno">{{ $empresa->email }}</div>@endif
        </div>
    </div>

    <p style="font-size:1.05rem;">Recebemos de <strong>{{ $cobranca->cliente->nome }}</strong>@if ($cobranca->cliente->documento), CPF/CNPJ {{ $cobranca->cliente->documento }},@endif
        a quantia de <strong>@brl($cobranca->valor_pago_centavos)</strong>, referente a <strong>{{ $cobranca->descricao }}</strong>.</p>

    <dl class="dados" style="margin:18px 0;">
        <dt>Vencimento</dt><dd>{{ $cobranca->vencimento->format('d/m/Y') }}</dd>
        <dt>Valor original</dt><dd class="num">@brl($cobranca->valor_centavos)</dd>
        @if ($cobranca->multa_centavos + $cobranca->juros_centavos > 0)
            <dt>Multa</dt><dd class="num">@brl($cobranca->multa_centavos)</dd>
            <dt>Juros</dt><dd class="num">@brl($cobranca->juros_centavos)</dd>
        @endif
        <dt>Valor pago</dt><dd class="num"><strong>@brl($cobranca->valor_pago_centavos)</strong></dd>
        <dt>Data do pagamento</dt><dd>{{ $cobranca->pago_em->format('d/m/Y') }}</dd>
        <dt>Forma</dt><dd>{{ $formas[$cobranca->forma_pagamento] ?? '—' }}</dd>
    </dl>

    <p class="suave pequeno">Emitido em {{ now()->format('d/m/Y') }}.</p>
    <div class="assinatura">{{ $empresa->nome }}</div>

    <div class="acoes nao-imprimir" style="margin-top:26px;">
        <button class="btn btn-primario" type="button" onclick="window.print()">Imprimir ou salvar em PDF</button>
    </div>
</div>
@endsection
