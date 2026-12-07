@extends('plugins.memoria.coringas._base')
@section('jogo')
<div data-tela="inicio">
    <p>Dez palavras tiradas de <b>{{ $dados['obra'] }}</b>, de {{ $dados['autor'] }}. Você tem 25 segundos para memorizar a lista inteira; depois escreva todas que lembrar, em qualquer ordem.</p>
    <p class="suave peq">Dica (Craik e Lockhart, 1972): pensar no <i>sentido</i> de cada palavra, ou ligá-las numa história, fixa mais do que repetir o som.</p>
    <button class="btn btn-grande" data-ir>Mostrar a lista</button>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    const PAL = @json($dados['palavras']);
    palco.querySelector('[data-ir]').onclick = async () => {
        palco.innerHTML = `<div class="barra-tempo" style="width:100%"><i style="transition:transform 25s linear"></i></div>
            <div class="palavras-chips">${PAL.map(p => `<span style="font-size:1.2rem">${M.esc(p)}</span>`).join('')}</div>`;
        const b = palco.querySelector('.barra-tempo i');
        requestAnimationFrame(() => requestAnimationFrame(() => b.style.transform = 'scaleX(0)'));
        await M.esperar(25000);
        palco.innerHTML = `<p>Escreva as palavras que lembrar:</p><textarea style="min-height:150px" autocapitalize="off"></textarea><button class="btn btn-grande" data-ok>Conferir</button>`;
        const t = palco.querySelector('textarea'); t.focus();
        palco.querySelector('[data-ok]').onclick = () => {
            const esc = t.value.split(/[\s,;]+/).filter(Boolean);
            const res = PAL.map(p => esc.some(e => M.casa(e, p)));
            const certos = res.filter(Boolean).length;
            M.resultado(palco, 'lista-livros', 100 * certos / PAL.length, { certos },
                `<div class="palavras-chips" style="margin-bottom:12px">${PAL.map((p, i) => `<span class="${res[i] ? 'certo' : 'errado'}">${M.esc(p)}</span>`).join('')}</div>
                 <p>${certos} de ${PAL.length}. ${certos < 7 ? 'Na próxima, tente montar uma pequena cena com as palavras.' : 'Ótimo: acima do “7 ± 2” de Miller.'}</p>`);
        };
    };
})();
</script>
@endpush
