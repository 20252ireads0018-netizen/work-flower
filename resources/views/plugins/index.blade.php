@extends('layouts.app')

@section('titulo', 'Plugins')
@section('subtitulo', 'Outros apps da Web-Sight dentro do Work Flower, como abas da sua conta. Baixe pelo app instalado.')

@section('conteudo')
@php
    $logado = auth()->check();
    $usados = count($instalados);
@endphp
@if ($logado)<p class="texto-2 text-sm mb-3">Não sabe por onde começar? <a href="{{ route('recepcao') }}" class="underline">Monte um workflow pelo que você veio fazer</a>.</p>@endif
<style>
    .pl-grade { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); }
    .pl-card { position: relative; display: flex; flex-direction: column; gap: .7rem; padding: 1.1rem; border-radius: 1rem; background: var(--superficie);
        border: 1px solid var(--linha); border-top: 3px solid var(--c); }
    .pl-card.breve { opacity: .62; }
    .pl-ico { width: 2.6rem; height: 2.6rem; border-radius: .8rem; display: grid; place-items: center; flex: none;
        background: color-mix(in srgb, var(--c) 18%, var(--superficie)); color: var(--c); }
    .pl-ico svg { width: 1.4rem; height: 1.4rem; }
    .pl-selo { font-size: .68rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; padding: .15rem .55rem; border-radius: 9999px;
        background: color-mix(in srgb, var(--c) 22%, transparent); color: var(--tinta); }
    .pl-aviso { padding: .8rem 1rem; border-radius: .8rem; font-size: .9rem; border: 1px solid var(--prim-linha); background: var(--prim-suave); }
    .pl-erro { padding: .8rem 1rem; border-radius: .8rem; font-size: .9rem; color: #fecaca; background: color-mix(in srgb, #dc2626 18%, transparent);
        border: 1px solid color-mix(in srgb, #dc2626 45%, transparent); }
</style>

<div class="space-y-5">
    @if (session('erro'))<p class="pl-erro" role="alert">{{ session('erro') }}</p>@endif

    @if (! $logado)
        <p class="pl-aviso"><a class="link-prim" href="{{ route('login') }}">Entre</a> ou <a class="link-prim" href="{{ Route::has('registro') ? route('registro') : route('login') }}">crie sua conta grátis</a> para baixar plugins.</p>
    @else
        <div class="pl-aviso flex flex-wrap items-center gap-3">
            <span class="flex-1 min-w-0">
                @if ($ilimitado)
                    Seu plano baixa <b>quantos plugins quiser</b>. Você tem {{ $usados }}.
                @else
                    Plano gratuito: <b>{{ $usados }} de {{ \App\Support\Plugins::LIMITE_GRATIS }}</b> plugins. Nos planos pagos não há limite.
                @endif
            </span>
            @unless ($ilimitado)<a href="{{ route('planos') }}" class="btn-sec !py-1 text-sm">Ver planos</a>@endunless
        </div>
        <p class="pl-aviso" x-data x-show="!(window.wfApp && window.wfApp.instalado) && !{{ $peloApp ? 'true' : 'false' }}" x-cloak>
            Os plugins são baixados <b>pelo app do Work Flower</b>. Instale o app (computador ou celular) e abra esta página por ele.
            <button type="button" class="btn !py-1 text-sm ml-2" data-wf-instalar>Baixar o app</button>
        </p>
    @endif

    <div class="pl-grade">
        @foreach ($catalogo as $p)
            @php
                $tem = in_array($p['slug'], $instalados, true);
                $abre = in_array($p['slug'], $liberados, true);
            @endphp
            <article id="plugin-{{ $p['slug'] }}" class="pl-card {{ $p['pronto'] ? '' : 'breve' }}" style="--c: {{ $p['cor'] }}">
                <div class="flex items-center gap-3">
                    <span class="pl-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="{{ $p['icone'] }}"/></svg></span>
                    <div class="min-w-0">
                        <h2 class="titulo text-lg leading-tight">{{ $p['nome'] }}</h2>
                        @if (! $p['pronto'])<span class="pl-selo">Em breve</span>
                        @elseif ($tem)<span class="pl-selo">{{ $abre ? 'Baixado' : 'Bloqueado no plano gratuito' }}</span>
                        @elseif (! empty($p['desktop']))<span class="pl-selo">Também no computador</span>@endif
                    </div>
                </div>
                <p class="texto-2 text-sm">{{ $p['resumo'] }}</p>
                @if (! empty($p['detalhe']))<p class="texto-2 text-xs">{{ $p['detalhe'] }}</p>@endif
                <div class="mt-auto flex flex-wrap gap-2">
                    @if ($p['pronto'] && $logado)
                        @if ($tem)
                            @if ($abre)<a href="{{ route('plugins.abrir', $p['slug']) }}" class="btn !py-1 text-sm">Abrir</a>@endif
                            @php $nCartoes = $cartoesPorPlugin[$p['slug']] ?? 0; @endphp
                            <form method="POST" action="{{ route('plugins.remover', $p['slug']) }}"
                                  onsubmit="return confirm({{ json_encode('Tirar o ' . $p['nome'] . '? ' . ($nCartoes ? 'Atenção: ' . ($nCartoes === 1 ? 'o cartão dele vai sair' : 'os ' . $nCartoes . ' cartões dele vão sair') . ' do seu workflow, junto com as abas que só tinham cartões dele. ' : 'Todas as abas e cartões que vieram dele saem do seu workflow. ') . 'O que você fez dentro do plugin continua guardado se baixar de novo.') }})">
                                @csrf @method('DELETE')
                                <button type="submit" class="btn-sec !py-1 text-sm">Tirar plugin</button>
                            </form>
                        @else
                            <form method="POST" action="{{ route('plugins.instalar', $p['slug']) }}">
                                @csrf
                                <input type="hidden" name="app" value="" data-wf-app-campo>
                                <button type="submit" class="btn !py-1 text-sm">Baixar plugin</button>
                            </form>
                        @endif
                    @endif
                </div>
            </article>
        @endforeach
    </div>
</div>
<script>
    // app instalado (PWA ou janela do app do Windows): avisa o servidor junto com o pedido de baixar
    document.addEventListener('DOMContentLoaded', function () {
        var noApp = !!(window.wfApp && window.wfApp.instalado);
        document.querySelectorAll('[data-wf-app-campo]').forEach(function (c) { c.value = noApp ? '1' : ''; });
    });
</script>
@endsection
