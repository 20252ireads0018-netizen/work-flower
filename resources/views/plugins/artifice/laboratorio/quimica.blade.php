@extends('plugins.artifice.lab')

@push('head')
<style>
    .qmc-rotulos { position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 1; }
    .qmc-rotulo { left: 0; top: 0; display: grid; gap: 1px; text-align: center; line-height: 1.25; max-width: 220px; white-space: normal; border-color: var(--linha-forte); }
    .qmc-rotulo strong { font-weight: 600; font-size: .76rem; }
    .qmc-rotulo span { font: .68rem var(--mono); color: var(--texto-2); }
    .qmc-abas { position: absolute; left: 12px; top: 12px; max-width: 55%; display: flex; flex-wrap: wrap; gap: 6px; z-index: 2; pointer-events: none; }
    .qmc-aba { pointer-events: auto; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--linha); background: color-mix(in srgb, var(--fundo-2) 88%, transparent); color: var(--texto-2); font: 500 .82rem var(--sans); cursor: pointer; }
    .qmc-aba span { color: var(--texto-3); font-size: .7rem; margin-left: 4px; }
    .qmc-aba:hover { color: var(--texto); border-color: var(--linha-forte); }
    .qmc-aba.ativa { border-color: var(--acento); color: var(--texto); background: color-mix(in srgb, var(--acento) 14%, var(--fundo-2)); }
    .qmc-aba-mais { border-style: dashed; }
    .qmc-ferr { position: absolute; right: 12px; top: 12px; display: flex; flex-wrap: wrap; gap: 6px; z-index: 2; justify-content: flex-end; max-width: 44%; }
    .qmc-ferr .botao { background: color-mix(in srgb, var(--fundo-2) 90%, transparent); }
    .lab-dica { z-index: 2; }

    .qmc-janela { position: absolute; inset: 56px 12px 12px; z-index: 5; display: grid; grid-template-rows: auto 1fr; background: var(--fundo-2); border: 1px solid var(--linha-forte); border-radius: var(--raio); box-shadow: 0 20px 60px rgba(0,0,0,.5); overflow: hidden; }
    .qmc-janela[hidden] { display: none; }
    .qmc-janela-topo { display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-bottom: 1px solid var(--linha); flex-wrap: wrap; }
    .qmc-janela-topo .lab-chip { font-size: .82rem; }
    .qmc-janela-topo [data-fechar] { margin-left: auto; }
    .qmc-janela-corpo { min-height: 0; overflow: auto; padding: 14px; }

    .qmc-j-tabela { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; align-content: start; }
    .qmc-tp { display: grid; grid-template-columns: repeat(18, minmax(0, 1fr)); grid-template-rows: repeat(7, auto) 10px repeat(2, auto); gap: 3px; align-content: start; }
    .qmc-tp-c { display: grid; place-items: center; padding: 3px 0; min-width: 0; border: 1px solid color-mix(in srgb, var(--c, #888) 55%, transparent); background: color-mix(in srgb, var(--c, #888) 14%, var(--painel)); border-radius: 5px; color: var(--texto); cursor: pointer; font: inherit; line-height: 1.05; }
    .qmc-tp-c b { font-size: clamp(.62rem, 1.1vw, .95rem); }
    .qmc-tp-c small { font: .55rem var(--mono); color: var(--texto-2); }
    .qmc-tp-c:hover { background: color-mix(in srgb, var(--c, #888) 34%, var(--painel)); transform: scale(1.08); z-index: 1; }
    .qmc-tp-serie { cursor: default; font: .6rem var(--mono); color: var(--texto-3); border-style: dashed; background: none; }
    .qmc-tp-lado { display: grid; gap: 12px; align-content: start; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
    .qmc-tp-grande { display: flex; align-items: baseline; gap: 10px; margin: 0 0 8px; }
    .qmc-tp-grande b { font: 600 2.2rem var(--serif); color: var(--c); }
    .qmc-tp-legenda { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: .72rem; color: var(--texto-2); }
    .qmc-tp-legenda i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 4px; }
    .qmc-tp-formula { padding: 10px; border: 1px solid var(--linha); border-radius: 8px; }

    .qmc-j-moleculas { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 12px; padding: 0; }
    .qmc-mol-lista { overflow: auto; padding: 10px; border-right: 1px solid var(--linha); }
    .qmc-mol-lista li { cursor: pointer; }
    .qmc-mol-lista .qmc-sub { cursor: default; font: .68rem var(--mono); color: var(--texto-3); text-transform: uppercase; letter-spacing: .06em; }
    .qmc-mol-vista { position: relative; display: grid; grid-template-rows: 1fr auto auto; min-height: 0; }
    .qmc-mol-canvas { min-height: 260px; position: relative; }
    .qmc-mol-canvas canvas { position: absolute; inset: 0; }
    .qmc-mol-info { padding: 8px 14px 0; }
    .qmc-mol-info h4 { margin: 0 0 4px; }
    .qmc-mol-dica { padding: 0 14px 10px; color: var(--texto-3); }

    .qmc-j-zoom { display: grid; grid-template-rows: auto 1fr auto; gap: 8px; }
    .qmc-zoom-topo { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .qmc-zoom-topo p { margin: 0; }
    .qmc-zoom { width: 100%; height: 100%; min-height: 280px; border: 1px solid var(--linha); border-radius: 8px; background: #070a12; }

    .qmc-j-conteudo { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 16px; }
    .qmc-cont-lista li { cursor: pointer; }
    .qmc-cont { max-width: 780px; }
    .qmc-cont h3 { margin-top: 0; }
    .qmc-cont p { color: var(--texto-2); }
    .qmc-formulas { margin: 12px 0; padding: 10px 12px; border-left: 3px solid var(--acento); background: var(--painel); border-radius: 6px; }
    .qmc-formulas p { margin: 3px 0; color: var(--texto); font-size: .86rem; }

    .qmc-calcs { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
    .qmc-calc { padding: 12px; background: var(--painel); border: 1px solid var(--linha); border-radius: 10px; }
    .qmc-calc h4 { margin: 0 0 8px; font-size: .95rem; }
    .qmc-grade3, .qmc-grade4 { display: grid; gap: 6px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .qmc-grade4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .qmc-grade3 .lab-campo, .qmc-grade4 .lab-campo { margin: 0; }
    .qmc-grade3 input, .qmc-grade4 input, .qmc-grade3 select { width: 100%; min-width: 0; }
    .qmc-res { white-space: pre-wrap; color: var(--texto); font-size: .8rem; margin: 8px 0 0; }
    .qmc-erro { color: var(--errado); }
    .qmc-matriz { font-size: .74rem; margin-top: 6px; }
    .qmc-matriz td, .qmc-matriz th { text-align: center; padding: 2px 6px; }

    .qmc-vazio { color: var(--texto-3); font-size: .86rem; }
    .qmc-cab { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
    .qmc-numeros { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; margin-bottom: 8px; }
    .qmc-numeros div { display: grid; padding: 6px 8px; background: var(--painel-2); border-radius: 7px; }
    .qmc-numeros span { font-size: .68rem; color: var(--texto-3); }
    .qmc-numeros b { font: 600 .8rem var(--mono); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .qmc-tab { width: 100%; font-size: .76rem; margin: 6px 0; }
    .qmc-tab td, .qmc-tab th { padding: 3px 5px; }
    .qmc-botoes { margin-top: 8px; gap: 6px; }
    .qmc-ok { color: var(--certo) !important; }
    .qmc-ev { margin: 8px 0; padding: 10px; border: 1px solid var(--linha); border-left: 3px solid var(--acento); border-radius: 8px; background: var(--painel-2); }
    .qmc-ev[data-tipo="precipitação"] { border-left-color: #f2f2f2; }
    .qmc-ev[data-tipo="efervescência"], .qmc-ev[data-tipo="decomposição"] { border-left-color: #4de2c5; }
    .qmc-ev[data-tipo="oxirredução"] { border-left-color: #ffb547; }
    .qmc-ev[data-tipo="combustão"] { border-left-color: #ff8a5b; }
    .qmc-ev[data-tipo="neutralização"] { border-left-color: #e879f9; }
    .qmc-ev-tit { margin: 0 0 4px !important; color: var(--texto) !important; font-weight: 600; font-size: .86rem !important; }
    .qmc-tag { display: inline-block; padding: 1px 6px; border-radius: 99px; background: var(--suave); color: var(--acento); font: .66rem var(--mono); text-transform: uppercase; letter-spacing: .04em; margin-right: 4px; }
    .qmc-eq { font: 500 .9rem var(--mono) !important; color: var(--texto) !important; margin: 4px 0 !important; overflow-wrap: anywhere; }
    .qmc-eqi { font-size: .76rem !important; color: var(--texto-2) !important; }
    .qmc-obs { color: #ffd166 !important; font-size: .82rem !important; }
    .qmc-det summary { cursor: pointer; font-size: .8rem; color: var(--texto-2); }
    .qmc-hist { margin: 6px 0 0; padding-left: 16px; font-size: .78rem; color: var(--texto-2); }
    .qmc-hist .qmc-eq { font-size: .74rem !important; }
    .qmc-reagentes { max-height: 230px; overflow-y: auto; margin-top: 8px !important; }
    .qmc-reagentes li { cursor: pointer; }
    .qmc-reagentes li .mono { color: var(--texto-3); font-size: .76rem; }
    .qmc-chips { display: flex; flex-wrap: wrap; gap: 5px; }
    .qmc-chips .lab-chip { font-size: .76rem; padding: 4px 9px; }
    .qmc-chips .lab-chip .mono { color: var(--texto-3); font-size: .68rem; }
    .qmc-busca { width: 100%; margin-top: 8px; }
    #qmc-curva { width: 100%; display: block; }
    .qmc-dialogo .lab-linha > .lab-campo { flex: 1; }
    .qmc-modos { margin-bottom: 8px; }
    .qmc-previa { min-height: 2.4em; color: var(--texto-2); }
    .lab-leitura .qmc-edicao { display: none; }
    #painel { overflow-x: hidden; }
    #painel > * { min-width: 0; }
    .qmc-tab { table-layout: fixed; }
    .qmc-tab td, .qmc-tab th { overflow-wrap: anywhere; }
    .qmc-tab td.mono { font-size: .68rem; }
    .qmc-tab td:first-child, .qmc-tab th:first-child { width: 30%; }

    @media (max-width: 900px) {
        .qmc-j-tabela, .qmc-j-moleculas, .qmc-j-conteudo { grid-template-columns: 1fr; }
        .qmc-tp-c small { display: none; }
        .qmc-janela { inset: 50px 6px 6px; }
        .qmc-ferr { max-width: 100%; left: 12px; }
    }
    /* modo preencher */
    .qmc-preenchendo .qmc-rotulos, .qmc-preenchendo .qmc-ferr { display: none; }
    .qmc-pr-marca {
        position: absolute; left: 0; top: 0; z-index: 2; pointer-events: none; width: 26px; height: 26px; border-radius: 50%;
        display: grid; place-items: center; font: 700 15px var(--mono); color: #0b0d14; background: #4de2c5; box-shadow: 0 0 0 4px color-mix(in srgb, #4de2c5 30%, transparent);
    }
    .qmc-pr-marca[hidden] { display: none; }
</style>
@endpush

@section('lab_palco')
    <div class="qmc-rotulos" id="qmc-rotulos"></div>
    <div class="qmc-abas" id="qmc-abas"></div>
    <div class="qmc-ferr">
        <button type="button" class="botao botao-fantasma botao-pequeno" data-abrir="tabela">Tabela periódica</button>
        <button type="button" class="botao botao-fantasma botao-pequeno" data-abrir="moleculas">Moléculas 3D</button>
        <button type="button" class="botao botao-fantasma botao-pequeno" data-abrir="calc">Calculadoras</button>
        <button type="button" class="botao botao-fantasma botao-pequeno" data-abrir="conteudo">Conteúdo</button>
    </div>
    <div class="lab-dica">Clique num recipiente para ver a ficha · arraste um recipiente sobre outro para verter · arraste o vazio para girar · Shift+arrastar ou botão do meio move a vista · roda: zoom · botão direito: menu.</div>
    <section class="qmc-janela" id="qmc-janela" hidden>
        <div class="qmc-janela-topo">
            <button type="button" class="lab-chip" data-j="tabela">Tabela periódica</button>
            <button type="button" class="lab-chip" data-j="moleculas">Moléculas 3D</button>
            <button type="button" class="lab-chip" data-j="zoom">Zoom molecular</button>
            <button type="button" class="lab-chip" data-j="calc">Calculadoras</button>
            <button type="button" class="lab-chip" data-j="conteudo">Conteúdo</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" data-fechar aria-label="Fechar">Fechar ×</button>
        </div>
        <div class="qmc-janela-corpo" id="qmc-janela-corpo"></div>
    </section>
@endsection

@section('lab_painel')
    <section class="lab-secao">
        <button type="button" class="botao botao-pequeno" id="qmc-preencher">Modo preencher</button>
        <p class="nota">Escreva o nome da vidraria realçada e da substância dentro dela (nome ou fórmula: NaCl ou cloreto de sódio), a massa molar (tolerância de 1%) e o pH (±0,2). Clique num recipiente para ser perguntado sobre ele. Os rótulos somem durante a rodada; nada da mesa muda.</p>
    </section>

    <section class="lab-secao">
        <h3>Recipiente selecionado</h3>
        <div id="qmc-sel"></div>
    </section>

    <section class="lab-secao">
        <h3>Reação e cálculos</h3>
        <div id="qmc-reacao"></div>
    </section>

    <section class="lab-secao" id="qmc-curva-sec" hidden>
        <h3>Curva de titulação</h3>
        <canvas id="qmc-curva"></canvas>
        <p class="pequeno" id="qmc-curva-info"></p>
    </section>

    <section class="lab-secao qmc-edicao">
        <h3>Vidrarias</h3>
        <div class="qmc-chips" id="qmc-vidrarias"></div>
    </section>

    <section class="lab-secao">
        <h3>Almoxarifado</h3>
        <div class="qmc-chips" id="qmc-cats"></div>
        <input class="qmc-busca lab-campo" id="qmc-busca" type="search" placeholder="Buscar por nome ou fórmula…" aria-label="Buscar substância" style="padding:7px 10px;background:var(--fundo-2);border:1px solid var(--linha-forte);border-radius:8px;color:var(--texto)">
        <ul class="lab-lista qmc-reagentes" id="qmc-reagentes"></ul>
        <p class="nota">Clique numa substância para ver os dados reais (25 °C): massa molar, densidade, solubilidade, pKa, ΔH°f e perigos GHS.</p>
    </section>

    <section class="lab-secao qmc-edicao">
        <h3>Soluções prontas</h3>
        <div class="qmc-chips" id="qmc-solucoes"></div>
    </section>

    <section class="lab-secao">
        <h3>Sobre o modelo</h3>
        <p class="nota">Solubilidades, Kps, Ka e ΔH°f tabelados a 25 °C (CRC Handbook; NBS). pH pelo balanço de carga com Kw = 1,0×10⁻¹⁴; soluções ideais (sem atividades). Volume da solução ≈ volume do solvente. ΔT estimado por q = m·c·ΔT, sem perdas. Gases produzidos escapam para o ar. Oxirredução decidida pelos potenciais-padrão (E°).</p>
    </section>
@endsection
