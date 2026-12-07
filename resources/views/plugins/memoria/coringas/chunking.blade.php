@extends('plugins.memoria.coringas._base')
@section('jogo')
<div data-tela="inicio">
    <p>Uma fila de letras vai aparecer por alguns segundos. Escreva todas, na ordem. Parece impossível guardar 15 letras soltas, mas elas formam <b>siglas conhecidas</b>: ache os grupos e você guarda 4 ou 5 blocos em vez de 15 letras.</p>
    <p class="suave peq">5 rodadas, de 3 a 7 siglas.</p>
    <button class="btn btn-grande" data-ir>Começar</button>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    const SIGLAS = @json($dados['siglas']);
    const rodadas = [3, 4, 5, 6, 7];
    let r = 0, notas = [], historico = [];
    palco.querySelector('[data-ir]').onclick = rodada;

    async function rodada() {
        const grupo = M.embaralhar(SIGLAS).slice(0, rodadas[r]);
        const fila = grupo.join('');
        const seg = 2 + fila.length * 0.25;
        palco.innerHTML = `<p class="suave">Rodada ${r + 1} de ${rodadas.length} · ${fila.length} letras · ${Math.round(seg)} s</p>
            <div class="grande" style="font-size:clamp(1.4rem,6vw,2.6rem);word-break:break-all">${fila}</div>`;
        await M.esperar(seg * 1000);
        palco.innerHTML = `<p>Escreva as letras, na ordem:</p><input type="text" autocapitalize="characters" autocomplete="off" style="max-width:420px;text-align:center;font-size:1.3rem;letter-spacing:.12em"><button class="btn" data-ok>Conferir</button>`;
        const c = palco.querySelector('input'); c.focus();
        const ok = () => {
            const resp = c.value.toUpperCase().replace(/[^A-Z]/g, '');
            let certas = 0;
            for (let i = 0; i < fila.length; i++) if (resp[i] === fila[i]) certas++;
            const n = certas / fila.length;
            notas.push(n); historico.push({ fila: grupo.join(' · '), certas, total: fila.length });
            palco.innerHTML = `<p><b style="color:var(${n === 1 ? '--ok' : '--erro'})">${certas} de ${fila.length} letras no lugar</b></p><p class="palavra-grande">${grupo.join(' · ')}</p>`;
            r++;
            setTimeout(r < rodadas.length ? rodada : fim, 2200);
        };
        palco.querySelector('[data-ok]').onclick = ok;
        c.onkeydown = e => { if (e.key === 'Enter') ok(); };
    }

    function fim() {
        const nota = 100 * notas.reduce((a, b) => a + b, 0) / notas.length;
        M.resultado(palco, 'chunking', nota, { rodadas: historico.map(h => [h.certas, h.total]) },
            `<p>Miller (1956) mostrou que contamos <i>blocos</i>, não letras. Um estudante treinado por Ericsson, Chase e Faloon (1980) passou de 7 para 79 dígitos agrupando-os em tempos de corrida.</p>`);
    }
})();
</script>
@endpush
