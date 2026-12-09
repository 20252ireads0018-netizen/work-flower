/*
 * Inspiração dinâmica (Work Flower): trechos do seu mundo (Worldbuilder), de outros textos (Mesa, Livro, Canto),
 * dos blocos de texto do quadro e dos Documentos Google aparecem sozinhos, flutuando nas margens da folha.
 * Nada precisa ser escolhido: a lista vem de GET {url}?fontes=...&sem=... e vai sendo sorteada.
 *
 *   WFInspDin.iniciar({
 *     url,            // rota plugins.mesa-escrita.inspiracao-dinamica
 *     palco,          // elemento (position relative/absolute) onde os trechos flutuam
 *     evitar,         // () => DOMRect da folha/coluna de texto (os trechos ficam fora dela quando dá)
 *     config,         // elemento onde desenhar as opções (liga/desliga, fontes, ritmo); opcional
 *     sem,            // () => 'lab:3' | 'livro:2' | 'canto:5' — o texto aberto não inspira a si mesmo
 *     inserir,        // (texto) => void — botão "Usar no texto"; opcional
 *     tema,           // {fundo, borda, tinta, destaque} opcional
 *   })
 * Preferências em localStorage "wf-insp-din" (por navegador).
 */
(function () {
    'use strict';
    if (window.WFInspDin) return;

    const FONTES = {
        mundo: { nome: 'Seu mundo', icone: '🗺️' },
        mesa: { nome: 'Seus textos', icone: '🖋️' },
        campos: { nome: 'Campos do Work Flower', icone: '🌸' },
        drive: { nome: 'Google Drive', icone: '📄' },
    };
    const PADRAO = { qtd: 3, cada: 20, dura: 30 }; // quantos por vez, aparece a cada N s, fica N s
    const CHAVE = 'wf-insp-din';
    const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } };
    const gravar = (v) => { try { localStorage.setItem(CHAVE, JSON.stringify(v)); } catch (e) {} };

    function css(tema) {
        if (document.getElementById('wf-insp-din-css')) return;
        const t = Object.assign({ fundo: 'rgba(24,20,36,.92)', borda: 'rgba(196,181,253,.45)', tinta: '#ece8f5', destaque: '#c4b5fd' }, tema || {});
        const s = document.createElement('style'); s.id = 'wf-insp-din-css';
        s.textContent = `
.wfid-camada{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:6}
.wfid-flut{position:absolute;left:0;top:0;will-change:transform;pointer-events:none}
.wfid-cartao{position:absolute;width:min(260px,40vw);pointer-events:auto;background:${t.fundo};color:${t.tinta};border:1px solid ${t.borda};border-radius:14px;padding:.7rem .8rem .75rem;
  font:italic 15px/1.5 'Literata','Fraunces',Georgia,serif;box-shadow:0 12px 32px rgba(0,0,0,.35);backdrop-filter:blur(6px);cursor:pointer;opacity:0;
  transition:opacity 1.6s ease, transform 1.6s ease, box-shadow .2s;transform:translateY(14px) scale(.97)}
.wfid-cartao.ver{opacity:.92;transform:none}.wfid-cartao:hover{opacity:1;box-shadow:0 16px 40px rgba(0,0,0,.45)}
.wfid-cartao.fixo{border-style:solid;border-width:2px}
.wfid-cartao small{display:block;font:600 10.5px/1.3 'DM Sans',system-ui,sans-serif;font-style:normal;letter-spacing:.06em;text-transform:uppercase;color:${t.destaque};margin-bottom:.3rem}
.wfid-cartao .wfid-txt{display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}
.wfid-cartao.aberto .wfid-txt{-webkit-line-clamp:unset}
.wfid-acoes{display:none;gap:.3rem;margin-top:.5rem;flex-wrap:wrap}.wfid-cartao.aberto .wfid-acoes{display:flex}
.wfid-acoes button{font:600 11.5px 'DM Sans',system-ui,sans-serif;font-style:normal;color:${t.tinta};background:transparent;border:1px solid ${t.borda};border-radius:999px;padding:.2rem .55rem;cursor:pointer}
.wfid-acoes button:hover{background:${t.borda}}
.wfid-cfg label{display:flex;align-items:center;gap:.4rem;margin:.2rem 0;font-size:.85rem}
.wfid-cfg .wfid-linha{display:flex;gap:.3rem;flex-wrap:wrap;margin-top:.35rem}
.wfid-cfg .wfid-linha button{font:inherit;font-size:.78rem;padding:.2rem .55rem;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;opacity:.65;cursor:pointer}
.wfid-cfg .wfid-linha button.on{opacity:1;font-weight:700}
.wfid-cfg .wfid-faixa{display:block;margin:.45rem 0 .1rem;font-size:.78rem;opacity:.85}.wfid-cfg .wfid-faixa input{width:100%}.wfid-cfg .wfid-faixa b{float:right}
.wfid-cfg .wfid-nota{font-size:.75rem;opacity:.7;margin-top:.35rem;line-height:1.4}
@media (prefers-reduced-motion: reduce){.wfid-cartao{transition:opacity .4s}}`;
        document.head.appendChild(s);
    }

    function iniciar(op) {
        css(op.tema);
        const pref = Object.assign({ ligado: true, fontes: Object.keys(FONTES) }, PADRAO, ler());
        const camada = document.createElement('div'); camada.className = 'wfid-camada'; op.palco.appendChild(camada);
        let fila = [], buscandoEm = 0, timer = null, ativos = [];
        // flutuar como as imagens da Mesa: cada trecho balança em volta do lugar onde nasceu e sobe bem devagar
        let tAnt = performance.now();
        function animar(t) {
            const dt = Math.min(.1, (t - tAnt) / 1000); tAnt = t;
            const altura = op.palco.clientHeight;
            for (const a of ativos) {
                if (!a.parado && !document.hidden) { a.rel += dt; a.y0 -= dt * 3; }
                if (a.y0 < 8) a.y0 = 8;
                const x = a.x + Math.cos(a.rel * .5 + a.fase) * 14;
                const y = Math.min(altura - 40, a.y0 + Math.sin(a.rel * .7 + a.fase) * 16);
                const rot = Math.sin(a.rel * .45 + a.fase) * 3;
                a.h.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`;
            }
            requestAnimationFrame(animar);
        }
        requestAnimationFrame(animar);

        async function buscar() {
            if (!pref.fontes.length) { fila = []; return; }
            buscandoEm = Date.now();
            const u = new URL(op.url, location.href);
            u.searchParams.set('fontes', pref.fontes.join(','));
            const sem = op.sem ? op.sem() : ''; if (sem) u.searchParams.set('sem', sem);
            try {
                const r = await fetch(u, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
                if (r.ok) fila = await r.json();
            } catch (e) { /* sem rede: tenta de novo no próximo ciclo */ }
        }

        function lugar(cartao) {
            const pr = op.palco.getBoundingClientRect();
            const ev = op.evitar ? op.evitar() : null;
            const m = 14;
            let w = 260;
            const zonas = [];
            if (ev) {
                // margens dos lados da folha; o cartão encolhe até 170px para caber nelas
                const esq = ev.left - pr.left, dir = pr.right - ev.right;
                const cabe = Math.max(esq, dir) - 2 * m;
                if (cabe >= 170) w = Math.min(260, cabe);
                cartao.style.width = w + 'px';
                if (esq - 2 * m >= w) zonas.push([m, esq - w - m]);
                if (dir - 2 * m >= w) zonas.push([ev.right - pr.left + m, pr.width - w - m]);
            }
            const h = cartao.offsetHeight || 140;
            if (!zonas.length) zonas.push([pr.width - w - m, pr.width - w - m]); // sem margem: canto direito
            const [a, b] = zonas[Math.floor(Math.random() * zonas.length)];
            // não cair em cima de outro trecho
            for (let i = 0; i < 12; i++) {
                const x = a + Math.random() * Math.max(0, b - a), y = m + Math.random() * Math.max(0, pr.height - h - 2 * m);
                if (!ativos.some((o) => Math.abs(o.x - x) < w && Math.abs(o.y - y) < h)) return { x, y };
            }
            return { x: a, y: m + Math.random() * Math.max(0, pr.height - h - 2 * m) };
        }

        function mostrar() {
            if (!pref.ligado || document.hidden) return;
            if ((!fila.length || Date.now() - buscandoEm > 600000) && Date.now() - buscandoEm > 15000) { buscar().then(() => fila.length && mostrar()); return; }
            if (!fila.length) return;
            const livres = ativos.filter((a) => !a.el.classList.contains('fixo'));
            if (livres.length >= pref.qtd) sumir(livres[0]);
            const t = fila.shift(); fila.push(t); // volta para o fim: a lista gira sem repetir em seguida
            const el = document.createElement('div'); el.className = 'wfid-cartao';
            const f = FONTES[t.fonte] || { icone: '✦', nome: '' };
            el.innerHTML = '<small></small><div class="wfid-txt"></div><div class="wfid-acoes"></div>';
            el.querySelector('small').textContent = f.icone + ' ' + [t.origem, t.titulo].filter(Boolean).join(' · ');
            el.querySelector('.wfid-txt').textContent = t.texto;
            const acoes = el.querySelector('.wfid-acoes');
            const botao = (txt, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.onclick = (e) => { e.stopPropagation(); fn(); }; acoes.appendChild(b); };
            const h = document.createElement('div'); h.className = 'wfid-flut'; h.appendChild(el);
            const reg = { el, h, x: 0, y: 0, y0: 0, rel: 0, fase: Math.random() * 6.28, parado: false, t: null };
            if (op.inserir) botao('Usar no texto', () => { op.inserir(t.texto); sumir(reg); });
            botao('Fixar', () => { el.classList.toggle('fixo'); clearTimeout(reg.t); if (!el.classList.contains('fixo')) reg.t = setTimeout(() => sumir(reg), pref.dura * 1000); });
            botao('Copiar', () => { navigator.clipboard?.writeText(t.texto); });
            botao('Fechar', () => sumir(reg));
            el.onclick = () => el.classList.toggle('aberto');
            el.onmouseenter = () => { clearTimeout(reg.t); reg.parado = true; };
            el.onmouseleave = () => { reg.parado = false; if (!el.classList.contains('fixo') && !el.classList.contains('aberto')) reg.t = setTimeout(() => sumir(reg), Math.min(pref.dura, 8) * 1000); };
            camada.appendChild(h);
            const p = lugar(el); reg.x = p.x; reg.y = p.y; reg.y0 = p.y;
            ativos.push(reg);
            requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('ver')));
            reg.t = setTimeout(() => sumir(reg), pref.dura * 1000);
        }

        function sumir(reg) {
            clearTimeout(reg.t);
            ativos = ativos.filter((a) => a !== reg);
            reg.el.classList.remove('ver');
            setTimeout(() => reg.h.remove(), 1700);
        }

        function ciclo() {
            clearInterval(timer);
            if (!pref.ligado) { ativos.slice().forEach(sumir); return; }
            timer = setInterval(mostrar, pref.cada * 1000);
            setTimeout(mostrar, 2500);
        }

        function desenharConfig() {
            const c = op.config; if (!c) return;
            c.classList.add('wfid-cfg');
            c.innerHTML = '';
            const lig = document.createElement('label');
            lig.innerHTML = '<input type="checkbox"> <b>Inspiração dinâmica</b>';
            lig.querySelector('input').checked = pref.ligado;
            lig.querySelector('input').onchange = (e) => { pref.ligado = e.target.checked; gravar(pref); ciclo(); };
            c.appendChild(lig);
            Object.entries(FONTES).forEach(([k, f]) => {
                const l = document.createElement('label');
                l.innerHTML = '<input type="checkbox"> ';
                l.appendChild(document.createTextNode(f.icone + ' ' + f.nome));
                const i = l.querySelector('input'); i.checked = pref.fontes.includes(k);
                i.onchange = () => { pref.fontes = Object.keys(FONTES).filter((x) => x === k ? i.checked : pref.fontes.includes(x)); gravar(pref); fila = []; buscandoEm = 0; };
                c.appendChild(l);
            });
            const faixa = (rot, k, min, max, unid) => {
                const l = document.createElement('label'); l.className = 'wfid-faixa';
                const v = document.createElement('b'); const i = document.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.value = pref[k];
                const txt = () => { v.textContent = pref[k] + unid; };
                i.oninput = () => { pref[k] = +i.value; txt(); gravar(pref); if (k === 'cada') ciclo(); if (k === 'qtd') { const l2 = ativos.filter((a) => !a.el.classList.contains('fixo')); while (l2.length > pref.qtd) sumir(l2.shift()); } };
                l.append(rot, v, i); txt(); c.appendChild(l);
            };
            faixa('Quantos por vez', 'qtd', 1, 8, '');
            faixa('Aparece um novo a cada', 'cada', 4, 120, ' s');
            faixa('Cada um fica na tela', 'dura', 6, 180, ' s');
            const nota = document.createElement('div'); nota.className = 'wfid-nota';
            nota.textContent = 'Trechos dos seus mundos, de outros textos e do seu Google Drive aparecem sozinhos nas margens. Clique para abrir, fixar ou usar no texto.';
            c.appendChild(nota);
        }

        desenharConfig();
        buscar().then(ciclo);
        document.addEventListener('visibilitychange', () => { if (!document.hidden && pref.ligado) setTimeout(mostrar, 1500); });
        return { mostrarAgora: mostrar, recarregar: () => { fila = []; buscandoEm = 0; return buscar(); } };
    }

    window.WFInspDin = { iniciar };
})();
