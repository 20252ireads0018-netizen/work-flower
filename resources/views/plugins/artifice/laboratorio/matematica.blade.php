@extends('plugins.artifice.lab')

@push('head')
<style>
    #mt-tela { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; touch-action: none; }
    #mt-tela.arrastando { cursor: grabbing; }
    .mt-topo { position: absolute; top: 10px; left: 54px; right: 10px; display: flex; flex-wrap: wrap; gap: 8px; pointer-events: none; }
    .mt-topo > * { pointer-events: auto; }
    .mt-grupo { display: flex; align-items: center; gap: 6px; padding: 5px 8px; border: 1px solid var(--linha); border-radius: 10px; background: color-mix(in srgb, var(--fundo) 88%, transparent); }
    .mt-grupo .lab-chip { padding: 4px 10px; font-size: .8rem; }
    .mt-cursor { position: absolute; left: 12px; bottom: 12px; font-size: .8rem; color: var(--texto-2); padding: 4px 8px; border-radius: 8px; background: color-mix(in srgb, var(--fundo) 85%, transparent); pointer-events: none; }
    .mt-funcao { display: grid; grid-template-columns: 14px minmax(0, 1fr) auto auto; gap: 6px; align-items: center; margin: 6px 0; }
    .mt-funcao input[type=text] { width: 100%; min-width: 0; font-family: ui-monospace, monospace; padding: 5px 8px; border-radius: 8px; border: 1px solid var(--linha); background: var(--fundo); color: var(--texto); }
    .mt-funcao input.erro { border-color: #ff5d73; }
    .mt-funcao i { width: 12px; height: 12px; border-radius: 50%; cursor: pointer; }
    .mt-funcao button { border: 0; background: none; color: var(--texto-2); cursor: pointer; padding: 2px 4px; }
    .mt-param { display: grid; grid-template-columns: 22px minmax(0, 1fr) 52px; gap: 6px; align-items: center; font-size: .84rem; }
    .mt-param input[type=range] { width: 100%; accent-color: var(--acento); }
    .mt-caixa { display: flex; align-items: center; gap: 8px; font-size: .84rem; color: var(--texto-2); margin: 4px 0; }
    .mt-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .mt-chips .lab-chip { font-size: .8rem; }
    .mt-analise li { font-size: .84rem; margin: 2px 0; }
    #mt-calc { width: 100%; font-family: ui-monospace, monospace; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--linha); background: var(--fundo); color: var(--texto); }
    #mt-calc-res { font-family: ui-monospace, monospace; margin-top: 6px; min-height: 1.3em; word-break: break-all; }
    #mt-calc-hist li { font-family: ui-monospace, monospace; font-size: .8rem; cursor: pointer; }
    .mt-area { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .mt-area input { width: 100%; }
    .mt-topico { border-top: 1px solid var(--linha); padding: 6px 0; }
    .mt-topico summary { cursor: pointer; font-weight: 600; font-size: .9rem; }
    .mt-topico p, .mt-topico li { font-size: .84rem; }
    .mt-pergunta { font-size: .9rem; margin: 6px 0; }
    #mt-quiz-resp { width: 100%; }
</style>
@endpush

@section('lab_palco')
    <canvas id="mt-tela" aria-label="Plano cartesiano"></canvas>
    <div class="mt-topo">
        <div class="mt-grupo">
            <button class="lab-chip" id="mt-mais" type="button" title="Aproximar (+)">＋</button>
            <button class="lab-chip" id="mt-menos" type="button" title="Afastar (−)">－</button>
            <button class="lab-chip" id="mt-centro" type="button" title="Voltar à origem (0)">⌂ Origem</button>
        </div>
        <div class="mt-grupo">
            <button class="lab-chip" id="mt-animar" type="button" title="Anima o parâmetro a de −5 a 5">▶ Animar a</button>
        </div>
    </div>
    <div class="mt-cursor mono" id="mt-cursor">arraste para mover · roda = zoom</div>
@endsection

@section('lab_painel')
    <section class="lab-secao">
        <h3>Funções</h3>
        <div id="mt-funcoes"></div>
        <button type="button" class="botao botao-fantasma botao-pequeno" id="mt-nova">+ Função</button>
        <p class="nota" style="margin-top:6px">Escreva em x: <code>2x+1</code>, <code>x^2 - 4</code>, <code>sin(x)</code>, <code>a*cos(b*x)</code>, <code>sqrt(x)</code>, <code>abs(x)</code>, <code>ln(x)</code>, <code>log(x)</code>, <code>e^x</code>, <code>pi</code>. Letras a, b, c, d e k viram controles.</p>
    </section>

    <section class="lab-secao">
        <h3>Parâmetros</h3>
        <div id="mt-params"><p class="nota">Use a, b, c, d ou k numa função.</p></div>
    </section>

    <section class="lab-secao">
        <h3>Mostrar</h3>
        <label class="mt-caixa"><input type="checkbox" id="mt-derivada"> Derivada da função 1 (tracejada)</label>
        <label class="mt-caixa"><input type="checkbox" id="mt-pontos" checked> Raízes, interseções e extremos</label>
        <label class="mt-caixa"><input type="checkbox" id="mt-grade" checked> Grade</label>
        <label class="mt-caixa"><input type="checkbox" id="mt-mostrar-area"> Área sob a função 1</label>
        <div class="mt-area">
            <label class="lab-campo">de x = <input type="number" id="mt-area-a" value="0" step="0.5"></label>
            <label class="lab-campo">até x = <input type="number" id="mt-area-b" value="2" step="0.5"></label>
        </div>
    </section>

    <section class="lab-secao">
        <h3>Análise</h3>
        <ul class="lab-lista mt-analise" id="mt-analise"></ul>
    </section>

    <section class="lab-secao">
        <h3>Calculadora</h3>
        <input id="mt-calc" type="text" placeholder="ex.: (3+4)^2/7, sqrt(2), 15% de 80, mdc(12,18)" autocomplete="off" spellcheck="false">
        <div id="mt-calc-res"></div>
        <ul class="lab-lista" id="mt-calc-hist"></ul>
    </section>

    <section class="lab-secao">
        <h3>Exemplos prontos</h3>
        <div class="mt-chips" id="mt-modelos"></div>
    </section>

    <section class="lab-secao">
        <h3>Treino</h3>
        <div id="mt-quiz"></div>
    </section>

    <section class="lab-secao">
        <h3>Conteúdo</h3>
        <div id="mt-topicos"></div>
    </section>
@endsection
