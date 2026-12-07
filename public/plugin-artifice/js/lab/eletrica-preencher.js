/*
 * Engenharia elétrica — modo preencher: o componente realçado perde o rótulo e a leitura; a pessoa escreve o NOME dele
 * e as GRANDEZAS (resistência pelo código de cores, tensão ou corrente simulada no componente, com tolerância de 5%).
 * Valores aceitam prefixos SI ("4k7", "5 mA", "0,005"). A simulação fica pausada durante a rodada (valores estáveis)
 * e volta como estava ao sair; nada do circuito muda nem é salvo.
 *
 * instalarPreencher(ctx) → { iniciar, ativo, sair, clicar(e), soltar(e), perguntarComp(c), projetoReal() }
 */
import { modoPreencher, aviso, corrigirResposta } from 'lab-comum';

const NS = 'http://www.w3.org/2000/svg';

const NOMES = {
    fonte_cc: ['Fonte de tensão CC', 'fonte de tensão', 'fonte CC', 'fonte de alimentação', 'fonte contínua', 'fonte'],
    bateria: ['Bateria', 'pilha', 'fonte'],
    fonte_i: ['Fonte de corrente', 'fonte de corrente CC'],
    fonte_ca: ['Fonte CA', 'fonte de tensão alternada', 'fonte alternada', 'fonte senoidal', 'gerador CA', 'fonte AC'],
    resistor: ['Resistor', 'resistência'],
    potenciometro: ['Potenciômetro', 'resistor variável', 'reostato', 'trimpot'],
    capacitor: ['Capacitor', 'condensador', 'capacitor eletrolítico'],
    indutor: ['Indutor', 'bobina', 'solenoide'],
    lampada: ['Lâmpada', 'lâmpada incandescente', 'bulbo'],
    fusivel: ['Fusível'],
    diodo: ['Diodo', 'diodo retificador', '1N4007'],
    led: ['LED', 'diodo emissor de luz'],
    zener: ['Diodo Zener', 'zener'],
    npn: ['Transistor NPN', 'transistor', 'transistor bipolar', 'BJT NPN'],
    chave: ['Chave', 'interruptor', 'chave liga-desliga'],
    botao: ['Botão', 'pulsador', 'push-button', 'botão NA'],
    rele: ['Relé', 'rele'],
    motor: ['Motor CC', 'motor', 'motor elétrico'],
    amperimetro: ['Amperímetro'],
    voltimetro: ['Voltímetro'],
    ohmimetro: ['Ohmímetro', 'multímetro'],
    terra: ['Terra', 'GND', 'aterramento', 'referência'],
    entrada: ['Entrada lógica', 'entrada', 'chave lógica'],
    saida: ['Saída lógica', 'sonda lógica', 'saída'],
    and: ['Porta AND', 'porta E', 'AND'], or: ['Porta OR', 'porta OU', 'OR'], nand: ['Porta NAND', 'porta NÃO-E', 'NAND'],
    nor: ['Porta NOR', 'porta NÃO-OU', 'NOR'], xor: ['Porta XOR', 'OU exclusivo', 'XOR'], not: ['Porta NOT', 'inversor', 'porta inversora', 'NOT'],
};
const EXPLICA = {
    resistor: 'Limita a corrente: V = R·I (lei de Ohm). Faixas: 1º e 2º algarismos, multiplicador e tolerância.',
    capacitor: 'Armazena energia no campo elétrico (Q = C·V); em CC, carregado, não deixa passar corrente.',
    indutor: 'Armazena energia no campo magnético; se opõe à variação da corrente (V = L·di/dt).',
    led: 'Diodo que emite luz quando conduz; precisa de resistor em série para limitar a corrente.',
    diodo: 'Conduz num só sentido (do anodo ao catodo), com queda de ≈0,7 V quando polarizado diretamente.',
    zener: 'Diodo feito para conduzir reversamente numa tensão definida: usado como regulador.',
    lampada: 'Resistência que aquece até emitir luz; P = V·I.',
    fusivel: 'Fio que funde e abre o circuito quando a corrente passa do valor nominal.',
    amperimetro: 'Mede corrente: vai em SÉRIE e tem resistência quase nula.',
    voltimetro: 'Mede tensão: vai em PARALELO e tem resistência muito alta.',
    fonte_cc: 'Mantém uma diferença de potencial constante entre os terminais.',
    bateria: 'Fonte química com f.e.m. e resistência interna: V = ε − r·I.',
    npn: 'Transistor bipolar: a corrente de base controla a de coletor (Ic ≈ β·Ib).',
    terra: 'Nó de referência: 0 V por definição.',
    potenciometro: 'Resistor com cursor: forma um divisor de tensão ajustável.',
    motor: 'Converte energia elétrica em mecânica; a força contraeletromotriz cresce com a rotação.',
};

