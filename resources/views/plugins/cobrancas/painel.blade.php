@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Painel')
@section('conteudo')
<div class="topo">
    <div>
        <h1>Painel</h1>
        <div class="suave">{{ now()->translatedFormat('d/m/Y') }} · {{ $clientesAtivos }} cliente(s) ativo(s)@if ($empresa->limiteClientes()) de {{ $empresa->limiteClientes() }} do plano @endif</div>
    </div>
    <div class="acoes">
        <a class="btn" href="{{ route('plugins.cobrancas.clientes.create') }}">Novo cliente</a>
        <a class="btn btn-primario" href="{{ route('plugins.cobrancas.cobrancas.create') }}">Nova cobrança</a>
    </div>
</div>

@unless ($empresa->pixPronto())
    <div class="aviso aviso-alerta">Cadastre a chave Pix da empresa para que as cobranças saiam com Pix copia e cola e QR Code.
        @if (true) <a href="{{ route('plugins.cobrancas.config.index') }}#pix"><strong>Cadastrar chave Pix</strong></a> @endif</div>
@endunless

<div class="grade">
    <div class="indicador"><div class="rotulo">A receber</div><div class="valor">@brl($aReceber)</div><div class="nota">{{ $qtdAbertas }} cobrança(s) em aberto</div></div>
    <div class="indicador bom"><div class="rotulo">Recebido neste mês</div><div class="valor">@brl($recebidoMes)</div><div class="nota">de @brl($previstoMes) com vencimento no mês</div></div>
    <div class="indicador {{ $qtdAtrasadas ? 'perigo' : '' }}"><div class="rotulo">Atrasado</div><div class="valor">@brl($atrasado)</div><div class="nota">{{ $qtdAtrasadas }} cobrança(s) vencida(s)</div></div>
</div>

@if ($avisos->isNotEmpty())
    <div class="cartao">
        <h2>Clientes que avisaram pagamento</h2>
        <p class="suave pequeno">Confira no extrato da sua conta e dê baixa. O aviso não confirma o pagamento.</p>
        <div class="tabela-rolagem"><table>
            <thead><tr><th>Cliente</th><th>Cobrança</th><th class="direita">Valor</th><th>Avisou em</th><th></th></tr></thead>
            <tbody>
            @foreach ($avisos as $cobranca)
                <tr>
                    <td>{{ $cobranca->cliente->nome }}</td>
                    <td>{{ $cobranca->descricao }}</td>
                    <td class="direita num">@brl($cobranca->valor_centavos)</td>
                    <td>{{ $cobranca->avisou_pagamento_em->format('d/m H:i') }}</td>
                    <td class="direita"><a class="btn btn-p btn-primario" href="{{ route('plugins.cobrancas.cobrancas.show', $cobranca) }}">Conferir e dar baixa</a></td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    </div>
@endif

<div class="grade-2">
    <div class="cartao">
        <h2>Atrasadas</h2>
        @if ($atrasadas->isEmpty())
            <div class="vazio">Nenhuma cobrança atrasada.</div>
        @else
            <div class="tabela-rolagem"><table>
                <thead><tr><th>Cliente</th><th>Venceu</th><th class="direita">Atualizado</th></tr></thead>
                <tbody>
                @foreach ($atrasadas as $cobranca)
                    <tr>
                        <td><a href="{{ route('plugins.cobrancas.cobrancas.show', $cobranca) }}">{{ $cobranca->cliente->nome }}</a></td>
                        <td>{{ $cobranca->vencimento->format('d/m/Y') }} <span class="etiqueta erro">{{ $cobranca->diasDeAtraso() }}d</span></td>
                        <td class="direita num">@brl($cobranca->totalAtualizado())</td>
                    </tr>
                @endforeach
                </tbody>
            </table></div>
            <p class="pequeno" style="margin:14px 0 0;"><a href="{{ route('plugins.cobrancas.relatorios.inadimplencia') }}">Ver relatório de inadimplência</a></p>
        @endif
    </div>
    <div class="cartao">
        <h2>Próximos vencimentos</h2>
        @if ($proximas->isEmpty())
            <div class="vazio">Nada a vencer. <a href="{{ route('plugins.cobrancas.clientes.index') }}">Crie assinaturas</a> para gerar cobranças.</div>
        @else
            <div class="tabela-rolagem"><table>
                <thead><tr><th>Cliente</th><th>Vence</th><th class="direita">Valor</th></tr></thead>
                <tbody>
                @foreach ($proximas as $cobranca)
                    <tr>
                        <td><a href="{{ route('plugins.cobrancas.cobrancas.show', $cobranca) }}">{{ $cobranca->cliente->nome }}</a></td>
                        <td>{{ $cobranca->vencimento->format('d/m/Y') }}</td>
                        <td class="direita num">@brl($cobranca->valor_centavos)</td>
                    </tr>
                @endforeach
                </tbody>
            </table></div>
        @endif
    </div>
</div>

<div class="cartao">
    <h2>Recebido nos últimos 6 meses</h2>
    @php $maior = max(1, max($recebidoPorMes)); @endphp
    <div class="barras">
        @foreach ($recebidoPorMes as $mes => $valor)
            <div class="barra" title="{{ \App\Plugins\Cobrancas\Dinheiro::formatar($valor) }}">
                <span class="num">{{ $valor ? \App\Plugins\Cobrancas\Dinheiro::numero($valor) : '' }}</span>
                <div class="coluna" style="height: {{ round($valor / $maior * 100) }}%"></div>
                <span>{{ $mes }}</span>
            </div>
        @endforeach
    </div>
</div>
@endsection
