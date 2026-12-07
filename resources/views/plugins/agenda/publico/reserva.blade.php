@extends('plugins.agenda.layouts.reserva')
@section('titulo', 'Seu agendamento em ' . $empresa->nome)
@push('cabeca')<meta name="robots" content="noindex">@endpush
@section('conteudo')
<div class="cartao confirmado">
    @include('plugins.agenda.partials.avisos')
    @if($a->status === 'cancelado')
        <div class="icone cinza">×</div>
        <h2>Agendamento cancelado</h2>
    @elseif($a->status === 'marcado' && $a->inicio->isFuture())
        <div class="icone">✓</div>
        <h2>{{ session('nova') ? 'Agendamento confirmado!' : 'Seu agendamento' }}</h2>
    @else
        <div class="icone cinza">✓</div>
        <h2>Agendamento encerrado</h2>
    @endif

    <div class="resumo" style="text-align:left">
        <div><span>Serviço</span><b>{{ $a->servico->nome }}</b></div>
        <div><span>Profissional</span><b>{{ $a->profissional->nome }}</b></div>
        <div><span>Quando</span><b>{{ \App\Plugins\Agenda\Fmt::diaHora($a->inicio) }}</b></div>
        @if($a->preco_centavos)<div><span>Valor</span><b>{{ \App\Plugins\Agenda\Fmt::brl($a->preco_centavos) }}</b></div>@endif
        <div><span>Nome</span><b>{{ $a->cliente->nome }}</b></div>
    </div>

    @if($a->clientePodeAlterar())
        <p class="suave pequeno">Guarde este endereço: é por ele que você remarca ou cancela.</p>
        <div class="copiar campo" x-data="{ ok: false }">
            <input type="text" readonly value="{{ $a->urlPublica() }}" aria-label="Link do agendamento" x-ref="link" @focus="$el.select()">
            <button type="button" class="btn mini" @click="navigator.clipboard.writeText($refs.link.value).then(() => ok = true)" x-text="ok ? 'Copiado' : 'Copiar'">Copiar</button>
        </div>
        <div class="linha" style="justify-content:center">
            <a class="btn primario" href="{{ route('agendar.remarcar', [$empresa->slug, $a->codigo]) }}">Remarcar</a>
            <form method="post" action="{{ route('agendar.cancelar', [$empresa->slug, $a->codigo]) }}" onsubmit="return confirm('Cancelar este agendamento?')">
                @csrf
                <button class="btn perigo">Cancelar agendamento</button>
            </form>
        </div>
    @elseif($a->status === 'marcado' && $a->inicio->isFuture())
        <p class="suave pequeno">Faltando pouco tempo para o horário, alterações só direto com {{ $empresa->nome }}.</p>
    @endif

    @if($a->status !== 'marcado' || $a->inicio->isPast())
        <a class="btn primario" href="{{ route('agendar.inicio', $empresa->slug) }}">Fazer novo agendamento</a>
    @endif
</div>
@endsection
