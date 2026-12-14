/* Work Flower · atalhos na tela (computador e celular).
   - wfCriarAtalho(caminho, nome): um clique só. No computador baixa na hora o atalho (.url) e mostra um aviso com
     "mais opções" (instalar como app); no celular abre a página /atalho, que instala o ícone na tela inicial.
   - wfAtalhoCartao(el, aba, id): o 📌 de cada cartão (endereço da área + ?aba=&foco=).
   - Ao abrir uma área com ?foco=ID: troca para a aba pedida (?aba=), rola até o cartão e o destaca. */
(function () {
    const base = document.documentElement.dataset.atalho || '/atalho';
    const celular = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    window.wfCriarAtalho = function (caminho, nome) {
        const q = '?u=' + encodeURIComponent(caminho) + '&n=' + encodeURIComponent(nome);
        if (celular) { open(base + q, '_blank'); return; }
        const a = document.createElement('a');
        a.href = base + '/arquivo' + q; a.download = ''; document.body.appendChild(a); a.click(); a.remove();
        const txt = 'Atalho "' + nome + '" baixado: arraste o arquivo dos Downloads para a área de trabalho.';
        if (window.wfAvisoSutil) window.wfAvisoSutil(txt, { rotulo: 'Instalar como app', url: base + q, tempo: 10000 });
        else alert(txt);
    };
    window.wfAtalhoCartao = function (el, aba, id) {
        const u = new URL(location.href);
        ['cartao', 'bloco', 'foco', 'aba'].forEach(k => u.searchParams.delete(k));
        if (aba) u.searchParams.set('aba', aba);
        u.searchParams.set('foco', id);
        const item = el.closest('.wf-item');
        const tit = (item?.querySelector('.wf-titulo')?.value || item?.querySelector('.wf-topo h2')?.textContent || '').trim();
        const area = (document.querySelector('.cab-pagina h1')?.textContent || document.title).trim();
        const nome = tit ? tit + ' · ' + area : area;
        window.wfCriarAtalho(u.pathname + u.search, nome);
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
