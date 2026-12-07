@extends('layouts.app')

@section('titulo', 'Artifice')
@section('subtitulo', 'Seus laboratórios do Artifice dentro do Work Flower. Cada área é uma aba; para pôr um laboratório num quadro, use “+ Bloco” › Plugins.')

@section('conteudo')
@php($ativa = array_key_exists(request('area'), $areas) ? request('area') : array_key_first($areas))
<style>
    .af-abas { display: flex; gap: .35rem; overflow-x: auto; padding-bottom: .35rem; margin-bottom: .75rem; }
    .af-abas a { flex: none; display: inline-flex; align-items: center; gap: .4rem; padding: .45rem .85rem; border-radius: .7rem;
        border: 1px solid var(--linha); background: var(--superficie); color: var(--tinta-2); font-size: .88rem; white-space: nowrap; }
    .af-abas a.ativa { color: var(--tinta); border-color: var(--cor); box-shadow: inset 0 -2px 0 var(--cor); }
    .af-abas b { color: var(--cor); font-weight: 700; }
    .af-moldura { width: 100%; height: calc(100vh - 13rem); min-height: 520px; border: 1px solid var(--linha); border-radius: 1rem; background: #07080c; }
    .af-salvos { margin-top: 1rem; display: flex; flex-wrap: wrap; gap: .4rem; font-size: .82rem; }
    .af-salvos a { padding: .25rem .6rem; border-radius: 9999px; background: var(--superficie-2); border: 1px solid var(--linha); color: var(--tinta-2); }
</style>
<nav class="af-abas" aria-label="Laboratórios">
    @foreach ($areas as $slug => $a)
        <a href="{{ route('plugins.abrir', ['plugin' => 'artifice', 'area' => $slug]) }}" class="{{ $slug === $ativa ? 'ativa' : '' }}" style="--cor: {{ $a['cor'] }}">
            <b>{{ $a['glifo'] }}</b> {{ $a['nome'] }}
        </a>
    @endforeach
</nav>
<p class="text-sm mb-2" style="color: var(--tinta-2)">{{ $areas[$ativa]['lab_descricao'] ?? '' }}</p>
<iframe class="af-moldura" title="{{ $areas[$ativa]['ferramenta'] }}" allow="fullscreen; clipboard-write; autoplay"
        src="{{ route('plugins.artifice.lab', ['area' => $ativa, 'projeto' => request('projeto')]) }}"></iframe>
@if ($labs->isNotEmpty())
    <div class="af-salvos">
        <span style="color: var(--tinta-2)">Salvos:</span>
        @foreach ($labs->take(30) as $p)
            <a href="{{ route('plugins.abrir', ['plugin' => 'artifice', 'area' => $p['area'], 'projeto' => $p['id']]) }}">{{ $areas[$p['area']]['glifo'] ?? '' }} {{ $p['titulo'] }}</a>
        @endforeach
    </div>
@endif
@endsection
