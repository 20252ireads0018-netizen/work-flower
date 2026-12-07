@extends('plugins.memoria.layout')
@section('titulo', 'Exercícios')
@section('conteudo')
<div class="cabeca">
    <div>
        <h1>Exercícios coringa</h1>
        <p>Tarefas curtas tiradas de estudos de memória. Cada uma treina um tipo diferente. <a href="{{ route('plugins.memoria.ciencia') }}">De onde vêm.</a></p>
    </div>
</div>
<div class="grade">
    @foreach($coringas as $slug => $c)
        @php($m = $melhores[$slug] ?? null)
        <a class="cartao" href="{{ route('plugins.memoria.coringa', $slug) }}">
            <span class="etiqueta">{{ config("plugin_memoria.tipos.{$c['tipo']}.nome") }}</span>
            <h3 style="margin-top:4px">{{ $c['nome'] }}</h3>
            <p class="peq suave">{{ $c['resumo'] }}</p>
            @if($m)
                <span class="chip ok">melhor {{ $m->melhor }} · {{ $m->vezes }}×</span>
            @endif
        </a>
    @endforeach
</div>
@endsection
