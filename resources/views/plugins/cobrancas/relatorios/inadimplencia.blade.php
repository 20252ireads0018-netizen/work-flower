@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Inadimplência')
@section('conteudo')
<div class="topo">
    <div><h1>Inadimplência</h1><div class="suave">Cobranças vencidas e não pagas até hoje, com multa e juros.</div></div>
    <div class="acoes nao-imprimir">
        <a class="btn" href="{{ route('plugins.cobrancas.relatorios.inadimplencia', ['formato' => 'csv']) }}">Exportar CSV</a>
        <button class="btn" type="button" onclick="window.print()">Imprimir</button>
    </div>
</div>

<div class="grade">
    <div class="indicador perigo"><div class="rotulo">Total vencido (original)</div><div class="valor">@brl($totalOriginal)</div></div>
    <div class="indicador perigo"><div class="rotulo">Total atualizado</div><div class="valor">@brl($totalAtualizado)</div><div class="nota">com multa e juros até hoje</div></div>
    <div class="indicador"><div class="rotulo">Clientes inadimplentes</div><div class="valor">{{ $porCliente->count() }}</div></div>
</div>

<div class="cartao">
    <h2>Por tempo de atraso</h2>
    <div class="grade" style="margin:0;">
        @foreach ($faixas as $faixa => $valor)
            <div><div class="suave pequeno">{{ $faixa }}</div><div class="num"><strong>@brl($valor)</strong></div></div>
        @endforeach
    </div>
</div>

<div class="cartao">
    <h2>Por cliente</h2>
    @if ($porCliente->isEmpty())
        <div class="vazio">Ninguém em atraso. 🎉</div>
    @else
        <div class="tabela-rolagem"><table>
            <thead><tr><th>Cliente</th><th>Cobranças</th><th>Mais antiga</th><th>Atraso</th><th class="direita">Original</th><th class="direita">Atualizado</th></tr></thead>
            <tbody>
            @foreach ($porCliente as $linha)
                <tr>
                    <td><a href="{{ route('plugins.cobrancas.clientes.show', $linha['cliente']) }}">{{ $linha['cliente']->nome }}</a><div class="pequeno suave">{{ $linha['cliente']->telefone }}</div></td>
                    <td>{{ $linha['quantidade'] }}</td>
                    <td>{{ $linha['mais_antiga']->format('d/m/Y') }}</td>
                    <td>{{ $linha['maior_atraso'] }} dia(s)</td>
                    <td class="direita num">@brl($linha['original'])</td>
                    <td class="direita num"><strong>@brl($linha['atualizado'])</strong></td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    @endif
</div>
@endsection
