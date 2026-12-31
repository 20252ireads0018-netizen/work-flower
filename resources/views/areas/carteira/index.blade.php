@extends('layouts.app')

@section('titulo', $area['nome'])
@section('subtitulo', $area['descricao'])

@section('conteudo')
{{-- Esta página serve duas áreas: Carteira (finanças pessoais, investimentos, trabalho) e Negócios (vendas, clientes,
     documentos, loja, marketplaces e equipe). $modo escolhe as abas; os dados de cada uma ficam separados. --}}
@php $modo = $modo ?? 'carteira'; @endphp
@php
    // cartões do Diverso que vieram para cá (Banco de dados, GitHub / VS Code, Tabletop): só então a página carrega
    // os partials e scripts deles (partials/tipos-diverso, partials/tipos-diverso-cartoes; App\Support\MoverCartoes)
    $wfTiposDiverso = \App\Support\MoverCartoes::tiposDoDiverso($dados['estado'] ?? null);
@endphp
{{-- várias pessoas no mesmo workflow (partials/compartilhar, js/compartilhar.js) --}}
@unless (\App\Support\CartaoAtivo::aba())@include('partials.compartilhar', ['area' => $modo])@endunless
@php
    $cfg = [
        'modo'    => $modo,
        'url'     => url('/' . $modo . '/dados'),
        'cotacao' => route('carteira.cotacao'),
        // Investimentos: dados de mercado, filtro e simulador (InvestimentosController)
        'mercado' => $modo === 'carteira' ? [
            'ativos' => route('carteira.mercado.ativos'),
            'lista' => route('carteira.mercado.lista'),
            'simular' => route('carteira.mercado.simular'),
        ] : null,
        'negocios' => route('areas.negocios'),
        'clientesLoja' => $modo === 'negocios' ? route('negocios.clientes.loja') : null,
        'produtos' => $modo === 'negocios' ? route('negocios.produtos') : null,
        'vendasLoja' => $modo === 'negocios' ? route('negocios.vendas.loja') : null,
        'api' => $modo === 'negocios' ? route('negocios.api') : null,
        'nomeLoja' => $lojaResumo['nome'] ?? null,
        // WhatsApp oficial (ZapController, feature/redes); sem rota, fica só o wa.me
        'zapApi'  => $modo === 'negocios' && \Illuminate\Support\Facades\Route::has('zap.estado') ? url('/negocios/whatsapp') : null,
        'dados'   => (object) $dados->all(),
        'tarefas' => $tarefasJs,
    ];
@endphp

