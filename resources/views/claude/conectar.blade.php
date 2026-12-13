@extends('layouts.app')

@section('titulo', 'Conectar o Claude')
@section('subtitulo', 'Deixe o Claude ler e mexer no seu Work Flower direto, sem abrir o navegador: tarefas, quadros e textos da Mesa de Escrita.')

@section('conteudo')
<style>
    .cc { max-width: 720px; display: grid; gap: 1rem; }
    .cc-caixa { padding: 1.1rem 1.2rem; border: 1px solid var(--linha, #2a2f3a); border-radius: .9rem; background: var(--painel, #151922); }
    .cc-url { display: flex; gap: .5rem; margin-top: .6rem; }
    .cc-url input { flex: 1; min-width: 0; padding: .55rem .7rem; border-radius: .6rem; border: 1px solid var(--linha, #2a2f3a); background: transparent; color: inherit; font-family: ui-monospace, monospace; font-size: .85rem; }
    .cc ol { margin: .4rem 0 0; padding-left: 1.2rem; line-height: 1.7; }
    .cc-aviso { font-size: .85rem; opacity: .75; }
</style>
<div class="cc">
    @if (session('ok')) <div class="cc-caixa">{{ session('ok') }}</div> @endif
    <div class="cc-caixa">
        <h3 style="margin:0 0 .3rem">1. Gere o endereço do seu conector</h3>
        @if ($url)
            <p class="cc-aviso">Copie agora: por segurança ele só aparece esta vez. Quem tiver este endereço acessa o seu Work Flower.</p>
            <div class="cc-url"><input id="cc-url" readonly value="{{ $url }}"><button type="button" class="btn" onclick="navigator.clipboard.writeText(document.getElementById('cc-url').value);this.textContent='Copiado'">Copiar</button></div>
        @elseif ($temToken)
            <p class="cc-aviso">Você já tem um conector ligado. Gerar outro desliga o endereço antigo.</p>
        @endif
        <div style="display:flex;gap:.5rem;margin-top:.8rem;flex-wrap:wrap">
            <form method="POST" action="{{ route('claude.conectar.gerar') }}">@csrf<button class="btn">{{ $temToken ? 'Gerar endereço novo' : 'Gerar endereço' }}</button></form>
            @if ($temToken)
                <form method="POST" action="{{ route('claude.conectar.desligar') }}">@csrf<button class="btn btn-fantasma">Desligar conector</button></form>
            @endif
        </div>
    </div>
    <div class="cc-caixa">
        <h3 style="margin:0 0 .3rem">2. Adicione no Claude</h3>
        <ol>
            <li>Em claude.ai, abra <b>Configurações › Conectores</b> e clique em <b>Adicionar conector personalizado</b>.</li>
            <li>Nome: <b>Work Flower</b>. URL: cole o endereço acima.</li>
            <li>Numa conversa, ligue o conector Work Flower no menu de ferramentas.</li>
        </ol>
        <p class="cc-aviso" style="margin-top:.6rem">O Claude poderá: listar, criar e concluir tarefas; ler as abas e blocos de texto dos quadros; listar e ler os textos da Mesa de Escrita.</p>
    </div>
</div>
@endsection
