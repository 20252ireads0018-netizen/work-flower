@extends('plugins.memoria.coringas._base')
@section('jogo')
<div data-tela="inicio">
    <p>Símbolos aparecem um de cada vez. Depois, toque neles na mesma ordem. Cinco rodadas, de 3 a 7 símbolos.</p>
    <button class="btn btn-grande" data-ir>Começar</button>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    const S = {
        circulo: '<circle cx="20" cy="20" r="13" fill="currentColor"/>',
        quadrado: '<rect x="8" y="8" width="24" height="24" rx="3" fill="currentColor"/>',
        triangulo: '<path d="M20 6 34 32H6z" fill="currentColor"/>',
        estrela: '<path d="m20 5 4.4 9.6 10.4 1.1-7.8 7 2.2 10.3L20 27.8 10.8 33l2.2-10.3-7.8-7 10.4-1.1z" fill="currentColor"/>',
        coracao: '<path d="M20 33S6 24.5 6 15a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 9.5-14 18-14 18z" fill="currentColor"/>',
        lua: '<path d="M26 6a14 14 0 1 0 8 22A12 12 0 0 1 26 6z" fill="currentColor"/>',
        gota: '<path d="M20 5c6 9 10 14 10 19a10 10 0 0 1-20 0c0-5 4-10 10-19z" fill="currentColor"/>',
        cruz: '<path d="M15 6h10v9h9v10h-9v9H15v-9H6V15h9z" fill="currentColor"/>',
        losango: '<path d="M20 4 34 20 20 36 6 20z" fill="currentColor"/>',
    };
    const NOMES = Object.keys(S);
    const svg = k => `<svg viewBox="0 0 40 40" aria-label="${k}">${S[k]}</svg>`;
    const TAMS = [3, 4, 5, 6, 7];
    let r = 0, certos = 0, total = 0;
    palco.querySelector('[data-ir]').onclick = rodada;

    async function rodada() {
        const seq = M.embaralhar(NOMES).slice(0, TAMS[r]);
        palco.innerHTML = `<p class="suave">Rodada ${r + 1} de ${TAMS.length} · ${seq.length} símbolos</p><div class="simbolos" data-show style="min-height:70px"></div>`;
        const show = palco.querySelector('[data-show]');
        await M.esperar(600);
        for (const k of seq) { show.innerHTML = `<span style="width:96px;height:96px">${svg(k)}</span>`; await M.esperar(1000); show.innerHTML = ''; await M.esperar(250); }
        const opcoes = M.embaralhar(NOMES);
        palco.innerHTML = `<p>Toque na ordem em que apareceram:</p><div class="simbolos" data-resp style="min-height:70px"></div>
            <div class="simbolos">${opcoes.map(k => `<button data-k="${k}">${svg(k)}</button>`).join('')}</div>
            <button class="btn btn-leve" data-limpa>Recomeçar a rodada</button>`;
        let resp = [];
        const resps = palco.querySelector('[data-resp]');
        palco.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
            resp.push(b.dataset.k); b.disabled = true;
            resps.insertAdjacentHTML('beforeend', `<span>${svg(b.dataset.k)}</span>`);
            if (resp.length === seq.length) conferir(seq, resp);
        });
        palco.querySelector('[data-limpa]').onclick = () => { resp = []; resps.innerHTML = ''; palco.querySelectorAll('[data-k]').forEach(b => b.disabled = false); };
    }

    function conferir(seq, resp) {
        const ok = seq.filter((k, i) => resp[i] === k).length;
        certos += ok; total += seq.length;
        palco.innerHTML = `<p><b style="color:var(${ok === seq.length ? '--ok' : '--erro'})">${ok} de ${seq.length} na posição certa</b></p>
            <div class="simbolos">${seq.map(k => `<span>${svg(k)}</span>`).join('')}</div>`;
        r++;
        setTimeout(r < TAMS.length ? rodada : () => M.resultado(palco, 'sequencia-simbolos', 100 * certos / total, { certos, total },
            `<p>${certos} de ${total} símbolos na posição certa. Lembrar a <i>ordem</i> é um problema à parte de lembrar os <i>itens</i> (Lashley, 1951).</p>`), 1800);
    }
})();
</script>
@endpush