<style>
    .wf-quadro { position: relative; width: 100%; isolation: isolate; }
    .wf-item {
        position: absolute; left: var(--x); top: var(--y); width: var(--w); height: var(--h);
        display: flex; flex-direction: column; overflow: hidden;
        background: var(--superficie); border: 1px solid var(--linha); border-top: 2px solid var(--wc);
        border-radius: .75rem; transition: box-shadow .2s;
    }
    .wf-item.arrastando { box-shadow: 0 14px 36px rgba(0,0,0,.5); user-select: none; }
    .wf-topo { display: flex; align-items: center; gap: .5rem; padding: .55rem .75rem; background: var(--superficie-2); border-bottom: 1px solid var(--linha); cursor: grab; touch-action: none; }
    .wf-item.arrastando .wf-topo { cursor: grabbing; }
    .wf-corpo { flex: 1; min-height: 0; overflow: auto; padding: 1rem; }
    .wf-redim {
        position: absolute; right: 3px; bottom: 3px; width: 16px; height: 16px; cursor: nwse-resize; touch-action: none; opacity: .7;
        background: linear-gradient(135deg, transparent 52%, var(--tinta-2) 52%, var(--tinta-2) 60%, transparent 60%, transparent 72%, var(--tinta-2) 72%, var(--tinta-2) 80%, transparent 80%);
    }
    .wf-cor { width: 1.1rem; height: 1.1rem; padding: 0; border: 0; border-radius: 9999px; background: none; cursor: pointer; overflow: hidden; flex-shrink: 0; }
    .wf-cor::-webkit-color-swatch-wrapper { padding: 0; }
    .wf-cor::-webkit-color-swatch { border: 0; border-radius: 9999px; }
    .wf-cor::-moz-color-swatch { border: 0; border-radius: 9999px; }
    .wf-titulo { background: transparent; border: 0; min-width: 0; color: var(--tinta); font-weight: 600; font-family: 'Bricolage Grotesque','DM Sans',sans-serif; padding: .15rem .3rem; border-radius: .375rem; }
    .wf-titulo:hover { background: var(--superficie); }
    .wf-titulo:focus { outline: none; background: var(--superficie); box-shadow: 0 0 0 2px var(--prim-linha); }
    .wf-cel { width: 100%; min-width: 5rem; background: transparent; color: var(--tinta); border: 0; padding: .35rem .4rem; font-size: .85rem; border-radius: .375rem; }
    .wf-cel:focus { outline: none; background: var(--superficie-2); box-shadow: 0 0 0 2px var(--prim-linha); }
    .wf-tab { width: 100%; border-collapse: collapse; }
    .wf-tab th, .wf-tab td { border: 1px solid var(--linha); padding: 0; }
    .wf-tab th { background: var(--superficie-2); text-align: left; }
    .wf-link-sel { padding: .25rem 2rem .25rem .5rem; font-size: .75rem; width: auto; }

    .chip { display: inline-flex; align-items: center; gap: .35rem; padding: .25rem .6rem; border-radius: 9999px; font-size: .75rem; border: 1px solid var(--linha); background: var(--superficie-2); color: var(--tinta-2); transition: border-color .15s, color .15s, background-color .15s; }
    .chip:hover { border-color: var(--prim-linha); color: var(--prim-forte); }
    .chip.ativo { background: var(--prim); border-color: var(--prim); color: var(--on-prim); }

    /* mapa mental */
    .wf-mapa { height: 100%; overflow: auto; }
    .wf-no { position: absolute; width: 188px; height: 38px; display: flex; align-items: center; gap: .15rem; padding: 0 .3rem; background: var(--superficie-2); border: 1px solid var(--no); border-radius: .5rem; }
    .wf-no-grip { cursor: grab; color: var(--tinta-2); padding: 0 .2rem; touch-action: none; user-select: none; }
    .wf-no-t { flex: 1; min-width: 0; background: transparent; border: 0; color: var(--tinta); font-size: .8rem; padding: .2rem; border-radius: .25rem; }
    .wf-no-t:focus { outline: none; background: var(--superficie); }
    .wf-ponto { width: .65rem; height: .65rem; border-radius: 9999px; background: var(--no); flex-shrink: 0; }

    /* Carteira */
    .wf-stat { background: var(--superficie-2); border: 1px solid var(--linha); border-radius: .6rem; padding: .75rem 1rem; }
    .wf-conta { border: 1px solid var(--linha); border-left: 4px solid var(--c); border-radius: .6rem; padding: .6rem .8rem; background: var(--superficie-2); }
    .wf-hbar { height: .5rem; border-radius: 9999px; background: var(--superficie-2); overflow: hidden; }
    .wf-hbar > span { display: block; height: 100%; background: var(--prim); border-radius: 9999px; }
    .wf-linha { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .5rem .75rem; border: 1px solid var(--linha); border-radius: .5rem; background: var(--superficie-2); font-size: .85rem; }
    .wf-tabela { width: 100%; border-collapse: collapse; font-size: .85rem; }
    .wf-tabela th { text-align: left; font-weight: 500; color: var(--tinta-2); padding: .4rem .5rem; border-bottom: 1px solid var(--linha); white-space: nowrap; }
    .wf-tabela td { padding: .45rem .5rem; border-bottom: 1px solid var(--linha); vertical-align: middle; }
    .wf-num { width: 6rem; padding: .3rem .5rem; }
    .wf-grafico { display: flex; align-items: flex-end; gap: .4rem; height: 7rem; }
    .wf-grafico .col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: .25rem; }
    .wf-grafico .col > div { width: 100%; min-height: 2px; border-radius: .25rem .25rem 0 0; background: var(--prim); }
    .wf-grafico .col > div.neg { background: #f87171; }
    .wf-grafico small { font-size: .65rem; color: var(--tinta-2); }
    .wf-kanban { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .75rem; height: 100%; }
    .wf-col-k { background: var(--superficie-2); border: 1px solid var(--linha); border-radius: .6rem; padding: .6rem; display: flex; flex-direction: column; gap: .5rem; overflow: auto; }
    .wf-proj { background: var(--superficie); border: 1px solid var(--linha); border-radius: .5rem; padding: .5rem .6rem; }
    .wf-previa { background: #fff; border-radius: .5rem; overflow: auto; height: calc(100% - 2.5rem); }

    /* tabela estilo planilha (js/tabela.js) */
    .tb-wrap { display: flex; flex-direction: column; gap: .4rem; height: 100%; min-height: 0; }
    .tb-barra { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem; }
    .tb-btn { display: inline-flex; align-items: center; justify-content: center; padding: .2rem .5rem; font-size: .75rem; line-height: 1.2; border: 1px solid var(--linha); border-radius: .375rem; background: var(--superficie-2); color: var(--tinta-2); transition: border-color .15s, color .15s; }
    .tb-btn:hover:not(:disabled) { border-color: var(--prim-linha); color: var(--prim-forte); }
    .tb-btn:disabled { opacity: .4; cursor: default; }
    .tb-btn.perigo:hover:not(:disabled) { border-color: #f87171; color: #f87171; }
    .tb-sep { width: 1px; align-self: stretch; background: var(--linha); margin: 0 .15rem; }
    .tb-formula { display: flex; align-items: center; gap: .4rem; }
    .tb-ref { min-width: 3.5rem; text-align: center; font-size: .75rem; padding: .3rem .4rem; border: 1px solid var(--linha); border-radius: .375rem; background: var(--superficie-2); color: var(--tinta); }
    .tb-scroll { flex: 1; min-height: 8rem; overflow: auto; border: 1px solid var(--linha); border-radius: .5rem; }
    .tb { border-collapse: separate; border-spacing: 0; table-layout: fixed; font-size: .85rem; }
    .tb th, .tb td { border-right: 1px solid var(--linha); border-bottom: 1px solid var(--linha); padding: 0; }
    .tb thead th { position: sticky; top: 0; z-index: 2; background: var(--superficie-2); text-align: left; }
    .tb thead th.sel, .tb .tb-num.sel { background: var(--prim-linha); }
    .tb .tb-num { position: sticky; left: 0; z-index: 1; width: 44px; text-align: center; background: var(--superficie-2); color: var(--tinta-2); font-size: .7rem; font-weight: 400; cursor: pointer; user-select: none; }
    .tb thead .tb-canto { z-index: 3; }
    .tb-cab { position: relative; display: flex; align-items: center; }
    .tb-letra { padding: 0 .4rem; font-size: .7rem; color: var(--tinta-2); cursor: pointer; user-select: none; }
    .tb-cab-in { flex: 1; min-width: 0; background: transparent; border: 0; color: var(--tinta); font-weight: 600; font-size: .8rem; padding: .35rem .3rem; }
    .tb-cab-in:focus { outline: none; background: var(--superficie); }
    .tb-res { position: absolute; right: -3px; top: 0; bottom: 0; width: 7px; cursor: col-resize; touch-action: none; }
    .tb-res:hover { background: var(--prim); opacity: .5; }
    .tb-cel { width: 100%; background: transparent; border: 0; color: var(--tinta); padding: .35rem .45rem; font-size: .85rem; }
    .tb-cel:focus { outline: 2px solid var(--prim); outline-offset: -2px; }
    .tb td.sel { background: var(--prim-linha); }
    .tb-rod { padding: .35rem .45rem !important; font-weight: 600; text-align: right; background: var(--superficie-2); }

    /* tela cheia (js/tela-cheia.js) */
    html.wf-fs-pagina { overflow: hidden; }
    .wf-quadro.wf-fs-ativo { isolation: auto; }
    .wf-item.wf-fs {
        position: fixed !important; left: 0 !important; top: 0 !important; right: 0 !important; bottom: 0 !important;
        width: 100% !important; height: 100% !important; max-width: none !important; max-height: none !important;
        z-index: 1000; border-radius: 0; background: var(--superficie);
    }
    .wf-item.wf-fs .wf-topo { cursor: default; touch-action: auto; }
    .wf-item.wf-fs .wf-redim { display: none; }
    .wf-item.wf-fs .wf-corpo { overflow: auto; }
    .wf-item.wf-fs .tb-scroll { max-height: none; }

    @media (max-width: 899px) {
        .wf-quadro { display: flex; flex-direction: column; gap: 1rem; min-height: 0 !important; height: auto !important; }
        .wf-item { position: static; width: auto; height: auto; }
        .wf-corpo { overflow: visible; }
        .wf-topo { cursor: default; touch-action: auto; }
        .wf-redim { display: none; }
        .wf-kanban { grid-template-columns: 1fr; }
        .wf-mapa { height: 24rem; }
        .tb-scroll { max-height: 70vh; }
        /* em tela cheia o cartão volta a cobrir a janela, mesmo no celular */
        .wf-item.wf-fs { position: fixed !important; width: 100% !important; height: 100% !important; }
        .wf-item.wf-fs .wf-corpo { overflow: auto; }
    }
</style>

<script type="application/json" id="carteira-cfg">{!! json_encode($cfg, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) !!}</script>
{{-- Precisam vir antes do Alpine iniciar (o Alpine do layout usa defer).
     Ordem: quadro → documentos → carteira → tabela (envolve carteiraAbas) → tela cheia → arquivos --}}
<script src="{{ asset('js/quadro.js') }}?v={{ @filemtime(public_path('js/quadro.js')) }}"></script>
{{-- cartões Gráfico e Hábitos (estende o quadro.js) --}}
@include('partials.graficos')
{{-- cartão Documento (vem da Mente quando cartões ou a área são levados para cá) --}}
@include('partials.documento-estilo')
<script src="{{ asset('js/documentos.js') }}?v={{ @filemtime(public_path('js/documentos.js')) }}"></script>
<script src="{{ asset('js/carteira.js') }}?v={{ @filemtime(public_path('js/carteira.js')) }}"></script>
{{-- cartões Banco de dados, GitHub / VS Code e Tabletop (vêm do Diverso quando cartões ou a área são levados para cá) --}}
@include('partials.tipos-diverso')
<script src="{{ asset('js/tabela.js') }}?v={{ @filemtime(public_path('js/tabela.js')) }}"></script>
<script src="{{ asset('js/tela-cheia.js') }}?v={{ @filemtime(public_path('js/tela-cheia.js')) }}"></script>
<script src="{{ asset('js/arquivos.js') }}?v={{ @filemtime(public_path('js/arquivos.js')) }}"></script>
@if ($modo === 'negocios')
<script src="{{ asset('js/equipe.js') }}?v={{ @filemtime(public_path('js/equipe.js')) }}"></script>
@endif

<div x-data="carteiraAbas()" class="space-y-6">

    <datalist id="wf-canais">
        <template x-for="c in canais()" :key="c"><option :value="c"></option></template>
    </datalist>
    <datalist id="wf-conexoes">
        <option value="Mercado Livre"></option><option value="Shopee"></option><option value="Amazon"></option>
        <option value="Magalu"></option><option value="Meta Ads"></option><option value="Google Ads"></option>
        <option value="TikTok Ads"></option><option value="Pinterest Ads"></option>
    </datalist>

    {{-- Mini cards circulares --}}
    {{-- arrastar as abas muda a ordem (js/abas-ordem.js, salva nas preferências da conta) --}}
    <script src="{{ asset('js/abas-ordem.js') }}?v={{ @filemtime(public_path('js/abas-ordem.js')) }}"></script>
    <nav data-area="{{ $slug ?? 'carteira' }}" class="wf-abas-nav flex flex-wrap gap-x-5 gap-y-4" aria-label="Seções de {{ $area['nome'] }}" x-init="WFAbasOrdem.aplicar(@js($slug ?? 'carteira'), abas)">
        <template x-for="a in abas" :key="a.id">
            <button type="button" class="circ" :data-aba="a.id" draggable="true" @dragstart="WFAbasOrdem.ini($event, a)" @dragend="WFAbasOrdem.fim()" @dragover="WFAbasOrdem.sobre($event)" @drop="WFAbasOrdem.soltar($event, @js($slug ?? 'carteira'), abas, a)" :class="{ 'ativo': aba === a.id, 'wf-novo': novidades[a.id] }" @click="aba = a.id" :aria-pressed="aba === a.id" :title="a.nome">
                <span class="circ-bola">
                    <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" x-html="a.icone"></svg>
                </span>
                <span class="circ-rotulo" x-text="a.nome"></span>
            </button>
        </template>
    </nav>

    {{-- Barra de ferramentas --}}
    <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-xs texto-2" x-text="rotuloSalvo()" aria-live="polite"></p>
        <div class="flex items-center gap-2" x-show="!semQuadro.includes(aba)">
            <button type="button" class="btn-sec wf-so-pc" @click="reorganizar()">Reorganizar</button>
            @include('partials.menu-bloco')
        </div>
    </div>

    <p x-show="msg" x-cloak class="aviso-ok" role="status" x-text="msg"></p>

    @include('partials.pasta-barra')
    <div x-ref="area" class="w-full">

        @if ($modo === 'carteira')
        {{-- ================= CARTEIRA INDIVIDUAL ================= --}}
        @if (\App\Support\CartaoAtivo::mostra('carteira'))
        <section class="wf-quadro" x-show="aba === 'carteira'" x-cloak :style="{ minHeight: alturaQuadro('carteira') + 'px' }">

            <x-carteira.item sec="'carteira'" bid="'cart-resumo'" titulo="Visão geral" :minw="320" :minh="120">
                <div x-data="{ get t() { return mesTotais() } }" class="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div class="wf-stat"><p class="text-xs texto-2">Saldo em todas as contas</p><p class="titulo text-2xl" x-text="brl(saldoTotal())"></p></div>
                    <div class="wf-stat"><p class="text-xs texto-2">Ganhos do mês</p><p class="titulo text-xl" style="color:#4ade80" x-text="brl(t.ganhos)"></p></div>
                    <div class="wf-stat"><p class="text-xs texto-2">Gastos do mês</p><p class="titulo text-xl" style="color:#f87171" x-text="brl(t.gastos)"></p></div>
                    <div class="wf-stat"><p class="text-xs texto-2">Resultado do mês</p><p class="titulo text-xl" :style="{ color: cor(t.saldo) }" x-text="brl(t.saldo)"></p></div>
                </div>
            </x-carteira.item>

            <x-carteira.item sec="'carteira'" bid="'cart-contas'" titulo="Contas e bancos" :minw="280" :minh="260">
                <div class="space-y-4">
                    <p x-show="!estado.contas.length" class="text-sm texto-2">Nenhuma conta ainda.</p>
                    <ul class="space-y-2">
                        <template x-for="c in estado.contas" :key="c.id">
                            <li class="wf-conta" :style="`--c:${c.cor}`">
                                <div class="flex items-center justify-between gap-2">
                                    <div class="min-w-0">
                                        <p class="text-sm font-medium truncate" x-text="c.nome"></p>
                                        <p class="text-xs texto-2 truncate" x-text="c.banco || 'Sem banco'"></p>
                                    </div>
                                    <div class="flex items-center gap-2 shrink-0">
                                        <span class="font-medium text-sm" :style="{ color: cor(saldoConta(c)) }" x-text="brl(saldoConta(c))"></span>
                                        <button type="button" class="mini-btn perigo" title="Excluir conta" @click="remConta(c)">✕</button>
                                    </div>
                                </div>
                            </li>
                        </template>
                    </ul>
                    <div class="pt-3 space-y-2" style="border-top:1px solid var(--linha)">
                        <input class="campo" x-model="cc.nome" placeholder="Nome (ex.: Conta principal)">
                        <div class="grid grid-cols-2 gap-2">
                            <input class="campo" x-model="cc.banco" placeholder="Banco (Nubank, Itaú…)">
                            <input type="number" step="0.01" class="campo" x-model="cc.inicial" placeholder="Saldo inicial">
                        </div>
                        <p class="erro" x-text="ccErro"></p>
                        <button type="button" class="btn" @click="addConta()">Adicionar conta</button>
                    </div>
                </div>
            </x-carteira.item>

            <x-carteira.item sec="'carteira'" bid="'cart-novo'" titulo="Novo lançamento" :minw="280" :minh="320">
                <div class="space-y-3">
                    <div class="flex gap-1.5">
                        <button type="button" class="chip" :class="{ 'ativo': ln.tipo === 'gasto' }" @click="ln.tipo = 'gasto'">Gasto</button>
                        <button type="button" class="chip" :class="{ 'ativo': ln.tipo === 'ganho' }" @click="ln.tipo = 'ganho'">Ganho</button>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <div><label class="rotulo">Valor (R$)</label><input type="number" min="0" step="0.01" class="campo" x-model="ln.valor" @keydown.enter.prevent="registrar()"></div>
                        <div><label class="rotulo">Data</label><input type="date" class="campo" x-model="ln.d"></div>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <div><label class="rotulo">Categoria</label>
                            <select class="campo" x-model="ln.cat"><option value="">Outros</option>
                                <template x-for="c in estado.cats" :key="c"><option :value="c" x-text="c"></option></template>
                            </select></div>
                        <div><label class="rotulo">Conta</label>
                            <select class="campo" x-model="ln.conta"><option value="">Sem conta</option>
                                <template x-for="c in estado.contas" :key="c.id"><option :value="c.id" x-text="c.nome"></option></template>
                            </select></div>
                    </div>
                    <div><label class="rotulo">Descrição</label><input class="campo" x-model="ln.desc" placeholder="Opcional" @keydown.enter.prevent="registrar()"></div>
                    <p class="erro" x-text="lnErro"></p>
                    <button type="button" class="btn w-full" @click="registrar()">Registrar</button>
                </div>
            </x-carteira.item>

            <x-carteira.item sec="'carteira'" bid="'cart-cats'" titulo="Gastos por categoria" :minw="280" :minh="260">
                <div class="space-y-3">
                    <p x-show="!porCategoria().length" class="text-sm texto-2">Sem gastos no filtro do relatório.</p>
                    <template x-for="x in porCategoria()" :key="x.c">
                        <div>
                            <div class="flex justify-between text-sm"><span x-text="x.c"></span><span class="texto-2" x-text="brl(x.v)"></span></div>
                            <div class="wf-hbar mt-1"><span :style="`width:${x.pct}%`"></span></div>
                        </div>
                    </template>
                    <div class="pt-3 flex gap-2" style="border-top:1px solid var(--linha)">
                        <input class="campo" x-model="novaCat" placeholder="Nova categoria" @keydown.enter.prevent="addCat()">
                        <button type="button" class="btn-sec shrink-0" @click="addCat()">Criar</button>
                    </div>
                </div>
            </x-carteira.item>

            <x-carteira.item sec="'carteira'" bid="'cart-relatorio'" titulo="Relatório de gastos" :minw="420" :minh="260">
                <div class="space-y-4">
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <div><label class="rotulo">Período</label>
                            <select class="campo" x-model="fl.per">
                                <option value="mes">Este mês</option><option value="30d">Últimos 30 dias</option>
                                <option value="ano">Este ano</option><option value="tudo">Tudo</option>
                            </select></div>
                        <div><label class="rotulo">Tipo</label>
                            <select class="campo" x-model="fl.tipo">
                                <option value="todos">Todos</option><option value="gasto">Gastos</option><option value="ganho">Ganhos</option>
                            </select></div>
                        <div><label class="rotulo">Categoria</label>
                            <select class="campo" x-model="fl.cat"><option value="">Todas</option>
                                <template x-for="c in estado.cats" :key="c"><option :value="c" x-text="c"></option></template>
                            </select></div>
                        <div><label class="rotulo">Conta</label>
                            <select class="campo" x-model="fl.conta"><option value="">Todas</option>
                                <template x-for="c in estado.contas" :key="c.id"><option :value="c.id" x-text="c.nome"></option></template>
                            </select></div>
                    </div>
                    <div x-data="{ get t() { return totais(filtrados()) } }" class="grid grid-cols-3 gap-3">
                        <div class="wf-stat"><p class="text-xs texto-2">Ganhos</p><p class="font-medium" style="color:#4ade80" x-text="brl(t.ganhos)"></p></div>
                        <div class="wf-stat"><p class="text-xs texto-2">Gastos</p><p class="font-medium" style="color:#f87171" x-text="brl(t.gastos)"></p></div>
                        <div class="wf-stat"><p class="text-xs texto-2">Saldo</p><p class="font-medium" :style="{ color: cor(t.saldo) }" x-text="brl(t.saldo)"></p></div>
                    </div>
                    <p x-show="!filtrados().length" class="text-sm texto-2">Nenhum lançamento com esses filtros.</p>
                    <ul class="space-y-1.5">
                        <template x-for="l in filtrados()" :key="l.id">
                            <li class="wf-linha">
                                <div class="min-w-0">
                                    <p class="truncate"><span x-text="l.cat"></span><span class="texto-2" x-show="l.desc" x-text="' · ' + l.desc"></span></p>
                                    <p class="text-xs texto-2" x-text="dataBR(l.d) + ' · ' + contaNome(l.conta)"></p>
                                </div>
                                <div class="flex items-center gap-2 shrink-0">
                                    <span class="font-medium" :style="{ color: l.tipo === 'ganho' ? '#4ade80' : '#f87171' }"
                                          x-text="(l.tipo === 'ganho' ? '+ ' : '− ') + brl(l.valor)"></span>
                                    <button type="button" class="mini-btn perigo" title="Remover" @click="remLanc(l.id)">✕</button>
                                </div>
                            </li>
                        </template>
                    </ul>
                </div>
            </x-carteira.item>

            {{-- Portfólio profissional (página pública /p/{slug}); morava na aba Loja de Negócios --}}
            @php
                $pfCart = \App\Models\Portfolio::where('user_id', auth()->id())->first();
                $pfNovas = $pfCart ? $pfCart->mensagens()->where('lida', false)->count() : 0;
            @endphp
            <x-carteira.item sec="'carteira'" bid="'cart-portfolio'" titulo="🎨 Portfólio" :minw="280" :minh="160">
                <div class="space-y-2">
                    @if ($pfCart)
                        <p class="text-xs texto-2 break-all">{{ route('portfolio.ver', $pfCart->slug) }}</p>
                        <p class="text-sm">{{ $pfCart->publicado ? 'Publicado' : 'Rascunho (só você vê)' }} · {{ $pfCart->visitas }} {{ $pfCart->visitas === 1 ? 'visita' : 'visitas' }}
                            @if ($pfNovas) · <b>{{ $pfNovas }} {{ $pfNovas === 1 ? 'mensagem nova' : 'mensagens novas' }}</b> @endif</p>
                        <div class="flex flex-wrap gap-2">
                            <a class="btn !py-1.5 !px-3 text-sm" href="{{ route('portfolio.editor') }}">Editar portfólio</a>
                            <a class="btn-sec !py-1.5 !px-3 text-sm" href="{{ route('portfolio.ver', $pfCart->slug) }}" target="_blank" rel="noopener">{{ $pfCart->publicado ? 'Ver página' : 'Ver prévia' }} ↗</a>
                        </div>
                    @else
                        <p class="text-sm texto-2">Monte sua página profissional com projetos, experiência, habilidades, depoimentos e um formulário “Fale comigo”. Dezenas de combinações de tema, letras, fundos (até GIF) e layouts.</p>
                        <a class="btn !py-1.5 !px-3 text-sm inline-block" href="{{ route('portfolio.editor') }}">Criar meu portfólio</a>
                    @endif
                </div>
            </x-carteira.item>

            @include('areas.carteira.partials.blocos', ['sec' => 'carteira'])
        </section>
        @endif

        {{-- ================= INVESTIMENTOS ================= --}}
        @if (\App\Support\CartaoAtivo::mostra('invest'))
        <section class="wf-quadro" x-show="aba === 'invest'" x-cloak :style="{ minHeight: alturaQuadro('invest') + 'px' }">

            <x-carteira.item sec="'invest'" bid="'inv-resumo'" titulo="Resultado dos investimentos" :minw="360" :minh="160">
                <x-slot name="acoes"><button type="button" class="btn-sec" @click="atualizarCotacoes()">Atualizar cotações</button></x-slot>
                <div x-data="{ get t() { return totalInvest() }, get gp() { return ganhosPerdas() } }" class="grid gap-4 md:grid-cols-2">
                    <div class="grid grid-cols-2 gap-3">
                        <div class="wf-stat"><p class="text-xs texto-2">Investido</p><p class="titulo text-lg" x-text="brl(t.investido)"></p></div>
                        <div class="wf-stat"><p class="text-xs texto-2">Valor atual</p><p class="titulo text-lg" x-text="brl(t.valor)"></p></div>
                        <div class="wf-stat"><p class="text-xs texto-2">Ganhos</p><p class="font-medium" style="color:#4ade80" x-text="brl(gp.ganhos)"></p></div>
                        <div class="wf-stat"><p class="text-xs texto-2">Perdas</p><p class="font-medium" style="color:#f87171" x-text="brl(gp.perdas)"></p></div>
                        <div class="wf-stat col-span-2"><p class="text-xs texto-2">Resultado total</p>
                            <p class="titulo text-xl" :style="{ color: cor(t.res) }" x-text="brl(t.res) + ' (' + pc(t.pct) + ')'"></p></div>
                    </div>
                    <div class="space-y-2">
                        <p class="text-xs texto-2">Alocação por tipo</p>
                        <p x-show="!alocacao().length" class="text-sm texto-2">Adicione ativos para ver a distribuição.</p>
                        <template x-for="a in alocacao()" :key="a.t">
                            <div>
                                <div class="flex justify-between text-sm"><span x-text="a.t"></span><span class="texto-2" x-text="pc(a.pct)"></span></div>
                                <div class="wf-hbar mt-1"><span :style="`width:${a.pct}%`"></span></div>
                            </div>
                        </template>
                    </div>
                </div>
                {{-- projeção automática da carteira inteira (soma das projeções de cada ativo em "Meus ativos") --}}
                <div x-show="estado.invest.length" class="inv-projtotal mt-3">
                    <span class="texto-2">Projeção automática em</span>
                    <select class="campo inv-anos" x-model.number="projAnos" aria-label="Anos da projeção">
                        <template x-for="h in horizontes()" :key="h"><option :value="h" x-text="h + (h === 1 ? ' ano' : ' anos')"></option></template>
                    </select>
                    <span>patrimônio <b x-text="brl(projCarteira(projAnos).patrimonio)"></b></span>
                    <span>· renda <b x-text="brl(projCarteira(projAnos).renda)"></b>/mês</span>
                    <span class="texto-2">· juros compostos <b style="color:#4ade80" x-text="'+' + brl(projCarteira(projAnos).ganho)"></b></span>
                </div>
            </x-carteira.item>

            <x-carteira.item sec="'invest'" bid="'inv-novo'" titulo="Novo ativo" :minw="280" :minh="320">
                <div class="space-y-3">
                    <div><label class="rotulo">Ativo</label><input class="campo" x-model="iv.nome" placeholder="PETR4, MXRF11, Tesouro Selic…"></div>
                    <div><label class="rotulo">Tipo</label>
                        <select class="campo" x-model="iv.tipo"><template x-for="t in tiposInvest" :key="t"><option :value="t" x-text="t"></option></template></select></div>
                    <div class="grid grid-cols-3 gap-2">
                        <div><label class="rotulo">Qtd.</label><input type="number" min="0" step="any" class="campo" x-model="iv.qtd"></div>
                        <div><label class="rotulo">Preço médio</label><input type="number" min="0" step="any" class="campo" x-model="iv.pm"></div>
                        <div><label class="rotulo">Preço atual</label><input type="number" min="0" step="any" class="campo" x-model="iv.atual"></div>
                    </div>
                    {{-- parâmetros da projeção: vazios = automáticos (DY do mercado ou suposição do tipo) --}}
                    <div class="grid grid-cols-3 gap-2">
                        <div x-show="!perfil(iv.tipo).taxa"><label class="rotulo" title="Dividend yield ao ano. Vazio: o dos últimos 12 meses (ou a suposição do tipo)">DY % a.a.</label>
                            <input type="number" min="0" step="any" class="campo" x-model="iv.dy" :placeholder="previaNovo() ? fmtN(previaNovo().dy, 1) : fmtN(perfil(iv.tipo).dy, 1)"></div>
                        <div><label class="rotulo" x-text="perfil(iv.tipo).taxa ? 'Taxa % a.a.' : 'Valoriz. % a.a.'"></label>
                            <input type="number" step="any" class="campo" x-model="iv.val" :placeholder="fmtN(perfil(iv.tipo).val, 1)"></div>
                        <div><label class="rotulo">Aporte/mês</label><input type="number" min="0" step="any" class="campo" x-model="iv.aporte" placeholder="0"></div>
                    </div>
                    <label class="flex items-center gap-2 text-xs" x-show="!perfil(iv.tipo).taxa"><input type="checkbox" x-model="iv.reinv"> Reinvestir os dividendos (juros compostos)</label>

                    {{-- simulação ao vivo do que foi digitado --}}
                    <div class="inv-previa" x-show="previaNovo()" x-transition.opacity>
                        <template x-if="previaNovo()">
                            <div class="space-y-1">
                                <p class="text-xs texto-2" x-text="perfil(iv.tipo).txt"></p>
                                <p class="text-xs"><span class="texto-2">Investido</span> <b x-text="brl(previaNovo().a.qtd * previaNovo().a.atual)"></b>
                                    <span x-show="previaNovo().hoje > 0"> · <span class="texto-2">renda hoje</span> <b x-text="brl(previaNovo().hoje)"></b>/mês</span></p>
                                <p class="text-xs"><span class="texto-2">Em 1 ano</span> <b x-text="brl(previaNovo().r1.patrimonioFinal)"></b>
                                    · <span class="texto-2">em 10 anos</span> <b x-text="brl(previaNovo().r10.patrimonioFinal)"></b></p>
                                <p class="text-xs" x-show="previaNovo().r10.rendaMensalFinal > 0"><span class="texto-2">Renda em 10 anos</span> <b x-text="brl(previaNovo().r10.rendaMensalFinal)"></b>/mês
                                    · <span class="texto-2">juros compostos</span> <b style="color:#4ade80" x-text="'+' + brl(previaNovo().r10.ganho)"></b></p>
                                <p class="inv-mini texto-2" x-text="(perfil(iv.tipo).taxa ? 'Taxa ' + pc(previaNovo().val) : 'DY ' + pc(previaNovo().dy) + ' (' + previaNovo().fonte + ') · valorização ' + pc(previaNovo().val)) + ' ao ano'"></p>
                            </div>
                        </template>
                    </div>
                    <p class="erro" x-text="ivErro"></p>
                    <button type="button" class="btn w-full" @click="addInvest()">Adicionar à carteira</button>
                </div>
            </x-carteira.item>

            <x-carteira.item sec="'invest'" bid="'inv-lista'" titulo="Meus ativos" :minw="420" :minh="220">
                <p x-show="!estado.invest.length" class="text-sm texto-2">Nenhum investimento cadastrado.</p>
                <div class="overflow-auto" x-show="estado.invest.length">
                    <table class="wf-tabela">
                        <thead><tr><th>Ativo</th><th>Qtd.</th><th>P. médio</th><th>Atual</th><th>Valor</th><th>Resultado</th><th title="Projeção automática">Em <span x-text="projAnos"></span>a</th><th></th><th></th></tr></thead>
                        {{-- um <tbody> por ativo: a linha do ativo e, aberta, a projeção automática dele --}}
                        <template x-for="a in estado.invest" :key="a.id">
                            <tbody>
                                <tr>
                                    <td><p class="font-medium" x-text="a.nome"></p><p class="text-xs texto-2" x-text="a.tipo"></p></td>
                                    <td><input type="number" min="0" step="any" class="campo wf-num" :value="a.qtd" @change="setQtd(a, $event.target.value)" aria-label="Quantidade"></td>
                                    <td><input type="number" min="0" step="any" class="campo wf-num" :value="a.pm" @change="setPm(a, $event.target.value)" aria-label="Preço médio"></td>
                                    <td><input type="number" min="0" step="any" class="campo wf-num" :value="a.atual" @change="setAtual(a, $event.target.value)" aria-label="Preço atual"></td>
                                    <td x-text="brl(valorAtivo(a))"></td>
                                    <td :style="{ color: cor(resAtivo(a)) }"><span x-text="brl(resAtivo(a))"></span><br><small x-text="pc(resPct(a))"></small></td>
                                    <td class="text-xs"><b x-text="brl(projAtivo(a, projAnos).patrimonioFinal)"></b><br>
                                        <span class="texto-2" x-show="projAtivo(a, projAnos).rendaMensalFinal > 0" x-text="brl(projAtivo(a, projAnos).rendaMensalFinal) + '/mês'"></span></td>
                                    <td><svg x-show="pontosAtivo(a)" viewBox="0 0 100 30" class="w-16 h-6" aria-hidden="true"><polyline :points="pontosAtivo(a)" fill="none" stroke="var(--prim)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></td>
                                    <td class="whitespace-nowrap">
                                        <button type="button" class="mini-btn" :class="{ ativo: projAberto[a.id] }" title="Projeção automática: juros compostos, dividendos e aportes" :aria-expanded="!!projAberto[a.id]" @click="alternarProj(a)">
                                            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/></svg>
                                        </button>
                                        <button type="button" class="mini-btn perigo" title="Remover" @click="remInvest(a)">✕</button>
                                    </td>
                                </tr>
                                <tr x-show="projAberto[a.id]" x-transition.opacity class="inv-projlinha">
                                    <td colspan="9">
                                        <div class="inv-proj">
                                            <div class="space-y-2 min-w-0">
                                                <p class="text-xs" x-text="perfil(a.tipo).txt"></p>
                                                <div class="inv-params">
                                                    <div x-show="!perfil(a.tipo).taxa"><label class="rotulo">DY % a.a.</label>
                                                        <input type="number" min="0" step="any" class="campo wf-num" :value="a.dy ?? ''" :placeholder="fmtN(dyAuto(a).v, 2)" @input="setParam(a, 'dy', $event.target.value)" aria-label="DY ao ano"></div>
                                                    <div><label class="rotulo" x-text="perfil(a.tipo).taxa ? 'Taxa % a.a.' : 'Valoriz. % a.a.'"></label>
                                                        <input type="number" step="any" class="campo wf-num" :value="a.val ?? ''" :placeholder="fmtN(perfil(a.tipo).val, 1)" @input="setParam(a, 'val', $event.target.value)" aria-label="Valorização ou taxa ao ano"></div>
                                                    <div><label class="rotulo">Aporte/mês</label>
                                                        <input type="number" min="0" step="any" class="campo wf-num" :value="a.aporte ?? ''" placeholder="0" @input="setParam(a, 'aporte', $event.target.value)" aria-label="Aporte mensal"></div>
                                                    <label class="flex items-center gap-1.5 text-xs inv-pb" x-show="!perfil(a.tipo).taxa"><input type="checkbox" :checked="a.reinv !== false" @change="a.reinv = $event.target.checked"> Reinvestir</label>
                                                </div>
                                                <p class="inv-mini texto-2" x-text="explicaAtivo(a)"></p>
                                                <p class="text-xs" x-show="numeroMagico(a)">
                                                    <span class="texto-2">Número mágico:</span> <b x-text="numeroMagico(a) + ' cotas'"></b>
                                                    <span class="texto-2" x-text="'(a renda do mês compra 1 cota nova sozinha; você tem ' + a.qtd + ')'"></span>
                                                </p>
                                                <div class="flex flex-wrap gap-2">
                                                    <button type="button" class="chip" @click="simularAtivo(a)">Comparar no simulador</button>
                                                </div>
                                            </div>
                                            <div class="min-w-0">
                                                <table class="wf-tabela inv-projtab">
                                                    <thead><tr><th></th><th>Patrimônio</th><th>Renda/mês</th><th>Dividendos</th><th>Juros compostos</th></tr></thead>
                                                    <tbody>
                                                        <tr><td class="texto-2">Hoje</td><td x-text="brl(valorAtivo(a))"></td><td x-text="brl(rendaHoje(a))"></td><td>—</td><td>—</td></tr>
                                                        <template x-for="h in horizontes()" :key="h">
                                                            <tr :class="{ 'font-medium': h === projAnos }">
                                                                <td class="texto-2" x-text="h + (h === 1 ? ' ano' : ' anos')"></td>
                                                                <td x-text="brl(projAtivo(a, h).patrimonioFinal)"></td>
                                                                <td x-text="brl(projAtivo(a, h).rendaMensalFinal)"></td>
                                                                <td x-text="brl(projAtivo(a, h).dividendosRecebidos)"></td>
                                                                <td style="color:#4ade80" x-text="'+' + brl(projAtivo(a, h).ganho)"></td>
                                                            </tr>
                                                        </template>
                                                    </tbody>
                                                </table>
                                                <svg viewBox="0 0 100 40" preserveAspectRatio="none" class="w-full inv-projgraf mt-2" role="img" :aria-label="'Projeção de ' + a.nome + ' em ' + projAnos + ' anos'">
                                                    <polyline :points="pontosProj(a).apo" fill="none" stroke="var(--tinta-2)" stroke-width="1.2" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>
                                                    <polyline :points="pontosProj(a).pat" fill="none" stroke="var(--prim)" stroke-width="2.2" vector-effect="non-scaling-stroke"/>
                                                </svg>
                                                <p class="inv-mini texto-2" x-text="'Linha: patrimônio em ' + projAnos + ' anos · tracejado: total aportado'"></p>
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            </tbody>
                        </template>
                    </table>
                    <p class="inv-mini texto-2 mt-2">Projeção automática com DY, valorização e aportes constantes, sem impostos, taxas e inflação. Não é recomendação de investimento.</p>
                </div>
            </x-carteira.item>

            <x-carteira.item sec="'invest'" bid="'inv-radar'" titulo="Radar: oportunidades para acompanhar" :minw="360" :minh="220">
                <div class="space-y-4">
                    <div class="grid gap-2 md:grid-cols-[8rem_1fr_8rem_auto]">
                        <input class="campo" x-model="rd.ticker" placeholder="Ticker">
                        <input class="campo" x-model="rd.tese" placeholder="Por que é um bom investimento? (tese)">
                        <input type="number" min="0" step="any" class="campo" x-model="rd.alvo" placeholder="Preço-alvo">
                        <button type="button" class="btn" @click="addRadar()">Adicionar</button>
                    </div>
                    <p x-show="!estado.radar.length" class="text-sm texto-2">Anote aqui os ativos que você quer comprar e o preço em que faria sentido.</p>
                    <ul class="grid gap-2 md:grid-cols-2">
                        <template x-for="x in estado.radar" :key="x.id">
                            <li class="wf-linha">
                                <div class="min-w-0">
                                    <p class="font-medium" x-text="x.ticker"></p>
                                    <p class="text-xs texto-2" x-text="x.tese || 'Sem tese'"></p>
                                    <p class="text-xs texto-2" x-show="x.alvo > 0" x-text="'Alvo: ' + brl(x.alvo)"></p>
                                </div>
                                <div class="flex items-center gap-2 shrink-0">
                                    <span class="chip" x-text="radarTxt(x)"></span>
                                    <button type="button" class="mini-btn perigo" title="Remover" @click="remRadar(x.id)">✕</button>
                                </div>
                            </li>
                        </template>
                    </ul>
                </div>
            </x-carteira.item>

            @include('areas.carteira.partials.investimentos-mercado')

            @include('areas.carteira.partials.blocos', ['sec' => 'invest'])
        </section>
        @endif

        @endif

        @if ($modo === 'negocios')
        {{-- ================= NEGÓCIOS ================= --}}
        @if (\App\Support\CartaoAtivo::mostra('negocios'))
        <section class="wf-quadro" x-show="aba === 'negocios'" x-cloak :style="{ minHeight: alturaQuadro('negocios') + 'px' }">

            <x-carteira.item sec="'negocios'" bid="'neg-negocios'" titulo="Meus negócios" :minw="280" :minh="300">
                <div class="space-y-4">
                    <p x-show="!estado.negocios.length" class="text-sm texto-2">Crie seu primeiro negócio abaixo.</p>
                    <ul class="space-y-2">
                        <template x-for="n in estado.negocios" :key="n.id">
                            <li class="wf-linha cursor-pointer" :style="estado.negAtivo === n.id ? 'border-color:var(--prim)' : ''" @click="estado.negAtivo = n.id">
                                <div class="min-w-0"><p class="font-medium truncate" x-text="n.nome"></p><p class="text-xs texto-2" x-text="formatoNome(n.formato) + (n.comLoja ? ' · soma a loja' : '')"></p></div>
                                <button type="button" class="mini-btn perigo" title="Excluir negócio" @click.stop="remNegocio(n)">✕</button>
                            </li>
                        </template>
                    </ul>
                    {{-- pedidos pagos da loja virtual contam como vendas do negócio escolhido --}}
                    <label class="flex items-start gap-2 text-xs texto-2" x-show="neg() && lojaVendas.length">
                        <input type="checkbox" class="mt-0.5" :checked="neg()?.comLoja" @change="neg().comLoja = $event.target.checked">
                        <span x-text="'Somar os ' + lojaVendas.length + ' pedidos pagos da loja às vendas de ' + (neg()?.nome || '')"></span>
                    </label>
                    <div class="pt-3 space-y-2" style="border-top:1px solid var(--linha)">
                        <input class="campo" x-model="nv.nome" placeholder="Nome do negócio" @keydown.enter.prevent="addNegocio()">
                        <select class="campo" x-model="nv.formato"><template x-for="f in formatos" :key="f.id"><option :value="f.id" x-text="f.nome"></option></template></select>
                        <p class="erro" x-text="nvErro"></p>
                        <button type="button" class="btn w-full" @click="addNegocio()">Criar negócio</button>
                    </div>
                </div>
            </x-carteira.item>

            <x-carteira.item sec="'negocios'" bid="'neg-resumo'" titulo="Resumo do mês" :minw="360" :minh="150">
                <p class="text-xs texto-2 mb-3 flex flex-wrap gap-x-2" x-show="neg() && temFiltro()" x-cloak><span x-text="'Filtro: ' + filtroTexto(neg())"></span><button type="button" class="link-prim" @click="limparFiltro()">Limpar</button></p>
                <p x-show="!neg()" class="text-sm texto-2">Selecione ou crie um negócio.</p>
                <template x-if="neg()">
                    <div x-data="{ get k() { return kpisNeg(neg()) } }" class="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div class="wf-stat"><p class="text-xs texto-2">Vendas</p><p class="titulo text-lg" x-text="brl(k.vendas)"></p></div>
                        <div class="wf-stat"><p class="text-xs texto-2">Custos</p><p class="titulo text-lg" x-text="brl(k.custos)"></p><p class="text-xs texto-2" x-show="k.cmv > 0" x-text="'inclui ' + brl(k.cmv) + ' de custo dos produtos'"></p></div>
                        <div class="wf-stat"><p class="text-xs texto-2">Lucro</p><p class="titulo text-lg" :style="{ color: cor(k.lucro) }" x-text="brl(k.lucro)"></p></div>
                        <div class="wf-stat"><p class="text-xs texto-2">Margem · Ticket</p><p class="font-medium" x-text="pc(k.margem) + ' · ' + brl(k.ticket)"></p></div>
                    </div>
                </template>
            </x-carteira.item>

            <x-carteira.item sec="'negocios'" bid="'neg-lanc'" titulo="Lançar venda ou custo" :minw="360" :minh="190">
                <p x-show="!neg()" class="text-sm texto-2">Selecione um negócio para lançar movimentações.</p>
                <template x-if="neg()">
                    <div class="space-y-3">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button" class="chip" :class="{ 'ativo': !cad.aberto && mv.modo === 'venda' }" @click="mv.modo = 'venda'; cad.aberto = ''">Venda</button>
                            <button type="button" class="chip" :class="{ 'ativo': !cad.aberto && mv.modo === 'custo' }" @click="mv.modo = 'custo'; cad.aberto = ''">Custo</button>
                            <span class="text-xs texto-2 ml-auto">Cadastrar:</span>
                            <button type="button" class="chip" :class="{ 'ativo': cad.aberto === 'produtos' }" :aria-pressed="cad.aberto === 'produtos'" @click="abrirCad('produtos')">Produtos</button>
                            <button type="button" class="chip" :class="{ 'ativo': cad.aberto === 'canais' }" :aria-pressed="cad.aberto === 'canais'" @click="abrirCad('canais')">Canais</button>
                            <button type="button" class="chip" :class="{ 'ativo': cad.aberto === 'cats' }" :aria-pressed="cad.aberto === 'cats'" @click="abrirCad('cats')">Categorias de custo</button>
                        </div>
                        @include('areas.negocios.partials.cadastros')
                        <div class="space-y-3" x-show="!cad.aberto">
                        {{-- venda de um produto do catálogo (Negócios › Produtos): preço, custo e margem vêm de lá e o estoque baixa --}}
                        <template x-if="mv.modo === 'venda' && prod.lista.length">
                            <div class="grid gap-2 md:grid-cols-5 items-center">
                                <select class="campo md:col-span-3" x-model="mv.produto" @change="escolherProduto()" aria-label="Produto do catálogo">
                                    <option value="">Produto do catálogo (opcional)</option>
                                    <template x-for="p in prod.lista" :key="p.id">
                                        <option :value="String(p.id)" x-text="p.nome + (p.sku ? ' · ' + p.sku : '') + ' · ' + brl(p.preco) + (p.estoque !== null ? ' · ' + p.estoque + ' em estoque' : '')"></option>
                                    </template>
                                </select>
                                <input type="number" min="1" step="1" class="campo" x-model="mv.qtd" @input="escolherProduto()" :disabled="!mv.produto" aria-label="Quantidade" title="Quantidade">
                                <p class="text-xs texto-2 md:col-span-1" x-show="mv.produto" x-data="{ get pv() { return previaVenda() } }">
                                    <span x-show="pv && pv.custo !== null" x-text="pv ? 'custo ' + brl(pv.custo) + ' · margem ' + margemTexto(pv.margem) : ''"></span>
                                    <span x-show="pv && pv.custo === null">sem custo cadastrado</span>
                                    <span x-show="pv && pv.falta" style="color:#ef4444" x-text="pv ? ' · só ' + pv.estoque + ' em estoque' : ''"></span>
                                </p>
                            </div>
                        </template>
                        <p class="text-xs texto-2" x-show="mv.modo === 'venda' && prod.carregado && !prod.lista.length">
                            Cadastre seus produtos em <button type="button" class="link-prim" @click="abrirCad('produtos')">Produtos</button> para o preço vir sozinho e o estoque baixar a cada venda.
                        </p>
                        <div class="grid gap-2 md:grid-cols-5">
                            <input type="date" class="campo" x-model="mv.d" aria-label="Data">
                            <input class="campo md:col-span-2" x-model="mv.item" :placeholder="mv.modo === 'venda' ? 'Item vendido' : 'Descrição do custo'">
                            <input type="number" min="0" step="0.01" class="campo" x-model="mv.valor" placeholder="R$" @keydown.enter.prevent="registrarMov()">
                            <template x-if="mv.modo === 'venda'"><input class="campo" list="wf-canais" x-model="mv.canal" placeholder="Canal"></template>
                            <template x-if="mv.modo === 'custo'">
                                <select class="campo" x-model="mv.cat"><template x-for="c in catsCusto()" :key="c"><option :value="c" :selected="mv.cat === c" x-text="c"></option></template></select>
                            </template>
                        </div>
                        <div class="flex items-center gap-3">
                            <button type="button" class="btn" @click="registrarMov()" :disabled="mvEnviando" x-text="mvEnviando ? 'Lançando…' : 'Lançar'">Lançar</button>
                            <p class="erro" x-text="mvErro"></p>
                        </div>
                        </div>
                    </div>
                </template>
            </x-carteira.item>

            <x-carteira.item sec="'negocios'" bid="'neg-caixa'" titulo="Fluxo de caixa" :minw="320" :minh="240">
                <p x-show="!neg()" class="text-sm texto-2">Selecione um negócio.</p>
                <template x-if="neg()">
                    <div x-data="{ get c() { return caixaNeg(neg()) } }" class="space-y-3">
                        <div class="wf-stat"><p class="text-xs texto-2">Saldo em caixa</p><p class="titulo text-2xl" :style="{ color: cor(c.saldo) }" x-text="brl(c.saldo)"></p></div>
                        {{-- filtros: valem também no Resumo e no Dashboard (carteira.js, movsFiltrados) --}}
                        <div class="wf-stat space-y-2" role="group" aria-label="Filtros">
                            <div class="grid gap-2" style="grid-template-columns:repeat(auto-fit,minmax(8.5rem,1fr))">
                                <label class="text-xs texto-2">Dia<input type="date" class="campo" x-model="fn.dia" @change="if (fn.dia) fn.mes = ''"></label>
                                <label class="text-xs texto-2">Mês<input type="month" class="campo" x-model="fn.mes" placeholder="AAAA-MM" pattern="[0-9]{4}-[0-9]{2}" @change="if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(fn.mes)) fn.mes = ''; if (fn.mes) fn.dia = ''"></label>
                                <label class="text-xs texto-2">Canal
                                    <select class="campo" x-model="fn.canal">
                                        <option value="">Todos</option>
                                        <template x-for="k in canaisUsados(neg())" :key="k.id"><option :value="k.id" :selected="fn.canal === k.id" x-text="k.nome"></option></template>
                                        <option value="-">Sem canal</option>
                                    </select>
                                </label>
                                <div class="text-xs texto-2">Preço (R$)
                                    <div class="flex gap-1">
                                        <input type="number" min="0" step="0.01" class="campo min-w-0" x-model="fn.min" placeholder="de" aria-label="Preço mínimo">
                                        <input type="number" min="0" step="0.01" class="campo min-w-0" x-model="fn.max" placeholder="até" aria-label="Preço máximo">
                                    </div>
                                </div>
                            </div>
                            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" x-show="temFiltro()">
                                <span x-text="c.itens.length + (c.itens.length === 1 ? ' lançamento' : ' lançamentos')"></span>
                                <span style="color:#4ade80" x-text="'+ ' + brl(c.entradas)"></span>
                                <span style="color:#f87171" x-text="'− ' + brl(c.saidas)"></span>
                                <span class="texto-2" x-show="fn.canal">Custos não têm canal e ficam de fora.</span>
                                <button type="button" class="link-prim ml-auto" @click="limparFiltro()">Limpar filtros</button>
                            </div>
                        </div>
                        <p x-show="!c.itens.length" class="text-sm texto-2" x-text="temFiltro() ? 'Nenhum lançamento com esse filtro.' : 'Sem movimentações ainda.'"></p>
                        <ul class="space-y-1.5">
                            <template x-for="m in c.itens" :key="m.id">
                                <li class="wf-linha">
                                    <div class="min-w-0"><p class="truncate" x-text="m.desc"></p><p class="text-xs texto-2" x-text="dataBR(m.d) + ' · saldo ' + brl(m.saldo)"></p></div>
                                    <div class="flex items-center gap-2 shrink-0">
                                        <span class="font-medium" :style="{ color: m.v >= 0 ? '#4ade80' : '#f87171' }" x-text="(m.v >= 0 ? '+ ' : '− ') + brl(Math.abs(m.v))"></span>
                                        <button type="button" class="mini-btn perigo" title="Remover" x-show="!m.loja" @click="remMov(neg(), m)">✕</button>
                                        <a class="text-xs link-prim" x-show="m.loja" href="{{ route('carteira.loja', ['aba' => 'pedidos']) }}" title="Pedido da loja: muda na página da loja">loja</a>
                                    </div>
                                </li>
                            </template>
                        </ul>
                    </div>
                </template>
            </x-carteira.item>

            <x-carteira.item sec="'negocios'" bid="'neg-dash'" titulo="Dashboard" :minw="320" :minh="240">
                <x-slot name="acoes"><button type="button" class="btn-sec" x-show="neg()" @click="addGrafico()">+ Gráfico</button></x-slot>
                <p class="text-xs texto-2 mb-3 flex flex-wrap gap-x-2" x-show="neg() && temFiltro()" x-cloak><span x-text="'Filtro: ' + filtroTexto(neg())"></span><button type="button" class="link-prim" @click="limparFiltro()">Limpar</button></p>
                <p x-show="!neg()" class="text-sm texto-2">Selecione um negócio.</p>
                <template x-if="neg()">
                    <div class="space-y-4">
                        <template x-for="g in neg().graficos" :key="g.id">
                            <div class="wf-ref card p-3 space-y-2" x-data="{ get s() { return serieGrafico(neg(), g) } }">
                                <div class="flex items-center gap-2">
                                    <input class="wf-titulo flex-1" x-model="g.titulo" aria-label="Título do gráfico">
                                    <button type="button" class="mini-btn perigo" title="Remover gráfico" @click="remGrafico(neg(), g.id)">✕</button>
                                </div>
                                <div class="flex flex-wrap gap-2">
                                    <select class="campo wf-link-sel" x-model="g.metrica"><option value="vendas">Vendas</option><option value="custos">Custos</option><option value="lucro">Lucro</option></select>
                                    <select class="campo wf-link-sel" x-model="g.janela" x-show="!fn.dia && !fn.mes"><option value="7d">7 dias</option><option value="4s">4 semanas</option><option value="6m">6 meses</option></select>
                                    <select class="campo wf-link-sel" x-model="g.estilo"><option value="barras">Barras</option><option value="linha">Linha</option></select>
                                </div>
                                <template x-if="g.estilo === 'barras'">
                                    <div class="wf-grafico">
                                        <template x-for="(i, k) in s.itens" :key="k">
                                            <div class="col" :title="brl(i.v)"><div :class="{ 'neg': i.neg }" :style="`height:${i.h}%`"></div><small x-text="i.l"></small></div>
                                        </template>
                                    </div>
                                </template>
                                <template x-if="g.estilo === 'linha'">
                                    <div>
                                        <svg viewBox="0 0 100 40" class="w-full h-24" preserveAspectRatio="none" aria-hidden="true"><polyline :points="s.pontos" fill="none" stroke="var(--prim)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
                                        <div class="flex justify-between"><template x-for="(i, k) in s.itens" :key="k"><small class="texto-2" x-text="i.l"></small></template></div>
                                    </div>
                                </template>
                                <p class="text-xs texto-2" x-text="'Total no período: ' + brl(s.total)"></p>
                            </div>
                        </template>
                    </div>
                </template>
            </x-carteira.item>

            <x-carteira.item sec="'negocios'" bid="'neg-conexoes'" titulo="Marketplaces e tráfego" :minw="360" :minh="220">
                <p x-show="!neg()" class="text-sm texto-2">Selecione um negócio para vincular marketplaces e geradores de tráfego.</p>
                <template x-if="neg()">
                    <div class="space-y-4">
                        <div class="grid gap-2 md:grid-cols-[10rem_1fr_8rem_1fr_auto]">
                            <select class="campo" x-model="cn.tipo"><option value="marketplace">Marketplace</option><option value="trafego">Gerador de tráfego</option></select>
                            <input class="campo" list="wf-conexoes" x-model="cn.nome" placeholder="Mercado Livre, Meta Ads…">
                            <input type="number" min="0" step="0.01" class="campo" x-model="cn.gasto" placeholder="Gasto/mês">
                            <input class="campo" x-model="cn.nota" placeholder="Nota (loja, campanha…)">
                            <button type="button" class="btn" @click="addConexao()">Vincular</button>
                        </div>
                        <p x-show="!neg().conexoes.length" class="text-sm texto-2">Nenhuma conexão ainda.</p>
                        <ul class="grid gap-2 md:grid-cols-2">
                            <template x-for="c in neg().conexoes" :key="c.id">
                                <li class="wf-linha">
                                    <div class="min-w-0">
                                        <p class="font-medium truncate" x-text="c.nome"></p>
                                        <p class="text-xs texto-2" x-text="(c.tipo === 'trafego' ? 'Tráfego' : 'Marketplace') + (c.gasto ? ' · ' + brl(c.gasto) + '/mês' : '') + (c.nota ? ' · ' + c.nota : '')"></p>
                                    </div>
                                    <div class="flex items-center gap-2 shrink-0">
                                        <button type="button" class="link-prim text-xs" x-show="c.gasto > 0"
                                                @click="neg().custos.push({ id: uid(), d: hoje(), nome: c.nome, valor: c.gasto, cat: c.tipo === 'trafego' ? 'Tráfego' : 'Impostos e taxas' }); aviso('Custo lançado.')">Lançar custo</button>
                                        <label class="text-xs flex items-center gap-1"><input type="checkbox" x-model="c.ativa"> ativa</label>
                                        <button type="button" class="mini-btn perigo" title="Desvincular" @click="remConexao(neg(), c.id)">✕</button>
                                    </div>
                                </li>
                            </template>
                        </ul>
                    </div>
                </template>
            </x-carteira.item>

            {{-- Lógica própria da pessoa (script, planilha, n8n/Make/Zapier, sistema da loja) lança vendas e custos (NegociosApiController) --}}
            <x-carteira.item sec="'negocios'" bid="'neg-api'" titulo="🔌 Conectar seu sistema (lógica própria)" :minw="360" :minh="260">
                <div class="space-y-3 text-sm" x-init="apiCarregar()">
                    <p class="texto-2">Seu próprio código, planilha ou automação (n8n, Make, Zapier, o sistema da sua loja, um bot) pode <b>lançar vendas e custos</b> nos seus negócios e <b>ler o resumo do mês</b>. É só um endereço com uma chave secreta: nada de dados de demonstração.</p>
                    <ol class="list-decimal pl-5 space-y-1 texto-2">
                        <li><b>Gere a chave</b> aqui embaixo e guarde no seu sistema.</li>
                        <li>Mande um <b>POST</b> com a venda ou o custo (exemplos prontos abaixo, já com a sua chave).</li>
                        <li>O lançamento aparece em <b>Lançar venda ou custo</b>, no caixa e no dashboard do negócio (recarregue a página se ela já estava aberta).</li>
                    </ol>
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-xs px-2 py-0.5 rounded-full" :style="api.ligado ? 'background:#16a34a33;color:#4ade80' : 'background:#6b728033'" x-text="api.ligado ? 'Ligado' : 'Desligado'"></span>
                        <button type="button" class="btn !py-1.5 !px-3" @click="apiGerar()" :disabled="api.ocupado" x-text="api.ligado ? 'Gerar outra chave' : 'Gerar chave'"></button>
                        <button type="button" class="btn-sec !py-1.5 !px-3" x-show="api.chave" @click="apiTestar()" :disabled="api.ocupado">Testar a conexão</button>
                        <button type="button" class="btn-sec !py-1.5 !px-3" x-show="api.ligado" @click="apiDesligar()" :disabled="api.ocupado">Desligar</button>
                    </div>
                    <div x-show="api.chave" x-cloak class="space-y-1">
                        <label class="text-xs texto-2">Sua chave (aparece só agora)</label>
                        <div class="flex gap-2"><input class="campo flex-1 font-mono text-xs" readonly :value="api.chave" @focus="$event.target.select()"><button type="button" class="btn-sec !py-1 !px-3" @click="apiCopiar(api.chave)">Copiar</button></div>
                    </div>
                    <p class="text-xs" style="color:#4ade80" x-show="api.ok" x-text="api.ok"></p>
                    <p class="erro" x-show="api.erro" x-text="api.erro"></p>
                    <div class="space-y-1">
                        <div class="flex flex-wrap gap-1">
                            <template x-for="l in [['curl', 'Terminal (curl)'], ['js', 'JavaScript'], ['py', 'Python'], ['sheets', 'Google Planilhas']]" :key="l[0]">
                                <button type="button" class="btn-sec !py-1 !px-2 text-xs" :class="api.ling === l[0] ? '!border-[var(--prim)]' : ''" @click="api.ling = l[0]" x-text="l[1]"></button>
                            </template>
                            <button type="button" class="link-prim text-xs ml-auto" @click="apiCopiar(apiExemplo())">Copiar exemplo</button>
                        </div>
                        <pre class="text-xs p-2 rounded overflow-auto" style="background:var(--superficie-2);border:1px solid var(--linha);max-height:12rem" x-text="apiExemplo()"></pre>
                    </div>
                    <details class="text-xs texto-2">
                        <summary class="cursor-pointer">Campos e respostas</summary>
                        <ul class="list-disc pl-5 mt-1 space-y-0.5">
                            <li><code>POST <span x-text="(api.base || '/api/negocios') + '/lancamentos'"></span></code>: <code>tipo</code> (venda ou custo), <code>valor</code>, <code>descricao</code>; opcionais <code>data</code> (AAAA-MM-DD), <code>canal</code> (vendas), <code>categoria</code> (custos), <code>negocio</code> (nome ou id; sem ele vai para o negócio aberto) e <code>id_externo</code> (o mesmo id não lança duas vezes).</li>
                            <li><code>GET <span x-text="api.base || '/api/negocios'"></span></code>: seus negócios com vendas, custos e lucro do mês, para a sua lógica decidir o que fazer.</li>
                            <li>Sempre com o cabeçalho <code>Authorization: Bearer SUA_CHAVE</code>. Chave errada ou desligada: 401. Até 120 pedidos por minuto.</li>
                        </ul>
                    </details>
                </div>
            </x-carteira.item>

            @include('areas.carteira.partials.blocos', ['sec' => 'negocios'])
        </section>
        @endif

        @endif

        {{-- ================= TAREFAS (mesmo layout das outras áreas) ================= --}}
        @if (\App\Support\CartaoAtivo::mostra('tarefas'))
        <section class="wf-quadro" x-show="aba === 'tarefas'" x-cloak :style="{ minHeight: alturaQuadro('tarefas') + 'px' }">

            <x-carteira.item sec="'tarefas'" bid="'tarefa-form'" titulo="Nova tarefa" :minw="260" :minh="200">
                @include('areas.partials.formulario', [
                    'slug'        => $slug,
                    'placeholder' => $modo === 'negocios' ? 'Ex.: Responder pedido, ligar para cliente…' : 'Ex.: Pagar fatura, revisar investimentos…',
                ])
            </x-carteira.item>

            <x-carteira.item sec="'tarefas'" bid="'tarefa-lista'" titulo="Tarefas" :minw="320" :minh="200">
                @include('areas.partials.lista', [
                    'tarefas' => $tarefas,
                    'vazio'   => 'Nenhuma tarefa ainda.',
                ])
            </x-carteira.item>

            @include('areas.carteira.partials.blocos', ['sec' => 'tarefas'])
        </section>
        @endif


        @if ($modo === 'negocios')
        {{-- ================= DOCUMENTOS ================= --}}
        @if (\App\Support\CartaoAtivo::mostra('docs'))
        <section class="wf-quadro" x-show="aba === 'docs'" x-cloak :style="{ minHeight: alturaQuadro('docs') + 'px' }">

            {{-- Lista, editor (Conteúdo / Estilo / Página), prévia e tela cheia --}}
            @include('areas.carteira.partials.documentos')

            @include('areas.carteira.partials.blocos', ['sec' => 'docs'])
        </section>
        @endif

        {{-- ================= CLIENTES, LOJA E MARKETPLACES, EQUIPE ================= --}}
        @include('areas.negocios.partials.secoes')
        @endif

        {{-- ================= QUADRO LIVRE (só blocos) =================
             As abas "Trabalho" e "Mapa mental" saíram em 09/11/2026: os cartões delas vieram para cá (App\Support\AbasRetiradas).
             O cartão "Projetos" (da antiga aba Trabalho) aparece aqui só para quem tem projetos (carteira.js, projetosNoLivre). --}}
        @if (\App\Support\CartaoAtivo::mostra('livre'))
        <section class="wf-quadro" x-show="aba === 'livre'" x-cloak :style="{ minHeight: alturaQuadro('livre') + 'px' }">
            <p x-show="!blocosDe('livre').length && !projetosNoLivre" class="text-sm texto-2">
                Quadro vazio. Use “+ Bloco” para adicionar texto, tabela, lista, imagem ou mapa mental — ou arraste arquivos (.md, .txt, .csv, imagens, .wf.json) para cá.
            </p>
            @if ($modo === 'carteira')
            <template x-if="projetosNoLivre">
                <x-carteira.item sec="'livre'" bid="'projetos'" titulo="Projetos" :minw="480" :minh="260">
                    <x-slot name="acoes">
                        <input class="campo !w-44 !py-1" x-model="novoProj" placeholder="Novo projeto" @keydown.enter.prevent="addProjeto()" aria-label="Novo projeto">
                        <button type="button" class="btn" @click="addProjeto()">+</button>
                    </x-slot>
                    <div class="wf-kanban">
                        <template x-for="col in colunas" :key="col.id">
                            <div class="wf-col-k">
                                <div class="flex justify-between"><h3 class="titulo text-sm" x-text="col.nome"></h3><span class="text-xs texto-2" x-text="projDe(col.id).length"></span></div>
                                <template x-for="p in projDe(col.id)" :key="p.id">
                                    <div class="wf-proj space-y-1.5">
                                        <div class="flex items-center gap-1">
                                            <input class="wf-cel font-medium flex-1" x-model="p.nome" aria-label="Nome do projeto">
                                            <button type="button" class="mini-btn" x-show="col.id !== 'fazer'" title="Voltar" @click="moverProj(p, -1)">←</button>
                                            <button type="button" class="mini-btn" x-show="col.id !== 'feito'" title="Avançar" @click="moverProj(p, 1)">→</button>
                                            <button type="button" class="mini-btn perigo" title="Remover" @click="remProj(p.id)">✕</button>
                                        </div>
                                        <textarea class="campo" rows="2" x-model="p.nota" placeholder="Notas"></textarea>
                                        <select class="campo wf-link-sel" x-model="p.doc" aria-label="Documento do projeto">
                                            <option value="">Sem documento</option>
                                            <template x-for="d in estado.docs" :key="d.id"><option :value="d.id" x-text="d.titulo"></option></template>
                                        </select>
                                        <button type="button" class="link-prim text-xs" x-show="p.doc" @click="abrirLink({ t: 'doc', id: p.doc })">Abrir documento</button>
                                        {{-- Anexos externos --}}
                                        <div class="space-y-1" x-data="{ link: '' }">
                                            <template x-for="a in (p.anexos || [])" :key="a.id">
                                                <div class="flex items-center gap-1 text-xs">
                                                    <button type="button" class="link-prim truncate flex-1 text-left" :title="a.nome" @click="abrirAnexo(a)"
                                                            x-text="(a.tipo === 'link' ? '🔗 ' : '📎 ') + a.nome"></button>
                                                    <button type="button" class="mini-btn perigo" title="Remover anexo" @click="remAnexo(p, a.id)">✕</button>
                                                </div>
                                            </template>
                                            <div class="flex items-center gap-1.5 pt-1">
                                                <label class="link-prim text-xs cursor-pointer">+ Arquivo
                                                    <input type="file" class="hidden" accept=".pdf,.doc,.docx,.odt,.rtf,.txt"
                                                        @change="anexarArquivo(p, $event.target.files[0]); $event.target.value = ''">
                                                </label>
                                                <input class="campo !py-0.5 !text-xs flex-1 min-w-0" x-model="link" placeholder="ou cole um link (Google Docs…)"
                                                    @keydown.enter.prevent="anexarLink(p, link); link = ''">
                                            </div>
                                        </div>
                                    </div>
                                </template>
                            </div>
                        </template>
                    </div>
                </x-carteira.item>
            </template>
            @endif
            @include('areas.carteira.partials.blocos', ['sec' => 'livre'])
        </section>
        @endif
    </div>
</div>
@include('areas.partials.blocos-iguais')
@endsection