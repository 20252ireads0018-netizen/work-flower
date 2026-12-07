@extends('plugins.artifice.lab')

@push('head')
<style>
    .gas-ferramentas { position: absolute; top: 12px; left: 12px; display: flex; gap: 6px; flex-wrap: wrap; z-index: 2; }
    .gas-resumo {
        position: absolute; top: 12px; right: 12px; z-index: 2; display: grid; gap: 2px; text-align: right;
        padding: 10px 14px; border-radius: 12px; background: rgba(7, 8, 12, .82); border: 1px solid var(--linha); font-size: .8rem;
    }
    .gas-resumo b { font-family: var(--mono); color: var(--acento); font-size: 1rem; }
    /* banco de alimentos */
    .gas-busca { display: flex; gap: 6px; align-items: center; }
    .gas-busca input { flex: 1; min-width: 0; }
    .gas-busca .mono { font-size: .7rem; color: var(--texto-3); white-space: nowrap; }
    .gas-cats { display: flex; flex-wrap: wrap; gap: 4px; margin: 8px 0; }
    .gas-cats .lab-chip { font-size: .7rem; padding: 3px 8px; }
    .gas-banco { list-style: none; margin: 0; padding: 0; max-height: 260px; overflow-y: auto; border: 1px solid var(--linha); border-radius: 10px; background: var(--fundo-2); }
    .gas-banco li { display: flex; align-items: center; gap: 8px; padding: 5px 8px; font-size: .82rem; border-bottom: 1px solid var(--linha); cursor: grab; }
    .gas-banco li:last-child { border-bottom: 0; }
    .gas-banco li:hover { background: var(--painel-2); }
    .gas-banco li i { width: 10px; height: 10px; border-radius: 3px; flex: none; border: 1px solid rgba(255,255,255,.2); }
    #painel .lab-secao > * { min-width: 0; }
    .gas-banco .n { flex: 1 1 0; width: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .gas-banco .k { font-family: var(--mono); font-size: .7rem; color: var(--texto-3); }
    .gas-mais { background: var(--painel); border: 1px solid var(--linha-forte); color: var(--acento); border-radius: 6px; width: 22px; height: 22px; cursor: pointer; line-height: 1; }
    .gas-mais:hover { border-color: var(--acento); }
    /* itens */
    .gas-itens { display: grid; gap: 8px; margin-top: 10px; }
    .gas-item { border: 1px solid var(--linha); border-radius: 10px; padding: 8px 10px; background: var(--fundo-2); }
    .gas-item.ativo { border-color: var(--acento); }
    .gas-item-cab { display: flex; align-items: center; gap: 8px; font-size: .86rem; }
    .gas-item-cab .cor { width: 16px !important; height: 16px; padding: 0 !important; border: 0 !important; flex: none; background: none !important; cursor: pointer; }
    .gas-item-cab .nome { flex: 1 1 0; width: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
    .gas-item-cab .custo { font-family: var(--mono); color: var(--texto-2); font-size: .8rem; }
    .gas-item-grade { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 6px; }
    .gas-item-sel { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 6px; }
    .gas-item-grade label, .gas-item-sel label, .gas-comp label { display: grid; gap: 2px; font-size: .68rem; color: var(--texto-3); text-transform: uppercase; letter-spacing: .04em; }
    .gas-item input, .gas-item select, .gas-etapa input, .gas-etapa select, .gas-etapa textarea, .gas-temperos select, .gas-temperos input {
        width: 100%; min-width: 0; background: var(--painel); border: 1px solid var(--linha-forte); border-radius: 6px;
        color: var(--texto); padding: 4px 6px; font: inherit; font-size: .82rem;
    }
    .gas-temperos { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; align-items: center; }
    .gas-temperos select { width: auto; flex: 1; min-width: 110px; font-size: .74rem; padding: 2px 4px; }
    .gas-tchip { display: inline-flex; align-items: center; gap: 3px; font-size: .72rem; padding: 1px 2px 1px 6px; border: 1px solid var(--linha-forte); border-radius: 999px; background: var(--painel); }
    .gas-tchip i { width: 8px; height: 8px; border-radius: 50%; border: 1px solid rgba(255,255,255,.3); }
    .gas-tchip input { width: 44px !important; padding: 0 3px !important; font-size: .72rem !important; border: 0 !important; background: transparent !important; text-align: right; }
    .gas-comp { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--linha); }
    .gas-comp .largo { grid-column: 1 / -1; }
    .gas-x { background: none; border: 0; color: var(--texto-3); cursor: pointer; font-size: 1.1rem; line-height: 1; padding: 0 2px; }
    .gas-x:hover { color: var(--errado); }
    .gas-mini { background: none; border: 0; color: var(--texto-3); cursor: pointer; font-size: .8rem; padding: 0; }
    .gas-mini:hover { color: var(--acento); }
    /* números */
    .gas-nums { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; font-size: .88rem; }
    .gas-nums span:nth-child(even) { font-family: var(--mono); text-align: right; }
    .gas-nums .destaque { color: var(--acento); font-weight: 600; }
    .gas-rotulo { background: #fff; color: #111; border-radius: 6px; padding: 8px; font-size: .78rem; }
    .gas-rotulo table { width: 100%; border-collapse: collapse; }
    .gas-rotulo th, .gas-rotulo td { border-bottom: 1px solid #111; padding: 3px 4px; text-align: right; }
    .gas-rotulo th:first-child, .gas-rotulo td:first-child { text-align: left; }
    .gas-rotulo caption { font-weight: 700; text-align: left; border-bottom: 3px solid #111; padding-bottom: 3px; }
    .gas-rotulo .rodape-vd { font-size: .66rem; margin-top: 4px; }
    .gas-alertas { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 4px; font-size: .78rem; }
    .gas-alertas li { padding: 5px 8px; border-radius: 6px; border-left: 3px solid var(--certo); background: var(--fundo-2); color: var(--texto-2); }
    .gas-alertas li.erro { border-left-color: var(--errado); color: var(--texto); }
    .gas-alertas li.alerg { border-left-color: #ffb547; font-weight: 600; color: var(--texto); }
    /* linha do tempo */
    .gas-tempo { display: flex; height: 18px; border-radius: 6px; overflow: hidden; background: var(--fundo-2); border: 1px solid var(--linha); margin: 6px 0 10px; }
    .gas-tempo span { height: 100%; border-right: 1px solid var(--fundo); min-width: 2px; }
    .gas-passos { margin: 0 0 10px; padding-left: 20px; display: grid; gap: 6px; font-size: .8rem; color: var(--texto-2); }
    .gas-passos b { color: var(--texto); }
    .gas-passos .mono { font-size: .72rem; color: var(--acento); }
    .gas-passos li.pcc::marker { color: var(--errado); }
    .gas-pcc-txt { color: var(--errado); font-size: .74rem; }
    .gas-etapas { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; counter-reset: etapa; }
    .gas-etapa { border: 1px solid var(--linha); border-left: 3px solid var(--acento); border-radius: 8px; padding: 8px; background: var(--fundo-2); display: grid; gap: 6px; }
    .gas-etapa.pcc { border-left-color: var(--errado); }
    .gas-etapa-cab { display: flex; align-items: center; gap: 6px; font-size: .78rem; color: var(--texto-3); }
    .gas-etapa-cab::before { counter-increment: etapa; content: counter(etapa); font-family: var(--mono); color: var(--acento); font-weight: 600; }
    .gas-etapa-cab .esp { flex: 1; }
    .gas-etapa-grade { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 6px; }
    .gas-etapa label { display: grid; gap: 2px; font-size: .68rem; color: var(--texto-3); text-transform: uppercase; }
    .gas-etapa textarea { min-height: 44px; resize: vertical; }
    .gas-pcc { display: flex !important; align-items: center; gap: 6px; text-transform: none !important; font-size: .78rem !important; color: var(--texto-2) !important; }
    .gas-pcc input { width: auto; }
    .gas-acoes { display: flex; gap: 6px; flex-wrap: wrap; }
    /* balões de ficha */
    .gas-ficha-prep { font-size: .82rem; }
    .gas-alerg { font-weight: 700; font-size: .74rem; color: #ffb547; }
    .gas-ficha-det { border-top: 1px dashed var(--linha); margin-top: 6px; padding-top: 6px; font-size: .8rem; }
    body.gas-leitura .gas-so-edicao { display: none !important; }
    .gas-pr-marca { font: 700 1rem var(--mono); color: #0b0d14; background: #4de2c5; border-color: #4de2c5; pointer-events: none; }
</style>
@endpush

@section('lab_palco')
    <div class="gas-ferramentas" id="gas-ferramentas" role="toolbar" aria-label="Ferramentas da cena"></div>
    <div class="gas-resumo" id="gas-resumo"></div>
    <div class="lab-dica">A cena mostra <strong>uma porção</strong>. Arraste alimentos do banco para a bancada ou um recipiente; arraste para mover (solte sobre outro para empilhar).
        Clique = ficha · botão direito = corte, método, temperos, cor, tamanho… · Alt+roda = tamanho · R gira · Del exclui ·
        girar a câmera: arrastar no vazio · deslocar: Shift+arrastar ou botão do meio · F enquadra.</div>
@endsection

@section('lab_painel')
    <section class="lab-secao">
        <h3>Preparação</h3>
        <label class="lab-campo">Nome da preparação
            <input id="gas-nome" maxlength="120" placeholder="ex.: Arroz, feijão, bife e salada">
        </label>
        <div class="lab-linha">
            <label class="lab-campo">Categoria
                <select id="gas-categoria">
                    <option>Prato principal</option><option>Entrada</option><option>Guarnição</option><option>Sobremesa</option>
                    <option>Molho</option><option>Panificação</option><option>Bebida</option><option>Lanche</option>
                </select>
            </label>
            <label class="lab-campo">Porções
                <input id="gas-porcoes" type="number" min="1" max="500" step="1" value="4">
            </label>
        </div>
        <button class="botao botao-pequeno" id="gas-preencher" type="button">Modo preencher</button>
        <p class="nota">Escreva o nome do ingrediente realçado (aipim, macaxeira e mandioca valem igual), a técnica aplicada e dados das etapas (temperatura interna segura, pré-preparo) e veja sua porcentagem de acerto. Clique num alimento para ser perguntado sobre ele. Nada do prato muda.</p>
    </section>

    <section class="lab-secao gas-so-edicao">
        <h3>Banco de alimentos</h3>
        <div class="gas-busca">
            <input id="gas-busca" type="search" placeholder="Buscar (ex.: salmão, quinoa, páprica)…" aria-label="Buscar alimento">
            <span class="mono" id="gas-banco-qtd"></span>
        </div>
        <div class="gas-cats" id="gas-cats" role="group" aria-label="Categorias"></div>
        <ul class="gas-banco" id="gas-banco"></ul>
        <p class="nota" style="font-size:.74rem;margin:.5em 0 0">Arraste para a cena ou use <b>+</b>; ⓘ mostra nutrição e modo de preparo. Valores por 100 g (TACO 4ª ed. ou USDA FoodData Central, indicado em cada item); preços são estimativas.
            <button class="gas-mini" id="gas-proprio" type="button">+ ingrediente próprio</button></p>
    </section>

    <section class="lab-secao">
        <h3>Na receita</h3>
        <p class="nota" style="font-size:.74rem;margin:0">Pesos da receita inteira. Aumentar a peça na cena aumenta o peso bruto (e vice-versa).</p>
        <div class="gas-itens" id="gas-itens"></div>
        <h4 class="pequeno mono" style="margin:12px 0 4px">Temperos do prato (finalização)</h4>
        <div class="gas-temperos" id="gas-tprato"></div>
    </section>

    <section class="lab-secao">
        <h3>Ficha técnica · custos</h3>
        <div class="gas-nums" id="gas-custos"></div>
        <label class="lab-campo" style="margin-top:10px">CMV alvo (% do preço de venda)
            <input id="gas-cmv" type="number" min="5" max="90" step="1" value="30">
        </label>
    </section>

    <section class="lab-secao">
        <h3>Informação nutricional</h3>
        <div class="gas-rotulo" id="gas-rotulo"></div>
        <ul class="gas-alertas" id="gas-alertas"></ul>
    </section>

    <section class="lab-secao">
        <h3>Modo de preparo e linha do tempo</h3>
        <div class="gas-nums" id="gas-tempo-total"></div>
        <div class="gas-tempo" id="gas-tempo" aria-hidden="true"></div>
        <ol class="gas-passos" id="gas-passos"></ol>
        <p class="nota" style="font-size:.74rem">As etapas acima são geradas pelos cortes, métodos e temperos de cada alimento. Acrescente etapas próprias:</p>
        <ol class="gas-etapas" id="gas-etapas"></ol>
        <button class="botao botao-fantasma botao-pequeno gas-so-edicao" id="gas-add-etapa" type="button" style="margin-top:8px">+ Etapa extra</button>
        <p class="nota" style="font-size:.7rem;margin-top:10px">Referências: Ornellas, <i>Técnica Dietética</i>; Philippi, <i>Nutrição e Técnica Dietética</i>; McGee, <i>Comida &amp; Cozinha</i>; TACO/NEPA-Unicamp; ANVISA RDC 216/2004 e RDC 429/2020.</p>
    </section>

    <section class="lab-secao">
        <h3>Exportar</h3>
        <div class="gas-acoes">
            <button class="botao botao-pequeno" id="gas-imprimir" type="button">Imprimir / PDF</button>
            <button class="botao botao-fantasma botao-pequeno" id="gas-csv" type="button">Planilha CSV</button>
            <button class="botao botao-fantasma botao-pequeno" id="gas-json" type="button">JSON</button>
        </div>
    </section>
@endsection
