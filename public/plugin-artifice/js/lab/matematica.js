/*
 * Laboratório de Matemática: plano cartesiano com várias funções, parâmetros deslizantes, raízes, interseções,
 * extremos, derivada, área sob a curva (integral numérica), calculadora, exemplos, treino e conteúdo.
 * Estado salvo: { funcoes: [{ texto, cor, visivel }], params: {a..k}, vista: {cx, cy, escala}, opcoes: {...}, area: [a, b] }
 */
import { iniciarLab, aviso, marcarAlterado, somenteLeitura, PALETA } from 'lab-comum';
import { compilar, calcular, fmt, PARAMETROS } from './matematica-expr.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CORES = ['#60a5fa', '#ff5d73', '#4de2c5', '#ffb547', '#a78bfa', '#7bd88f', '#e879f9'];

const MODELOS = [
    { nome: 'Reta y = ax + b', funcoes: ['a*x + b'], params: { a: 2, b: 1 } },
    { nome: 'Parábola', funcoes: ['a*x^2 + b*x + c'], params: { a: 1, b: -2, c: -3 } },
    { nome: 'Seno e cosseno', funcoes: ['a*sin(b*x)', 'a*cos(b*x)'], params: { a: 1, b: 1 } },
    { nome: 'Exponencial e log', funcoes: ['e^x', 'ln(x)', 'x'], params: {} },
    { nome: 'Interseção de retas', funcoes: ['2x - 1', '-x + 5'], params: {} },
    { nome: 'Cúbica e extremos', funcoes: ['x^3 - 3x'], params: {}, derivada: true },
    { nome: 'Área sob x²', funcoes: ['x^2'], params: {}, area: [0, 2] },
    { nome: 'Módulo e raiz', funcoes: ['abs(x - a)', 'sqrt(x)'], params: { a: 1 } },
];

const TOPICOS = [
    { t: 'Função afim (1º grau)', p: 'f(x) = ax + b. O a é a inclinação (quanto y sobe quando x anda 1); o b é onde a reta corta o eixo y. Raiz: x = −b/a.', f: ['a > 0: crescente; a < 0: decrescente', 'Raiz: x = −b / a'] },
    { t: 'Função quadrática (2º grau)', p: 'f(x) = ax² + bx + c desenha uma parábola. O sinal de a diz se a boca é para cima ou para baixo.', f: ['Δ = b² − 4ac', 'x = (−b ± √Δ) / 2a', 'Vértice: xv = −b/2a, yv = −Δ/4a'] },
    { t: 'Trigonometria', p: 'Em a·sin(bx), a é a amplitude e o período é 2π/b. Seno e cosseno variam entre −a e a.', f: ['sin² x + cos² x = 1', 'tan x = sin x / cos x', 'Período = 2π / |b|'] },
    { t: 'Exponencial e logaritmo', p: 'eˣ e ln x são inversas: o gráfico de uma é o da outra espelhado na reta y = x.', f: ['ln(a·b) = ln a + ln b', 'log_b a = ln a / ln b', 'e ≈ 2,71828'] },
    { t: 'Derivada', p: 'A derivada é a inclinação da reta tangente. Onde ela é zero, a função tem máximo, mínimo ou ponto de sela.', f: ['(xⁿ)\' = n·xⁿ⁻¹', '(sin x)\' = cos x', '(eˣ)\' = eˣ', '(f·g)\' = f\'g + fg\''] },
    { t: 'Integral', p: 'A integral definida de a até b é a área com sinal entre a curva e o eixo x (abaixo do eixo conta negativo).', f: ['∫ xⁿ dx = xⁿ⁺¹/(n+1) + C', '∫ₐᵇ f = F(b) − F(a)'] },
    { t: 'Porcentagem e proporção', p: 'p% de N = p/100 · N. Na regra de três, o produto dos meios é igual ao dos extremos.', f: ['Aumento de p%: N·(1 + p/100)', 'Desconto de p%: N·(1 − p/100)'] },
    { t: 'MDC, MMC e fatorial', p: 'Use mdc(a,b), mmc(a,b) e n! na calculadora.', f: ['mdc · mmc = a · b', 'n! = 1·2·…·n'] },
];

