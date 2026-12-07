@extends('plugins.agenda.layouts.painel')
@section('titulo', 'Clientes')
@section('conteudo')
<div class="cabecalho"><h1>Clientes</h1></div>
<div class="cartao">
    <form method="get" class="linha" style="margin-bottom:.8rem">
        <input type="search" name="q" value="{{ $busca }}" placeholder="Buscar por nome ou telefone" aria-label="Buscar" style="flex:1;min-width:180px">
        <button class="btn">Buscar</button>
    </form>
    <div class="tabela-rolo">
        <table>
            <thead><tr><th>Nome</th><th>Telefone</th><th class="num">Atendimentos</th><th class="so-mesa">Último</th></tr></thead>
            <tbody>
            @forelse($clientes as $c)
                <tr>
                    <td><a href="{{ route('plugins.agenda.clientes.ver', $c) }}"><b>{{ $c->nome }}</b></a></td>
                    <td class="nowrap">{{ $c->telefoneFormatado() }}</td>
                    <td class="num">{{ $c->atendimentos }}</td>
                    <td class="so-mesa">{{ $c->ultimo ? \Illuminate\Support\Carbon::parse($c->ultimo)->format('d/m/Y') : '—' }}</td>
                </tr>
            @empty
                <tr><td colspan="4" class="vazio">{{ $busca !== '' ? 'Nenhum cliente encontrado.' : 'Os clientes aparecem aqui depois do primeiro agendamento.' }}</td></tr>
            @endforelse
            </tbody>
        </table>
    </div>
    @if($clientes->hasPages())
        <div class="linha entre" style="margin-top:.8rem">
            @if($clientes->previousPageUrl())<a class="btn mini" href="{{ $clientes->previousPageUrl() }}">← Anteriores</a>@else<span></span>@endif
            <span class="suave pequeno">Página {{ $clientes->currentPage() }} de {{ $clientes->lastPage() }}</span>
            @if($clientes->nextPageUrl())<a class="btn mini" href="{{ $clientes->nextPageUrl() }}">Próximos →</a>@else<span></span>@endif
        </div>
    @endif
</div>

@if(true)
<details class="cartao editar" @if($errors->any()) open @endif>
    <summary>+ Cadastrar cliente</summary>
    <form method="post" action="{{ route('plugins.agenda.clientes.criar') }}">
        @csrf
        <div class="grade g3">
            <div class="campo"><label for="nome">Nome</label><input id="nome" name="nome" type="text" required maxlength="120" value="{{ old('nome') }}"></div>
            <div class="campo"><label for="telefone">WhatsApp (com DDD)</label><input id="telefone" name="telefone" type="tel" required maxlength="20" value="{{ old('telefone') }}"></div>
            <div class="campo"><label for="email">E-mail (opcional)</label><input id="email" name="email" type="email" maxlength="160" value="{{ old('email') }}"></div>
        </div>
        <button class="btn primario">Cadastrar</button>
    </form>
</details>
@endif
@endsection
