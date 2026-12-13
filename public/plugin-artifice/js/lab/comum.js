/*
 * Código comum dos laboratórios.
 *
 *   import { iniciarLab, aviso, baixar, marcarAlterado, menuContexto, pedirTexto, pedirCor,
 *            pedirDetalhes, mostrarFicha, somenteLeitura, zoomSuave } from 'lab-comum';
 *
 *   iniciarLab({
 *       obterDados: () => ({ ... }),      // estado serializável (JSON)
 *       aplicarDados: (dados) => { ... }, // recebe o que obterDados devolveu
 *       limpar: () => { ... },            // volta ao estado inicial (botão Novo)
 *   });
 *
 * Cada "laboratório" do usuário é um projeto salvo. A barra do topo troca de laboratório, cria, salva,
 * exporta (.artifice.json), importa (arquivo ou arrastar para a tela) e compartilha (link público).
 * No plano grátis o servidor limita a 2 laboratórios; ao estourar, ele responde 402 e o popup do plano aparece.
 *
 * Menu do botão direito (padrão em todos os laboratórios):
 *   menuContexto(elementoDoPalco, (evento) => [
 *       { rotulo: 'Criar aqui', itens: [ { rotulo: 'Engrenagem', acao: () => ... } ] },
 *       '-',
 *       { rotulo: 'Renomear', atalho: 'F2', acao: () => ... },
 *       { rotulo: 'Excluir', perigo: true, acao: () => ... },
 *   ]);
 *   Devolva null/[] para deixar o menu nativo. OrbitControls: usar controles.mouseButtons.RIGHT = null
 *   (pan com Shift+arrastar ou botão do meio) para o botão direito ficar livre.
 *
 * Dados customizados de um elemento (padrão): { titulo, nome, nota, campos: [{chave, valor}] }
 *   const d = await pedirDetalhes({ titulo: 'Engrenagem', nome, nota, campos }); // null se cancelar
 *   mostrarFicha(x, y, { titulo, subtitulo, linhas: [[rotulo, valor]], texto, html }) — balão de informações.
 */

const raiz = document.getElementById('lab');
const csrf = document.querySelector('meta[name="csrf-token"]').content;
let alterado = false;

/** true quando a página mostra o projeto de outra pessoa (link público): nada se salva. */
export const somenteLeitura = raiz?.dataset.leitura === '1';

export function aviso(texto, tipo = 'ok') {
    const t = document.getElementById('lab-toast');
    t.textContent = texto;
    t.dataset.tipo = tipo;
    t.classList.add('visivel');
    clearTimeout(aviso._t);
    aviso._t = setTimeout(() => t.classList.remove('visivel'), 2800);
}

export function baixar(nome, conteudo, tipo = 'application/octet-stream') {
    const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/** Avise o comum que o usuário mudou algo (para perguntar antes de descartar). */
export function marcarAlterado() { if (!somenteLeitura) alterado = true; }

export function nomeProjeto() {
    return document.getElementById('lab-nome').value.trim() || 'Laboratório sem título';
}

function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function api(url, opcoes = {}) {
    const resp = await fetch(url, {
        ...opcoes,
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf, ...(opcoes.headers || {}) },
    });
    if (!resp.ok) {
        let corpo = {};
        try { corpo = await resp.json(); } catch (e) { /* sem corpo */ }
        if (resp.status === 402 && window.artificePromo) window.artificePromo(corpo.message);
        const err = new Error(corpo.message || 'Erro ' + resp.status);
        err.status = resp.status;
        throw err;
    }
    return resp.status === 204 ? null : resp.json();
}

/* ---------- zoom suave (para câmeras com OrbitControls) ---------- */

/**
 * Troca o zoom "aos saltos" da roda do mouse por um zoom amortecido em direção ao cursor.
 * zoomSuave(controles, camera, { min: 0.3, max: 20, intensidade: 0.0015 }) — chame controles.update() no loop.
 */
export function zoomSuave(controles, camera, { min = 0.2, max = 50, intensidade = 0.0012, suavidade = 0.14 } = {}) {
    controles.enableZoom = false;
    controles.enableDamping = true;
    controles.dampingFactor = Math.max(controles.dampingFactor || 0, 0.08);
    const el = controles.domElement;
    let alvoDist = camera.position.distanceTo(controles.target);
    let ativo = false;
    el.addEventListener('wheel', (e) => {
        e.preventDefault();
        const atual = camera.position.distanceTo(controles.target);
        if (!ativo) alvoDist = atual;
        const fator = Math.exp(e.deltaY * intensidade * (e.deltaMode === 1 ? 16 : 1));
        alvoDist = Math.min(max, Math.max(min, alvoDist * fator));
        ativo = true;
    }, { passive: false });
    const passo = () => {
        if (ativo) {
            const dir = camera.position.clone().sub(controles.target);
            const atual = dir.length();
            const nova = atual + (alvoDist - atual) * suavidade;
            camera.position.copy(controles.target).add(dir.setLength(nova));
            if (Math.abs(nova - alvoDist) < alvoDist * 0.001) ativo = false;
        }
        requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
    return { definir(d) { alvoDist = Math.min(max, Math.max(min, d)); ativo = true; } };
}

/* ---------- menu do botão direito ---------- */

let menuAberto = null;

function fecharMenu() {
    if (menuAberto) { menuAberto.remove(); menuAberto = null; }
}
document.addEventListener('pointerdown', (e) => { if (menuAberto && !menuAberto.contains(e.target)) fecharMenu(); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharMenu(); });
window.addEventListener('blur', fecharMenu);

function montarMenu(itens, x, y, pai = null) {
    const m = document.createElement('div');
    m.className = 'menu-ctx';
    m.setAttribute('role', 'menu');
    for (const it of itens) {
        if (!it) continue;
        if (it === '-') { m.appendChild(Object.assign(document.createElement('hr'), {})); continue; }
        if (it.titulo) {
            const t = document.createElement('div');
            t.className = 'menu-ctx-titulo';
            t.textContent = it.titulo;
            m.appendChild(t);
            continue;
        }
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'menuitem');
        b.disabled = !!it.desativado;
        if (it.perigo) b.classList.add('perigo');
        b.innerHTML = (it.cor ? `<i class="menu-ctx-cor" style="background:${esc(it.cor)}"></i>` : '')
            + `<span>${esc(it.rotulo)}</span>`
            + (it.itens ? '<em>›</em>' : (it.atalho ? `<kbd>${esc(it.atalho)}</kbd>` : ''));
        if (it.itens) {
            let sub = null;
            const abrir = () => {
                if (sub) return;
                m.querySelectorAll(':scope > .menu-ctx').forEach((s) => s.remove());
                const r = b.getBoundingClientRect();
                sub = montarMenu(it.itens, r.right - 4, r.top - 6, m);
                sub.addEventListener('pointerleave', () => {});
                b._sub = sub;
            };
            b.addEventListener('pointerenter', abrir);
            b.addEventListener('click', abrir);
            m.addEventListener('pointerover', (e) => {
                const alvo = e.target.closest('button');
                if (alvo && alvo !== b && alvo.parentElement === m && sub) { sub.remove(); sub = null; }
            });
        } else {
            b.addEventListener('click', () => { fecharMenu(); try { it.acao?.(); } catch (err) { aviso(err.message, 'erro'); } });
        }
        m.appendChild(b);
    }
    (pai || document.body).appendChild(m);
    if (pai) m.style.position = 'fixed';
    const w = m.offsetWidth, h = m.offsetHeight;
    // submenu que não cabe à direita abre para a esquerda do menu pai
    if (pai && x + w > innerWidth - 6) x = pai.getBoundingClientRect().left - w + 4;
    m.style.left = Math.max(6, Math.min(x, innerWidth - w - 6)) + 'px';
    m.style.top = Math.max(6, Math.min(y, innerHeight - h - 6)) + 'px';
    return m;
}

