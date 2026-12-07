@extends('plugins.artifice.lab')

@push('head')
<style>
    .eng-sobreposicao { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
    .eng-sobreposicao .lab-rotulo3d { font-family: var(--mono); font-size: .72rem; }
    .eng-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .eng-cat { margin: 10px 0 4px; color: var(--texto-3); }
    .eng-cat:first-child { margin-top: 0; }
    .eng-pecas { max-height: 260px; overflow: auto; }
    .eng-pecas li { cursor: pointer; user-select: none; }
    .eng-pecas li .mono { color: var(--texto-3); font-size: .76rem; }
    .eng-pecas li.ativo { box-shadow: inset 2px 0 0 var(--acento); }
    .eng-grade { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .eng-grade .lab-campo { margin: 0; }
    .eng-grade input, .eng-params input, .eng-params select { width: 100%; }
    .eng-params { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
    .eng-params .lab-campo { margin: 0; }
    .eng-vazio { color: var(--texto-3); font-size: .86rem; }
    .eng-slider { width: 100%; accent-color: var(--acento); }
    .eng-caixa { display: flex; align-items: center; gap: 8px; font-size: .86rem; color: var(--texto-2); margin: 6px 0; }
    .eng-resumo { font-family: var(--mono); font-size: .78rem; color: var(--texto-2); margin: 6px 0; }
    .eng-veredito { border: 1px solid var(--linha-forte); border-radius: var(--raio); padding: 10px 12px; margin: 10px 0 6px; background: var(--painel-2); }
    .eng-veredito p { margin: 4px 0 0; font-size: .86rem; color: var(--texto-2); }
    .eng-veredito.eng-ok { border-color: var(--certo); }
    .eng-veredito.eng-ok strong { color: var(--certo); }
    .eng-veredito.eng-erro { border-color: var(--errado); }
    .eng-veredito.eng-erro strong { color: var(--errado); }
    .eng-veredito.eng-aviso { border-color: var(--acento); }
    .eng-veredito.eng-aviso strong { color: var(--acento); }
    .eng-diags { list-style: none; padding: 0; margin: 6px 0; display: grid; gap: 6px; }
    .eng-diag { display: grid; grid-template-columns: 22px 1fr; gap: 8px; padding: 8px; border-radius: var(--raio); background: var(--fundo-2); border: 1px solid var(--linha); }
    .eng-diag strong { font-size: .86rem; }
    .eng-diag p { margin: 3px 0 6px; font-size: .8rem; color: var(--texto-2); line-height: 1.45; }
    .eng-diag .lab-linha { margin: 0; }
    .eng-ico { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-size: .72rem; font-weight: 700; background: var(--painel-2); color: var(--texto-2); }
    .eng-diag.eng-ok .eng-ico { background: var(--certo); color: var(--fundo); }
    .eng-diag.eng-erro .eng-ico { background: var(--errado); color: var(--fundo); }
    .eng-diag.eng-aviso .eng-ico { background: var(--acento); color: var(--fundo); }
    .eng-diag.eng-erro { border-color: color-mix(in srgb, var(--errado) 45%, var(--linha)); }
    .eng-estagios { margin: 0 0 6px; padding-left: 16px; font-family: var(--mono); font-size: .74rem; color: var(--texto-2); }
    .eng-rel { margin: 2px 0 6px; padding-left: 16px; font-size: .8rem; }
    .eng-nota-ficha { white-space: pre-wrap; font-size: .82rem; color: var(--texto-2); }
    .eng-leitura .eng-edicao { display: none; }
    #eng-desfazer:disabled, #eng-refazer:disabled { opacity: .45; }
    /* modo preencher: esconde o que revelaria o nome e os parâmetros das peças */
    .eng-preenchendo #eng-lista, .eng-preenchendo #eng-editor, .eng-preenchendo #eng-ficha, .eng-preenchendo .eng-edicao { display: none; }
</style>
@endpush

@section('lab_palco')
    <div class="eng-sobreposicao" id="eng-rotulos"></div>
    <div class="lab-dica">Clique: ficha · arrastar peça: mover no chão (grade) · Shift+clique: seleção múltipla · arrastar no vazio: girar vista · Shift+arrastar ou botão do meio: deslocar · roda: zoom · botão direito: menu · G mover · R girar · Del excluir · Ctrl+D duplicar · Ctrl+Z/Y · setas: ajuste fino · F enquadrar. Medidas em mm.</div>
@endsection

@section('lab_painel')
    <section class="lab-secao eng-edicao">
        <h3>Mecanismos prontos</h3>
        <div class="eng-chips" id="eng-modelos"></div>
        <p class="nota" id="eng-modelo-texto"></p>
    </section>

    <section class="lab-secao">
        <h3>Simulação e depuração</h3>
        <div class="eng-grade" style="grid-template-columns: 1fr 1fr">
            <label class="lab-campo">Entrada (rpm) <input type="number" min="0" step="50" value="1750" id="eng-rpm"></label>
            <label class="lab-campo">Torque de entrada (N·m) <input type="number" min="0" step="0.5" value="5" id="eng-torque"></label>
        </div>
        <p class="eng-resumo" id="eng-resumo"></p>
        <label class="eng-caixa"><input type="checkbox" id="eng-animar"> Animar mecanismo</label>
        <label class="lab-campo"><span id="eng-vel-txt">15 rpm na entrada (visual)</span> <input type="range" min="2" max="60" value="15" class="eng-slider" id="eng-vel"></label>
        <button class="botao botao-pequeno" id="eng-depurar" type="button">Depurar</button>
        <div id="eng-debug"></div>
    </section>

    <section class="lab-secao eng-edicao">
        <h3>Adicionar peça</h3>
        <div id="eng-biblioteca"></div>
        <p class="nota">Correia/corrente: selecione duas polias (ou rodas dentadas) com Shift+clique e clique no botão. O botão direito na peça tem “Encaixar / alinhar” (engrenar, montar no eixo, ligar…).</p>
    </section>

    <section class="lab-secao eng-edicao">
        <h3>Ferramentas</h3>
        <div class="eng-chips">
            <button class="lab-chip" type="button" data-modo="translate">Mover (G)</button>
            <button class="lab-chip" type="button" data-modo="rotate">Girar (R)</button>
            <button class="lab-chip" type="button" data-modo="">Sem gizmo</button>
        </div>
        <div class="lab-linha">
            <label class="lab-campo">Encaixe na grade
                <select id="eng-grade">
                    <option value="1">1 mm</option>
                    <option value="5" selected>5 mm</option>
                    <option value="10">10 mm</option>
                </select>
            </label>
        </div>
        <div class="lab-linha">
            <button class="botao botao-fantasma botao-pequeno" id="eng-desfazer" type="button" title="Ctrl+Z">Desfazer</button>
            <button class="botao botao-fantasma botao-pequeno" id="eng-refazer" type="button" title="Ctrl+Y">Refazer</button>
        </div>
    </section>

    <section class="lab-secao">
        <h3>Modo preencher</h3>
        <p class="nota">Cada peça do conjunto fica em destaque: escreva o tipo dela (engrenagem, mancal, polia…) e calcule as grandezas pedidas (diâmetro primitivo, relação de transmissão, passo, massa…). Clique em outra peça para perguntar sobre ela. Se o conjunto tiver poucas peças, o treino usa um mecanismo pronto; o projeto não muda.</p>
        <button class="botao botao-pequeno" id="eng-preencher" type="button">Modo preencher</button>
    </section>

    <section class="lab-secao">
        <h3>Peças do conjunto</h3>
        <ul class="lab-lista eng-pecas" id="eng-lista"></ul>
    </section>

    <section class="lab-secao" id="eng-editor">
        <h3>Peça selecionada</h3>
        <p class="eng-vazio" id="eng-sem-selecao">Nenhuma peça selecionada. Clique numa peça na cena ou na lista.</p>
        <div id="eng-multi" hidden>
            <p class="mono pequeno" id="eng-multi-txt"></p>
            <div class="lab-linha eng-edicao">
                <button class="botao botao-fantasma botao-pequeno" id="eng-m-duplicar" type="button">Duplicar</button>
                <button class="botao botao-fantasma botao-pequeno" id="eng-m-pousar" type="button">Pousar no chão</button>
                <button class="botao botao-fantasma botao-pequeno lab-perigo" id="eng-m-excluir" type="button">Excluir</button>
            </div>
        </div>
        <div id="eng-campos" hidden>
            <div class="lab-linha">
                <label class="lab-campo">Nome <input id="eng-nome" maxlength="60"></label>
                <label class="lab-campo">Material <select id="eng-material"></select></label>
            </div>
            <p class="pequeno mono">parâmetros</p>
            <div class="eng-params" id="eng-params"></div>
            <p class="pequeno mono">posição (mm)</p>
            <div class="eng-grade">
                <label class="lab-campo">X <input type="number" step="1" id="eng-px"></label>
                <label class="lab-campo">Y <input type="number" step="1" id="eng-py"></label>
                <label class="lab-campo">Z <input type="number" step="1" id="eng-pz"></label>
            </div>
            <p class="pequeno mono">rotação (graus)</p>
            <div class="eng-grade">
                <label class="lab-campo">X <input type="number" step="15" id="eng-rx"></label>
                <label class="lab-campo">Y <input type="number" step="15" id="eng-ry"></label>
                <label class="lab-campo">Z <input type="number" step="15" id="eng-rz"></label>
            </div>
            <p class="mono pequeno" id="eng-info-peca"></p>
            <div class="lab-linha eng-edicao">
                <button class="botao botao-fantasma botao-pequeno" id="eng-duplicar" type="button">Duplicar</button>
                <button class="botao botao-fantasma botao-pequeno" id="eng-pousar" type="button">Pousar no chão</button>
                <button class="botao botao-fantasma botao-pequeno lab-perigo" id="eng-excluir" type="button">Excluir</button>
            </div>
        </div>
    </section>

    <section class="lab-secao">
        <h3>Vista</h3>
        <label class="lab-campo">Vista explodida <input type="range" min="0" max="150" value="0" class="eng-slider" id="eng-explodir"></label>
        <label class="eng-caixa"><input type="checkbox" id="eng-cotas" checked> Mostrar cotas da peça</label>
        <button class="botao botao-fantasma botao-pequeno" id="eng-enquadrar" type="button">Enquadrar conjunto</button>
    </section>

    <section class="lab-secao">
        <h3>Ficha técnica</h3>
        <div id="eng-ficha"></div>
    </section>

    <section class="lab-secao">
        <h3>Exportar</h3>
        <div class="lab-linha">
            <button class="botao botao-pequeno" id="eng-stl" type="button">STL</button>
            <button class="botao botao-fantasma botao-pequeno" id="eng-json" type="button">JSON</button>
        </div>
        <p class="nota">O STL sai em milímetros, na posição atual. Para importar um projeto use “⋯ → Importar arquivo” na barra do topo.</p>
    </section>
@endsection
