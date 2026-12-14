@extends('layouts.app')
@section('titulo', 'Atalhos na tela')
@section('conteudo')
<div class="space-y-6 max-w-3xl">
    <p class="text-sm opacity-80">Crie um ícone no computador ou na tela inicial do celular que abre direto uma parte do seu Work Flower.
        Para um cartão específico (como o seu <b>quadro de hábitos</b>), clique no <b>📌</b> no topo do próprio cartão: o atalho abre a aba certa com o cartão em destaque.</p>
    <div class="grid sm:grid-cols-2 gap-3">
        @foreach ($itens as $it)
            <div class="cartao p-4 flex items-center gap-3">
                <span class="text-2xl" aria-hidden="true">{{ $it['icone'] }}</span>
                <a href="{{ $it['url'] }}" class="flex-1 font-semibold truncate">{{ $it['nome'] }}</a>
                <a href="{{ $it['atalho'] }}" target="_blank" class="btn-sec text-sm">📌 Criar atalho</a>
            </div>
        @endforeach
    </div>
</div>
@endsection