export function abrirMenu(itens, x, y) {
    fecharMenu();
    if (!itens || !itens.length) return;
    menuAberto = montarMenu(itens, x, y);
    menuAberto.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}

/**
 * Liga o menu de contexto a um elemento. construir(evento) devolve a lista de itens.
 * Um clique direito "parado" abre o menu; arrastar com o botão direito não (para não brigar com a câmera).
 */
export function menuContexto(alvo, construir) {
    let x0 = 0, y0 = 0, t0 = 0;
    alvo.addEventListener('pointerdown', (e) => { if (e.button === 2) { x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); } });
    // celular: segurar o dedo ~0,5 s parado abre o mesmo menu (o iOS não gera "contextmenu")
    let toque = null;
    const cancelarToque = () => { if (toque) { clearTimeout(toque.t); toque = null; } };
    alvo.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        cancelarToque();
        const x = e.clientX, y = e.clientY, origem = e.target;
        toque = { x, y, t: setTimeout(() => {
            toque = null;
            const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 });
            t0 = 0;
            const itens = construir(Object.defineProperty(ev, 'target', { value: origem }));
            if (itens && itens.length) { navigator.vibrate?.(15); abrirMenu(itens, x, y); }
        }, 520) };
    });
    alvo.addEventListener('pointermove', (e) => { if (toque && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) > 10) cancelarToque(); });
    alvo.addEventListener('pointerup', cancelarToque);
    alvo.addEventListener('pointercancel', cancelarToque);
    alvo.addEventListener('contextmenu', (e) => {
        // só ignora quando o botão direito acabou de ser arrastado (pan/órbita); menu pelo teclado sempre abre
        const recente = t0 && performance.now() - t0 < 4000;
        t0 = 0;
        if (recente && Math.hypot(e.clientX - x0, e.clientY - y0) > 6) return e.preventDefault();
        const itens = construir(e);
        if (!itens || !itens.length) return;
        e.preventDefault();
        abrirMenu(itens, e.clientX, e.clientY);
    });
}

/* ---------- janelas (texto, cor, detalhes) ---------- */

function janela(html, { largura = 380 } = {}) {
    return new Promise((resolver) => {
        const fundo = document.createElement('div');
        fundo.className = 'janela-fundo';
        fundo.innerHTML = `<form class="janela" style="max-width:${largura}px">${html}
            <div class="janela-acoes"><button type="button" class="botao botao-fantasma botao-pequeno" data-cancelar>Cancelar</button>
            <button class="botao botao-pequeno">OK</button></div></form>`;
        document.body.appendChild(fundo);
        const form = fundo.querySelector('form');
        const fechar = (v) => { fundo.remove(); resolver(v); };
        fundo.addEventListener('pointerdown', (e) => { if (e.target === fundo) fechar(null); });
        fundo.querySelector('[data-cancelar]').addEventListener('click', () => fechar(null));
        form.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(null); } });
        form.addEventListener('submit', (e) => { e.preventDefault(); fechar(form); });
        form._fechar = fechar;
        setTimeout(() => form.querySelector('input, textarea, select')?.focus(), 30);
        janela.ultima = form;
    });
}

export async function pedirTexto({ titulo = 'Nome', valor = '', rotulo = '', multilinha = false, max = 200 } = {}) {
    const campo = multilinha
        ? `<textarea name="v" maxlength="${max}" rows="4">${esc(valor)}</textarea>`
        : `<input name="v" maxlength="${max}" value="${esc(valor)}">`;
    const f = await janela(`<h3>${esc(titulo)}</h3><label class="lab-campo">${esc(rotulo)}${campo}</label>`);
    return f ? f.v.value.trim() : null;
}

export const PALETA = ['#e6e7eb', '#8fb3ff', '#4de2c5', '#7bd88f', '#ffd166', '#ffb547', '#ff8a5b', '#ff5d73', '#e879f9', '#a78bfa', '#94a3b8', '#3b3f4c'];

