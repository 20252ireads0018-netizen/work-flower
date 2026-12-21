{{-- Anúncios da Adsterra (App\Support\Adsterra, variáveis ADSTERRA_* do .env). Sem chave, não sai nada.
     Ficam escondidos até "Aceitar todos" no aviso de cookies (partials/cookies chama window.wfCarregarAdsterra).
     Banner: o de computador ou o de celular conforme a largura, dentro de um iframe próprio (o atOptions da Adsterra é global).
     Native: o código oficial direto na página, com o contêiner container-CHAVE. --}}
@if (\App\Support\Adsterra::ativo())
    @php
        $wfBanners = \App\Support\Adsterra::banners();
        $wfNative  = \App\Support\Adsterra::native();
    @endphp
    <aside id="wf-anuncios" class="wf-anuncios" aria-label="Publicidade" hidden>
        <span class="wf-anuncios-rotulo">publicidade</span>
        @if ($wfBanners)
            <div class="wf-anuncio-banner"></div>
        @endif
        @if ($wfNative)
            <div class="wf-anuncio-native"><div id="container-{{ $wfNative['chave'] }}"></div></div>
        @endif
    </aside>
    <style>
        .wf-anuncios { max-width: 72rem; margin: 1.5rem auto; padding: 0 1rem; display: flex; flex-direction: column; align-items: center; gap: .75rem; }
        .wf-anuncios[hidden] { display: none; }
        .wf-anuncios-rotulo { font-size: .65rem; letter-spacing: .08em; text-transform: uppercase; opacity: .5; }
        .wf-anuncio-banner { overflow: hidden; max-width: 100%; }
        .wf-anuncio-banner iframe { border: 0; display: block; }
        .wf-anuncio-native { width: 100%; }
    </style>
    <script>
    (function () {
        var banners = @json($wfBanners);
        var nativeSrc = @json($wfNative['src'] ?? null);
        var feito = false;

        function banner(caixa) {
            var espaco = caixa.querySelector('.wf-anuncio-banner');
            if (!espaco || !banners.length) return;
            var largura = caixa.clientWidth || window.innerWidth || 0;
            var pc = banners.filter(function (b) { return b.onde === 'computador'; })[0];
            var movel = banners.filter(function (b) { return b.onde === 'movel'; })[0];
            var b = pc && (largura >= pc.largura || !movel) ? pc : (movel || pc);
            var opcoes = JSON.stringify({ key: b.chave, format: 'iframe', height: b.altura, width: b.largura, params: {} });
            var f = document.createElement('iframe');
            f.title = 'Publicidade';
            f.setAttribute('scrolling', 'no');
            f.width = b.largura; f.height = b.altura;
            f.srcdoc = '<!DOCTYPE html><html><head><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>'
                + '<script>atOptions=' + opcoes + ';<\/script><script src="' + b.src + '"><\/script></body></html>';
            var escala = largura ? Math.min(1, largura / b.largura) : 1;
            espaco.style.width = Math.floor(b.largura * escala) + 'px';
            espaco.style.height = Math.ceil(b.altura * escala) + 'px';
            if (escala < 1) { f.style.transform = 'scale(' + escala + ')'; f.style.transformOrigin = 'top left'; }
            espaco.appendChild(f);
        }

        function native() {
            if (!nativeSrc) return;
            var s = document.createElement('script');
            s.async = true;
            s.setAttribute('data-cfasync', 'false');
            s.src = nativeSrc;
            document.querySelector('.wf-anuncio-native').prepend(s);
        }

        window.wfCarregarAdsterra = function () {
            var caixa = document.getElementById('wf-anuncios');
            if (feito || !caixa) return;
            feito = true;
            caixa.hidden = false;
            banner(caixa);
            native();
        };
        function iniciar() {
            if (/(?:^|;\s*)wf_cookies=tudo(?:;|$)/.test(document.cookie)) window.wfCarregarAdsterra();
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
    })();
    </script>
@endif
