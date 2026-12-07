/*
 * Física — modo preencher: a pessoa nomeia o elemento realçado da mesa e calcula grandezas do movimento atual
 * (velocidade, massa, energia cinética, altura da rampa, período da mola e do pêndulo), com tolerância de 5%.
 * A simulação pausa durante a rodada (balões de fórmulas e painel ficam escondidos; os vetores ficam à vista)
 * e tudo volta como estava ao sair. Nada da mesa muda nem é salvo.
 *
 * instalarPreencher(ctx) → { iniciar, ativo, sair, clicar(e), soltar(e), perguntar(o), desenhar(c2d) }
 */
import { modoPreencher } from 'lab-comum';

const NOMES = {
    caixa: ['Caixa', 'bloco', 'caixote', 'cubo'],
    bola: ['Bola', 'esfera'],
    carro: ['Carro', 'automóvel', 'veículo'],
    pessoa: ['Pessoa', 'boneco', 'humano'],
    pedra: ['Pedra', 'rocha'],
    carga: ['Carga elétrica', 'carga', 'partícula carregada'],
    chao: ['Chão', 'plataforma', 'solo', 'piso'],
    rampa: ['Rampa', 'plano inclinado'],
    parede: ['Parede', 'muro', 'anteparo'],
    suporte: ['Suporte', 'teto', 'apoio'],
    roldana: ['Roldana', 'polia'],
    alvo: ['Alvo'],
    mola: ['Mola'],
    corda: ['Corda', 'fio', 'pêndulo'],
    vroldana: ['Fio da roldana', 'fio', 'corda'],
};

