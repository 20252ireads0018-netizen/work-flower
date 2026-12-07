/* Work Flower · blocos dos plugins baixados (App\Support\Plugins). Cada plugin vira cartões do quadro ("+ Bloco" › Plugins),
   que só aparecem para quem baixou o plugin — não são sites de fora: as páginas são do próprio Work Flower, na mesma conta.
   - af-<área>      laboratório do Artifice da área (música, elétrica, medicina…): b.dados = { projeto }  laboratório salvo aberto
   - plugin-escritorzinho  o Escritorzinho (contador de palavras, meta do dia) em modo compacto
   O laboratório roda numa moldura da mesma origem (/plugins/artifice/lab/<área>?cartao=1) e avisa por postMessage
   qual laboratório salvo está aberto, para o cartão reabrir o mesmo da próxima vez. */
(function () {
    'use strict';
    const Q = window.WFQuadro;
    if (!Q || typeof Q.metodos !== 'function') return;
    const TAG = document.currentScript ? document.currentScript.dataset : {};
    let CFG = {};
    try { CFG = JSON.parse(TAG.cfg || '{}'); } catch (e) { CFG = {}; }
    const AF = CFG.artifice || null;           // { url, areas: { slug: {nome, glifo, cor, ferramenta} } }
    const EZ = CFG.escritorzinho || null;      // { url }
    const TIPOS = [];
    if (AF) for (const [slug, a] of Object.entries(AF.areas || {})) TIPOS.push({ id: 'af-' + slug, nome: 'Artifice · ' + a.nome });
    if (EZ) TIPOS.push({ id: 'plugin-escritorzinho', nome: 'Escritorzinho' });
    if (!TIPOS.length) return;

    const extras = {
        plAfArea(b) { return String(b.tipo || '').startsWith('af-') ? b.tipo.slice(3) : ''; },
        plSrc(b) {
            if (b.tipo === 'plugin-escritorzinho') return EZ ? EZ.url + (EZ.url.includes('?') ? '&' : '?') + 'cartao=1' : '';
            const area = this.plAfArea(b);
            if (!AF || !AF.areas[area]) return '';
            const u = new URL(AF.url.replace('__', area), location.origin);
            u.searchParams.set('cartao', '1');
            u.searchParams.set('bloco', b.id);
            if (b.dados && b.dados.projeto) u.searchParams.set('projeto', b.dados.projeto);
            return u.pathname + u.search;
        },
        plTemPlugin(b) { return b.tipo === 'plugin-escritorzinho' ? !!EZ : !!(AF && AF.areas[this.plAfArea(b)]); },
        plCor(b) { const a = AF && AF.areas[this.plAfArea(b)]; return a ? a.cor : '#e0566b'; },
    };

    const base = Q.metodos;
    Q.metodos = function (...args) {
        const m = base.apply(this, args);
        const prep = m.prepararPastas;
        m.prepararPastas = function () {
            const primeira = !this._plPronto;
            if (primeira && Array.isArray(this.tiposBloco)) TIPOS.forEach(t => { if (!this.tiposBloco.some(x => x.id === t.id)) this.tiposBloco.push(t); });
            const r = prep ? prep.apply(this, arguments) : undefined;
            if (primeira) {
                this._plPronto = true;
                // o laboratório avisa qual projeto salvo está aberto: grava no cartão para reabrir o mesmo
                window.addEventListener('message', (e) => {
                    if (e.origin !== location.origin || !e.data || e.data.wfPlugin !== 'artifice') return;
                    const b = (this.estado.blocos || []).find(x => x.id === e.data.bloco);
                    if (!b) return;
                    b.dados ??= {};
                    if ((b.dados.projeto || null) !== (e.data.projeto || null)) { b.dados.projeto = e.data.projeto || null; this.agendar(); }
                });
                if (typeof this.novoBloco === 'function') {
                    const novo = this.novoBloco;
                    this.novoBloco = function (sec, tipo, ...resto) {
                        const t = TIPOS.find(x => x.id === tipo);
                        if (t) {
                            const grande = tipo !== 'plugin-escritorzinho';
                            return this.wfNovoCartao(sec, tipo, t.nome.replace('Artifice · ', ''), grande ? 760 : 460, grande ? 540 : 520, { projeto: null },
                                t.nome + ' adicionado. Ele salva na sua conta do Work Flower.');
                        }
                        return novo.call(this, sec, tipo, ...resto);
                    };
                }
            }
            return r;
        };
        return Object.assign(m, extras);
    };
})();