export async function pedirCor(valor = '#8fb3ff', titulo = 'Cor') {
    const amostras = PALETA.map((c) => `<button type="button" class="janela-amostra" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('');
    const p = janela(`<h3>${esc(titulo)}</h3><div class="janela-paleta">${amostras}</div>
        <label class="lab-campo">Personalizada <input type="color" name="v" value="${esc(valor)}"></label>`);
    const f = janela.ultima;
    f.querySelectorAll('.janela-amostra').forEach((b) => b.addEventListener('click', () => { f.v.value = b.dataset.c; f.requestSubmit(); }));
    const r = await p;
    return r ? r.v.value : null;
}

/** Edita título, nome, nota e campos livres (chave/valor) de um elemento. Devolve o objeto ou null. */
export async function pedirDetalhes({ titulo = 'Detalhes', nome = '', subtitulo = '', nota = '', campos = [] } = {}) {
    const linha = (c = {}) => `<div class="janela-par"><input name="k" placeholder="campo" maxlength="40" value="${esc(c.chave)}"><input name="val" placeholder="valor" maxlength="200" value="${esc(c.valor)}"><button type="button" class="janela-x" aria-label="Remover">×</button></div>`;
    const p = janela(`<h3>${esc(titulo)}</h3>
        <label class="lab-campo">${esc(alvo.rotuloNome || 'Nome')} <input name="nome" maxlength="80" value="${esc(nome)}"></label>
        <label class="lab-campo">Título / legenda <input name="sub" maxlength="120" value="${esc(subtitulo)}"></label>
        <label class="lab-campo">Anotações <textarea name="nota" maxlength="2000" rows="4">${esc(nota)}</textarea></label>
        <p class="pequeno mono">informações personalizadas</p><div class="janela-pares">${(campos.length ? campos : [{}]).map(linha).join('')}</div>
        <button type="button" class="botao botao-fantasma botao-pequeno" data-mais>+ campo</button>`, { largura: 440 });
    const f = janela.ultima;
    const pares = f.querySelector('.janela-pares');
    f.querySelector('[data-mais]').addEventListener('click', () => pares.insertAdjacentHTML('beforeend', linha()));
    pares.addEventListener('click', (e) => { if (e.target.matches('.janela-x')) e.target.parentElement.remove(); });
    const r = await p;
    if (!r) return null;
    const lista = [...pares.querySelectorAll('.janela-par')].map((d) => ({ chave: d.children[0].value.trim(), valor: d.children[1].value.trim() }))
        .filter((c) => c.chave || c.valor);
    return { nome: r.nome.value.trim(), subtitulo: r.sub.value.trim(), nota: r.nota.value.trim(), campos: lista };
}

/* ---------- balão de informações ---------- */

let ficha = null;
export function fecharFicha() { ficha?.remove(); ficha = null; }
/**
 * mostrarFicha(x, y, { titulo, subtitulo, linhas: [['Massa', '2 kg']], texto, html, acoes: [{rotulo, acao}] })
 * x/y em coordenadas da janela; o balão fica dentro do palco.
 */
export function mostrarFicha(x, y, { titulo = '', subtitulo = '', linhas = [], texto = '', html = '', acoes = [] } = {}) {
    fecharFicha();
    ficha = document.createElement('div');
    ficha.className = 'ficha-balao';
    ficha.innerHTML = `<button type="button" class="ficha-fechar" aria-label="Fechar">×</button>
        ${subtitulo ? `<p class="pequeno mono">${esc(subtitulo)}</p>` : ''}<h4>${esc(titulo)}</h4>
        ${linhas.length ? `<dl>${linhas.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
        ${texto ? `<p>${esc(texto)}</p>` : ''}${html}
        ${acoes.length ? `<div class="lab-linha">${acoes.map((a, i) => `<button type="button" class="botao botao-fantasma botao-pequeno" data-i="${i}">${esc(a.rotulo)}</button>`).join('')}</div>` : ''}`;
    document.body.appendChild(ficha);
    ficha.querySelector('.ficha-fechar').addEventListener('click', fecharFicha);
    ficha.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => acoes[b.dataset.i].acao()));
    // fica sempre num canto fixo (embaixo, à direita), longe do alvo, para não cobrir o que está sendo apontado
    ficha.style.position = 'fixed';
    ficha.style.left = 'auto'; ficha.style.top = 'auto';
    ficha.style.right = '16px'; ficha.style.bottom = '16px';
    ficha.style.maxWidth = 'min(320px, calc(100vw - 32px))';
    ficha.style.maxHeight = '45vh'; ficha.style.overflow = 'auto';
    return ficha;
}

/* ---------- projetos prontos: botão na barra do laboratório (modelos em js/lab/{area}-modelos.js) ---------- */

/**
 * {area}-modelos.js exporta MODELOS = [{ id, nome, texto, grupo?, dados }], em que dados é o mesmo objeto que o
 * obterDados() do laboratório devolve (ou uma função que o monta). Abrir um modelo cria um laboratório novo, sem título salvo.
 */
