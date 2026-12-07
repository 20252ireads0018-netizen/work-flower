/* Artifice · dicas dos laboratórios (.lab-dica) recolhidas num botão "? Atalhos" para não poluir a cena.
   Na primeira visita de cada laboratório a dica aparece aberta e se recolhe sozinha depois de 8 s;
   depois disso fica recolhida (ou aberta, se a pessoa deixar aberta). Dicas com id são atualizadas
   pelo próprio laboratório e ficam como estão. */
(function () {
    'use strict';
    const chave = 'artifice.dica.' + location.pathname;
    const ler = () => { try { return localStorage.getItem(chave); } catch (e) { return null; } };
    const gravar = v => { try { localStorage.setItem(chave, v); } catch (e) { /* sem armazenamento */ } };
    function preparar(d) {
        if (d.id || d.dataset.pronta) return;
        d.dataset.pronta = '1';
        const txt = document.createElement('span');
        txt.className = 'lab-dica-txt';
        while (d.firstChild) txt.appendChild(d.firstChild);
        const bt = document.createElement('button');
        bt.type = 'button';
        bt.className = 'lab-dica-bt';
        d.append(bt, txt);
        const pos = () => { const r = d.classList.contains('recolhida'); bt.textContent = r ? '? Atalhos' : '✕'; bt.title = r ? 'Mostrar os atalhos deste laboratório' : 'Recolher'; };
        bt.addEventListener('click', () => { d.classList.toggle('recolhida'); gravar(d.classList.contains('recolhida') ? 'r' : 'a'); pos(); });
        const salvo = ler();
        if (salvo === 'a') pos();
        else if (salvo === 'r') { d.classList.add('recolhida'); pos(); }
        else { pos(); setTimeout(() => { if (!ler()) { d.classList.add('recolhida'); gravar('r'); pos(); } }, 8000); }
    }
    const ir = () => document.querySelectorAll('.lab-dica').forEach(preparar);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ir); else ir();
})();