/* código de cores de resistores (IEC 60062) */
const CORES = ['#111111', '#8b4513', '#e02020', '#ff8a1c', '#f5d90a', '#22a83a', '#2060e0', '#8a3ad0', '#8a8a8a', '#f4f4f4'];
const OURO = '#d4a83a', PRATA = '#c0c4cc';
function faixas(R) {
    if (!(R > 0)) return null;
    for (const dig of [2, 3]) {
        const e = Math.floor(Math.log10(R) + 1e-9) - (dig - 1);
        const n = Math.round(R / Math.pow(10, e));
        if (Math.abs(n * Math.pow(10, e) - R) / R > 1e-6 || e < -2 || e > 9) continue;
        const algs = String(n).padStart(dig, '0').split('').map(Number);
        const mult = e === -2 ? PRATA : e === -1 ? OURO : CORES[e];
        return [...algs.map((a) => CORES[a]), mult, OURO];
    }
    return null;
}

export function instalarPreencher(ctx) {
    const { svg, mundo, TIPOS, si, lerSI, caixaMundo } = ctx;
    const camada = document.createElementNS(NS, 'g');
    camada.setAttribute('class', 'el-pr-camada');
    mundo.appendChild(camada);
    const estilo = document.createElement('style');
    document.head.appendChild(estilo);
    let ligado = false, rodavaAntes = true, exemplo = null, atual = null, extras = [], pendente = null;

    const comps = () => ctx.circ().comps;
    const temCA = () => comps().some((c) => c.tipo === 'fonte_ca');

    function campoNum(rotulo, valor, unid) {
        const v = Math.abs(valor);
        return { rotulo, aceitos: [si(v, unid)], si: { valor: v, unid, tol: 0.05 } };
    }
    function alvoComp(c, sorteio = Math.random()) {
        const t = TIPOS[c.tipo];
        const sim = ctx.sim();
        const it = sim?.porId.get(c.id);
        const m = it && !sim.falhou ? sim.medir(it) : null;
        const campos = [];
        let bandas = null;
        if (c.tipo === 'resistor') {
            bandas = faixas(c.p.R);
            if (bandas) campos.push({ ...campoNum('Resistência (código de cores)', c.p.R, 'Ω'), si: { valor: c.p.R, unid: 'Ω', tol: 0.01 } });
        }
        const ok = (x) => Number.isFinite(x) && Math.abs(x) > 1e-9;
        if (m && !temCA()) {
            if (c.tipo === 'amperimetro' && ok(m.I)) campos.push(campoNum('Leitura do amperímetro', m.I, 'A'));
            else if (c.tipo === 'voltimetro' && ok(m.V)) campos.push(campoNum('Leitura do voltímetro', m.V, 'V'));
            else if (['fonte_cc', 'bateria'].includes(c.tipo) && ok(m.I)) campos.push(campoNum('Corrente fornecida', m.I, 'A'));
            else if (['resistor', 'potenciometro', 'lampada', 'led', 'diodo', 'zener', 'capacitor', 'indutor', 'motor', 'fusivel'].includes(c.tipo)) {
                const querV = sorteio < 0.5;
                if (querV && ok(m.V)) campos.push(campoNum('Tensão sobre ele', m.V, 'V'));
                else if (ok(m.I)) campos.push(campoNum('Corrente que passa nele', m.I, 'A'));
                else if (ok(m.V)) campos.push(campoNum('Tensão sobre ele', m.V, 'V'));
            }
        }
        const nomes = NOMES[c.tipo] || NOMES[t.porta] || [t.nome];
        return {
            id: 'c:' + c.id, comp: c, bandas,
            nome: [t.nome, ...nomes.filter((n) => n !== t.nome)],
            pergunta: campos.length ? 'Que componente é este? Calcule também as grandezas pedidas (vale 4k7, 5 mA, 0,005…).' : 'Que componente é este?',
            dica: campos.some((x) => /Tensão|Corrente|Leitura/.test(x.rotulo)) ? 'use a lei de Ohm e os valores à vista' : '',
            campos,
            explicacao: (EXPLICA[c.tipo] || t.nome + '.') + (m && campos.length ? ` Simulado: ${si(Math.abs(m.V), 'V')} · ${si(Math.abs(m.I), 'A')}.` : ''),
        };
    }

    function banco() {
        return comps().filter((c) => !TIPOS[c.tipo].semRotulo || c.tipo === 'terra').map((c) => alvoComp(c));
    }

    function realcar(a) {
        camada.innerHTML = '';
        const c = a.comp;
        estilo.textContent = `#${svg.id}.el-preencher [data-rot="${c.id}"], #${svg.id}.el-preencher [data-leit="${c.id}"] { display: none; }`;
        const [x0, y0, x1, y1] = caixaMundo(c);
        let h = `<rect class="el-pr-realce" x="${x0 - 8}" y="${y0 - 8}" width="${x1 - x0 + 16}" height="${y1 - y0 + 16}" rx="7"/>`
            + `<g transform="translate(${(x0 + x1) / 2} ${y0 - 22})"><circle class="el-pr-marca" r="11"/><text class="el-pr-marca-tx" text-anchor="middle" y="5">?</text></g>`;
        if (a.bandas) {
            const trans = `translate(${c.x} ${c.y}) rotate(${(c.rot || 0) * 90}) scale(${c.esp ? -1 : 1} 1)`;
            const xs = a.bandas.length === 5 ? [-15, -10, -5, 1, 12] : [-14, -8, -2, 10];
            h += `<g transform="${trans}" pointer-events="none"><rect x="-20" y="-8" width="40" height="16" fill="#d9c49a" stroke="#d6d9e2" stroke-width="2"/>`
                + xs.map((x, k) => `<rect x="${x}" y="-8" width="3.6" height="16" fill="${a.bandas[k]}"/>`).join('') + '</g>';
        }
        camada.innerHTML = h;
    }

    function entrar() {
        if (ligado) return;
        ligado = true;
        rodavaAntes = ctx.rodando();
        ctx.definirRodando(false);
        svg.classList.add('el-preencher');
    }
    function sair() {
        camada.innerHTML = '';
        estilo.textContent = '';
        atual = null;
        extras = [];
        if (!ligado) return;
        ligado = false;
        svg.classList.remove('el-preencher');
        if (exemplo) { const d = exemplo; exemplo = null; ctx.aplicarDados(d); }
        ctx.definirRodando(rodavaAntes);
    }

    // valores com prefixo SI (4k7, 5 mA, 0,005 A…): correção própria do campo (vale ao digitar e ao conferir)
    function comSI(a) {
        (a.campos || []).forEach((c) => {
            if (!c.si || c.corrigir) return;
            c.corrigir = (valor) => {
                const v = lerSI(String(valor).replace(/ohms?|Ω/gi, '').trim());
                if (v == null) return corrigirResposta(valor, c.aceitos);
                return Math.abs(Math.abs(v) - c.si.valor) / (c.si.valor || 1) <= c.si.tol ? 1 : 0;
            };
        });
        return a;
    }

    const pr = modoPreencher({
        titulo: 'Preencher · circuitos',
        quantas: 10,
        alvos: () => [...banco().filter((a) => !extras.some((x) => x.id === a.id)), ...extras].map(comSI),
        destacar: (a) => { entrar(); atual = a; realcar(a); },
        limpar: sair,
    });


    function iniciar() {
        if (!pr.ativo() && !comps().length) {
            exemplo = ctx.obterDados();
            ctx.carregarExemplo();
            aviso('A bancada está vazia: carreguei um circuito de exemplo só para esta rodada.');
            setTimeout(() => { pr.iniciar(); if (!pr.ativo()) sair(); }, 400); // deixa a simulação chegar ao regime
            return;
        }
        pr.iniciar();
    }
    function perguntarComp(c) {
        if (!pr.ativo() || !c) return;
        const a = alvoComp(c);
        extras = extras.filter((x) => x.id !== a.id);
        extras.push(a);
        pr.perguntar(a.id);
    }

    return {
        iniciar, sair: () => pr.sair(), ativo: () => pr.ativo(), perguntarComp,
        projetoReal: () => exemplo,
        clicar(e) {
            if (!pr.ativo() || e.button !== 0) return false;
            pendente = { x: e.clientX, y: e.clientY };
            return true;
        },
        soltar(e) {
            const p = pendente;
            pendente = null;
            if (!p) return false;
            if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) return true;
            const g = e.target.closest?.('.el-c');
            const c = g && comps().find((k) => k.id === g.dataset.id);
            if (c) perguntarComp(c);
            return true;
        },
    };
}
