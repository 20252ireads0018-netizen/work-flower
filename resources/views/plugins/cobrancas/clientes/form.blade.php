@extends('plugins.cobrancas.layouts.app')
@section('titulo', $cliente->exists ? 'Editar cliente' : 'Novo cliente')
@section('conteudo')
<div class="topo">
    <h1>{{ $cliente->exists ? 'Editar cliente' : 'Novo cliente' }}</h1>
    <a class="btn" href="{{ $cliente->exists ? route('plugins.cobrancas.clientes.show', $cliente) : route('plugins.cobrancas.clientes.index') }}">Voltar</a>
</div>

<form method="post" action="{{ $cliente->exists ? route('plugins.cobrancas.clientes.update', $cliente) : route('plugins.cobrancas.clientes.store') }}" class="cartao" style="max-width:760px;">
    @csrf
    @if ($cliente->exists) @method('put') @endif
    <div class="campo"><label for="nome">Nome</label><input id="nome" type="text" name="nome" value="{{ old('nome', $cliente->nome) }}" required maxlength="160" autofocus></div>
    <div class="linha">
        <div class="campo"><label for="documento">CPF/CNPJ</label><input id="documento" type="text" name="documento" value="{{ old('documento', $cliente->documento) }}" maxlength="20"></div>
        <div class="campo"><label for="telefone">WhatsApp / telefone</label><input id="telefone" type="text" name="telefone" value="{{ old('telefone', $cliente->telefone) }}" maxlength="20" placeholder="(11) 91234-5678"><div class="dica">Com DDD, para o lembrete por WhatsApp.</div></div>
        <div class="campo"><label for="email">E-mail</label><input id="email" type="email" name="email" value="{{ old('email', $cliente->email) }}" maxlength="190"></div>
    </div>
    @if ($empresa->camposClientes())
        <div class="linha">
            @foreach ($empresa->camposClientes() as $campo)
                <div class="campo"><label for="extra_{{ $campo['chave'] }}">{{ $campo['rotulo'] }}</label>
                    <input id="extra_{{ $campo['chave'] }}" type="text" name="extras[{{ $campo['chave'] }}]" value="{{ old('extras.'.$campo['chave'], $cliente->extras[$campo['chave']] ?? '') }}" maxlength="255"></div>
            @endforeach
        </div>
    @elseif (true)
        <p class="pequeno suave">Precisa de outros campos (turma, unidade, matrícula)? <a href="{{ route('plugins.cobrancas.config.index') }}#campos">Crie campos próprios nas configurações</a>.</p>
    @endif
    <div class="campo"><label for="observacoes">Observações</label><textarea id="observacoes" name="observacoes" maxlength="2000">{{ old('observacoes', $cliente->observacoes) }}</textarea></div>
    <div class="campo"><label class="marcar"><input type="checkbox" name="ativo" value="1" @checked(old('ativo', $cliente->ativo))> Cliente ativo</label>
        <div class="dica">Clientes inativos não recebem novas cobranças e não contam no limite do plano.</div></div>
    <div class="acoes">
        <button class="btn btn-primario" type="submit">Salvar</button>
    </div>
</form>

@if ($cliente->exists)
    <form method="post" action="{{ route('plugins.cobrancas.clientes.destroy', $cliente) }}" onsubmit="return confirm('Excluir este cliente, com as assinaturas e cobranças dele? Não dá para desfazer.');">
        @csrf @method('delete')
        <button class="link-botao perigo" type="submit">Excluir cliente</button>
    </form>
@endif
@endsection
