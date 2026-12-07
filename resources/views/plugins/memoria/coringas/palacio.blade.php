@extends('plugins.memoria.coringas._base')
@section('jogo')
<div data-tela="inicio" style="text-align:left">
    <p><b>Como fazer:</b> imagine a sua casa. Você vai ver 8 palavras, cada uma num cômodo. Para cada uma, crie uma cena bem viva, exagerada ou engraçada, com a palavra naquele lugar (o “sertanejo” sentado na escada, a “baunilha” derramada na cozinha).</p>
    <p>Depois de uma pequena distração, você passeia pela casa na mesma ordem e escreve o que estava em cada cômodo.</p>
    <div class="botoes" style="justify-content:center"><button class="btn btn-grande" data-ir>Entrar na casa</button></div>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    const PAL = @json($dados['palavras']), COM = @json($dados['comodos']);
    palco.querySelector('[data-ir]').onclick = estudar;

    async function estudar() {
        // um cômodo por vez, 6 s cada; depois a casa inteira por 10 s
        for (let i = 0; i < PAL.length; i++) {
            palco.innerHTML = `<p class="suave">${i + 1} de ${PAL.length}</p><p class="etiqueta">${COM[i]}</p><p class="palavra-grande">${M.esc(PAL[i])}</p>
                <p class="suave peq">Imagine a cena…</p><div class="barra-tempo" style="width:100%"><i style="transition:transform 6s linear"></i></div>`;
            const b = palco.querySelector('.barra-tempo i');
            requestAnimationFrame(() => requestAnimationFrame(() => b.style.transform = 'scaleX(0)'));
            await M.esperar(6000);
        }
        palco.innerHTML = `<p>A casa inteira — passeie pelos cômodos na ordem:</p><div class="casa">${COM.map((c, i) => `<div><small>${i + 1}. ${c}</small><b>${M.esc(PAL[i])}</b></div>`).join('')}</div>`;
        await M.esperar(10000);
        distrair();
    }

    function distrair() {
        let atual = 200 + Math.floor(Math.random() * 700), s = 20, ok = 0;
        palco.innerHTML = `<p>Distração: conte de 7 em 7 para trás a partir de</p><div class="grande" style="color:var(--ferrugem)">${atual}</div>
            <input type="number" inputmode="numeric" style="max-width:200px;text-align:center;font-size:1.3rem" autocomplete="off"><p class="suave peq" data-t></p>`;
        const c = palco.querySelector('input'); c.focus();
        c.onkeydown = e => { if (e.key === 'Enter') { if (+c.value === atual - 7) { atual -= 7; ok++; c.style.borderColor = 'var(--ok)'; } else c.style.borderColor = 'var(--erro)'; c.value = ''; } };
        const t = () => { palco.querySelector('[data-t]') && (palco.querySelector('[data-t]').textContent = `Faltam ${s} s`); if (s-- <= 0) return lembrar(); setTimeout(t, 1000); };
        t();
    }

    function lembrar() {
        palco.innerHTML = `<p>Passeie pela casa. O que estava em cada cômodo?</p>
            <div class="resposta-grade">${COM.map((c, i) => `<div><label for="c${i}">${i + 1}. ${c}</label><input type="text" id="c${i}" autocomplete="off" autocapitalize="off"></div>`).join('')}</div>
            <button class="btn btn-grande" data-ok>Conferir</button>`;
        palco.querySelector('input').focus();
        palco.querySelector('[data-ok]').onclick = () => {
            const res = COM.map((c, i) => M.casa(palco.querySelector('#c' + i).value, PAL[i]));
            const certos = res.filter(Boolean).length;
            M.resultado(palco, 'palacio', 100 * certos / PAL.length, { certos },
                `<div class="casa" style="margin-bottom:14px">${COM.map((c, i) => `<div style="border-color:var(${res[i] ? '--ok' : '--erro'})"><small>${c}</small><b>${M.esc(PAL[i])}</b></div>`).join('')}</div>
                 <p>${certos} de ${PAL.length} no lugar certo. Campeões de memória usam exatamente este método (Maguire et al., 2003), e iniciantes treinados por 6 semanas mais que dobraram a lembrança de listas (Dresler et al., 2017).</p>`);
        };
    }
})();
</script>
@endpush
