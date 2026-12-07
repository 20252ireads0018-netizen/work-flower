@extends('plugins.memoria.layout')
@section('titulo', 'Textos')
@section('conteudo')
<div class="cabeca">
    <div>
        <h1>Textos de livros</h1>
        <p>Leia o trecho pelo tempo que escolher, ele some, e você escreve o que lembra. Todos de obras em domínio público.</p>
    </div>
    <a class="btn btn-leve" href="{{ route('plugins.memoria.texto', $trechos->random()['slug']) }}">Um ao acaso</a>
</div>
<div class="filtros">
    <a href="{{ route('plugins.memoria.textos') }}" @class(['ativo' => ! $genero])>Todos</a>
    @foreach(\App\Plugins\Memoria\Acervo::GENEROS as $g => $nome)
        @if(\App\Plugins\Memoria\Acervo::todos()->where('genero', $g)->isNotEmpty())
            <a href="{{ route('plugins.memoria.textos', ['genero' => $g]) }}" @class(['ativo' => $genero === $g])>{{ $nome }}</a>
        @endif
    @endforeach
</div>
<div class="grade">
    @foreach($trechos as $t)
        @php($r = $revisoes[$t['slug']] ?? null)
        <a class="cartao" href="{{ route('plugins.memoria.texto', $t['slug']) }}">
            <span class="etiqueta">{{ $t['genero_nome'] }}</span>
            <h3 style="margin-top:4px">{{ $t['obra'] }}</h3>
            <p class="meta-obra" style="margin-bottom:10px">{{ $t['autor'] }} · {{ $t['ano_txt'] }}</p>
            <span class="chip">{{ $t['palavras'] }} palavras</span>
            @if($r)
                @if($r->vencida())
                    <span class="chip ferrugem">revisar agora</span>
                @else
                    <span class="chip ok">caixa {{ $r->caixa() }} · última {{ $r->ultima_nota }}</span>
                @endif
            @endif
        </a>
    @endforeach
</div>
@endsection
