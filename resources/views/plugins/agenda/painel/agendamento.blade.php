@extends('plugins.agenda.layouts.painel')
@section('titulo', 'Atendimento')
@section('conteudo')
<div class="cabecalho">
    <h1>{{ $a->cliente->nome }} <span class="etiqueta {{ $a->status }}">{{ $a->statusTexto() }}</span></h1>
    <a class="btn mini" href="{{ route('plugins.agenda.agenda', ['data' => $a->inicio->toDateString()]) }}">← Agenda do dia</a>
</div>

<div class="grade g2">
    <div>
        <div class="cartao">
            <div class="resumo">
                <div><span>Serviço</span><b>{{ $a->servico->nome }}</b></div>
                <div><span>Profissional</span><b>{{ $a->profissional->nome }}</b></div>
                <div><span>Quando</span><b>{{ \App\Plugins\Agenda\Fmt::diaHora($a->inicio) }} até {{ $a->fim->format('H:i') }}</b></div>
                <div><span>Valor</span><b>{{ \App\Plugins\Agenda\Fmt::brl($a->preco_centavos) }}</b></div>
                <div><span>Origem</span><b>{{ $a->origem === 'online' ? 'Reserva online' : 'Marcado no painel' }}</b></div>
                @if($a->observacoes)<div><span>Observação</span><b>{{ $a->observacoes }}</b></div>@endif
            </div>
            <p><a href="{{ route('plugins.agenda.clientes.ver', $a->cliente) }}">Ficha de {{ $a->cliente->nome }}</a> · {{ $a->cliente->telefoneFormatado() }}</p>

            <h3>Situação</h3>
            <form method="post" action="{{ route('plugins.agenda.ag.status', $a) }}" class="linha">
                @csrf
                @if($a->status !== 'compareceu')<button class="btn mini" name="status" value="compareceu">✓ Compareceu</button>@endif
                @if($a->status !== 'faltou')<button class="btn mini" name="status" value="faltou">Faltou</button>@endif
                @if($a->status !== 'marcado')<button class="btn mini" name="status" value="marcado">Voltar para marcado</button>@endif
                @if($a->status !== 'cancelado')<button class="btn mini perigo" name="status" value="cancelado" onclick="return confirm('Cancelar este atendimento?')">Cancelar</button>@endif
            </form>
        </div>

        <div class="cartao">
            <h3>Lembrete</h3>
            @if($a->status === 'marcado')
                <div class="linha">
                    <a class="btn zap" href="{{ $a->linkWhatsapp() }}" target="_blank" rel="noopener">Enviar lembrete no WhatsApp</a>
                    @if($emailPronto && $a->cliente->email)
                        <form method="post" action="{{ route('plugins.agenda.ag.lembrete', $a) }}">@csrf<button class="btn">Enviar por e-mail</button></form>
                    @endif
                </div>
                <p class="suave pequeno" style="margin-top:.6rem">Abre o WhatsApp com a mensagem pronta: “{{ $a->mensagemLembrete() }}”</p>
                @if($a->lembrete_em)<p class="suave pequeno">Último lembrete por e-mail: {{ $a->lembrete_em->format('d/m H:i') }}.</p>@endif
                @unless($emailPronto)<p class="suave pequeno">Lembrete por e-mail fica disponível quando o envio de e-mail do sistema estiver configurado.</p>@endunless
            @else
                <p class="suave">Lembretes só para atendimentos marcados.</p>
            @endif
        </div>
    </div>

    <div>
        <div class="cartao">
            <h3>Pagamento</h3>
            @if($a->pago)
                <p><span class="etiqueta pago">Pago</span> {{ \App\Plugins\Agenda\Fmt::brl($a->valor_pago_centavos) }} em {{ $a->pago_em?->format('d/m/Y H:i') }}</p>
                <form method="post" action="{{ route('plugins.agenda.ag.pagamento', $a) }}">@csrf<input type="hidden" name="pago" value="0"><button class="btn mini">Desfazer pagamento</button></form>
            @else
                <form method="post" action="{{ route('plugins.agenda.ag.pagamento', $a) }}" class="linha">
                    @csrf<input type="hidden" name="pago" value="1">
                    <div style="width:150px"><label for="valor">Valor recebido</label>
                        <input id="valor" name="valor" type="text" inputmode="decimal" value="{{ number_format($a->preco_centavos / 100, 2, ',', '.') }}"></div>
                    <button class="btn primario" style="align-self:flex-end">Registrar pagamento</button>
                </form>
            @endif
        </div>

        @if($a->status !== 'cancelado')
        <form method="post" action="{{ route('plugins.agenda.ag.mover', $a) }}" class="cartao">
            @csrf @method('put')
            <h3>Mover ou alterar</h3>
            @include('plugins.agenda.partials.campos-atendimento', ['ignorar' => $a->id, 'sel' => [
                'servico' => old('servico', $a->servico_id), 'profissional' => old('profissional', $a->profissional_id),
                'data' => old('data', $a->inicio->toDateString()), 'hora' => old('hora', $a->inicio->format('H:i')),
            ]])
            <div class="campo"><label for="observacoes">Observação</label>
                <input id="observacoes" name="observacoes" type="text" maxlength="500" value="{{ old('observacoes', $a->observacoes) }}"></div>
            <button class="btn primario">Salvar alteração</button>
        </form>
        @endif
    </div>
</div>
@endsection
