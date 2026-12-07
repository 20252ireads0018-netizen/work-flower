/* Work Flower · animação das abas das áreas (faixa .wf-abas-nav de Corpo, Mente, Carteira, Negócios e Diverso).
   Quando a ordem muda (arrastar o círculo, ‹ ›, aba nova ou excluída), cada aba desliza do lugar antigo para o novo,
   a que mudou de lugar cresce um pouco e volta, e uma aba nova entra crescendo. Técnica FLIP: guarda a posição de cada
   aba, e quando o Alpine move os elementos (x-for com :key) parte da posição antiga e anima até a nova.
   Não mexe na ordem nem nos dados: só observa a faixa. Quem pede "menos movimento" no sistema não vê animação. */
(function () {
    'use strict';
    if (window.WFAbasAnimar) return;

    const DUR = 320, CURVA = 'cubic-bezier(.2,.8,.2,1)';
    const calmo = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const inicio = performance.now();
    const posicoes = new WeakMap(); // nav -> Map(elemento -> {x, y})

    const itens = nav => [...nav.children].filter(el => el.nodeType === 1 && el.tagName !== 'TEMPLATE' && el.offsetParent !== null);
    function medir(nav) {
        const base = nav.getBoundingClientRect(), m = new Map();
        itens(nav).forEach(el => { const r = el.getBoundingClientRect(); m.set(el, { x: r.left - base.left + nav.scrollLeft, y: r.top - base.top }); });
        posicoes.set(nav, m);
        return m;
    }

    function animar(nav) {
        const antes = posicoes.get(nav) || new Map();
        const depois = medir(nav);
        // primeira montagem da faixa (o Alpine desenha tudo de uma vez) ou movimento reduzido: só guarda as posições
        if (calmo() || performance.now() - inicio < 900 || !antes.size) return;
        const novos = [...depois.keys()].filter(el => !antes.has(el));
        if (novos.length > 3) return; // a faixa inteira foi trocada (outra área, filtro): sem animação
        let maior = null, dist = 0;
        depois.forEach((p, el) => {
            const a = antes.get(el);
            if (!a) return;
            const dx = a.x - p.x, dy = a.y - p.y;
            if (!dx && !dy) return;
            const d = Math.hypot(dx, dy);
            if (d > dist) { dist = d; maior = el; }
            el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: DUR, easing: CURVA });
        });
        // a aba que mais andou (a que foi arrastada) dá uma crescida e volta
        if (maior && dist > 4) {
            const alvo = maior.querySelector('.circ-bola') || maior;
            alvo.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.45 }, { transform: 'scale(1)' }], { duration: DUR + 140, easing: 'ease-out' });
        }
        // aba nova entra crescendo
        novos.forEach(el => el.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: DUR, easing: CURVA }));
    }

    function observar(nav) {
        if (nav._wfAnimar) return;
        nav._wfAnimar = true;
        medir(nav);
        // mede de novo logo antes de a pessoa mexer (o tamanho das abas pode ter mudado desde a última vez)
        ['pointerdown', 'dragstart'].forEach(ev => nav.addEventListener(ev, () => medir(nav), true));
        let pendente = false;
        new MutationObserver(() => {
            if (pendente) return;
            pendente = true;
            // espera o Alpine terminar de mover todos os elementos desta mudança
            requestAnimationFrame(() => { pendente = false; animar(nav); });
        }).observe(nav, { childList: true });
    }

    function procurar() { document.querySelectorAll('.wf-abas-nav').forEach(observar); }
    // posições mudam com a largura da janela: guarda de novo, sem animar
    addEventListener('resize', () => document.querySelectorAll('.wf-abas-nav').forEach(medir), { passive: true });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', procurar); else procurar();
    addEventListener('load', procurar);

    window.WFAbasAnimar = { observar, medir };
})();
