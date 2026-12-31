@php
    use App\Models\User;

    // ID do AdSense (ca-pub-XXXXXXXXXXXXXXXX). Vazio = nenhum anúncio é carregado.
    $adsenseClient = config('services.adsense.client');
    // visitantes e plano Gratuito, fora de login, pagamento, planos e admin (App\Support\Publicidade)
    // ?embed=aba/cartao: a página está dentro de um cartão ativo de outra (quadro.js): sem anúncio, música, avisos e lembretes repetidos
    $wfEmbed = is_string(request()->query('embed')) && request()->query('embed') !== '';
    // cartão ativo de uma área: só o cartão aparece, então o cabeçalho, o painel de configurações e o pixel não são enviados
    $wfCartaoAtivo = \App\Support\CartaoAtivo::aba() !== null;
    $comAnuncios = ! $wfEmbed && \App\Support\Publicidade::permitida();

    $usuario = auth()->user();
    $prim    = $usuario?->cor_primaria  ?? User::COR_PRIMARIA_PADRAO;
    $cab     = $usuario?->cor_cabecalho ?? User::COR_CABECALHO_PADRAO;

    // ===== Fundo personalizado (cor, imagem ou GIF) =====
    $fundoIni = ['cor' => null, 'ajuste' => 'cover', 'escurecer' => 55, 'desfoque' => 0, 'imagem' => false, 'versao' => 0];

    if ($usuario) {
        $fundoCfg = json_decode((string) \App\Models\CorpoDado::where('user_id', $usuario->id)->where('chave', 'fundo')->value('valor'), true);
        if (is_array($fundoCfg)) {
            if (isset($fundoCfg['cor']) && preg_match('/^#[0-9a-fA-F]{6}$/', (string) $fundoCfg['cor'])) {
                $fundoIni['cor'] = $fundoCfg['cor'];
            }
            if (in_array($fundoCfg['ajuste'] ?? '', ['cover', 'contain', 'repeat'], true)) {
                $fundoIni['ajuste'] = $fundoCfg['ajuste'];
            }
            $fundoIni['escurecer'] = max(0, min(90, (int) ($fundoCfg['escurecer'] ?? 55)));
            $fundoIni['desfoque']  = max(0, min(20, (int) ($fundoCfg['desfoque'] ?? 0)));
        }

        // Só busca id e data: a imagem em si é entregue por /fundo/imagem (com cache do navegador)
        $fundoLinhaImg = \App\Models\CorpoDado::where('user_id', $usuario->id)->where('chave', 'fundo.img')->first(['id', 'updated_at']);
        $fundoIni['imagem'] = (bool) $fundoLinhaImg;
        $fundoIni['versao'] = $fundoLinhaImg?->updated_at?->timestamp ?? 0;
    }

    $fundoUrl    = \Illuminate\Support\Facades\Route::has('fundo.imagem') ? route('fundo.imagem') : '';
    $fundoSalvar = \Illuminate\Support\Facades\Route::has('fundo.salvar') ? route('fundo.salvar') : '';

    $fundoAj = $fundoIni['ajuste'];
    $fundoEstiloImg = $fundoIni['imagem']
        ? "background-image:url('{$fundoUrl}?v={$fundoIni['versao']}');"
            . 'background-size:' . ($fundoAj === 'repeat' ? 'auto' : $fundoAj) . ';'
            . 'background-repeat:' . ($fundoAj === 'repeat' ? 'repeat' : 'no-repeat') . ';'
            . ($fundoIni['desfoque'] ? "filter:blur({$fundoIni['desfoque']}px);inset:-40px;" : '')
        : 'display:none;';
    $fundoEstiloVeu = $fundoIni['imagem']
        ? "background:color-mix(in srgb, var(--papel) {$fundoIni['escurecer']}%, transparent);"
        : 'display:none;';

    // Preferências da conta (teclas de atalho, organização automática, tutorial visto): ver PreferenciasController
    $preferencias = $usuario ? \App\Http\Controllers\PreferenciasController::de($usuario->id) : [];
    $preferenciasUrl = $usuario && \Illuminate\Support\Facades\Route::has('preferencias.salvar') ? route('preferencias.salvar') : '';

    // Áreas do menu de cima: ordem, nomes e quais aparecem são de cada conta (App\Support\AreasConta, engrenagem › Áreas)
    $wfAreasNav = $usuario ? \App\Support\AreasConta::lista($usuario, true) : [];
    // plugins baixados pela conta (App\Support\Plugins): entram no menu depois de "Meu Flower"
    $wfPluginsNav = $usuario && \Illuminate\Support\Facades\Route::has('plugins.index') ? rescue(fn () => \App\Support\Plugins::menu($usuario), [], false) : [];
    $wfUrlAqui  = url()->current();

    // Workflow compartilhado (ver App\Support\Compartilhar): de quem é a área aberta e se outras pessoas usam
    $wfArea     = request()->attributes->get('wf_area');
    $wfDono     = request()->attributes->get('wf_dono');
    $wfDonoNome = request()->attributes->get('wf_dono_nome');
    $wfSoVer    = (bool) request()->attributes->get('wf_so_ver'); // o dono liberou só a visualização (App\Support\Compartilhar)

    // Ambiente do workflow aberto (ver App\Support\Ambiente): fundo próprio troca o fundo geral nesta página
    $papelCor = $fundoIni['cor'];
    $wfAmb = null;
    $wfAmbUrls = [];
    $wfAmbExtra = [];
    $wfFundoAdiado = false;
    if (! $wfEmbed && $usuario && $wfArea && in_array($wfArea, \App\Support\Ambiente::AREAS, true)) {
        $wfAmbDono = (int) ($wfDono ?: $usuario->id);
        $wfAmb = \App\Support\Ambiente::paraPagina($wfAmbDono, $wfArea);
        $deQ = $wfDono ? '&de=' . (int) $wfDono : '';
        $wfAmbUrls = [
            'salvar'  => route('ambiente.salvar', $wfArea),
            'imagem'  => route('ambiente.imagem', $wfArea) . '?v=' . $wfAmb['fundo']['versao'] . $deQ,
            'audio'   => route('ambiente.audio', $wfArea) . '?v=' . $wfAmb['musica']['versao'] . $deQ,
            'enviar'  => route('ambiente.audio.enviar', $wfArea),
            'remover' => route('ambiente.audio.remover', $wfArea),
            // sem parâmetros: o ambiente.js monta ?setor=…&v=…&de=… para cada aba
            'baseImagem' => route('ambiente.imagem', $wfArea),
            'baseAudio'  => route('ambiente.audio', $wfArea),
        ];
        // cada aba (setor) pode ter fundo e música próprios; o fundo geral da conta vale quando a área não tem o seu
        $wfAmbExtra = [
            'setores'  => \App\Support\Ambiente::setoresDaPagina($wfAmbDono, $wfArea),
            'de'       => $wfDono ? (int) $wfDono : null,
            'nomeArea' => \App\Models\Tarefa::AREAS[$wfArea]['nome'] ?? ucfirst($wfArea),
            'geral'    => [
                'cor'       => $fundoIni['cor'],
                'imagem'    => $fundoIni['imagem'] ? $fundoUrl . '?v=' . $fundoIni['versao'] : null,
                'ajuste'    => $fundoIni['ajuste'],
                'escurecer' => $fundoIni['escurecer'],
                'desfoque'  => $fundoIni['desfoque'],
            ],
        ];
        $af = $wfAmb['fundo'];
        if ($af['proprio']) {
            $papelCor = $af['cor'];
            $fundoEstiloImg = $af['imagem']
                ? "background-image:url('{$wfAmbUrls['imagem']}');"
                    . 'background-size:' . ($af['ajuste'] === 'repeat' ? 'auto' : $af['ajuste']) . ';'
                    . 'background-repeat:' . ($af['ajuste'] === 'repeat' ? 'repeat' : 'no-repeat') . ';'
                    . ($af['desfoque'] ? "filter:blur({$af['desfoque']}px);inset:-40px;" : '')
                : 'display:none;';
            $fundoEstiloVeu = $af['imagem']
                ? "background:color-mix(in srgb, var(--papel) {$af['escurecer']}%, transparent);"
                : 'display:none;';
        }
        // alguma aba tem fundo próprio: só o navegador sabe qual aba vai abrir, então o ambiente.js põe o fundo certo
        // (antes o da área era baixado aqui e trocado em seguida pelo da aba)
        $wfFundoAdiado = (bool) array_filter($wfAmbExtra['setores'], fn ($s) => ! empty($s['fundo']['proprio']));
    }
