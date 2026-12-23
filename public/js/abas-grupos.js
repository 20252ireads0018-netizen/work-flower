/* Work Flower · grupos de abas retráteis (faixa .wf-abas-nav de Corpo, Mente, Carteira, Negócios, Diverso e áreas criadas).
   O botão "Novo grupo" fica no fim da faixa. Arrastar uma aba para o círculo do grupo (ou para uma aba que já está nele)
   põe a aba no grupo; soltar numa aba solta ou no vazio da faixa tira. Clicar no círculo do grupo abre e fecha.
   No lápis dá para mudar o nome, marcar as abas (serve para o celular, que não arrasta) e desfazer o grupo.
   Desfazer um grupo nunca apaga abas nem cartões.

   Os grupos ficam nas preferências da conta: WFPrefs gruposAbas[área] = [{ id, nome, aberto, abas: [ids] }]
   (no workflow de outra pessoa a chave leva o id do dono). O Alpine continua dono da lista de abas: aqui só entram os
   círculos dos grupos, a posição (CSS order) e o que está escondido. No Blade: <nav data-area="mente"> e data-aba no item. */
(function () {
    'use strict';
    if (window.WFAbasGrupos) return;

    const MAX_GRUPOS = 20, MAX_NOME = 40;
    const SVG = d => `<svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const PASTA = 'M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l2 2.2h8.8A1.5 1.5 0 0 1 21 9.7v7.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z';
    const IC_FECHADO = SVG(`<path d="${PASTA}"/><path d="M10.7 11.4l2.4 2.3-2.4 2.3"/>`);
    const IC_ABERTO = SVG(`<path d="${PASTA}"/><path d="M9.7 12.6l2.3 2.3 2.3-2.3"/>`);
    const IC_NOVO = SVG(`<path d="${PASTA}"/><path d="M12 11.2v5M9.5 13.7h5"/>`);
    const IC_LAPIS = '<svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>';
    const calmo = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

    /* ---------- dados ---------- */
    function chave(nav) {
        const dono = document.querySelector('meta[name="wf-dono"]')?.content;
        return nav.dataset.area + (dono ? '-d' + dono : '');
    }
    function ler(nav) {
        const t = window.WFPrefs && window.WFPrefs.ler().gruposAbas, l = t && t[chave(nav)];
        return Array.isArray(l) ? l.map(g => ({ ...g, abas: [...(g.abas || [])] })) : [];
    }
    function salvar(nav, grupos) {
        if (!window.WFPrefs) return;
        const existem = new Set(itens(nav).map(e => e.dataset.aba));
        // abas excluídas saem do grupo
        if (existem.size) grupos.forEach(g => { g.abas = g.abas.filter(id => existem.has(id)); });
        window.WFPrefs.salvar({ gruposAbas: { ...(window.WFPrefs.ler().gruposAbas || {}), [chave(nav)]: grupos } });
        desenhar(nav);
    }
    const itens = nav => [...nav.children].filter(e => e.dataset && e.dataset.aba);
    const grupoDa = (grupos, id) => grupos.find(g => g.abas.includes(id));
    const nomeDa = item => item.querySelector('.circ-rotulo')?.textContent || item.title || '';

    /** Muda a ordem das abas na lista do Alpine (Diverso: estado; outras áreas: abas + ordemAbas nas preferências). */
    function reordenar(nav, ids, alvo, depois) {
        const d = window.Alpine && window.Alpine.$data(nav);
        const doEstado = !!(d && d.abasVisiveis), lista = d && (doEstado ? d.estado.abas : d.abas);
        if (!Array.isArray(lista) || ids.includes(alvo)) return;
        const vao = lista.filter(a => ids.includes(a.id)), resto = lista.filter(a => !ids.includes(a.id));
        const i = resto.findIndex(a => a.id === alvo);
        if (!vao.length || i < 0) return;
        resto.splice(depois ? i + 1 : i, 0, ...vao);
        if (resto.every((a, k) => a.id === lista[k].id)) return;
        lista.splice(0, lista.length, ...resto);
        if (!doEstado && window.WFPrefs) {
            window.WFPrefs.salvar({ ordemAbas: { ...(window.WFPrefs.ler().ordemAbas || {}), [nav.dataset.area]: resto.map(a => a.id) } });
        }
    }

    /** Põe a aba no grupo (null = solta), no fim dele. */
    function colocar(nav, id, gid) {
        const grupos = ler(nav), g = grupos.find(x => x.id === gid);
        if (g && g.abas.includes(id)) return;
        const ordem = itens(nav).map(e => e.dataset.aba);
        const ultima = g && ordem.filter(x => g.abas.includes(x)).pop();
        grupos.forEach(x => { x.abas = x.abas.filter(a => a !== id); });
        if (g) g.abas.push(id);
        salvar(nav, grupos);
        if (ultima) reordenar(nav, [id], ultima, true);
    }

    /* ---------- desenho ---------- */
    function cabecalho(nav, g) {
        const c = el('div', 'wf-ag flex flex-col items-center', `<button type="button" class="circ">
            <span class="circ-bola"></span><span class="wf-ag-n"></span><span class="circ-rotulo"></span></button>
            <div class="wf-ag-acoes"><button type="button" class="mini-btn">${IC_LAPIS}</button></div>`);
        c.dataset.grupo = g.id;
        c.draggable = true;
        c.querySelector('.circ').addEventListener('click', () => alternar(nav, g.id));
        c.querySelector('.mini-btn').addEventListener('click', () => editar(nav, g.id));
        return c;
    }
    const por = (e, k, v) => { if (e[k] !== v) e[k] = v; };
    // textos: compara com o último que foi posto, não com a tela (a tradução pode ter trocado o que está lá)
    const texto = (e, v) => { if (e._agTexto !== v) { e._agTexto = v; e.textContent = v; } };
    const dado = (e, k, v) => { if (v === null) { if (k in e.dataset) delete e.dataset[k]; } else if (e.dataset[k] !== v) e.dataset[k] = v; };
    const attr = (e, k, v) => { const c = '_ag_' + k; if (e[c] !== v) { e[c] = v; e.setAttribute(k, v); } };

    function desenhar(nav) {
        const grupos = ler(nav), abas = itens(nav);
        const cabs = new Map([...nav.querySelectorAll(':scope > .wf-ag[data-grupo]')].map(c => [c.dataset.grupo, c]));
        cabs.forEach((c, id) => { if (!grupos.some(g => g.id === id)) c.remove(); });
        let n = 1;
        const ordem = e => por(e.style, 'order', String(n++));
        const feito = new Set();
        const montar = g => {
            feito.add(g.id);
            const dentro = abas.filter(e => g.abas.includes(e.dataset.aba));
            let c = cabs.get(g.id);
            if (!c) { c = cabecalho(nav, g); nav.appendChild(c); }
            ordem(c);
            const b = c.querySelector('.circ'), marcado = f => dentro.some(e => (e.matches('.circ') ? e : e.querySelector('.circ'))?.classList.contains(f));
            const estado = g.aberto ? 'aberto' : 'fechado';
            if (c.dataset.estado !== estado) { c.dataset.estado = estado; c.querySelector('.circ-bola').innerHTML = g.aberto ? IC_ABERTO : IC_FECHADO; }
            dado(c, 'vazio', dentro.length ? null : '1');
            // fechado: o círculo mostra que a aba aberta (ou uma novidade) está ali dentro
            b.classList.toggle('ativo', !g.aberto && marcado('ativo'));
            b.classList.toggle('wf-novo', !g.aberto && marcado('wf-novo'));
            attr(b, 'aria-expanded', String(!!g.aberto));
            attr(b, 'title', `${g.nome}: ${g.aberto ? 'clique para fechar' : 'clique para abrir'} o grupo, ou arraste abas para cá`);
            attr(c.querySelector('.mini-btn'), 'title', 'Editar grupo');
            attr(c.querySelector('.mini-btn'), 'aria-label', 'Editar o grupo ' + g.nome);
            texto(c.querySelector('.circ-rotulo'), g.nome);
            texto(c.querySelector('.wf-ag-n'), String(dentro.length));
            dentro.forEach((e, i) => { ordem(e); dado(e, 'ag', !g.aberto ? 'oculta' : i === dentro.length - 1 ? 'fim' : 'meio'); });
        };
        abas.forEach(e => {
            const g = grupoDa(grupos, e.dataset.aba);
            if (g) { if (!feito.has(g.id)) montar(g); return; }
            ordem(e);
            dado(e, 'ag', null);
        });
        grupos.forEach(g => { if (!feito.has(g.id)) montar(g); });
        // "Nova aba" e "Novo grupo" sempre no fim
        let novo = nav.querySelector(':scope > .wf-ag-novo');
        if (!novo) {
            novo = el('div', 'wf-ag-novo flex flex-col items-center', `<button type="button" class="circ circ-nova" title="Criar grupo de abas"><span class="circ-bola">${IC_NOVO}</span><span class="circ-rotulo">Novo grupo</span></button>`);
            novo.querySelector('button').addEventListener('click', () => criar(nav));
            nav.appendChild(novo);
        }
        [...nav.children].forEach(e => { if (e.tagName !== 'TEMPLATE' && !e.dataset.aba && !e.dataset.grupo && e !== novo) por(e.style, 'order', '9998'); });
        por(novo.style, 'order', '9999');
        const cheio = grupos.length >= MAX_GRUPOS;
        if (novo.hidden !== cheio) novo.hidden = cheio;
    }

    /* ---------- ações ---------- */
    function alternar(nav, gid) {
        const grupos = ler(nav), g = grupos.find(x => x.id === gid);
        if (!g) return;
        g.aberto = !g.aberto;
        salvar(nav, grupos);
        if (g.aberto && !calmo()) {
            itens(nav).filter(e => g.abas.includes(e.dataset.aba)).forEach((e, i) => e.animate(
                [{ opacity: 0, transform: 'translateX(-14px) scale(.85)' }, { opacity: 1, transform: 'none' }],
                { duration: 220, delay: Math.min(i, 8) * 25, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
        }
        if (g.aberto && !g.abas.length) editar(nav, gid);
    }
    function criar(nav) {
        const grupos = ler(nav);
        if (grupos.length >= MAX_GRUPOS) return;
        let n = grupos.length + 1;
        while (grupos.some(g => g.nome === 'Grupo ' + n)) n++;
        const g = { id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nome: 'Grupo ' + n, aberto: true, abas: [] };
        salvar(nav, [...grupos, g]);
        editar(nav, g.id, true);
    }
    function desfazer(nav, gid) { fecharPainel(nav); salvar(nav, ler(nav).filter(g => g.id !== gid)); }

    /* ---------- painel do grupo: nome, abas e desfazer ---------- */
    function fecharPainel(nav) { if (nav._agPainel) { nav._agPainel.remove(); nav._agPainel = null; } }
    function editar(nav, gid, novo) {
        fecharPainel(nav);
        const g = ler(nav).find(x => x.id === gid);
        if (!g) return;
        const p = el('div', 'card p-4 space-y-3 wf-ag-painel', `
            <p class="text-sm font-medium">${novo ? 'Novo grupo' : 'Editar grupo'}</p>
            <div><label class="rotulo" for="wf-ag-nome">Nome do grupo</label>
                <input id="wf-ag-nome" type="text" class="campo" maxlength="${MAX_NOME}" autocomplete="off"></div>
            <p class="text-xs texto-2">Marque as abas do grupo ou arraste-as para o círculo dele.</p>
            <div class="wf-ag-lista" role="group" aria-label="Abas do grupo"></div>
            <div class="flex flex-wrap items-center gap-2">
                <button type="button" class="btn" data-ok>Pronto</button>
                <button type="button" class="btn-sec" data-desfazer title="As abas continuam na faixa, soltas">Desfazer grupo</button>
            </div>`);
        p.setAttribute('role', 'group');
        p.setAttribute('aria-label', 'Dados do grupo');
        p.dataset.grupo = gid;
        const nome = p.querySelector('input');
        nome.value = g.nome;
        const gravarNome = () => {
            const v = nome.value.trim().slice(0, MAX_NOME), l = ler(nav), x = l.find(y => y.id === gid);
            if (x && v && x.nome !== v) { x.nome = v; salvar(nav, l); }
        };
        nome.addEventListener('input', gravarNome);
        nome.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); fecharPainel(nav); } });
        p.querySelector('[data-ok]').addEventListener('click', () => fecharPainel(nav));
        p.querySelector('[data-desfazer]').addEventListener('click', () => desfazer(nav, gid));
        nav.after(p);
        nav._agPainel = p;
        listar(nav);
        nome.focus({ preventScroll: true });
        nome.select();
    }
    /** Lista de abas do painel (refeita quando a faixa muda: aba nova, arrastada ou renomeada). */
    function listar(nav) {
        const p = nav._agPainel;
        if (!p) return;
        const gid = p.dataset.grupo, grupos = ler(nav);
        if (!grupos.some(g => g.id === gid)) { fecharPainel(nav); return; }
        const dados = itens(nav).map(e => { const g = grupoDa(grupos, e.dataset.aba); return { id: e.dataset.aba, nome: nomeDa(e), aqui: g?.id === gid, outro: g && g.id !== gid ? g.nome : '' }; });
        const marca = JSON.stringify(dados);
        if (p._marca === marca) return;
        p._marca = marca;
        const lista = p.querySelector('.wf-ag-lista'), focado = document.activeElement?.dataset?.id;
        lista.replaceChildren(...dados.map(a => {
            const b = el('button', 'btn-sec wf-ag-aba');
            b.type = 'button';
            b.dataset.id = a.id;
            b.setAttribute('aria-pressed', String(a.aqui));
            b.textContent = (a.aqui ? '✓ ' : '') + a.nome + (a.outro ? ` (${a.outro})` : '');
            b.addEventListener('click', () => { colocar(nav, a.id, a.aqui ? null : gid); listar(nav); });
            return b;
        }));
        if (focado) lista.querySelector(`[data-id="${CSS.escape(focado)}"]`)?.focus();
    }

    /* ---------- arrastar ---------- */
    let levando = null; // { nav, aba } ou { nav, grupo }
    function limparAlvo() { document.querySelectorAll('.wf-ag-alvo').forEach(e => e.classList.remove('wf-ag-alvo')); }
    function ligarArrasto(nav) {
        const alvoDe = e => e.target.closest && e.target.closest('.wf-abas-nav > [data-aba], .wf-abas-nav > .wf-ag');
        nav.addEventListener('dragstart', e => {
            const t = alvoDe(e);
            if (!t) return;
            levando = t.dataset.aba ? { nav, aba: t.dataset.aba } : { nav, grupo: t.dataset.grupo };
            if (levando.grupo) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', nomeDa(t)); } catch { /* sem dados */ } }
        });
        document.addEventListener('dragend', () => { levando = null; limparAlvo(); });
        nav.addEventListener('dragover', e => {
            if (!levando || levando.nav !== nav) return;
            e.preventDefault();
            const t = alvoDe(e);
            limparAlvo();
            if (t && t.dataset.grupo && t.dataset.grupo !== levando.grupo) t.classList.add('wf-ag-alvo');
        });
        nav.addEventListener('dragleave', e => { if (!nav.contains(e.relatedTarget)) limparAlvo(); });
        // vem depois do "drop" da própria aba (abas-ordem.js ou diverso.js), que já acertou a ordem
        nav.addEventListener('drop', e => {
            const l = levando;
            levando = null;
            limparAlvo();
            if (!l || l.nav !== nav) return;
            e.preventDefault();
            const t = alvoDe(e), grupos = ler(nav);
            if (l.grupo) { moverGrupo(nav, l.grupo, t, e.clientX); return; }
            if (t && t.dataset.grupo) { colocar(nav, l.aba, t.dataset.grupo); return; }
            if (t && t.dataset.aba === l.aba) return;
            const de = grupoDa(grupos, l.aba), para = t ? grupoDa(grupos, t.dataset.aba) : null;
            if (de !== para) {
                if (de) de.abas = de.abas.filter(x => x !== l.aba);
                if (para) para.abas.push(l.aba);
                salvar(nav, grupos);
            }
            if (!t) { // vazio da faixa: vai para o fim, solta
                const ult = itens(nav).map(x => x.dataset.aba).filter(x => x !== l.aba).pop();
                if (ult) reordenar(nav, [l.aba], ult, true);
            }
        });
    }
    function moverGrupo(nav, gid, t, x) {
        const grupos = ler(nav), g = grupos.find(y => y.id === gid);
        if (!g || (t && (t.dataset.grupo === gid || g.abas.includes(t.dataset.aba)))) return;
        const ordem = itens(nav).map(e => e.dataset.aba);
        const outro = t && (t.dataset.grupo ? grupos.find(y => y.id === t.dataset.grupo) : grupoDa(grupos, t.dataset.aba));
        const r = t && t.getBoundingClientRect(), depois = !t || x > r.left + r.width / 2;
        const bloco = outro ? ordem.filter(a => outro.abas.includes(a)) : t ? [t.dataset.aba] : ordem.filter(a => !g.abas.includes(a));
        // a ordem dos grupos vazios é a da própria lista
        if (outro) {
            const l = grupos.filter(y => y.id !== gid);
            l.splice(l.indexOf(outro) + (depois ? 1 : 0), 0, g);
            salvar(nav, l);
        }
        if (bloco.length) reordenar(nav, ordem.filter(a => g.abas.includes(a)), depois ? bloco[bloco.length - 1] : bloco[0], depois);
    }

    /**
     * Setas ‹ › do Diverso: anda uma casa pelo que está na tela. Aba solta pula um grupo inteiro; aba de grupo anda dentro
     * dele e, na ponta, sai. Devolve true se cuidou do movimento.
     */
    function andar(nav, id, passo) {
        const grupos = ler(nav);
        if (!grupos.length) return false;
        const g = grupoDa(grupos, id);
        const vis = itens(nav).slice().sort((a, b) => a.style.order - b.style.order).map(e => e.dataset.aba);
        const viz = vis[vis.indexOf(id) + passo], gv = viz && grupoDa(grupos, viz);
        if (g && gv !== g) { colocar(nav, id, null); const m = vis.filter(x => x !== id && g.abas.includes(x)); if (m.length) reordenar(nav, [id], passo > 0 ? m[m.length - 1] : m[0], passo > 0); return true; }
        if (!viz) return true;
        const m = gv && gv !== g ? vis.filter(x => gv.abas.includes(x)) : [viz];
        reordenar(nav, [id], passo > 0 ? m[m.length - 1] : m[0], passo > 0);
        return true;
    }

    /* ---------- início ---------- */
    function iniciar(nav) {
        if (nav._wfGrupos || !nav.dataset.area) return;
        nav._wfGrupos = true;
        ligarArrasto(nav);
        let pendente = false;
        const refazer = () => {
            if (pendente) return;
            pendente = true;
            requestAnimationFrame(() => { pendente = false; desenhar(nav); listar(nav); });
        };
        // o Alpine cria, tira e marca as abas (class: ativo, wf-novo); nome novo muda o texto
        new MutationObserver(refazer).observe(nav, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
        window.addEventListener('wf-prefs', refazer);
        desenhar(nav);
    }

    const css = el('style');
    css.textContent = `
        .wf-abas-nav .circ-nova .circ-bola { border-style: dashed; }
        .wf-abas-nav > [data-ag="oculta"] { display: none !important; }
        .wf-abas-nav > .wf-ag, .wf-abas-nav > [data-ag] { position: relative; isolation: isolate; }
        /* faixa atrás do grupo aberto: cada item pinta o seu pedaço, até o meio do espaço entre as abas */
        .wf-abas-nav > .wf-ag[data-estado="aberto"]::before, .wf-abas-nav > [data-ag="meio"]::before, .wf-abas-nav > [data-ag="fim"]::before {
            content: ''; position: absolute; inset: -.4rem -.63rem; z-index: -1; pointer-events: none;
            background: color-mix(in srgb, var(--prim) 14%, transparent); }
        .wf-abas-nav > .wf-ag[data-estado="aberto"]::before { border-radius: 1rem 0 0 1rem; }
        .wf-abas-nav > .wf-ag[data-estado="aberto"][data-vazio]::before { border-radius: 1rem; }
        .wf-abas-nav > [data-ag="fim"]::before { border-radius: 0 1rem 1rem 0; }
        .wf-abas-nav:has(> .wf-ag[data-estado="aberto"]) { align-items: stretch; }
        .wf-abas-nav:has(> .wf-ag[data-estado="aberto"]) > * { align-content: flex-start; justify-content: flex-start; }
        .wf-ag .circ { position: relative; }
        .wf-ag .circ-bola { border-color: var(--prim-linha); }
        .wf-ag-n { position: absolute; top: -.15rem; right: .5rem; min-width: 1.2rem; height: 1.2rem; padding: 0 .3rem; border-radius: 9999px;
            display: flex; align-items: center; justify-content: center; font-size: .68rem; line-height: 1;
            background: var(--superficie-2); color: var(--tinta); border: 1px solid var(--linha); }
        .wf-ag .circ-rotulo { font-weight: 600; overflow-wrap: anywhere; }
        .wf-ag-acoes { display: none; justify-content: center; margin-top: .25rem; }
        .wf-ag[data-estado="aberto"] .wf-ag-acoes { display: flex; }
        .wf-ag-alvo .circ-bola { outline: 2px dashed var(--prim); outline-offset: 3px; transform: scale(1.08); }
        .wf-ag-lista { display: flex; flex-wrap: wrap; gap: .4rem; }
        .wf-ag-aba[aria-pressed="true"] { border-color: var(--prim); color: var(--prim-forte); }
        @media (max-width: 899px) {
            /* faixa mais larga que a tela: centralizada, as primeiras abas ficavam fora do alcance da rolagem */
            nav.wf-abas-nav { justify-content: safe center; }
            .wf-abas-nav > .wf-ag[data-estado="aberto"]::before, .wf-abas-nav > [data-ag="meio"]::before, .wf-abas-nav > [data-ag="fim"]::before { inset: -.3rem -.32rem; }
        }`;
    document.head.appendChild(css);

    const procurar = () => document.querySelectorAll('.wf-abas-nav').forEach(iniciar);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', procurar); else procurar();
    window.WFAbasGrupos = { andar };
})();
