@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Cobranças')
@section('conteudo')
<div class="topo">
    <div><h1>Cobranças</h1><div class="suave">{{ $cobrancas->total() }} cobrança(s) · @brl($total)</div></div>
    <div class="acoes">
        <form method="post" action="{{ route('plugins.cobrancas.cobrancas.gerar') }}">@csrf
            <button class="btn" type="submit" title="Gera agora as cobranças das assinaturas ativas. Não duplica.">Gerar cobranças do período</button></form>
        <a class="btn" href="{{ route('plugins.cobrancas.cobrancas.exportar', request()->query()) }}">Exportar CSV</a>
        <a class="btn btn-primario" href="{{ route('plugins.cobrancas.cobrancas.create') }}">Nova cobrança</a>
    </div>
</div>

<div class="abas">
    @foreach (['abertas' => 'Em aberto', 'atrasadas' => 'Atrasadas', 'pagas' => 'Pagas', 'canceladas' => 'Canceladas', 'todas' => 'Todas'] as $chave => $rotulo)
        <a href="{{ route('plugins.cobrancas.cobrancas.index', ['situacao' => $chave] + request()->only(['q', 'de', 'ate'])) }}" @class(['ativo' => $filtros['situacao'] === $chave])>{{ $rotulo }}</a>
    @endforeach
</div>

<form method="get" class="filtros">
    <input type="hidden" name="situacao" value="{{ $filtros['situacao'] }}">
    <div style="flex:1;min-width:200px;"><label for="q">Buscar</label><input id="q" type="search" name="q" value="{{ $filtros['q'] }}" placeholder="Cliente ou descrição"></div>
    <div><label for="de">Vencimento de</label><input id="de" type="date" name="de" value="{{ $filtros['de'] }}"></div>
    <div><label for="ate">até</label><input id="ate" type="date" name="ate" value="{{ $filtros['ate'] }}"></div>
    <div><button class="btn" type="submit">Filtrar</button></div>
</form>

<div class="cartao">
    @if ($cobrancas->isEmpty())
        <div class="vazio">Nenhuma cobrança nesta lista.</div>
    @else
        <div class="tabela-rolagem" style="margin-top:-18px;"><table>
            <thead><tr><th>Cliente</th><th>Descrição</th><th>Vencimento</th><th class="direita">Valor</th><th>Situação</th><th></th></tr></thead>
            <tbody>
            @foreach ($cobrancas as $cobranca)
                <tr>
                    <td><a href="{{ route('plugins.cobrancas.clientes.show', $cobranca->cliente_id) }}">{{ $cobranca->cliente->nome }}</a></td>
                    <td>{{ $cobranca->descricao }}</td>
                    <td>{{ $cobranca->vencimento->format('d/m/Y') }}</td>
                    <td class="direita num">@brl($cobranca->status === 'paga' ? $cobranca->valor_pago_centavos : $cobranca->totalAtualizado())
                        @if ($cobranca->atrasada())<div class="pequeno suave">original @brl($cobranca->valor_centavos)</div>@endif</td>
                    <td>@include('plugins.cobrancas.partials.situacao')</td>
                    <td class="direita"><a class="btn btn-p" href="{{ route('plugins.cobrancas.cobrancas.show', $cobranca) }}">{{ $cobranca->status === 'aberta' ? 'Abrir / dar baixa' : 'Abrir' }}</a></td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    @endif
</div>
{{ $cobrancas->links('plugins.cobrancas.paginacao') }}
@endsection
