@extends('layouts.app')

@section('titulo', $cfg['titulo'])
@section('subtitulo', $cfg['subtitulo'])

@section('conteudo')
<style>
    .pa-abas { display: flex; gap: .35rem; overflow-x: auto; padding-bottom: .35rem; margin-bottom: .75rem; }
    .pa-abas a { flex: none; padding: .45rem .9rem; border-radius: .7rem; border: 1px solid var(--linha); background: var(--superficie); color: var(--tinta-2); font-size: .88rem; }
    .pa-abas a.ativa { color: var(--tinta); border-color: {{ $cfg['cor'] }}; box-shadow: inset 0 -2px 0 {{ $cfg['cor'] }}; }
    .pa-moldura { width: 100%; height: calc(100vh - 12rem); min-height: 520px; border: 1px solid var(--linha); border-radius: 1rem; background: #07080c; }
</style>
@if (count($cfg['abas']) > 1 && empty($cfg['menu_proprio']))
    <nav class="pa-abas" aria-label="{{ $cfg['titulo'] }}">
        @foreach ($cfg['abas'] as $k => [$nome])
            <a href="{{ route('plugins.abrir', ['plugin' => $plugin, 'aba' => $k]) }}" class="{{ $k === $ativa ? 'ativa' : '' }}">{{ $nome }}</a>
        @endforeach
    </nav>
@endif
<iframe class="pa-moldura" src="{{ $src }}" title="{{ $cfg['titulo'] }}" allow="fullscreen; clipboard-write; autoplay"></iframe>
@endsection