function montarProntos(lista, abrir, antes) {
    if (!lista.length || !antes || document.getElementById('lab-prontos')) return;
    if (!document.getElementById('lab-prontos-css')) {
        const st = document.createElement('style');
        st.id = 'lab-prontos-css';
        st.textContent = `
.lab-prontos-painel { position: fixed; z-index: 90; width: min(430px, calc(100vw - 16px)); overflow: auto; padding: 6px;
    background: var(--painel); border: 1px solid var(--linha-forte); border-radius: 10px; box-shadow: 0 14px 40px rgba(0, 0, 0, .45); font-size: .86rem; }
.lab-prontos-titulo { margin: 4px 8px 6px; color: var(--texto-2); font-size: .8rem; }
.lab-prontos-titulo strong { color: var(--texto); }
.lab-prontos-grupo { margin: 8px 10px 2px; color: var(--texto-3); font: .66rem var(--mono); letter-spacing: .08em; text-transform: uppercase; }
.lab-prontos-item { display: block; width: 100%; padding: 7px 10px; border: 0; border-radius: 6px; background: none; color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
.lab-prontos-item:is(:hover, :focus-visible) { background: var(--painel-2); outline: none; }
.lab-prontos-item strong { display: block; font-weight: 600; }
.lab-prontos-item small { display: block; color: var(--texto-2); font-size: .78rem; line-height: 1.4; }`;
        document.head.appendChild(st);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'lab-prontos';
    b.className = 'botao botao-fantasma botao-pequeno';
    b.textContent = 'Projetos prontos';
    b.title = 'Abrir um projeto pronto para modificar e salvar como seu';
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-expanded', 'false');
    antes.parentNode.insertBefore(b, antes);
    let painel = null;
    const fechar = () => { if (painel) { painel.remove(); painel = null; } b.setAttribute('aria-expanded', 'false'); };
    b.addEventListener('click', () => {
        if (painel) { fechar(); return; }
        painel = document.createElement('div');
        painel.className = 'lab-prontos-painel';
        painel.setAttribute('role', 'dialog');
        painel.setAttribute('aria-label', 'Projetos prontos');
        let html = '<p class="lab-prontos-titulo"><strong>Projetos prontos</strong> · abrem como um laboratório novo: modifique e salve como seu.</p>';
        let grupo = null;
        lista.forEach((m, i) => {
            if (m.grupo && m.grupo !== grupo) { grupo = m.grupo; html += `<p class="lab-prontos-grupo">${esc(grupo)}</p>`; }
            html += `<button type="button" class="lab-prontos-item" data-i="${i}"><strong>${esc(m.nome)}</strong>${m.texto ? `<small>${esc(m.texto)}</small>` : ''}</button>`;
        });
        painel.innerHTML = html;
        document.body.appendChild(painel);
        const r = b.getBoundingClientRect();
        painel.style.left = Math.max(8, Math.min(r.left, innerWidth - painel.offsetWidth - 8)) + 'px';
        painel.style.top = (r.bottom + 6) + 'px';
        painel.style.maxHeight = Math.max(200, innerHeight - r.bottom - 20) + 'px';
        b.setAttribute('aria-expanded', 'true');
        painel.addEventListener('click', (e) => {
            const it = e.target.closest('[data-i]');
            if (!it) return;
            const m = lista[+it.dataset.i];
            fechar();
            abrir(m);
        });
        painel.querySelector('.lab-prontos-item')?.focus({ preventScroll: true });
    });
    document.addEventListener('pointerdown', (e) => { if (painel && !painel.contains(e.target) && !b.contains(e.target)) fechar(); }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
}

/* ---------- projetos (laboratórios do usuário) ---------- */

export function iniciarLab({ obterDados, aplicarDados, limpar }) {
    const area = raiz.dataset.area;
    const nome = document.getElementById('lab-nome');
    const lista = document.getElementById('lab-lista');
    const bNovo = document.getElementById('lab-novo');
    const bSalvar = document.getElementById('lab-salvar');
    const bExcluir = document.getElementById('lab-excluir');
    const bMais = document.getElementById('lab-mais');
    let atual = null;
    let docVez = 0; // muda a cada Novo/abrir: salvamento atrasado do documento anterior não volta para ele
    let publico = null; // código do link público, se houver
    const chaveUltimo = 'lab-ultimo:' + location.pathname;
    let temImportacao = false;
    try { temImportacao = !!sessionStorage.getItem('artifice-importar'); } catch (e) { /* sem storage */ }

    const aplicar = (dados) => {
        limpar();
        try { aplicarDados(dados || {}); } catch (e) { console.error(e); aviso('Não consegui abrir tudo deste arquivo.', 'erro'); }
    };

    // projeto de outra pessoa (link público) ou projeto pedido pela URL (?projeto=ID)
    if (somenteLeitura) {
        const p = JSON.parse(document.getElementById('lab-projeto-json').textContent);
        setTimeout(() => { aplicar(p.dados); nome.value = p.titulo; }, 0);
        nome.readOnly = true;
        document.body.classList.add('lab-leitura');
        document.getElementById('lab-copiar')?.addEventListener('click', async () => {
            try {
                const r = await api(raiz.dataset.copiar, { method: 'POST', body: '{}' });
                location.href = r.url;
            } catch (e) { if (e.status === 401) location.href = raiz.dataset.entrar; else aviso(e.message, 'erro'); }
        });
        exportacao();
        return { somenteLeitura: true };
    }

    const definirAtual = (id, codigo = publico, trocou = false) => {
        if (trocou) docVez++;
        atual = id;
        publico = codigo;
        bExcluir.hidden = !id;
        lista.value = id ? String(id) : '';
        const u = new URL(location.href);
        if (id) { u.searchParams.set('projeto', id); u.searchParams.delete('novo'); } else { u.searchParams.delete('projeto'); u.searchParams.set('novo', '1'); }
        history.replaceState(null, '', u);
        // lembra o último arquivo aberto nesta mesa: ao voltar, ele reabre sozinho
        try { if (id) localStorage.setItem(chaveUltimo, String(id)); else localStorage.removeItem(chaveUltimo); } catch (e) { /* sem storage */ }
    };

    const recarregarLista = async () => {
        try {
            const itens = await api(raiz.dataset.listar);
            lista.innerHTML = '<option value="">Meus laboratórios…</option>';
            for (const p of itens) {
                const o = document.createElement('option');
                o.value = p.id;
                o.textContent = p.titulo + (p.publico ? ' · público' : '');
                lista.appendChild(o);
            }
            const todos = document.createElement('option');
            todos.value = '*';
            todos.textContent = '↗ Todos os laboratórios';
            lista.appendChild(todos);
            lista.value = atual ? String(atual) : '';
        } catch (e) { /* lista vazia */ }
    };

    // antes de trocar ou limpar, guarda o que mudou (salvar() lê os dados na hora, antes de esperar a resposta)
    const confirmarDescarte = () => { if (alterado && !somenteLeitura) salvar(true); return true; };

    const abrir = async (id) => {
        try {
            const p = await api(raiz.dataset.base + '/' + id);
            aplicar(p.dados);
            nome.value = p.titulo;
            definirAtual(p.id, p.codigo || null, true);
            alterado = false;
            return true;
        } catch (e) { aviso(e.message, 'erro'); return false; }
    };

    nome.addEventListener('input', marcarAlterado);

    bNovo.addEventListener('click', () => {
        if (!confirmarDescarte()) return;
        limpar();
        nome.value = '';
        definirAtual(null, null, true);
        alterado = false;
        nome.focus();
    });

    lista.addEventListener('change', async () => {
        const id = lista.value;
        if (id === '*') { location.href = raiz.dataset.todos; return; }
        if (!id) return;
        if (!confirmarDescarte()) { lista.value = atual ? String(atual) : ''; return; }
        if (await abrir(id)) aviso('Laboratório aberto.');
    });

    let salvandoAgora = false;
    const salvar = async (silencioso) => {
        silencioso = silencioso === true;
        if (salvandoAgora) return false;
        salvandoAgora = true; bSalvar.disabled = true;
        try {
            const novo = !atual;
            const meuDoc = docVez; // se o usuário trocar de documento durante o envio, não volta para este
            alterado = false;
            const r = await api(raiz.dataset.salvar, {
                method: 'POST',
                body: JSON.stringify({ id: atual, titulo: nomeProjeto(), dados: obterDados() }),
            });
            if (meuDoc !== docVez) { await recarregarLista(); return true; }
            if (document.activeElement !== nome) nome.value = r.titulo;
            definirAtual(r.id, r.codigo || publico);
            if (novo || !silencioso) await recarregarLista();
            if (!silencioso) aviso('Laboratório salvo.');
            return true;
        } catch (e) { alterado = true; if (!silencioso) aviso(e.message, 'erro'); return false; } finally { bSalvar.disabled = false; salvandoAgora = false; }
    };
    // salva sozinho na conta: 2 s depois da última mudança e ao sair da aba
    let ultimoToque = 0;
    for (const ev of ['pointerup', 'keyup', 'wheel', 'change']) document.addEventListener(ev, () => { ultimoToque = Date.now(); }, true);
    setInterval(() => { if (alterado && !somenteLeitura && Date.now() - ultimoToque > 2000) salvar(true); }, 1500);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && alterado && !somenteLeitura) salvar(true); });
    window.addEventListener('pagehide', () => {
        if (!alterado || somenteLeitura) return;
        try {
            const corpo = JSON.stringify({ id: atual, titulo: nomeProjeto(), dados: obterDados() });
            if (corpo.length < 60000) fetch(raiz.dataset.salvar, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.content || '' }, body: corpo });
        } catch (e) { /* nada a fazer */ }
    });
    bSalvar.addEventListener('click', () => salvar(false));
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); salvar(false); }
    });

    bExcluir.addEventListener('click', async () => {
        if (!atual || !confirm('Excluir este laboratório? Isso não pode ser desfeito.')) return;
        try {
            await api(raiz.dataset.base + '/' + atual, { method: 'DELETE' });
            limpar();
            nome.value = '';
            definirAtual(null, null);
            alterado = false;
            await recarregarLista();
            aviso('Laboratório excluído.');
        } catch (e) { aviso(e.message, 'erro'); }
    });

    // compartilhar: torna público (ou privado) e copia o link
    const compartilhar = async () => {
        if (!atual && !(await salvar())) return;
        try {
            const r = await api(raiz.dataset.base + '/' + atual + '/publico', { method: 'POST', body: JSON.stringify({ publico: !publico }) });
            publico = r.codigo;
            await recarregarLista();
            if (r.url) {
                try { await navigator.clipboard.writeText(r.url); } catch (e) { /* sem permissão */ }
                aviso('Link público copiado. Ele aparece na galeria.');
            } else aviso('O laboratório voltou a ser privado.');
        } catch (e) { aviso(e.message, 'erro'); }
    };

    const { exportar, importarArquivo } = exportacao();

    // projetos prontos (js/lab/{area}-modelos.js): abrem como um laboratório novo, para modificar e salvar como seu
    const abrirPronto = async (m) => {
        if (!confirmarDescarte()) return;
        try {
            const d = typeof m.dados === 'function' ? await m.dados() : m.dados;
            aplicar(JSON.parse(JSON.stringify(d)));
            nome.value = m.nome;
            definirAtual(null, null);
            marcarAlterado();
            aviso(`Projeto pronto aberto: ${m.nome}. Modifique e salve como seu.`);
        } catch (e) { console.error(e); aviso('Não consegui abrir este projeto pronto.', 'erro'); }
    };
    if (area !== 'engenharia') {
        import(new URL(`./${area}-modelos.js`, import.meta.url).href).then((mod) => {
            const prontos = Array.isArray(mod.MODELOS) ? mod.MODELOS : [];
            montarProntos(prontos, abrirPronto, bMais);
            // link direto: ?pronto=id
            const pedido = new URLSearchParams(location.search).get('pronto');
            const m = pedido && prontos.find((x) => x.id === pedido);
            if (m && !new URLSearchParams(location.search).get('projeto')) setTimeout(() => abrirPronto(m), 60);
        }).catch(() => { /* área sem projetos prontos */ });
    }

    // modo compacto: o painel abre por cima do palco pelo ☰
    const bPainel = document.getElementById('lab-bt-painel');
    bPainel?.addEventListener('click', () => {
        const aberto = document.documentElement.classList.toggle('lab-painel-aberto');
        bPainel.setAttribute('aria-expanded', String(aberto));
    });
    bMais?.addEventListener('click', () => {
        const r = bMais.getBoundingClientRect();
        const compacto = document.documentElement.classList.contains('lab-compacto');
        abrirMenu([
            ...(compacto && bNovo ? [
                { rotulo: 'Novo laboratório', acao: () => bNovo.click() },
                { rotulo: 'Renomear…', acao: () => { const n = prompt('Nome do laboratório:', nome.value || ''); if (n !== null) { nome.value = n.slice(0, 120); nome.dispatchEvent(new Event('input', { bubbles: true })); nome.dispatchEvent(new Event('change', { bubbles: true })); } } },
                bExcluir && !bExcluir.hidden ? { rotulo: 'Excluir este laboratório', acao: () => bExcluir.click() } : null,
                '-',
            ] : []),
            { rotulo: 'Exportar arquivo (.artifice.json)', acao: exportar },
            { rotulo: 'Importar arquivo…', acao: importarArquivo },
            '-',
            { rotulo: publico ? 'Tornar privado' : 'Compartilhar (link público)', acao: compartilhar },
            publico ? { rotulo: 'Ver página pública', acao: () => window.open(raiz.dataset.publica.replace('__', publico), '_blank') } : null,
            { rotulo: 'Galeria da comunidade', acao: () => { location.href = raiz.dataset.galeria; } },
            { rotulo: 'Todos os meus laboratórios', acao: () => { location.href = raiz.dataset.todos; } },
        ], r.left, r.bottom + 6);
    });

    window.addEventListener('beforeunload', (e) => { if (alterado) { e.preventDefault(); e.returnValue = ''; } });

    recarregarLista().then(() => {
        const q = new URLSearchParams(location.search);
        let pedido = q.get('projeto');
        if (!pedido && !q.has('novo') && !q.has('pronto')) {
            let ultimo = null;
            try { ultimo = localStorage.getItem(chaveUltimo); if (!temImportacao && ultimo && [...lista.options].some((o) => o.value === ultimo)) pedido = ultimo; } catch (e) { /* sem storage */ }
        }
        if (pedido) abrir(pedido);
    });

    // arquivo importado na página de laboratórios (fica guardado até o laboratório abrir)
    try {
        const pendente = sessionStorage.getItem('artifice-importar');
        if (pendente) {
            sessionStorage.removeItem('artifice-importar');
            const j = JSON.parse(pendente);
            if (j.area === area) setTimeout(() => { aplicar(j.dados); nome.value = j.titulo || ''; marcarAlterado(); aviso('Arquivo importado. Salve para guardar.'); }, 0);
        }
    } catch (e) { /* sem storage */ }

    return { somenteLeitura: false, salvar };

    function exportacao() {
        const exportar = () => {
            const pacote = { formato: 'artifice', versao: 1, area, titulo: nomeProjeto(), exportado_em: new Date().toISOString(), dados: obterDados() };
            const arq = nomeProjeto().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').toLowerCase().replace(/^-|-$/g, '') || 'laboratorio';
            baixar(arq + '.artifice.json', JSON.stringify(pacote, null, 2), 'application/json');
        };
        const lerArquivo = async (arquivo) => {
            if (arquivo.size > 1_500_000) return aviso('Arquivo grande demais (máx. 1,5 MB).', 'erro');
            try {
                const j = JSON.parse(await arquivo.text());
                const dados = j.formato === 'artifice' ? j.dados : j;
                if (j.formato === 'artifice' && j.area && j.area !== area) {
                    return aviso(`Este arquivo é do laboratório de ${j.area}. Abra-o por lá.`, 'erro');
                }
                if (!confirmarDescarte()) return;
                aplicar(dados);
                if (!somenteLeitura) { nome.value = j.titulo || arquivo.name.replace(/\.(artifice\.)?json$/, ''); definirAtual(null, null); marcarAlterado(); }
                aviso('Arquivo importado. Salve para guardar como um laboratório seu.');
            } catch (e) { aviso('Não é um arquivo do Artifice válido.', 'erro'); }
        };
        const importarArquivo = () => {
            const i = document.createElement('input');
            i.type = 'file';
            i.accept = '.json,application/json';
            i.onchange = () => i.files[0] && lerArquivo(i.files[0]);
            i.click();
        };
        // arrastar um .artifice.json para cima do laboratório
        if (!somenteLeitura) {
            raiz.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); raiz.classList.add('lab-soltando'); } });
            raiz.addEventListener('dragleave', (e) => { if (!raiz.contains(e.relatedTarget)) raiz.classList.remove('lab-soltando'); });
            raiz.addEventListener('drop', (e) => {
                const f = e.dataTransfer.files[0];
                raiz.classList.remove('lab-soltando');
                if (f && /\.json$/i.test(f.name)) { e.preventDefault(); lerArquivo(f); }
            });
        }
        document.getElementById('lab-exportar')?.addEventListener('click', exportar);
        return { exportar, importarArquivo };
    }
}

