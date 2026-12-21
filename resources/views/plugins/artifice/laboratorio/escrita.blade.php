@extends('plugins.artifice.lab')

@push('head')
<style>
    /* ---------- área para escritores: mesa, folha, imagens no texto, inspiração orbitando ---------- */
    .esc-palco { --lh: 33px; }
    .esc-palco[data-fundo="escuro"] { background: var(--fundo); }
    .esc-palco[data-fundo="madeira"] { background: repeating-linear-gradient(92deg, #3a2716 0 14px, #432d1a 14px 31px, #36240f 31px 40px, #3f2a17 40px 62px), #3a2716; }
    .esc-palco[data-fundo="feltro"] { background: radial-gradient(circle at 50% 40%, #234536, #13261d 75%); }
    .esc-palco[data-fundo="estrelas"] { background: radial-gradient(1px 1px at 12% 22%, #fff8 50%, transparent), radial-gradient(1px 1px at 78% 12%, #fff6 50%, transparent), radial-gradient(1.5px 1.5px at 33% 68%, #fff5 50%, transparent), radial-gradient(1px 1px at 88% 74%, #fff7 50%, transparent), radial-gradient(1px 1px at 55% 35%, #fff4 50%, transparent), radial-gradient(1px 1px at 8% 86%, #fff6 50%, transparent), radial-gradient(ellipse at 50% 120%, #1c2340, #07080f 70%); background-size: 260px 260px, 310px 310px, 230px 230px, 290px 290px, 370px 370px, 340px 340px, 100% 100%; }
    .esc-palco[data-fundo="claro"] { background: #cfcac0; }

    .esc-mesa { position: absolute; inset: 0; overflow-y: auto; overflow-x: auto; padding: 70px 24px 70px; }
    .esc-palco.maquina .esc-mesa { padding-bottom: 50vh; }
    .esc-orbita { position: absolute; inset: 0; z-index: 1; pointer-events: none; overflow: hidden; }
    .esc-insp { position: absolute; left: 0; top: 0; border-radius: 12px; object-fit: cover; pointer-events: auto; cursor: zoom-in;
        box-shadow: 0 10px 30px #0009, 0 0 0 1px #ffffff1a; will-change: transform; user-select: none; -webkit-user-drag: none; transition: box-shadow .2s; }
    .esc-insp:hover { box-shadow: 0 14px 40px #000b, 0 0 0 2px var(--acento); }

    .esc-folha { position: relative; z-index: 2; margin: 0 auto; max-width: 100%; width: var(--largura, 720px); min-height: calc(100% - 20px);
        padding: 64px 72px 96px; border-radius: 6px; box-shadow: 0 18px 50px #0008, 0 0 0 1px #0000001f; transition: width .25s, background .3s, color .3s; }
    .esc-folha[data-papel="noite"] { background: #14161d; color: #e6e7eb; box-shadow: 0 18px 50px #0009, 0 0 0 1px var(--linha); }
    .esc-folha[data-papel="papel"] { background: #fbfaf6; color: #1d1d1f; }
    .esc-folha[data-papel="sepia"] { background: #f3e9d2; color: #3a2e20; }
    .esc-folha[data-papel="pergaminho"] { background: radial-gradient(ellipse at 50% 40%, #f1e5c6, #dcc595 120%); color: #3b2d18; }
    .esc-folha[data-papel="caderno"] { background-color: #fdfdf8; color: #23324a;
        background-image: linear-gradient(90deg, transparent 52px, #e8a3a3 52px 54px, transparent 54px), repeating-linear-gradient(transparent 0 calc(var(--lh) - 1px), #c9d6ea calc(var(--lh) - 1px) var(--lh));
        background-position: 0 0, 0 64px; }
    .esc-folha[data-papel="lousa"] { background: #1f2d26; color: #e8efe6; box-shadow: 0 18px 50px #0009, 0 0 0 8px #5b3d22, 0 0 0 9px #0006; }

    .esc-texto { outline: none; min-height: 60vh; font-family: var(--fonte, var(--serif)); font-size: var(--tamanho, 19px); line-height: var(--entrelinha, 1.75);
        overflow-wrap: break-word; caret-color: var(--acento); }
    .esc-texto::after { content: ''; display: block; clear: both; }
    /* texto grande: o navegador só desenha os parágrafos perto da tela (os de longe ficam reservados pelo tamanho) */
    .esc-texto.esc-grande > p:not(.esc-atual) { content-visibility: auto; contain-intrinsic-size: auto 3em; }
    .esc-texto { position: relative; }
    .esc-texto[data-vazio]::before { content: 'Comece a escrever… (dica: digite ;data e espaço)'; position: absolute; left: 0; top: 0; opacity: .38; pointer-events: none; }
    .esc-texto p, .esc-texto div { margin: 0 0 .8em; }
    .esc-texto h1, .esc-texto h2, .esc-texto h3 { font-family: inherit; line-height: 1.25; margin: .9em 0 .45em; }
    .esc-texto h1 { font-size: 1.9em; } .esc-texto h2 { font-size: 1.45em; } .esc-texto h3 { font-size: 1.18em; }
    .esc-texto blockquote { margin: .9em 0; padding: .1em 0 .1em 1.1em; border-left: 3px solid var(--acento); font-style: italic; opacity: .9; }
    .esc-texto hr { border: 0; text-align: center; margin: 1.4em 0; clear: both; }
    .esc-texto hr::before { content: '⁂'; letter-spacing: .4em; opacity: .6; }
    .esc-texto ul, .esc-texto ol { margin: 0 0 .8em; padding-left: 1.6em; }

    /* imagem no meio do texto: o texto contorna (float), arrasta, alinha, redimensiona */
    .esc-fig { position: relative; display: block; float: left; margin: .35em 1.3em .7em 0; user-select: none; cursor: grab; shape-margin: 12px; max-width: 100%; }
    .esc-fig[data-pos="dir"] { float: right; margin: .35em 0 .7em 1.3em; }
    .esc-fig[data-pos="centro"] { float: none; margin: 1em auto; clear: both; }
    .esc-fig img { display: block; width: 100%; height: auto; border-radius: 4px; pointer-events: none; }
    .esc-fig[data-forma="circulo"] img { aspect-ratio: 1; object-fit: cover; border-radius: 50%; }
    .esc-fig[data-forma="circulo"] .esc-leg, .esc-fig[data-forma="forma"] .esc-leg { display: none; }
    .esc-leg { display: block; margin-top: 4px; font: italic .78em/1.35 var(--sans); opacity: .75; text-align: center; outline: none; cursor: text; user-select: text; }
    .esc-fig[data-leg="0"] .esc-leg { display: none; }
    .esc-leg:empty::before { content: 'Legenda'; opacity: .5; }
    .esc-fig.sel { outline: 2px solid var(--acento); outline-offset: 3px; }
    .esc-fig.esc-arrastando { opacity: .35; }
    .esc-alca { position: absolute; right: -7px; bottom: -7px; width: 14px; height: 14px; border-radius: 4px; background: var(--acento); border: 2px solid var(--fundo); cursor: nwse-resize; display: none; }
    .esc-fig[data-pos="dir"] .esc-alca { right: auto; left: -7px; cursor: nesw-resize; }
    .esc-fig.sel .esc-alca { display: block; }
    .lab-leitura .esc-fig { cursor: default; }
    .esc-fantasma { position: fixed; z-index: 60; width: 110px; pointer-events: none; opacity: .8; border-radius: 6px; box-shadow: 0 10px 30px #000a; transform: translate(-50%, -50%) rotate(-3deg); }
    .esc-cursor-solta { position: fixed; z-index: 59; width: 3px; border-radius: 2px; background: var(--acento); pointer-events: none; box-shadow: 0 0 8px var(--acento); }
    .esc-zona { position: fixed; z-index: 58; pointer-events: none; padding: 4px 10px; border-radius: 999px; font: .74rem var(--mono); background: var(--acento); color: #0a0b0f; transform: translate(-50%, -160%); }

    /* barra de ferramentas do texto e barra da imagem selecionada */
    .esc-ferramentas { position: absolute; z-index: 5; top: 8px; left: 12px; right: 12px; display: flex; flex-wrap: nowrap; gap: 2px; align-items: center;
        overflow-x: auto; scrollbar-width: none; padding: 4px 10px; border-radius: 22px; background: color-mix(in srgb, var(--fundo-2) 94%, transparent); border: 1px solid var(--linha);
        transition: opacity .3s; }
    .esc-ferramentas::-webkit-scrollbar { display: none; }
    .esc-ferramentas button, .esc-figbarra button { flex: none; min-width: 28px; height: 28px; padding: 0 5px; border: 1px solid transparent; border-radius: 6px; background: none; color: var(--texto-2); font: 600 .9rem var(--sans); cursor: pointer; display: inline-grid; place-items: center; }
    .esc-ferramentas svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    .esc-ferramentas button:hover, .esc-figbarra button:hover, .esc-cor:hover { background: var(--painel-2); color: var(--texto); }
    .esc-ferramentas button.ativo, .esc-figbarra button.ativo { background: color-mix(in srgb, var(--acento) 22%, transparent); color: var(--texto); }
    .esc-ferramentas select { flex: none; height: 28px; max-width: 128px; padding: 0 4px; font-size: .82rem; border: 0; border-radius: 6px; background: transparent; color: var(--texto); cursor: pointer; }
    .esc-ferramentas select:hover { background: var(--painel-2); }
    .esc-ferramentas select option { background: var(--fundo-2); color: var(--texto); }
    .esc-ferramentas .esc-estreito { max-width: 76px; }
    .esc-ferramentas .esc-skin-barra { max-width: 150px; border: 1px solid var(--linha-forte, #444); font-weight: 600; }
    #esc-tam { flex: none; width: 38px; height: 26px; padding: 0; text-align: center; font: .84rem var(--sans); border: 1px solid var(--linha-forte); border-radius: 5px; background: transparent; color: var(--texto); }
    .esc-cor { flex: none; position: relative; display: inline-flex; flex-direction: column; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 6px; color: var(--texto-2); cursor: pointer; font-size: .9rem; line-height: 1; }
    .esc-cor svg { width: 15px; height: 15px; }
    .esc-cor i { display: block; width: 16px; height: 3px; margin-top: 2px; border-radius: 1px; }
    .esc-cor input { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; cursor: pointer; border: 0; padding: 0; }
    .esc-ferramentas.pintando #esc-bt-pincel { background: color-mix(in srgb, var(--acento) 30%, transparent); }
    .esc-texto a { color: #60a5fa; text-decoration: underline; }
    html.lab-compacto .esc-extra, html.lab-compacto .esc-sep { display: none !important; }
    html.lab-compacto .esc-ferramentas { left: 6px; right: 6px; top: 6px; padding: 3px 6px; }
    html.lab-compacto .esc-mesa { padding: 48px 6px 52px; }
    html.lab-compacto .esc-folha { padding: 28px 22px 60px; }
    .esc-sep { flex: none; width: 1px; height: 20px; background: var(--linha); margin: 0 4px; }
    .esc-figbarra { position: absolute; z-index: 6; display: flex; gap: 3px; align-items: center; padding: 4px 6px; border: 1px solid var(--linha-forte); border-radius: 10px; background: var(--painel); box-shadow: 0 8px 24px #0008; white-space: nowrap; }
    .esc-figbarra input[type=range] { width: 90px; accent-color: var(--acento); }

    .esc-status { position: absolute; z-index: 5; left: 50%; bottom: 10px; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; padding: 5px 12px;
        border: 1px solid var(--linha); border-radius: 999px; background: color-mix(in srgb, var(--fundo-2) 92%, transparent); color: var(--texto-2); font: .76rem var(--mono); white-space: nowrap; transition: opacity .3s; }
    .esc-meta { width: 110px; height: 6px; border-radius: 3px; background: var(--linha); overflow: hidden; }
    .esc-meta i { display: block; height: 100%; width: 0; background: var(--acento); border-radius: 3px; transition: width .3s; }
    .esc-meta.feita i { background: var(--certo); }

    /* modo foco: só a folha, o parágrafo atual em destaque */
    body.esc-foco .lab-barra, body.esc-foco .lab-painel { display: none; }
    body.esc-foco .lab-corpo { grid-template-columns: 1fr; }
    body.esc-foco .esc-ferramentas, body.esc-foco .esc-status { opacity: 0; }
    body.esc-foco .esc-ferramentas:hover, body.esc-foco .esc-status:hover { opacity: 1; }
    body.esc-foco .esc-texto > * { transition: opacity .35s; }
    body.esc-foco .esc-texto > :not(.esc-atual) { opacity: .32; }
    .esc-sair-foco { position: absolute; z-index: 7; top: 10px; right: 12px; display: none; }
    body.esc-foco .esc-sair-foco { display: inline-flex; }

    /* painel lateral */
    .esc-atalho { display: grid; grid-template-columns: 92px 1fr 28px; gap: 6px; align-items: start; padding: 6px 0; border-top: 1px solid var(--linha); }
    .esc-atalho input, .esc-atalho textarea { width: 100%; padding: 6px 8px; font-size: .84rem; }
    .esc-atalho input { font-family: var(--mono); }
    .esc-atalho textarea { min-height: 34px; height: 34px; resize: vertical; font-family: var(--sans); }
    .esc-atalho button { height: 30px; border: 1px solid var(--linha); border-radius: 7px; background: none; color: var(--texto-3); cursor: pointer; }
    .esc-atalho button:hover { color: var(--errado); border-color: var(--errado); }
    .esc-miniaturas { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 8px; }
    .esc-miniaturas div { position: relative; aspect-ratio: 1; border-radius: 8px; overflow: hidden; border: 1px solid var(--linha); }
    .esc-miniaturas img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .esc-miniaturas button { position: absolute; top: 2px; right: 2px; width: 20px; height: 20px; padding: 0; border: 0; border-radius: 50%; background: #000b; color: #fff; font-size: .7rem; cursor: pointer; }
    .esc-caixa { display: flex; align-items: center; gap: 8px; font-size: .84rem; color: var(--texto-2); margin: 5px 0; }
    .esc-faixa { display: grid; grid-template-columns: 1fr 54px; gap: 8px; align-items: center; }
    .esc-faixa input[type=range] { width: 100%; accent-color: var(--acento); }
    .esc-faixa output { font: .76rem var(--mono); color: var(--texto-2); text-align: right; }
    .esc-uso { height: 6px; border-radius: 3px; background: var(--linha); overflow: hidden; margin-top: 6px; }
    .esc-uso i { display: block; height: 100%; width: 0; background: var(--acento); }
    .esc-uso.cheio i { background: var(--errado); }
    .esc-ajuda { margin: 6px 0 0; padding-left: 16px; font-size: .8rem; color: var(--texto-2); }
    .esc-ajuda code { font-family: var(--mono); font-size: .76rem; color: var(--acento); }

    /* imagem de inspiração ampliada */
    .esc-luz { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; background: #000c; padding: 30px; }
    .esc-luz img { max-width: 90vw; max-height: 78vh; border-radius: 10px; box-shadow: 0 20px 60px #000; }
    .esc-luz div { display: flex; gap: 8px; margin-top: 14px; justify-content: center; }

    /* skin de máquina de escrever (escolhida pelo usuário): papel datilografado, tipos Courier e o corpo da máquina embaixo */
    .esc-palco:not([data-skin="nenhuma"]) { --maq: #1d1f22; --maq-2: #33363b; --maq-brilho: #5a5e66; }
    .esc-palco[data-skin="maquina-verde"] { --maq: #3f4a35; --maq-2: #56644a; --maq-brilho: #7d8c6c; }
    .esc-palco[data-skin="maquina-vermelha"] { --maq: #6b1d1d; --maq-2: #8c2a2a; --maq-brilho: #b9504a; }
    .esc-palco:not([data-skin="nenhuma"]) .esc-mesa { padding-bottom: 250px; }
    .esc-palco:not([data-skin="nenhuma"]) .esc-folha { background: #f7f2e4 linear-gradient(#0000 0 0) !important; color: #24201a !important;
        background-image: radial-gradient(ellipse at 30% 20%, #fff8 0, #0000 60%), repeating-linear-gradient(0deg, #00000005 0 1px, #0000 1px 3px) !important;
        box-shadow: 0 18px 50px #0009, 0 0 0 1px #0002 !important; border-radius: 2px; }
    .esc-palco:not([data-skin="nenhuma"]) .esc-texto { font-family: 'Courier New', Courier, monospace !important; text-shadow: 0 0 .6px #24201a99; letter-spacing: .02em; caret-color: #9b1c1c; }
    /* máquina de escrever em 3D (CSS com perspectiva): rolo cilíndrico de onde sai o papel, corpo inclinado, teclas redondas
       com haste em 4 fileiras desencontradas, botões do rolo e alavanca de retorno. O papel continua sendo o editor de verdade. */
    .esc-maq-corpo { display: none; position: absolute; z-index: 3; left: 50%; bottom: 0; transform: translateX(-50%); width: min(860px, 98%); height: 235px; pointer-events: none; perspective: 900px; perspective-origin: 50% -40%; }
    .esc-palco:not([data-skin="nenhuma"]) .esc-maq-corpo { display: block; }
    .esc-maq-corpo .maq-rolo { position: absolute; left: 4%; right: 4%; top: 0; height: 46px; border-radius: 23px; z-index: 2;
        background: linear-gradient(#0b0b0c 0, #3a3c40 18%, #7c8088 34%, #2a2c30 55%, #111 78%, #000 100%); box-shadow: 0 10px 18px #000b, inset 0 0 0 1px #fff1; }
    .esc-maq-corpo .maq-rolo::before { content: ''; position: absolute; left: 7%; right: 7%; top: 30px; height: 10px; border-radius: 5px; background: linear-gradient(#c9ccd2, #6d7077); box-shadow: 0 2px 4px #0009; }
    .esc-maq-corpo .maq-rolo .bot { position: absolute; top: -8px; width: 62px; height: 62px; border-radius: 50%;
        background: radial-gradient(circle at 38% 32%, #9a9da4, #3b3d42 45%, #111 75%); box-shadow: 0 6px 12px #000c, inset 0 0 0 4px #0006; }
    .esc-maq-corpo .maq-rolo .bot::after { content: ''; position: absolute; inset: 18px; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #e6e8ec, #8a8d94); }
    .esc-maq-corpo .maq-rolo .e { left: -40px; } .esc-maq-corpo .maq-rolo .d { right: -40px; }
    .esc-maq-corpo .maq-rolo .alav { position: absolute; left: -96px; top: -30px; width: 86px; height: 12px; border-radius: 6px; transform: rotate(-24deg); transform-origin: right center;
        background: linear-gradient(#f2f3f5, #9da1a8 50%, #5f6268); box-shadow: 0 4px 8px #0009; }
    .esc-maq-corpo .maq-3d { position: absolute; left: 0; right: 0; top: 30px; bottom: 0; transform-style: preserve-3d; }
    .esc-maq-corpo .maq-topo { position: absolute; left: 0; right: 0; top: 0; height: 175px; transform-origin: 50% 100%; transform: rotateX(42deg);
        border-radius: 40px 40px 10px 10px; background: linear-gradient(var(--maq-brilho) 0, var(--maq-2) 10%, var(--maq) 70%, color-mix(in srgb, var(--maq) 70%, #000));
        box-shadow: inset 0 3px 0 #fff3, inset 0 -18px 30px #0007; }
    .esc-maq-corpo .maq-frente { position: absolute; left: 1.5%; right: 1.5%; bottom: 0; height: 62px; border-radius: 0 0 24px 24px;
        background: linear-gradient(var(--maq-2), var(--maq) 40%, color-mix(in srgb, var(--maq) 55%, #000)); box-shadow: 0 -2px 0 #fff2 inset, 0 -16px 40px #000a; }
    .esc-maq-corpo .maq-frente::after { content: ''; position: absolute; left: 30%; right: 30%; top: 22px; height: 5px; border-radius: 3px; background: linear-gradient(90deg, #0000, #e7c77a99, #0000); }
    .esc-maq-corpo .marca { position: absolute; left: 50%; top: 14px; transform: translateX(-50%); font: 700 .8rem/1 Georgia, serif; letter-spacing: .35em; color: #e7c77a; opacity: .85; text-shadow: 0 1px 0 #000; }
    .esc-maq-corpo .teclas { position: absolute; left: 7%; right: 7%; top: 38px; display: flex; flex-direction: column; gap: 9px; }
    .esc-maq-corpo .fila { display: flex; justify-content: center; gap: 10px; }
    .esc-maq-corpo .fila:nth-child(2) { padding-left: 22px; } .esc-maq-corpo .fila:nth-child(3) { padding-left: 44px; } .esc-maq-corpo .fila:nth-child(4) { padding-left: 66px; }
    .esc-maq-corpo .teclas i { width: 30px; height: 30px; flex: none; border-radius: 50%; background: radial-gradient(circle at 40% 32%, #fffaf0, #d8cfb6 60%, #a89f86);
        box-shadow: 0 0 0 2.5px #1b1b1b, 0 3px 0 #2a2a2a, 0 6px 0 #111, 0 9px 10px #000a; transition: transform .05s, box-shadow .05s; }
    .esc-maq-corpo .teclas i.bat { transform: translateY(5px); box-shadow: 0 0 0 2.5px #1b1b1b, 0 1px 0 #2a2a2a, 0 2px 0 #111, 0 3px 5px #000a; }
    .esc-maq-corpo .teclas .espaco { width: 46%; height: 16px; margin: 2px auto 0; border-radius: 8px; background: linear-gradient(#f2ecdc, #b9b09a); box-shadow: 0 0 0 2px #1b1b1b, 0 5px 0 #111, 0 7px 8px #000a; }
    html.lab-compacto .esc-maq-corpo { height: 150px; }
    html.lab-compacto .esc-maq-corpo .teclas i { width: 18px; height: 18px; }
    html.lab-compacto .esc-maq-corpo .fila { gap: 6px; } html.lab-compacto .esc-maq-corpo .teclas { gap: 5px; top: 26px; }
    @media (max-width: 900px) { .esc-maq-corpo .teclas i { width: 20px; height: 20px; } .esc-maq-corpo .fila { gap: 6px; } .esc-maq-corpo .maq-rolo .alav { display: none; } }

    @media (max-width: 900px) {
        .esc-mesa { padding: 52px 8px 60px; }
        .esc-folha { padding: 34px 22px 60px; }
        .esc-ferramentas { top: 6px; }
    }
    @media print {
        body * { visibility: hidden !important; }
        .esc-folha, .esc-folha * { visibility: visible !important; }
        /* a folha sai do palco fixo (100vh, overflow escondido) e flui pelas páginas: nada cortado nem páginas vazias */
        html, body, main, .lab-main, .lab, .lab-corpo, .lab-palco, #palco, .esc-palco, .esc-mesa { position: static !important; inset: auto !important; height: auto !important; min-height: 0 !important; max-height: none !important;
            overflow: visible !important; transform: none !important; display: block !important; padding: 0 !important; margin: 0 !important; background: #fff !important; }
        .lab-painel, .esc-ferramentas, .esc-orbita, .lab-toast, header, nav, .lab-topo, .lab-barra, .esc-maq-corpo { display: none !important; }
        .esc-folha { position: static !important; width: 100% !important; max-width: none !important; min-height: 0 !important; height: auto !important; overflow: visible !important;
            box-shadow: none !important; padding: 0 !important; margin: 0 !important; background: #fff !important; color: #000 !important; transform: none !important; }
        .esc-texto { height: auto !important; max-height: none !important; overflow: visible !important; }
        .esc-texto p, .esc-texto li { break-inside: auto; orphans: 3; widows: 3; }
        .esc-fig, .esc-texto img { break-inside: avoid; }
        .esc-texto[data-vazio]::before { content: none !important; }
        .esc-alca, .esc-leg:empty { display: none !important; }
        .esc-fig.sel { outline: 0; }
    }
</style>
@endpush

@section('lab_palco')
    <div class="esc-palco" id="esc-palco" style="position:absolute;inset:0" data-fundo="escuro">
        <div class="esc-orbita" id="esc-orbita" aria-hidden="true"></div>
        <div class="esc-mesa" id="esc-mesa">
            <article class="esc-folha" id="esc-folha" data-papel="noite">
                <div id="esc-texto" class="esc-texto" contenteditable="true" spellcheck="true" lang="pt-BR" role="textbox" aria-multiline="true" aria-label="Seu texto"></div>
            </article>
        </div>

        {{-- barra no estilo do Google Docs: uma linha só, rolando para o lado em telas estreitas --}}
        <div class="esc-ferramentas" id="esc-ferramentas" role="toolbar" aria-label="Formatação do texto">
            <select id="esc-skin-barra" class="esc-skin-barra" aria-label="Skin da mesa" title="Skin da mesa: máquina de escrever">
                <option value="nenhuma">⌨ Skin: folha comum</option>
                <option value="maquina">⌨ Máquina clássica</option>
                <option value="maquina-verde">⌨ Máquina verde</option>
                <option value="maquina-vermelha">⌨ Máquina vermelha</option>
            </select>
            <span class="esc-sep"></span>
            <button type="button" data-cmd="undo" title="Desfazer (Ctrl+Z)"><svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button>
            <button type="button" data-cmd="redo" title="Refazer (Ctrl+Y)"><svg viewBox="0 0 24 24"><path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg></button>
            <button type="button" id="esc-bt-imprimir" class="esc-extra" title="Imprimir (Ctrl+P)"><svg viewBox="0 0 24 24"><path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/></svg></button>
            <button type="button" id="esc-bt-pincel" class="esc-extra" title="Pintar formatação: copia a formatação daqui e aplica no próximo trecho selecionado"><svg viewBox="0 0 24 24"><path d="M5 3h12v5H5zM17 5h3v6h-8v3M10 14h4v7h-4z"/></svg></button>
            <select id="esc-zoom" class="esc-estreito esc-extra" aria-label="Zoom" title="Zoom">
                <option value="0.5">50%</option><option value="0.75">75%</option><option value="0.9">90%</option><option value="1" selected>100%</option><option value="1.25">125%</option><option value="1.5">150%</option><option value="2">200%</option>
            </select>
            <span class="esc-sep"></span>
            <select id="esc-bloco" aria-label="Estilos" title="Estilos">
                <option value="p">Texto normal</option>
                <option value="h1">Título</option>
                <option value="h2">Subtítulo</option>
                <option value="h3">Seção</option>
                <option value="blockquote">Citação</option>
            </select>
            <span class="esc-sep"></span>
            <select id="esc-fonte" class="esc-extra" aria-label="Fonte" title="Fonte">
                <option value="">Fonte da mesa</option>
                <option value="Arial, Helvetica, sans-serif">Arial</option>
                <option value="Georgia, serif">Georgia</option>
                <option value="'Times New Roman', Times, serif">Times New Roman</option>
                <option value="'Fraunces', Georgia, serif">Fraunces</option>
                <option value="'EB Garamond', Garamond, serif">Garamond</option>
                <option value="Verdana, sans-serif">Verdana</option>
                <option value="'Trebuchet MS', sans-serif">Trebuchet</option>
                <option value="'Courier New', Courier, monospace">Courier New</option>
                <option value="'Comic Sans MS', 'Comic Neue', cursive">Comic Sans</option>
            </select>
            <span class="esc-sep"></span>
            <button type="button" id="esc-tam-menos" title="Diminuir tamanho da fonte (Ctrl+Shift+,)"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
            <input id="esc-tam" type="text" inputmode="numeric" value="19" aria-label="Tamanho da fonte" title="Tamanho da fonte">
            <button type="button" id="esc-tam-mais" title="Aumentar tamanho da fonte (Ctrl+Shift+.)"><svg viewBox="0 0 24 24"><path d="M5 12h14M12 5v14"/></svg></button>
            <span class="esc-sep"></span>
            <button type="button" data-cmd="bold" title="Negrito (Ctrl+B)"><b>B</b></button>
            <button type="button" data-cmd="italic" title="Itálico (Ctrl+I)"><i style="font-family:Georgia,serif">I</i></button>
            <button type="button" data-cmd="underline" title="Sublinhado (Ctrl+U)"><u>U</u></button>
            <button type="button" data-cmd="strikeThrough" class="esc-extra" title="Tachado (Alt+Shift+5)"><s>S</s></button>
            <label class="esc-cor" title="Cor do texto"><span style="font-weight:700">A</span><i id="esc-cor-barra" style="background:#e6e7eb"></i><input type="color" id="esc-cor" value="#e6e7eb" aria-label="Cor do texto"></label>
            <label class="esc-cor" title="Cor de destaque (marca-texto)"><svg viewBox="0 0 24 24"><path d="m9 11-5 5v3h3l5-5M15 5l4 4-7 7-4-4z"/></svg><i id="esc-marca-barra" style="background:#facc15"></i><input type="color" id="esc-marca" value="#facc15" aria-label="Cor de destaque"></label>
            <span class="esc-sep"></span>
            <button type="button" id="esc-link" title="Inserir link (Ctrl+K)"><svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg></button>
            <button type="button" id="esc-inserir-img" title="Inserir imagem (ou arraste/cole uma imagem)"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5"/><circle cx="15" cy="9" r="1.5"/></svg></button>
            <span class="esc-sep"></span>
            <button type="button" data-cmd="justifyLeft" title="Alinhar à esquerda (Ctrl+Shift+L)"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 10h10M4 14h16M4 18h10"/></svg></button>
            <button type="button" data-cmd="justifyCenter" title="Centralizar (Ctrl+Shift+E)"><svg viewBox="0 0 24 24"><path d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg></button>
            <button type="button" data-cmd="justifyRight" class="esc-extra" title="Alinhar à direita (Ctrl+Shift+R)"><svg viewBox="0 0 24 24"><path d="M4 6h16M10 10h10M4 14h16M10 18h10"/></svg></button>
            <button type="button" data-cmd="justifyFull" class="esc-extra" title="Justificar (Ctrl+Shift+J)"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 10h16M4 14h16M4 18h16"/></svg></button>
            <select id="esc-entre" class="esc-estreito esc-extra" aria-label="Espaçamento entre linhas" title="Espaçamento entre linhas e parágrafos">
                <option value="">↕ Mesa</option><option value="1">Simples</option><option value="1.15">1,15</option><option value="1.5">1,5</option><option value="2">Duplo</option>
            </select>
            <span class="esc-sep"></span>
            <button type="button" data-cmd="insertUnorderedList" title="Lista com marcadores (Ctrl+Shift+8)"><svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg></button>
            <button type="button" data-cmd="insertOrderedList" title="Lista numerada (Ctrl+Shift+7)"><svg viewBox="0 0 24 24"><path d="M10 6h10M10 12h10M10 18h10M4 4h1v4M4 14h2l-2 3h2"/></svg></button>
            <button type="button" data-cmd="outdent" class="esc-extra" title="Diminuir recuo (Ctrl+[)"><svg viewBox="0 0 24 24"><path d="M4 5h16M11 10h9M11 14h9M4 19h16M7 9l-3 3 3 3"/></svg></button>
            <button type="button" data-cmd="indent" class="esc-extra" title="Aumentar recuo (Ctrl+])"><svg viewBox="0 0 24 24"><path d="M4 5h16M11 10h9M11 14h9M4 19h16M4 9l3 3-3 3"/></svg></button>
            <button type="button" data-cmd="insertHorizontalRule" class="esc-extra" title="Separador de cena (⁂)">⁂</button>
            <button type="button" data-cmd="removeFormat" class="esc-extra" title="Limpar formatação (Ctrl+\)"><svg viewBox="0 0 24 24"><path d="M6 5h12M12 5l-3 14M4 20 20 4"/></svg></button>
            <span class="esc-sep"></span>
            <button type="button" id="esc-bt-foco" title="Modo foco (Ctrl+Shift+F)">◎</button>
            <button type="button" id="esc-bt-pausa" class="esc-extra" title="Pausar ou soltar as imagens de inspiração">❚❚</button>
            <button type="button" id="esc-bt-baixar" title="Baixar o texto">⤓</button>
        </div>

        <div class="esc-figbarra" id="esc-figbarra" hidden>
            <button type="button" data-pos="esq" title="Imagem à esquerda, texto contorna à direita">⇤</button>
            <button type="button" data-pos="centro" title="Imagem centralizada, texto acima e abaixo">↔</button>
            <button type="button" data-pos="dir" title="Imagem à direita, texto contorna à esquerda">⇥</button>
            <span class="esc-sep"></span>
            <button type="button" data-forma="ret" title="Contorno retangular">▭</button>
            <button type="button" data-forma="circulo" title="Recorte em círculo (o texto contorna o círculo)">◯</button>
            <button type="button" data-forma="forma" title="Texto contorna a forma da imagem (PNG com fundo transparente)">✦</button>
            <span class="esc-sep"></span>
            <input type="range" id="esc-fig-larg" min="10" max="100" step="1" aria-label="Largura da imagem" title="Largura">
            <button type="button" id="esc-fig-leg" title="Mostrar ou esconder a legenda">Legenda</button>
            <button type="button" id="esc-fig-del" title="Remover imagem (Delete)">✕</button>
        </div>

        <div class="esc-maq-corpo" aria-hidden="true">
            <div class="maq-rolo"><b class="bot e"></b><b class="bot d"></b><i class="alav"></i></div>
            <div class="maq-3d"><div class="maq-topo"><span class="marca">WEB·SIGHT</span><span class="teclas">@foreach ([11, 11, 10, 9] as $n)<span class="fila">@for ($i = 0; $i < $n; $i++)<i></i>@endfor</span>@endforeach<span class="espaco"></span></span></div><div class="maq-frente"></div></div>
        </div>

        <button type="button" class="botao botao-fantasma botao-pequeno esc-sair-foco" id="esc-sair-foco">Sair do foco (Esc)</button>

        <div class="esc-status" id="esc-status" aria-live="polite">
            <span id="esc-contagem">0 palavras</span>
            <span class="esc-meta" id="esc-meta" title="Meta de palavras"><i></i></span>
            <span id="esc-meta-txt">meta 1000</span>
        </div>
    </div>
    <input type="file" id="esc-arq-texto" accept="image/*" multiple hidden>
    <input type="file" id="esc-arq-insp" accept="image/*" multiple hidden>
@endsection

@section('lab_painel')
    @if ((request()->route()?->defaults['wfPlugin'] ?? null) === 'mesa-escrita' && \Illuminate\Support\Facades\Route::has('plugins.mesa-escrita.inspiracao-dinamica'))
    <section class="lab-secao"><a class="botao botao-pequeno" href="{{ route('plugins.livro.app') }}" style="display:block;text-align:center;text-decoration:none">📕 Organizar em livro (capa, capítulos e cenas)</a></section>
    <section class="lab-secao" id="esc-drive" data-abrir="{{ route('plugins.mesa-escrita.drive.abrir') }}" data-salvar="{{ route('plugins.mesa-escrita.drive.salvar') }}" data-lista="{{ \Illuminate\Support\Facades\Route::has('google.drive') ? route('google.drive') : '' }}">
        <h3>Google Drive e PDF</h3>
        <p>Abra um Documento Google, PDF ou Word do seu Drive e escreva nele aqui. O original nunca é alterado: a Mesa grava numa cópia "(Mesa de Escrita)" no seu Drive.</p>
        <div class="lab-linha">
            <button type="button" class="botao botao-pequeno" id="esc-drive-abrir">Abrir do Drive</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" id="esc-pdf-abrir">Abrir PDF do computador</button>
        </div>
        <p class="pequeno" id="esc-drive-estado" style="margin-top:6px"></p>
        <div class="lab-linha" id="esc-drive-ligado" hidden>
            <button type="button" class="botao botao-fantasma botao-pequeno" id="esc-drive-salvar">Salvar cópia no Drive agora</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" id="esc-drive-soltar">Desligar do Drive</button>
        </div>
        <label class="esc-caixa" id="esc-drive-auto-l" hidden><input type="checkbox" id="esc-drive-auto" checked> Atualizar a cópia sozinha enquanto escrevo</label>
        <p class="nota">PDF do computador: o texto vira editável na folha; para gerar o PDF de novo use Exportar → Imprimir / PDF.</p>
        <input type="file" id="esc-pdf-arq" accept="application/pdf" hidden>
    </section>
    <section class="lab-secao" id="insp-din-config"></section>
    <script src="{{ asset('js/inspiracao-dinamica.js') }}?v={{ @filemtime(public_path('js/inspiracao-dinamica.js')) }}"></script>
    <script>
    (function () {
        // Mesa de Escrita: trechos flutuando fora da folha; "Usar no texto" entra onde o cursor estava
        const ed = document.getElementById('esc-texto');
        let ultimo = null;
        document.addEventListener('selectionchange', () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) ultimo = s.getRangeAt(0).cloneRange(); });
        const iniciar = () => WFInspDin.iniciar({
            url: @json(route('plugins.mesa-escrita.inspiracao-dinamica')),
            palco: document.getElementById('esc-palco'),
            evitar: () => document.getElementById('esc-folha').getBoundingClientRect(),
            config: document.getElementById('insp-din-config'),
            sem: () => { const m = location.search.match(/[?&]projeto=(\d+)/); return m ? 'lab:' + m[1] : ''; },
            inserir: (txt) => {
                ed.focus();
                const s = getSelection(); s.removeAllRanges();
                if (ultimo) s.addRange(ultimo); else { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); s.addRange(r); }
                document.execCommand('insertText', false, txt);
            },
            tema: { fundo: 'rgba(20,16,12,.9)', borda: 'rgba(212,175,95,.5)', tinta: '#f3ead7', destaque: '#e7c77a' },
        });
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
    })();
    </script>
    @endif
    <section class="lab-secao">
        <h3>Mesa de escrita</h3>
        <label class="lab-campo">Skin da mesa (máquina de escrever)
            <select id="esc-skin">
                <option value="nenhuma">Sem skin (folha comum)</option>
                <option value="maquina">Máquina de escrever clássica (preta)</option>
                <option value="maquina-verde">Máquina de escrever vintage (verde-oliva)</option>
                <option value="maquina-vermelha">Máquina de escrever retrô (vermelha)</option>
            </select>
        </label>
        <div class="lab-linha">
            <label class="lab-campo">Papel
                <select id="esc-papel">
                    <option value="noite">Noite (escuro)</option>
                    <option value="papel">Papel branco</option>
                    <option value="sepia">Sépia</option>
                    <option value="pergaminho">Pergaminho</option>
                    <option value="caderno">Caderno pautado</option>
                    <option value="lousa">Lousa</option>
                </select>
            </label>
            <label class="lab-campo">Mesa
                <select id="esc-fundo">
                    <option value="escuro">Escura</option>
                    <option value="madeira">Madeira</option>
                    <option value="feltro">Feltro verde</option>
                    <option value="estrelas">Céu estrelado</option>
                    <option value="claro">Clara</option>
                </select>
            </label>
        </div>
        <label class="lab-campo">Fonte
            <select id="esc-fonte" class="esc-extra">
                <option value="fraunces">Fraunces (serifada)</option>
                <option value="georgia">Georgia (livro)</option>
                <option value="garamond">Garamond / Times</option>
                <option value="plex">IBM Plex Sans (sem serifa)</option>
                <option value="maquina">Courier (máquina de escrever)</option>
                <option value="mono">JetBrains Mono</option>
            </select>
        </label>
        <label class="lab-campo">Tamanho da letra
            <span class="esc-faixa"><input type="range" id="esc-tamanho" min="14" max="28" step="1"><output id="esc-tamanho-v"></output></span>
        </label>
        <label class="lab-campo">Entrelinha
            <span class="esc-faixa"><input type="range" id="esc-entrelinha" min="1.2" max="2.4" step="0.05"><output id="esc-entrelinha-v"></output></span>
        </label>
        <label class="lab-campo">Largura da coluna
            <span class="esc-faixa"><input type="range" id="esc-largura" min="420" max="1100" step="10"><output id="esc-largura-v"></output></span>
        </label>
        <label class="lab-campo">Meta de palavras
            <input type="number" id="esc-meta-n" min="0" max="500000" step="50" inputmode="numeric">
        </label>
        <label class="esc-caixa"><input type="checkbox" id="esc-foco"> Modo foco (esconde o resto e destaca o parágrafo atual)</label>
        <label class="esc-caixa"><input type="checkbox" id="esc-maquina"> Rolagem de máquina de escrever (linha atual no meio da tela)</label>
    </section>

    <section class="lab-secao">
        <h3>Som ambiente</h3>
        <p>Gerado na hora pelo navegador (Web Audio), sem arquivos de som.</p>
        <label class="lab-campo">Ambiente
            <select id="esc-som">
                <option value="nenhum">Silêncio</option>
                <option value="chuva">Chuva na janela</option>
                <option value="lareira">Lareira</option>
                <option value="ondas">Ondas do mar</option>
                <option value="vento">Vento</option>
                <option value="cafe">Cafeteria</option>
                <option value="marrom">Ruído marrom (concentração)</option>
            </select>
        </label>
        <label class="lab-campo">Volume
            <span class="esc-faixa"><input type="range" id="esc-volume" min="0" max="1" step="0.01"><output id="esc-volume-v"></output></span>
        </label>
        <label class="esc-caixa"><input type="checkbox" id="esc-teclas"> Som de máquina de escrever ao digitar</label>
    </section>

    <section class="lab-secao">
        <h3>Imagens de inspiração</h3>
        <p>Ficam girando devagar ao redor da folha. Clique numa para ampliar; passe o mouse para ela parar. Também dá para arrastar imagens para a mesa (fora da folha).</p>
        <div class="lab-linha">
            <button type="button" class="botao botao-pequeno" id="esc-add-insp">Adicionar imagens</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" id="esc-pausar">Pausar</button>
        </div>
        <label class="lab-campo" style="margin-top:8px">Movimento
            <select id="esc-insp-modo">
                <option value="orbita">Girar em órbita</option>
                <option value="flutuar">Flutuar no lugar</option>
            </select>
        </label>
        <label class="lab-campo">Velocidade
            <span class="esc-faixa"><input type="range" id="esc-insp-vel" min="0.2" max="3" step="0.1"><output id="esc-insp-vel-v"></output></span>
        </label>
        <label class="lab-campo">Tamanho
            <span class="esc-faixa"><input type="range" id="esc-insp-tam" min="60" max="220" step="5"><output id="esc-insp-tam-v"></output></span>
        </label>
        <label class="lab-campo">Opacidade
            <span class="esc-faixa"><input type="range" id="esc-insp-opac" min="0.2" max="1" step="0.05"><output id="esc-insp-opac-v"></output></span>
        </label>
        <div class="esc-miniaturas" id="esc-miniaturas"></div>
    </section>

    <section class="lab-secao">
        <h3>Expansor de texto</h3>
        <p>Digite o atalho e depois espaço, Enter ou Tab: ele vira o texto completo.</p>
        <label class="esc-caixa"><input type="checkbox" id="esc-exp-ativo"> Expansor ligado</label>
        <label class="esc-caixa"><input type="checkbox" id="esc-exp-imediato"> Expandir na hora (sem esperar o espaço)</label>
        <div id="esc-atalhos"></div>
        <div class="lab-linha" style="margin-top:8px">
            <button type="button" class="botao botao-fantasma botao-pequeno" id="esc-novo-atalho">Novo atalho</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" id="esc-atalho-selecao" title="Selecione um trecho do texto e crie um atalho com ele">Da seleção</button>
        </div>
        <ul class="esc-ajuda">
            <li><code>{data}</code> data de hoje, <code>{data_extenso}</code>, <code>{hora}</code></li>
            <li><code>{cursor}</code> onde o cursor fica depois de expandir</li>
            <li>Os atalhos ficam neste navegador e vão junto quando você salva o projeto.</li>
        </ul>
    </section>

    <section class="lab-secao">
        <h3>Imagens no texto</h3>
        <ul class="esc-ajuda">
            <li>▣ Imagem (ou cole/arraste um arquivo) insere onde está o cursor.</li>
            <li>Arraste a imagem para outro ponto do texto: perto da margem esquerda ou direita o texto contorna; no meio ela fica centralizada.</li>
            <li>Clique na imagem para alinhar, recortar em círculo, contornar a forma, mudar a largura (ou puxe o canto) e escrever a legenda.</li>
        </ul>
    </section>

    <section class="lab-secao">
        <h3>Exportar</h3>
        <div class="lab-linha">
            <button type="button" class="botao botao-fantasma botao-pequeno" id="esc-baixar-txt">Texto (.txt)</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" id="esc-baixar-html">Página (.html)</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" id="esc-imprimir">Imprimir / PDF</button>
        </div>
        <p class="nota" style="margin-top:8px">O projeto completo (texto, imagens, mesa e atalhos) sai pelo menu ⋯ da barra do topo, em .artifice.json.</p>
        <p class="pequeno" id="esc-uso-txt" style="margin-top:8px">Tamanho do projeto</p>
        <div class="esc-uso" id="esc-uso"><i></i></div>
    </section>
@endsection
