@extends('plugins.agenda.layouts.base')
@php
    $u = auth()->user();
    $dono = true; // no Work Flower a conta é a dona da agenda
    $menu = [['plugins.agenda.agenda', 'Agenda', 'plugins.agenda.ag.*'], ['plugins.agenda.clientes', 'Clientes', 'plugins.agenda.clientes*']];
    if ($dono) {
        $menu = array_merge($menu, [
            ['plugins.agenda.servicos', 'Serviços', null], ['plugins.agenda.equipe', 'Equipe', null], ['plugins.agenda.horarios', 'Horários e folgas', null],
            ['plugins.agenda.relatorio', 'Relatório', null], ['plugins.agenda.empresa', 'Empresa', null],
        ]);
    }
@endphp
@section('corpo')
<div class="painel">
    <aside class="lateral nao-imprimir">
        <a class="logo" href="{{ route('plugins.agenda.agenda') }}">@include('plugins.agenda.partials.logo')<span>Agenda Online</span></a>
        <nav aria-label="Menu">
            @foreach($menu as [$rota, $nome, $extra])
                <a href="{{ route($rota) }}" class="{{ request()->routeIs($rota) || ($extra && request()->routeIs($extra)) ? 'ativo' : '' }}">{{ $nome }}</a>
            @endforeach
            <a href="{{ $empresa->urlPublica() }}" target="_blank" rel="noopener">Página pública ↗</a>
        </nav>
        <div class="pe">
            <b>{{ $empresa->nome }}</b>
            <span>{{ $u->name }}</span>
        </div>
    </aside>
    <main class="conteudo">
        @include('plugins.agenda.partials.avisos')
        @yield('conteudo')
    </main>
</div>
@endsection
