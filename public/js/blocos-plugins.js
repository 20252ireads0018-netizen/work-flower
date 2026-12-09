/* Work Flower · blocos dos plugins baixados (App\Support\Plugins). Cada plugin vira cartões do quadro ("+ Bloco" › Plugins),
   que só aparecem para quem baixou o plugin. As páginas são do próprio Work Flower (mesma origem, mesma conta).
   Tipos vêm do servidor (partials/blocos-plugins-script): [{ id, nome, src, cor, w, h, plugin }]
   b.dados = { projeto }  laboratório salvo aberto no cartão (Artifice, Mesa de Escrita: o lab avisa por postMessage)
             { hash }     ajustes da simulação (Simulações: o "link" da página grava no endereço, o cartão guarda) */
(function () {
    'use strict';
    const Q = window.WFQuadro;
    if (!Q || typeof Q.metodos !== 'function') return;
    const TAG = document.currentScript ? document.currentScript.dataset : {};
    let TIPOS = [];
    try { TIPOS = JSON.parse(TAG.tipos || '[]'); } catch (e) { TIPOS = []; }
    const POR_ID = Object.fromEntries(TIPOS.map(t => [t.id, t]));
    const SRC = new Map(); // bloco → endereço com que a moldura abriu
    if (!TIPOS.length) return;

    const extras = {
        plEh(b) { return !!b && (String(b.tipo).startsWith('af-') || String(b.tipo).startsWith('plugin-')); },
        plTemPlugin(b) { return !!POR_ID[b.tipo]; },
        plCor(b) { return (POR_ID[b.tipo] || {}).cor || '#7c3aed'; },
        plSrc(b) {
            const t = POR_ID[b.tipo];
            if (!t) return '';
            // o endereço da moldura é decidido uma vez: quando o lab avisa outro projeto (Novo, abrir, salvar),
            // só o cartão guarda para a próxima visita; trocar o src recarregaria a página no meio do trabalho
            if (SRC.has(b.id)) return SRC.get(b.id);
            const u = new URL(t.src, location.origin);
            u.searchParams.set('cartao', '1');
            u.searchParams.set('bloco', b.id);
            if (b.dados && b.dados.projeto) u.searchParams.set('projeto', b.dados.projeto);
            if (b.dados && b.dados.hash) u.hash = b.dados.hash;
            SRC.set(b.id, u.href);
            return u.href;
        },
        /** Simulações: guarda no cartão os ajustes que a página põe no endereço (#...). */
        plCarregou(b, ev) {
            let w;
            try { w = ev.target.contentWindow; w.location.href; } catch (e) { return; }
            const guardar = () => {
                const h = String(w.location.hash || '').slice(1, 2000);
                b.dados ??= {};
                if (h && h !== b.dados.hash) { b.dados.hash = h; this.agendar(); }
            };
            w.addEventListener('hashchange', guardar);
            // o botão "link" da página só copia o endereço: grava também no próprio endereço da moldura
            const ch = w.navigator && w.navigator.clipboard;
            if (ch && !w.__wfLink) {
                w.__wfLink = true;
                const orig = ch.writeText ? ch.writeText.bind(ch) : null;
                try {
                    ch.writeText = (txt) => {
                        try { const i = String(txt).indexOf('#'); if (i >= 0) { w.history.replaceState(null, '', String(txt).slice(i)); guardar(); } } catch (e) {}
                        return orig ? orig(txt) : Promise.resolve();
                    };
                } catch (e) { /* navegador não deixa trocar */ }
            }
        },
    };

    // "+ Bloco": um grupo por plugin (Artifice, Memória, Agenda…) no lugar de uma lista avulsa
    const GRUPOS = [...new Set(TIPOS.map(t => t.grupo || 'Plugins'))];

    const base = Q.metodos;
    Q.metodos = function (...args) {
        const m = base.apply(this, args);
        const porSetor = m.blocosPorSetor;
        m.blocosPorSetor = function () {
            const lista = porSetor.apply(this, arguments).map(g => ({ ...g, tipos: g.tipos.filter(t => !POR_ID[t.id]) })).filter(g => g.tipos.length && g.setor !== 'Plugins');
            const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
            const q = norm(this.buscaBloco);
            GRUPOS.forEach(gr => {
                const tipos = TIPOS.filter(t => (t.grupo || 'Plugins') === gr && (!q || norm(t.nome + ' ' + gr).includes(q)))
                    .sort((a, b) => (a.loja ? 1 : 0) - (b.loja ? 1 : 0) || a.nome.localeCompare(b.nome, 'pt-BR')).map(t => ({ id: t.id, nome: t.nome }));
                if (tipos.length) lista.push({ setor: gr, tipos });
            });
            return lista;
        };
        const prep = m.prepararPastas;
        m.prepararPastas = function () {
            const primeira = !this._plPronto;
            if (primeira && Array.isArray(this.tiposBloco)) TIPOS.forEach(t => { if (!this.tiposBloco.some(x => x.id === t.id)) this.tiposBloco.push({ id: t.id, nome: t.nome }); });
            const r = prep ? prep.apply(this, arguments) : undefined;
            if (primeira) {
                this._plPronto = true;
                window.addEventListener('message', (e) => {
                    if (e.origin !== location.origin || !e.data || !e.data.wfPlugin) return;
                    const b = (this.estado.blocos || []).find(x => x.id === e.data.bloco);
                    if (!b) return;
                    b.dados ??= {};
                    if ((b.dados.projeto || null) !== (e.data.projeto || null)) { b.dados.projeto = e.data.projeto || null; this.agendar(); }
                });
                if (typeof this.novoBloco === 'function') {
                    const novo = this.novoBloco;
                    this.novoBloco = function (sec, tipo, ...resto) {
                        const t = POR_ID[tipo];
                        if (t && t.loja) { window.top.location.href = t.src; return; }
                        if (t) return this.wfNovoCartao(sec, tipo, t.titulo || t.nome, t.w || 760, t.h || 540, {}, t.nome + ' adicionado. Ele salva na sua conta do Work Flower.');
                        return novo.call(this, sec, tipo, ...resto);
                    };
                }
            }
            return r;
        };
        const { blocosPorSetor: _ignora, ...resto } = extras;
        return Object.assign(m, resto);
    };
})();
