@extends('layouts.app')

@section('titulo', 'Boas-vindas')
@section('subtitulo', 'Conte o que te trouxe aqui e a gente monta o seu primeiro workflow.')

@section('conteudo')
<div class="mx-auto max-w-5xl" x-data="{ escolha: '' }">
    <h2 class="titulo text-3xl sm:text-4xl text-center">Você veio pelo quê?</h2>
    <p class="mt-2 text-center opacity-75">Escolha uma opção e o Work Flower já abre com uma área montada e os plugins certos.</p>

    @if (session('erro'))
        <p class="mt-4 rounded-lg border border-red-400/40 bg-red-500/10 px-4 py-2 text-center text-sm">{{ session('erro') }}</p>
    @endif

    <form method="POST" action="{{ route('recepcao.escolher') }}" class="mt-8">
        @csrf
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            @foreach ($opcoes as $id => $op)
                @php
                    $pls = array_map(fn ($p) => $catalogo[$p]['nome'], $op['plugins']);
                    // no gratuito, só os principais entram (contando os que a conta já tem)
                    $vagas = $ilimitado ? count($op['plugins']) : max(0, $limite - count(array_diff($jaTem, $op['plugins'])));
                @endphp
                <label class="cursor-pointer rounded-2xl border p-4 transition"
                       :class="escolha === '{{ $id }}' ? 'border-indigo-400 bg-indigo-500/15 ring-2 ring-indigo-400/60' : 'border-white/15 hover:border-indigo-300/60'">
                    <input type="radio" name="escolha" value="{{ $id }}" class="sr-only" x-model="escolha">
                    <span class="block text-3xl">{{ $op['emoji'] }}</span>
                    <span class="mt-2 block text-lg font-semibold">{{ $op['nome'] }}</span>
                    <span class="mt-1 block text-sm opacity-75">{{ $op['frase'] }}</span>
                    @if ($pls)
                        <span class="mt-3 flex flex-wrap gap-1">
                            @foreach ($pls as $i => $n)
                                <span class="rounded-full px-2 py-0.5 text-xs {{ $i < $vagas ? 'bg-indigo-500/25' : 'border border-white/20 opacity-70' }}"
                                      title="{{ $i < $vagas ? 'Entra no seu workflow' : 'Sugestão: no plano gratuito, tire um plugin para baixar este' }}">{{ $n }}</span>
                            @endforeach
                        </span>
                    @endif
                </label>
            @endforeach
        </div>

        @unless ($ilimitado)
            <p class="mt-5 text-center text-sm opacity-70">No plano gratuito entram os {{ $limite }} plugins principais (destacados). Os outros ficam como sugestão: dá para tirar um plugin e baixar outro quando quiser.</p>
        @endunless

        <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button type="submit" class="btn-cab px-6 py-2.5 rounded-xl font-semibold disabled:opacity-40" :disabled="!escolha">Montar meu workflow</button>
            <a href="{{ route('painel') }}" class="text-sm underline opacity-70 hover:opacity-100">Pular por agora</a>
        </div>
    </form>
</div>
@endsection