/* ---------------- estado ---------------- */
let est = vazio();
let compiladas = [];
let animando = null;
function vazio() {
    return { funcoes: [{ texto: 'x^2 - 4', cor: CORES[0], visivel: true }], params: {}, vista: { cx: 0, cy: 0, escala: 50 },
        opcoes: { derivada: false, pontos: true, grade: true, area: false }, area: [0, 2] };
}

/* ---------------- canvas ---------------- */
const tela = $('mt-tela');
const ctx = tela.getContext('2d');
let W = 0, H = 0, dpr = 1, pedido = false;
function medir() {
    const r = tela.getBoundingClientRect(); dpr = window.devicePixelRatio || 1;
    W = r.width; H = r.height; tela.width = Math.max(1, W * dpr); tela.height = Math.max(1, H * dpr);
    desenhar();
}
new ResizeObserver(medir).observe(tela);
const px = (x) => W / 2 + (x - est.vista.cx) * est.vista.escala;
const py = (y) => H / 2 - (y - est.vista.cy) * est.vista.escala;
const mx = (sx) => est.vista.cx + (sx - W / 2) / est.vista.escala;
const my = (sy) => est.vista.cy - (sy - H / 2) / est.vista.escala;
const cssVar = (n, d) => getComputedStyle(document.body).getPropertyValue(n).trim() || d;

function passoGrade() {
    const alvo = 80 / est.vista.escala; const p10 = Math.pow(10, Math.floor(Math.log10(alvo)));
    for (const m of [1, 2, 5, 10]) if (m * p10 >= alvo) return m * p10;
    return 10 * p10;
}

function desenhar() { if (!pedido) { pedido = true; requestAnimationFrame(() => { pedido = false; pintar(); }); } }

function avaliador(i) {
    const c = compiladas[i]; if (!c?.f) return null;
    const v = { ...est.params };
    return (x) => { v.x = x; const y = c.f(v); return Number.isFinite(y) ? y : NaN; };
}

function pintar() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const linha = cssVar('--linha', '#2a2d36'), texto2 = cssVar('--texto-2', '#9aa0aa');
    const passo = passoGrade();
    const x0 = mx(0), x1 = mx(W), y0 = my(H), y1 = my(0);
    ctx.font = '11px ui-monospace, monospace'; ctx.fillStyle = texto2;
    if (est.opcoes.grade) {
        ctx.strokeStyle = linha; ctx.lineWidth = 1; ctx.beginPath();
        for (let x = Math.ceil(x0 / passo) * passo; x <= x1; x += passo) { ctx.moveTo(px(x), 0); ctx.lineTo(px(x), H); }
        for (let y = Math.ceil(y0 / passo) * passo; y <= y1; y += passo) { ctx.moveTo(0, py(y)); ctx.lineTo(W, py(y)); }
        ctx.globalAlpha = .55; ctx.stroke(); ctx.globalAlpha = 1;
    }
    // eixos
    ctx.strokeStyle = texto2; ctx.lineWidth = 1.4; ctx.beginPath();
    ctx.moveTo(0, py(0)); ctx.lineTo(W, py(0)); ctx.moveTo(px(0), 0); ctx.lineTo(px(0), H); ctx.stroke();
    const ey = Math.min(H - 4, Math.max(12, py(0) + 14)), ex = Math.min(W - 30, Math.max(4, px(0) + 4));
    for (let x = Math.ceil(x0 / passo) * passo; x <= x1; x += passo) if (Math.abs(x) > passo / 2) ctx.fillText(fmt(x, 6), px(x) + 2, ey);
    for (let y = Math.ceil(y0 / passo) * passo; y <= y1; y += passo) if (Math.abs(y) > passo / 2) ctx.fillText(fmt(y, 6), ex, py(y) - 2);

    // área
    const f0 = avaliador(0);
    if (est.opcoes.area && f0 && est.funcoes[0]?.visivel) {
        const [a, b] = est.area; ctx.fillStyle = est.funcoes[0].cor; ctx.globalAlpha = .22; ctx.beginPath();
        ctx.moveTo(px(a), py(0));
        const n = 200; for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; const y = f0(x); ctx.lineTo(px(x), py(Number.isFinite(y) ? y : 0)); }
        ctx.lineTo(px(b), py(0)); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    }

    est.funcoes.forEach((fn, i) => { const f = avaliador(i); if (f && fn.visivel) curva(f, fn.cor, 2.2); });
    if (est.opcoes.derivada && f0) curva((x) => derivada(f0, x), est.funcoes[0].cor, 1.6, [6, 5]);
    if (est.opcoes.pontos) for (const p of pontosNotaveis()) marcar(p);
    if (hover) mostrarHover();
}

