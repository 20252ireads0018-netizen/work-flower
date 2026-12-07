@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Configurações')
@section('conteudo')
@php
    $campos = collect($empresa->camposClientes())->map(fn ($c) => ['chave' => $c['chave'], 'rotulo' => $c['rotulo']])->values();
    $padrao = config('plugin_cobrancas.mensagens');
@endphp
<div class="topo"><h1>Configurações</h1></div>


<div class="grade-2">
    <form method="post" action="{{ route('plugins.cobrancas.config.empresa') }}" class="cartao">
        @csrf @method('put')
        <h2>Empresa</h2>
        <div class="campo"><label for="nome">Nome (aparece nas cobranças e recibos)</label><input id="nome" type="text" name="nome" value="{{ old('nome', $empresa->nome) }}" required maxlength="120"></div>
        <div class="linha">
            <div class="campo"><label for="documento">CPF/CNPJ</label><input id="documento" type="text" name="documento" value="{{ old('documento', $empresa->documento) }}" maxlength="20"></div>
            <div class="campo"><label for="telefone">Telefone</label><input id="telefone" type="text" name="telefone" value="{{ old('telefone', $empresa->telefone) }}" maxlength="20"></div>
        </div>
        <div class="campo"><label for="email">E-mail de contato</label><input id="email" type="email" name="email" value="{{ old('email', $empresa->email) }}" maxlength="190"></div>
        <button class="btn btn-primario" type="submit">Salvar empresa</button>
    </form>

    <form method="post" action="{{ route('plugins.cobrancas.config.pix') }}" class="cartao" id="pix">
        @csrf @method('put')
        <h2>Chave Pix para receber</h2>
        <p class="suave pequeno">Os pagamentos vão direto para esta chave. O sistema só monta o código; não recebe nem repassa dinheiro.</p>
        <div class="linha">
            <div class="campo"><label for="pix_tipo">Tipo de chave</label>
                <select id="pix_tipo" name="pix_tipo" required>
                    @foreach (\App\Plugins\Cobrancas\PixCobranca::TIPOS as $tipo => $rotulo) <option value="{{ $tipo }}" @selected(old('pix_tipo', $empresa->pix_tipo) === $tipo)>{{ $rotulo }}</option> @endforeach
                </select></div>
            <div class="campo"><label for="pix_chave">Chave</label><input id="pix_chave" type="text" name="pix_chave" value="{{ old('pix_chave', $empresa->pix_chave) }}" required maxlength="80" autocomplete="off"></div>
        </div>
        <div class="linha">
            <div class="campo"><label for="pix_nome">Nome do recebedor</label><input id="pix_nome" type="text" name="pix_nome" value="{{ old('pix_nome', $empresa->pix_nome) }}" required maxlength="25"><div class="dica">Como está no banco, até 25 letras.</div></div>
            <div class="campo"><label for="pix_cidade">Cidade</label><input id="pix_cidade" type="text" name="pix_cidade" value="{{ old('pix_cidade', $empresa->pix_cidade) }}" maxlength="15"></div>
        </div>
        <button class="btn btn-primario" type="submit">Salvar chave Pix</button>
    </form>
</div>

<form method="post" action="{{ route('plugins.cobrancas.config.cobranca') }}" class="cartao" id="cobranca">
    @csrf @method('put')
    <h2>Multa, juros e régua de lembretes</h2>
    <div class="linha">
        <div class="campo"><label for="multa">Multa por atraso (%)</label><input id="multa" type="text" name="multa" value="{{ old('multa', \App\Plugins\Cobrancas\Dinheiro::percentual($empresa->multa_bp) ?: '0') }}" required inputmode="decimal"><div class="dica">Cobrada uma vez, a partir do 1º dia de atraso.</div></div>
        <div class="campo"><label for="juros">Juros ao mês (%)</label><input id="juros" type="text" name="juros" value="{{ old('juros', \App\Plugins\Cobrancas\Dinheiro::percentual($empresa->juros_bp_mes) ?: '0') }}" required inputmode="decimal"><div class="dica">Proporcional aos dias de atraso.</div></div>
        <div class="campo"><label for="gerar_dias_antes">Gerar cobrança quantos dias antes</label><input id="gerar_dias_antes" type="number" name="gerar_dias_antes" min="0" max="60" value="{{ old('gerar_dias_antes', $empresa->gerar_dias_antes) }}" required></div>
    </div>
    <div class="linha">
        <div class="campo"><label for="lembrete_dias_antes">Lembrar quantos dias antes</label><input id="lembrete_dias_antes" type="number" name="lembrete_dias_antes" min="0" max="30" value="{{ old('lembrete_dias_antes', $empresa->lembrete_dias_antes) }}" required></div>
        <div class="campo"><label for="lembrete_dias_depois">Cobrar a partir de quantos dias de atraso</label><input id="lembrete_dias_depois" type="number" name="lembrete_dias_depois" min="1" max="60" value="{{ old('lembrete_dias_depois', $empresa->lembrete_dias_depois) }}" required></div>
    </div>
    <p class="suave pequeno">Mensagens: use {cliente}, {descricao}, {valor}, {vencimento}, {link} e {empresa}. Em branco, vale o texto padrão.</p>
    @foreach (['antes' => 'Antes do vencimento', 'dia' => 'No dia do vencimento', 'depois' => 'Depois do vencimento'] as $tipo => $rotulo)
        <div class="campo"><label for="msg_{{ $tipo }}">{{ $rotulo }}</label>
            <textarea id="msg_{{ $tipo }}" name="msg_{{ $tipo }}" maxlength="600" placeholder="{{ $padrao[$tipo] }}">{{ old('msg_'.$tipo, $empresa->{'msg_'.$tipo}) }}</textarea></div>
    @endforeach
    <button class="btn btn-primario" type="submit">Salvar regras</button>
</form>

<form method="post" action="{{ route('plugins.cobrancas.config.campos') }}" class="cartao" id="campos" x-data='{ campos: @json($campos) }'>
    @csrf @method('put')
    <h2>Campos próprios do cadastro de clientes</h2>
    <p class="suave pequeno">Ex.: Turma, Unidade, Matrícula, Placa, Apartamento. Até 10 campos.</p>
    <template x-for="(campo, i) in campos" :key="i">
        <div class="copia campo">
            <input type="hidden" :name="`campos[${i}][chave]`" :value="campo.chave">
            <input type="text" :name="`campos[${i}][rotulo]`" x-model="campo.rotulo" maxlength="40" placeholder="Nome do campo" aria-label="Nome do campo">
            <button type="button" class="btn btn-perigo" @click="campos.splice(i, 1)">Remover</button>
        </div>
    </template>
    <div class="acoes">
        <button type="button" class="btn" @click="campos.length < 10 && campos.push({ chave: '', rotulo: '' })">Adicionar campo</button>
        <button class="btn btn-primario" type="submit">Salvar campos</button>
    </div>
</form>

@endsection
