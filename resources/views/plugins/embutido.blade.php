@extends('layouts.app')

@section('titulo', $plugin['nome'])
@section('subtitulo', $plugin['resumo'])

@section('conteudo')
<style>
    /* o site do plugin ocupa a largura da janela, abaixo do título */
    .pe-quadro { position: relative; width: min(100vw - 1rem, 1600px); left: 50%; transform: translateX(-50%); height: max(560px, calc(100vh - 210px));
        border: 1px solid var(--linha); border-radius: 1rem; overflow: hidden; background: var(--superficie); }
    .pe-quadro iframe { display: block; width: 100%; height: 100%; border: 0; background: #0b0f14; }
    .pe-carregando { position: absolute; inset: 0; display: grid; place-items: center; color: var(--tinta-2); font-size: .9rem; pointer-events: none; }
</style>
@if ($src)
    <div class="pe-quadro" style="--c: {{ $plugin['cor'] }}">
        <div class="pe-carregando" id="pe-carregando">Abrindo o {{ $plugin['nome'] }}…</div>
        <iframe src="{{ $src }}" title="{{ $plugin['nome'] }}" allow="fullscreen; clipboard-write; autoplay" referrerpolicy="same-origin"
                onload="document.getElementById('pe-carregando')?.remove()"></iframe>
    </div>
    <p class="text-xs texto-2 mt-2">Sua conta do Work Flower já entra no {{ $plugin['nome'] }}. <a class="link-prim" href="{{ $fora }}" target="_blank" rel="noopener">Abrir em outra aba</a></p>
@else
    <p class="texto-2">O {{ $plugin['nome'] }} ainda não foi ligado neste servidor.</p>
@endif
@endsection