function curva(f, cor, larg, tracejado = []) {
    ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.setLineDash(tracejado); ctx.beginPath();
    let antes = null;
    for (let s = 0; s <= W; s += 1) {
        const y = f(mx(s)); const sy = py(y);
        if (!Number.isFinite(y) || Math.abs(sy) > 1e5 || (antes !== null && Math.abs(sy - antes) > H * 1.5)) { antes = null; continue; }
        if (antes === null) ctx.moveTo(s, sy); else ctx.lineTo(s, sy);
        antes = sy;
    }
    ctx.stroke(); ctx.setLineDash([]);
}

function marcar(p) {
    ctx.fillStyle = p.cor; ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = cssVar('--texto', '#e6e7eb'); ctx.font = '11px ui-monospace, monospace';
    ctx.fillText('(' + fmt(p.x, 4) + '; ' + fmt(p.y, 4) + ')', px(p.x) + 7, py(p.y) - 7);
}

/* ---------------- análise numérica ---------------- */
function derivada(f, x) { const h = 1e-5 * Math.max(1, Math.abs(x)); return (f(x + h) - f(x - h)) / (2 * h); }
function bissecao(g, a, b) {
    let ga = g(a);
    for (let i = 0; i < 60; i++) { const m = (a + b) / 2, gm = g(m); if (!Number.isFinite(gm)) return null; if (Math.sign(gm) === Math.sign(ga)) { a = m; ga = gm; } else b = m; }
    return (a + b) / 2;
}
function zeros(g, a, b, n = 600) {
    const r = []; let xa = a, ga = g(a);
    for (let i = 1; i <= n; i++) {
        const xb = a + (b - a) * i / n, gb = g(xb);
        if (Number.isFinite(ga) && Number.isFinite(gb)) {
            if (ga === 0) r.push(xa);
            else if (Math.sign(ga) !== Math.sign(gb) && gb !== 0) { const z = bissecao(g, xa, xb); if (z !== null && Math.abs(g(z)) < 1e-6 * Math.max(1, Math.abs(ga) + Math.abs(gb))) r.push(z); }
        }
        xa = xb; ga = gb;
    }
    return r;
}
function simpson(f, a, b, n = 1000) {
    if (a === b) return 0; let s = f(a) + f(b); const h = (b - a) / n;
    for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
    return s * h / 3;
}

function pontosNotaveis() {
    const a = mx(0), b = mx(W), lista = [];
    est.funcoes.forEach((fn, i) => {
        const f = avaliador(i); if (!f || !fn.visivel) return;
        for (const x of zeros(f, a, b)) lista.push({ x, y: 0, cor: fn.cor, tipo: 'raiz', i });
        for (const x of zeros((t) => derivada(f, t), a, b, 300)) {
            const d2 = derivada((t) => derivada(f, t), x);
            if (Math.abs(d2) > 1e-4) lista.push({ x, y: f(x), cor: fn.cor, tipo: d2 > 0 ? 'mínimo' : 'máximo', i });
        }
        for (let j = i + 1; j < est.funcoes.length; j++) {
            const g = avaliador(j); if (!g || !est.funcoes[j].visivel) continue;
            for (const x of zeros((t) => f(t) - g(t), a, b)) lista.push({ x, y: f(x), cor: '#e6e7eb', tipo: 'interseção', i, j });
        }
    });
    return lista.slice(0, 40);
}

function analisar() {
    const ul = $('mt-analise'); const itens = [];
    const f0 = avaliador(0);
    if (f0) {
        const pontos = pontosNotaveis();
        const nome = (i) => 'f' + (i + 1);
        for (const p of pontos) {
            if (p.tipo === 'raiz') itens.push(`Raiz de ${nome(p.i)}: x = ${fmt(p.x, 6)}`);
            else if (p.tipo === 'interseção') itens.push(`${nome(p.i)} ∩ ${nome(p.j)}: (${fmt(p.x, 6)}; ${fmt(p.y, 6)})`);
            else itens.push(`${p.tipo[0].toUpperCase() + p.tipo.slice(1)} de ${nome(p.i)}: (${fmt(p.x, 6)}; ${fmt(p.y, 6)})`);
        }
        itens.push(`f1(0) = ${fmt(f0(0), 6)} (corta o eixo y)`);
        const q = quadratica(est.funcoes[0].texto);
        if (q) itens.push(`Δ = b² − 4ac = ${fmt(q.delta, 6)} → ${q.delta > 0 ? 'duas raízes reais' : q.delta === 0 ? 'uma raiz real' : 'nenhuma raiz real'}`);
        if (est.opcoes.area) {
            const [a, b] = est.area;
            itens.push(`∫ de ${fmt(a)} a ${fmt(b)} de f1 dx ≈ ${fmt(simpson(f0, a, b), 6)}`);
        }
    }
    ul.innerHTML = itens.length ? itens.map((t) => `<li>${esc(t)}</li>`).join('') : '<li class="nota">Escreva uma função para ver a análise.</li>';
}

