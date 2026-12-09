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
.wfid-flut{position:absolute;left:0;top:0;pointer-events:none}
.wfid-cartao{position:absolute;width:min(260px,40vw);pointer-events:auto;background:${t.fundo};color:${t.tinta};border:1px solid ${t.borda};border-radius:14px;padding:.7rem .8rem .75rem;
  font:italic 15px/1.5 'Literata','Fraunces',Georgia,serif;box-shadow:0 10px 26px rgba(0,0,0,.35);cursor:pointer;opacity:0;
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
.wfid-drive{margin:.3rem 0 .4rem 1.4rem;font-size:.78rem;line-height:1.4}
.wfid-drive button{font:inherit;font-weight:700;margin-top:.3rem;padding:.3rem .6rem;border-radius:.5rem;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;width:100%}
.wfid-modal{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.6);display:grid;place-items:center;font:14px 'DM Sans',system-ui,sans-serif}
.wfid-caixa{width:min(34rem,94vw);max-height:86vh;display:flex;flex-direction:column;background:#17131f;color:#ece8f5;border:1px solid #3a3150;border-radius:1rem;box-shadow:0 20px 60px #000c}
.wfid-caixa header{display:flex;align-items:center;gap:.5rem;padding:.8rem 1rem;border-bottom:1px solid #3a3150}.wfid-caixa header b{flex:1;font-size:1rem}
.wfid-caixa .wfid-corpo{padding:.7rem 1rem;overflow:auto;flex:1}
.wfid-caixa .wfid-pe{display:flex;gap:.4rem;flex-wrap:wrap;padding:.7rem 1rem;border-top:1px solid #3a3150}
.wfid-caixa button{font:inherit;cursor:pointer;border-radius:.5rem;border:1px solid #4b4166;background:#221c2e;color:inherit;padding:.4rem .75rem}
.wfid-caixa button.prim{background:#8b5cf6;border-color:#8b5cf6;color:#fff;font-weight:700}
.wfid-caixa input[type=search]{width:100%;padding:.45rem .6rem;border-radius:.5rem;border:1px solid #4b4166;background:#0f0c16;color:inherit;margin-bottom:.5rem}
.wfid-arq{display:flex;align-items:center;gap:.55rem;padding:.4rem .3rem;border-bottom:1px solid #2a2438;cursor:pointer}.wfid-arq img{width:16px;height:16px}
.wfid-arq.off{opacity:.45;cursor:default}.wfid-arq span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wfid-arq small{opacity:.6}
.wfid-dica{font-size:.78rem;opacity:.75;line-height:1.45;margin:.2rem 0 .6rem}
.wfid-aviso{font-size:.85rem;line-height:1.45;margin:.2rem 0 .7rem;padding:.55rem .7rem;border-radius:.5rem;background:#3b1d24;border:1px solid #7f2f3f}
.wfid-trilha{padding:.5rem 1rem;border-bottom:1px solid #3a3150;font-size:.82rem;display:flex;flex-wrap:wrap;gap:.2rem;align-items:center}.wfid-trilha button{padding:.15rem .45rem}
.wfid-pasta{cursor:pointer}.wfid-pasta:hover,.wfid-arq:not(.off):hover{background:#221c2e}.wfid-arq a{color:inherit;text-decoration:none;opacity:.7;padding:0 .3rem}
.wfid-cont{flex:1;align-self:center;font-size:.8rem;opacity:.7}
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
        // laço só roda com trechos na tela, a ~30 quadros/s e parado com a aba escondida (sem desfoque de fundo:
        // desfoque + movimento contínuo por horas sobrecarregava a placa de vídeo)
        let rodando = false;
        function acordar() { if (!rodando && ativos.length) { rodando = true; tAnt = performance.now(); requestAnimationFrame(animar); } }
        function animar(t) {
            if (!ativos.length) { rodando = false; return; }
            if (document.hidden || t - tAnt < 32) { requestAnimationFrame(animar); return; }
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
        // se a janela diminuir e a folha encostar num trecho, ele some (nunca fica por cima do texto)
        addEventListener('resize', () => {
            const ev = op.evitar ? op.evitar() : null; if (!ev) return;
            ativos.slice().forEach((a) => { const r = a.el.getBoundingClientRect(); if (r.right > ev.left && r.left < ev.right) sumir(a); });
        });
        }
        requestAnimationFrame(animar);

        async function buscar() {
            if (!pref.fontes.length) { fila = []; return; }
            buscandoEm = Date.now();
            const u = new URL(op.url, location.href);
            u.searchParams.set('fontes', pref.fontes.join(','));
            const sem = op.sem ? op.sem() : ''; if (sem) u.searchParams.set('sem', sem);
            if ((pref.drive || []).length) u.searchParams.set('drive', pref.drive.map((d) => d.id).join(','));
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
                // margens dos lados da folha; o cartão encolhe até 150px para caber nelas
                const esq = ev.left - pr.left, dir = pr.right - ev.right;
                const cabe = Math.max(esq, dir) - 2 * m;
                if (cabe >= 150) w = Math.min(260, cabe);
                cartao.style.width = w + 'px';
                if (esq - 2 * m >= w) zonas.push([m, esq - w - m]);
                if (dir - 2 * m >= w) zonas.push([ev.right - pr.left + m, pr.width - w - m]);
            }
            const h = cartao.offsetHeight || 140;
            if (!zonas.length) return null; // tela pequena: sem margem livre, o trecho não aparece (nunca cobre o texto)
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
            const p = lugar(el);
            if (!p) { h.remove(); fila.unshift(fila.pop()); return; }
            reg.x = p.x; reg.y = p.y; reg.y0 = p.y;
            ativos.push(reg);
            requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('ver')));
            acordar();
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

        const urlDrive = op.url.replace(/plugins\/mesa-escrita\/inspiracao-dinamica.*$/, 'google/drive');
        const csrf = () => document.querySelector('meta[name=csrf-token]')?.content || '';
        const LEGIVEL = ['application/vnd.google-apps.document', 'text/plain', 'text/markdown', 'text/x-markdown', 'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword', 'application/vnd.oasis.opendocument.text', 'application/rtf', 'text/rtf'];

        function blocoDrive() {
            const b = document.createElement('div'); b.className = 'wfid-drive';
            const esc = pref.drive || [];
            const st = document.createElement('div');
            st.textContent = esc.length ? esc.length + (esc.length === 1 ? ' arquivo escolhido: ' : ' arquivos escolhidos: ') + esc.map((d) => d.nome).join(', ')
                : 'Nenhum arquivo escolhido: sorteia documentos da pasta Work Flower do seu Drive.';
            const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = '📄 Escolher arquivos do Google Drive…'; bt.onclick = abrirSeletor;
            b.append(st, bt); return b;
        }

        async function abrirSeletor() {
            const m = document.createElement('div'); m.className = 'wfid-modal';
            m.innerHTML = '<div class="wfid-caixa"><header><b>Arquivos do Google Drive para a inspiração</b><button type="button" data-x>✕</button></header><div class="wfid-trilha"></div><div class="wfid-corpo"></div><div class="wfid-pe"></div></div>';
            document.body.appendChild(m);
            const corpo = m.querySelector('.wfid-corpo'), pe = m.querySelector('.wfid-pe'), trilha = m.querySelector('.wfid-trilha');
            const fechar = () => m.remove();
            m.querySelector('[data-x]').onclick = fechar; m.onclick = (e) => { if (e.target === m) fechar(); };
            const marcados = new Map((pref.drive || []).map((d) => [d.id, d.nome]));
            let q = '', caminho = []; // [{id, nome}] pastas abertas a partir da pasta Work Flower
            const pastaAtual = () => (caminho.length ? caminho[caminho.length - 1].id : '');
            const PASTA = 'application/vnd.google-apps.folder';
            const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
            function rodape(r) {
                pe.innerHTML = '';
                const cont = el('span', 'wfid-cont', marcados.size ? marcados.size + ' marcado(s)' : 'Nenhum marcado');
                const up = el('button', '', '⤒ Enviar PDF, Word, .txt ou .md para esta pasta'); up.type = 'button';
                const arq = document.createElement('input'); arq.type = 'file'; arq.accept = '.txt,.md,.pdf,.docx,.doc,.odt,.rtf,text/plain,text/markdown,application/pdf'; arq.hidden = true;
                up.onclick = () => arq.click();
                arq.onchange = async () => {
                    const f = arq.files[0]; if (!f) return; up.textContent = 'Enviando…';
                    const fd = new FormData(); fd.append('arquivo', f); if (pastaAtual()) fd.append('pasta', pastaAtual());
                    try { const x = await fetch(urlDrive + '/upload', { method: 'POST', body: fd, credentials: 'same-origin', headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf() } }).then((y) => y.json()); if (x.ok && x.id) marcados.set(x.id, f.name); else alert(x.erro || 'Não deu para enviar.'); }
                    catch (e) { alert('Não deu para enviar.'); }
                    carregar();
                };
                const limpar = el('button', '', 'Sortear da pasta (sem escolher)'); limpar.type = 'button'; limpar.onclick = () => { marcados.clear(); salvar(); };
                const usar = el('button', 'prim', 'Usar estes arquivos'); usar.type = 'button'; usar.onclick = salvar;
                const tudo = el('button', 'prim', '🔎 Escolher em todo o meu Drive'); tudo.type = 'button';
                tudo.title = 'Abre o seletor do próprio Google: os arquivos escolhidos ficam liberados para o Work Flower, estejam onde estiverem';
                tudo.onclick = () => abrirPickerGoogle(tudo);
                if (r && r.conectado) pe.append(tudo);
                if (r && r.conectado && r.ok) pe.append(up, arq);
                pe.append(limpar, cont, usar);
            }
            function salvar() {
                pref.drive = [...marcados].map(([id, nome]) => ({ id, nome }));
                if (pref.drive.length && !pref.fontes.includes('drive')) pref.fontes.push('drive');
                gravar(pref); fila = []; buscandoEm = 0; fechar(); desenharConfig(); buscar().then(() => setTimeout(mostrar, 300));
            }
            async function abrirPickerGoogle(botao) {
                const txt = botao.textContent; botao.textContent = 'Abrindo o Google…'; botao.disabled = true;
                const volta = () => { botao.textContent = txt; botao.disabled = false; };
                let cfg;
                try { cfg = await fetch(urlDrive + '/seletor', { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then((x) => x.json()); }
                catch (e) { volta(); alert('Não deu para falar com o servidor.'); return; }
                if (!cfg.ok) { volta(); alert(cfg.motivo || 'O seletor do Google não está disponível.'); return; }
                try {
                    if (!window.gapi) await new Promise((ok, erro) => { const sc = document.createElement('script'); sc.src = 'https://apis.google.com/js/api.js'; sc.onload = ok; sc.onerror = erro; document.head.appendChild(sc); });
                    await new Promise((ok) => gapi.load('picker', ok));
                } catch (e) { volta(); alert('Não deu para carregar o seletor do Google (bloqueador de scripts?).'); return; }
                const P = google.picker;
                const tipos = LEGIVEL.join(',');
                const docs = new P.DocsView(P.ViewId.DOCS).setMimeTypes(tipos).setIncludeFolders(true).setSelectFolderEnabled(false).setOwnedByMe(true);
                const compartilhados = new P.DocsView(P.ViewId.DOCS).setMimeTypes(tipos).setOwnedByMe(false);
                const recentes = new P.DocsView(P.ViewId.RECENTLY_PICKED);
                const picker = new P.PickerBuilder()
                    .setAppId(cfg.app_id).setDeveloperKey(cfg.chave).setOAuthToken(cfg.token)
                    .addView(docs).addView(compartilhados).addView(recentes)
                    .enableFeature(P.Feature.MULTISELECT_ENABLED).setMaxItems(12)
                    .setLocale('pt-BR').setTitle('Escolha os arquivos para a inspiração')
                    .setOrigin(location.protocol + '//' + location.host)
                    .setCallback((d) => {
                        if (d[P.Response.ACTION] === P.Action.PICKED) {
                            (d[P.Response.DOCUMENTS] || []).forEach((doc) => { if (marcados.size < 12) marcados.set(doc[P.Document.ID], doc[P.Document.NAME]); });
                            salvar();
                        }
                        if (d[P.Response.ACTION] === P.Action.CANCEL || d[P.Response.ACTION] === P.Action.PICKED) volta();
                    }).build();
                m.style.display = 'none'; // o seletor do Google abre por cima; a janela volta se cancelar
                let visto = false, voltas = 0;
                const vigia = setInterval(() => { const pd = document.querySelector('.picker-dialog'); const aberto = pd && pd.style.display !== 'none'; if (aberto) visto = true; if ((visto && !aberto) || (!visto && ++voltas > 25)) { if (document.body.contains(m)) m.style.display = ''; clearInterval(vigia); } }, 800);
                picker.setVisible(true);
            }
            function desenharTrilha() {
                trilha.innerHTML = '';
                const ir = (n) => { caminho = caminho.slice(0, n); q = ''; carregar(); };
                const raiz = el('button', '', '📁 Work Flower'); raiz.type = 'button'; raiz.onclick = () => ir(0); trilha.appendChild(raiz);
                caminho.forEach((p, i) => { trilha.append(' › '); const b = el('button', '', p.nome); b.type = 'button'; b.onclick = () => ir(i + 1); trilha.appendChild(b); });
            }
            async function carregar() {
                desenharTrilha();
                corpo.innerHTML = '<p class="wfid-dica">Abrindo a pasta…</p>'; rodape(null);
                const u = new URL(urlDrive, location.href);
                if (q) u.searchParams.set('q', q);
                if (pastaAtual()) u.searchParams.set('pasta', pastaAtual());
                let r;
                try { r = await fetch(u, { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then((x) => x.json()); }
                catch (e) { corpo.innerHTML = '<p class="wfid-dica">Não deu para falar com o Drive agora. Tente de novo.</p>'; return; }
                corpo.innerHTML = '';
                const reconectar = (msg) => {
                    corpo.appendChild(el('p', 'wfid-aviso', msg));
                    if (r.conectar) {
                        const a = el('button', 'prim', r.conectado ? '🔑 Conectar o Google Drive de novo' : '🔑 Conectar o Google Drive'); a.type = 'button';
                        a.onclick = () => { window.open(r.conectar, '_blank'); corpo.appendChild(el('p', 'wfid-dica', 'Depois de autorizar na aba que abriu, volte aqui e clique em "Já conectei".')); const de = el('button', '', 'Já conectei'); de.type = 'button'; de.onclick = carregar; corpo.appendChild(de); };
                        corpo.appendChild(a);
                    } else if (r.pagina) corpo.appendChild(el('p', 'wfid-dica', 'Conecte o Drive em Configurações › Armazenamento.'));
                };
                if (!r.conectado) { reconectar('Seu Google Drive ainda não está conectado ao Work Flower.'); rodape(r); return; }
                if (!r.ok) { reconectar(r.erro || 'O Drive não respondeu.'); rodape(r); return; }
                const busca = el('input'); busca.type = 'search'; busca.placeholder = 'Procurar nesta pasta (Enter)…'; busca.value = q;
                busca.onkeydown = (e) => { if (e.key === 'Enter') { q = busca.value.trim(); carregar(); } };
                corpo.append(el('p', 'wfid-dica', 'Abra as pastas e marque os arquivos que devem flutuar (até 12): Documentos Google, PDF, Word (.docx), .txt e .md. O Work Flower enxerga a pasta "Work Flower" do seu Drive; mova outros documentos para ela no Drive ou envie por aqui.'), busca);
                const itens = r.arquivos || [];
                const pastas = itens.filter((a) => a.mime === PASTA), arqs = itens.filter((a) => a.mime !== PASTA);
                if (caminho.length) { const v = el('div', 'wfid-arq wfid-pasta'); v.append(el('span', '', '↩ Voltar')); v.onclick = () => { caminho.pop(); q = ''; carregar(); }; corpo.appendChild(v); }
                pastas.forEach((p) => {
                    const l = el('div', 'wfid-arq wfid-pasta'); l.append(el('b', '', '📁'), el('span', '', p.nome), el('small', '', 'abrir ›'));
                    l.onclick = () => { caminho.push({ id: p.id, nome: p.nome }); q = ''; carregar(); };
                    corpo.appendChild(l);
                });
                arqs.forEach((a) => {
                    const ok = LEGIVEL.includes(a.mime);
                    const l = el('label', 'wfid-arq' + (ok ? '' : ' off'));
                    const c = document.createElement('input'); c.type = 'checkbox'; c.disabled = !ok; c.checked = marcados.has(a.id);
                    c.onchange = () => { if (c.checked) { if (marcados.size >= 12) { c.checked = false; return; } marcados.set(a.id, a.nome); } else marcados.delete(a.id); rodape(r); };
                    const ic = el(a.icone ? 'img' : 'span'); if (a.icone) { ic.src = a.icone; ic.alt = ''; } else ic.textContent = a.mime === 'application/pdf' ? '📕' : a.mime.includes('document') || a.mime.includes('word') ? '📄' : '📝';
                    ic.style.flex = '0 0 auto';
                    const n = el('span', '', a.nome);
                    const t = el('small', '', ok ? (a.modificado ? new Date(a.modificado).toLocaleDateString('pt-BR') : '') : 'sem texto');
                    l.append(c, ic, n, t);
                    if (ok && a.link) { const ver = el('a', '', '↗'); ver.href = a.link; ver.target = '_blank'; ver.title = 'Abrir no Drive'; ver.onclick = (e) => e.stopPropagation(); l.appendChild(ver); }
                    corpo.appendChild(l);
                });
                if (!pastas.length && !arqs.length) corpo.appendChild(el('p', 'wfid-dica', q ? 'Nada com esse nome nesta pasta.' : 'Esta pasta está vazia. Envie um arquivo aqui embaixo ou coloque documentos nela pelo Drive.'));
                rodape(r);
            }
            carregar();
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
                if (k === 'drive') c.appendChild(blocoDrive());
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
