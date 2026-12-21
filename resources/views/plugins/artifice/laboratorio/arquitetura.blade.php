@extends('plugins.artifice.lab')

@push('head')
<style>
    #arq-planta, #arq-3d { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
    #arq-planta { cursor: crosshair; background: #0d1018; }
    .arq-oculto { display: none !important; }
    .arq-topo { position: absolute; top: 10px; left: 54px; right: 10px; display: flex; flex-wrap: wrap; gap: 8px; pointer-events: none; z-index: 3; }
    .arq-topo > * { pointer-events: auto; }
    .arq-grupo { display: flex; align-items: center; gap: 6px; padding: 5px 8px; border: 1px solid var(--linha); border-radius: 10px; background: color-mix(in srgb, var(--fundo) 88%, transparent); }
    .arq-grupo .lab-chip { padding: 4px 10px; font-size: .8rem; }
    .arq-grupo .lab-chip.on { background: var(--acento); color: #111; }
    .arq-dica { position: absolute; left: 12px; bottom: 12px; font-size: .8rem; color: var(--texto-2); padding: 4px 8px; border-radius: 8px; background: color-mix(in srgb, var(--fundo) 85%, transparent); pointer-events: none; z-index: 3; }
    .arq-comodos li { font-size: .84rem; margin: 2px 0; }
    .arq-campo { display: grid; grid-template-columns: 1fr 90px; gap: 6px; align-items: center; font-size: .84rem; margin: 4px 0; }
    .arq-campo input, .arq-campo select { width: 100%; }
</style>
@endpush

@section('lab_palco')
    <canvas id="arq-planta" aria-label="Planta baixa"></canvas>
    <div id="arq-3d-caixa" class="arq-oculto" style="position:absolute;inset:0"></div>
    <div class="arq-topo">
        <div class="arq-grupo" id="arq-vistas">
            <button class="lab-chip on" data-vista="planta" type="button">Planta 2D</button>
            <button class="lab-chip" data-vista="3d" type="button">Maquete 3D</button>
        </div>
        <div class="arq-grupo" id="arq-ferr">
            <button class="lab-chip" data-f="mover" type="button" title="Selecionar (V): clique para editar, arraste para mover">✥ Selecionar</button>
            <button class="lab-chip on" data-f="parede" type="button" title="Parede (P): clique e clique; Esc termina; Shift = ângulo livre">▭ Parede</button>
            <button class="lab-chip" data-f="espaco" type="button" title="Espaço (E): dois cliques fazem um cômodo retangular com paredes">⬚ Espaço</button>
            <button class="lab-chip" data-f="porta" type="button" title="Porta (O): clique numa parede">🚪 Porta</button>
            <button class="lab-chip" data-f="janela" type="button" title="Janela (J): clique numa parede">🪟 Janela</button>
            <button class="lab-chip" data-f="movel" type="button" title="Elemento (M): clique para colocar o elemento escolhido no painel">🛋 Elemento</button>
            <button class="lab-chip" data-f="comodo" type="button" title="Cômodo (C): clique dentro de paredes fechadas para nomear">🏷 Cômodo</button>
            <button class="lab-chip" data-f="apagar" type="button" title="Apagar (Del): clique no item">✕ Apagar</button>
        </div>
        <div class="arq-grupo">
            <button class="lab-chip" id="arq-desfazer" type="button" title="Desfazer (Ctrl+Z)">↶</button>
            <button class="lab-chip" id="arq-centro" type="button" title="Enquadrar">⌂</button>
        </div>
    </div>
    <div class="arq-dica" id="arq-dica">clique para começar a parede · Esc termina · roda = zoom · botão direito arrasta</div>
@endsection

@section('lab_painel')
    <section class="lab-secao">
        <h3>Desenho</h3>
        <label class="arq-campo">Grade (cm) <select id="arq-grade"><option>10</option><option>25</option><option selected>50</option><option>100</option></select></label>
        <label class="arq-campo">Espessura da parede (cm) <input id="arq-esp" type="number" min="5" max="60" value="15"></label>
        <label class="arq-campo">Pé-direito (cm) <input id="arq-alt" type="number" min="200" max="600" value="280"></label>
        <label class="arq-campo">Elemento <select id="arq-movel">
            <option value="cama">Cama casal</option><option value="sofa">Sofá</option><option value="mesa">Mesa 4 lugares</option>
            <option value="pia">Pia/bancada</option><option value="fogao">Fogão</option><option value="geladeira">Geladeira</option>
            <option value="vaso">Vaso sanitário</option><option value="chuveiro">Box/chuveiro</option><option value="armario">Armário</option><option value="tv">Rack e TV</option><option value="escrivaninha">Escrivaninha</option>
            <option value="coluna">Coluna</option><option value="escada">Escada</option><option value="planta">Vaso de planta</option><option value="livre">Elemento livre (medidas à vontade)</option>
        </select></label>
        <label class="mt-caixa" style="display:flex;gap:8px;font-size:.84rem"><input type="checkbox" id="arq-cotas" checked> Mostrar cotas</label>
    </section>
    <section class="lab-secao">
        <h3>Selecionado</h3>
        <div id="arq-props"></div>
    </section>
    <section class="lab-secao">
        <h3>Cômodos e áreas</h3>
        <ul class="arq-comodos" id="arq-comodos"><li class="nota">Feche um ambiente com paredes e use 🏷 Cômodo dentro dele.</li></ul>
        <p class="nota" id="arq-total"></p>
    </section>
    <section class="lab-secao">
        <h3>Modelos</h3>
        <div class="lab-linha">
            <button class="botao botao-fantasma botao-pequeno" id="arq-modelo-casa" type="button">Casa 2 quartos</button>
            <button class="botao botao-fantasma botao-pequeno" id="arq-modelo-kit" type="button">Quitinete</button>
            <button class="botao botao-fantasma botao-pequeno" id="arq-limpar" type="button">Limpar</button>
        </div>
    </section>
    <section class="lab-secao">
        <h3>Exportar</h3>
        <div class="lab-linha">
            <button class="botao botao-fantasma botao-pequeno" id="arq-png" type="button">Planta .png</button>
            <button class="botao botao-fantasma botao-pequeno" id="arq-svg" type="button">Planta .svg</button>
        </div>
    </section>
@endsection