// detecta a·x² + b·x + c numericamente (f(x) é exatamente quadrática nos pontos de teste)
function quadratica() {
    const f = avaliador(0); if (!f) return null;
    const c = f(0), s = f(1), m = f(-1); const a = (s + m) / 2 - c, b = (s - m) / 2;
    if (!Number.isFinite(a) || Math.abs(a) < 1e-9) return null;
    for (const x of [2, -3, 0.5, 7]) if (Math.abs(f(x) - (a * x * x + b * x + c)) > 1e-6 * (1 + Math.abs(f(x)))) return null;
    return { a, b, c, delta: b * b - 4 * a * c };
}

/* ---------------- painel: funções e parâmetros ---------------- */
function recompilar() {
    compiladas = est.funcoes.map((fn) => { try { return compilar(fn.texto); } catch (e) { return { erro: e.message }; } });
    const usados = new Set(); compiladas.forEach((c) => c.variaveis?.forEach((v) => PARAMETROS.includes(v) && usados.add(v)));
    for (const p of usados) if (!(p in est.params)) est.params[p] = 1;
    montarParams(usados);
}

function montarFuncoes() {
    const box = $('mt-funcoes'); box.innerHTML = '';
    est.funcoes.forEach((fn, i) => {
        const d = document.createElement('div'); d.className = 'mt-funcao';
        d.innerHTML = `<i style="background:${esc(fn.cor)};opacity:${fn.visivel ? 1 : .3}" title="Mostrar/esconder"></i>
            <input type="text" value="${esc(fn.texto)}" aria-label="Função ${i + 1}" placeholder="f${i + 1}(x) =" spellcheck="false" ${somenteLeitura ? 'readonly' : ''}>
            <button type="button" title="Trocar cor">◐</button><button type="button" title="Remover">✕</button>`;
        const [bola, inp, bCor, bDel] = [d.querySelector('i'), d.querySelector('input'), ...d.querySelectorAll('button')];
        const erro = () => { const c = compiladas[i]; inp.classList.toggle('erro', !!c?.erro); inp.title = c?.erro || ''; };
        erro();
        inp.addEventListener('input', () => { fn.texto = inp.value; recompilar(); erro(); marcarAlterado(); atualizar(false); });
        bola.addEventListener('click', () => { fn.visivel = !fn.visivel; bola.style.opacity = fn.visivel ? 1 : .3; marcarAlterado(); atualizar(false); });
        bCor.addEventListener('click', () => { const t = [...CORES, ...PALETA]; fn.cor = t[(t.indexOf(fn.cor) + 1) % t.length]; bola.style.background = fn.cor; marcarAlterado(); atualizar(false); });
        bDel.addEventListener('click', () => { est.funcoes.splice(i, 1); recompilar(); montarFuncoes(); marcarAlterado(); atualizar(false); });
        box.appendChild(d);
    });
}

function montarParams(usados) {
    const box = $('mt-params');
    const lista = PARAMETROS.filter((p) => usados.has(p));
    if (box.dataset.lista === lista.join()) return;
    box.dataset.lista = lista.join();
    if (!lista.length) { box.innerHTML = '<p class="nota">Use a, b, c, d ou k numa função.</p>'; return; }
    box.innerHTML = '';
    for (const p of lista) {
        const d = document.createElement('label'); d.className = 'mt-param';
        d.innerHTML = `<b class="mono">${p}</b><input type="range" min="-10" max="10" step="0.1" value="${est.params[p]}" data-p="${p}"><input type="number" step="0.1" value="${est.params[p]}" data-n="${p}">`;
        const [r, n] = d.querySelectorAll('input');
        const set = (v) => { est.params[p] = Number(v) || 0; r.value = n.value = est.params[p]; marcarAlterado(); atualizar(false); };
        r.addEventListener('input', () => set(r.value)); n.addEventListener('change', () => set(n.value));
        box.appendChild(d);
    }
}
function sincronizarParams() {
    document.querySelectorAll('#mt-params [data-p]').forEach((r) => { r.value = est.params[r.dataset.p]; });
    document.querySelectorAll('#mt-params [data-n]').forEach((r) => { r.value = est.params[r.dataset.n]; });
}

