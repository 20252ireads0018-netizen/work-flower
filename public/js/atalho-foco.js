/* Work Flower · atalhos para um cartão.
   - wfAtalhoCartao(el, aba, id): abre /atalho com o endereço desta área + ?aba=&foco= (o botão 📌 de cada cartão).
   - Ao abrir uma área com ?foco=ID: troca para a aba pedida (?aba=), rola até o cartão e o destaca. */
(function () {
    const base = document.documentElement.dataset.atalho || '/atalho';
    window.wfAtalhoCartao = function (el, aba, id) {
        const u = new URL(location.href);
        ['cartao', 'bloco', 'foco', 'aba'].forEach(k => u.searchParams.delete(k));
        if (aba) u.searchParams.set('aba', aba);
        u.searchParams.set('foco', id);
        const item = el.closest('.wf-item');
        const tit = (item?.querySelector('.wf-titulo')?.value || item?.querySelector('.wf-topo h2')?.textContent || '').trim();
        const area = (document.querySelector('.cab-pagina h1')?.textContent || document.title).trim();
        const nome = tit ? tit + ' · ' + area : area;
        open(base + '?u=' + encodeURIComponent(u.pathname + u.search) + '&n=' + encodeURIComponent(nome), '_blank');
    };

    const q = new URLSearchParams(location.search), foco = q.get('foco'), aba = q.get('aba');
    if (!foco && !aba) return;
    let tentativas = 0;
    const tentar = () => {
        tentativas++;
        // troca a aba no componente Alpine da área (corpoAbas, menteAbas, carteiraAbas, diverso...)
        if (aba && window.Alpine) {
            document.querySelectorAll('[x-data]').forEach(r => {
                try { const d = Alpine.$data(r); if (d && 'aba' in d && d.aba !== aba && (!d.abas || d.abas.some?.(a => a.id === aba))) d.aba = aba; } catch (e) {}
            });
        }
        const alvo = foco && document.querySelector('.wf-item[data-bid="' + CSS.escape(foco) + '"]');
        if (alvo && alvo.offsetParent) {
            alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
            alvo.classList.add('wf-foco-atalho');
            setTimeout(() => alvo.classList.remove('wf-foco-atalho'), 2600);
            return;
        }
        if (tentativas < 40) setTimeout(tentar, 150);
    };
    addEventListener('load', () => setTimeout(tentar, 200));
})();
