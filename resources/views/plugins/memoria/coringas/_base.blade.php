@extends('plugins.memoria.layout')
@section('titulo', $c['nome'])
@section('conteudo')
<div class="estreita">
    <p class="peq"><a href="{{ route('plugins.memoria.coringas') }}">← Exercícios</a></p>
    <span class="etiqueta">{{ config("plugin_memoria.tipos.{$c['tipo']}.nome") }}</span>
    <h1>{{ $c['nome'] }}</h1>
    <p class="suave">{{ $c['resumo'] }}</p>
    <div class="cartao palco" id="palco">
        @yield('jogo')
    </div>
    <p class="peq suave" style="margin-top:14px">Base científica: {{ $c['base'] }} <a href="{{ route('plugins.memoria.ciencia') }}">Mais sobre isso.</a></p>
</div>
@endsection
