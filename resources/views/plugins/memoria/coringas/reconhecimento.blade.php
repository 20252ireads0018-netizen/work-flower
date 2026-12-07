@extends('plugins.memoria.coringas._base')
@section('jogo')
<div data-tela="inicio">
    <p>Doze palavras passam, 2 segundos cada. Depois vêm dois testes com as mesmas palavras:</p>
    <p><b>1. Evocação livre:</b> escreva as que lembrar.<br><b>2. Reconhecimento:</b> marque as que viu, no meio de outras doze.</p>
    <button class="btn btn-grande" data-ir>Começar</button>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    const ESTUDO = @json($dados['estudo']), NOVAS = @json($dados['novas']);
    let notaEvocacao = 0;
    palco.querySelector('[data-ir]').onclick = async () => {
        for (let i = 0; i < ESTUDO.length; i++) {
            palco.innerHTML = `<p class="suave">${i + 1} de ${ESTUDO.length}</p><p class="palavra-grande">${M.esc(ESTUDO[i])}</p>`;
            await M.esperar(2000);
        }
        evocar();
    };

    function evocar() {
        palco.innerHTML = `<p><b>Teste 1 · evocação livre.</b> Escreva as palavras que lembrar:</p>
            <textarea style="min-height:150px" autocapitalize="off"></textarea><button class="btn btn-grande" data-ok>Próximo teste</button>`;
        const t = palco.querySelector('textarea'); t.focus();
        palco.querySelector('[data-ok]').onclick = () => {
            const esc = t.value.split(/[\s,;]+/).filter(Boolean);
            const certas = ESTUDO.filter(p => esc.some(e => M.casa(e, p))).length;
            const intrusoes = esc.filter(e => !ESTUDO.some(p => M.casa(e, p))).length;
            notaEvocacao = Math.max(0, (certas - intrusoes * 0.5) / ESTUDO.length);
            reconhecer(certas);
        };
    }

    function reconhecer(certasEvoc) {
        const todas = M.embaralhar([...ESTUDO, ...NOVAS]);
        palco.innerHTML = `<p><b>Teste 2 · reconhecimento.</b> Toque nas palavras que você viu:</p>
            <div class="palavras-chips">${todas.map(p => `<button data-p="${M.esc(p)}">${M.esc(p)}</button>`).join('')}</div>
            <button class="btn btn-grande" data-ok>Conferir</button>`;
        palco.querySelectorAll('[data-p]').forEach(b => b.onclick = () => b.classList.toggle('sel'));
        palco.querySelector('[data-ok]').onclick = () => {
            const marcadas = new Set([...palco.querySelectorAll('[data-p].sel')].map(b => b.dataset.p));
            const acertos = ESTUDO.filter(p => marcadas.has(p)).length;
            const falsos = NOVAS.filter(p => marcadas.has(p)).length;
            const notaRec = Math.max(0, (acertos - falsos) / ESTUDO.length);
            const nota = 100 * (notaEvocacao + notaRec) / 2;
            const chips = todas.map(p => {
                const viu = ESTUDO.includes(p), marcou = marcadas.has(p);
                return `<span class="${viu && marcou ? 'certo' : (!viu && marcou ? 'errado' : '')}" style="${viu && !marcou ? 'border-style:dashed' : ''}">${M.esc(p)}</span>`;
            }).join('');
            M.resultado(palco, 'reconhecimento', nota, { evocacao: Math.round(100 * notaEvocacao), reconhecimento: Math.round(100 * notaRec), falsos },
                `<div class="notas"><div class="nota"><b>${Math.round(100 * notaEvocacao)}</b><span>evocação (${certasEvoc} de 12)</span></div>
                 <div class="nota"><b>${Math.round(100 * notaRec)}</b><span>reconhecimento (${acertos} certas, ${falsos} falsas)</span></div></div>
                 <div class="palavras-chips" style="margin-bottom:12px">${chips}</div>
                 <p class="peq suave">Verde: viu e marcou. Vermelho: marcou sem ter visto. Tracejado: viu e não marcou.</p>
                 <p>Quase sempre se reconhece bem mais do que se consegue evocar: Shepard (1967) achou cerca de 90% de reconhecimento de centenas de palavras. Reconhecer exige só uma sensação de familiaridade; evocar exige buscar a lembrança sem pista (Mandler, 1980).</p>`);
        };
    }
})();
</script>
@endpush
