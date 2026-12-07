@extends('layouts.app')

@section('titulo', 'Escritorzinho')
@section('subtitulo', 'O escritorzinho escreve junto com você e conta suas palavras. Meta do dia, dias seguidos e histórico, aqui e no computador.')

@section('conteudo')
<style>
    .ez { display: grid; gap: 1.25rem; grid-template-columns: minmax(0, 1fr); }
    @media (min-width: 960px) { .ez { grid-template-columns: 21rem minmax(0, 1fr); } }
    .ez-card { background: var(--superficie); border: 1px solid var(--linha); border-radius: 1rem; padding: 1.1rem; }
    .ez-palco { position: relative; display: flex; justify-content: center; align-items: flex-end; height: 12rem; border-radius: .9rem;
        background: radial-gradient(circle at 50% 80%, color-mix(in srgb, var(--prim) 22%, var(--superficie)) 0, var(--superficie-2) 70%); overflow: hidden; }
    .ez-palco canvas { width: 200px; height: 180px; image-rendering: pixelated; }
    .ez-balao { position: absolute; left: .8rem; top: .8rem; max-width: 11rem; padding: .4rem .6rem; border-radius: .7rem .7rem .7rem .2rem;
        font: 600 .8rem/1.3 'DM Sans', sans-serif; background: var(--tinta); color: var(--papel); animation: ez-pop .25s ease-out; }
    @keyframes ez-pop { from { transform: scale(.85); opacity: 0; } }
    .ez-num { font: 700 2.6rem/1 'Bricolage Grotesque', 'DM Sans', sans-serif; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
    .ez-num.pula { animation: ez-pula .3s ease-out; }
    @keyframes ez-pula { 50% { transform: translateY(-4px); color: var(--prim-forte); } }
    .ez-barra { height: .55rem; border-radius: 9999px; background: var(--linha); overflow: hidden; }
    .ez-barra i { display: block; height: 100%; width: 0; border-radius: inherit; background: var(--prim); transition: width .35s; }
    .ez-barra.feita i { background: #22c55e; }
    .ez-mini { display: flex; flex-wrap: wrap; gap: .35rem .9rem; font-size: .78rem; color: var(--tinta-2); }
    .ez-dias { display: flex; align-items: flex-end; gap: 3px; height: 4.2rem; }
    .ez-dias span { flex: 1; min-height: 3px; border-radius: 3px 3px 1px 1px; background: var(--linha); }
    .ez-dias span.algo { background: color-mix(in srgb, var(--prim) 55%, var(--linha)); }
    .ez-dias span.meta { background: var(--prim); }
    .ez-dias span.hoje { outline: 2px solid var(--prim-forte); outline-offset: 1px; }
    .ez-abas { display: inline-flex; padding: .2rem; border-radius: .7rem; background: var(--superficie-2); border: 1px solid var(--linha); }
    .ez-abas button { padding: .35rem .8rem; border-radius: .55rem; font-size: .85rem; color: var(--tinta-2); }
    .ez-abas button[aria-selected="true"] { background: var(--prim); color: var(--on-prim); }
    .ez-editor { width: 100%; min-height: 26rem; resize: vertical; padding: 1rem 1.1rem; border-radius: .8rem; background: var(--papel);
        border: 1px solid var(--borda-campo); color: var(--tinta); font: 1.02rem/1.7 'DM Sans', system-ui, sans-serif; }
    .ez-editor:focus { outline: 2px solid var(--prim); outline-offset: 1px; }
    .ez-titulo { width: 100%; background: transparent; border: 0; font: 700 1.35rem/1.2 'Bricolage Grotesque', 'DM Sans', sans-serif; color: var(--tinta); padding: .2rem 0; }
    .ez-titulo:focus { outline: none; }
    .ez-dialogo { border: 1px solid var(--linha); border-radius: 1rem; padding: 1.2rem; background: var(--superficie); color: var(--tinta); width: min(34rem, 94vw); }
    .ez-dialogo::backdrop { background: rgba(0,0,0,.55); }
    .ez-cores { display: grid; grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr)); gap: .6rem; }
    .ez-cores label { display: flex; align-items: center; justify-content: space-between; gap: .4rem; font-size: .8rem; color: var(--tinta-2); }
    .ez-cores input[type=color] { width: 2.2rem; height: 1.8rem; border: 0; background: none; padding: 0; }
    .ez-hist { max-height: 55vh; overflow: auto; display: grid; gap: .3rem; font-size: .85rem; }
    .ez-hist div { display: grid; grid-template-columns: 7.5rem 1fr 4rem; align-items: center; gap: .6rem; }
    .ez-hist i { display: block; height: .5rem; border-radius: 9999px; background: var(--prim); }
    .ez-codigo { font: 700 1.6rem/1 ui-monospace, 'Cascadia Mono', monospace; letter-spacing: .2em; padding: .6rem 1rem; border-radius: .7rem;
        background: var(--superficie-2); border: 1px dashed var(--prim-linha); display: inline-block; }
