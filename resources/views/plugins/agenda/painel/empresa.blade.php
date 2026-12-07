@extends('plugins.agenda.layouts.painel')
@section('titulo', 'Empresa')
@section('conteudo')
<div class="cabecalho"><h1>Empresa</h1></div>
<form method="post" action="{{ route('plugins.agenda.empresa.salvar') }}" class="cartao" style="max-width:820px">
    @csrf @method('put')
    <div class="grade g2">
        <div class="campo"><label for="nome">Nome</label><input id="nome" name="nome" type="text" required maxlength="120" value="{{ old('nome', $empresa->nome) }}"></div>
        <div class="campo"><label for="slug">Endereço público</label>
            <input id="slug" name="slug" type="text" required maxlength="60" value="{{ old('slug', $empresa->slug) }}">
            <div class="dica">{{ url('e') }}/<b>{{ $empresa->slug }}</b>. Se mudar, o link antigo para de funcionar.</div></div>
        <div class="campo"><label for="telefone">WhatsApp da empresa</label><input id="telefone" name="telefone" type="tel" maxlength="20" value="{{ old('telefone', \App\Plugins\Agenda\Fmt::telefone($empresa->telefone)) }}"></div>
        <div class="campo"><label for="email">E-mail de contato</label><input id="email" name="email" type="email" maxlength="160" value="{{ old('email', $empresa->email) }}"></div>
        <div class="campo"><label for="segmento">Segmento</label><input id="segmento" name="segmento" type="text" maxlength="60" value="{{ old('segmento', $empresa->segmento) }}"></div>
        <div class="campo"><label for="cor">Cor da página de reserva</label><input id="cor" name="cor" type="color" value="{{ old('cor', $empresa->cor) }}"></div>
    </div>
    <div class="campo"><label for="endereco">Endereço</label><input id="endereco" name="endereco" type="text" maxlength="200" value="{{ old('endereco', $empresa->endereco) }}"></div>
    <div class="campo"><label for="descricao">Frase de apresentação</label><input id="descricao" name="descricao" type="text" maxlength="500" value="{{ old('descricao', $empresa->descricao) }}"></div>

    <h2 style="margin-top:.6rem">Regras de reserva</h2>
    <div class="grade g3">
        <div class="campo"><label for="intervalo_min">Horários de quanto em quanto tempo</label>
            <select id="intervalo_min" name="intervalo_min">
                @foreach([10, 15, 20, 30, 60] as $m)<option value="{{ $m }}" @selected((int) old('intervalo_min', $empresa->intervalo_min) === $m)>{{ $m }} minutos</option>@endforeach
            </select></div>
        <div class="campo"><label for="antecedencia_min">Antecedência mínima (minutos)</label>
            <input id="antecedencia_min" name="antecedencia_min" type="number" min="0" max="10080" required value="{{ old('antecedencia_min', $empresa->antecedencia_min) }}">
            <div class="dica">Vale para reservar, remarcar e cancelar pelo link.</div></div>
        <div class="campo"><label for="janela_dias">Aceitar reservas até (dias à frente)</label>
            <input id="janela_dias" name="janela_dias" type="number" min="1" max="120" required value="{{ old('janela_dias', $empresa->janela_dias) }}"></div>
    </div>
    <button class="btn primario">Salvar</button>
</form>
@endsection