/* ---------- modo preencher (exercício: nomear partes e escrever dados, com nota) ---------- */

/** Texto comparável: minúsculas, sem acento, sem pontuação e sem artigos/preposições soltos. */
const SUBSCRITOS = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', '⁺': '+', '⁻': '-' };
export function normalizarResposta(s) {
    return String(s ?? '').replace(/[₀-₉⁺⁻]/g, (c) => SUBSCRITOS[c]) // fórmulas com subscrito (H₂O, SO₄²⁻) valem como dígitos
        .toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9%.,/+\-² ]+/g, ' ').replace(/\b(o|a|os|as|de|do|da|dos|das|e|um|uma)\b/g, ' ')
        .replace(/\s+/g, ' ').trim();
}
function distancia(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m || !n) return m || n;
    let ant = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
        const cur = [i];
        for (let j = 1; j <= n; j++) cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        ant = cur;
    }
    return ant[n];
}
/**
 * Nota de 0 a 1 de uma resposta contra a lista de respostas aceitas (sinônimos).
 * Ignora acento, maiúsculas e artigos; tolera erro pequeno de digitação (até ~15% das letras = acerto; até ~35% = meio ponto);
 * respostas numéricas comparam por valor (tolerância de 2%, ou a que vier em { tolerancia }).
 */
