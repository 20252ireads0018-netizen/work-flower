@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Cobrança')
@section('conteudo')
@php
    $formas = config('plugin_cobrancas.formas_pagamento');
    $tipoMensagem = $cobranca->atrasada() ? 'depois' : ($cobranca->vencimento->isToday() ? 'dia' : 'antes');
    $mensagem = $cobranca->status === 'aberta' ? $cobranca->mensagemLembrete($tipoMensagem) : null;
    $telefone = \App\Plugins\Cobrancas\Documento::whatsapp($cobranca->cliente->telefone);
@endphp
<div class="topo">
    <div>
        <h1>{{ $cobranca->descricao }}</h1>
        <div><a href="{{ route('plugins.cobrancas.clientes.show', $cobranca->cliente_id) }}">{{ $cobranca->cliente->nome }}</a> · @include('plugins.cobrancas.partials.situacao')</div>
    </div>
    <div class="acoes">
        <a class="btn" href="{{ route('plugins.cobrancas.cobrancas.index') }}">Voltar</a>
        @if ($cobranca->status === 'paga') <a class="btn btn-primario" href="{{ route('plugins.cobrancas.cobrancas.recibo', $cobranca) }}" target="_blank" rel="noopener">Recibo</a> @endif
    </div>
</div>

<div class="grade-2">
    <div>
        <div class="cartao">
            <dl class="dados">
                <dt>Valor</dt><dd class="num">@brl($cobranca->valor_centavos)</dd>
                <dt>Vencimento</dt><dd>{{ $cobranca->vencimento->format('d/m/Y') }}</dd>
                @if ($cobranca->status === 'aberta' && $encargos['dias'] > 0)
                    <dt>Atraso</dt><dd>{{ $encargos['dias'] }} dia(s)</dd>
                    <dt>Multa</dt><dd class="num">@brl($encargos['multa'])</dd>
                    <dt>Juros</dt><dd class="num">@brl($encargos['juros'])</dd>
                    <dt>Total hoje</dt><dd class="num"><strong>@brl($cobranca->totalAtualizado())</strong></dd>
                @endif
                @if ($cobranca->status === 'paga')
                    <dt>Pago em</dt><dd>{{ $cobranca->pago_em->format('d/m/Y') }} · {{ $formas[$cobranca->forma_pagamento] ?? '' }}</dd>
                    @if ($cobranca->multa_centavos + $cobranca->juros_centavos > 0)
                        <dt>Multa e juros</dt><dd class="num">@brl($cobranca->multa_centavos) + @brl($cobranca->juros_centavos)</dd>
                    @endif
                    <dt>Valor pago</dt><dd class="num"><strong>@brl($cobranca->valor_pago_centavos)</strong></dd>
                @endif
                @if ($cobranca->assinatura) <dt>Assinatura</dt><dd>{{ $cobranca->assinatura->descricao }}</dd> @endif
                @if ($cobranca->observacoes) <dt>Observações</dt><dd style="white-space:pre-line;">{{ $cobranca->observacoes }}</dd> @endif
            </dl>
        </div>

        @if ($cobranca->status !== 'cancelada')
            <div class="cartao" x-data="{ copiado: false }">
                <h2>Link para o cliente</h2>
                <div class="copia campo">
                    <input type="text" readonly value="{{ $cobranca->urlPublica() }}" x-ref="link" @focus="$el.select()" aria-label="Link da cobrança">
                    <button type="button" class="btn" @click="navigator.clipboard.writeText($refs.link.value).then(() => { copiado = true; setTimeout(() => copiado = false, 2000) })" x-text="copiado ? 'Copiado!' : 'Copiar'">Copiar</button>
                </div>
                <div class="acoes">
                    <a class="btn" href="{{ $cobranca->urlPublica() }}" target="_blank" rel="noopener">Abrir página</a>
                    @if ($mensagem && $telefone)
                        <a class="btn btn-whats" href="https://wa.me/{{ $telefone }}?text={{ rawurlencode($mensagem) }}" target="_blank" rel="noopener">Enviar por WhatsApp</a>
                    @elseif ($mensagem)
                        <span class="suave pequeno">Cadastre o telefone do cliente para enviar por WhatsApp.</span>
                    @endif
                </div>
                @if ($cobranca->status === 'aberta' && ! $pix)
                    <p class="pequeno suave" style="margin:12px 0 0;">A página mostra valor e vencimento, mas sem Pix: a empresa ainda não cadastrou a chave.</p>
                @endif
            </div>
        @endif
    </div>

    <div>
        @if ($cobranca->status === 'aberta')
            <div class="cartao">
                <h2>Dar baixa</h2>
                @if ($cobranca->avisou_pagamento_em)
                    <div class="aviso aviso-alerta">O cliente avisou que pagou em {{ $cobranca->avisou_pagamento_em->format('d/m/Y H:i') }}. Confira no extrato antes de dar baixa.
                        <form method="post" action="{{ route('plugins.cobrancas.cobrancas.dispensar', $cobranca) }}" style="display:inline;">@csrf <button class="link-botao" type="submit">Dispensar aviso</button></form>
                    </div>
                @endif
                <form method="post" action="{{ route('plugins.cobrancas.cobrancas.baixa', $cobranca) }}">
                    @csrf
                    <div class="linha">
                        <div class="campo"><label for="pago_em">Data do pagamento</label><input id="pago_em" type="date" name="pago_em" value="{{ old('pago_em', today()->format('Y-m-d')) }}" max="{{ today()->format('Y-m-d') }}" required></div>
                        <div class="campo"><label for="forma_pagamento">Forma</label>
                            <select id="forma_pagamento" name="forma_pagamento" required>
                                @foreach ($formas as $chave => $rotulo) <option value="{{ $chave }}" @selected(old('forma_pagamento', 'pix') === $chave)>{{ $rotulo }}</option> @endforeach
                            </select></div>
                    </div>
                    <div class="campo"><label for="valor_pago">Valor recebido (R$)</label><input id="valor_pago" type="text" name="valor_pago" value="{{ old('valor_pago') }}" inputmode="decimal" placeholder="Em branco = valor com multa e juros da data">
                        <div class="dica">Deixe em branco para usar o valor calculado para a data do pagamento.</div></div>
                    <button class="btn btn-primario" type="submit">Registrar pagamento</button>
                </form>
            </div>
            <form method="post" action="{{ route('plugins.cobrancas.cobrancas.cancelar', $cobranca) }}" onsubmit="return confirm('Cancelar esta cobrança? O link deixa de funcionar.');">@csrf
                <button class="link-botao perigo" type="submit">Cancelar cobrança</button></form>
        @else
            <div class="cartao">
                <h2>{{ $cobranca->status === 'paga' ? 'Pagamento registrado' : 'Cobrança cancelada' }}</h2>
                <p class="suave">Lançou errado? Reabra a cobrança para corrigir.</p>
                <form method="post" action="{{ route('plugins.cobrancas.cobrancas.estornar', $cobranca) }}" onsubmit="return confirm('Reabrir esta cobrança?');">@csrf
                    <button class="btn btn-perigo" type="submit">Reabrir cobrança</button></form>
            </div>
        @endif
    </div>
</div>
@endsection
