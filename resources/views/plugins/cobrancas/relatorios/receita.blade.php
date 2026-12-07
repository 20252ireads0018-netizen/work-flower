@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Receita')
@section('conteudo')
<div class="topo">
    <div><h1>Receita por período</h1><div class="suave">Pagamentos registrados de {{ $de->format('d/m/Y') }} a {{ $ate->format('d/m/Y') }}.</div></div>
    <div class="acoes nao-imprimir">
        <a class="btn" href="{{ route('plugins.cobrancas.relatorios.receita', ['de' => $de->format('Y-m-d'), 'ate' => $ate->format('Y-m-d'), 'formato' => 'csv']) }}">Exportar CSV</a>
        <button class="btn" type="button" onclick="window.print()">Imprimir</button>
    </div>
</div>

<form method="get" class="filtros nao-imprimir">
    <div><label for="de">De</label><input id="de" type="date" name="de" value="{{ $de->format('Y-m-d') }}"></div>
    <div><label for="ate">Até</label><input id="ate" type="date" name="ate" value="{{ $ate->format('Y-m-d') }}"></div>
    <div><button class="btn" type="submit">Aplicar</button></div>
</form>

<div class="grade">
    <div class="indicador bom"><div class="rotulo">Recebido</div><div class="valor">@brl($total)</div><div class="nota">{{ $quantidade }} pagamento(s)</div></div>
    <div class="indicador"><div class="rotulo">Ticket médio</div><div class="valor">@brl($quantidade ? intdiv($total, $quantidade) : 0)</div></div>
    <div class="indicador"><div class="rotulo">Multa e juros recebidos</div><div class="valor">@brl($encargos)</div></div>
</div>

<div class="grade-2">
    <div class="cartao">
        <h2>Por mês</h2>
        @if ($porMes->isEmpty()) <div class="vazio">Sem pagamentos no período.</div>
        @else
            <div class="tabela-rolagem"><table>
                <thead><tr><th>Mês</th><th>Pagamentos</th><th class="direita">Recebido</th></tr></thead>
                <tbody>@foreach ($porMes as $mes => $linha)
                    <tr><td>{{ $mes }}</td><td>{{ $linha['quantidade'] }}</td><td class="direita num">@brl($linha['total'])</td></tr>
                @endforeach</tbody>
            </table></div>
        @endif
    </div>
    <div class="cartao">
        <h2>Por forma de pagamento</h2>
        @if ($porForma->isEmpty()) <div class="vazio">Sem pagamentos no período.</div>
        @else
            <div class="tabela-rolagem"><table>
                <thead><tr><th>Forma</th><th>Pagamentos</th><th class="direita">Recebido</th></tr></thead>
                <tbody>@foreach ($porForma as $linha)
                    <tr><td>{{ $linha['nome'] }}</td><td>{{ $linha['quantidade'] }}</td><td class="direita num">@brl($linha['total'])</td></tr>
                @endforeach</tbody>
            </table></div>
        @endif
    </div>
</div>

@if ($pagas->isNotEmpty())
    <div class="cartao">
        <h2>Pagamentos</h2>
        <div class="tabela-rolagem"><table>
            <thead><tr><th>Pago em</th><th>Cliente</th><th>Descrição</th><th>Forma</th><th class="direita">Valor pago</th></tr></thead>
            <tbody>@foreach ($pagas as $cobranca)
                <tr>
                    <td>{{ $cobranca->pago_em->format('d/m/Y') }}</td>
                    <td>{{ $cobranca->cliente->nome }}</td>
                    <td><a href="{{ route('plugins.cobrancas.cobrancas.show', $cobranca) }}">{{ $cobranca->descricao }}</a></td>
                    <td>{{ config('plugin_cobrancas.formas_pagamento')[$cobranca->forma_pagamento] ?? '' }}</td>
                    <td class="direita num">@brl($cobranca->valor_pago_centavos)</td>
                </tr>
            @endforeach</tbody>
        </table></div>
    </div>
@endif
@endsection
