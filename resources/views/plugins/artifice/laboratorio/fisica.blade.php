@extends('plugins.artifice.lab')

@push('head')
<style>
    .fis-topo { position: absolute; top: 10px; left: 54px; right: 10px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; pointer-events: none; }
    .fis-topo > * { pointer-events: auto; }
    .fis-grupo { display: flex; align-items: center; gap: 6px; padding: 5px 8px; border: 1px solid var(--linha); border-radius: 10px; background: color-mix(in srgb, var(--fundo) 88%, transparent); }
    .fis-grupo .lab-chip { padding: 4px 10px; font-size: .8rem; }
    .fis-grupo input[type=range] { width: 90px; accent-color: var(--acento); }
    .fis-grupo .mono { font-size: .76rem; color: var(--texto-2); min-width: 44px; }
    #fis-t { min-width: 92px; }
    /* modo preencher: o painel (massas, energias) fica embaçado durante a rodada */
    body.fis-preenchendo #painel .lab-secao:not(.fis-pr-secao) { filter: blur(5px); pointer-events: none; user-select: none; }
    .fis-ponto { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; vertical-align: middle; }
    .fis-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .fis-chips .lab-chip { font-size: .8rem; }
    .fis-grade2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 8px; }
    .fis-grade2 input { width: 100%; }
    .fis-caixa { display: flex; align-items: center; gap: 8px; font-size: .84rem; color: var(--texto-2); margin: 4px 0; }
    .fis-ed-cab { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
    .fis-ed-cab .pequeno { margin-left: auto; }
    .fis-det { border-left: 2px solid var(--acento); padding-left: 10px; margin: 8px 0; }
    #fis-ao-vivo { min-height: 1.2em; }
    #fis-editor .lab-linha { margin: 6px 0; }
    #fis-lista { max-height: 180px; overflow-y: auto; }
    #fis-lista li { cursor: pointer; }
    #fis-grafico { width: 100%; height: 140px; display: block; background: var(--fundo); border: 1px solid var(--linha); border-radius: 8px; margin-top: 8px; }
    .fis-barra-e { display: grid; grid-template-columns: 118px 1fr 78px; align-items: center; gap: 8px; font-size: .8rem; color: var(--texto-2); margin: 3px 0; }
    .fis-barra-e > div { height: 8px; background: var(--fundo); border-radius: 4px; overflow: hidden; }
    .fis-barra-e i { display: block; height: 100%; border-radius: 4px; transition: width .12s linear; }
    .fis-barra-e b { text-align: right; font-weight: 500; color: var(--texto); }
    .fis-topico { border-top: 1px solid var(--linha); padding: 6px 0; }
    .fis-topico summary { cursor: pointer; font-weight: 600; font-size: .9rem; }
    .fis-topico p { font-size: .84rem; }
    .fis-formulas { margin: 6px 0; padding-left: 16px; color: var(--texto); font-size: .8rem; }
    .fis-legenda { display: flex; gap: 12px; flex-wrap: wrap; font-size: .76rem; color: var(--texto-2); margin-top: 6px; }
    .fis-legenda i { display: inline-block; width: 14px; height: 3px; vertical-align: middle; margin-right: 4px; }
</style>
@endpush

@section('lab_palco')
    <div class="fis-topo">
        <div class="fis-grupo">
            <button class="lab-chip" id="fis-play" type="button" title="Play/pausa (Espaço)">▶ Play</button>
            <button class="lab-chip" id="fis-passo" type="button" title="Avançar 1/60 s (.)">⏭ Passo</button>
            <button class="lab-chip" id="fis-reiniciar" type="button" title="Voltar ao estado de antes do play (R)">⟲ Início</button>
            <input type="range" id="fis-vel" min="0.1" max="2" step="0.05" value="1" aria-label="Velocidade da simulação">
            <span class="mono" id="fis-vel-txt">1×</span>
            <span class="mono" id="fis-t">t = 0 s</span>
        </div>
        <div class="fis-grupo">
            <button class="lab-chip ativo" data-ferramenta="mover" type="button" title="Arrastar objetos (M)">✥ Mover</button>
            <button class="lab-chip" data-ferramenta="lancar" type="button" title="Puxe e solte como um estilingue (L ou Ctrl+arrastar)">➶ Lançar</button>
            <button class="lab-chip" data-ferramenta="empurrar" type="button" title="Segure e arraste para aplicar uma força (E)">⇥ Empurrar</button>
            <button class="lab-chip" id="fis-enquadrar" type="button" title="Enquadrar (F)">⛶</button>
        </div>
    </div>
    <div class="lab-dica">Arraste o vazio (ou botão do meio) para mover a vista · roda = zoom · “Lançar”: puxe o objeto para trás e solte · clique = ficha · botão direito = menu. Escala em metros.</div>
@endsection

@section('lab_painel')
    <section class="lab-secao fis-pr-secao">
        <button class="botao botao-pequeno" id="fis-preencher" type="button">Modo preencher</button>
        <p class="nota">Escreva o nome do elemento realçado e calcule velocidade, massa, energia cinética, altura da rampa ou período (tolerância de 5%). Clique num elemento para ser perguntado sobre ele. A simulação pausa durante a rodada e volta como estava.</p>
    </section>
    <section class="lab-secao" id="fis-criar-secao">
        <h3>Criar elemento</h3>
        <div class="fis-chips" id="fis-biblioteca"></div>
    </section>

    <section class="lab-secao">
        <h3>Cenários prontos</h3>
        <div class="fis-chips" id="fis-cenarios"></div>
    </section>

    <section class="lab-secao">
        <h3>Objeto selecionado</h3>
        <div id="fis-editor"></div>
    </section>

    <section class="lab-secao">
        <h3>Gráfico do selecionado</h3>
        <div class="fis-chips" id="fis-serie">
            <button class="lab-chip ativo" type="button" data-serie="y">Posição y × t</button>
            <button class="lab-chip" type="button" data-serie="v">Velocidade × t</button>
            <button class="lab-chip" type="button" data-serie="e">Energia × t</button>
        </div>
        <canvas id="fis-grafico"></canvas>
    </section>

    <section class="lab-secao">
        <h3>Energia do sistema</h3>
        <div id="fis-energia"></div>
    </section>

    <section class="lab-secao">
        <h3>Mundo</h3>
        <div class="lab-linha">
            <label class="lab-campo">Gravidade
                <select id="fis-g">
                    <option value="terra">Terra · 9,81 m/s²</option>
                    <option value="lua">Lua · 1,62 m/s²</option>
                    <option value="marte">Marte · 3,71 m/s²</option>
                    <option value="zero">Sem gravidade · 0</option>
                    <option value="pers">Personalizada…</option>
                </select>
            </label>
            <label class="lab-campo" style="max-width:90px">g (m/s²)<input id="fis-g-valor" inputmode="decimal" value="9,81" hidden></label>
        </div>
        <label class="fis-caixa"><input type="checkbox" id="fis-ar"> Resistência do ar (F = ½ρC<sub>d</sub>Av²)</label>
        <label class="lab-campo">Fórmulas na mesa
            <select id="fis-formulas">
                <option value="todas">Em todos os objetos em movimento</option>
                <option value="sel">Só no selecionado</option>
                <option value="nenhuma">Esconder</option>
            </select>
        </label>
        <label class="fis-caixa"><input type="checkbox" id="fis-vetores" checked> Vetores</label>
        <div class="fis-legenda"><span><i style="background:#4de2c5"></i>velocidade</span><span><i style="background:#ffb547"></i>aceleração</span><span><i style="background:#ff5d73"></i>força aplicada</span></div>
        <label class="fis-caixa"><input type="checkbox" id="fis-rastro" checked> Rastro da trajetória <button class="botao botao-fantasma botao-pequeno" id="fis-limpar-rastro" type="button">limpar</button></label>
        <label class="fis-caixa"><input type="checkbox" id="fis-grade" checked> Grade e régua</label>
    </section>

    <section class="lab-secao">
        <h3>Objetos na mesa</h3>
        <ul class="lab-lista" id="fis-lista"></ul>
    </section>

    <section class="lab-secao">
        <h3>Conteúdo</h3>
        <div id="fis-conteudo"></div>
    </section>
@endsection