export function corrigirResposta(digitado, aceitos, { tolerancia = 0.02 } = {}) {
    const d = normalizarResposta(digitado);
    if (!d) return 0;
    let melhor = 0;
    for (const a of [].concat(aceitos)) {
        if (typeof a === 'number' || /^-?[\d.,]+$/.test(String(a).trim())) {
            const alvo = typeof a === 'number' ? a : parseFloat(String(a).replace(',', '.'));
            const v = parseFloat(d.replace(/[^\d,.\-]/g, '').replace(',', '.'));
            if (Number.isFinite(v) && Number.isFinite(alvo)) {
                const erro = Math.abs(v - alvo) / (Math.abs(alvo) || 1);
                melhor = Math.max(melhor, erro <= tolerancia ? 1 : erro <= tolerancia * 3 ? 0.5 : 0);
            }
            continue;
        }
        const n = normalizarResposta(a);
        if (!n) continue;
        if (d === n || (n.length >= 4 && (' ' + d + ' ').includes(' ' + n + ' '))) { melhor = 1; break; }
        const proporcao = distancia(d, n) / Math.max(d.length, n.length);
        melhor = Math.max(melhor, proporcao <= 0.15 ? 1 : proporcao <= 0.35 ? 0.5 : 0);
    }
    return melhor;
}

