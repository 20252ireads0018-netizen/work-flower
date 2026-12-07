@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Clientes')
@section('conteudo')
<div class="topo">
    <div>
        <h1>Clientes</h1>
        <div class="suave">{{ $empresa->clientesAtivos() }} ativo(s)@if ($empresa->limiteClientes()) de {{ $empresa->limiteClientes() }} permitidos no plano {{ $empresa->nomePlano() }}@endif</div>
    </div>
    <div class="acoes">
        <a class="btn" href="{{ route('plugins.cobrancas.clientes.exportar') }}">Exportar CSV</a>
        <a class="btn btn-primario" href="{{ route('plugins.cobrancas.clientes.create') }}">Novo cliente</a>
    </div>
</div>

<form method="get" class="filtros">
    <div style="flex:1;min-width:220px;"><label for="q">Buscar</label><input id="q" type="search" name="q" value="{{ $busca }}" placeholder="Nome, e-mail, documento ou telefone"></div>
    <div><label for="situacao">Situação</label>
        <select id="situacao" name="situacao">
            <option value="">Todos</option>
            <option value="ativos" @selected($situacao === 'ativos')>Ativos</option>
            <option value="inativos" @selected($situacao === 'inativos')>Inativos</option>
        </select></div>
    <div><button class="btn" type="submit">Filtrar</button></div>
</form>

<div class="cartao">
    @if ($clientes->isEmpty())
        <div class="vazio">Nenhum cliente encontrado. <a href="{{ route('plugins.cobrancas.clientes.create') }}">Cadastrar o primeiro</a>.</div>
    @else
        <div class="tabela-rolagem" style="margin-top:-18px;"><table>
            <thead><tr><th>Nome</th><th>Contato</th><th>Assinaturas</th><th>Situação</th><th></th></tr></thead>
            <tbody>
            @foreach ($clientes as $cliente)
                <tr>
                    <td><a href="{{ route('plugins.cobrancas.clientes.show', $cliente) }}"><strong>{{ $cliente->nome }}</strong></a></td>
                    <td class="pequeno">{{ $cliente->telefone }}@if ($cliente->telefone && $cliente->email)<br>@endif{{ $cliente->email }}</td>
                    <td>{{ $cliente->assinaturas_ativas }}</td>
                    <td>
                        <span class="etiqueta {{ $cliente->ativo ? 'ok' : '' }}">{{ $cliente->ativo ? 'Ativo' : 'Inativo' }}</span>
                        @if ($cliente->cobrancas_atrasadas) <span class="etiqueta erro">{{ $cliente->cobrancas_atrasadas }} atrasada(s)</span> @endif
                    </td>
                    <td class="direita"><a href="{{ route('plugins.cobrancas.clientes.edit', $cliente) }}">Editar</a></td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    @endif
</div>
{{ $clientes->links('plugins.cobrancas.paginacao') }}
@endsection
