@extends('plugins.agenda.layouts.base')
@section('cor', $empresa->cor)
@section('descricao', 'Agende seu horário em ' . $empresa->nome . ' pela internet.')
@section('corpo')
<header class="reserva-topo">
    <div style="max-width:560px;margin:0 auto">
        <h1>{{ $empresa->nome }}</h1>
        <p>{{ $empresa->descricao ?: 'Agendamento online' }}</p>
    </div>
</header>
<main class="reserva-corpo">
    @yield('conteudo')
    <p class="centro suave pequeno" style="margin-top:1.2rem">
        @if($empresa->endereco){{ $empresa->endereco }}<br>@endif
        @if($empresa->telefone)<a href="{{ \App\Plugins\Agenda\Fmt::whatsapp($empresa->telefone) }}" target="_blank" rel="noopener">{{ \App\Plugins\Agenda\Fmt::telefone($empresa->telefone) }}</a><br>@endif
        Agendamento pelo <a href="{{ url('/') }}">Work Flower</a>
    </p>
</main>
@endsection
