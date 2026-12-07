@extends('plugins.memoria.coringas._base')
@section('jogo')
<div data-tela="inicio">
    <p>A cada 3 segundos um quadrado acende numa posição e uma letra é falada. Aperte <b>Posição</b> (tecla A) quando a posição for a mesma de <b>n</b> passos atrás, e <b>Letra</b> (tecla L) quando a letra for a mesma de n passos atrás.</p>
    <div class="escolhas" style="justify-content:center;margin-bottom:12px">
        <label><input type="radio" name="n" value="1"> 1-back</label>
        <label><input type="radio" name="n" value="2" checked> 2-back</label>
        <label><input type="radio" name="n" value="3"> 3-back</label>
    </div>
    <label style="font-weight:400"><input type="checkbox" data-voz checked> Falar as letras (desmarque para vê-las escritas)</label>
    <div class="botoes" style="justify-content:center;margin-top:14px"><button class="btn btn-grande" data-ir>Começar</button></div>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    const LETRAS = ['C', 'H', 'K', 'L', 'Q', 'R', 'S', 'T'];
    const temVoz = 'speechSynthesis' in window;
    if (!temVoz) palco.querySelector('[data-voz]').checked = false;

    palco.querySelector('[data-ir]').onclick = () => {
        const n = +palco.querySelector('input[name=n]:checked').value;
        const voz = palco.querySelector('[data-voz]').checked && temVoz;
        jogar(n, voz);
    };

    function gerar(n, total, opcoes) {
        const s = [];
        for (let i = 0; i < total; i++) {
            if (i >= n && Math.random() < 0.3) s.push(s[i - n]);
            else { let v; do { v = Math.floor(Math.random() * opcoes); } while (i >= n && v === s[i - n]); s.push(v); }
        }
        return s;
    }

    function jogar(n, voz) {
        const total = 20 + n;
        const pos = gerar(n, total, 9), let_ = gerar(n, total, 8);
        palco.innerHTML = `<p class="suave" data-info>${n}-back · passo 0 de ${total}</p>
            <div class="nback">${Array.from({ length: 9 }, () => '<div></div>').join('')}</div>
            <div class="nback-letra" data-letra></div>
            <div class="botoes" style="justify-content:center"><button class="btn" data-p>Posição (A)</button><button class="btn btn-ferrugem" data-l>Letra (L)</button></div>`;
        const casas = palco.querySelectorAll('.nback div');
        const marcas = { p: Array(total).fill(false), l: Array(total).fill(false) };
        let i = -1;
        const marcar = k => { if (i >= 0) { marcas[k][i] = true; palco.querySelector(k === 'p' ? '[data-p]' : '[data-l]').style.opacity = .55; } };
        palco.querySelector('[data-p]').onclick = () => marcar('p');
        palco.querySelector('[data-l]').onclick = () => marcar('l');
        const tecla = e => { if (e.key === 'a' || e.key === 'A') marcar('p'); if (e.key === 'l' || e.key === 'L') marcar('l'); };
        document.addEventListener('keydown', tecla);

        const passo = () => {
            i++;
            palco.querySelector('[data-p]').style.opacity = palco.querySelector('[data-l]').style.opacity = 1;
            if (i >= total) { document.removeEventListener('keydown', tecla); return fim(n, total, pos, let_, marcas); }
            palco.querySelector('[data-info]').textContent = `${n}-back · passo ${i + 1} de ${total}`;
            casas.forEach((c, k) => c.classList.toggle('on', k === pos[i]));
            const L = LETRAS[let_[i]];
            if (voz) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(L); u.lang = 'pt-BR'; u.rate = 1.1; speechSynthesis.speak(u); }
            palco.querySelector('[data-letra]').textContent = voz ? '' : L;
            setTimeout(() => { casas.forEach(c => c.classList.remove('on')); palco.querySelector('[data-letra]').textContent = ''; }, 600);
            setTimeout(passo, 3000);
        };
        setTimeout(passo, 800);
    }

    function fim(n, total, pos, let_, marcas) {
        const avaliar = (seq, m) => {
            let alvos = 0, acertos = 0, falsos = 0;
            for (let i = n; i < total; i++) {
                const alvo = seq[i] === seq[i - n];
                if (alvo) { alvos++; if (m[i]) acertos++; } else if (m[i]) falsos++;
            }
            return { alvos, acertos, falsos, taxa: alvos ? Math.max(0, (acertos - falsos) / alvos) : 1 };
        };
        const p = avaliar(pos, marcas.p), l = avaliar(let_, marcas.l);
        const nota = Math.round(100 * (p.taxa + l.taxa) / 2 * Math.min(1, 0.6 + 0.2 * n));
        M.resultado(palco, 'dual-n-back', nota, { n, posicao: p, letra: l },
            `<table class="tabela" style="max-width:420px;margin:0 auto 12px"><thead><tr><th></th><th>Acertos</th><th>Alarmes falsos</th></tr></thead><tbody>
            <tr><td>Posição</td><td>${p.acertos} de ${p.alvos}</td><td>${p.falsos}</td></tr>
            <tr><td>Letra</td><td>${l.acertos} de ${l.alvos}</td><td>${l.falsos}</td></tr></tbody></table>
            <p class="peq suave">A nota desconta os alarmes falsos e vale mais em n maior (1-back conta 80%, 2-back e acima contam 100%). Jaeggi et al. (2008) subiam o n quando a pessoa passava de 90% de acerto.</p>`);
    }
})();
</script>
@endpush
