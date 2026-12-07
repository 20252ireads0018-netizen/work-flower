@extends('plugins.artifice.lab')

@push('head')
<style>
    .camada { display: grid; grid-template-columns: 1fr 110px; align-items: center; gap: 8px; padding: 4px 0; font-size: .9rem; }
    .camada .caixa { display: flex; align-items: center; gap: 8px; }
    .camada input[type=range], #vel-fluxo { accent-color: var(--acento); width: 100%; }
    #lista-estruturas { max-height: 300px; overflow-y: auto; }
    #lista-estruturas li, #lista-pinos li { cursor: pointer; }
    #lista-estruturas li.sub { font-size: .86rem; color: var(--texto-2); }
    #lista-estruturas li.sub.ativo { color: var(--texto); }
    #lista-estruturas .ponto, #lista-pinos .ponto { width: 9px; height: 9px; border-radius: 50%; flex: none; }
    #ficha h3 { color: var(--acento); font-size: 1.2rem; margin-bottom: 2px; }
    #ficha .latim { font-style: italic; color: var(--texto-2); margin: 0 0 4px; }
    #ficha .migalha { margin: 0 0 2px; }
    #ficha .migalha a { color: var(--acento); }
    #ficha .subtitulo-pessoal { font-family: var(--serif); color: var(--texto); margin: 2px 0 6px; }
    #ficha .ficha-dl { display: grid; grid-template-columns: 92px 1fr; gap: 4px 10px; margin: 10px 0; font-size: .88rem; }
    #ficha .ficha-dl dt { color: var(--texto-3); font-family: var(--mono); font-size: .72rem; text-transform: uppercase; letter-spacing: .04em; padding-top: 2px; }
    #ficha .ficha-dl dd { margin: 0; color: var(--texto-2); }
    #ficha .ficha-dl.pessoal { border-top: 1px dashed var(--linha); padding-top: 8px; }
    #ficha .ficha-dl.pessoal dd { color: var(--texto); }
    #ficha .clinica { border-left: 2px solid var(--acento); padding-left: 10px; font-size: .9rem; }
    #ficha .clinica strong { color: var(--texto); }
    #ficha .extra { border-left: 2px solid var(--linha-forte); padding-left: 10px; font-size: .86rem; color: var(--texto-2); }
    #ficha .partes { margin-bottom: 8px; }
    #ficha .partes .lab-chip { font-size: .78rem; }
    #ficha .ref { color: var(--texto-3); font-size: .74rem; }
    .vistas { position: absolute; top: 12px; right: 12px; display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; max-width: 60%; }
    #quiz-area { position: absolute; top: 12px; left: 12px; padding: 10px 14px; border-radius: 12px; background: rgba(7, 8, 12, .88); border: 1px solid var(--acento); }
    #quiz-pergunta { font-family: var(--serif); font-size: 1.15rem; margin: 0; }
    #trajeto { position: absolute; left: 12px; right: 12px; bottom: 14px; max-width: 560px; padding: 12px 14px; border-radius: 12px; background: rgba(7, 8, 12, .9); border: 1px solid #f2c94c; }
    #trajeto h4 { margin: 0 0 2px; font-size: .95rem; color: #f2c94c; }
    #trajeto p { margin: 4px 0 8px; }
    .trajeto-mapa { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0 2px; }
    .trajeto-mapa span { font-size: .7rem; padding: 2px 7px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, .15); color: var(--texto-3); transition: background .3s, color .3s; }
    .trajeto-mapa span.feito { color: var(--texto-2); }
    .trajeto-mapa span.agora { color: #111; font-weight: 700; border-color: transparent; animation: trajeto-pulso 1s ease-in-out infinite alternate; }
    .trajeto-mapa span.agora.ven { background: #5b8cff; } .trajeto-mapa span.agora.oxi { background: #ff5a5a; }
    @keyframes trajeto-pulso { from { filter: brightness(.85); } to { filter: brightness(1.25); } }
    .trajeto-barra { height: 3px; border-radius: 2px; background: rgba(255, 255, 255, .1); overflow: hidden; margin-bottom: 8px; }
    .trajeto-barra i { display: block; height: 100%; width: 0; background: #f2c94c; }
    .trajeto-acao { position: absolute; transform: translate(-50%, -320%); pointer-events: none; padding: 3px 10px; border-radius: 999px; font-size: .78rem; font-weight: 600;
        white-space: nowrap; color: #fff; background: rgba(7, 8, 12, .85); border: 1px solid #f2c94c; animation: trajeto-pulso .8s ease-in-out infinite alternate; }
    @media (prefers-reduced-motion: reduce) { .trajeto-mapa span.agora, .trajeto-acao { animation: none; } }
    .pinos-rotulos { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
    .pino-rotulo { position: absolute; transform: translate(-50%, -150%); padding: 2px 8px; font-size: .74rem; white-space: nowrap; border-radius: 6px;
        background: color-mix(in srgb, var(--fundo) 88%, transparent); border: 1px solid #ffd166; color: var(--texto); max-width: 200px; overflow: hidden; text-overflow: ellipsis; }
    .modo-mover canvas { cursor: crosshair; }
    .em-trajeto .lab-dica { display: none; }
    .legenda-vasos { display: flex; gap: 12px; flex-wrap: wrap; font-size: .8rem; color: var(--texto-2); margin: 6px 0 8px; }
    .legenda-vasos i { display: inline-block; width: 18px; height: 6px; border-radius: 3px; margin-right: 5px; vertical-align: middle; }
    .medicina-leitura .so-edicao { display: none; }
</style>
@endpush

@section('lab_palco')
    <div class="vistas">
        <button class="lab-chip" data-vista="frente" type="button">Frente</button>
        <button class="lab-chip" data-vista="costas" type="button">Costas</button>
        <button class="lab-chip" data-vista="direita" type="button">Lado direito</button>
        <button class="lab-chip" data-vista="esquerda" type="button">Lado esquerdo</button>
        <button class="lab-chip" id="bt-vista" type="button">Corpo inteiro</button>
    </div>
    <div id="quiz-area" hidden>
        <p id="quiz-pergunta"></p>
        <span class="mono pequeno" id="quiz-placar"></span>
    </div>
    <div id="trajeto" hidden>
        <h4 id="trajeto-titulo"></h4>
        <span class="mono pequeno" id="trajeto-passo"></span>
        <div class="trajeto-mapa" id="trajeto-mapa" aria-label="Etapas do ciclo"></div>
        <p id="trajeto-texto"></p>
        <div class="trajeto-barra" aria-hidden="true"><i id="trajeto-progresso"></i></div>
        <div class="lab-linha">
            <button class="lab-chip" id="trajeto-ant" type="button">◀ Anterior</button>
            <button class="lab-chip" id="trajeto-pausa" type="button">Pausar</button>
            <button class="lab-chip" id="trajeto-prox" type="button">Próximo ▶</button>
            <button class="lab-chip" id="trajeto-fechar" type="button">Fechar</button>
        </div>
    </div>
    <div class="lab-dica">Arraste para girar · Shift+arrastar ou botão do meio para mover a vista · roda para aproximar · clique: ficha · botão direito: menu (detalhar, colorir, isolar, pinos…)</div>
@endsection

@section('lab_painel')
    <div class="lab-secao">
        <h3>Ficha da estrutura</h3>
        <div id="ficha"></div>
        <div class="lab-linha">
            <button class="lab-chip" id="bt-focar" type="button" disabled>Focar</button>
            <button class="lab-chip" id="bt-isolar" type="button" disabled>Isolar</button>
            <button class="lab-chip so-edicao" id="bt-detalhar" type="button" disabled>Detalhar…</button>
        </div>
    </div>

    <div class="lab-secao">
        <h3>Corpo</h3>
        <label class="lab-campo">Espécie
            <select id="especie"></select>
        </label>
        <div id="var-humano">
            <label class="lab-campo" style="margin-top:8px">Modelo
                <select id="corpo-tipo">
                    <option value="homem">Homem adulto</option>
                    <option value="mulher">Mulher adulta</option>
                    <option value="crianca">Criança (cerca de 8 anos)</option>
                </select>
            </label>
            <label class="lab-campo" style="margin-top:8px">Altura: <span id="corpo-altura-v" class="mono">175 cm</span>
                <input type="range" id="corpo-altura" min="90" max="210" value="175" aria-label="Altura do modelo">
            </label>
        </div>
        <p class="pequeno" id="especie-resumo" style="margin-top:8px"></p>
    </div>

    <div class="lab-secao">
        <h3>Camadas</h3>
        <div id="camadas"></div>
        <label class="lab-campo" style="margin-top:8px">Sistema
            <select id="filtro-sistema"><option value="">Todos os sistemas</option></select>
        </label>
    </div>

    <div class="lab-secao">
        <h3>Circulação</h3>
        <div class="legenda-vasos">
            <span><i style="background:#d8323f"></i>rico em O₂</span>
            <span><i style="background:#3a6fd6"></i>pobre em O₂</span>
            <span><i style="background:#9a62c9"></i>capilares</span>
        </div>
        <p class="pequeno">Nas artérias pulmonares o sangue é venoso (azul) e nas veias pulmonares é arterial (vermelho).</p>
        <div class="lab-linha">
            <button class="lab-chip" id="bt-fluxo" type="button">Ligar fluxo sanguíneo</button>
        </div>
        <label class="lab-campo">Velocidade
            <input type="range" id="vel-fluxo" min="25" max="250" value="100">
        </label>
        <label class="lab-campo">Trajeto
            <select id="rota">
                <option value="completo">Ciclo completo</option>
                <option value="pulmonar">Pequena circulação (pulmonar)</option>
                <option value="sistemica">Grande circulação (sistêmica)</option>
            </select>
        </label>
        <button class="botao botao-pequeno" id="bt-trajeto" type="button">Seguir o trajeto do sangue</button>
    </div>

    <div class="lab-secao">
        <h3>Estruturas</h3>
        <label class="lab-campo"><input id="busca" placeholder="Procurar: fígado, fêmur, aorta, escafoide…" autocomplete="off"></label>
        <ul class="lab-lista" id="lista-estruturas"></ul>
        <p class="nota mono" id="total-notas"></p>
    </div>

    <div class="lab-secao">
        <h3>Pinos</h3>
        <p class="nota" id="pinos-vazio">Botão direito sobre o corpo → "Marcar com pino aqui" para criar um marcador com título e texto.</p>
        <ul class="lab-lista" id="lista-pinos"></ul>
    </div>

    <div class="lab-secao">
        <h3>Modo preencher</h3>
        <p>Dez estruturas sorteadas das camadas visíveis. A estrutura fica em destaque e você escreve o nome (português, sinônimo ou latim), o sistema e um dado: região do osso, ação do músculo, função do órgão ou, no vaso, artéria/veia e de onde vem ou para onde vai. Clique em outra estrutura para perguntar sobre ela.</p>
        <button class="botao botao-pequeno" id="bt-preencher" type="button">Modo preencher</button>
    </div>

    <div class="lab-secao">
        <h3>Quiz de localização</h3>
        <p>Dez estruturas sorteadas. Clique no lugar certo do corpo; vale uma segunda tentativa.</p>
        <button class="botao botao-pequeno" id="bt-quiz" type="button">Começar quiz</button>
    </div>

    <div class="lab-secao">
        <h3>Exportar</h3>
        <div class="lab-linha">
            <button class="lab-chip" id="bt-png" type="button">Imagem (PNG)</button>
            <button class="lab-chip" id="bt-notas" type="button">Anotações (.md)</button>
        </div>
        <p class="nota">Modelo didático: formas e proporções aproximadas (adulto de ~1,75 m, cerca de 7,5 cabeças), não em escala anatômica exata. Conteúdo baseado em Moore, Netter, Sobotta, Gray's e Tortora.</p>
    </div>
@endsection
