@extends('plugins.agenda.layouts.painel')
@section('titulo', $c->nome)
@section('conteudo')
<div class="cabecalho">
    <h1>{{ $c->nome }}</h1>
    <div class="linha">
        <a class="btn zap mini" href="{{ \App\Plugins\Agenda\Fmt::whatsapp($c->telefone) }}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn primario mini" href="{{ route('plugins.agenda.ag.novo', ['cliente' => $c->id]) }}">+ Marcar atendimento</a>
    </div>
</div>

<div class="numeros">
    <div class="numero"><b>{{ $resumo['atendimentos'] }}</b><span>atendimentos realizados</span></div>
    <div class="numero"><b>{{ $resumo['futuros'] }}</b><span>marcados à frente</span></div>
    <div class="numero"><b>{{ $resumo['faltas'] }}</b><span>faltas</span></div>
    <div class="numero"><b>{{ \App\Plugins\Agenda\Fmt::brl($resumo['pago']) }}</b><span>já pagou</span></div>
</div>

<div class="grade g2">
    <form method="post" action="{{ route('plugins.agenda.clientes.atualizar', $c) }}" class="cartao">
        @csrf @method('put')
        <h2>Ficha</h2>
        <div class="campo"><label for="nome">Nome</label><input id="nome" name="nome" type="text" required maxlength="120" value="{{ old('nome', $c->nome) }}"></div>
        <div class="campo"><label for="telefone">WhatsApp</label><input id="telefone" name="telefone" type="tel" required maxlength="20" value="{{ old('telefone', $c->telefoneFormatado()) }}"></div>
        <div class="campo"><label for="email">E-mail</label><input id="email" name="email" type="email" maxlength="160" value="{{ old('email', $c->email) }}"></div>
        <div class="campo"><label for="observacoes">Observações</label><textarea id="observacoes" name="observacoes" maxlength="2000" placeholder="Preferências, alergias, combinados…">{{ old('observacoes', $c->observacoes) }}</textarea></div>
        <button class="btn primario">Salvar ficha</button>
    </form>

    <div class="cartao">
        <h2>Histórico</h2>
        @forelse($historico as $a)
            <a class="atend {{ $a->status }}" href="{{ route('plugins.agenda.ag.ver', $a) }}" style="border-left-color: {{ $a->profissional->cor }}">
                <span class="h">{{ $a->inicio->format('d/m/Y H:i') }} <span class="etiqueta {{ $a->status }}">{{ $a->statusTexto() }}</span>
                    @if($a->pago)<span class="etiqueta pago">Pago</span>@endif</span>
                <small>{{ $a->servico->nome }} · {{ $a->profissional->nome }} · {{ \App\Plugins\Agenda\Fmt::brl($a->preco_centavos) }}</small>
            </a>
        @empty
            <div class="vazio">Nenhum atendimento ainda.</div>
        @endforelse
    </div>
</div>
@endsection
