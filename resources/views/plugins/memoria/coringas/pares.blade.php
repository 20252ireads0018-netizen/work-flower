@extends('plugins.memoria.coringas._base')
@section('jogo')
<div data-tela="inicio">
    <p>Oito pares de palavras tiradas dos livros do acervo, 4 segundos cada. Depois aparece a primeira palavra de cada par e você escreve a segunda.</p>
    <p class="suave peq">Dica: ligue as duas numa imagem ou frase (“o <i>favo</i> caiu na <i>janela</i>”).</p>
    <button class="btn btn-grande" data-ir>Começar</button>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    const PARES = @json($dados['pares']);
    palco.querySelector('[data-ir]').onclick = estudar;

    async function estudar() {
        for (let i = 0; i < PARES.length; i++) {
            palco.innerHTML = `<p class="suave">${i + 1} de ${PARES.length}</p><p class="palavra-grande">${M.esc(PARES[i][0])} <span class="suave">—</span> ${M.esc(PARES[i][1])}</p>`;
            await M.esperar(4000);
        }
        palco.innerHTML = '<p class="suave">Agora, o teste…</p>';
        await M.esperar(1200);
        testar();
    }

    function testar() {
        const ordem = M.embaralhar([...PARES.keys()]);
        palco.innerHTML = `<p>Complete cada par:</p><div class="resposta-grade">${ordem.map(i => `<div><label for="p${i}">${M.esc(PARES[i][0])} —</label><input type="text" id="p${i}" autocomplete="off" autocapitalize="off"></div>`).join('')}</div>
            <button class="btn btn-grande" data-ok>Conferir</button>`;
        palco.querySelector('input').focus();
        palco.querySelector('[data-ok]').onclick = () => {
            const res = PARES.map((p, i) => M.casa(palco.querySelector('#p' + i).value, p[1]));
            const certos = res.filter(Boolean).length;
            M.resultado(palco, 'pares', 100 * certos / PARES.length, { certos },
                `<div class="palavras-chips" style="margin-bottom:12px">${PARES.map((p, i) => `<span class="${res[i] ? 'certo' : 'errado'}">${M.esc(p[0])} — ${M.esc(p[1])}</span>`).join('')}</div>
                 <p>${certos} de ${PARES.length} pares. Pares associados são um teste clássico de memória episódica, usado desde Mary Calkins (1894).</p>`);
        };
    }
})();
</script>
@endpush
