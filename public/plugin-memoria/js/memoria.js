/* Funções comuns dos exercícios */
(function () {
    const M = window.MEMORIA || (window.MEMORIA = {});
    const token = () => document.querySelector('meta[name=csrf-token]').content;

    M.postar = async function (url, dados) {
        const r = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': token() },
            body: JSON.stringify(dados),
            credentials: 'same-origin',
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
    };

    M.normalizar = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, ' ').trim();

    M.embaralhar = function (a) {
        a = a.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    };

    M.esperar = ms => new Promise(r => setTimeout(r, ms));

    /** Palavras da resposta que casam com a lista (aceita plural/flexão simples e erro de 1 letra). */
    M.casa = function (escrita, alvo) {
        const a = M.normalizar(escrita), b = M.normalizar(alvo);
        if (!a || !b) return false;
        if (a === b) return true;
        if (b.length >= 5 && a.slice(0, b.length - 1) === b.slice(0, b.length - 1) && Math.abs(a.length - b.length) <= 2) return true;
        return b.length >= 5 && M.lev(a, b) <= 1;
    };
    M.lev = function (a, b) {
        const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
        for (let j = 1; j <= b.length; j++) d[0][j] = j;
        for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        return d[a.length][b.length];
    };

    M.atualizarTotal = function (total) {
        const el = document.querySelector('[data-total]');
        if (el && total != null) el.textContent = Number(total).toLocaleString('pt-BR');
    };

    M.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    /** Envia a nota de um exercício coringa e mostra o quadro de resultado em `alvo`. */
    M.resultado = async function (alvo, slug, nota, detalhes, extraHtml, aoRepetir) {
        nota = Math.max(0, Math.min(100, Math.round(nota)));
        alvo.innerHTML = `<div class="resultado"><div class="notas"><div class="nota principal"><b>${nota}</b><span>nota de 0 a 100</span></div>
            <div class="nota"><b data-pts>…</b><span>pontos</span></div></div>${extraHtml || ''}
            <p class="peq suave" data-salvo></p><div class="botoes" style="justify-content:center">
            <button class="btn" data-de-novo>Fazer de novo</button><a class="btn btn-leve" href="${M.base}/exercicios">Outros exercícios</a></div></div>`;
        alvo.querySelector('[data-de-novo]').onclick = aoRepetir || (() => location.reload());
        try {
            const r = await M.postar(`${M.base}/exercicios/${slug}/resultado`, { nota, detalhes });
            alvo.querySelector('[data-pts]').textContent = '+' + r.pontos;
            alvo.querySelector('[data-salvo]').innerHTML = r.salvo
                ? `Salvo no seu histórico. Sua melhor nota aqui: ${r.melhor}.`
                : `Você não entrou, então os pontos não foram guardados. <a href="${M.cadastro}">Crie uma conta</a> ou <a href="${M.entrar}">entre</a>.`;
            M.atualizarTotal(r.total);
        } catch (e) {
            alvo.querySelector('[data-salvo]').textContent = 'Não consegui salvar agora (sem conexão?). A nota acima vale só para você ver.';
        }
    };
})();
