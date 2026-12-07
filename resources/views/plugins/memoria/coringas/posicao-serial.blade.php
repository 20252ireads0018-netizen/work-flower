@extends('plugins.memoria.coringas._base')
@section('jogo')
<div data-tela="inicio">
    <p>Doze palavras passam uma de cada vez. Depois, escreva todas que lembrar, <b>em qualquer ordem</b>.</p>
    <p class="suave peq">Repare de quais você lembra: costumam ser as primeiras (primazia) e as últimas (recência).</p>
    <button class="btn btn-grande" data-ir>Começar</button>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    const PAL = @json($dados['palavras']);
    palco.querySelector('[data-ir]').onclick = async () => {
        for (let i = 0; i < PAL.length; i++) {
            palco.innerHTML = `<p class="suave">${i + 1} de ${PAL.length}</p><p class="palavra-grande">${M.esc(PAL[i])}</p>`;
            await M.esperar(1500);
        }
        lembrar();
    };

    function lembrar() {
        palco.innerHTML = `<p>Escreva as palavras que lembrar (uma por linha ou separadas por espaço):</p>
            <textarea style="min-height:160px" autocapitalize="off"></textarea><button class="btn btn-grande" data-ok>Conferir</button>`;
        const t = palco.querySelector('textarea'); t.focus();
        palco.querySelector('[data-ok]').onclick = () => {
            const escritas = t.value.split(/[\s,;]+/).filter(Boolean);
            const posicoes = PAL.map(p => escritas.some(e => M.casa(e, p)) ? 1 : 0);
            const certos = posicoes.reduce((a, b) => a + b, 0);
            const barras = posicoes.map((v, i) => `<div title="${M.esc(PAL[i])}"><i style="height:${v ? 100 : 4}%;background:var(${v ? '--ok' : '--linha'})"></i><small>${i + 1}</small></div>`).join('');
            M.resultado(palco, 'posicao-serial', 100 * certos / PAL.length, { posicoes },
                `<div class="barras" style="width:100%;max-width:440px;margin:0 auto">${barras}</div>
                 <div class="palavras-chips" style="margin:12px 0">${PAL.map((p, i) => `<span class="${posicoes[i] ? 'certo' : ''}">${i + 1}. ${M.esc(p)}</span>`).join('')}</div>
                 <p>${certos} de ${PAL.length}. As primeiras tendem a ir para a memória de longo prazo (deu tempo de repetir); as últimas ainda estão na de curto prazo. Glanzer e Cunitz (1966) mostraram que uma distração de 30 s apaga a recência e mantém a primazia. Sua curva somada aparece no painel.</p>`);
        };
    }
})();
</script>
@endpush