@endphp
<!DOCTYPE html>
<html lang="pt-BR" data-atalho="{{ route('atalho') }}">
<head><meta charset="utf-8">
    <meta name="downloads-registrar-url" content="{{ \Illuminate\Support\Facades\Route::has('downloads.registrar') ? route('downloads.registrar') : '' }}">
    <meta name="plano-teste-ate" content="{{ \App\Support\Planos::testeAte(auth()->user())?->toIso8601String() }}">
    
    {{-- viewport-fit=cover: usa a tela toda em celulares com notch (as áreas seguras são tratadas no CSS) --}}
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    {{-- Zoom da interface escolhido neste aparelho (engrenagem › Tela): muda o tamanho de textos, botões e espaços
         (tudo em rem), para PCs em que o zoom do navegador não ajuda. Antes de pintar, para não piscar. --}}
    <script>
        try { (function () { var z = parseFloat(localStorage.getItem('wf-zoom') || '1'); if (z >= 0.6 && z <= 1.6 && z !== 1) document.documentElement.style.fontSize = (z * 100) + '%'; })(); } catch (e) { /* sem armazenamento */ }
    </script>
    <meta name="csrf-token" content="{{ csrf_token() }}">
    {{-- App instalável (PWA): manifesto, cor da barra do sistema e ícones (ver AppInstalavelController) --}}
    <link rel="manifest" href="{{ route('app.manifesto') }}">
    <meta name="theme-color" content="{{ $cab }}">
    <meta name="application-name" content="Work Flower">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="Work Flower">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <link rel="icon" type="image/png" sizes="192x192" href="{{ asset('icons/icone-192.png') }}">
    <link rel="apple-touch-icon" href="{{ asset('icons/apple-touch-icon.png') }}">
    <script src="{{ asset('js/app-instalavel.js') }}?v={{ @filemtime(public_path('js/app-instalavel.js')) }}"
            data-sw="{{ route('app.sw') }}" data-escopo="{{ rtrim(url('/'), '/') }}/"
            data-windows="{{ \Illuminate\Support\Facades\Route::has('app.windows') ? route('app.windows') : '' }}"
            @auth data-windows-completo="{{ \Illuminate\Support\Facades\Route::has('app.windows.completo') ? route('app.windows.completo') : '' }}" @endauth></script>
    {{-- versão do editor de imagem (carregado só quando alguém abre um cartão "Editor de imagem") --}}
    <meta name="wf-editor-imagem-v" content="{{ @filemtime(public_path('js/editor-imagem.js')) }}">
    <meta name="wf-editor-video-v" content="{{ @filemtime(public_path('js/editor-video.js')) }}">
    <meta name="wf-estudio-musica-v" content="{{ @filemtime(public_path('js/estudio-musica.js')) }}">
    @if ($wfArea)
        {{-- várias pessoas no mesmo workflow: área aberta, dono (se não for o próprio usuário), versão e sincronia --}}
        <meta name="wf-area" content="{{ $wfArea }}">
        <meta name="wf-sincronia-url" content="{{ route('sincronia', $wfArea) }}">
        <meta name="wf-compartilhar-url" content="{{ route('compartilhar.index', $wfArea) }}">
        @isset($wfVersao)<meta name="wf-versao" content="{{ $wfVersao }}">@endisset
        <meta name="wf-sincronizar" content="{{ !empty($wfSincronizar) ? '1' : '0' }}">
        @if ($wfDono)
            <meta name="wf-dono" content="{{ $wfDono }}">
            <meta name="wf-dono-nome" content="{{ $wfDonoNome }}">
            @if ($wfSoVer)<meta name="wf-so-ver" content="1">@endif
            <script>
                /* Workflow de outra pessoa aberto: todo pedido desta página e todo formulário vão para os dados dela. */
                (function () {
                    const dono = document.querySelector('meta[name="wf-dono"]').content;
                    const mesmo = u => { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } };
                    const orig = window.fetch.bind(window);
                    window.fetch = function (entrada, op) {
                        const url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || '';
                        if (!mesmo(url)) return orig(entrada, op);
                        op = Object.assign({}, op || {});
                        const h = new Headers(op.headers || (entrada instanceof Request ? entrada.headers : undefined));
                        if (!h.has('X-WF-Dono')) h.set('X-WF-Dono', dono);
                        op.headers = h;
                        return orig(entrada, op);
                    };
                    const marcar = f => {
                        if (!f || !f.action || !mesmo(f.action) || f.querySelector('input[name="wf_dono"]')) return;
                        const i = document.createElement('input'); i.type = 'hidden'; i.name = 'wf_dono'; i.value = dono; f.appendChild(i);
                    };
                    document.addEventListener('submit', e => marcar(e.target), true);
                    document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('form').forEach(marcar));
                })();
            </script>
        @endif
    @endif
    <script>
        /* Preferências da conta: ler() devolve o que está valendo; salvar({...}) junta e envia ao servidor (sem conta, fica só na página). */
        window.WFPrefs = (function () {
            let p = @json((object) $preferencias);
            const url = @json($preferenciasUrl);
            let fila = {}, t = 0;
            function enviar() {
                const corpo = fila; fila = {};
                if (!url || !Object.keys(corpo).length) return;
                const json = JSON.stringify(corpo);
                fetch(url, {
                    method: 'PUT', credentials: 'same-origin', keepalive: json.length < 60000, // keepalive recusa corpo acima de 64 KB
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest',
                               'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '' },
                    body: json,
                }).catch(() => {});
            }
            window.addEventListener('pagehide', () => { if (t) { clearTimeout(t); t = 0; enviar(); } });
            return {
                ler: () => p,
                salvar(m) {
                    p = { ...p, ...m };
                    Object.assign(fila, m);
                    clearTimeout(t); t = setTimeout(() => { t = 0; enviar(); }, 400);
                    window.dispatchEvent(new CustomEvent('wf-prefs', { detail: p }));
                },
            };
        })();
    </script>

    {{-- Limite do plano: qualquer resposta do servidor com { plano_limite: true } leva direto para a tela de planos.
         Fica aqui, inline, para não depender de nenhum arquivo .js externo. Precisa vir antes dos outros scripts. --}}
    <script>
    (function () {
        if (window.__wfLimitePlano) return;
        window.__wfLimitePlano = true;

        const planos = @json(\Illuminate\Support\Facades\Route::has('planos') ? route('planos') : url('/planos'));
        const original = window.fetch.bind(window);
        let indo = false;

        function aviso(texto) {
            const el = document.createElement('div');
            el.setAttribute('role', 'alert');
            el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;max-width:min(92vw,460px);' +
                'padding:12px 16px;border-radius:12px;background:#1f1f24;color:#fff;font:14px/1.4 system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.35);';
            el.textContent = texto;
            document.body.appendChild(el);
        }

        function destinoSeguro(url) {
            try {
                const u = new URL(url || planos, location.href);
                return u.origin === location.origin ? u.href : planos;
            } catch (e) { return planos; }
        }

        window.fetch = async (...args) => {
            const r = await original(...args);
            if (!r.ok && r.status !== 401 && r.status !== 419 && /json/i.test(r.headers.get('content-type') || '')) {
                try {
                    const j = await r.clone().json();
                    if (j && j.plano_limite) {
                        if (!indo) {
                            indo = true;
                            aviso((j.message || 'Você atingiu o limite do seu plano.') + ' Abrindo os planos…');
                            setTimeout(() => { location.href = destinoSeguro(j.redirect); }, 1500);
                        }
                        // mantém a chamada pendente: o app não mostra "Não consegui salvar" enquanto a página troca para os planos
                        return new Promise(() => {});
                    }
                } catch (e) { /* resposta sem JSON válido: segue normal */ }
            }
            return r;
        };
    })();
    </script>

    {{-- Proteção de viewport e de dados antigos (celular <-> computador).
         Problema: a página aberta no computador fica "congelada" com o layout e os tamanhos de antes. Ao voltar de outro
         aparelho (ou depois de redimensionar a janela), os cards aparecem quebrados.
         O que isto faz, sem depender de nenhum outro arquivo:
         1) marca <html data-bp="mobile|tablet|desktop"> e avisa a página com o evento "wf:viewport" quando a faixa muda
            (quadro.js pode escutar esse evento para recalcular posições; window.WFViewport.faixa() também está disponível);
         2) volta da página para o primeiro plano depois de um tempo, ou vinda do cache do navegador (botão voltar),
            ou com a faixa de tela diferente: recarrega do servidor, para exibir o layout salvo mais recente;
         3) nunca recarrega com um campo em edição, com gravação em andamento ou se window.__wfSujo === true. --}}
    <script>
    (function () {
        if (window.WFViewport) return;

        const raiz = document.documentElement;
        const LIMITE_OCIOSO = 2 * 60 * 1000;   // fora da tela por mais que isso => recarrega ao voltar
        const INTERVALO_MIN = 10 * 1000;       // nunca recarrega duas vezes em menos que isso (evita laço)
        const CHAVE = 'wf:guarda';

        const faixa = () => {
            const w = window.innerWidth || raiz.clientWidth || 0;
            return w < 640 ? 'mobile' : (w < 1024 ? 'tablet' : 'desktop');
        };

        let atual = faixa();
        let pendentes = 0;      // requisições em andamento (gravações)
        let ocultoEm = 0;
        let faixaAoOcultar = atual;
        let timer = 0;

        raiz.dataset.bp = atual;
        raiz.style.setProperty('--wf-vw', (window.innerWidth || 0) + 'px');

        // Conta requisições em andamento para não recarregar no meio de um salvamento
        const baseFetch = window.fetch.bind(window);
        window.fetch = (...args) => {
            pendentes++;
            let p;
            try { p = baseFetch(...args); } catch (e) { pendentes = Math.max(0, pendentes - 1); throw e; }
            const fim = () => { pendentes = Math.max(0, pendentes - 1); };
            p.then(fim, fim);
            return p;
        };

        const editando = () => {
            const el = document.activeElement;
            if (!el || el === document.body) return false;
            const tag = el.tagName;
            if (tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return true;
            if (tag === 'INPUT') return !/^(button|checkbox|radio|submit|reset|range|color|file|image)$/i.test(el.type || 'text');
            return false;
        };

        const podeRecarregar = () => {
            if (window.__wfSujo === true || pendentes > 0 || editando()) return false;
            try {
                const ult = Number(sessionStorage.getItem(CHAVE) || 0);
                if (Date.now() - ult < INTERVALO_MIN) return false;
            } catch (e) { /* sem sessionStorage: segue */ }
            return true;
        };

        const recarregar = () => {
            if (!podeRecarregar()) return false;
            try { sessionStorage.setItem(CHAVE, String(Date.now())); } catch (e) { /* ok */ }
            location.reload();
            return true;
        };

        function mudouTela() {
            const nova = faixa();
            raiz.style.setProperty('--wf-vw', (window.innerWidth || 0) + 'px');
            if (nova === atual) return;
            const de = atual;
            atual = nova;
            raiz.dataset.bp = nova;
            window.dispatchEvent(new CustomEvent('wf:viewport', { detail: { de, para: nova } }));
        }

        window.addEventListener('resize', () => {
            clearTimeout(timer);
            timer = setTimeout(mudouTela, 120);
        }, { passive: true });
        window.addEventListener('orientationchange', () => setTimeout(mudouTela, 200));

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                ocultoEm = Date.now();
                faixaAoOcultar = atual;
                return;
            }
            // voltou para a tela
            const fora = ocultoEm ? Date.now() - ocultoEm : 0;
            mudouTela();
            // não recarrega mais só por ter ficado fora: o quadro já busca sozinho as mudanças (sincronização a cada 2 s)
            // e quem precisar de dados novos escuta "wf:voltou". Só a troca de faixa de tela ainda recarrega o layout.
            window.dispatchEvent(new CustomEvent('wf:voltou', { detail: { fora, velho: fora > LIMITE_OCIOSO } }));
            if (faixaAoOcultar !== atual) recarregar();
        });

        // Página restaurada do cache do navegador (voltar/avançar): os dados em memória podem estar velhos
        window.addEventListener('pageshow', (e) => {
            if (e.persisted) recarregar();
        });

        window.WFViewport = { faixa: () => atual, recarregar, largura: () => window.innerWidth || 0 };
    })();
    </script>

    @php
       $planoSlug = \App\Support\Planos::slugDe(auth()->user());
       $semAnuncios = \App\Support\Planos::semAnuncios(auth()->user());
    @endphp
   <meta name="plano-slug" content="{{ $planoSlug }}">
   <meta name="plano-limites" content='@json(\App\Support\Planos::limites($planoSlug))'>
   <meta name="planos-url" content="{{ \Illuminate\Support\Facades\Route::has('planos') ? route('planos') : url('/planos') }}">
    <meta name="biblioteca-url" content="{{ \Illuminate\Support\Facades\Route::has('biblioteca.index') ? route('biblioteca.index') : '' }}">
    <meta name="workflows-lista-url" content="{{ \Illuminate\Support\Facades\Route::has('workflows.lista') ? route('workflows.lista') : '' }}">
    <meta name="workflows-exportar-url" content="{{ \Illuminate\Support\Facades\Route::has('workflows.exportar') ? route('workflows.exportar') : '' }}">
    <meta name="workflows-importar-url" content="{{ \Illuminate\Support\Facades\Route::has('workflows.importar') ? route('workflows.importar') : '' }}">
    <title>Work Flower · @yield('titulo', 'Painel')</title>

    {{-- Google AdSense: carrega só para visitantes e para o plano Gratuito, fora de login, pagamento, planos e admin.
         Planos pagos (Planos::SEM_ANUNCIOS) NÃO recebem nem o script, então não há Auto ads nem impressões.
         O ID vem de config('services.adsense.client') (ADSENSE_CLIENT no .env; padrão: a conta da Websight).
         A meta de verificação da conta vai em toda página: o Google confere o site por ela. --}}
    @if ($adsenseClient)
        <meta name="google-adsense-account" content="{{ $adsenseClient }}">
    @endif
    @if ($comAnuncios)
        {{-- aviso de cookies (partials/cookies): sem o "Aceitar todos", os anúncios não são personalizados --}}
        <script>
            (function () {
                var aceitou = /(?:^|;\s*)wf_cookies=tudo(?:;|$)/.test(document.cookie);
                (window.adsbygoogle = window.adsbygoogle || []).requestNonPersonalizedAds = aceitou ? 0 : 1;
            })();
        </script>
        <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={{ $adsenseClient }}"
                crossorigin="anonymous"></script>
    @endif

    {{-- Pixel da Meta: visitas e cadastros vindos dos anúncios (sem META_PIXEL_ID no .env não carrega nada) --}}
    @unless ($wfCartaoAtivo)@include('partials.meta-pixel')@endunless

    <script src="{{ asset('js/biblioteca.js') }}?v={{ @filemtime(public_path('js/biblioteca.js')) }}"></script>
    <script src="{{ asset('js/menu-contexto.js') }}?v={{ @filemtime(public_path('js/menu-contexto.js')) }}" defer></script>
    {{-- mãozinha: arrastar para rolar mapas, diagramas e o que for maior que a área visível --}}
    <script src="{{ asset('js/arrastar-mao.js') }}?v={{ @filemtime(public_path('js/arrastar-mao.js')) }}" defer></script>
    <script>
        // celular: a faixa de abas mostra a aba aberta (ela pode estar fora da tela, à direita)
        addEventListener('load', () => setTimeout(() => document.querySelectorAll('.wf-abas-nav, .wf-faixa-areas').forEach(n => {
            const a = n.querySelector('.circ.ativo, a.ativo');
            if (!a || n.scrollWidth <= n.clientWidth) return;
            const ra = a.getBoundingClientRect(), rn = n.getBoundingClientRect();
            if (ra.left < rn.left || ra.right > rn.right - 24) n.scrollLeft += ra.left - rn.left - (rn.width - ra.width) / 2;
        }), 400));
    </script>
    <script src="{{ asset('js/lixeira.js') }}?v={{ @filemtime(public_path('js/lixeira.js')) }}"></script>
      <script src="{{ asset('js/planos.js') }}?v={{ @filemtime(public_path('js/planos.js')) }}"></script>
      <script src="{{ asset('js/arquivos.js') }}?v={{ @filemtime(public_path('js/arquivos.js')) }}"></script>
      {{-- Notion e Obsidian nos quadros: clique direito › Notion e Obsidian; cofre .zip ou pasta solta no quadro --}}
      <meta name="wf-notion-url" content="{{ url('/integracoes/notion') }}">
      <meta name="wf-negocios-url" content="{{ url('/areas/negocios') }}">
      <script src="{{ asset('js/notas.js') }}?v={{ @filemtime(public_path('js/notas.js')) }}" defer></script>
      @if ($wfAmb)<script src="{{ asset('js/ambiente.js') }}?v={{ @filemtime(public_path('js/ambiente.js')) }}" defer></script>@endif
      @if ($wfArea)<script src="{{ asset('js/compartilhar.js') }}?v={{ @filemtime(public_path('js/compartilhar.js')) }}"></script>@endif
      @auth
        {{-- aviso discreto quando outra pessoa muda um workflow compartilhado em outra página (js/novidades.js) --}}
        <meta name="wf-novidades-url" content="{{ route('sincronia.novidades') }}">
        <meta name="wf-eu" content="{{ auth()->id() }}">
        @unless ($wfEmbed)<script src="{{ asset('js/novidades.js') }}?v={{ @filemtime(public_path('js/novidades.js')) }}" defer></script>@endunless
      @endauth
    @include('partials.workflows-transfer')
    {{-- Tailwind já gerado (public/css/tailwind.css, Tailwind 3.4 sem configuração, lendo as views e os JS).
         Antes vinha do CDN de desenvolvimento, que baixava ~400 KB e montava o CSS no navegador a cada página.
         Para gerar de novo depois de usar classes novas: npx tailwindcss@3.4.17 -i entrada.css -o public/css/tailwind.css --minify
         (content: resources/views/**/*.blade.php, public/js/**/*.js, app/**/*.php). Só no ambiente local, ?twcdn compara com o CDN. --}}
    @if (app()->environment('local') && request()->has('twcdn'))
        <script src="https://cdn.tailwindcss.com"></script>
    @endif
    <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
    <script src="https://cdn.jsdelivr.net/npm/alpinejs@3.14.9/dist/cdn.min.js" defer></script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet">

    <style>
        /* ================= TEMA (escuro) =================
           Só estas quatro variáveis vêm do usuário; o resto é derivado delas.
           Superfícies, texto e linhas são fixos para manter o clima escuro. */
        :root {
            --prim: {{ $prim }};
            --cab: {{ $cab }};
            --on-prim: {{ User::contraste($prim) }};
            --on-cab: {{ User::contraste($cab) }};

            --prim-forte: color-mix(in srgb, var(--prim) 72%, white);
            --prim-suave: color-mix(in srgb, var(--prim) 16%, var(--superficie));
            --prim-linha: color-mix(in srgb, var(--prim) 40%, var(--superficie));
            --papel: color-mix(in srgb, var(--prim) 2%, #090c10);
            --superficie: color-mix(in srgb, var(--prim) 2%, #10151b);
            --superficie-2: color-mix(in srgb, var(--prim) 3%, #151b23);
            --tinta: #e8ecf1;
            --tinta-2: #8c97a6;
            --linha: #222a34;
            --borda-campo: #2d3641;

            /* Áreas seguras (notch / barra de gestos) */
            --seg-e: env(safe-area-inset-left, 0px);
            --seg-d: env(safe-area-inset-right, 0px);
            --seg-b: env(safe-area-inset-bottom, 0px);
        }
        @if ($papelCor)
        :root { --papel: {{ $papelCor }}; }
        @endif

        [x-cloak] { display: none !important; }
        html {
            -webkit-font-smoothing: antialiased; color-scheme: dark;
            -webkit-text-size-adjust: 100%; text-size-adjust: 100%;   /* o celular não "infla" o texto ao girar a tela */
            overflow-x: clip;                                         /* nada empurra a página para os lados */
        }
        body {
            background: var(--papel); color: var(--tinta); font-family: 'DM Sans', system-ui, sans-serif;
            min-height: 100vh; min-height: 100dvh;
            overflow-x: clip;
            overflow-wrap: break-word;
            padding-left: var(--seg-e); padding-right: var(--seg-d);
        }
        img, video { max-width: 100%; }
        .titulo { font-family: 'Bricolage Grotesque', 'DM Sans', sans-serif; font-weight: 700; letter-spacing: -0.02em; }
        .texto-2 { color: var(--tinta-2); }
        ::selection { background: var(--prim); color: var(--on-prim); }
        :focus-visible { outline: 2px solid var(--prim); outline-offset: 2px; }
        body .text-red-700 { color: #f87171; }

        /* ===== Responsividade universal =====
           1) Filhos de flex/grid podem encolher (sem isso, textos longos e tabelas empurram a largura).
           2) Cartões de blocos nunca passam da largura do quadro, em qualquer aparelho.
           3) Campos com 16px no celular: o iOS não dá zoom ao tocar. */
        main, main > *, .card, .tabela-wrap { min-width: 0; }
        .wf-item { max-width: 100%; }
        .wf-bloco, .wf-cresce, .wf-esc, .wf-xl, .wf-xl-rolagem { min-width: 0; max-width: 100%; }
        .wf-xl-rolagem, .wf-esc, .tabela-wrap { -webkit-overflow-scrolling: touch; }

        /* Celular: as abas da área viram uma faixa só, que rola para o lado (antes eram 2–3 linhas de círculos antes do
           conteúdo); "Reorganizar" some porque os cartões ficam um embaixo do outro. */
        @media (max-width: 899px) {
            .wf-so-pc { display: none !important; }
            .wf-abas-nav { flex-wrap: nowrap !important; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity;
                           column-gap: .6rem !important; padding: .35rem .25rem .5rem; margin-inline: -.25rem; scrollbar-width: thin;
                           -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 1.5rem), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 1.5rem), transparent); }
            .wf-abas-nav > * { flex: none; scroll-snap-align: start; }
            .wf-abas-nav .circ { width: 4.25rem; gap: .3rem; }
            .wf-abas-nav .circ-bola { width: 2.9rem; height: 2.9rem; }
        }
        @media (max-width: 767px) {
            .campo, select, textarea, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]) { font-size: 16px; }
            .wf-xl-barra .campo, .wf-xl-barra select { font-size: 14px; }
            main { padding-bottom: calc(4rem + var(--seg-b)); }
        }

        /* Toques: alvos maiores em telas sem mouse */
        @media (pointer: coarse) {
            .btn, .btn-sec, .btn-cab { min-height: 2.5rem; }
            .mini-btn { width: 2rem; height: 2rem; }
            .menu-item { padding: .65rem .75rem; }
            .nav-mobile a { padding: .7rem .75rem; }
        }

        /* Fileiras de mini cards circulares (abas): sempre centralizadas, em qualquer largura */
        *:has(> .circ) {
            display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-start;
            row-gap: 1.1rem; column-gap: .5rem;
        }

        /* Cabeçalho da página: título e subtítulo centralizados no celular */
        .cab-pagina { text-align: left; }
        @media (max-width: 639px) {
            .cab-pagina { text-align: center; }
            .cab-pagina p { margin-inline: auto; max-width: 32rem; }
        }

        /* Fundo personalizado: a imagem (ou GIF, com desfoque opcional) e um véu que escurece */
        #fundo-img { position: fixed; inset: 0; z-index: -1; pointer-events: none; background-position: center; }
        #fundo-veu { position: fixed; inset: 0; z-index: -1; pointer-events: none; }
        .fundo-cor {
            width: 2rem; height: 2rem; padding: 0; border-radius: 9999px; border: 1px solid var(--linha);
            background: none; cursor: pointer; overflow: hidden; flex-shrink: 0;
        }
        .fundo-cor::-webkit-color-swatch-wrapper { padding: 0; }
        .fundo-cor::-webkit-color-swatch { border: 0; border-radius: 9999px; }
        .fundo-cor::-moz-color-swatch { border: 0; border-radius: 9999px; }
        input[type=range] { accent-color: var(--prim); }

        /* Cabeçalho */
        .cab-bg { background: var(--cab); color: var(--on-cab); }
        header.cab-bg { border-bottom: 1px solid color-mix(in srgb, var(--on-cab) 12%, transparent); }
        .nav-link { display: flex; align-items: center; border-bottom: 2px solid transparent; opacity: .7; transition: opacity .15s; white-space: nowrap; }
        .nav-link:hover { opacity: 1; }
        .nav-link.ativo { opacity: 1; border-color: var(--prim); font-weight: 600; }
        /* tablets: o menu de cima rola em vez de cortar as últimas abas */
        .wf-nav-pc { scrollbar-width: none; }
        .wf-nav-pc::-webkit-scrollbar { display: none; }
        @media (min-width: 768px) and (max-width: 1023px) { .wf-nav-pc { gap: 1rem; } }
        /* celular: faixa de abas das áreas logo abaixo do cabeçalho */
        .wf-faixa-areas { display: flex; gap: .4rem; overflow-x: auto; padding: .1rem 1rem .6rem; scrollbar-width: none;
                          overscroll-behavior-x: contain; -webkit-overflow-scrolling: touch; scroll-snap-type: x proximity; }
        .wf-faixa-areas::-webkit-scrollbar { display: none; }
        .wf-faixa-areas a { flex: none; scroll-snap-align: start; padding: .4rem .85rem; border-radius: 9999px; font-size: .85rem; white-space: nowrap;
                            border: 1px solid rgba(255,255,255,.22); opacity: .85; }
        .wf-faixa-areas a.ativo { opacity: 1; font-weight: 600; background: rgba(255,255,255,.16); border-color: rgba(255,255,255,.5); }
        @media (min-width: 768px) { .wf-faixa-areas { display: none; } }
        .nav-mobile a { display: block; padding: .5rem .75rem; border-radius: .375rem; opacity: .8; }
        .nav-mobile a.ativo { background: color-mix(in srgb, var(--on-cab) 12%, transparent); opacity: 1; font-weight: 600; }
        /* Navegação de desktop com muitas áreas: rola na horizontal em vez de quebrar o cabeçalho */
        header nav[aria-label="Principal"] { min-width: 0; overflow-x: auto; scrollbar-width: none; }
        header nav[aria-label="Principal"]::-webkit-scrollbar { display: none; }

        /* Painel de entrada: malha discreta e brilho atrás da flor */
        .painel-tech {
            position: relative; overflow: hidden;
            background-color: var(--cab);
            background-image:
                radial-gradient(55% 45% at 50% 44%, color-mix(in srgb, var(--prim) 14%, transparent), transparent 70%),
                linear-gradient(color-mix(in srgb, var(--on-cab) 5%, transparent) 1px, transparent 1px),
                linear-gradient(90deg, color-mix(in srgb, var(--on-cab) 5%, transparent) 1px, transparent 1px);
            background-size: auto, 32px 32px, 32px 32px;
            box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--on-cab) 8%, transparent);
        }
        .flor-giro { transform-origin: 0 0; animation: flor-giro 180s linear infinite; }
        @keyframes flor-giro { to { transform: rotate(360deg); } }

        /* Botões */
        .btn, .btn-sec, .btn-cab {
            display: inline-flex; align-items: center; justify-content: center; gap: .5rem;
            font-size: .875rem; font-weight: 600; border-radius: .5rem; padding: .6rem 1rem;
            transition: background-color .15s, border-color .15s;
        }
        .btn { background: var(--prim); color: var(--on-prim); }
        .btn:hover { background: var(--prim-forte); }
        .btn-sec { background: var(--superficie); color: var(--prim-forte); border: 1px solid var(--prim-linha); }
        .btn-sec:hover { background: var(--prim-suave); }
        .btn-cab { padding: .4rem .75rem; color: inherit; border: 1px solid color-mix(in srgb, var(--on-cab) 30%, transparent); }
        .btn-cab:hover { background: color-mix(in srgb, var(--on-cab) 12%, transparent); }
        .link-prim { color: var(--prim-forte); font-weight: 500; }
        .link-prim:hover { text-decoration: underline; }

        /* Campos */
        .campo {
            width: 100%; background: var(--superficie-2); color: var(--tinta); border: 1px solid var(--borda-campo); border-radius: .5rem;
            padding: .6rem .75rem; font-size: .9rem;
            transition: border-color .15s, box-shadow .15s;
        }
        .campo::placeholder { color: var(--tinta-2); opacity: .8; }
        .campo:focus { outline: none; border-color: var(--prim); box-shadow: 0 0 0 3px color-mix(in srgb, var(--prim) 25%, transparent); }
        .rotulo { display: block; font-size: .85rem; font-weight: 500; margin-bottom: .35rem; }
        .erro { color: #f87171; font-size: .8rem; margin-top: .3rem; }
        .aviso-ok {
            background: var(--prim-suave); border: 1px solid var(--prim-linha); color: var(--prim-forte);
            border-radius: .5rem; padding: .65rem 1rem; font-size: .875rem; margin-bottom: 1.25rem;
            max-height: 10rem; overflow: hidden;
            transition: opacity .4s ease, max-height .4s ease, margin .4s ease, padding .4s ease, border-width .4s ease;
        }
        .aviso-ok.saindo {
            opacity: 0; max-height: 0; margin-bottom: 0;
            padding-top: 0; padding-bottom: 0; border-width: 0;
        }
        /* Checkbox no tema: caixa escura, marcada com a cor de destaque */
        input[type=checkbox] {
            appearance: none; -webkit-appearance: none;
            display: inline-grid; place-content: center;
            width: 1.15rem; height: 1.15rem; flex-shrink: 0;
            background: var(--superficie-2);
            border: 1px solid var(--borda-campo);
            border-radius: .3rem;
            cursor: pointer; vertical-align: middle;
            transition: background-color .15s, border-color .15s, box-shadow .15s;
        }
        input[type=checkbox]::after {
            content: "";
            width: .3rem; height: .6rem;
            border: solid var(--on-prim);
            border-width: 0 2px 2px 0;
            transform: translateY(-1px) rotate(45deg) scale(0);
            transition: transform .12s ease;
        }
        input[type=checkbox]:hover { border-color: var(--prim-linha); }
        input[type=checkbox]:checked {
            background: var(--prim);
            border-color: var(--prim);
        }
        input[type=checkbox]:checked::after {
            transform: translateY(-1px) rotate(45deg) scale(1);
        }
        input[type=checkbox]:focus-visible {
            outline: none;
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--prim) 25%, transparent);
        }
        input[type=checkbox]:disabled { opacity: .5; cursor: not-allowed; }

        /* Cards */
        .card { background: var(--superficie); border: 1px solid var(--linha); border-radius: .75rem; transition: border-color .2s; }
        a.card:hover { border-color: var(--prim); }
        .icone { flex-shrink: 0; width: 2.75rem; height: 2.75rem; border-radius: 9999px; display: flex; align-items: center; justify-content: center; background: var(--prim-suave); color: var(--prim-forte); }
        .barra { height: 6px; border-radius: 9999px; background: var(--prim-suave); overflow: hidden; }
        .barra span { display: block; height: 100%; background: var(--prim); border-radius: 9999px; }

        /* Tabelas */
        .tabela-wrap { background: var(--superficie); border: 1px solid var(--linha); border-radius: .75rem; overflow: hidden; }
        .tabela { width: 100%; border-collapse: collapse; font-size: .9rem; }
        .tabela thead { background: var(--cab); color: var(--on-cab); }
        .tabela th { text-align: left; font-weight: 500; padding: .75rem 1rem; }
        .tabela td { padding: .75rem 1rem; border-top: 1px solid var(--linha); vertical-align: middle; }
        .tabela tbody tr:hover { background: var(--prim-suave); }
        .select-status { font-size: .8rem; padding: .3rem .5rem; border-radius: .375rem; border: 1px solid var(--prim-linha); background: var(--prim-suave); color: var(--prim-forte); }

        /* Seletor de tema */
        .preset { border: 1px solid var(--linha); border-radius: .5rem; padding: .5rem; text-align: left; transition: border-color .15s; }
        .preset:hover { border-color: var(--prim); }
        .seletor { display: block; width: 100%; height: 2.5rem; margin-top: .35rem; border: 1px solid var(--borda-campo); border-radius: .5rem; padding: 2px; background: var(--superficie-2); cursor: pointer; }

        /* Mini botões de ação (só ícone) */
        .mini-btn {
            display: inline-flex; align-items: center; justify-content: center;
            width: 1.5rem; height: 1.5rem; border-radius: .375rem;
            color: var(--tinta-2); border: 1px solid transparent;
            transition: color .15s, background-color .15s, border-color .15s;
        }
        .mini-btn:hover { color: var(--prim-forte); background: var(--prim-suave); border-color: var(--prim-linha); }
        .mini-btn.perigo:hover {
            color: #f87171;
            background: color-mix(in srgb, #f87171 14%, var(--superficie));
            border-color: color-mix(in srgb, #f87171 40%, var(--superficie));
        }

        /* Aba Atalhos: interruptor e teclas */
        .wf-opcao { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
        .wf-chave { position: relative; flex: none; width: 2.75rem; height: 1.5rem; border-radius: 999px; margin-top: .125rem;
                    background: color-mix(in srgb, var(--texto, #e5e7eb) 18%, transparent); border: 1px solid var(--linha); transition: background .15s; }
        .wf-chave::after { content: ''; position: absolute; top: .1875rem; left: .1875rem; width: 1rem; height: 1rem; border-radius: 999px;
                           background: #fff; transition: transform .15s; box-shadow: 0 1px 2px rgba(0,0,0,.35); }
        .wf-chave[aria-checked="true"] { background: var(--prim); border-color: var(--prim); }
        .wf-chave[aria-checked="true"]::after { transform: translateX(1.25rem); }
        .wf-chave:focus-visible { outline: 2px solid var(--prim); outline-offset: 2px; }
        .wf-teclas li { display: flex; justify-content: space-between; gap: .75rem; padding: .375rem 0; }
        .wf-teclas li + li { border-top: 1px dashed var(--linha); }
        .wf-teclas kbd { display: inline-block; min-width: 1.5rem; padding: .05rem .4rem; border-radius: .3rem; text-align: center;
                         font: 600 .75rem/1.4 ui-monospace, monospace; border: 1px solid var(--linha); border-bottom-width: 2px; }
        .wf-tecla-btn { display: inline-flex; align-items: center; min-height: 1.75rem; padding: .1rem .35rem; border-radius: .4rem; border: 1px solid transparent; }
        .wf-tecla-btn:hover { border-color: var(--linha); }
        .wf-tecla-btn.gravando { border-color: var(--prim); color: var(--prim-forte); animation: wf-pisca-borda 1s ease-in-out infinite; }
        @keyframes wf-pisca-borda { 50% { border-color: transparent; } }
        .wf-topo-btn { position: fixed; z-index: 41; right: max(1rem, var(--seg-d, 0px)); bottom: calc(1rem + var(--seg-b, 0px));
                       width: 2.75rem; height: 2.75rem; border-radius: 9999px; display: grid; place-content: center;
                       background: var(--superficie); color: var(--tinta); border: 1px solid var(--linha);
                       box-shadow: 0 8px 24px rgba(0,0,0,.4); opacity: 0; pointer-events: none; transform: translateY(.5rem);
                       transition: opacity .2s, transform .2s, border-color .15s; }
        .wf-topo-btn.visivel { opacity: 1; pointer-events: auto; transform: none; }
        .wf-topo-btn.acima { bottom: calc(4.25rem + var(--seg-b, 0px)); }
        .wf-topo-btn:hover { border-color: var(--prim); color: var(--prim-forte); }
        @media (prefers-reduced-motion: reduce) { .wf-topo-btn { transition: none; } }
        /* Menu de configurações (engrenagem) */
        .menu-pop {
            background: var(--superficie); color: var(--tinta);
            border: 1px solid var(--linha); border-radius: .75rem;
            box-shadow: 0 12px 32px rgba(0, 0, 0, .45);
            max-width: calc(100vw - 1.5rem);
        }
        .menu-item {
            display: flex; align-items: center; gap: .65rem; width: 100%;
            padding: .5rem .65rem; border-radius: .5rem; font-size: .875rem; text-align: left;
            color: var(--tinta); transition: background-color .15s, color .15s;
        }
        .menu-item:hover, .menu-item:focus-visible { background: var(--prim-suave); color: var(--prim-forte); }
        .menu-sep { height: 1px; margin: .3rem .25rem; background: var(--linha); }
        /* "+ Bloco" das áreas (partials/menu-bloco): busca e setores, rolando por dentro */
        .wf-menu-bloco-lista { max-height: min(60vh, 26rem); overflow-y: auto; overscroll-behavior: contain; }
        .wf-menu-bloco-setor { font-size: .68rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase;
                               color: var(--tinta-2); padding: .45rem .65rem .15rem; }
        .wf-menu-bloco .menu-item { padding-block: .4rem; }


        /* Selects: valem para a página inteira e seguem as cores do tema */
        select {
            appearance: none; -webkit-appearance: none;
            background-color: var(--superficie-2);
            color: var(--tinta);
            border: 1px solid var(--borda-campo);
            border-radius: .5rem;
            cursor: pointer;
            max-width: 100%;
            transition: border-color .15s, box-shadow .15s;
        }
        /* Select puro (sem classe) ganha o mesmo tamanho dos campos */
        select:not([class]) { padding: .5rem .75rem; font-size: .9rem; }

        /* Setinha desenhada com as cores do tema (também em .campo e .select-status) */
        select, select.campo, select.select-status {
            padding-right: 2rem;
            background-image:
                linear-gradient(45deg, transparent 50%, var(--prim-forte) 50%),
                linear-gradient(135deg, var(--prim-forte) 50%, transparent 50%);
            background-position: calc(100% - 1.15rem) 50%, calc(100% - .85rem) 50%;
            background-size: .3rem .3rem, .3rem .3rem;
            background-repeat: no-repeat;
        }

        select:hover { border-color: var(--prim-linha); }
        select:focus {
            outline: none;
            border-color: var(--prim);
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--prim) 25%, transparent);
        }
        select:disabled { opacity: .5; cursor: not-allowed; }

        /* Lista que abre ao clicar */
        select option, select optgroup { background: var(--superficie); color: var(--tinta); }
        select option:checked { background: var(--prim); color: var(--on-prim); }

        /* Mini cards circulares */
        .circ { display: flex; flex-direction: column; align-items: center; gap: .45rem; width: 5rem; cursor: pointer; }
        .circ-bola {
            width: 3.5rem; height: 3.5rem; border-radius: 9999px;
            display: flex; align-items: center; justify-content: center;
            background: var(--superficie); border: 1px solid var(--linha); color: var(--tinta-2);
            transition: transform .15s, border-color .2s, background-color .2s, color .2s, box-shadow .2s;
        }
        .circ:hover .circ-bola { border-color: var(--prim-linha); color: var(--prim-forte); transform: translateY(-2px); }
        .circ.ativo .circ-bola {
            background: var(--prim); border-color: var(--prim); color: var(--on-prim);
            box-shadow: 0 0 0 4px color-mix(in srgb, var(--prim) 25%, transparent);
        }
        /* aba com mudança de outra pessoa do workflow que ainda não foi vista (quadro.js, novidades) */
        .circ.wf-novo .circ-bola { position: relative; border-color: var(--prim-linha); }
        .circ.wf-novo .circ-bola::after {
            content: ''; position: absolute; top: 1px; right: 1px; width: .7rem; height: .7rem; border-radius: 9999px;
            background: var(--prim); border: 2px solid var(--papel); animation: wf-novo-pulso 2s ease-in-out 3;
        }
        @keyframes wf-novo-pulso { 50% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--prim) 30%, transparent); } }
        @media (prefers-reduced-motion: reduce) { .circ.wf-novo .circ-bola::after { animation: none; } }
        /* Rótulos longos quebram com hífen em vez de cortar no meio da palavra */
        .circ-rotulo {
            font-size: .75rem; text-align: center; line-height: 1.15; color: var(--tinta-2); transition: color .15s;
            max-width: 100%; overflow-wrap: break-word; word-break: normal; hyphens: auto; -webkit-hyphens: auto;
        }
        .circ:hover .circ-rotulo, .circ.ativo .circ-rotulo { color: var(--tinta); }
        .erro:empty { display: none; }
        /* Tabelas no celular: cada linha vira um cartão */
        @media (max-width: 767px) {
            .tabela-wrap { border: 0; background: transparent; border-radius: 0; overflow: visible; }
            .tabela, .tabela tbody, .tabela tr, .tabela td { display: block; width: 100%; }
            .tabela thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
            .tabela tbody tr { background: var(--superficie); border: 1px solid var(--linha); border-radius: .6rem; margin-bottom: .75rem; padding: .25rem 0; }
            .tabela tbody tr:hover { background: var(--superficie); }
            .tabela td { display: flex; justify-content: space-between; align-items: center; gap: 1rem; text-align: right; border: 0; padding: .5rem 1rem; }
            .tabela td::before { content: attr(data-label); flex-shrink: 0; text-align: left; font-size: .8rem; font-weight: 600; color: var(--tinta-2); }
            .tabela td:not([data-label])::before { display: none; }
        }

        /* Painel de cores/biblioteca/workflows: no celular vira uma folha encaixada, sem estourar a altura */
        @media (max-width: 639px) {
            .painel-config { top: 4.25rem !important; left: .5rem !important; right: .5rem !important; max-height: calc(100dvh - 5rem) !important; padding: 1rem !important; }
        }

        @media (prefers-reduced-motion: reduce) {
            * { transition: none !important; }
            .flor-giro { animation: none; }
        }
    </style>
    {{-- no fim do head, como o CDN fazia: as classes do Tailwind vencem os estilos acima (.rotulo + flex, etc.) --}}
    @unless (app()->environment('local') && request()->has('twcdn'))
        <link rel="stylesheet" href="{{ asset('css/tailwind.css') }}?v={{ @filemtime(public_path('css/tailwind.css')) }}">
    @endunless
    @if (request()->boolean('cartao'))
    {{-- página de plugin dentro de um cartão do quadro (?cartao=1): só o conteúdo --}}
    <style>
        body.wf-em-cartao > header, body.wf-em-cartao > footer, body.wf-em-cartao .wf-faixa-areas, body.wf-em-cartao .cab-pagina, body.wf-em-cartao .wf-titulo-pagina { display: none !important; }
        body.wf-em-cartao main { padding: .6rem !important; max-width: none !important; }
    </style>
    @endif
    {{-- tradução da interface (public/js/i18n.js + public/i18n/*.json) --}}
    <script src="{{ asset('js/i18n.js') }}?v={{ @filemtime(public_path('js/i18n.js')) }}" data-base="{{ asset('i18n') }}/" data-v="{{ @filemtime(public_path('i18n/en.json')) }}"></script>
    <style>select[data-wf-idioma] option{color:#111;background:#fff}</style>
    <script src="{{ asset('js/atalho-foco.js') }}?v={{ @filemtime(public_path('js/atalho-foco.js')) }}" defer></script>
    <style>.wf-foco-atalho{outline:3px solid var(--marca,#f59e0b)!important;outline-offset:3px;box-shadow:0 0 0 8px color-mix(in srgb,var(--marca,#f59e0b) 30%,transparent)!important;transition:outline-color .3s}</style>
</head>
<body class="{{ request()->boolean('cartao') ? 'wf-em-cartao' : '' }}">
@if (config('monitor.ambiente') === 'staging')
    <div style="position:sticky;top:0;z-index:9999;background:#b45309;color:#fff;text-align:center;font:600 13px system-ui;padding:4px 8px">STAGING · ambiente de testes do Work Flower (dados separados da produção)</div>
@endif

@auth
    {{-- Camadas do fundo personalizado (ficam atrás de tudo) --}}
    <div id="fundo-img" aria-hidden="true" @if ($wfFundoAdiado) data-adiado style="display:none;" @else style="{{ $fundoEstiloImg }}" @endif></div>
    <div id="fundo-veu" aria-hidden="true" style="{{ $fundoEstiloVeu }}"></div>
    @if ($wfAmb)
        @include('partials.ambiente', ['amb' => $wfAmb, 'ambUrls' => $wfAmbUrls, 'ambArea' => $wfArea, 'ambEdita' => ! $wfDono, 'ambExtra' => $wfAmbExtra])
    @endif
    {{-- Promoção nova (admin em /admin/promocoes): aviso uma vez por pessoa, na primeira página depois que ela começou --}}
    @unless (request()->routeIs('promocoes.admin*', 'pix.*', 'assinar*'))
        @php $wfPromoAviso = \App\Models\Promocao::avisoPara(auth()->user()); @endphp
        @if ($wfPromoAviso && ! $wfEmbed)
            @include('partials.aviso-promocao', ['promo' => $wfPromoAviso])
        @endif
    @endunless

    {{-- z-40: o cabeçalho (e o menu da engrenagem) fica acima dos painéis flutuantes z-30, como o Calendário do painel --}}
    @unless ($wfCartaoAtivo)
    <header class="cab-bg sticky top-0 z-40" x-data="{ menu: false }">
        <div class="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
            <a href="{{ route('painel') }}" class="shrink-0" aria-label="Work Flower, ir para o painel">
                @include('partials.marca', ['texto' => 'text-xl'])
            </a>

            <nav class="wf-nav-pc hidden md:flex items-stretch h-16 gap-6 text-sm min-w-0 overflow-x-auto" aria-label="Principal">
                <a href="{{ route('painel') }}" class="nav-link {{ request()->routeIs('painel') ? 'ativo' : '' }}">Painel</a>
                @foreach ($wfAreasNav as $slug => $a)
                    <a href="{{ $a['url'] }}" class="nav-link {{ $wfUrlAqui === $a['url'] ? 'ativo' : '' }}">{{ $a['nome'] }}</a>
                @endforeach
                @if (\Illuminate\Support\Facades\Route::has('flower'))<a href="{{ route('flower') }}" class="nav-link {{ request()->routeIs('flower') ? 'ativo' : '' }}">Meu Flower</a>@endif
                @if (\Illuminate\Support\Facades\Route::has('plugins.index'))<a href="{{ route('plugins.index') }}" class="nav-link {{ request()->routeIs('plugins.index') ? 'ativo' : '' }}" title="Plugins: outros apps dentro do Work Flower">＋ Plugins</a>@endif
            </nav>

            <div class="flex items-center gap-2 shrink-0">
                {{-- Baixar o app (some quando já está aberto como app instalado) --}}
                @include('partials.instalar-app', ['classe' => 'btn-cab !p-2', 'texto' => 'Baixar o app', 'so_icone' => true])
                {{-- Configurações --}}
                <div class="relative" x-data="{ aberto: false }" @keydown.escape.window="aberto = false" @click.outside="aberto = false">
                    <button type="button" class="btn-cab !p-2" @click="aberto = !aberto"
                            aria-haspopup="menu" :aria-expanded="aberto" aria-label="Configurações" title="Configurações">
                        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">
                            <path d="M18.97 9.84L21.43 10.19 L21.43 13.81 L18.97 14.16A7.3 7.3 0 0 1 18.46 15.41L19.95 17.38 L17.38 19.95 L15.41 18.46A7.3 7.3 0 0 1 14.16 18.97L13.81 21.43 L10.19 21.43 L9.84 18.97A7.3 7.3 0 0 1 8.59 18.46L6.62 19.95 L4.05 17.38 L5.54 15.41A7.3 7.3 0 0 1 5.03 14.16L2.57 13.81 L2.57 10.19 L5.03 9.84A7.3 7.3 0 0 1 5.54 8.59L4.05 6.62 L6.62 4.05 L8.59 5.54A7.3 7.3 0 0 1 9.84 5.03L10.19 2.57 L13.81 2.57 L14.16 5.03A7.3 7.3 0 0 1 15.41 5.54L17.38 4.05 L19.95 6.62 L18.46 8.59A7.3 7.3 0 0 1 18.97 9.84 Z"/>
                            <circle cx="12" cy="12" r="3"/>
                        </svg>
                    </button>

                    <div x-show="aberto" x-cloak x-transition.origin.top.right.duration.150ms
                        class="menu-pop absolute right-0 top-full mt-2 w-48 p-1.5 z-40" role="menu">
                        {{-- idioma da interface (public/js/i18n.js): vale na hora, para este navegador e o app --}}
                        <label class="menu-item flex items-center gap-2" role="menuitem" @click.stop>
                            <span aria-hidden="true">🌐</span><span class="sr-only">Idioma</span>
                            <select data-wf-idioma aria-label="Idioma" class="flex-1 bg-transparent" style="border:0;font-size:inherit;color:inherit"><option>Português</option></select>
                        </label>
                        <button type="button" class="menu-item" role="menuitem" @click="aberto = false; $dispatch('abrir-tema')">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5C9 7.5 6.5 10.2 6.5 13.5a5.5 5.5 0 0011 0C17.5 10.2 15 7.5 12 3.5z"/></svg>
                            Cores
                        </button>

                        <button type="button" class="menu-item" role="menuitem" @click="aberto = false; $dispatch('abrir-biblioteca')">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v16l-5-3-5 3z"/></svg>
                            Biblioteca
                        </button>

                        <button type="button" class="menu-item" role="menuitem" @click="aberto = false; $dispatch('abrir-atalhos')">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3L5 14h6l-1 7 8-11h-6z"/></svg>
                            Atalhos
                        </button>

                        {{-- Áreas: esconder, renomear, reordenar, criar e mover (partials/areas-config) --}}
                        <button type="button" class="menu-item" role="menuitem" @click="aberto = false; $dispatch('abrir-areas')">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><path d="M16.5 13.5v6M13.5 16.5h6"/></svg>
                            Áreas
                        </button>

                        <button type="button" class="menu-item" role="menuitem" @click="aberto = false; $dispatch('abrir-workflows')">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14"/></svg>
                            Importar / exportar
                        </button>

                        <a href="{{ route('atalhos') }}" class="menu-item" role="menuitem">
                            <span class="w-4 h-4 shrink-0 text-center leading-4" aria-hidden="true">📌</span>
                            Atalhos na tela
                        </a>
                        @if (\Illuminate\Support\Facades\Route::has('automacoes.index'))
                            <a href="{{ route('automacoes.index') }}" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M10 8l-2 2 2 2m4-4l2 2-2 2"/></svg>
                                Automações no PC
                            </a>
                        @endif
                        @if (\Illuminate\Support\Facades\Route::has('claude.conectar'))
                            <a href="{{ route('claude.conectar') }}" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></svg>
                                Conectar o Claude
                            </a>
                        @endif
                        <a href="{{ url('/armazenamento') }}" class="menu-item" role="menuitem">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/></svg>
                            Armazenamento
                        </a>
                        @if (\Illuminate\Support\Facades\Route::has('seguranca'))
                            <a href="{{ route('seguranca') }}" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>
                                Segurança (2 etapas)
                            </a>
                        @endif

                        @if ($wfAmb && ! $wfDono)
                            {{-- fundo próprio (imagem ou GIF) e música (áudio ou YouTube) só desta área: partials/ambiente --}}
                            <button type="button" class="menu-item" role="menuitem" @click="aberto = false; $dispatch('abrir-ambiente')">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>
                                Fundo e música
                            </button>
                        @endif

                        {{-- Baixar o app: instala com 1 clique quando o navegador oferece (Chrome, Edge, Android); senão abre a
                             janela com o instalador do Windows e os passos do aparelho (public/js/app-instalavel.js). Some no app instalado. --}}
                        <button type="button" class="menu-item" role="menuitem" data-wf-instalar @click="aberto = false">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 7.5v7m0 0l-3-3m3 3l3-3M10 18.5h4"/></svg>
                            Baixar o app
                        </button>

                        <a href="{{ \Illuminate\Support\Facades\Route::has('planos') ? route('planos') : url('/planos') }}"
                           class="menu-item" role="menuitem" style="color: var(--prim-forte); font-weight: 600;">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z"/></svg>
                            Torne-se Pró
                        </a>

                        @php
                            // respostas novas do "Reclame aqui" e, para a administração, mensagens abertas
                            try {
                                $rqNovas = \App\Models\Reclamacao::where('user_id', auth()->id())->where('resposta_vista', false)->count();
                                $rqAbertas = auth()->user()->eAdmin() ? \App\Models\Reclamacao::where('status', 'aberta')->count() : 0;
                            } catch (\Throwable $e) { $rqNovas = 0; $rqAbertas = 0; }
                        @endphp
                        <a href="{{ route('reclame.index', ['de' => url()->current()]) }}" class="menu-item" role="menuitem">
                            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M12 8v3m0 2.5v.5"/></svg>
                            Reclame aqui
                            @if ($rqNovas)<span class="ml-auto text-xs px-2 rounded-full" style="background: var(--prim); color: var(--on-prim)">{{ $rqNovas }} nova{{ $rqNovas > 1 ? 's' : '' }}</span>@endif
                        </a>
                        @if (auth()->user()->eAdmin())
                            <a href="{{ route('reclame.admin') }}" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 4v5c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V7z"/></svg>
                                Reclamações (admin)
                                @if ($rqAbertas)<span class="ml-auto text-xs px-2 rounded-full" style="background: var(--prim); color: var(--on-prim)">{{ $rqAbertas }}</span>@endif
                            </a>
                            @php try { $pixAvisados = \App\Models\PixPagamento::where('status', 'informado')->count(); } catch (\Throwable $e) { $pixAvisados = 0; } @endphp
                            <a href="{{ route('pix.admin') }}" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9 9-9 9-9-9z"/><path d="M8.5 12h7"/></svg>
                                Pagamentos Pix (admin)
                                @if ($pixAvisados)<span class="ml-auto text-xs px-2 rounded-full" style="background: var(--prim); color: var(--on-prim)">{{ $pixAvisados }}</span>@endif
                            </a>
                            <a href="{{ route('promocoes.admin') }}" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>
                                Promoções (admin)
                            </a>
                            <a href="{{ route('ativar.admin') }}" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h4M7 14h10"/></svg>
                                Códigos de ativação (admin)
                            </a>
                            <a href="{{ route('admin.sites') }}" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>
                                Outros sites (admin)
                            </a>
                            <a href="{{ route('admin.monitor') }}" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>
                                Monitoramento (admin)
                            </a>
                        @endif
                        @if (\App\Support\Anuncios::podeVer(auth()->user()))
                            <a href="{{ route('anuncios.index') }}" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M10.5 9.5v5l4-2.5z"/></svg>
                                Animações de anúncio (só você)
                            </a>
                        @endif

                        <div class="menu-sep" role="separator"></div>

                        <form method="POST" action="{{ route('logout') }}">
                            @csrf
                            <button type="submit" class="menu-item" role="menuitem">
                                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h5v16h-5M4 12h9m0 0l-3-3m3 3l-3 3"/></svg>
                                Sair
                            </button>
                        </form>
                    </div>
                </div>

                <button type="button" class="md:hidden p-2 rounded-md" @click="menu = !menu" aria-label="Abrir menu" :aria-expanded="menu">
                    <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
                </button>
            </div>
        </div>

        <nav x-show="menu" x-cloak class="nav-mobile md:hidden px-4 pb-3 space-y-1 text-sm" aria-label="Principal (celular)">
            <a href="{{ route('painel') }}" class="{{ request()->routeIs('painel') ? 'ativo' : '' }}">Painel</a>
            @foreach ($wfAreasNav as $slug => $a)
                <a href="{{ $a['url'] }}" class="{{ $wfUrlAqui === $a['url'] ? 'ativo' : '' }}">{{ $a['nome'] }}</a>
            @endforeach
            @if (\Illuminate\Support\Facades\Route::has('flower'))<a href="{{ route('flower') }}" class="{{ request()->routeIs('flower') ? 'ativo' : '' }}">Meu Flower</a>@endif
            @if (\Illuminate\Support\Facades\Route::has('plugins.index'))<a href="{{ route('plugins.index') }}" class="{{ request()->routeIs('plugins.index') ? 'ativo' : '' }}">＋ Plugins</a>@endif
        </nav>

        {{-- Celular e app: as abas das áreas sempre à vista, numa faixa que rola para o lado (antes só existiam no menu ☰) --}}
        <nav class="wf-faixa-areas md:hidden" aria-label="Áreas">
            <a href="{{ route('painel') }}" class="{{ request()->routeIs('painel') ? 'ativo' : '' }}">Painel</a>
            @foreach ($wfAreasNav as $slug => $a)
                <a href="{{ $a['url'] }}" class="{{ $wfUrlAqui === $a['url'] ? 'ativo' : '' }}">{{ $a['nome'] }}</a>
            @endforeach
            @if (\Illuminate\Support\Facades\Route::has('flower'))<a href="{{ route('flower') }}" class="{{ request()->routeIs('flower') ? 'ativo' : '' }}">Meu Flower</a>@endif
            @if (\Illuminate\Support\Facades\Route::has('plugins.index'))<a href="{{ route('plugins.index') }}" class="{{ request()->routeIs('plugins.index') ? 'ativo' : '' }}">＋ Plugins</a>@endif
        </nav>
    </header>
    @endunless

    @php
        $telaLarga = request()->routeIs('plugins.abrir') || trim($__env->yieldContent('largura')) === 'larga';
    @endphp
    <div @if ($telaLarga) style="max-width: min(1800px, 97vw)" @endif class="cab-pagina {{ $telaLarga ? '' : 'max-w-6xl' }} mx-auto px-4 sm:px-8 pt-8 sm:pt-10 pb-6">
        @if ($telaLarga)
            <div class="flex items-center justify-between gap-3 flex-wrap"><h1 class="titulo text-3xl sm:text-4xl">@yield('titulo', 'Painel')</h1>@include('partials.atalho-botao')</div>
        @else
        <h1 class="titulo text-3xl sm:text-4xl">@yield('titulo', 'Painel')</h1>
        @endif
        <p class="texto-2 text-sm mt-1.5">@yield('subtitulo')</p>
    </div>

    <main @if ($telaLarga) style="max-width: min(1800px, 97vw)" @endif class="{{ $telaLarga ? '' : 'max-w-6xl' }} mx-auto px-4 sm:px-8 pb-16">
        <div data-atualiza="avisos">
            @if (session('ok'))
                <div class="aviso-ok" role="status"
                    x-data="{ saindo: false }"
                    x-init="setTimeout(() => saindo = true, 3000)"
                    :class="{ 'saindo': saindo }">
                    {{ session('ok') }}
                </div>
            @endif
        </div>
        {{-- conta de administração sem verificação em duas etapas: lembrete até ativar (DoisFatoresController) --}}
        @if (auth()->user()?->eAdmin() && ! auth()->user()->temDoisFatores() && ! request()->routeIs('seguranca') && \Illuminate\Support\Facades\Route::has('seguranca'))
            <div class="mb-4 p-3 rounded-lg text-sm flex flex-wrap items-center gap-3" role="alert" data-aviso-2fa
                 style="background: color-mix(in srgb, #d97706 15%, transparent); color: #92400e; border: 1px solid color-mix(in srgb, #d97706 40%, transparent)">
                <span class="flex-1 min-w-0"><b>Conta de administração sem verificação em duas etapas.</b> Ative para que só a senha não baste para entrar.</span>
                <a href="{{ route('seguranca') }}" class="btn !py-1 text-sm">Ativar agora</a>
            </div>
        @endif
        @yield('conteudo')
    </main>

    @unless ($wfCartaoAtivo)
    {{-- Painel de cores e fundo: fica ao lado, sem escurecer a tela, para ver o resultado enquanto ajusta --}}
    <div x-data="temaForm(@js($prim), @js($cab), @js($fundoIni), @js($fundoUrl), @js($fundoSalvar))" x-show="aberto" x-cloak
         @abrir-tema.window="aberto = true; aba = 'cores'" @abrir-biblioteca.window="aberto = true; aba = 'biblioteca'" @abrir-lixeira.window="aberto = true; aba = 'lixeira'" @abrir-workflows.window="aberto = true; aba = 'workflows'" @abrir-atalhos.window="aberto = true; aba = 'atalhos'"
         @keydown.escape.window="if (aberto) cancelar()"
         class="fixed inset-0 z-50"
         role="dialog" aria-modal="true" aria-labelledby="tema-titulo">
        <div class="absolute inset-0" @click="cancelar()"></div>

        <div class="painel-config card shadow-xl absolute top-20 right-4 left-4 sm:left-auto sm:w-[26rem] max-h-[calc(100vh-6rem)] max-h-[calc(100dvh-6rem)] overflow-auto p-6 space-y-5">

        <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Configurações">
            <button type="button" role="tab" class="btn-sec flex-1" :class="{ '!bg-[var(--prim)] !text-[var(--on-prim)]': aba === 'cores' }" :aria-selected="aba === 'cores'" @click="aba = 'cores'">Cores e fundo</button>
            <button type="button" role="tab" class="btn-sec flex-1" :class="{ '!bg-[var(--prim)] !text-[var(--on-prim)]': aba === 'biblioteca' }" :aria-selected="aba === 'biblioteca'" @click="aba = 'biblioteca'; $dispatch('abrir-biblioteca')">Biblioteca</button>
            <button type="button" role="tab" class="btn-sec flex-1" :class="{ '!bg-[var(--prim)] !text-[var(--on-prim)]': aba === 'lixeira' }" :aria-selected="aba === 'lixeira'" @click="aba = 'lixeira'; $dispatch('abrir-lixeira')">Histórico</button>
            <button type="button" role="tab" class="btn-sec flex-1" :class="{ '!bg-[var(--prim)] !text-[var(--on-prim)]': aba === 'workflows' }" :aria-selected="aba === 'workflows'" @click="aba = 'workflows'">Workflows</button>
            <button type="button" role="tab" class="btn-sec flex-1" :class="{ '!bg-[var(--prim)] !text-[var(--on-prim)]': aba === 'atalhos' }" :aria-selected="aba === 'atalhos'" @click="aba = 'atalhos'">Atalhos</button>
            <button type="button" role="tab" class="btn-sec flex-1" :class="{ '!bg-[var(--prim)] !text-[var(--on-prim)]': aba === 'tela' }" :aria-selected="aba === 'tela'" @click="aba = 'tela'">Tela</button>
        </div>

        <form method="POST" action="{{ route('tema.update') }}" @submit.prevent="salvar($event)" x-show="aba === 'cores'" class="space-y-5">
            @csrf
            @method('PUT')

            <div>
                <h2 id="tema-titulo" class="titulo text-2xl">Cores e fundo</h2>
                <p class="text-sm texto-2 mt-1">Escolha um tema pronto, ajuste as cores e personalize o fundo da página. O resultado aparece ao lado enquanto você ajusta.</p>
            </div>

            <div class="grid grid-cols-3 gap-2">
                <template x-for="p in presets" :key="p.nome">
                    <button type="button" class="preset" @click="aplicar(p.p, p.c)">
                        <span class="flex h-6 rounded overflow-hidden mb-1.5">
                            <span class="flex-1" :style="'background:' + p.c"></span>
                            <span class="flex-1" :style="'background:' + p.p"></span>
                        </span>
                        <span class="text-xs" x-text="p.nome"></span>
                    </button>
                </template>
            </div>

            <div class="grid grid-cols-2 gap-4">
                <label class="text-sm font-medium">Botões e destaques
                    <input type="color" name="cor_primaria" x-model="prim" @input="previa()" class="seletor">
                </label>
                <label class="text-sm font-medium">Cabeçalhos e tabelas
                    <input type="color" name="cor_cabecalho" x-model="cab" @input="previa()" class="seletor">
                </label>
            </div>

            {{-- ===== Fundo da página ===== --}}
            <div class="pt-5 space-y-5" style="border-top: 1px solid var(--linha)">
                <div>
                    <h3 class="titulo text-lg">Fundo da página</h3>
                    <p class="text-xs texto-2 mt-1">Cor sólida, imagem ou GIF animado. Vale para todas as páginas.</p>
                </div>

                <div>
                    <label class="rotulo">Cor de fundo</label>
                    <div class="flex flex-wrap items-center gap-2">
                        <template x-for="c in coresFundo" :key="c.nome">
                            <button type="button" class="fundo-cor" :title="c.nome" :aria-label="c.nome" :aria-pressed="f.cor === c.v"
                                    :style="'background:' + (c.v || 'color-mix(in srgb, var(--prim) 2%, #090c10)') + ';' + (f.cor === c.v ? 'border-color:var(--prim);box-shadow:0 0 0 3px color-mix(in srgb, var(--prim) 25%, transparent)' : '')"
                                    @click="f.cor = c.v; previaFundo()"></button>
                        </template>
                        <input type="color" class="fundo-cor" title="Outra cor" aria-label="Escolher outra cor"
                               :value="f.cor || '#090c10'" @input="f.cor = $event.target.value; previaFundo()">
                    </div>
                </div>

                <div class="space-y-2">
                    <label class="rotulo">Imagem ou GIF</label>
                    <div class="flex flex-wrap items-center gap-3">
                        <label class="btn-sec cursor-pointer">
                            <span x-text="imagemAtual ? 'Trocar arquivo' : 'Escolher arquivo'"></span>
                            <input type="file" accept="image/*" class="sr-only"
                                   @change="escolherImagem($event.target.files[0]); $event.target.value = ''">
                        </label>
                        <button type="button" class="link-prim text-sm" x-show="imagemAtual" @click="tirarImagem()">Remover</button>
                    </div>
                    <form class="flex gap-2" @submit.prevent="baixarLink($refs.linkFundo)" @paste="colarImagem($event)">
                        <input x-ref="linkFundo" type="url" class="campo flex-1 !py-1.5 text-sm" maxlength="2000" placeholder="ou cole o link de um GIF (Tenor, Giphy, Pinterest...)" aria-label="Link da imagem ou GIF">
                        <button class="btn-sec !py-1.5 text-sm" :disabled="baixando" x-text="baixando ? 'Baixando…' : 'Usar link'"></button>
                    </form>
                    <p class="text-xs texto-2">JPG e PNG são reduzidos sozinhos. GIF e WebP animados mantêm a animação e podem ter até 25 MB. Também dá para arrastar um GIF de outra página.</p>
                    <p class="text-xs" x-show="enviandoMidia" x-text="'Enviando o GIF… ' + Math.round(enviandoMidia * 100) + '%'" role="status"></p>
                </div>

                <div class="space-y-4">
                    <div>
                        <label class="rotulo">Como encaixar</label>
                        <select class="campo" :disabled="!imagemAtual" @change="f.ajuste = $event.target.value; previaFundo()">
                            <option value="cover" :selected="f.ajuste === 'cover'">Preencher a tela</option>
                            <option value="contain" :selected="f.ajuste === 'contain'">Mostrar inteira</option>
                            <option value="repeat" :selected="f.ajuste === 'repeat'">Repetir como padrão</option>
                        </select>
                    </div>
                    <div>
                        <label class="rotulo flex justify-between"><span>Escurecer</span><span class="texto-2 font-normal" x-text="f.escurecer + '%'"></span></label>
                        <input type="range" min="0" max="90" step="5" class="w-full" :disabled="!imagemAtual"
                               :value="f.escurecer" @input="f.escurecer = +$event.target.value; previaFundo()">
                    </div>
                    <div>
                        <label class="rotulo flex justify-between"><span>Desfoque</span><span class="texto-2 font-normal" x-text="f.desfoque + ' px'"></span></label>
                        <input type="range" min="0" max="20" step="1" class="w-full" :disabled="!imagemAtual"
                               :value="f.desfoque" @input="f.desfoque = +$event.target.value; previaFundo()">
                    </div>
                </div>

                <p class="erro" x-text="erro"></p>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2">
                <button type="button" class="link-prim text-sm" @click="restaurarFundo()">Restaurar fundo</button>
                <div class="flex gap-2">
                    <button type="button" class="btn-sec" @click="cancelar()">Cancelar</button>
                    <button type="submit" class="btn" :disabled="salvando" x-text="salvando ? 'Salvando…' : 'Salvar'"></button>
                </div>
            </div>
        </form>

        {{-- ===== Biblioteca: blocos salvos, para colar na página atual ===== --}}
        <section x-show="aba === 'biblioteca'" x-cloak x-data="bibliotecaPainel()" class="space-y-4">
            <div>
                <h2 class="titulo text-2xl">Biblioteca</h2>
                <p class="text-sm texto-2 mt-1">Use o ícone de marcador no cabeçalho de um bloco para salvá-lo aqui. Depois, em qualquer página, clique em “Colar aqui” para criar uma cópia.</p>
            </div>

            <div class="flex gap-2">
                <input class="campo" x-model="busca" placeholder="Buscar" aria-label="Buscar na biblioteca">
                <select class="campo !w-auto" x-model="tipo" aria-label="Filtrar por tipo">
                    <option value="">Todos</option>
                    <template x-for="(nome, id) in tipos" :key="id"><option :value="id" x-text="nome"></option></template>
                </select>
            </div>

            <p class="text-xs texto-2" x-show="!pode && !carregando">Esta página não tem quadro de blocos, então não dá para colar aqui. Abra uma página com quadro (por exemplo, Carteira).</p>
            <p class="erro" x-text="erro"></p>
            <p class="text-sm texto-2" x-show="carregando">Carregando…</p>
            <p class="text-sm texto-2" x-show="!carregando && !itens.length">Nada salvo ainda.</p>
            <p class="text-sm texto-2" x-show="!carregando && itens.length && !filtrados.length">Nenhum item com esse filtro.</p>

            <ul class="space-y-2">
                <template x-for="i in filtrados" :key="i.id">
                    <li class="card p-3 space-y-2" :style="i.cor ? 'border-top:2px solid ' + i.cor : ''">
                        <div class="flex items-center gap-2">
                            <input class="campo !py-1 flex-1 font-medium" :value="i.nome" @change="renomear(i, $event.target.value)" aria-label="Nome do item">
                            <button type="button" class="mini-btn perigo" title="Excluir da biblioteca" @click="remover(i)">✕</button>
                        </div>
                        <template x-if="i.tipo === 'imagem' && i.imagem">
                            <img :src="i.imagem" alt="" class="w-full h-24 object-cover rounded-lg">
                        </template>
                        <div class="flex items-center justify-between gap-3">
                            <p class="text-xs texto-2 min-w-0 truncate"><span x-text="rotuloTipo(i.tipo)"></span> · <span x-text="resumo(i)"></span></p>
                            <button type="button" class="btn !py-1.5 shrink-0" :disabled="!pode" :class="{ 'opacity-50 cursor-not-allowed': !pode }" @click="colar(i)">Colar aqui</button>
                        </div>
                    </li>
                </template>
            </ul>
        </section>

        {{-- ===== Histórico: blocos excluídos desta página, para reconstruir ===== --}}
        <section x-show="aba === 'lixeira'" x-cloak x-data="lixeiraPainel()" class="space-y-4">
            <div>
                <h2 class="titulo text-2xl">Histórico</h2>
                <p class="text-sm texto-2 mt-1">Blocos excluídos desta página. Clique em “Restaurar” para recriá-los. Se a página for excluída, o histórico dela também some.</p>
            </div>

            <p class="text-xs texto-2" x-show="!pode">Esta página não tem quadro de blocos, então não dá para restaurar aqui.</p>
            <p class="text-sm texto-2" x-show="!itens.length">Nenhum bloco excluído nesta página.</p>

            <ul class="space-y-2">
                <template x-for="i in itens" :key="i.id">
                    <li class="card p-3 space-y-2" :style="i.cor ? 'border-top:2px solid ' + i.cor : ''">
                        <div class="flex items-center gap-2">
                            <p class="flex-1 min-w-0 truncate font-medium" x-text="i.titulo || i.nome"></p>
                            <span class="text-xs texto-2 shrink-0" x-text="quando(i)"></span>
                            <button type="button" class="mini-btn perigo" title="Apagar de vez" @click="excluir(i)">✕</button>
                        </div>
                        <template x-if="i.tipo === 'imagem' && i.imagem">
                            <img :src="i.imagem" alt="" class="w-full h-24 object-cover rounded-lg">
                        </template>
                        <div class="flex items-center justify-between gap-3">
                            <p class="text-xs texto-2 min-w-0 truncate"><span x-text="rotuloTipo(i.tipo)"></span> · <span x-text="resumo(i)"></span></p>
                            <button type="button" class="btn !py-1.5 shrink-0" :disabled="!pode || !colavel(i)" :class="{ 'opacity-50 cursor-not-allowed': !pode || !colavel(i) }" @click="restaurar(i)">Restaurar</button>
                        </div>
                    </li>
                </template>
            </ul>

            <button type="button" class="btn-sec" x-show="itens.length" @click="esvaziar()">Esvaziar histórico</button>
        </section>

        {{-- ===== Workflows: baixar as áreas em um arquivo e importar de outra conta ===== --}}
        <section x-show="aba === 'workflows'" x-cloak x-data="workflowsTransfer()"
                 x-init="$watch('aba', v => { if (v === 'workflows') carregarUmaVez() })" class="space-y-5">
            <div>
                <h2 class="titulo text-2xl">Importar e exportar</h2>
                <p class="text-sm texto-2 mt-1">Baixe Corpo, Mente, Carteira e Diverso em um único arquivo e envie para outra conta. Quem importar recebe esses dados no lugar dos que tem hoje.</p>
            </div>

            <div class="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
                <button type="button" class="btn" :disabled="exportando" @click="exportarTudo()">
                    <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14"/></svg>
                    <span x-text="exportando ? 'Gerando…' : 'Baixar tudo'"></span>
                </button>
                <label class="btn-sec cursor-pointer">
                    <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V9m0 0l-4 4m4-4l4 4M5 5h14"/></svg>
                    <span>Importar arquivo</span>
                    <input type="file" accept=".json,application/json" class="sr-only"
                           @change="escolherArquivo($event.target.files[0]); $event.target.value = ''">
                </label>
            </div>

            <p class="erro" x-show="!configurado">Faltam as rotas: <span x-text="faltando"></span>.</p>
            <p class="erro" x-text="erro"></p>
            <button type="button" class="link-prim text-sm" x-show="tentou && !carregado && !carregando && configurado" @click="carregar()">Recarregar lista</button>
            <p class="aviso-ok !mb-0" x-show="ok" x-text="ok" role="status"></p>

            {{-- Baixar só algumas áreas --}}
            <div class="space-y-3 pt-5" style="border-top: 1px solid var(--linha)" x-show="configurado && itens.length">
                <h3 class="titulo text-lg">Baixar só algumas áreas</h3>

                <ul class="space-y-2">
                    <template x-for="i in itens" :key="i.id">
                        <li class="card p-2.5 flex items-center gap-3">
                            <input type="checkbox" :value="i.id" x-model="selecionados" :aria-label="'Selecionar ' + i.nome">
                            <div class="min-w-0 flex-1">
                                <p class="text-sm font-medium truncate" x-text="i.nome"></p>
                                <p class="text-xs texto-2" x-text="resumo(i)"></p>
                            </div>
                        </li>
                    </template>
                </ul>

                <button type="button" class="btn-sec w-full" :disabled="exportando || !selecionados.length" @click="exportarMarcadas()"
                        x-text="selecionados.length ? 'Baixar ' + selecionados.length + ' selecionada(s)' : 'Marque as áreas acima'"></button>
            </div>

            {{-- Pré-visualização do arquivo escolhido --}}
            <template x-if="pacote">
                <div class="space-y-3 pt-5" style="border-top: 1px solid var(--linha)">
                    <h3 class="titulo text-lg">Importar</h3>
                    <p class="text-xs texto-2 truncate" x-text="nomeArquivo"></p>
                    <p class="erro" x-show="avisoIntegridade">Este arquivo foi alterado depois de baixado. Importe só se você confia na origem.</p>

                    <ul class="space-y-2">
                        <template x-for="(w, idx) in pacote.workflows" :key="idx">
                            <li class="card p-2.5 flex items-center gap-3">
                                <input type="checkbox" :checked="selImport.includes(idx)" @change="alternarImport(idx)" :aria-label="'Importar ' + w.nome">
                                <div class="min-w-0 flex-1">
                                    <p class="text-sm font-medium truncate" x-text="w.nome"></p>
                                    <p class="text-xs texto-2" x-text="resumoPacote(w)"></p>
                                </div>
                            </li>
                        </template>
                    </ul>

                    <p class="text-xs texto-2">Importar <strong>substitui</strong> o conteúdo atual das áreas marcadas. Baixe um backup antes se quiser guardá-lo.</p>

                    <div class="flex flex-wrap justify-end gap-2">
                        <button type="button" class="btn-sec" @click="cancelarImportacao()">Cancelar</button>
                        <button type="button" class="btn" :disabled="importando || !selImport.length" @click="importar()"
                                x-text="importando ? 'Importando…' : 'Importar ' + selImport.length"></button>
                    </div>
                </div>
            </template>
        </section>
        {{-- Tela: zoom da interface e tipo de aparelho (cada tipo guarda o próprio layout dos cartões). Vale para este aparelho. --}}
        <section x-show="aba === 'tela'" x-cloak class="space-y-5"
                 x-data="{
                    zoom: (() => { try { return parseFloat(localStorage.getItem('wf-zoom') || '1') || 1; } catch (e) { return 1; } })(),
                    aparelho: (() => { try { return localStorage.getItem('wf-aparelho') || ''; } catch (e) { return ''; } })(),
                    usarZoom(z) {
                        this.zoom = Math.min(1.6, Math.max(0.6, Math.round(z * 10) / 10));
                        try { this.zoom === 1 ? localStorage.removeItem('wf-zoom') : localStorage.setItem('wf-zoom', String(this.zoom)); } catch (e) {}
                        document.documentElement.style.fontSize = this.zoom === 1 ? '' : (this.zoom * 100) + '%';
                    },
                    usarAparelho(v) {
                        this.aparelho = v;
                        try { v ? localStorage.setItem('wf-aparelho', v) : localStorage.removeItem('wf-aparelho'); } catch (e) {}
                        window.dispatchEvent(new CustomEvent('wf-aparelho', { detail: { aparelho: v } }));
                    },
                 }">
            <div>
                <h2 class="titulo text-2xl">Tela</h2>
                <p class="text-sm texto-2 mt-1">Ajustes deste aparelho (ficam só neste navegador). Cada tipo de aparelho tem o próprio layout dos cartões: arrumar no notebook não bagunça o do monitor.</p>
            </div>

            <div class="space-y-2">
                <p class="font-semibold text-sm" id="zoom-rotulo">Zoom da interface</p>
                <p class="text-xs texto-2">Aumenta ou diminui textos, botões e espaços. Útil quando o zoom do navegador (Ctrl + e Ctrl −) não funciona.</p>
                <div class="flex items-center gap-2" role="group" aria-labelledby="zoom-rotulo">
                    <button type="button" class="btn-sec !py-1" @click="usarZoom(zoom - 0.1)" :disabled="zoom <= 0.6" aria-label="Diminuir o zoom">−</button>
                    <input type="range" min="0.6" max="1.6" step="0.1" class="flex-1" :value="zoom" @input="usarZoom(+$event.target.value)" aria-label="Zoom da interface">
                    <button type="button" class="btn-sec !py-1" @click="usarZoom(zoom + 0.1)" :disabled="zoom >= 1.6" aria-label="Aumentar o zoom">+</button>
                    <span class="text-sm w-12 text-right" x-text="Math.round(zoom * 100) + '%'"></span>
                </div>
                <button type="button" class="link-prim text-xs" x-show="zoom !== 1" @click="usarZoom(1)">Voltar a 100%</button>
            </div>

            <div class="space-y-2">
                <label class="font-semibold text-sm block" for="aparelho-sel">Este aparelho é</label>
                <select id="aparelho-sel" class="campo" :value="aparelho" @change="usarAparelho($event.target.value)">
                    <option value="">Automático (pela largura da janela)</option>
                    <option value="p">Notebook pequeno / tablet</option>
                    <option value="m">Notebook</option>
                    <option value="g">Monitor</option>
                    <option value="gg">Monitor grande / TV</option>
                </select>
                <p class="text-xs texto-2">Ao trocar, os cartões voltam ao layout guardado para esse tipo (ou ficam como estão, se ainda não houver um). Arrume do seu jeito: fica guardado para esse tipo de aparelho. No celular os cartões ficam um embaixo do outro.</p>
                <button type="button" class="btn-sec !py-1.5 w-full" @click="window.dispatchEvent(new CustomEvent('wf-reorganizar'))">Organizar a aba atual para este aparelho</button>
            </div>
        </section>

        {{-- Atalhos: organização automática dos cartões (opcional) e teclas de atalho personalizáveis --}}
        <section x-show="aba === 'atalhos'" x-cloak x-data="atalhosPainel()" class="space-y-5"
                 x-init="$watch('aba', v => { if (v === 'atalhos') atualizar(); else parar() })">
            <div>
                <h2 class="titulo text-2xl">Atalhos</h2>
                <p class="text-sm texto-2 mt-1">Ajustes rápidos dos quadros e as teclas que fazem as ações mais comuns. Tudo fica salvo na sua conta.</p>
            </div>

            <div class="wf-opcao">
                <div class="min-w-0">
                    <p class="font-semibold text-sm" id="org-auto-rotulo">Organizar cartões automaticamente</p>
                    <p class="text-xs texto-2 mt-1">Ao abrir a página ou mudar o tamanho da janela, os cartões são encaixados por tamanho, sem buracos e sem ficar um por cima do outro. Desligado, cada cartão fica exatamente onde você deixou.</p>
                </div>
                <button type="button" role="switch" class="wf-chave" :aria-checked="ligado ? 'true' : 'false'"
                        aria-labelledby="org-auto-rotulo" @click="alternar()">
                    <span class="sr-only" x-text="ligado ? 'Ligado' : 'Desligado'"></span>
                </button>
            </div>

            <div class="space-y-2">
                <button type="button" class="btn w-full disabled:opacity-50 disabled:cursor-not-allowed" :disabled="!temQuadro" @click="reorganizarAgora()">Reorganizar a aba atual agora</button>
                <p class="text-xs texto-2" x-show="!temQuadro">Disponível nas páginas com quadro: Corpo, Mente, Carteira e Diverso.</p>
            </div>

            <a href="{{ route('atalhos') }}" class="cartao p-3 flex items-center gap-3 text-sm" style="text-decoration:none">
                <span class="text-xl" aria-hidden="true">📌</span>
                <span class="flex-1"><b>Atalhos na tela</b><br><span class="texto-2">Ícone no computador ou celular que abre direto uma aba ou um cartão (ex.: quadro de hábitos).</span></span>
            </a>

            <div class="space-y-3" style="border-top: 1px solid var(--linha); padding-top: 1rem">
                <div class="flex items-center justify-between gap-2">
                    <p class="font-semibold text-sm">Teclas de atalho</p>
                    <button type="button" class="link-prim text-xs" x-show="temPersonalizado()" @click="restaurarTodos()">Voltar todas ao padrão</button>
                </div>
                <p class="text-xs texto-2">Clique numa tecla para trocar e aperte a combinação nova (use <kbd>Alt</kbd> ou <kbd>Ctrl</kbd> junto). <kbd>Esc</kbd> cancela, <kbd>Backspace</kbd> deixa a ação sem tecla. As ações de cartão agem no último cartão em que você clicou.</p>
                <p class="aviso-ok text-xs" x-show="nota" x-text="nota" role="status"></p>

                <template x-for="g in grupos()" :key="g">
                    <div>
                        <p class="text-xs font-semibold texto-2 uppercase tracking-wide mb-1" x-text="g"></p>
                        <ul class="wf-teclas text-sm">
                            <template x-for="a in acoesDo(g)" :key="a.id">
                                <li>
                                    <span class="min-w-0" x-text="a.nome"></span>
                                    <span class="flex items-center gap-1 shrink-0">
                                        <button type="button" class="wf-tecla-btn" :class="{ 'gravando': gravando === a.id }" @click="gravar(a.id)"
                                                :aria-label="'Trocar a tecla de: ' + a.nome" :title="gravando === a.id ? 'Aperte a combinação nova…' : 'Clique para trocar'">
                                            <template x-if="gravando === a.id"><span>Aperte…</span></template>
                                            <template x-if="gravando !== a.id && tecla(a.id)">
                                                <span class="flex items-center gap-1">
                                                    <template x-for="(p, i) in partes(tecla(a.id))" :key="i"><kbd x-text="p"></kbd></template>
                                                </span>
                                            </template>
                                            <template x-if="gravando !== a.id && !tecla(a.id)"><span class="texto-2">sem tecla</span></template>
                                        </button>
                                        <button type="button" class="mini-btn" x-show="personalizado(a.id)" @click="padrao(a.id)" title="Voltar ao padrão" aria-label="Voltar ao padrão">↺</button>
                                    </span>
                                </li>
                            </template>
                        </ul>
                    </div>
                </template>
                <p class="text-xs texto-2"><kbd>Esc</kbd> fecha este painel e <kbd>Ctrl</kbd> + clique marca vários cartões (essas duas não mudam).</p>
            </div>

            {{-- textos rápidos (atalho que vira texto ao digitar): desenhado por public/js/expansor.js --}}
            <div id="wf-expansor-painel" class="space-y-3" style="border-top: 1px solid var(--linha); padding-top: 1rem"></div>
            {{-- os mesmos textos rápidos em qualquer programa do Windows: agente pequeno (agente/expansor.cs), sem reinstalar o app --}}
            <div class="mt-3 text-xs texto-2" style="border: 1px solid var(--linha); border-radius: .6rem; padding: .75rem"
                 x-data="{ pcs: null, async ver() { try { const r = await fetch('{{ route('automacoes.computadores') }}', { headers: { Accept: 'application/json' } }); this.pcs = r.ok ? await r.json() : []; } catch (e) { this.pcs = []; } } }"
                 x-init="ver()">
                <p class="font-semibold" style="color: var(--tinta)">Usar os atalhos em todo o Windows (e-mail, Word, WhatsApp…)</p>
                <ol class="mt-1" style="list-style: decimal; padding-left: 1.1rem; line-height: 1.6">
                    <li>Clique em <b>Ativar no Windows</b>: baixa um arquivo pequeno.</li>
                    <li>Abra o arquivo baixado. Se o Windows avisar, clique em <b>Mais informações › Executar assim mesmo</b>.</li>
                    <li>Pronto: digite um atalho em qualquer programa.</li>
                </ol>
                <div class="mt-2 flex flex-wrap items-center gap-2">
                    <a href="{{ route('textos.windows') }}" class="btn !py-1 !px-3" @click="setTimeout(() => ver(), 20000)">⤓ Ativar no Windows</a>
                    <span x-show="pcs && pcs.some(p => p.online)" x-cloak style="color: var(--verde, #2dd4bf)">✓ Ligado em <span x-text="pcs && pcs.filter(p => p.online).map(p => p.nome).join(', ')"></span></span>
                    <span x-show="pcs && !pcs.some(p => p.online)" x-cloak>Nenhum computador ligado ainda.</span>
                </div>
                <p class="mt-2">Atalhos novos chegam ao Windows em até 2 minutos. Para desligar: ícone do Work Flower perto do relógio › <b>Textos rápidos no Windows</b>. Programas abertos como administrador não recebem a troca.</p>
            </div>
        </section>

        </div>
    </div>

    @endunless

    {{-- Voltar ao topo: aparece depois de rolar a página (atalho padrão Alt + ↑) --}}
    <button type="button" id="wf-topo" class="wf-topo-btn" aria-label="Voltar ao topo da página" title="Voltar ao topo">
        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5m0 0l-6 6m6-6l6 6"/></svg>
    </button>

    <script>
        function temaForm(primInicial, cabInicial, fundoIni, urlImagem, urlFundo) {
            const PAPEL_PADRAO = 'color-mix(in srgb, var(--prim) 2%, #090c10)';
            const LIMITE_ARQUIVO = 4000000; // GIF/WebP animados entram sem alteração, até 4 MB
            const copia = o => JSON.parse(JSON.stringify(o));

            /** Lê o arquivo como está (mantém a animação do GIF). */
            function lerComoTexto(arquivo) {
                return new Promise((ok, falha) => {
                    const r = new FileReader();
                    r.onload = () => ok(r.result);
                    r.onerror = () => falha(r.error);
                    r.readAsDataURL(arquivo);
                });
            }

            /** Reduz JPG/PNG e devolve um JPEG em texto (data URL). */
            function reduzir(arquivo, max, qualidade) {
                return new Promise((ok, falha) => {
                    const img = new Image();
                    const url = URL.createObjectURL(arquivo);
                    img.onload = () => {
                        const k = Math.min(1, max / Math.max(img.width, img.height));
                        const cv = document.createElement('canvas');
                        cv.width = Math.round(img.width * k);
                        cv.height = Math.round(img.height * k);
                        const cx = cv.getContext('2d');
                        cx.fillStyle = '#fff';
                        cx.fillRect(0, 0, cv.width, cv.height);
                        cx.drawImage(img, 0, 0, cv.width, cv.height);
                        URL.revokeObjectURL(url);
                        ok(cv.toDataURL('image/jpeg', qualidade));
                    };
                    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem')); };
                    img.src = url;
                });
            }

            const nucleo = x => JSON.stringify([x.cor, x.ajuste, +x.escurecer, +x.desfoque]);

            return {
                aberto: false,
                aba: 'cores',
                prim: primInicial,
                cab: cabInicial,
                presets: [
                    { nome: 'Sinal',   p: '#f2c230', c: '#0e1319' },
                    { nome: 'Caverna', p: '#2dd4bf', c: '#0b1417' },
                    { nome: 'Neon',    p: '#a78bfa', c: '#100d1c' },
                    { nome: 'Brasa',   p: '#fb923c', c: '#161009' },
                    { nome: 'Rosé',    p: '#f472b6', c: '#170b12' },
                    { nome: 'Aço',     p: '#94a3b8', c: '#0c1118' },
                ],

                // fundo
                salvando: false,
                erro: '',
                salvo: copia(fundoIni),   // o que está gravado no servidor
                f: copia(fundoIni),       // o que está sendo editado
                novaImagem: null,         // arquivo escolhido e ainda não salvo
                novaMidia: null,          // GIF/WebP grande já enviado em pedaços (token de /midia)
                enviandoMidia: 0,         // progresso do envio (0 = parado)
                removerImagem: false,
                coresFundo: [
                    { nome: 'Padrão', v: null },
                    { nome: 'Preto', v: '#05070a' },
                    { nome: 'Grafite', v: '#12161c' },
                    { nome: 'Marinho', v: '#0a1424' },
                    { nome: 'Ameixa', v: '#150c1d' },
                    { nome: 'Floresta', v: '#0b1a14' },
                    { nome: 'Terra', v: '#1a120b' },
                ],

                get imagemAtual() {
                    if (this.novaImagem) return this.novaImagem;
                    if (this.removerImagem || !this.f.imagem || !urlImagem) return null;
                    return urlImagem + '?v=' + this.f.versao;
                },

                // ----- cores do tema -----
                aplicar(p, c) { this.prim = p; this.cab = c; this.previa(); },
                previa() {
                    const r = document.documentElement.style;
                    r.setProperty('--prim', this.prim);
                    r.setProperty('--cab', this.cab);
                    r.setProperty('--on-prim', this.contraste(this.prim));
                    r.setProperty('--on-cab', this.contraste(this.cab));
                },
                contraste(hex) {
                    const n = parseInt(hex.slice(1), 16);
                    const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
                    return lum > 0.6 ? '#14171b' : '#ffffff';
                },

                // ----- fundo -----
                /** Mostra na hora, na própria página, o que está sendo escolhido. */
                previaFundo() {
                    const raiz = document.documentElement.style;
                    const img = document.getElementById('fundo-img');
                    const veu = document.getElementById('fundo-veu');
                    raiz.setProperty('--papel', this.f.cor || PAPEL_PADRAO);

                    const url = this.imagemAtual;
                    if (url) {
                        img.style.display = '';
                        img.style.backgroundImage = 'url("' + url + '")';
                        img.style.backgroundSize = this.f.ajuste === 'repeat' ? 'auto' : this.f.ajuste;
                        img.style.backgroundRepeat = this.f.ajuste === 'repeat' ? 'repeat' : 'no-repeat';
                        img.style.filter = this.f.desfoque ? 'blur(' + this.f.desfoque + 'px)' : 'none';
                        img.style.inset = this.f.desfoque ? '-40px' : '0';
                        veu.style.display = '';
                        veu.style.background = 'color-mix(in srgb, var(--papel) ' + this.f.escurecer + '%, transparent)';
                    } else {
                        img.style.display = 'none';
                        veu.style.display = 'none';
                    }
                },

                baixando: false,
                /** Link colado, imagem colada ou arrastada de outro site (public/js/baixar-imagem.js). */
                async usarDe(promessa) {
                    this.erro = ''; this.baixando = true;
                    try { const f = await promessa; if (f) await this.escolherImagem(f); else this.erro = 'Não achei uma imagem aí. Use o link direto do GIF.'; }
                    catch (e) { this.erro = e.message || 'Não consegui baixar essa imagem.'; }
                    finally { this.baixando = false; }
                },
                baixarLink(campo) { if (campo.value.trim()) this.usarDe(window.wfBaixarImagem(campo.value)).then(() => { if (!this.erro) campo.value = ''; }); },
                colarImagem(e) { const d = e.clipboardData; if (d && [...d.items].some(i => i.kind === 'file')) { e.preventDefault(); this.usarDe(window.wfArquivoDe(d)); } },
                soltarImagem(dt) { this.usarDe(window.wfArquivoDe(dt)); },
                async escolherImagem(arquivo) {
                    if (!arquivo || !arquivo.type.startsWith('image/')) return;
                    this.erro = '';
                    try {
                        let url;
                        if (arquivo.type === 'image/gif' || arquivo.type === 'image/webp') {
                            if (arquivo.size > LIMITE_ARQUIVO) {
                                // grande: vai em pedaços para o servidor agora; a prévia usa o arquivo local
                                if (!window.wfEnviarMidia) { this.erro = 'Recarregue a página e tente de novo.'; return; }
                                this.enviandoMidia = 0.01;
                                try {
                                    const m = await window.wfEnviarMidia(arquivo, p => { this.enviandoMidia = Math.max(0.01, p); });
                                    this.novaMidia = m.token;
                                    this.novaImagem = URL.createObjectURL(arquivo);
                                    this.removerImagem = false;
                                    this.previaFundo();
                                } catch (e) { this.erro = e.message || 'Não consegui enviar esse arquivo.'; }
                                finally { this.enviandoMidia = 0; }
                                return;
                            }
                            url = await lerComoTexto(arquivo);
                        } else {
                            url = await reduzir(arquivo, 1920, 0.8);
                            if (url.length > 2400000) url = await reduzir(arquivo, 1280, 0.7);
                        }
                        if (url.length > 5900000) { this.erro = 'O arquivo é muito pesado. Escolha outro.'; return; }
                        this.novaImagem = url;
                        this.novaMidia = null;
                        this.removerImagem = false;
                        this.previaFundo();
                    } catch {
                        this.erro = 'Não consegui ler esse arquivo.';
                    }
                },

                tirarImagem() {
                    this.novaImagem = null; this.novaMidia = null;
                    this.removerImagem = !!this.f.imagem;
                    this.previaFundo();
                },

                restaurarFundo() {
                    this.f.cor = null; this.f.ajuste = 'cover'; this.f.escurecer = 55; this.f.desfoque = 0;
                    this.tirarImagem();
                },

                fundoMudou() {
                    return !!this.novaImagem || this.removerImagem || nucleo(this.f) !== nucleo(this.salvo);
                },

                /** Grava o fundo no servidor. Devolve true se deu certo. */
                async salvarFundo() {
                    this.erro = '';
                    if (!urlFundo) { this.erro = 'A rota do fundo não foi criada ainda.'; return false; }
                    try {
                        const corpo = { cor: this.f.cor, ajuste: this.f.ajuste, escurecer: +this.f.escurecer, desfoque: +this.f.desfoque };
                        if (this.novaMidia) corpo.midia = this.novaMidia;
                        else if (this.novaImagem) corpo.imagem = this.novaImagem;
                        else if (this.removerImagem) corpo.remover_imagem = true;

                        const r = await fetch(urlFundo, {
                            method: 'PUT',
                            credentials: 'same-origin',
                            headers: {
                                'Content-Type': 'application/json',
                                'Accept': 'application/json',
                                'X-Requested-With': 'XMLHttpRequest',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '',
                            },
                            body: JSON.stringify(corpo),
                        });

                        if (r.status === 401 || r.status === 419) { location.reload(); return false; }
                        if (r.status === 413) { this.erro = 'O arquivo é grande demais para o servidor. Escolha um menor.'; return false; }
                        if (r.status === 422) {
                            const j = await r.json();
                            this.erro = Object.values(j.errors || {})[0]?.[0] || 'Confira os dados e tente de novo.';
                            return false;
                        }
                        if (!r.ok) throw new Error(String(r.status));

                        const j = await r.json();
                        this.f.imagem = j.imagem;
                        this.f.versao = j.versao;
                        this.novaImagem = null; this.novaMidia = null;
                        this.removerImagem = false;
                        this.salvo = copia(this.f);
                        return true;
                    } catch {
                        this.erro = 'Não foi possível salvar o fundo. Tente de novo.';
                        return false;
                    }
                },

                /** Salva o fundo (se mudou) e depois envia o formulário das cores normalmente. */
                async salvar(e) {
                    const form = e.target;
                    this.salvando = true;
                    try {
                        if (this.fundoMudou() && !(await this.salvarFundo())) return;
                        form.submit();
                    } finally {
                        this.salvando = false;
                    }
                },

                cancelar() {
                    this.prim = primInicial;
                    this.cab = cabInicial;
                    this.previa();
                    this.f = copia(this.salvo);
                    this.novaImagem = null; this.novaMidia = null;
                    this.removerImagem = false;
                    this.erro = '';
                    this.previaFundo();
                    this.aberto = false;
                },
            };
        }

    document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (!form.matches('form[data-ajax]') || e.defaultPrevented) return;
    e.preventDefault();
    if (form.dataset.enviando) return;

    form.dataset.enviando = '1';
    if (e.submitter) e.submitter.disabled = true;
    form.querySelectorAll('[data-erro]').forEach(el => el.textContent = '');

    try {
        const resp = await fetch(form.action, {
            method: 'POST',
            body: new FormData(form),
            credentials: 'same-origin',
            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        });

        if (resp.status === 401 || resp.status === 419) return location.reload();

        if (resp.status === 422) {
            const { errors } = await resp.json();
            for (const [campo, msgs] of Object.entries(errors)) {
                const el = form.querySelector(`[data-erro="${campo}"]`);
                if (el) el.textContent = msgs[0];
            }
            return;
        }

        if (!resp.ok) throw new Error(resp.status);

        const doc = new DOMParser().parseFromString(await resp.text(), 'text/html');
        const lista = doc.querySelector('[data-atualiza="lista"]')?.outerHTML; // antes de o bloco sair de doc
        document.querySelectorAll('[data-atualiza]').forEach(el => {
            const novo = doc.querySelector(`[data-atualiza="${el.dataset.atualiza}"]`);
            if (novo) el.replaceWith(novo);
        });
        // cartões da mesma aba abertos em outros iframes (quadro.js, ligarJuntos)
        if (lista) document.dispatchEvent(new CustomEvent('wf-ajax-ok', { detail: { lista } }));

        if (form.hasAttribute('data-limpar') && form.isConnected) {
            form.reset();
            form.querySelector('[name=titulo]')?.focus();
        }
    } catch (err) {
        alert('Não foi possível salvar. Tente novamente.');
    } finally {
        delete form.dataset.enviando;
        if (e.submitter) e.submitter.disabled = false;
    }
});

        /* ---------- Atalhos: organização automática (liga/desliga) e teclas personalizáveis ---------- */
        const WF_ORG_CHAVE = 'wf-organizar-auto';
        function wfOrgLigada() {
            const p = window.WFPrefs ? window.WFPrefs.ler() : {};
            if (typeof p.organizarAuto === 'boolean') return p.organizarAuto;
            try { return localStorage.getItem(WF_ORG_CHAVE) !== '0'; } catch (e) { return true; }
        }
        function wfOrgDefinir(ligado) {
            try { localStorage.setItem(WF_ORG_CHAVE, ligado ? '1' : '0'); } catch (e) { /* sem armazenamento */ }
            if (window.WFPrefs) window.WFPrefs.salvar({ organizarAuto: !!ligado });
            window.dispatchEvent(new CustomEvent('wf-organizar-auto', { detail: { ligado: !!ligado } }));
        }
        function wfTemQuadro() { return !!(window.WFQuadro && window.WFQuadro.ativo && !window.WFQuadro.EMBED); }

        /** Ações com tecla de atalho. quadro: só funciona nas páginas com quadro (Corpo, Mente, Carteira, Diverso). */
        const WF_ACOES = [
            { id: 'topo',            grupo: 'Geral',  nome: 'Voltar ao topo da página',                 padrao: 'Alt+ArrowUp' },
            { id: 'atalhos',         grupo: 'Geral',  nome: 'Abrir esta aba de atalhos',                padrao: 'Alt+K' },
            { id: 'auto',            grupo: 'Geral',  nome: 'Ligar ou desligar a organização automática', padrao: 'Alt+O' },
            { id: 'biblioteca',      grupo: 'Geral',  nome: 'Abrir a biblioteca',                       padrao: 'Alt+H' },
            { id: 'historico',       grupo: 'Geral',  nome: 'Abrir o histórico (itens excluídos)',      padrao: 'Alt+J' },
            { id: 'salvar',          grupo: 'Quadro', nome: 'Salvar agora',                             padrao: 'Ctrl+S',       quadro: true },
            { id: 'reorganizar',     grupo: 'Quadro', nome: 'Reorganizar a aba atual',                  padrao: 'Alt+R',        quadro: true },
            { id: 'abaAnterior',     grupo: 'Quadro', nome: 'Ir para a aba anterior',                   padrao: 'Alt+PageUp',   quadro: true },
            { id: 'abaSeguinte',     grupo: 'Quadro', nome: 'Ir para a próxima aba',                    padrao: 'Alt+PageDown', quadro: true },
            { id: 'selecionarTodos', grupo: 'Quadro', nome: 'Selecionar todos os blocos da aba',        padrao: 'Alt+A',        quadro: true },
            { id: 'excluir',         grupo: 'Quadro', nome: 'Excluir o cartão clicado (ou os selecionados)', padrao: 'Alt+X',   quadro: true },
            { id: 'duplicar',        grupo: 'Quadro', nome: 'Duplicar o cartão clicado',                padrao: 'Alt+C',        quadro: true },
            { id: 'telaCheia',       grupo: 'Quadro', nome: 'Tela cheia do cartão clicado',             padrao: 'Alt+Enter',    quadro: true },
            { id: 'novo.texto',      grupo: 'Criar',  nome: 'Novo campo de texto',                      padrao: 'Alt+T',        quadro: true },
            { id: 'novo.lista',      grupo: 'Criar',  nome: 'Nova lista de itens',                      padrao: 'Alt+L',        quadro: true },
            { id: 'novo.tabela',     grupo: 'Criar',  nome: 'Nova tabela',                              padrao: 'Alt+B',        quadro: true },
            { id: 'novo.imagem',     grupo: 'Criar',  nome: 'Nova imagem',                              padrao: 'Alt+I',        quadro: true },
            { id: 'novo.mapa',       grupo: 'Criar',  nome: 'Novo mapa mental',                         padrao: 'Alt+M',        quadro: true },
            { id: 'novo.codigo',     grupo: 'Criar',  nome: 'Novo GitHub / VS Code (Diverso)',           padrao: 'Alt+G',        quadro: true },
            { id: 'novo.tabletop',   grupo: 'Criar',  nome: 'Novo tabletop (Diverso)',                  padrao: 'Alt+Y',        quadro: true },
            { id: 'novo.documento',  grupo: 'Criar',  nome: 'Novo documento (Mente)',                   padrao: 'Alt+N',        quadro: true },
            { id: 'novo.editorimg',  grupo: 'Criar',  nome: 'Novo editor de imagem (camadas)',           padrao: 'Alt+Q',        quadro: true },
            { id: 'novo.editorvid',  grupo: 'Criar',  nome: 'Novo editor de vídeo',                     padrao: 'Alt+Z',        quadro: true },

            { id: 'novo.musica',     grupo: 'Criar',  nome: 'Novo estúdio de música',                   padrao: 'Alt+S',        quadro: true },
            { id: 'novo.pasta',      grupo: 'Pastas', nome: 'Nova pasta (com os selecionados, se houver)', padrao: 'Alt+P',     quadro: true },
            { id: 'abrirPasta',      grupo: 'Pastas', nome: 'Abrir a pasta (ou o editor de imagem/vídeo) clicado', padrao: 'Alt+U', quadro: true },
            { id: 'fecharPasta',     grupo: 'Pastas', nome: 'Voltar (fechar a pasta aberta)',           padrao: 'Alt+V',        quadro: true },
            { id: 'tirarDaPasta',    grupo: 'Pastas', nome: 'Tirar da pasta o cartão clicado (ou os selecionados)', padrao: 'Alt+W', quadro: true },
        ];
        // combinações que o navegador ou a edição de texto já usam: não podem virar atalho
        const WF_RESERVADAS = ['Ctrl+C', 'Ctrl+V', 'Ctrl+X', 'Ctrl+Z', 'Ctrl+Y', 'Ctrl+A', 'Ctrl+F', 'Ctrl+P', 'Ctrl+R', 'Ctrl+T', 'Ctrl+W', 'Ctrl+N', 'Ctrl+L', 'Ctrl+Q', 'Ctrl+Shift+Z', 'Alt+F4', 'Alt+Tab', 'Alt+ArrowLeft', 'Alt+ArrowRight', 'Alt+D', 'Alt+E', 'Alt+F', 'Alt+Home'];
        const WF_NOMES_TECLA = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', PageUp: 'Page Up', PageDown: 'Page Down', Delete: 'Del', Backspace: 'Backspace', Space: 'Espaço' };

        /** Tecla de cada ação: a escolhida pelo usuário ("" = sem tecla) ou a padrão. */
        function wfTeclaDe(id) {
            const p = window.WFPrefs ? window.WFPrefs.ler() : {};
            const mine = p.atalhos && typeof p.atalhos === 'object' ? p.atalhos : {};
            if (Object.prototype.hasOwnProperty.call(mine, id)) return mine[id] || '';
            return (WF_ACOES.find(a => a.id === id) || {}).padrao || '';
        }
        /** Combinação apertada, no mesmo formato das teclas salvas ("Alt+T", "Ctrl+S", "Alt+ArrowUp"). */
        function wfCombo(e) {
            if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph', 'CapsLock', 'OS'].includes(e.key)) return null;
            let k = null;
            const m = /^(Key([A-Z])|Digit(\d))$/.exec(e.code || '');
            if (m) k = m[2] || m[3];
            else if (/^F([1-9]|1[0-2])$/.test(e.key)) k = e.key;
            else if (e.key === ' ') k = 'Space';
            else if (/^[A-Za-z]+$/.test(e.key) && e.key.length > 1) k = e.key;
            else if (/^[A-Za-z0-9]$/.test(e.key)) k = e.key.toUpperCase();
            if (!k) return null;
            const p = [];
            if (e.ctrlKey || e.metaKey) p.push('Ctrl');
            if (e.altKey) p.push('Alt');
            if (e.shiftKey) p.push('Shift');
            p.push(k);
            return p.join('+');
        }
        function wfPartes(combo) { return String(combo || '').split('+').filter(Boolean).map(x => WF_NOMES_TECLA[x] || x); }
        function wfDigitando(el) {
            return !!(el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)));
        }

        function atalhosPainel() {
            return {
                ligado: wfOrgLigada(),
                temQuadro: wfTemQuadro(),
                gravando: null, nota: '', _v: 0,
                init() {
                    window.addEventListener('wf-organizar-auto', e => { this.ligado = !!(e.detail && e.detail.ligado); });
                    window.addEventListener('wf-prefs', () => { this._v++; });
                    // gravação de uma tecla nova: pega a próxima combinação antes de qualquer outro atalho
                    window.addEventListener('keydown', e => {
                        if (!this.gravando) return;
                        e.preventDefault(); e.stopImmediatePropagation();
                        if (e.key === 'Escape') { this.parar(); return; }
                        if ((e.key === 'Backspace' || e.key === 'Delete') && !e.ctrlKey && !e.altKey && !e.metaKey) { this.definir(this.gravando, ''); this.parar(); return; }
                        const c = wfCombo(e);
                        if (!c) return;
                        if (!/(^|\+)(Ctrl|Alt)\+/.test(c) && !/^F([1-9]|1[0-2])$/.test(c)) { this.mostrar('Use Alt ou Ctrl junto com a tecla (ou uma tecla F1 a F12).'); return; }
                        if (e.getModifierState && e.getModifierState('AltGraph')) { this.mostrar('AltGr não serve para atalhos. Use o Alt da esquerda.'); return; }
                        if (WF_RESERVADAS.includes(c)) { this.mostrar('Essa combinação é do navegador (copiar, colar, desfazer…). Escolha outra.'); return; }
                        const outra = WF_ACOES.find(a => a.id !== this.gravando && wfTeclaDe(a.id) === c);
                        if (outra) { this.definir(outra.id, ''); this.mostrar(`Essa tecla era de “${outra.nome}”, que ficou sem tecla.`); }
                        this.definir(this.gravando, c);
                        this.parar();
                    }, true);
                },
                atualizar() { this.ligado = wfOrgLigada(); this.temQuadro = wfTemQuadro(); this._v++; },
                alternar() { wfOrgDefinir(!this.ligado); },
                reorganizarAgora() { window.dispatchEvent(new CustomEvent('wf-reorganizar')); },
                grupos() { return [...new Set(WF_ACOES.map(a => a.grupo))]; },
                acoesDo(g) { return WF_ACOES.filter(a => a.grupo === g); },
                tecla(id) { void this._v; return wfTeclaDe(id); },
                partes(c) { return wfPartes(c); },
                personalizado(id) {
                    void this._v;
                    const mine = (window.WFPrefs ? window.WFPrefs.ler() : {}).atalhos || {};
                    return Object.prototype.hasOwnProperty.call(mine, id);
                },
                temPersonalizado() { void this._v; return Object.keys((window.WFPrefs ? window.WFPrefs.ler() : {}).atalhos || {}).length > 0; },
                gravar(id) { this.gravando = this.gravando === id ? null : id; this.nota = ''; },
                parar() { this.gravando = null; },
                definir(id, combo) {
                    const atual = { ...((window.WFPrefs ? window.WFPrefs.ler() : {}).atalhos || {}) };
                    const padrao = (WF_ACOES.find(a => a.id === id) || {}).padrao || '';
                    if (combo === padrao) delete atual[id]; else atual[id] = combo;
                    if (window.WFPrefs) window.WFPrefs.salvar({ atalhos: atual });
                    this._v++;
                },
                padrao(id) {
                    const atual = { ...((window.WFPrefs ? window.WFPrefs.ler() : {}).atalhos || {}) };
                    delete atual[id];
                    const p = (WF_ACOES.find(a => a.id === id) || {}).padrao;
                    // se a tecla padrão estiver com outra ação, a outra fica sem tecla
                    const outra = WF_ACOES.find(a => a.id !== id && wfTeclaDe(a.id) === p);
                    if (outra) { atual[outra.id] = ''; this.mostrar(`“${outra.nome}” ficou sem tecla, porque usava essa.`); }
                    if (window.WFPrefs) window.WFPrefs.salvar({ atalhos: atual });
                    this._v++;
                },
                restaurarTodos() {
                    if (window.WFPrefs) window.WFPrefs.salvar({ atalhos: {} });
                    this.mostrar('Todas as teclas voltaram ao padrão.');
                    this._v++;
                },
                mostrar(t) { this.nota = t; clearTimeout(this._n); this._n = setTimeout(() => { this.nota = ''; }, 4000); },
            };
        }

        /** Executa a ação ligada à combinação apertada. Ações de quadro vão para a página pelo evento wf-atalho. */
        window.addEventListener('keydown', e => {
            if (e.repeat || e.defaultPrevented) return;
            if (e.getModifierState && e.getModifierState('AltGraph')) return;
            const c = wfCombo(e);
            if (!c) return;
            const a = WF_ACOES.find(x => wfTeclaDe(x.id) === c);
            if (!a) return;
            // sem Alt/Ctrl (só teclas F), não atrapalha quem está escrevendo
            if (!e.altKey && !e.ctrlKey && !e.metaKey && wfDigitando(document.activeElement)) return;
            e.preventDefault();
            switch (a.id) {
                case 'topo': window.scrollTo({ top: 0, behavior: 'smooth' }); return;
                case 'atalhos': window.dispatchEvent(new CustomEvent('abrir-atalhos')); return;
                case 'auto': {
                    const novo = !wfOrgLigada();
                    wfOrgDefinir(novo);
                    wfAvisoRapido(novo ? 'Organização automática ligada.' : 'Organização automática desligada.');
                    return;
                }
                case 'biblioteca': window.dispatchEvent(new CustomEvent('abrir-biblioteca')); return;
                case 'historico': window.dispatchEvent(new CustomEvent('abrir-lixeira')); return;
            }
            if (!wfTemQuadro()) { wfAvisoRapido('Esse atalho funciona nas páginas com quadro: Corpo, Mente, Carteira e Diverso.'); return; }
            if (a.id === 'reorganizar') { window.dispatchEvent(new CustomEvent('wf-reorganizar')); return; }
            window.dispatchEvent(new CustomEvent('wf-atalho', { detail: { id: a.id } }));
        });
        window.WFAtalhos = { acoes: WF_ACOES, tecla: wfTeclaDe, partes: wfPartes };

        /** Aviso curto no canto da tela (vale em qualquer página, com ou sem quadro). */
        function wfAvisoRapido(txt) {
            let el = document.getElementById('wf-aviso-rapido');
            if (!el) {
                el = document.createElement('div');
                el.id = 'wf-aviso-rapido';
                el.setAttribute('role', 'status');
                el.className = 'aviso-ok';
                el.style.cssText = 'position:fixed;left:50%;bottom:1.25rem;transform:translateX(-50%);z-index:60;max-width:calc(100vw - 2rem);transition:opacity .2s';
                document.body.appendChild(el);
            }
            el.textContent = txt;
            el.style.opacity = '1';
            clearTimeout(el._t);
            el._t = setTimeout(() => { el.style.opacity = '0'; }, 2200);
        }

        /* ---------- botão "voltar ao topo": aparece depois de rolar um pouco, em qualquer página ---------- */
        (function () {
            const b = document.getElementById('wf-topo');
            if (!b) return;
            b.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
            const ver = () => {
                b.classList.toggle('visivel', window.scrollY > 320);
                b.classList.toggle('acima', !!document.getElementById('wft-botao'));
                const t = wfTeclaDe('topo');
                b.title = 'Voltar ao topo' + (t ? ' (' + wfPartes(t).join(' + ') + ')' : '');
            };
            window.addEventListener('scroll', ver, { passive: true });
            window.addEventListener('wf-prefs', ver);
            ver();
        })();
    </script>
    {{-- lembretes do calendário (aviso do navegador em qualquer página): public/js/lembretes.js --}}
    @if (! $wfEmbed && \Illuminate\Support\Facades\Route::has('calendario.lembretes'))
        <script src="{{ asset('js/lembretes.js') }}?v={{ @filemtime(public_path('js/lembretes.js')) }}" defer
                data-url="{{ route('calendario.lembretes') }}" data-painel="{{ route('painel') }}"></script>
    @endif
    {{-- cartões favoritos: estrela em cada cartão e barra na borda esquerda (public/js/favoritos.js) --}}
    <style>
        .fav-zona { position: fixed; left: 0; top: 4rem; bottom: 0; width: 8px; z-index: 900; }
        .fav-aba { position: fixed; left: 0; top: 50%; z-index: 901; padding: .5rem .3rem; border-radius: 0 .5rem .5rem 0; font-size: .85rem;
            background: var(--superficie-2); color: #f2c230; border: 1px solid var(--linha); border-left: 0; opacity: .55; }
        .fav-aba:hover { opacity: 1; }
        .fav-barra { position: fixed; left: 0; top: 4rem; bottom: 1rem; width: 15.5rem; z-index: 902; overflow-y: auto; padding: .75rem;
            background: var(--superficie); border: 1px solid var(--linha); border-left: 0; border-radius: 0 .9rem .9rem 0; box-shadow: 10px 0 30px rgba(0,0,0,.35);
            transform: translateX(-105%); transition: transform .18s ease; }
        .fav-barra.aberta { transform: none; }
        .fav-tit { font-weight: 700; margin: 0 0 .5rem; }
        .fav-vazio { font-size: .8rem; color: var(--tinta-2); }
        .fav-item { display: block; padding: .45rem .55rem; border-radius: .5rem; font-size: .85rem; }
        .fav-item:hover { background: var(--superficie-2); }
        .fav-item small { display: block; color: var(--tinta-2); font-size: .7rem; }
        .wf-item.fav-pisca { box-shadow: 0 0 0 3px #f2c230, 0 14px 36px rgba(0,0,0,.4); transition: box-shadow .3s; }
    </style>
    <script src="{{ asset('js/favoritos.js') }}?v={{ @filemtime(public_path('js/favoritos.js')) }}" defer></script>
    <script src="{{ asset('js/flor-aba.js') }}?v={{ @filemtime(public_path('js/flor-aba.js')) }}" defer></script>
    {{-- abas das áreas deslizam, crescem e encolhem quando a ordem muda (public/js/abas-animar.js) --}}
    <script src="{{ asset('js/abas-animar.js') }}?v={{ @filemtime(public_path('js/abas-animar.js')) }}" defer></script>
    {{-- grupos de abas retráteis: botão "Novo grupo" na faixa de abas (public/js/abas-grupos.js) --}}
    <script src="{{ asset('js/abas-grupos.js') }}?v={{ @filemtime(public_path('js/abas-grupos.js')) }}" defer></script>
    {{-- textos rápidos: atalho digitado vira o texto salvo em qualquer campo (public/js/expansor.js) --}}
    @if ($usuario)
        <script src="{{ asset('js/expansor.js') }}?v={{ @filemtime(public_path('js/expansor.js')) }}" defer
                data-nome="{{ $usuario->name }}" data-email="{{ $usuario->email }}"></script>
    @endif
    {{-- imagem/GIF arrastado de outro site ou link colado no fundo: baixa pelo servidor (public/js/baixar-imagem.js) --}}
    <script src="{{ asset('js/baixar-imagem.js') }}?v={{ @filemtime(public_path('js/baixar-imagem.js')) }}" data-url="{{ route('fundo.baixar') }}"></script>
    {{-- GIFs grandes (até 25 MB) dos fundos e dos cartões: envio em pedaços (public/js/midia.js) --}}
    <script src="{{ asset('js/midia.js') }}?v={{ @filemtime(public_path('js/midia.js')) }}" data-url="{{ url('/midia') }}"></script>
    {{-- celular: fundos desfocados prontos, sem filtro ao rolar: public/js/fundo-leve.js (antes do fundo-cartao.js) --}}
    <script src="{{ asset('js/fundo-leve.js') }}?v={{ @filemtime(public_path('js/fundo-leve.js')) }}"></script>
    {{-- fundo próprio de cada cartão (cor, transparência, imagem ou GIF): public/js/fundo-cartao.js --}}
    <script src="{{ asset('js/fundo-cartao.js') }}?v={{ @filemtime(public_path('js/fundo-cartao.js')) }}"></script>
    {{-- tela "Áreas" e "Mover para outra área" dos cartões (public/js/areas-config.js e mover-area.js) --}}
    @unless ($wfCartaoAtivo)@include('partials.areas-config')@endunless
@endauth
@include('partials.cookies')

@guest
    @yield('conteudo')

    {{-- Rodapé das páginas públicas: links legais exigidos pelo AdSense --}}
    @php
        $linksLegais = [
            'Política de Privacidade' => \Illuminate\Support\Facades\Route::has('privacidade') ? route('privacidade') : url('/privacidade'),
            'Termos de Uso'           => \Illuminate\Support\Facades\Route::has('termos') ? route('termos') : url('/termos'),
            'Contato'                 => \Illuminate\Support\Facades\Route::has('contato') ? route('contato') : url('/contato'),
        ];
    @endphp
    {{-- banner da Adsterra acima do rodapé (só visitantes, depois do aceite dos cookies; vazio sem chave no .env) --}}
    @include('partials.adsterra-espaco', ['tipo' => 'banner'])
    <footer class="max-w-6xl mx-auto px-4 sm:px-8 py-8 mt-8 text-xs texto-2" style="border-top: 1px solid var(--linha)">
        <nav class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2" aria-label="Informações legais">
            @foreach ($linksLegais as $nome => $url)
                <a href="{{ $url }}" class="link-prim">{{ $nome }}</a>
            @endforeach
            <button type="button" class="link-prim" onclick="window.wfCookies && wfCookies()">Cookies</button>
            <label class="inline-flex items-center gap-1"><span aria-hidden="true">🌐</span><span class="sr-only">Idioma</span>
                <select data-wf-idioma aria-label="Idioma" class="bg-transparent link-prim" style="border:0;font-size:inherit"><option>Português</option></select></label>
        </nav>
        <p class="text-center mt-3">© {{ date('Y') }} Work Flower</p>
    </footer>
    @include('partials.adsterra')
@endguest

@include('partials.escritorzinho-conta')
</body>
</html>
