/* Work Flower · tradução da interface (pt-BR → en, es, fr, de) sem mexer nas telas: troca, na página já desenhada,
   textos e atributos (placeholder, title, aria-label) que estejam no dicionário public/i18n/<idioma>.json, e segue
   trocando o que o Alpine e os scripts desenharem depois (MutationObserver). Texto fora do dicionário fica em português.
   Idioma: cookie wf_lang (o seletor do rodapé grava); sem cookie, usa o idioma do navegador. window.wfIdioma(codigo) troca. */
(function () {
    'use strict';
    const IDIOMAS = { pt: 'Português', en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch' };
    const TAG = document.currentScript;
    const BASE = (TAG && TAG.dataset.base) || '/i18n/';
    const ler = () => (document.cookie.match(/(?:^|;\s*)wf_lang=([a-z]{2})/) || [])[1];
    let lang = ler();
    if (!lang) { const n = (navigator.language || 'pt').slice(0, 2).toLowerCase(); lang = IDIOMAS[n] ? n : 'pt'; }
    window.wfIdioma = function (c) {
        if (!IDIOMAS[c]) return;
        document.cookie = 'wf_lang=' + c + ';path=/;max-age=31536000;samesite=lax';
        location.reload();
    };
    window.wfIdiomas = IDIOMAS;
    window.wfIdiomaAtual = lang;
    // seletor de idioma: qualquer <select data-wf-idioma> da página
    const montarSeletores = () => document.querySelectorAll('select[data-wf-idioma]:not([data-pronto])').forEach((s) => {
        s.dataset.pronto = '1';
        s.innerHTML = Object.entries(IDIOMAS).map(([c, n]) => '<option value="' + c + '"' + (c === lang ? ' selected' : '') + '>' + n + '</option>').join('');
        s.addEventListener('change', () => window.wfIdioma(s.value));
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montarSeletores); else montarSeletores();
    if (lang === 'pt') return;
    document.documentElement.lang = lang;

    let D = null;
    const ATRS = ['placeholder', 'title', 'aria-label'];
    const norm = (s) => s.replace(/\s+/g, ' ').trim();
    function traduzirTexto(n) {
        const v = n.nodeValue; if (!v || !/[A-Za-zÀ-ú]/.test(v)) return;
        const t = norm(v), x = D[t];
        if (x !== undefined && x !== t) { const m = v.match(/^(\s*)[\s\S]*?(\s*)$/); n.nodeValue = m[1] + x + m[2]; }
    }
    function traduzirEl(el) {
        for (const a of ATRS) { const v = el.getAttribute && el.getAttribute(a); if (v) { const x = D[norm(v)]; if (x !== undefined) el.setAttribute(a, x); } }
    }
    function varrer(raiz) {
        if (raiz.nodeType === 3) return traduzirTexto(raiz);
        if (raiz.nodeType !== 1 || raiz.closest('script,style,textarea,[contenteditable=true],[data-sem-traducao]')) return;
        traduzirEl(raiz);
        const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
            acceptNode: (n) => (n.nodeType === 1 && n.matches('script,style,textarea,[contenteditable=true],[data-sem-traducao]')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
        });
        let n; while ((n = w.nextNode())) { if (n.nodeType === 3) traduzirTexto(n); else traduzirEl(n); }
    }
    let fila = new Set(), agendado = false;
    const processar = () => { agendado = false; const l = [...fila]; fila.clear(); obs.disconnect(); l.forEach((n) => n.isConnected && varrer(n)); observar(); };
    const obs = new MutationObserver((ms) => {
        for (const m of ms) {
            if (m.type === 'characterData') fila.add(m.target);
            else if (m.type === 'attributes') fila.add(m.target);
            else m.addedNodes.forEach((n) => fila.add(n));
        }
        if (!agendado) { agendado = true; requestAnimationFrame(processar); }
    });
    const observar = () => obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRS });
    fetch(BASE + lang + '.json?v=' + ((TAG && TAG.dataset.v) || ''), { credentials: 'same-origin' }).then((r) => r.ok ? r.json() : {}).then((d) => {
        D = Object.create(null); for (const k in d) D[norm(k)] = d[k];
        const ir = () => { varrer(document.body); if (document.title) { const p = document.title.split(' · ').map((x) => D[norm(x)] ?? x); document.title = p.join(' · '); } observar(); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ir); else ir();
    }).catch(() => {});
})();
