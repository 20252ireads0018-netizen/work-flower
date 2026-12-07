@extends('plugins.artifice.lab')

@push('head')
<style>
    .dg-svg { width: 100%; height: 100%; display: block; touch-action: none; user-select: none; cursor: default; }
    .dg-svg.pan, .dg-svg.pan * { cursor: grabbing !important; }
    .dg-svg.espaco { cursor: grab; }
    .dg-editor {
        position: absolute; z-index: 5; resize: none; border: 1px solid var(--acento); border-radius: 8px;
        background: rgba(7, 8, 12, .96); color: var(--texto); font: 13px/18px var(--mono); padding: 6px 8px; outline: none;
        box-shadow: 0 10px 30px -10px #000;
    }
    .dg-ferramentas { position: absolute; top: 12px; left: 12px; display: flex; gap: 6px; flex-wrap: wrap; z-index: 4; }
    .dg-ferramentas button, .dg-ferramentas label {
        background: rgba(13, 15, 22, .9); border: 1px solid var(--linha-forte); color: var(--texto-2); border-radius: 8px;
        padding: 6px 10px; font: inherit; font-size: .82rem; cursor: pointer; display: inline-flex; gap: 6px; align-items: center;
    }
    .dg-ferramentas button:hover:not(:disabled) { color: var(--texto); border-color: var(--acento); }
    .dg-ferramentas button:disabled { opacity: .4; cursor: default; }
    .dg-zoom { min-width: 54px; justify-content: center; font-family: var(--mono); }
    .dg-abas { display: flex; gap: 4px; margin-bottom: 10px; }
    .dg-abas button { flex: 1; }
    .dg-paleta { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .dg-item {
        display: flex; align-items: center; gap: 8px; padding: 7px 8px; border-radius: 9px; cursor: grab;
        background: var(--fundo-2); border: 1px solid var(--linha-forte); color: var(--texto-2); font: inherit; font-size: .8rem; text-align: left;
    }
    .dg-item:hover { border-color: var(--acento); color: var(--texto); }
    .dg-item svg { flex: none; }
    .dg-cores { display: flex; gap: 6px; flex-wrap: wrap; }
    .dg-cor { width: 24px; height: 24px; border-radius: 50%; border: 2px solid var(--linha-forte); cursor: pointer; padding: 0; }
    .dg-cor.ativo { border-color: var(--texto); box-shadow: 0 0 0 2px var(--fundo-2), 0 0 0 4px var(--acento); }
    .dg-modelos { display: grid; gap: 6px; }
    /* modo preencher: sem propriedades nem lista de itens (revelariam os textos) */
    .dg-preenchendo #dg-props, .dg-preenchendo #dg-itens, .dg-preenchendo .dg-ferramentas #dg-desfazer, .dg-preenchendo .dg-ferramentas #dg-refazer { display: none; }
    .dg-modelos button { justify-content: flex-start; }
    .dg-atalhos { font-size: .78rem; color: var(--texto-3); display: grid; grid-template-columns: auto 1fr; gap: 3px 10px; margin: 0; }
    .dg-atalhos dt { font-family: var(--mono); color: var(--texto-2); }
    .dg-atalhos dd { margin: 0; }
    .lab-lista li { cursor: pointer; }
    .lab-lista li small { color: var(--texto-3); font-family: var(--mono); font-size: .7rem; }
</style>
@endpush

@section('lab_palco')
    <div class="dg-ferramentas">
        <button type="button" id="dg-desfazer" title="Desfazer (Ctrl+Z)">↶ Desfazer</button>
        <button type="button" id="dg-refazer" title="Refazer (Ctrl+Y)">↷ Refazer</button>
        <button type="button" id="dg-menos" title="Diminuir o zoom">−</button>
        <button type="button" id="dg-zoom" class="dg-zoom" title="Zoom em 100%">100%</button>
        <button type="button" id="dg-mais" title="Aumentar o zoom">+</button>
        <button type="button" id="dg-ajustar" title="Mostrar o diagrama inteiro">Ajustar à tela</button>
        <label title="Encaixar blocos na grade de 20 px"><input type="checkbox" id="dg-grade" checked> Grade</label>
    </div>
    <svg class="dg-svg" id="dg-svg" xmlns="http://www.w3.org/2000/svg" tabindex="0" aria-label="Área do diagrama"></svg>
    <div class="lab-dica" id="dg-dica">Arraste blocos da paleta. Para ligar, puxe a partir das bolinhas na borda de um bloco. Dê dois cliques para editar o texto.</div>
@endsection

@section('lab_painel')
    <section class="lab-secao">
        <h3>Paleta</h3>
        <div class="dg-abas" role="tablist">
            <button type="button" class="lab-chip ativo" data-aba="fluxo">Fluxograma</button>
            <button type="button" class="lab-chip" data-aba="uml">UML</button>
            <button type="button" class="lab-chip" data-aba="er">ER</button>
        </div>
        <div class="dg-paleta" id="dg-paleta"></div>
        <p class="nota" style="margin-top:8px">Arraste para o palco ou clique para inserir no centro.</p>
    </section>

    <section class="lab-secao" id="dg-props">
        <h3>Propriedades</h3>
        <p class="nota">Selecione um bloco ou uma ligação.</p>
    </section>

    <section class="lab-secao">
        <h3>Programar com blocos</h3>
        <p class="nota">Monte um programa arrastando blocos prontos, veja o código na sua linguagem e execute passo a passo.</p>

    </section>

    <section class="lab-secao">
        <h3>Modo preencher</h3>
        <p class="nota">Completar os blocos: o modelo da aba ativa (fluxograma, UML ou ER) aparece com textos escondidos. Escreva o que falta (condição do losango, nome da classe, atributo, cardinalidade, tipo de bloco…) e veja a porcentagem de acerto. Seu diagrama não muda.</p>
        <button type="button" class="botao botao-pequeno" id="dg-preencher">Modo preencher</button>
    </section>

    <section class="lab-secao">
        <h3>Modelos prontos</h3>
        <div class="dg-modelos">
            <button type="button" class="lab-chip" data-modelo="fluxo">Fluxograma: média de notas</button>
            <button type="button" class="lab-chip" data-modelo="uml">UML: sistema de biblioteca</button>
            <button type="button" class="lab-chip" data-modelo="er">ER: loja virtual</button>
        </div>
    </section>

    <section class="lab-secao">
        <h3>Itens <small class="nota" id="dg-contagem"></small></h3>
        <ul class="lab-lista" id="dg-itens"></ul>
    </section>

    <section class="lab-secao">
        <h3>Exportar</h3>
        <div class="lab-linha">
            <button type="button" class="botao botao-fantasma botao-pequeno" id="dg-svg-baixar">SVG</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" id="dg-png-baixar">PNG</button>
        </div>
    </section>

    <section class="lab-secao">
        <h3>Atalhos</h3>
        <dl class="dg-atalhos">
            <dt>Arrastar fundo</dt><dd>mover a vista (ou Espaço + arrastar)</dd>
            <dt>Shift + arrastar</dt><dd>selecionar com retângulo</dd>
            <dt>Shift + clique</dt><dd>somar à seleção</dd>
            <dt>Roda</dt><dd>zoom</dd>
            <dt>Botão direito</dt><dd>menu do bloco, da ligação ou do fundo</dd>
            <dt>Clique no bloco</dt><dd>ficha com ligações e detalhes</dd>
            <dt>Ctrl+C / Ctrl+V</dt><dd>copiar e colar blocos</dd>
            <dt>Duplo clique</dt><dd>editar texto ou rótulo</dd>
            <dt>Delete</dt><dd>excluir</dd>
            <dt>Ctrl+D</dt><dd>duplicar</dd>
            <dt>Ctrl+Z / Ctrl+Y</dt><dd>desfazer / refazer</dd>
            <dt>Ctrl+A</dt><dd>selecionar tudo</dd>
            <dt>Setas</dt><dd>mover a seleção</dd>
        </dl>
        <p class="nota" style="margin-top:8px">Classes e entidades: uma linha por atributo ou método. Uma linha com <code>--</code> separa os compartimentos. Em ER, use <code>PK</code> e <code>FK</code> no começo da linha.</p>
    </section>
@endsection
