@extends('layouts.app')
@section('titulo', 'Atalhos na tela')
@section('conteudo')
<div class="space-y-6 max-w-3xl">
    <div class="cartao p-4 space-y-2">
        <p class="font-semibold">Abra qualquer parte do Work Flower direto da área de trabalho ou da tela inicial do celular.</p>
        <ul class="text-sm opacity-80 list-disc pl-5 space-y-1">
            <li><b>Um cartão</b> (como o seu quadro de hábitos): clique no <b>📌</b> no topo do cartão.</li>
            <li><b>Uma tela inteira</b>: clique em <b>📌 Criar atalho</b> abaixo ou no botão ao lado do título de cada página.</li>
            <li><b>No computador</b> o atalho é baixado na hora: arraste-o dos Downloads para a área de trabalho. <b>No celular</b> abre uma página para pôr o ícone na tela inicial.</li>
        </ul>
    </div>

    @if (count($meus))
        <section class="space-y-2">
            <h2 class="font-semibold">Meus atalhos</h2>
            <div class="grid sm:grid-cols-2 gap-3">
                @foreach ($meus as $m)
                    <div class="cartao p-3 flex items-center gap-2">
                        <span class="text-xl" aria-hidden="true">📌</span>
                        <a href="{{ $m['url'] }}" class="flex-1 font-semibold truncate" title="{{ $m['nome'] }}">{{ $m['nome'] }}</a>
                        <button type="button" class="btn-sec text-sm" onclick='wfCriarAtalho(@json($m['caminho']), @json($m['nome']))'>Criar de novo</button>
                        <form method="POST" action="{{ route('atalhos.esquecer') }}">@csrf @method('DELETE')
                            <input type="hidden" name="u" value="{{ $m['caminho'] }}">
                            <button class="mini-btn" title="Tirar da lista" aria-label="Tirar {{ $m['nome'] }} da lista">✕</button>
                        </form>
                    </div>
                @endforeach
            </div>
        </section>
    @endif

    <section class="space-y-2">
        <h2 class="font-semibold">Telas</h2>
        <div class="grid sm:grid-cols-2 gap-3">
            @foreach ($itens as $it)
                @php($caminho = (parse_url($it['url'], PHP_URL_PATH) ?: '/').(($q = parse_url($it['url'], PHP_URL_QUERY)) ? '?'.$q : ''))
                <div class="cartao p-4 flex items-center gap-3">
                    <span class="text-2xl" aria-hidden="true">{{ $it['icone'] }}</span>
                    <a href="{{ $it['url'] }}" class="flex-1 font-semibold truncate">{{ $it['nome'] }}</a>
                    <a href="{{ $it['atalho'] }}" target="_blank" class="btn-sec text-sm"
                       onclick='if (window.wfCriarAtalho) { event.preventDefault(); wfCriarAtalho(@json($caminho), @json($it['nome'])); }'>📌 Criar atalho</a>
                </div>
            @endforeach
        </div>
    </section>
</div>
@endsection