let tAnalise = 0;
function atualizar(recriar = true) {
    if (recriar) { recompilar(); montarFuncoes(); }
    $('mt-derivada').checked = est.opcoes.derivada; $('mt-pontos').checked = est.opcoes.pontos;
    $('mt-grade').checked = est.opcoes.grade; $('mt-mostrar-area').checked = est.opcoes.area;
    $('mt-area-a').value = est.area[0]; $('mt-area-b').value = est.area[1];
    desenhar();
    clearTimeout(tAnalise); tAnalise = setTimeout(analisar, 120);
}

$('mt-nova').addEventListener('click', () => {
    if (est.funcoes.length >= 8) return aviso('Até 8 funções por plano.', 'erro');
    est.funcoes.push({ texto: '', cor: CORES[est.funcoes.length % CORES.length], visivel: true });
    atualizar(); marcarAlterado();
    $('mt-funcoes').querySelector('.mt-funcao:last-child input')?.focus();
});
for (const [id, k] of [['mt-derivada', 'derivada'], ['mt-pontos', 'pontos'], ['mt-grade', 'grade'], ['mt-mostrar-area', 'area']]) {
    $(id).addEventListener('change', (e) => { est.opcoes[k] = e.target.checked; marcarAlterado(); atualizar(false); });
}
for (const [id, i] of [['mt-area-a', 0], ['mt-area-b', 1]]) {
    $(id).addEventListener('change', (e) => { est.area[i] = Number(e.target.value) || 0; est.opcoes.area = true; marcarAlterado(); atualizar(false); });
}

