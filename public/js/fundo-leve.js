/* Work Flower · fundos desfocados leves no celular.
   filter: blur() numa imagem grande, repetido em cada cartão, gasta mais memória de vídeo do que o celular tem: ao rolar,
   cartões e pedaços do fundo somem até o navegador conseguir redesenhar. Aqui a imagem é reduzida e desfocada UMA vez, num
   canvas, e a página usa o resultado pronto, sem filtro. No computador (tela larga com mouse) nada muda.
   window.WFFundoLeve.ativo()                         → este aparelho usa a versão leve?
   window.WFFundoLeve.obter(url, desfoque, largura, ao) → endereço pronto; null = ainda preparando (chama ao() no fim);
                                                          false = não dá (GIF animado, erro): usar o filtro do CSS
   O fundo da página (#fundo-img) é trocado sozinho, venha do servidor, do ambiente da aba ou da engrenagem. */
(function () {
    'use strict';
    if (window.WFFundoLeve) return;

    const LADO = 640; // desfocada, a imagem esticada não mostra diferença
    const midia = window.matchMedia('(max-width: 899px), (pointer: coarse)');
    const prontos = new Map(); // chave → { url: string | false | null, espera: [] }
    const ativo = () => midia.matches;

    /** GIF e WebP animados perderiam a animação no canvas. */
    async function animada(blob) {
        if (blob.type === 'image/gif') return true;
        if (blob.type !== 'image/webp') return false;
        return (await blob.slice(0, 256).text()).includes('ANIM');
    }

    /** Abre a imagem já reduzida e devolvendo a memória no fim (uma foto 4K aberta ocupa mais de 30 MB). */
    async function abrir(blob) {
        try { return await createImageBitmap(blob, { resizeWidth: LADO, resizeQuality: 'high' }); }
        catch { /* navegador antigo: abre pelo <img> */ }
        const img = new Image();
        const local = URL.createObjectURL(blob);
        try { await new Promise((ok, falha) => { img.onload = ok; img.onerror = falha; img.src = local; }); }
        finally { URL.revokeObjectURL(local); }
        return img;
    }

    async function preparar(url, desfoque, largura) {
        const r = await fetch(url, { credentials: 'same-origin' });
        if (!r.ok) throw new Error(String(r.status));
        const blob = await r.blob();
        if (await animada(blob)) return false;
        const img = await abrir(blob);
        try {
            const raio = desfoque * LADO / largura; // o mesmo desfoque, na escala da imagem reduzida
            const cv = document.createElement('canvas');
            const cx = cv.getContext('2d');
            const comFiltro = typeof cx.filter === 'string';
            // sem ctx.filter (Safari antigo): reduz bastante e o navegador suaviza ao esticar
            const k = Math.min(1, (comFiltro ? LADO : LADO / Math.max(1, raio * 1.5)) / img.width);
            cv.width = Math.max(8, Math.round(img.width * k));
            cv.height = Math.max(8, Math.round(img.height * k));
            const sobra = comFiltro ? Math.ceil(raio * 2) : 0; // passa da borda para ela não ficar transparente
            if (comFiltro) cx.filter = `blur(${raio.toFixed(2)}px)`;
            cx.imageSmoothingQuality = 'high';
            cx.drawImage(img, -sobra, -sobra, cv.width + 2 * sobra, cv.height + 2 * sobra);
            const saida = await new Promise(ok => cv.toBlob(ok, blob.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.85));
            return saida ? URL.createObjectURL(saida) : false;
        } finally { if (img.close) img.close(); }
    }

    function obter(url, desfoque, largura, ao) {
        // em degraus, para cartões de tamanho parecido usarem a mesma imagem
        largura = Math.max(640, Math.round((largura || innerWidth) / 640) * 640);
        const chave = [url, desfoque, largura].join('|');
        let p = prontos.get(chave);
        if (!p) {
            p = { url: null, espera: [] };
            prontos.set(chave, p);
            preparar(url, desfoque, largura).catch(() => false).then(u => {
                p.url = u;
                p.espera.splice(0).forEach(f => f());
            });
        }
        if (p.url === null && ao && !p.espera.includes(ao)) p.espera.push(ao);
        return p.url;
    }

    /* ---- fundo da página ---- */
    function aliviarPagina() {
        const el = document.getElementById('fundo-img');
        if (!el) return;
        const rever = () => {
            const s = el.style;
            const raio = parseFloat((/blur\(([\d.]+)px\)/.exec(s.filter) || [])[1]);
            const url = (/^url\(["']?(.*?)["']?\)$/.exec(s.backgroundImage) || [])[1];
            // prévia de imagem recém-escolhida (data:/blob:) e fundo repetido ficam com o filtro
            if (!ativo() || !raio || !url || /^(data|blob):/.test(url) || s.backgroundRepeat === 'repeat' || s.display === 'none') return;
            const leve = obter(url, raio, Math.max(innerWidth, innerHeight * 1.6), rever);
            if (!leve) return;
            s.backgroundImage = `url("${leve}")`;
            s.filter = 'none';
            s.inset = '0';
        };
        rever();
        new MutationObserver(rever).observe(el, { attributes: true, attributeFilter: ['style'] });
    }
    // página dentro de um cartão ativo (?embed=): o fundo dela fica escondido
    if (!new URLSearchParams(location.search).get('embed')) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aliviarPagina); else aliviarPagina();
    }

    window.WFFundoLeve = { ativo, obter };
})();
