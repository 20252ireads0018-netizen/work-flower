@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Nova cobrança')
@section('conteudo')
<div class="topo">
    <div><h1>Nova cobrança avulsa</h1><div class="suave">Para valores fora da assinatura: matrícula, taxa, serviço extra.</div></div>
    <a class="btn" href="{{ route('plugins.cobrancas.cobrancas.index') }}">Voltar</a>
</div>

@if ($clientes->isEmpty())
    <div class="cartao vazio">Cadastre um cliente ativo antes de criar a cobrança. <a href="{{ route('plugins.cobrancas.clientes.create') }}">Novo cliente</a></div>
@else
    <form method="post" action="{{ route('plugins.cobrancas.cobrancas.store') }}" class="cartao" style="max-width:680px;">
        @csrf
        <div class="campo"><label for="cliente_id">Cliente</label>
            <select id="cliente_id" name="cliente_id" required>
                <option value="">Escolha…</option>
                @foreach ($clientes as $cliente)
                    <option value="{{ $cliente->id }}" @selected((int) old('cliente_id', $clienteId) === $cliente->id)>{{ $cliente->nome }}</option>
                @endforeach
            </select></div>
        <div class="campo"><label for="descricao">Descrição</label><input id="descricao" type="text" name="descricao" value="{{ old('descricao') }}" required maxlength="160" placeholder="Ex.: Taxa de matrícula"></div>
        <div class="linha">
            <div class="campo"><label for="valor">Valor (R$)</label><input id="valor" type="text" name="valor" value="{{ old('valor') }}" required inputmode="decimal" placeholder="0,00"></div>
            <div class="campo"><label for="vencimento">Vencimento</label><input id="vencimento" type="date" name="vencimento" value="{{ old('vencimento', today()->addDays(5)->format('Y-m-d')) }}" required></div>
        </div>
        <div class="campo"><label for="observacoes">Observações internas</label><textarea id="observacoes" name="observacoes" maxlength="1000">{{ old('observacoes') }}</textarea><div class="dica">Não aparecem para o cliente.</div></div>
        <button class="btn btn-primario" type="submit">Criar cobrança</button>
    </form>
@endif
@endsection
