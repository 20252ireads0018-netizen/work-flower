/* Work Flower · "Flor desta aba": nas áreas, um botão no título abre a flor (Meu Flower) só da aba aberta,
   numa janela por cima da página (iframe de /flower?no=<area>:aba:<aba>&embutido=1). A aba vem do componente
   Alpine da área (campo "aba"), o mesmo que o favoritos.js usa. */
(function () {
    'use strict';
    const m = location.pathname.match(/^(.*)\/areas\/([^/?#]+)/);
    const cab = document.querySelector('.cab-pagina');
    if (!m || !cab) return;
    const base = m[1], area = decodeURIComponent(m[2]);

    function abaAtual() {
        let aba = null;
        if (window.Alpine) document.querySelectorAll('[x-data]').forEach(el => {
            if (aba) return;
            try { const d = Alpine.$data(el); if (d && typeof d.aba === 'string' && Array.isArray(d.abas || (d.estado && d.estado.abas))) aba = d.aba; } catch (e) { /* não é a área */ }
        });
        return aba;
    }

    const bt = document.createElement('button');
    bt.type = 'button';
    bt.className = 'btn-sec';
    bt.style.cssText = 'margin-top:.6rem;font-size:.8rem;display:inline-flex;align-items:center;gap:.35rem';
    bt.innerHTML = '<span aria-hidden="true">✿</span> Flor desta aba';
    bt.title = 'Ver a aba aberta como uma flor: cartões, pastas e tarefas dela';
    cab.appendChild(bt);

    let jan = null;
    function fechar() { if (jan) { jan.remove(); jan = null; document.removeEventListener('keydown', esc); } }
    function esc(e) { if (e.key === 'Escape') fechar(); }
    bt.addEventListener('click', () => {
        const aba = abaAtual();
        const no = aba ? area + ':aba:' + aba : area;
        fechar();
        jan = document.createElement('div');
        jan.setAttribute('role', 'dialog');
        jan.setAttribute('aria-label', 'Flor desta aba');
        jan.style.cssText = 'position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:2vh 2vw';
        jan.innerHTML = '<div style="position:relative;width:100%;height:100%;max-width:1400px;border-radius:1rem;overflow:hidden;background:var(--superficie,#111);box-shadow:0 20px 60px rgba(0,0,0,.5)">'
            + '<button type="button" class="btn-sec" data-fechar style="position:absolute;top:.6rem;right:.6rem;z-index:2">Fechar ✕</button>'
            + '<iframe title="Flor desta aba" style="width:100%;height:100%;border:0;display:block"></iframe></div>';
        jan.querySelector('iframe').src = base + '/flower?embutido=1&no=' + encodeURIComponent(no);
        jan.addEventListener('click', e => { if (e.target === jan || e.target.closest('[data-fechar]')) fechar(); });
        document.addEventListener('keydown', esc);
        document.body.appendChild(jan);
    });
})();