/**
 * Modo preencher: o laboratório mostra uma parte e a pessoa escreve o nome e os dados dela; no fim sai a porcentagem e o XP.
 *
 *   const pr = modoPreencher({
 *       titulo: 'Preencher o corpo',
 *       alvos: () => [{ id, nome: ['Fêmur', 'osso da coxa'], dica: 'osso', pergunta: 'Que osso é este?',
 *                       campos: [{ rotulo: 'Sistema', aceitos: ['esquelético'] }, { rotulo: 'Massa', aceitos: [2.5], unidade: 'kg', tolerancia: 0.05 }],
 *                       explicacao: 'texto curto mostrado depois de conferir' }],
 *       destacar: (alvo) => { ... foca/realça na cena ... },   // chamado ao mostrar cada pergunta
 *       limpar: () => { ... tira o realce ... },               // ao sair
 *       quantas: 10,                                           // perguntas por rodada (sorteadas)
 *   });
 *   pr.iniciar();             // abre uma rodada sorteada
 *   pr.perguntar(id);         // durante a rodada, pergunta sobre o alvo clicado na cena (devolve false se o modo não está ativo)
 *   pr.ativo(); pr.sair();
 * Opcional: alvo.corrigirNome(valor) e campo.corrigir(valor) → nota 0–1 (correção própria); campo.toleranciaAbs (ex.: pH ± 0,2);
 * alvo.rotuloNome troca o rótulo do campo principal (padrão "Nome"); aoConferir(alvo, nota, pulou) roda depois de cada conferência.
 * O nome vale 60% da nota de cada item e os campos dividem os outros 40% (sem campos, o nome vale 100%).
 * Enquanto a pessoa digita, cada campo certo fica verde (✓) e, com tudo certo, confere sozinho; o topo mostra a % parcial.
 * O XP vai para a trilha da área (POST data-preencher do #lab; limite diário no servidor).
 */
