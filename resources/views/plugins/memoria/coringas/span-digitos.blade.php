@extends('plugins.memoria.coringas._base')
@section('jogo')
<div data-tela="inicio">
    <p>Os números aparecem um de cada vez. Quando terminarem, digite a sequência. A cada acerto ela cresce um número; dois erros no mesmo tamanho encerram.</p>
    <div class="botoes" style="justify-content:center">
        <button class="btn" data-modo="direto">Na ordem</button>
        <button class="btn btn-leve" data-modo="inverso">De trás para frente</button>
    </div>
    <p class="peq suave" style="margin-top:12px">De trás para frente exige guardar e manipular ao mesmo tempo: é memória de trabalho.</p>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    let modo, tam, erros, melhor;
    palco.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { modo = b.dataset.modo; tam = 3; erros = 0; melhor = 0; rodada(); });

    async function rodada() {
        const seq = Array.from({ length: tam }, () => Math.floor(Math.random() * 10));
        palco.innerHTML = `<p class="suave">${tam} números ${modo === 'inverso' ? '· responda de trás para frente' : ''}</p><div class="grande" data-d>&nbsp;</div>`;
        const d = palco.querySelector('[data-d]');
        await M.esperar(700);
        for (const n of seq) { d.textContent = n; await M.esperar(800); d.innerHTML = '&nbsp;'; await M.esperar(200); }
        responder(seq);
    }

    function responder(seq) {
        palco.innerHTML = `<p>Digite ${modo === 'inverso' ? '<b>de trás para frente</b>' : 'na ordem'}:</p>
            <input type="text" inputmode="numeric" data-r style="max-width:260px;text-align:center;font-size:1.6rem;letter-spacing:.2em" autocomplete="off">
            <div class="teclado">${[1,2,3,4,5,6,7,8,9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="del">⌫</button><button data-k="0">0</button><button data-k="ok" style="background:var(--acento);color:var(--papel)">OK</button></div>`;
        const r = palco.querySelector('[data-r]');
        r.focus();
        const ok = () => {
            const alvo = (modo === 'inverso' ? seq.slice().reverse() : seq).join('');
            const certo = r.value.replace(/\D/g, '') === alvo;
            if (certo) { melhor = tam; tam++; erros = 0; }
            else { erros++; }
            if (erros >= 2 || tam > 14) return fim();
            palco.innerHTML = `<p class="palavra-grande" style="color:var(${certo ? '--ok' : '--erro'})">${certo ? 'Certo!' : 'Não foi dessa vez'}</p>${certo ? '' : `<p class="suave">Era ${alvo}</p>`}`;
            setTimeout(rodada, 1100);
        };
        r.onkeydown = e => { if (e.key === 'Enter') ok(); };
        palco.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
            const k = b.dataset.k;
            if (k === 'ok') ok(); else if (k === 'del') r.value = r.value.slice(0, -1); else r.value += k;
        });
    }

    function fim() {
        const teto = modo === 'inverso' ? 8 : 9;
        const nota = Math.min(100, Math.round(100 * melhor / teto));
        M.resultado(palco, 'span-digitos', nota, { modo, span: melhor },
            `<p>Seu span ${modo === 'inverso' ? 'inverso' : 'direto'}: <b>${melhor}</b> números. A média de adultos fica perto de ${modo === 'inverso' ? '5' : '7'} (Miller, 1956); sem agrupar, o núcleo real é de uns 4 itens (Cowan, 2001).</p>`);
    }
})();
</script>
@endpush