/* ---------------- navegação ---------------- */
function zoom(fator, sx = W / 2, sy = H / 2) {
    const ax = mx(sx), ay = my(sy);
    est.vista.escala = Math.min(5000, Math.max(0.5, est.vista.escala * fator));
    est.vista.cx = ax - (sx - W / 2) / est.vista.escala; est.vista.cy = ay + (sy - H / 2) / est.vista.escala;
    atualizar(false);
}
$('mt-mais').addEventListener('click', () => zoom(1.25));
$('mt-menos').addEventListener('click', () => zoom(0.8));
$('mt-centro').addEventListener('click', () => { est.vista = { cx: 0, cy: 0, escala: 50 }; atualizar(false); });
tela.addEventListener('wheel', (e) => { e.preventDefault(); const r = tela.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
let arrasto = null, hover = null;
tela.addEventListener('pointerdown', (e) => { arrasto = { x: e.clientX, y: e.clientY, cx: est.vista.cx, cy: est.vista.cy }; tela.setPointerCapture(e.pointerId); tela.classList.add('arrastando'); });
tela.addEventListener('pointermove', (e) => {
    const r = tela.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    if (arrasto) {
        est.vista.cx = arrasto.cx - (e.clientX - arrasto.x) / est.vista.escala;
        est.vista.cy = arrasto.cy + (e.clientY - arrasto.y) / est.vista.escala;
        desenhar();
    }
    hover = { sx, sy }; $('mt-cursor').textContent = `x = ${fmt(mx(sx), 5)} · y = ${fmt(my(sy), 5)}`; desenhar();
});
const soltar = () => { if (arrasto) { arrasto = null; tela.classList.remove('arrastando'); atualizar(false); } };
tela.addEventListener('pointerup', soltar); tela.addEventListener('pointercancel', soltar);
tela.addEventListener('pointerleave', () => { hover = null; desenhar(); });

function mostrarHover() {
    // ponto da função mais próxima do cursor
    const x = mx(hover.sx); let melhor = null;
    est.funcoes.forEach((fn, i) => { const f = avaliador(i); if (!f || !fn.visivel) return; const y = f(x); if (!Number.isFinite(y)) return; const d = Math.abs(py(y) - hover.sy); if (d < 30 && (!melhor || d < melhor.d)) melhor = { d, y, cor: fn.cor, i }; });
    if (!melhor) return;
    ctx.strokeStyle = melhor.cor; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px(x), py(melhor.y), 5, 0, Math.PI * 2); ctx.stroke();
    const f = avaliador(melhor.i), m = derivada(f, x);
    ctx.fillStyle = cssVar('--texto', '#e6e7eb'); ctx.font = '11px ui-monospace, monospace';
    ctx.fillText(`f${melhor.i + 1}(${fmt(x, 4)}) = ${fmt(melhor.y, 5)} · inclinação ${fmt(m, 4)}`, px(x) + 9, py(melhor.y) + 16);
    // reta tangente
    ctx.setLineDash([3, 4]); ctx.globalAlpha = .6; ctx.beginPath();
    const xa = x - 200 / est.vista.escala, xb = x + 200 / est.vista.escala;
    ctx.moveTo(px(xa), py(melhor.y + m * (xa - x))); ctx.lineTo(px(xb), py(melhor.y + m * (xb - x))); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
}

$('mt-animar').addEventListener('click', () => {
    if (animando) { cancelAnimationFrame(animando); animando = null; $('mt-animar').textContent = '▶ Animar a'; return; }
    if (!('a' in est.params)) return aviso('Use a letra a numa função para animar.', 'erro');
    $('mt-animar').textContent = '⏸ Parar'; const t0 = performance.now();
    const passo = (t) => { est.params.a = Math.round(Math.sin((t - t0) / 1500) * 50) / 10; sincronizarParams(); atualizar(false); animando = requestAnimationFrame(passo); };
    animando = requestAnimationFrame(passo);
});

/* ---------------- calculadora ---------------- */
const hist = [];
const calc = $('mt-calc');
function rodarCalc(guardar) {
    const t = calc.value.trim(); const out = $('mt-calc-res');
    if (!t) { out.textContent = ''; return; }
    try {
        const c = compilar(t);
        if (c.variaveis.has('x')) { out.textContent = 'Tem x: use “+ Função” para desenhar.'; return; }
        const v = c.f({}); out.textContent = '= ' + fmt(v, 12);
        if (guardar) { hist.unshift(t + ' = ' + fmt(v, 12)); hist.length = Math.min(hist.length, 8); $('mt-calc-hist').innerHTML = hist.map((h) => `<li>${esc(h)}</li>`).join(''); }
    } catch (e) { out.textContent = e.message; }
}
calc.addEventListener('input', () => rodarCalc(false));
calc.addEventListener('keydown', (e) => { if (e.key === 'Enter') { rodarCalc(true); calc.select(); } });
$('mt-calc-hist').addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) { calc.value = li.textContent.split(' = ')[0]; rodarCalc(false); } });

/* ---------------- exemplos, conteúdo e treino ---------------- */
$('mt-modelos').innerHTML = MODELOS.map((m, i) => `<button type="button" class="lab-chip" data-i="${i}">${esc(m.nome)}</button>`).join('');
$('mt-modelos').addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]'); if (!b) return; const m = MODELOS[b.dataset.i];
    est.funcoes = m.funcoes.map((texto, i) => ({ texto, cor: CORES[i % CORES.length], visivel: true }));
    est.params = { ...m.params }; est.opcoes.derivada = !!m.derivada; est.opcoes.area = !!m.area; if (m.area) est.area = [...m.area];
    est.vista = { cx: 0, cy: 0, escala: 50 }; $('mt-params').dataset.lista = '';
    marcarAlterado(); atualizar();
});
$('mt-topicos').innerHTML = TOPICOS.map((t) => `<details class="mt-topico"><summary>${esc(t.t)}</summary><p>${esc(t.p)}</p><ul>${t.f.map((f) => `<li class="mono">${esc(f)}</li>`).join('')}</ul></details>`).join('');

