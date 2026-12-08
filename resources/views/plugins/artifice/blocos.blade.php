{{-- Artifice no Work Flower: programar com blocos (public/plugin-artifice/js/blocos.js). O programa e os desafios feitos
     ficam na conta (plugin_dados "artifice": blocos.prog, blocos.feitos) e também no navegador. --}}
@extends('plugins.artifice.base')
@section('titulo', 'Programar com blocos')
@section('classe_main', 'conteudo largo')

@push('head')
<script>
    // o que está guardado na conta vale mais que o do navegador (outro aparelho, outro navegador)
    try {
        const conta = @json($salvo);
        if (conta.prog) localStorage.setItem('af-blocos-prog', conta.prog);
        if (conta.feitos) localStorage.setItem('af-blocos-desafios', conta.feitos);
    } catch (e) { /* sem armazenamento */ }
</script>
<style>
    body.wf-plugin main.conteudo { padding: 1rem clamp(.6rem, 2vw, 1.4rem); max-width: none; }
    body.wf-cartao .bl-cabeca, body.wf-cartao .bl-desafios { display: none; }
</style>
@endpush

@section('conteudo')
<div class="bl-pagina" id="bl-app" data-linguagem="{{ $linguagem }}" data-salvar="{{ route('plugins.artifice.blocos.ling') }}" data-conta="{{ route('plugins.artifice.blocos.salvar') }}">
    <header class="bl-cabeca">
        <div>
            <p class="sobretitulo">Programação</p>
            <h1>Programar com blocos</h1>
            <p class="nota">Arraste os blocos da paleta para a montagem (ou clique neles), edite os campos e execute passo a passo. O código ao lado é o mesmo programa escrito na linguagem escolhida.</p>
        </div>
        <label class="bl-ling">
            <span class="pequeno">Linguagem</span>
            <select id="bl-linguagem" aria-label="Linguagem do código gerado">
                @foreach ($linguagens as $s => $nome)
                    <option value="{{ $s }}" @selected($s === $linguagem)>{{ $nome }}</option>
                @endforeach
            </select>
        </label>
    </header>

    <div class="bl-barra" role="toolbar" aria-label="Execução">
        <button type="button" class="botao botao-pequeno" id="bl-executar" title="Roda o programa todo, bloco por bloco, com animação">▶ Executar</button>
        <button type="button" class="botao botao-pequeno botao-fantasma" id="bl-passo" title="Executa só o próximo bloco">⏭ Passo</button>
        <button type="button" class="botao botao-pequeno botao-fantasma" id="bl-pausar" disabled title="Pausa a execução">⏸ Pausar</button>
        <button type="button" class="botao botao-pequeno botao-fantasma" id="bl-reiniciar" title="Volta ao começo: apaga variáveis e saída">↺ Reiniciar</button>
        <label class="bl-vel" title="Velocidade da animação">
            <span class="pequeno">Velocidade</span>
            <input type="range" id="bl-velocidade" min="1" max="10" value="5" aria-label="Velocidade da execução">
        </label>
        <span class="bl-sep" aria-hidden="true"></span>
        <label class="bl-exemplos">
            <span class="pequeno">Exemplos</span>
            <select id="bl-exemplo" aria-label="Carregar um exemplo pronto"><option value="">Carregar…</option></select>
        </label>
        <button type="button" class="botao botao-pequeno botao-fantasma" id="bl-limpar" title="Apaga todos os blocos da montagem">Limpar</button>
        <span class="bl-estado pequeno" id="bl-estado" aria-live="polite"></span>
    </div>

    <div class="bl-desafio-ativo" id="bl-desafio-ativo" hidden>
        <div>
            <strong id="bl-da-titulo"></strong>
            <p id="bl-da-texto"></p>
            <details><summary>Dica</summary><p id="bl-da-dica"></p></details>
        </div>
        <div class="bl-da-acoes">
            <button type="button" class="botao botao-pequeno" id="bl-conferir">Conferir resposta</button>
            <button type="button" class="botao botao-pequeno botao-fantasma" id="bl-sair-desafio">Fechar desafio</button>
        </div>
        <p class="bl-da-resultado" id="bl-da-resultado" aria-live="polite"></p>
    </div>

    <div class="bl-editor">
        <aside class="bl-paleta" id="bl-paleta" aria-label="Paleta de blocos"></aside>
        <section class="bl-montagem-caixa" aria-label="Montagem do programa">
            <div class="bl-montagem-topo">
                <span class="pequeno">Montagem</span>
                <span class="bl-lixeira" id="bl-lixeira" title="Arraste um bloco até aqui para apagá-lo">🗑 Lixeira</span>
            </div>
            <div class="bl-montagem" id="bl-montagem">
                <div class="bl-pilha bl-raiz" data-pai="" data-ramo="raiz"></div>
                <p class="bl-vazio nota" id="bl-vazio">Arraste blocos para cá ou clique num bloco da paleta.</p>
            </div>
        </section>
        <section class="bl-lado" aria-label="Código, variáveis e saída">
            <div class="bl-painel bl-painel-codigo">
                <h2 class="bl-titulo-painel">Código <span class="pequeno" id="bl-nome-ling"></span></h2>
                <div class="bl-codigo mono" id="bl-codigo" tabindex="0" aria-label="Código gerado"></div>
            </div>
            <div class="bl-painel">
                <h2 class="bl-titulo-painel">Variáveis</h2>
                <table class="bl-vars mono"><thead><tr><th>nome</th><th>valor</th></tr></thead><tbody id="bl-vars"></tbody></table>
            </div>
            <div class="bl-painel">
                <h2 class="bl-titulo-painel">Saída</h2>
                <pre class="bl-saida mono" id="bl-saida" aria-live="polite"></pre>
            </div>
        </section>
    </div>

    <section class="bl-desafios">
        <h2>Desafios</h2>
        <p class="nota">Em ordem de dificuldade. A resposta é conferida pela saída do programa, linha por linha.</p>
        <ol class="bl-lista-desafios" id="bl-desafios"></ol>
    </section>
</div>
@endsection

@push('scripts')
<script type="module" src="{{ asset('plugin-artifice/js/blocos.js') }}?v={{ @filemtime(public_path('plugin-artifice/js/blocos.js')) }}"></script>
@endpush
