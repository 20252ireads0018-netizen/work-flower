@extends('plugins.artifice.lab')
@php($musV = max(array_map('filemtime', glob(public_path('plugin-artifice/js/lab/musica*.js')) ?: [time()])))

@push('head')
<style>
    .mus-cena { position: absolute; inset: 0; }
    .mus-notas { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; }
    .mus-nota {
        display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 99px;
        font: 600 .84rem var(--mono); background: var(--fundo-2); border: 1px solid var(--c, var(--linha-forte)); color: var(--texto);
    }
    .mus-nota small { color: var(--texto-3); font-weight: 400; font-size: .7rem; }
    .mus-formula { font: .82rem var(--mono); color: var(--texto-2); letter-spacing: .08em; }
    .mus-campo { display: grid; grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); gap: 6px; margin-top: 8px; }
    .mus-campo button {
        display: grid; gap: 1px; padding: 6px 2px; border-radius: 8px; cursor: pointer; text-align: center;
        background: var(--fundo-2); border: 1px solid var(--linha-forte); color: var(--texto); font: 600 .86rem var(--sans);
    }
    .mus-campo button small { font: .68rem var(--mono); color: var(--texto-3); }
    .mus-campo button:hover { border-color: var(--acento); }
    .mus-diagrama { display: flex; justify-content: center; margin-top: 8px; }
    .mus-diagrama svg { max-width: 170px; }
    .mus-volume, .mus-mix input[type=range] { width: 100%; accent-color: var(--acento); }
    .mus-instrs { display: flex; flex-wrap: wrap; gap: 6px; }
    .mus-instrs .lab-chip { font-size: .78rem; padding: 4px 9px; }
    .mus-instrs .lab-chip.fora { opacity: .45; text-decoration: line-through; }

    /* painel inferior: partitura + sequenciador */
    .mus-dock {
        position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; display: flex; flex-direction: column;
        background: rgba(10, 11, 17, .96); border-top: 1px solid var(--linha); backdrop-filter: blur(6px); height: 52%;
    }
    .lab-palco[data-vista=cena] .mus-dock { height: auto; }
    .lab-palco[data-vista=cena] .mus-aba { display: none !important; }
    .lab-palco[data-vista=partitura] .mus-dock { height: 100%; }
    .mus-dock-topo { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 7px 12px; border-bottom: 1px solid var(--linha); }
    .mus-dock-topo .sep { width: 1px; height: 22px; background: var(--linha-forte); }
    .mus-dock-topo label { font-size: .76rem; color: var(--texto-3); display: inline-flex; align-items: center; gap: 5px; }
    .mus-dock-topo input[type=number] { width: 52px; background: var(--fundo-2); border: 1px solid var(--linha-forte); border-radius: 7px; color: var(--texto); padding: 3px 6px; font: .8rem var(--mono); }
    .mus-abas { display: flex; gap: 4px; }
    .mus-abas button, .mus-vistas button {
        background: none; border: 1px solid transparent; color: var(--texto-2); border-radius: 7px; padding: 4px 9px; cursor: pointer; font: .8rem var(--sans);
    }
    .mus-abas button.ativo, .mus-vistas button.ativo { border-color: var(--acento); color: var(--texto); background: var(--suave); }
    .mus-vistas { display: flex; gap: 2px; margin-left: auto; }
    .mus-gravar.ativo { background: #d0343f; border-color: #d0343f; color: #fff; }
    .mus-aba { flex: 1; min-height: 0; display: flex; flex-direction: column; }
    .mus-aba[hidden] { display: none; }
    .mus-paleta { display: flex; flex-wrap: wrap; gap: 8px; padding: 6px 12px; border-bottom: 1px solid var(--linha); align-items: center; }
    .mp-g { display: flex; gap: 3px; align-items: center; padding-right: 8px; border-right: 1px solid var(--linha); }
    .mp-g:last-child { border-right: 0; }
    .mp-g[hidden] { display: none; }
    .mp-b {
        display: inline-grid; place-items: center; min-width: 30px; height: 32px; padding: 0 5px; border-radius: 7px; cursor: pointer;
        background: var(--fundo-2); border: 1px solid var(--linha-forte); color: var(--texto);
    }
    .mp-b:hover { border-color: var(--texto-3); }
    .mp-b.ativo { border-color: var(--acento); background: var(--suave); color: #fff; }
    .mp-t { font: 600 1.05rem var(--serif); line-height: 1; }
    .mp-p { font: .72rem var(--sans); }
    .mp-g select { background: var(--fundo-2); border: 1px solid var(--linha-forte); color: var(--texto); border-radius: 7px; height: 32px; font: .78rem var(--sans); }
    .mp-zoom { font-size: .74rem; color: var(--texto-3); min-width: 38px; text-align: center; }
    .mus-partitura { flex: 1; overflow: auto; background: #f6f3ea; outline: none; position: relative; }
    .mus-partitura:focus-visible { box-shadow: inset 0 0 0 2px var(--acento); }
    .mus-svg { display: block; user-select: none; cursor: crosshair; }
    .mus-ajuda-teclas { font-size: .72rem; color: var(--texto-3); padding: 4px 12px 6px; border-top: 1px solid var(--linha); }
    .mus-ajuda-teclas kbd { font: .7rem var(--mono); background: var(--fundo-2); border: 1px solid var(--linha-forte); border-radius: 4px; padding: 0 4px; color: var(--texto-2); }
    .lab-leitura .mus-so-edicao { display: none !important; }

    .mus-seq-topo { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 12px 0; }
    .mus-seq-topo input[type=number], .mus-seq-topo select {
        width: 74px; background: var(--fundo-2); border: 1px solid var(--linha-forte); border-radius: 8px;
        color: var(--texto); padding: 5px 8px; font: .85rem var(--mono);
    }
    .mus-seq-topo select { width: auto; }
    .mus-seq-topo label { font-size: .78rem; color: var(--texto-3); display: flex; align-items: center; gap: 6px; }
    .mus-seq-corpo { overflow: auto; padding: 0 12px 12px; }
    .mus-grade { display: grid; grid-template-columns: 64px repeat(16, minmax(14px, 1fr)); gap: 3px; margin-top: 10px; min-width: 420px; }
    .mus-grade .rot { font: .72rem var(--mono); color: var(--texto-2); display: flex; align-items: center; justify-content: flex-end; padding-right: 6px; white-space: nowrap; }
    .mus-grade .sep { grid-column: 1 / -1; height: 4px; }
    .mus-cel { height: 20px; border-radius: 4px; border: 1px solid var(--linha-forte); background: var(--fundo-2); cursor: pointer; padding: 0; }
    .mus-cel.tempo { background: #141826; }
    .mus-cel.on { background: var(--c, var(--acento)); border-color: var(--c, var(--acento)); }
    .mus-cel.agora { outline: 2px solid #fff; outline-offset: -1px; }
    .mus-palco-dica { bottom: auto; top: 14px; max-width: 46%; }

    /* nota tocada nos instrumentos 3D */
    .mus-hud {
        position: absolute; top: 12px; right: 12px; z-index: 2; display: flex; gap: 10px; align-items: center;
        background: color-mix(in srgb, var(--fundo) 88%, transparent); border: 1px solid var(--linha); border-radius: 10px; padding: 6px 12px 6px 6px;
        pointer-events: none; transition: opacity .3s;
    }
    .mus-hud[hidden] { display: none; }
    .mus-hud .pauta { background: #f6f3ea; border-radius: 7px; line-height: 0; }
    .mus-hud strong { display: block; font: 600 1.2rem var(--mono); }
    .mus-hud span { display: block; font-size: .78rem; color: var(--texto-2); max-width: 260px; }
    .mus-mix { display: grid; gap: 8px; }
    .mus-mix-linha { display: grid; grid-template-columns: 1fr auto auto; gap: 4px 6px; align-items: center; padding: 6px 8px; border: 1px solid var(--linha); border-radius: 8px; }
    .mus-mix-linha.ativa { border-color: var(--acento); }
    .mus-mix-linha .nome { font-size: .84rem; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mus-mix-linha .rng { grid-column: 1 / -1; display: grid; grid-template-columns: 34px 1fr 30px 1fr; gap: 6px; align-items: center; font: .7rem var(--mono); color: var(--texto-3); }
    .mus-ms { min-width: 26px; height: 24px; border-radius: 6px; border: 1px solid var(--linha-forte); background: var(--fundo-2); color: var(--texto-2); font: 600 .72rem var(--mono); cursor: pointer; }
    .mus-ms.ativo[data-k=mudo] { background: #8a2a33; color: #fff; border-color: #8a2a33; }
    .mus-ms.ativo[data-k=solo] { background: #b7791f; color: #fff; border-color: #b7791f; }
    .mus-teoria p { font-size: .84rem; }
    .mus-ref { font-size: .74rem; color: var(--texto-3); margin-top: 8px; }
</style>
@endpush

@section('lab_palco')
    {{-- sem textos de instrução por cima da cena nem embaixo da partitura (atalhos continuam valendo) --}}
    <style>#mus-dica, .mus-ajuda-teclas { display: none !important; }</style>
    <div class="mus-cena" id="mus-cena" data-v="{{ $musV }}"
         @auth data-teclas="{{ json_encode((object) ($teclas ?? [])) }}" data-teclas-salvar="{{ route('plugins.artifice.teclas') }}" @endauth></div>
    <div class="lab-dica mus-palco-dica" id="mus-dica">
        Clique nos instrumentos para tocar; segure e deslize para passar pelas notas (sopros e cordas de arco deslizam a altura sem degraus) · teclado do computador toca o instrumento em foco (A W S E D F…, Z/X oitava; botão direito › <em>Teclas do computador</em> para trocar o mapa) · arraste para girar, Shift+arraste ou botão do meio move a vista · roda: zoom · botão direito: menu
    </div>
    <div class="mus-hud" id="mus-hud" hidden>
        <div class="pauta" id="mus-hud-pauta"></div>
        <div><strong id="mus-hud-nome"></strong><span id="mus-hud-info"></span></div>
    </div>
    <section class="mus-dock" id="mus-seq">
        <div class="mus-dock-topo">
            <div class="mus-abas" role="tablist">
                <button type="button" class="ativo" data-aba="partitura">Partitura</button>
                <button type="button" data-aba="seq">Sequenciador</button>
            </div>
            <span class="sep"></span>
            <button class="botao botao-pequeno" id="mus-comp-play" type="button" title="Tocar / parar (espaço com a partitura em foco)">▶ Tocar</button>
            <button class="botao botao-fantasma botao-pequeno" id="mus-comp-inicio" type="button" title="Tocar do início">⏮</button>
            <label title="Repetir um trecho"><input type="checkbox" id="mus-loop"> Loop</label>
            <label>de <input type="number" id="mus-loop-a" min="1" value="1"></label>
            <label>até <input type="number" id="mus-loop-b" min="1" value="4"></label>
            <label><input type="checkbox" id="mus-metro"> Metrônomo</label>
            <button class="botao botao-fantasma botao-pequeno mus-gravar mus-so-edicao" id="mus-gravar" type="button" title="Grava tudo o que você tocar, em todos os instrumentos: cada um vai para a sua pauta (criada se faltar), com a duração de cada nota, pausas e ligaduras">● Gravar</button>
            <button class="botao botao-fantasma botao-pequeno mus-gravar mus-so-edicao" id="mus-gravar-vivo" type="button" title="Ao vivo: conta um compasso com metrônomo e grava o ritmo que você tocar (alinhado à semicolcheia) na pauta ativa, a partir do compasso selecionado">● Ao vivo</button>
            <button class="botao botao-fantasma botao-pequeno" id="mus-live" type="button" title="Live Touch: o teclado inteiro do computador vira o instrumento escolhido, das notas graves (esquerda, fileiras de baixo) às agudas (direita, fileiras de cima)">🎹 Live Touch</button>
            <div class="mus-vistas" role="group" aria-label="Tamanho do painel">
                <button type="button" data-vista="cena" title="Só a cena 3D">Cena</button>
                <button type="button" data-vista="dividido" class="ativo" title="Cena e partitura">Dividido</button>
                <button type="button" data-vista="partitura" title="Só a partitura">Partitura</button>
            </div>
        </div>
        <div class="mus-aba" data-aba="partitura">
            <div class="mus-paleta" id="mus-paleta"></div>
            <div class="mus-partitura" id="mus-partitura" aria-label="Editor de partitura"></div>
            <div class="mus-ajuda-teclas mus-so-edicao">
                Clique na pauta para inserir · <kbd>A</kbd>–<kbd>G</kbd> nota (na bateria: <kbd>A</kbd> bumbo <kbd>S</kbd> caixa <kbd>D</kbd><kbd>F</kbd> tons <kbd>G</kbd> surdo <kbd>H</kbd><kbd>J</kbd> chimbal <kbd>K</kbd> prato <kbd>L</kbd> condução) · <kbd>Shift</kbd>+letra/clique: acorde · <kbd>1</kbd>–<kbd>5</kbd> figura · <kbd>.</kbd> ponto · <kbd>0</kbd> pausa ·
                <kbd>+</kbd> <kbd>-</kbd> <kbd>=</kbd> ♯ ♭ ♮ · <kbd>↑</kbd><kbd>↓</kbd> semitom (Ctrl: oitava) · <kbd>←</kbd><kbd>→</kbd> navegar · <kbd>Alt</kbd>+<kbd>↑</kbd><kbd>↓</kbd> pauta · <kbd>Alt</kbd>+<kbd>←</kbd><kbd>→</kbd> mover a nota · arraste a nota para mudar altura ou lugar ·
                <kbd>L</kbd> ligadura · <kbd>Y</kbd> letra · <kbd>Del</kbd> · <kbd>Ctrl</kbd>+clique seleciona compassos · <kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>V</kbd> copia e cola a nota (ou os compassos marcados) · <kbd>Alt</kbd>+<kbd>1</kbd>–<kbd>8</kbd> põe a próxima nota no intervalo acima (3 = 3ª, 8 = oitava; no modo acorde, empilha) ·
                Seleção em massa: <kbd>Alt</kbd>+clique nas notas, <kbd>Shift</kbd>+arrastar um retângulo ou <kbd>Ctrl</kbd>+<kbd>A</kbd>; aí <kbd>↑</kbd><kbd>↓</kbd> transpõem, <kbd>Alt</kbd>+<kbd>←</kbd><kbd>→</kbd> movem, <kbd>Del</kbd> apaga, <kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>X</kbd>/<kbd>V</kbd> copia, recorta e cola, arrastar muda a altura de todas · <kbd>Ctrl</kbd>+<kbd>Z</kbd>/<kbd>Y</kbd> · <kbd>Ctrl</kbd>+roda: zoom
            </div>
        </div>
        <div class="mus-aba" data-aba="seq" hidden>
            <div class="mus-seq-topo">
                <strong style="font-family:var(--serif)">16 passos</strong>
                <label>BPM <input type="number" id="mus-bpm" min="40" max="240" value="100"></label>
                <label>Timbre
                    <select id="mus-timbre">
                        <option value="piano">Piano</option>
                        <option value="violao">Violão</option>
                    </select>
                </label>
                <button class="botao botao-pequeno" id="mus-play" type="button">▶ Tocar</button>
                <button class="botao botao-fantasma botao-pequeno" id="mus-limpar" type="button">Limpar</button>
                <button class="botao botao-fantasma botao-pequeno mus-so-edicao" id="mus-seq-partitura" type="button" title="Escreve o padrão (bateria e melodia) no compasso selecionado da partitura">→ Partitura</button>
            </div>
            <div class="mus-seq-corpo">
                <div class="mus-grade" id="mus-grade"></div>
            </div>
        </div>
    </section>
@endsection

@section('lab_painel')
    <div class="lab-secao">
        <h3>Instrumentos 3D</h3>
        <div class="mus-instrs" id="mus-instrumento"></div>
        <p class="nota" id="mus-foco-info" style="margin-top:8px"></p>
        <div class="lab-linha" style="margin-top:8px">
            <label class="lab-campo">Mostrar no teclado/violão
                <select id="mus-mostrar">
                    <option value="escala">Escala</option>
                    <option value="acorde">Acorde</option>
                    <option value="nada">Nada</option>
                </select>
            </label>
            <label class="lab-campo">Nomes
                <select id="mus-nomes">
                    <option value="cifra">C D E…</option>
                    <option value="solfejo">Dó Ré Mi…</option>
                </select>
            </label>
        </div>
        <label class="lab-campo">Volume geral
            <input type="range" class="mus-volume" id="mus-volume" min="0" max="100" value="70">
        </label>
        <button class="botao botao-pequeno" id="mus-preencher" type="button" style="margin-top:8px">Modo preencher</button>
        <p class="nota">Escreva o nome da nota realçada (C, Dó ou do; C♯ = D♭) e das partes dos instrumentos, e veja sua porcentagem de acerto. Durante a rodada, clique numa tecla, casa ou parte para ser perguntado sobre ela. Nada do projeto muda.</p>
    </div>

    <div class="lab-secao">
        <h3>Composição</h3>
        <label class="lab-campo">Título <input id="mus-titulo" maxlength="120" placeholder="Sem título"></label>
        <div class="lab-linha">
            <label class="lab-campo">Andamento (BPM) <input type="number" id="mus-c-bpm" min="30" max="260" value="100"></label>
            <label class="lab-campo">Fórmula
                <select id="mus-c-formula">
                    <option>2/4</option><option>3/4</option><option selected>4/4</option><option>5/4</option><option>2/2</option>
                    <option>3/8</option><option>6/8</option><option>9/8</option><option>12/8</option>
                </select>
            </label>
        </div>
        <div class="lab-linha">
            <label class="lab-campo" style="flex:2">Armadura <select id="mus-c-armadura"></select></label>
            <label class="lab-campo">Modo
                <select id="mus-c-modo"><option value="maior">Maior</option><option value="menor">Menor</option></select>
            </label>
        </div>
        <div class="lab-linha mus-so-edicao">
            <label class="lab-campo" style="flex:2">Instrumento <select id="mus-c-inst"></select></label>
            <button class="botao botao-pequeno" id="mus-c-add" type="button" style="align-self:end">+ Pauta</button>
        </div>
        <div class="lab-linha mus-so-edicao">
            <button class="botao botao-fantasma botao-pequeno" id="mus-c-transp-menos" type="button" title="Transpor tudo meio tom abaixo (armadura junto)">Transpor −½</button>
            <button class="botao botao-fantasma botao-pequeno" id="mus-c-transp-mais" type="button" title="Transpor tudo meio tom acima (armadura junto)">Transpor +½</button>
            <button class="botao botao-fantasma botao-pequeno" id="mus-c-comp" type="button">+ Compasso</button>
        </div>
        <p class="nota" id="mus-c-info"></p>
    </div>

    <div class="lab-secao">
        <h3>Mixer</h3>
        <div class="mus-mix" id="mus-mix"></div>
    </div>

    <div class="lab-secao">
        <h3>Escala</h3>
        <div class="lab-linha">
            <label class="lab-campo">Tônica <select id="mus-tonica"></select></label>
            <label class="lab-campo" style="flex:2">Escala <select id="mus-escala"></select></label>
        </div>
        <div class="mus-notas" id="mus-escala-notas"></div>
        <p class="mus-formula" id="mus-formula"></p>
        <button class="botao botao-fantasma botao-pequeno" id="mus-tocar-escala" type="button">▶ Tocar a escala</button>
        <div id="mus-campo-bloco">
            <p style="margin-top:12px"><strong>Campo harmônico</strong> <span class="nota">(clique para ouvir)</span></p>
            <div class="mus-campo" id="mus-campo"></div>
        </div>
    </div>

    <div class="lab-secao">
        <h3>Acorde</h3>
        <div class="lab-linha">
            <label class="lab-campo">Tônica <select id="mus-ac-tonica"></select></label>
            <label class="lab-campo" style="flex:2">Tipo <select id="mus-ac-tipo"></select></label>
        </div>
        <p><strong id="mus-ac-cifra" class="mono acento" style="font-size:1.3rem"></strong></p>
        <div class="mus-notas" id="mus-ac-notas"></div>
        <div class="lab-linha">
            <button class="botao botao-fantasma botao-pequeno" id="mus-ac-bloco" type="button">▶ Bloco</button>
            <button class="botao botao-fantasma botao-pequeno" id="mus-ac-arpejo" type="button">▶ Arpejo</button>
        </div>
        <div class="mus-diagrama" id="mus-diagrama"></div>
        <p class="nota" id="mus-digitacao" style="text-align:center"></p>
    </div>

    <div class="lab-secao mus-teoria">
        <h3>Teoria em poucas linhas</h3>
        <p><strong>Altura e frequência.</strong> No temperamento igual a oitava se divide em 12 semitons iguais: f = 440 · 2<sup>(n−69)/12</sup> Hz, com A4 = 440 Hz (n = número MIDI). Subir uma oitava dobra a frequência.</p>
        <p><strong>Pauta e claves.</strong> A clave fixa o nome de uma linha: a de sol marca G4 na 2ª linha, a de fá marca F3 na 4ª e a de dó (3ª linha) marca C4 no centro — por isso a viola a usa. Notas fora das cinco linhas pedem linhas suplementares.</p>
        <p><strong>Figuras e compasso.</strong> Cada figura vale metade da anterior (semibreve, mínima, semínima, colcheia, semicolcheia); o ponto soma metade. A fórmula diz quantas unidades cabem no compasso: em 6/8 contam-se dois tempos de semínima pontuada (compasso composto).</p>
        <p><strong>Armadura e graus.</strong> A armadura vale para a peça toda; o acidente ocorrente vale até o fim do compasso. Os graus da escala (I tônica, IV subdominante, V dominante, VII sensível) organizam a harmonia tonal.</p>
        <p><strong>Instrumentos transpositores.</strong> O clarinete e o trompete em Si♭ leem C e soam B♭; o sax alto em Mi♭ lê C e soa E♭. A partitura mostra a nota escrita; a ficha mostra o som real.</p>
        <p class="mus-ref">Para aprofundar: MED, Bohumil. <em>Teoria da Música</em>. Brasília: Musimed. · PRIOLLI, Maria Luisa de Mattos. <em>Princípios Básicos da Música para a Juventude</em>. Rio de Janeiro: Casa Oliveira. · SCHOENBERG, Arnold. <em>Harmonia</em>. São Paulo: Editora UNESP.</p>
    </div>

    <div class="lab-secao">
        <h3>Partituras e guia</h3>
        <p>Importe uma partitura (.musicxml ou .mid) ou use a aberta, e siga o guia nota por nota.</p>
        <div class="lab-linha">
            <select id="mus-imp-inst" class="campo-pequeno"><option value="auto">Instrumento: automático</option>@foreach (['piano'=>'Piano','saxAlto'=>'Sax alto','violino'=>'Violino','flautaDoce'=>'Flauta doce','violao'=>'Violão','trompete'=>'Trompete','baixo'=>'Baixo'] as $k => $n)<option value="{{ $k }}">{{ $n }}</option>@endforeach</select>
            <button class="botao botao-fantasma botao-pequeno" id="mus-imp-btn" type="button">Importar partitura</button>
            <input type="file" id="mus-imp-arq" accept=".musicxml,.xml,.mid,.midi,.mxl" hidden>
        </div>
        <div class="lab-linha" style="margin-top:8px">
            <select id="mus-guia-pauta" class="campo-pequeno"><option value="0">Pauta 1</option></select>
            <select id="mus-guia-modo" class="campo-pequeno"><option value="esperar">Esperar eu tocar</option><option value="tempo">No tempo</option></select>
            <label><input type="checkbox" id="mus-guia-falar"> Falar as notas</label>
            <button class="botao botao-pequeno" id="mus-guia-ir" type="button">▶ Guia</button>
        </div>
    </div>

    <div class="lab-secao">
        <h3>Exportar</h3>
        <p>Composição (todas as pautas, com o mixer):</p>
        <div class="lab-linha">
            <button class="botao botao-fantasma botao-pequeno" id="mus-exp-midi" type="button">.mid</button>
            <button class="botao botao-fantasma botao-pequeno" id="mus-exp-cwav" type="button">.wav</button>
            <button class="botao botao-fantasma botao-pequeno" id="mus-exp-xml" type="button">.musicxml</button>
        </div>
        <p style="margin-top:8px">Sequenciador e escolhas do laboratório:</p>
        <div class="lab-linha">
            <button class="botao botao-fantasma botao-pequeno" id="mus-exp-json" type="button">.json</button>
            <button class="botao botao-fantasma botao-pequeno" id="mus-exp-wav" type="button">.wav (2 voltas)</button>
        </div>
    </div>
@endsection
