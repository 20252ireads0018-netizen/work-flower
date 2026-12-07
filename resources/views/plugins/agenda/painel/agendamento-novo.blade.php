@extends('plugins.agenda.layouts.painel')
@section('titulo', 'Novo atendimento')
@section('conteudo')
<div class="cabecalho"><h1>Novo atendimento</h1><a class="btn mini" href="{{ route('plugins.agenda.agenda', ['data' => $data]) }}">← Agenda</a></div>
<form method="post" action="{{ route('plugins.agenda.ag.criar') }}" class="cartao" style="max-width:720px">
    @csrf
    @include('plugins.agenda.partials.campos-atendimento', ['sel' => [
        'servico' => old('servico', ''), 'profissional' => old('profissional', $profs->count() === 1 ? $profs->first()->id : ''),
        'data' => old('data', $data), 'hora' => old('hora', ''),
    ]])
    <h2 style="margin-top:.6rem">Cliente</h2>
    <div class="grade g2">
        <div class="campo"><label for="nome">Nome</label>
            <input id="nome" name="nome" type="text" required maxlength="120" value="{{ old('nome', $cliente?->nome) }}"></div>
        <div class="campo"><label for="telefone">WhatsApp (com DDD)</label>
            <input id="telefone" name="telefone" type="tel" required maxlength="20" value="{{ old('telefone', $cliente?->telefoneFormatado()) }}" placeholder="(11) 91234-5678">
            <div class="dica">Se o telefone já estiver cadastrado, o atendimento entra na ficha desse cliente.</div></div>
        <div class="campo"><label for="email">E-mail (opcional)</label>
            <input id="email" name="email" type="email" maxlength="160" value="{{ old('email', $cliente?->email) }}"></div>
        <div class="campo"><label for="observacoes">Observação (opcional)</label>
            <input id="observacoes" name="observacoes" type="text" maxlength="500" value="{{ old('observacoes') }}"></div>
    </div>
    <button class="btn primario">Marcar atendimento</button>
</form>
@endsection
