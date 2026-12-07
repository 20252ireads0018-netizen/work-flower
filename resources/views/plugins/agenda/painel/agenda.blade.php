@extends('plugins.agenda.layouts.painel')
@section('titulo', 'Agenda')
@php
    $passo = $visao === 'semana' ? 7 : 1;
    $link = fn (array $m) => route('plugins.agenda.agenda', array_filter(array_merge(['data' => $data->toDateString(), 'visao' => $visao, 'profissional' => $restrito ? null : $profId], $m)));
    $cores = $profs->pluck('cor', 'id');
@endphp
@section('conteudo')
<div class="cabecalho">
    <h1>Agenda</h1>
    <a class="btn primario" href="{{ route('plugins.agenda.ag.novo', ['data' => $data->toDateString()]) }}">+ Novo atendimento</a>
</div>

@if($aviso && $restrito)
    <div class="aviso alerta">Novas reservas estão bloqueadas. Avise o responsável pela empresa.</div>
@endif

<div class="cartao nao-imprimir">
    <div class="linha entre">
        <div class="linha">
            <a class="btn mini" href="{{ $link(['data' => $data->copy()->subDays($passo)->toDateString()]) }}" aria-label="Anterior">←</a>
            <a class="btn mini" href="{{ $link(['data' => today()->toDateString()]) }}">Hoje</a>
            <a class="btn mini" href="{{ $link(['data' => $data->copy()->addDays($passo)->toDateString()]) }}" aria-label="Próximo">→</a>
            <form method="get" action="{{ route('plugins.agenda.agenda') }}" class="linha">
                <input type="hidden" name="visao" value="{{ $visao }}">
                @if($profId && ! $restrito)<input type="hidden" name="profissional" value="{{ $profId }}">@endif
                <input type="date" name="data" value="{{ $data->toDateString() }}" onchange="this.form.submit()" aria-label="Data" style="width:auto">
            </form>
        </div>
        <div class="linha">
            @unless($restrito)
                <form method="get" action="{{ route('plugins.agenda.agenda') }}">
                    <input type="hidden" name="visao" value="{{ $visao }}"><input type="hidden" name="data" value="{{ $data->toDateString() }}">
                    <select name="profissional" onchange="this.form.submit()" aria-label="Profissional" style="width:auto">
                        <option value="">Todos os profissionais</option>
                        @foreach($profs as $p)<option value="{{ $p->id }}" @selected($profId == $p->id)>{{ $p->nome }}</option>@endforeach
                    </select>
                </form>
            @endunless
            <div class="abas">
                <a href="{{ $link(['visao' => 'dia']) }}" class="{{ $visao === 'dia' ? 'ativo' : '' }}">Dia</a>
                <a href="{{ $link(['visao' => 'semana']) }}" class="{{ $visao === 'semana' ? 'ativo' : '' }}">Semana</a>
            </div>
        </div>
    </div>
</div>

@if($visao === 'dia')
    <div class="cartao dia-lista">
        <div class="linha entre" style="margin-bottom:.6rem">
            <h2 style="margin:0">{{ \Illuminate\Support\Str::ucfirst(\App\Plugins\Agenda\Fmt::dia($data)) }}</h2>
            <span class="suave pequeno">{{ $ativos->count() }} atendimento(s) · previsto {{ \App\Plugins\Agenda\Fmt::brl($ativos->where('status', '!=', 'faltou')->sum('preco_centavos')) }}</span>
        </div>
        @forelse($dias[$data->toDateString()] as $a)
            <a class="atend {{ $a->status }}" href="{{ route('plugins.agenda.ag.ver', $a) }}" style="border-left-color: {{ $a->profissional->cor }}">
                <span class="h">{{ $a->inicio->format('H:i') }}<small>até {{ $a->fim->format('H:i') }}</small></span>
                <span><b>{{ $a->cliente->nome }}</b><small>{{ $a->servico->nome }} · {{ $a->profissional->nome }}</small></span>
                <span class="etiqueta {{ $a->status }}">{{ $a->statusTexto() }}</span>
            </a>
        @empty
            <div class="vazio">Nenhum atendimento neste dia.</div>
        @endforelse
    </div>
@else
    <div class="semana">
        @foreach($dias as $dia => $lista)
            @php $d = \Illuminate\Support\Carbon::parse($dia); @endphp
            <div class="col {{ $d->isToday() ? 'hoje' : '' }}">
                <h3><a href="{{ $link(['visao' => 'dia', 'data' => $dia]) }}">{{ $d->translatedFormat('D d/m') }}</a></h3>
                @forelse($lista as $a)
                    <a class="atend {{ $a->status }}" href="{{ route('plugins.agenda.ag.ver', $a) }}" style="border-left-color: {{ $a->profissional->cor }}">
                        <span class="h">{{ $a->inicio->format('H:i') }}</span>
                        <small>{{ $a->cliente->nome }}</small>
                        <small>{{ $a->servico->nome }}</small>
                    </a>
                @empty
                    <p class="suave pequeno">Livre</p>
                @endforelse
            </div>
        @endforeach
    </div>
@endif

@unless($restrito)
    <p class="suave pequeno nao-imprimir">Link para divulgar: <a href="{{ $empresa->urlPublica() }}" target="_blank" rel="noopener">{{ $empresa->urlPublica() }}</a></p>
@endunless
@endsection