</style>

<div class="ez">
    {{-- coluna do escritorzinho: palco, hoje, meta e últimos dias --}}
    <section class="ez-card space-y-4" aria-label="Seu dia">
        <div class="ez-palco">
            <div class="ez-balao" id="ez-balao" hidden></div>
            <canvas id="ez-boneco" aria-label="O escritorzinho"></canvas>
        </div>
        <div>
            <div class="flex items-baseline gap-2"><b class="ez-num" id="ez-hoje">0</b><span class="texto-2 text-sm">palavras hoje</span></div>
            <div class="flex items-center gap-2 mt-2">
                <div class="ez-barra flex-1"><i id="ez-meta-barra"></i></div>
                <span class="text-xs texto-2 whitespace-nowrap" id="ez-meta-txt">meta 500</span>
            </div>
            <div class="ez-mini mt-2"><span id="ez-seguidos">0 dias seguidos</span><span id="ez-melhor">melhor dia: 0</span><span id="ez-total">total: 0</span></div>
            <p class="text-xs texto-2 mt-1" id="ez-origem"></p>
        </div>
        <div>
            <div class="flex items-center justify-between text-xs texto-2 mb-1"><span>Últimos 14 dias</span><button type="button" class="link-prim" id="ez-ver-hist">ver tudo</button></div>
            <div class="ez-dias" id="ez-dias" aria-label="Palavras nos últimos 14 dias"></div>
        </div>
        <div class="flex flex-wrap gap-2">
            <button type="button" class="btn-sec !py-1 text-sm" id="ez-abrir-visual">Aparência e meta</button>
        </div>
    </section>

    {{-- coluna da escrita: aqui ou no computador --}}
    <section class="ez-card space-y-3" aria-label="Escrever">
        <div class="flex flex-wrap items-center gap-3">
            <div class="ez-abas" role="tablist" aria-label="Onde contar">
                <button type="button" role="tab" id="ez-aba-aqui" aria-selected="true">Escrever aqui</button>
                <button type="button" role="tab" id="ez-aba-pc" aria-selected="false">No computador</button>
            </div>
            <span class="text-xs texto-2 ml-auto" id="ez-status">Pronto</span>
        </div>

        <div id="ez-painel-aqui" class="space-y-2">
            <div class="flex flex-wrap items-center gap-2">
                <select class="campo !py-1 text-sm max-w-[16rem]" id="ez-textos" aria-label="Seus textos"></select>
                <button type="button" class="btn-sec !py-1 text-sm" id="ez-novo">Novo texto</button>
                <button type="button" class="btn-sec !py-1 text-sm" id="ez-baixar" title="Baixar este texto como .md">Baixar .md</button>
                <button type="button" class="btn-sec !py-1 text-sm" id="ez-apagar" title="Apagar este texto">Apagar</button>
            </div>
            <input class="ez-titulo" id="ez-titulo" maxlength="120" placeholder="Título do texto" spellcheck="false">
            <textarea class="ez-editor" id="ez-editor" spellcheck="true" placeholder="Escreva aqui. O escritorzinho escreve junto e conta suas palavras."></textarea>
            <p class="text-xs texto-2 flex flex-wrap gap-3"><span id="ez-palavras-texto">0 no texto</span><span>Colar um texto grande não conta como escrito hoje.</span></p>
        </div>

        <div id="ez-painel-pc" class="space-y-4" hidden>
            <div class="space-y-2">
                <h2 class="titulo text-lg">Escritorzinho no computador</h2>
                <p class="texto-2 text-sm">O app para Windows deixa o escritorzinho no canto da tela, sempre visível, e conta o que você digita em <b>qualquer programa</b> (Word, Google Docs, Wattpad…). Ele só conta palavras: nada do que você digita é gravado nem enviado. As palavras de lá somam aqui na sua conta.</p>
                <a class="btn !py-1.5 text-sm inline-block" href="{{ route('escritorzinho.desktop') }}" id="ez-baixar-pc" download>Baixar para Windows</a>
                <p class="texto-2 text-xs">Baixa <b>Instalar Escritorzinho.cmd</b>: dê dois cliques. Ele instala sem pedir administrador, cria os atalhos e abre o escritorzinho <b>já conectado à sua conta</b>.</p>
            </div>
            <div class="space-y-2">
                <h3 class="font-semibold">Já tem o app? Conecte com um código</h3>
                <p class="texto-2 text-sm">No app, abra <b>Ajustes › Work Flower</b> e digite o código abaixo (vale 15 minutos, uma vez).</p>
                <div class="flex flex-wrap items-center gap-3">
                    <button type="button" class="btn-sec !py-1 text-sm" id="ez-gerar-codigo">Gerar código</button>
                    <span class="ez-codigo" id="ez-codigo" hidden></span>
                </div>
            </div>
            <div class="space-y-1">
                <h3 class="font-semibold">Computadores conectados</h3>
                <ul class="text-sm texto-2" id="ez-computadores"></ul>
                <button type="button" class="link-prim text-sm" id="ez-desconectar" hidden>Desconectar todos</button>
            </div>
        </div>
    </section>