export function modoPreencher({ titulo = 'Modo preencher', alvos, destacar = () => {}, limpar = () => {}, quantas = 10, aoConferir = null } = {}) {
    let fila = [], atual = null, feitos = [], caixa = null, aberto = false, conferido = false, autoConferir = null;
    const lista = () => ((typeof alvos === 'function' ? alvos() : alvos) || []);

    const fechar = () => { caixa?.remove(); caixa = null; aberto = false; atual = null; try { limpar(); } catch (e) { /* */ } };

    function montar() {
        caixa?.remove();
        caixa = document.createElement('div');
        caixa.className = 'preencher';
        (document.getElementById('palco') || document.body).appendChild(caixa);
    }

    // corrigir(valor) próprio (no alvo ou no campo) substitui a correção padrão; toleranciaAbs compara números por diferença absoluta
    const nota1 = (valor, aceitos, o = {}) => {
        if (typeof o.corrigir === 'function') return Math.max(0, Math.min(1, +o.corrigir(valor) || 0));
        if (o.toleranciaAbs != null) {
            const v = parseFloat(String(valor).replace(',', '.').replace(/[^\d.\-]/g, ''));
            if (!Number.isFinite(v)) return 0;
            const e = Math.min(...[].concat(aceitos).map((a) => Math.abs(v - parseFloat(String(a).replace(',', '.')))));
            return e <= o.toleranciaAbs ? 1 : e <= o.toleranciaAbs * 2 ? 0.5 : 0;
        }
        return corrigirResposta(valor, aceitos, o);
    };
    /** Correção na hora: enquanto a pessoa digita, cada campo certo fica verde com ✓; com tudo certo, confere sozinho. */
    function aoDigitar() {
        if (!caixa || !atual || conferido) return;
        const f = caixa.querySelector('form');
        const itens = [{ el: f.nome, nota: nota1(f.nome.value, [].concat(atual.nome), { corrigir: atual.corrigirNome }) }]
            .concat((atual.campos || []).map((c, i) => ({ el: f['c' + i], nota: f['c' + i].value.trim() ? nota1(f['c' + i].value, c.aceitos, c) : 0 })));
        itens.forEach(({ el, nota }) => { el.closest('.lab-campo')?.classList.toggle('certo-agora', nota >= 1); });
        clearTimeout(autoConferir);
        if (itens.every((x) => x.nota >= 1)) autoConferir = setTimeout(() => conferir(false), 550);
    }
    /** Placar parcial no topo: média das respostas até agora. */
    const parcial = () => (feitos.length ? ` · ${Math.round(100 * feitos.reduce((s, x) => s + x.nota, 0) / feitos.length)}% até agora` : '');

    function mostrar(alvo) {
        atual = alvo;
        conferido = false;
        clearTimeout(autoConferir);
        try { destacar(alvo); } catch (e) { console.error(e); }
        const n = feitos.length + 1, total = feitos.length + fila.length + 1;
        caixa.innerHTML = `<div class="preencher-topo"><strong>${esc(titulo)}</strong><span class="mono pequeno">${n} de ${total}${parcial()}</span>
            <button type="button" class="preencher-x" aria-label="Sair do modo preencher">×</button></div>
            <form class="preencher-form">
              <p class="pequeno">${esc(alvo.pergunta || 'Que parte é esta?')}${alvo.dica ? ` <span class="acento">(${esc(alvo.dica)})</span>` : ''}</p>
              <label class="lab-campo">${esc(alvo.rotuloNome || 'Nome')} <input name="nome" autocomplete="off" required></label>
              ${(alvo.campos || []).map((c, i) => `<label class="lab-campo">${esc(c.rotulo)}${c.unidade ? ` <span class="pequeno">(${esc(c.unidade)})</span>` : ''}<input name="c${i}" autocomplete="off"></label>`).join('')}
              <div class="lab-linha"><button class="botao botao-pequeno">Conferir</button><button type="button" class="botao botao-fantasma botao-pequeno" data-pular>Pular</button></div>
            </form><div class="preencher-retorno" aria-live="polite"></div>`;
        caixa.querySelector('.preencher-x').onclick = () => (feitos.length ? resumo() : fechar());
        caixa.querySelector('[data-pular]').onclick = () => conferir(true);
        caixa.querySelector('form').onsubmit = (e) => { e.preventDefault(); conferir(false); };
        caixa.querySelector('form').addEventListener('input', aoDigitar);
        setTimeout(() => caixa?.querySelector('input')?.focus(), 30);
    }

    function conferir(pulou) {
        if (conferido) return;
        conferido = true;
        clearTimeout(autoConferir);
        const f = caixa.querySelector('form');
        const nomes = [].concat(atual.nome);
        const notaNome = pulou ? 0 : nota1(f.nome.value, nomes, { corrigir: atual.corrigirNome });
        const campos = (atual.campos || []).map((c, i) => ({ c, nota: pulou ? 0 : nota1(f['c' + i].value, c.aceitos, c) }));
        const nota = campos.length ? notaNome * 0.6 + 0.4 * campos.reduce((s, x) => s + x.nota, 0) / campos.length : notaNome;
        feitos.push({ alvo: atual, nota });
        try { aoConferir?.(atual, nota, pulou); } catch (e) { console.error(e); }
        window.artificeSom?.[nota >= 0.75 ? 'acerto' : 'erro']?.();
        const marca = (v) => (v >= 1 ? '✓' : v > 0 ? '≈' : '✗');
        f.querySelectorAll('input, button').forEach((el) => { el.disabled = true; });
        caixa.querySelector('.preencher-retorno').innerHTML = `
            <p class="preencher-nota ${nota >= 0.75 ? 'bom' : nota > 0 ? 'meio' : 'ruim'}">${Math.round(nota * 100)}%</p>
            <ul>
              <li>${marca(notaNome)} ${esc(atual.rotuloNome || 'Nome')}: <strong>${esc(nomes[0])}</strong>${nomes.length > 1 ? ` <span class="pequeno">(também vale: ${esc(nomes.slice(1, 3).join(', '))})</span>` : ''}</li>
              ${campos.map((x) => `<li>${marca(x.nota)} ${esc(x.c.rotulo)}: <strong>${esc(String([].concat(x.c.aceitos)[0]))}${x.c.unidade ? ' ' + esc(x.c.unidade) : ''}</strong></li>`).join('')}
            </ul>
            ${atual.explicacao ? `<p class="pequeno">${esc(atual.explicacao)}</p>` : ''}
            <button type="button" class="botao botao-pequeno" data-seguir>${fila.length ? 'Próxima' : 'Ver resultado'}</button>`;
        const seguir = caixa.querySelector('[data-seguir]');
        seguir.onclick = () => (fila.length ? mostrar(fila.shift()) : resumo());
        seguir.focus();
    }

    async function resumo() {
        const media = feitos.reduce((s, x) => s + x.nota, 0) / (feitos.length || 1);
        const pct = Math.round(media * 100);
        window.artificeSom?.fim?.(pct >= 90);
        atual = null;
        caixa.innerHTML = `<div class="preencher-topo"><strong>Resultado · ${esc(titulo)}</strong><button type="button" class="preencher-x" aria-label="Fechar">×</button></div>
            <p class="preencher-nota ${pct >= 75 ? 'bom' : pct >= 40 ? 'meio' : 'ruim'}">${pct}% de acerto</p>
            <ul class="preencher-lista">${feitos.map((x) => `<li><span>${esc([].concat(x.alvo.nome)[0])}</span><span class="mono">${Math.round(x.nota * 100)}%</span></li>`).join('')}</ul>
            <p class="pequeno" data-xp>Registrando XP…</p>
            <div class="lab-linha"><button type="button" class="botao botao-pequeno" data-de-novo>Nova rodada</button><button type="button" class="botao botao-fantasma botao-pequeno" data-sair>Sair</button></div>`;
        caixa.querySelector('.preencher-x').onclick = fechar;
        caixa.querySelector('[data-sair]').onclick = fechar;
        caixa.querySelector('[data-de-novo]').onclick = () => iniciar();
        const xpEl = caixa.querySelector('[data-xp]');
        if (somenteLeitura || !raiz?.dataset.preencher) { xpEl.textContent = 'Entre na sua conta para ganhar XP com o modo preencher.'; return; }
        try {
            const r = await api(raiz.dataset.preencher, { method: 'POST', body: JSON.stringify({ itens: feitos.length, acerto: media }) });
            xpEl.textContent = r.xp > 0 ? `+${r.xp} XP na trilha${r.limite ? ' (chegou ao limite de XP do modo preencher de hoje)' : ''}` : 'Você já ganhou todo o XP do modo preencher de hoje nesta área. Continue praticando!';
        } catch (e) { xpEl.textContent = 'Não consegui registrar o XP agora.'; }
    }

    function iniciar() {
        const todos = lista();
        if (!todos.length) { aviso('Não há nada para preencher aqui ainda.', 'erro'); return; }
        fila = [...todos].sort(() => Math.random() - 0.5).slice(0, quantas);
        feitos = [];
        aberto = true;
        montar();
        mostrar(fila.shift());
    }

    function perguntar(id) {
        if (!aberto || !caixa) return false;
        const a = lista().find((x) => x.id === id);
        if (!a) return false;
        if (atual && atual.id === a.id) return true;
        if (atual && !conferido) fila.unshift(atual); // trocou no meio: a anterior volta para a fila
        fila = fila.filter((x) => x.id !== a.id);
        mostrar(a);
        return true;
    }

    return { iniciar, perguntar, ativo: () => aberto, sair: fechar };
}
