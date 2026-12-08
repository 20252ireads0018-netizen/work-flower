/**
 * Escritorzinho em todo o Work Flower: soma as palavras novas digitadas em qualquer campo de texto (textos, notas,
 * documentos, Mesa, Canto…) e manda em lotes para a conta (POST palavras). Avisa a página do Escritorzinho e a janela
 * flutuante pelo BroadcastChannel "wf-escritorzinho" para o boneco reagir na hora. Colar textos grandes não conta.
 */
(function () {
    'use strict';
    const eu = document.currentScript;
    if (!eu || window.__wfEzConta || window.EZ_URLS) return; // a própria página do Escritorzinho conta sozinha
    window.__wfEzConta = true;
    const URL_P = eu.dataset.url, CSRF = eu.dataset.csrf;
    const canal = 'BroadcastChannel' in window ? new BroadcastChannel('wf-escritorzinho') : null;
    const diaDe = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const contar = (s) => (String(s || '').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
    const ehCampo = (el) => el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|)$/i.test(el.type || '')));
    const raizDe = (el) => (el.isContentEditable ? (el.closest('[contenteditable]:not([contenteditable=false])') || el) : el);
    const textoDe = (el) => (el.isContentEditable ? el.innerText : el.value);
    const base = new WeakMap();
    let fila = 0, t = 0;

    function enviar(final) {
        if (!fila) return;
        const n = Math.min(fila, 3000); fila -= n;
        const op = { method: 'POST', credentials: 'same-origin', keepalive: !!final, headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': CSRF }, body: JSON.stringify({ dia: diaDe(), n }) };
        fetch(URL_P, op).then((r) => { if (!r.ok && r.status >= 500) fila += n; }).catch(() => { fila += n; });
    }
    document.addEventListener('focusin', (e) => { const el = e.target; if (ehCampo(el)) { const r = raizDe(el); base.set(r, contar(textoDe(r))); } }, true);
    document.addEventListener('input', (e) => {
        const el = e.target; if (!ehCampo(el)) return;
        const r = raizDe(el), n = contar(textoDe(r)), b = base.has(r) ? base.get(r) : n;
        base.set(r, n);
        const novo = n - b;
        if (novo <= 0 || novo > 60) return; // apagar não desconta; colar muita coisa de uma vez não conta
        fila += novo;
        if (canal) canal.postMessage({ tipo: 'palavras', n: novo, dia: diaDe() });
        clearTimeout(t); t = setTimeout(enviar, 3000);
    }, true);
    addEventListener('pagehide', () => enviar(true));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') enviar(true); });
})();
