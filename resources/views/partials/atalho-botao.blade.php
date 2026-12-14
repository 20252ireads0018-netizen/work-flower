{{-- Botão "Atalho na tela" das telas de plugin: cria um ícone no computador ou celular que abre direto a tela de dentro
     (o laboratório, desenho ou texto aberto agora), ver AtalhoController. --}}
<button type="button" id="wf-atalho" class="btn-sec text-sm" title="Cria um ícone no computador ou celular que abre direto esta tela, neste projeto">📌 Atalho na tela</button>
<script>
(function () {
    const b = document.getElementById('wf-atalho'); if (!b) return;
    b.onclick = () => {
        let alvo = location.pathname + location.search, nome = document.querySelector('.cab-pagina h1')?.textContent.trim() || document.title;
        const f = document.querySelector('main iframe');
        try {
            if (f && f.contentWindow && f.contentWindow.location.host === location.host) {
                const u = new URL(f.contentWindow.location.href); u.searchParams.delete('cartao'); u.searchParams.delete('bloco');
                alvo = u.pathname + u.search;
                const d = f.contentDocument, t = d.querySelector('#titulo')?.value || d.querySelector('[data-nome-projeto], #lab-nome, input[name=titulo]')?.value;
                if (t) nome = nome + ' · ' + t;
            }
        } catch (e) { /* outra origem: usa esta página */ }
        if (window.wfCriarAtalho) wfCriarAtalho(alvo, nome);
        else open(@json(route('atalho')) + '?u=' + encodeURIComponent(alvo) + '&n=' + encodeURIComponent(nome), '_blank');
    };
})();
</script>