</div>

<dialog class="ez-dialogo" id="ez-visual">
    <form method="dialog" class="space-y-4">
        <h2 class="titulo text-xl">Aparência e meta</h2>
        <label class="block text-sm space-y-1"><span class="texto-2 text-xs">Meta diária (palavras)</span>
            <input class="campo" type="number" min="50" max="20000" step="50" id="ez-meta"></label>
        <div class="ez-cores">
            <label>Chapéu<input type="color" data-look="beret"></label>
            <label>Roupa<input type="color" data-look="shirt"></label>
            <label>Cabelo<input type="color" data-look="hair"></label>
            <label>Pele<input type="color" data-look="skin"></label>
            <label>Mesa<input type="color" data-look="desk"></label>
            <label>Fundo<input type="color" data-look="bgColor"></label>
        </div>
        <div class="grid sm:grid-cols-2 gap-3 text-sm">
            <label class="space-y-1 block"><span class="texto-2 text-xs">Chapéu</span><select class="campo" data-look="chapeu"><option value="boina">Boina</option><option value="nenhum">Nenhum</option><option value="cartola">Cartola</option><option value="gorro">Gorro</option></select></label>
            <label class="space-y-1 block"><span class="texto-2 text-xs">Cabelo</span><select class="campo" data-look="cabelo"><option value="curto">Curto</option><option value="longo">Longo</option><option value="coque">Coque</option><option value="careca">Careca</option></select></label>
            <label class="space-y-1 block"><span class="texto-2 text-xs">Roupa</span><select class="campo" data-look="roupa"><option value="lisa">Lisa</option><option value="listrada">Listrada</option><option value="xadrez">Xadrez</option><option value="suspensorio">Suspensório</option></select></label>
            <label class="space-y-1 block"><span class="texto-2 text-xs">Posição</span><select class="campo" data-look="view"><option value="side">De lado (direita)</option><option value="other">De lado (esquerda)</option><option value="front">De frente</option><option value="back">De costas</option></select></label>
            <label class="space-y-1 block sm:col-span-2"><span class="texto-2 text-xs">Fundo</span><select class="campo" data-look="bg"><option value="none">Sem fundo</option><option value="color">Cor lisa</option><option value="room">Quarto</option><option value="library">Biblioteca</option><option value="night">Janela à noite</option></select></label>
        </div>
        <div class="flex flex-wrap items-center gap-2">
            <button type="button" class="btn-sec !py-1 text-sm" id="ez-visual-padrao">Visual do Work Flower</button>
            <button class="btn !py-1 text-sm ml-auto" value="ok">Pronto</button>
        </div>
    </form>
</dialog>

<dialog class="ez-dialogo" id="ez-historico">
    <form method="dialog" class="space-y-3">
        <h2 class="titulo text-xl">Histórico</h2>
        <div class="ez-hist" id="ez-hist-lista"></div>
        <div class="flex justify-end"><button class="btn !py-1 text-sm" value="ok">Fechar</button></div>
    </form>
</dialog>

<script type="application/json" id="ez-inicial">@json($inicial)</script>
<script>
    window.EZ_URLS = {
        cfg: @json(route('plugins.escritorzinho.cfg')),
        palavras: @json(route('plugins.escritorzinho.palavras')),
        texto: @json(url('/plugins/escritorzinho/textos')),
        codigo: @json(route('plugins.escritorzinho.codigo')),
        desconectar: @json(route('plugins.escritorzinho.desconectar')),
        dados: @json(route('plugins.escritorzinho.dados')),
    };
</script>
<script src="{{ asset('js/plugins/escritorzinho-sprite.js') }}?v={{ @filemtime(public_path('js/plugins/escritorzinho-sprite.js')) }}"></script>
<script src="{{ asset('js/plugins/escritorzinho.js') }}?v={{ @filemtime(public_path('js/plugins/escritorzinho.js')) }}"></script>
@endsection
