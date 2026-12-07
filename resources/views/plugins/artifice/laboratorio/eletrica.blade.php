@extends('plugins.artifice.lab')

@push('head')
<style>
    #el-svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; outline: none; touch-action: none; user-select: none; cursor: default; }
    #el-svg.arrastando, #el-svg.pan { cursor: grabbing; }
    #el-svg.modo-fio, #el-svg.colocando { cursor: crosshair; }
    .el-fundo { pointer-events: all; }
    .el-grade-fina { stroke: color-mix(in srgb, var(--linha) 70%, transparent); stroke-width: 1; fill: none; }
    .el-grade-forte { stroke: var(--linha-forte); stroke-width: 1; fill: none; }
    .el-c { --el-traco: #d6d9e2; }
    .el-tr { fill: none; stroke: var(--el-traco); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .el-pr { fill: var(--el-traco); stroke: none; }
    .el-fu { fill: var(--fundo); }
    .el-ativo { fill: color-mix(in srgb, #facc15 55%, var(--fundo)); }
    .el-tx { fill: var(--el-traco); font: 600 12px var(--sans); pointer-events: none; }
    .el-forte { fill: var(--texto); }
    .el-hit { fill: transparent; cursor: move; }
    .el-c.alternavel .el-hit { cursor: pointer; }
    .el-term { fill: var(--acento); fill-opacity: 0; stroke: none; cursor: crosshair; transition: fill-opacity .12s; }
    .el-c:hover .el-term, .modo-fio .el-term { fill-opacity: .55; }
    .el-term:hover { fill-opacity: .95 !important; }
    body.el-leitura .el-term { display: none; }
    .el-c.queimado { --el-traco: #f2667a; }
    .el-fumaca circle { fill: #8b8f9c; opacity: .55; animation: el-fumaca 1.6s infinite ease-out; }
    .el-fumaca circle:nth-child(2) { animation-delay: .4s; } .el-fumaca circle:nth-child(3) { animation-delay: .8s; }
    @keyframes el-fumaca { from { transform: translateY(0); opacity: .6; } to { transform: translateY(-14px); opacity: 0; } }
    .el-c.destaque .el-tr { stroke: #facc15; filter: drop-shadow(0 0 4px #facc15); animation: el-pisca .7s infinite alternate; }
    @keyframes el-pisca { to { stroke: #f2667a; } }
    .din-brilho { filter: blur(6px); pointer-events: none; transition: opacity .12s; }
    .din-sonda.el-aceso { fill: #facc15; }
    .el-fio { fill: none; stroke: #9aa3b5; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
    .el-fio.sel { stroke: var(--acento); stroke-width: 3; }
    .el-fio-novo { stroke: var(--acento); stroke-dasharray: 6 4; }
    .el-fio-hit { fill: none; stroke: transparent; stroke-width: 12; cursor: pointer; pointer-events: stroke; }
    .el-no { fill: #c8cedb; }
    .el-solto { fill: none; stroke: var(--errado); stroke-width: 1.5; }
    #el-pontos { fill: none; stroke: #facc15; stroke-width: 4.2; stroke-linecap: round; pointer-events: none; opacity: .9; }
    .el-rotulo { font: 11.5px var(--sans); fill: var(--texto-2); pointer-events: none; }
    .el-rotulo-nome { fill: var(--texto); font-weight: 600; }
    .el-rotulo-valor { fill: var(--texto-2); }
    .el-leitura { font: 10.5px var(--mono); fill: #4de2c5; pointer-events: none; }
    .el-leitura.medidor { font-size: 12.5px; font-weight: 700; fill: #facc15; }
    .el-sel { fill: color-mix(in srgb, var(--acento) 7%, transparent); stroke: var(--acento); stroke-width: 1.2; stroke-dasharray: 5 4; pointer-events: none; }
    .el-ponta { fill: var(--fundo); stroke: var(--acento); stroke-width: 2; cursor: move; }
    .el-caixa-sel { fill: color-mix(in srgb, var(--acento) 10%, transparent); stroke: var(--acento); stroke-dasharray: 4 3; }

    .el-barra { position: absolute; top: 10px; left: 10px; right: 10px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; pointer-events: none; z-index: 2; }
    .el-barra > * { pointer-events: auto; }
    .el-barra .botao { background: color-mix(in srgb, var(--painel) 92%, transparent); }
    .el-barra .ativo { border-color: var(--acento); color: var(--texto); background: var(--suave); }
    .el-tempo { font: 12px var(--mono); color: var(--texto-2); padding: 4px 9px; border: 1px solid var(--linha); border-radius: 8px; background: color-mix(in srgb, var(--fundo) 88%, transparent); }
    .el-falha { color: var(--errado); font-size: .8rem; padding: 4px 9px; border: 1px solid var(--errado); border-radius: 8px; background: var(--fundo); }
    .el-vazio { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; color: var(--texto-3); text-align: center; padding: 20px; }
    .el-osc { position: absolute; left: 10px; right: 10px; bottom: 10px; height: 180px; background: color-mix(in srgb, #05070b 94%, transparent); border: 1px solid var(--linha-forte); border-radius: 10px; z-index: 2; overflow: hidden; }
    .el-osc canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
    .el-osc-acoes { position: absolute; top: 6px; right: 6px; display: flex; gap: 4px; z-index: 1; }
    .el-osc-titulo { position: absolute; bottom: 6px; left: 10px; font: 10.5px var(--mono); color: var(--texto-3); letter-spacing: .06em; text-transform: uppercase; }
    .lab-palco.com-osc .lab-dica { display: none; }

    .el-abas { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 4px; background: var(--painel); border: 1px solid var(--linha); border-radius: 10px; }
    .el-aba { padding: 7px 4px; border: 0; border-radius: 7px; background: transparent; color: var(--texto-2); font: 500 .82rem var(--sans); cursor: pointer; }
    .el-aba.ativo { background: var(--painel-2); color: var(--texto); box-shadow: inset 0 -2px 0 #facc15; }
    [data-painel] { display: grid; gap: 12px; }
    [data-painel][hidden] { display: none; }
    .el-cat { margin: 10px 0 4px !important; letter-spacing: .05em; }
    .el-cat:first-child { margin-top: 0 !important; }
    .el-chips { display: grid; grid-template-columns: repeat(2, 1fr); gap: 5px; }
    .el-peca { display: flex; align-items: center; gap: 6px; text-align: left; padding: 4px 8px !important; font-size: .78rem !important; line-height: 1.15; }
    .el-peca svg { width: 34px; height: 22px; flex: none; --el-traco: #d6d9e2; overflow: visible; }
    .el-peca svg .din-brilho { display: none; }
    .el-caixa { display: flex; align-items: center; gap: 8px; font-size: .85rem; color: var(--texto-2); margin: 6px 0; }
    .el-grade2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .el-grade2 .lab-campo { margin: 0; }
    #el-sel input[type=range] { accent-color: #facc15; padding: 0; }
    .el-canais { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
    .el-canais li { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: .84rem; }
    .el-amostra { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
    .el-tabela { width: 100%; font-size: .78rem; }
    .el-tabela td { font-family: var(--mono); white-space: nowrap; }
    .el-tabela tr[data-id] { cursor: pointer; }
    .el-veredito { display: grid; gap: 4px; padding: 12px; border-radius: 10px; border: 1px solid var(--linha); background: var(--painel-2); }
    .el-veredito.ok { border-color: var(--certo); } .el-veredito.ok strong { color: var(--certo); }
    .el-veredito.aviso { border-color: #facc15; } .el-veredito.aviso strong { color: #facc15; }
    .el-veredito.erro { border-color: var(--errado); } .el-veredito.erro strong { color: var(--errado); }
    .el-diags { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 8px; }
    .el-diag { padding: 10px; border-radius: 9px; background: var(--painel-2); border-left: 3px solid var(--linha-forte); }
    .el-diag.ok { border-left-color: var(--certo); } .el-diag.aviso { border-left-color: #facc15; } .el-diag.erro { border-left-color: var(--errado); }
    .el-diag-cab { display: flex; gap: 8px; align-items: baseline; font-size: .9rem; }
    .el-diag-ic { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; font-size: .72rem; flex: none; background: var(--linha-forte); }
    .el-diag.ok .el-diag-ic { background: var(--certo); color: #04120c; } .el-diag.aviso .el-diag-ic { background: #facc15; color: #1a1500; } .el-diag.erro .el-diag-ic { background: var(--errado); color: #1d0307; }
    .el-diag p { font-size: .84rem !important; margin: 6px 0 !important; }
    .el-formula { display: block; white-space: pre-wrap; font: 12px/1.45 var(--mono); color: #facc15; background: color-mix(in srgb, #facc15 7%, transparent); border-radius: 6px; padding: 6px 8px; margin: 6px 0; }
    pre.el-formula { margin: 8px 0; }
    .el-topico { border-bottom: 1px solid var(--linha); padding: 6px 0; }
    .el-topico summary { cursor: pointer; font-weight: 600; font-size: .92rem; padding: 4px 0; }
    .el-topico p { font-size: .86rem !important; }
    .el-ref { color: var(--texto-3) !important; }
    .el-refs { margin: 6px 0 0; padding-left: 18px; font-size: .78rem; color: var(--texto-2); display: grid; gap: 4px; }
    .el-netlist { max-height: 260px; overflow: auto; font: 11px/1.4 var(--mono); background: var(--fundo); border: 1px solid var(--linha); border-radius: 8px; padding: 8px; white-space: pre; color: var(--texto-2); }
    body.el-leitura .el-so-edicao { display: none !important; }
    /* modo preencher */
    .el-preencher .el-rotulo-nome { display: none; }
    .el-preencher .el-term { display: none; }
    .el-pr-camada { pointer-events: none; }
    .el-pr-realce { fill: color-mix(in srgb, #4de2c5 12%, transparent); stroke: #4de2c5; stroke-width: 2; stroke-dasharray: 6 4; animation: el-pr-anda 1s linear infinite; }
    @keyframes el-pr-anda { to { stroke-dashoffset: -20; } }
    .el-pr-marca { fill: #4de2c5; }
    .el-pr-marca-tx { font: 700 14px var(--mono); fill: #0b0d14; }
    @media (max-width: 900px) { .el-osc { height: 140px; } .lab-palco.com-osc .lab-dica { display: none; } }
</style>
@endpush

@section('lab_palco')
    <div class="el-vazio" id="el-vazio" hidden><p>Bancada vazia.<br>Escolha um componente no painel (ele fica preso ao cursor) ou carregue um circuito pronto.</p></div>
    <div class="el-barra">
        <button type="button" class="botao botao-fantasma botao-pequeno el-so-edicao" id="el-modo-sel" title="Selecionar e mover (Esc)">↖ Selecionar</button>
        <button type="button" class="botao botao-fantasma botao-pequeno el-so-edicao" id="el-modo-fio" title="Desenhar fios (W)">╱ Fio</button>
        <button type="button" class="botao botao-pequeno" id="el-play" title="Simular / pausar (P)">❚❚ Pausar</button>
        <button type="button" class="botao botao-fantasma botao-pequeno" id="el-reiniciar" title="Volta a t = 0 (capacitores descarregados)">⟲ t = 0</button>
        <button type="button" class="botao botao-fantasma botao-pequeno" id="el-depurar" title="Diz se o circuito funcionaria como esperado (D)">🔍 Depurar</button>
        <button type="button" class="botao botao-fantasma botao-pequeno" id="el-enquadrar" title="Enquadrar (F)">⤢</button>
        <button type="button" class="botao botao-fantasma botao-pequeno el-so-edicao" id="el-desfazer" title="Desfazer (Ctrl+Z)">↶</button>
        <button type="button" class="botao botao-fantasma botao-pequeno el-so-edicao" id="el-refazer" title="Refazer (Ctrl+Y)">↷</button>
        <span class="el-tempo" id="el-tempo">t = 0 s</span>
        <span class="el-falha" id="el-falha" hidden>Sem solução numérica — use Depurar</span>
    </div>
    <div class="el-osc" id="el-osc" hidden>
        <canvas id="el-osc-tela"></canvas>
        <span class="el-osc-titulo">osciloscópio</span>
        <div class="el-osc-acoes">
            <button type="button" class="botao botao-fantasma botao-pequeno" id="el-osc-limpar" title="Limpar traços">limpar</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" id="el-osc-fechar" title="Esconder" aria-label="Esconder osciloscópio">×</button>
        </div>
    </div>
    <div class="lab-dica">Arraste de um terminal para criar fio · clique na chave para abrir/fechar · roda = zoom · botão do meio, Shift ou Espaço + arrastar = mover a vista · R gira · Del apaga · botão direito = mais opções</div>
@endsection

@section('lab_painel')
    <section class="lab-secao el-pr-secao">
        <button type="button" class="botao botao-pequeno" id="el-preencher">Modo preencher</button>
        <p class="nota">Escreva o nome do componente realçado e calcule a resistência (código de cores) e a tensão ou corrente nele (tolerância de 5%; vale 4k7, 5 mA…). Clique num componente para ser perguntado sobre ele. A simulação pausa e nada do circuito muda.</p>
    </section>
    <nav class="el-abas" aria-label="Seções da bancada">
        <button type="button" class="el-aba" data-aba="montar">Montar</button>
        <button type="button" class="el-aba" data-aba="simular">Simular</button>
        <button type="button" class="el-aba" data-aba="depurar">Depurar</button>
        <button type="button" class="el-aba" data-aba="conteudo">Conteúdo</button>
    </nav>

    <div data-painel="montar">
        <section class="lab-secao">
            <h3>Circuitos prontos</h3>
            <div class="lab-linha">
                <label class="lab-campo" style="margin:0"><select id="el-modelo" aria-label="Modelo de circuito"></select></label>
                <button type="button" class="botao botao-pequeno el-so-edicao" id="el-carregar">Carregar</button>
            </div>
            <p class="pequeno" id="el-modelo-nota"></p>
        </section>
        <section class="lab-secao el-so-edicao">
            <h3>Componentes</h3>
            <div id="el-biblioteca"></div>
        </section>
        <section class="lab-secao">
            <h3>Selecionado</h3>
            <div id="el-sel"></div>
        </section>
    </div>

    <div data-painel="simular" hidden>
        <section class="lab-secao">
            <h3>Simulação</h3>
            <div class="lab-linha" style="margin-bottom:8px">
                <button type="button" class="botao botao-pequeno" id="el-sim-play">❚❚ Pausar</button>
                <button type="button" class="botao botao-fantasma botao-pequeno" id="el-sim-reiniciar">⟲ Reiniciar (t = 0)</button>
            </div>
            <div class="el-grade2">
                <label class="lab-campo">Velocidade
                    <select id="el-vel">
                        <option value="auto">automática</option>
                        <option value="1">tempo real (×1)</option>
                        <option value="0.5">×0,5</option>
                        <option value="0.1">×0,1</option>
                        <option value="0.02">×0,02</option>
                        <option value="0.005">×0,005</option>
                        <option value="0.001">×0,001</option>
                    </select>
                </label>
                <label class="lab-campo">Passo Δt
                    <select id="el-dt">
                        <option value="auto">automático</option>
                        <option value="0.001">1 ms</option>
                        <option value="0.0001">100 µs</option>
                        <option value="0.00001">10 µs</option>
                        <option value="0.000001">1 µs</option>
                    </select>
                </label>
                <label class="lab-campo">Integração
                    <select id="el-metodo">
                        <option value="be">Euler regressivo</option>
                        <option value="trap">Trapezoidal</option>
                    </select>
                </label>
                <label class="lab-campo">Janela do osciloscópio
                    <select id="el-janela">
                        <option value="auto">automática</option>
                        <option value="0.001">1 ms</option>
                        <option value="0.01">10 ms</option>
                        <option value="0.05">50 ms</option>
                        <option value="0.1">100 ms</option>
                        <option value="0.5">0,5 s</option>
                        <option value="1">1 s</option>
                        <option value="2">2 s</option>
                        <option value="5">5 s</option>
                        <option value="10">10 s</option>
                        <option value="30">30 s</option>
                    </select>
                </label>
            </div>
            <label class="el-caixa"><input type="checkbox" id="el-correntes" checked> Animar corrente (sentido convencional)</label>
            <label class="el-caixa"><input type="checkbox" id="el-valores" checked> Mostrar V e I nos componentes</label>
            <label class="el-caixa"><input type="checkbox" id="el-cores-tensao"> Colorir fios pela tensão</label>
            <label class="el-caixa"><input type="checkbox" id="el-mostrar-osc"> Mostrar osciloscópio</label>
        </section>
        <section class="lab-secao">
            <h3>Canais do osciloscópio</h3>
            <ul class="el-canais" id="el-canais"></ul>
        </section>
        <section class="lab-secao">
            <h3>Medições</h3>
            <div id="el-medicoes"></div>
        </section>
        <section class="lab-secao">
            <h3>Exportar</h3>
            <div class="lab-linha">
                <button type="button" class="botao botao-pequeno" id="el-exp-svg">Esquema SVG</button>
                <button type="button" class="botao botao-fantasma botao-pequeno" id="el-exp-png">PNG</button>
                <button type="button" class="botao botao-fantasma botao-pequeno" id="el-exp-net">Netlist SPICE</button>
                <button type="button" class="botao botao-fantasma botao-pequeno" id="el-ver-net">Ver netlist</button>
            </div>
            <pre class="el-netlist" id="el-netlist" hidden></pre>
            <p class="nota">O arquivo do laboratório (.artifice.json) fica no menu ⋯ da barra do topo.</p>
        </section>
    </div>

    <div data-painel="depurar" hidden>
        <section class="lab-secao">
            <h3>Depurador</h3>
            <p>Verifica curtos, malhas abertas, terminais soltos, terra, LEDs sem resistor, potência, polaridade, tensão de capacitores e ligação de medidores.</p>
            <button type="button" class="botao botao-pequeno" id="el-depurar-2" style="margin:6px 0 10px">🔍 Depurar circuito</button>
            <div class="el-veredito" id="el-veredito"></div>
            <ul class="el-diags" id="el-diagnosticos"></ul>
        </section>
    </div>

    <div data-painel="conteudo" hidden>
        <section class="lab-secao">
            <h3>Teoria de circuitos</h3>
            <div id="el-conteudo"></div>
        </section>
    </div>
@endsection
