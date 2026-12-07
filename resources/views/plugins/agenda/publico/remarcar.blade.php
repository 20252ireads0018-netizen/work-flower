@extends('plugins.agenda.layouts.reserva')
@section('titulo', 'Remarcar em ' . $empresa->nome)
@push('cabeca')<meta name="robots" content="noindex">@endpush
@section('conteudo')
<div class="cartao" x-data="remarcar(@js($dadosJs))" x-cloak>
    <a class="voltar" href="{{ route('agendar.reserva', [$empresa->slug, $a->codigo]) }}">← Voltar</a>
    <h2>Remarcar horário</h2>
    <p class="suave pequeno">{{ $a->servico->nome }} com {{ $a->profissional->nome }}. Horário atual: {{ \App\Plugins\Agenda\Fmt::diaHora($a->inicio) }}.</p>
    @include('plugins.agenda.partials.avisos')
    @include('plugins.agenda.partials.escolher-dia-hora')
    <form method="post" action="{{ route('agendar.remarcar', [$empresa->slug, $a->codigo]) }}" style="margin-top:1rem" x-show="hora">
        @csrf
        <input type="hidden" name="data" :value="data">
        <input type="hidden" name="hora" :value="hora">
        <button class="btn primario largo" x-text="'Remarcar para ' + dataExtenso() + ' às ' + hora">Remarcar</button>
    </form>
</div>
@endsection

@push('scripts')
@include('plugins.agenda.partials.reserva-js')
<script>
function remarcar(d) {
    return {
        ...agendaLivre(d),
        init() { this.carregarDias(); },
        parametros() { return { servico: d.servico, profissional: d.profissional, codigo: d.codigo }; },
    };
}
</script>
@endpush