export function instalarPreencher(ctx) {
    const { mundo, TIPOS, tela, num, opc, palcoBody } = ctx;
    let ligado = false, rodavaAntes = false, opcAntes = null, atual = null, extras = [], pendente = null;

    const fmt = (v) => num(v).replace(/\s+/g, ' ');
    const corpo = (id) => mundo.corpo(id);

    function alvoCorpo(b, sorteio = Math.random()) {
        const T = b.tipo, g = mundo.g;
        const nomes = NOMES[T] || [TIPOS[T]?.nome || 'Objeto'];
        const campos = [];
        let dica = '', explicacao = '';
        if (b.invM && !b.estatico) {
            const v = Math.hypot(b.vx, b.vy), m = b.m, Ec = 0.5 * m * v * v;
            if (v > 0.1) {
                if (sorteio < 0.5) {
                    dica = `m = ${fmt(m)} kg; leia v no vetor`;
                    campos.push({ rotulo: 'Velocidade (módulo)', aceitos: [+v.toPrecision(4)], unidade: 'm/s', tolerancia: 0.05 },
                        { rotulo: 'Energia cinética Ec = ½mv²', aceitos: [+Ec.toPrecision(4)], unidade: 'J', tolerancia: 0.05 });
                } else {
                    dica = `Ec = ${fmt(Ec)} J; leia v no vetor`;
                    campos.push({ rotulo: 'Velocidade (módulo)', aceitos: [+v.toPrecision(4)], unidade: 'm/s', tolerancia: 0.05 },
                        { rotulo: 'Massa m = 2Ec/v²', aceitos: [+m.toPrecision(4)], unidade: 'kg', tolerancia: 0.05 });
                }
            } else if (g > 0) {
                dica = `parado; peso P = ${fmt(m * g)} N, g = ${fmt(g)} m/s²`;
                campos.push({ rotulo: 'Massa m = P/g', aceitos: [+m.toPrecision(4)], unidade: 'kg', tolerancia: 0.05 },
                    { rotulo: 'Energia cinética', aceitos: [0], unidade: 'J', tolerancia: 0.05 });
            }
            explicacao = `m = ${fmt(m)} kg · v = ${fmt(v)} m/s · Ec = ½·m·v² = ${fmt(Ec)} J.`;
        } else if (T === 'rampa') {
            const h = b.p.b * Math.tan(b.p.ang * Math.PI / 180);
            dica = `base = ${fmt(b.p.b)} m, θ = ${fmt(b.p.ang)}°`;
            campos.push({ rotulo: 'Altura h = base·tg θ', aceitos: [+h.toPrecision(4)], unidade: 'm', tolerancia: 0.05 });
            explicacao = `Plano inclinado: h = ${fmt(b.p.b)}·tg ${fmt(b.p.ang)}° = ${fmt(h)} m; a componente do peso ao longo da rampa é m·g·sen θ.`;
        } else {
            explicacao = { chao: 'Chão: superfície fixa que dá a força normal e o atrito.', parede: 'Parede: corpo fixo; as colisões com ela invertem a componente normal da velocidade (vezes e).', suporte: 'Suporte fixo: ponto de pendurar molas e cordas.', roldana: 'Roldana: muda a direção da tração no fio (máquina de Atwood).', alvo: 'Alvo: sensor que registra o impacto.' }[T] || '';
        }
        return { id: 'b:' + b.id, o: b, nome: nomes, pergunta: campos.length ? 'Que elemento é este? Calcule também as grandezas pedidas.' : 'Que elemento da mesa é este?', dica, campos, explicacao };
    }
    function alvoVinculo(j) {
        const campos = [];
        let dica = '', explicacao = '';
        const B = corpo(j.b), g = mundo.g;
        if (j.tipo === 'mola' && B?.invM && j.k > 0) {
            const T = 2 * Math.PI * Math.sqrt(B.m / j.k);
            dica = `k = ${fmt(j.k)} N/m, massa presa m = ${fmt(B.m)} kg`;
            campos.push({ rotulo: 'Período T = 2π√(m/k)', aceitos: [+T.toPrecision(4)], unidade: 's', tolerancia: 0.05 });
            explicacao = `Massa-mola: T = 2π√(m/k) = ${fmt(T)} s (não depende da amplitude).`;
        } else if (j.tipo === 'corda' && j.L > 0 && g > 0 && B?.invM) {
            const T = 2 * Math.PI * Math.sqrt(j.L / g);
            dica = `L = ${fmt(j.L)} m, g = ${fmt(g)} m/s²`;
            campos.push({ rotulo: 'Período T = 2π√(L/g)', aceitos: [+T.toPrecision(4)], unidade: 's', tolerancia: 0.05 });
            explicacao = `Pêndulo simples (pequenas oscilações): T = 2π√(L/g) = ${fmt(T)} s, independente da massa.`;
        } else explicacao = 'Fio ideal: inextensível e sem massa, transmite a mesma tração dos dois lados da roldana.';
        return { id: 'j:' + j.id, o: j, nome: NOMES[j.tipo === 'roldana' ? 'vroldana' : j.tipo] || [j.nome], pergunta: campos.length ? 'Que elemento é este? Calcule também o período.' : 'Que elemento é este?', dica, campos, explicacao };
    }
    function banco() {
        const r = [];
        for (const b of mundo.corpos) r.push(alvoCorpo(b));
        for (const j of mundo.vinculos) r.push(alvoVinculo(j));
        return r;
    }

    function entrar() {
        if (ligado) return;
        ligado = true;
        rodavaAntes = ctx.rodando();
        if (rodavaAntes) ctx.play(false);
        opcAntes = { formulas: opc.formulas, vetores: opc.vetores };
        opc.formulas = 'nenhuma';
        opc.vetores = true;
        ctx.selecionar(null);
        ctx.fecharFicha();
        palcoBody.classList.add('fis-preenchendo');
    }
    function sair() {
        atual = null;
        extras = [];
        if (!ligado) return;
        ligado = false;
        if (opcAntes) Object.assign(opc, opcAntes);
        opcAntes = null;
        palcoBody.classList.remove('fis-preenchendo');
        if (rodavaAntes) ctx.play(true);
    }

    const pr = modoPreencher({
        titulo: 'Preencher · física',
        quantas: 10,
        alvos: () => [...banco().filter((a) => !extras.some((x) => x.id === a.id)), ...extras],
        destacar: (a) => { entrar(); atual = a; },
        limpar: sair,
    });

    function perguntar(o) {
        if (!pr.ativo() || !o) return;
        const a = o.forma ? alvoCorpo(o) : alvoVinculo(o);
        extras = extras.filter((x) => x.id !== a.id);
        extras.push(a);
        pr.perguntar(a.id);
    }

    /** realce do elemento perguntado (chamado no fim de cada quadro) */
    function desenhar(c) {
        if (!ligado || !atual) return;
        const o = atual.o;
        let x0, y0, x1, y1;
        if (o.forma) {
            if (!mundo.corpos.includes(o)) return;
            [x0, y0] = tela(o.min.x, o.max.y); [x1, y1] = tela(o.max.x, o.min.y);
        } else {
            const A = corpo(o.tipo === 'roldana' ? o.roda : o.a), B = corpo(o.b);
            if (!A || !B) return;
            const [ax, ay] = tela(A.x, A.y), [bx, by] = tela(B.x, B.y);
            x0 = Math.min(ax, bx); x1 = Math.max(ax, bx); y0 = Math.min(ay, by); y1 = Math.max(ay, by);
        }
        const m = 8;
        c.save();
        c.setLineDash([7, 5]); c.lineDashOffset = -(performance.now() / 40) % 24;
        c.strokeStyle = '#4de2c5'; c.lineWidth = 2; c.fillStyle = 'rgba(77,226,197,.10)';
        c.beginPath(); c.roundRect(x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m, 8); c.fill(); c.stroke();
        c.setLineDash([]);
        const cx = (x0 + x1) / 2, cy = y0 - m - 16;
        c.beginPath(); c.arc(cx, cy, 11, 0, Math.PI * 2); c.fillStyle = '#4de2c5'; c.fill();
        c.fillStyle = '#0b0d14'; c.font = '700 14px "JetBrains Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', cx, cy + 1);
        c.restore();
    }

    return {
        iniciar: () => pr.iniciar(), ativo: () => pr.ativo(), sair: () => pr.sair(), perguntar, desenhar,
        /** opções de desenho de antes da rodada (para salvar o projeto sem as mudanças temporárias) */
        opcOriginais: () => (ligado ? opcAntes : null),
        /** pointerdown: num elemento, guarda o clique (o vazio continua arrastando a vista) */
        clicar(e, o) {
            if (!pr.ativo() || e.button !== 0 || !o) return false;
            pendente = { x: e.clientX, y: e.clientY, o };
            return true;
        },
        soltar(e) {
            const p = pendente;
            pendente = null;
            if (!p) return false;
            if (Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 6) perguntar(p.o);
            return true;
        },
    };
}
