@extends('plugins.memoria.coringas._base')
@section('jogo')
<div data-tela="inicio">
    <p>Nove blocos espalhados. Alguns acendem, um de cada vez. Depois, toque neles na mesma ordem. A sequência cresce a cada acerto; dois erros no mesmo tamanho encerram.</p>
    <button class="btn btn-grande" data-ir>Começar</button>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    // posições irregulares (em % do tabuleiro), como no tabuleiro original de Corsi
    const BLOCOS = [[8, 12], [42, 6], [74, 18], [22, 38], [56, 34], [80, 52], [10, 70], [40, 64], [66, 78]];
    let tam = 2, erros = 0, melhor = 0;
    palco.querySelector('[data-ir]').onclick = rodada;

    async function rodada() {
        palco.innerHTML = `<p class="suave" data-info>Observe · ${tam} blocos</p><div class="corsi">${BLOCOS.map((b, i) =>
            `<button data-b="${i}" style="left:${b[0]}%;top:${b[1]}%" aria-label="bloco ${i + 1}" disabled></button>`).join('')}</div>`;
        const bs = palco.querySelectorAll('[data-b]');
        const seq = M.embaralhar([...Array(9).keys()]).slice(0, Math.min(tam, 9));
        await M.esperar(700);
        for (const k of seq) { bs[k].classList.add('aceso'); await M.esperar(700); bs[k].classList.remove('aceso'); await M.esperar(250); }
        palco.querySelector('[data-info]').textContent = 'Sua vez: toque na mesma ordem';
        const resp = [];
        bs.forEach(b => { b.disabled = false; b.onclick = () => {
            const k = +b.dataset.b;
            b.classList.add('aceso'); setTimeout(() => b.classList.remove('aceso'), 200);
            resp.push(k);
            if (resp[resp.length - 1] !== seq[resp.length - 1]) return conferir(false);
            if (resp.length === seq.length) conferir(true);
        }; });
    }

    function conferir(certo) {
        palco.querySelectorAll('[data-b]').forEach(b => b.disabled = true);
        if (certo) { melhor = tam; tam++; erros = 0; } else erros++;
        if (erros >= 2 || tam > 9) return fim();
        palco.querySelector('[data-info]').innerHTML = `<b style="color:var(${certo ? '--ok' : '--erro'})">${certo ? 'Certo!' : 'Errou a ordem'}</b>`;
        setTimeout(rodada, 1000);
    }

    function fim() {
        const nota = Math.min(100, Math.round(100 * melhor / 8));
        M.resultado(palco, 'corsi', nota, { span: melhor },
            `<p>Seu span espacial: <b>${melhor}</b> blocos. Em adultos, a média fica perto de 5 a 6.</p>`, () => { tam = 2; erros = 0; melhor = 0; rodada(); });
    }
})();
</script>
@endpush