const sorteio = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const GERADORES = [
    () => { const a = sorteio(2, 9), b = sorteio(-20, 20), r = sorteio(-9, 9); return { q: `Resolva: ${a}x ${b + a * 0 >= 0 ? '+' : '−'} ${Math.abs(b)} = ${a * r + b}`, r, f: `${a}x + (${b}) - (${a * r + b})` }; },
    () => { const p = sorteio(1, 9) * 5, n = sorteio(2, 40) * 10; return { q: `Quanto é ${p}% de ${n}?`, r: p * n / 100 }; },
    () => { const r1 = sorteio(-6, 6), r2 = sorteio(-6, 6); const b = -(r1 + r2), c = r1 * r2; return { q: `Maior raiz de x² ${b >= 0 ? '+' : '−'} ${Math.abs(b)}x ${c >= 0 ? '+' : '−'} ${Math.abs(c)} = 0`, r: Math.max(r1, r2), f: `x^2 + (${b})x + (${c})` }; },
    () => { const a = sorteio(1, 5), n = sorteio(2, 4); return { q: `Derivada de ${a}x^${n} em x = 2`, r: a * n * Math.pow(2, n - 1), f: `${a}x^${n}` }; },
    () => { const a = sorteio(2, 30), b = sorteio(2, 30); return { q: `mmc(${a}, ${b})`, r: calcular(`mmc(${a},${b})`) }; },
];
let pergunta = null, acertos = 0, total = 0;
function novaPergunta() {
    pergunta = GERADORES[sorteio(0, GERADORES.length - 1)]();
    $('mt-quiz').innerHTML = `<p class="mt-pergunta">${esc(pergunta.q)}</p>
        <div class="lab-linha"><input id="mt-quiz-resp" type="text" inputmode="decimal" placeholder="sua resposta" autocomplete="off">
        <button type="button" class="botao botao-pequeno" id="mt-quiz-ok">Conferir</button></div>
        <p class="nota" id="mt-quiz-msg">${total ? `Acertos: ${acertos}/${total}` : 'Contas aceitas na resposta (ex.: 3/4).'}</p>
        ${pergunta.f ? '<button type="button" class="botao botao-fantasma botao-pequeno" id="mt-quiz-ver">Ver no gráfico</button>' : ''}`;
    const conferir = () => {
        let v; try { v = calcular($('mt-quiz-resp').value); } catch (e) { $('mt-quiz-msg').textContent = 'Não entendi a resposta.'; return; }
        total++; const ok = Math.abs(v - pergunta.r) < 1e-6 * Math.max(1, Math.abs(pergunta.r)); if (ok) acertos++;
        $('mt-quiz-msg').textContent = (ok ? '✓ Certo! ' : `✗ A resposta é ${fmt(pergunta.r)}. `) + `Acertos: ${acertos}/${total}`;
        setTimeout(novaPergunta, ok ? 900 : 2200);
    };
    $('mt-quiz-ok').addEventListener('click', conferir);
    $('mt-quiz-resp').addEventListener('keydown', (e) => { if (e.key === 'Enter') conferir(); });
    $('mt-quiz-ver')?.addEventListener('click', () => {
        est.funcoes.push({ texto: pergunta.f, cor: CORES[est.funcoes.length % CORES.length], visivel: true });
        if (/Derivada/.test(pergunta.q)) est.opcoes.derivada = est.funcoes.length === 1;
        marcarAlterado(); atualizar();
    });
}
novaPergunta();

document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === '+' || e.key === '=') zoom(1.25); else if (e.key === '-') zoom(0.8); else if (e.key === '0') $('mt-centro').click();
});

/* ---------------- projeto ---------------- */
function obterDados() { return JSON.parse(JSON.stringify(est)); }
function aplicarDados(d) {
    const v = vazio();
    est = {
        funcoes: Array.isArray(d.funcoes) ? d.funcoes.slice(0, 8).map((f, i) => ({ texto: String(f.texto ?? ''), cor: String(f.cor || CORES[i % CORES.length]), visivel: f.visivel !== false })) : v.funcoes,
        params: typeof d.params === 'object' && d.params ? Object.fromEntries(Object.entries(d.params).filter(([k, x]) => PARAMETROS.includes(k) && Number.isFinite(+x)).map(([k, x]) => [k, +x])) : {},
        vista: { ...v.vista, ...(d.vista || {}) }, opcoes: { ...v.opcoes, ...(d.opcoes || {}) },
        area: Array.isArray(d.area) && d.area.length === 2 ? d.area.map(Number) : v.area,
    };
    $('mt-params').dataset.lista = '';
    atualizar();
}
function limpar() { est = vazio(); $('mt-params').dataset.lista = ''; atualizar(); }

atualizar();
iniciarLab({ obterDados, aplicarDados, limpar });

// atalho para testes no console
window.matematicaLab = { est: () => est, pontos: pontosNotaveis, simpson, atualizar };
