/*
 * Bancada de circuitos — circuitos prontos (modelos) e conteúdo teórico.
 * Cada modelo é uma função (b) => { titulo, nota, sim? } que monta o circuito com o construtor b:
 *   b.c(tipo, x, y, { rot, esp, p, rotulo })  → componente
 *   b.t(comp, k)                              → posição do terminal k
 *   b.f(p1, p2, dobra = 'h'|'v')              → fio ortogonal
 *   b.osc(comp, 'V'|'I'|'P')                  → canal do osciloscópio
 */

export const MODELOS = [
    {
        id: 'led', titulo: 'LED com resistor', nota: 'R = (V − Vf)/I: com 5 V, LED vermelho (≈1,8 V) e 220 Ω, I ≈ 14,5 mA.',
        montar(b) {
            const v = b.c('fonte_cc', 0, 0, { p: { V: 5 } });
            const r = b.c('resistor', 80, -40, { p: { R: 220 } });
            const a = b.c('amperimetro', 200, -40);
            const l = b.c('led', 280, 0, { rot: 1, p: { cor: 'vermelho' } });
            b.c('terra', 0, 40);
            b.f(b.t(v, 0), b.t(r, 0)); b.f(b.t(r, 1), b.t(a, 0)); b.f(b.t(a, 1), b.t(l, 0)); b.f(b.t(l, 1), b.t(v, 1));
            b.osc(l, 'I');
        },
    },
    {
        id: 'divisor', titulo: 'Divisor de tensão', nota: 'Vsaída = V · R2/(R1 + R2) = 12 · 2k/3k = 8 V.',
        montar(b) {
            const v = b.c('fonte_cc', 0, 0, { p: { V: 12 } });
            const r1 = b.c('resistor', 120, -60, { rot: 1, p: { R: 1000 } });
            const r2 = b.c('resistor', 120, 60, { rot: 1, p: { R: 2000 } });
            const vm = b.c('voltimetro', 220, 60, { rot: 1 });
            b.c('terra', 0, 100);
            b.f(b.t(v, 0), b.t(r1, 0), 'v'); b.f(b.t(r1, 1), b.t(r2, 0)); b.f(b.t(r2, 1), b.t(v, 1), 'h');
            b.f(b.t(r2, 0), b.t(vm, 0)); b.f(b.t(r2, 1), b.t(vm, 1));
        },
    },
    {
        id: 'serie-paralelo', titulo: 'Série e paralelo de resistores', nota: 'R2 ∥ R3 = 1 kΩ; Req = R1 + 1 kΩ = 2 kΩ; I = 10 V / 2 kΩ = 5 mA, dividida igualmente entre R2 e R3.',
        montar(b) {
            const v = b.c('fonte_cc', 0, 0, { p: { V: 10 } });
            const r1 = b.c('resistor', 80, -40, { p: { R: 1000 } });
            const r2 = b.c('resistor', 200, 0, { rot: 1, p: { R: 2000 } });
            const r3 = b.c('resistor', 280, 0, { rot: 1, p: { R: 2000 } });
            b.c('terra', 0, 40);
            b.f(b.t(v, 0), b.t(r1, 0)); b.f(b.t(r1, 1), b.t(r2, 0)); b.f(b.t(r2, 0), b.t(r3, 0));
            b.f(b.t(r3, 1), b.t(r2, 1)); b.f(b.t(r2, 1), b.t(v, 1));
        },
    },
    {
        id: 'wheatstone', titulo: 'Ponte de Wheatstone', nota: 'Equilibrada quando R1·R4 = R2·R3: o voltímetro central marca 0 V. Mude R4 para desequilibrar.',
        montar(b) {
            const v = b.c('fonte_cc', 0, 0, { p: { V: 10 } });
            const r1 = b.c('resistor', 100, -60, { rot: 1, p: { R: 1000 } });
            const r3 = b.c('resistor', 100, 60, { rot: 1, p: { R: 1000 } });
            const r2 = b.c('resistor', 260, -60, { rot: 1, p: { R: 2000 } });
            const r4 = b.c('resistor', 260, 60, { rot: 1, p: { R: 2000 } });
            const vm = b.c('voltimetro', 180, 0);
            b.c('terra', 0, 40);
            b.f(b.t(v, 0), b.t(r1, 0), 'v'); b.f(b.t(r1, 0), b.t(r2, 0));
            b.f(b.t(v, 1), b.t(r3, 1), 'v'); b.f(b.t(r3, 1), b.t(r4, 1));
            b.f(b.t(r1, 1), b.t(r3, 0)); b.f(b.t(r2, 1), b.t(r4, 0));
            b.f(b.t(vm, 0), [100, 0]); b.f(b.t(vm, 1), [260, 0]);
        },
    },
    {
        id: 'rc', titulo: 'RC: carga e descarga', nota: 'τ = R·C = 10 kΩ · 100 µF = 1 s. Em 1τ o capacitor chega a 63 % de V; em 5τ, a ~99 %. Abra S1 e feche S2 para descarregar.',
        sim: { vel: 1, janela: 6 },
        montar(b) {
            const v = b.c('fonte_cc', 0, 0, { p: { V: 10 } });
            const s1 = b.c('chave', 80, -40, { p: { fechada: true } });
            const r1 = b.c('resistor', 200, -40, { p: { R: 10000 } });
            const c1 = b.c('capacitor', 280, 0, { rot: 1, p: { C: 100e-6, Vmax: 16 } });
            const s2 = b.c('chave', 360, -40, { p: { fechada: false } });
            const r2 = b.c('resistor', 440, 0, { rot: 1, p: { R: 10000 } });
            b.c('terra', 0, 40);
            b.f(b.t(v, 0), b.t(s1, 0)); b.f(b.t(s1, 1), b.t(r1, 0)); b.f(b.t(r1, 1), b.t(c1, 0));
            b.f(b.t(c1, 0), b.t(s2, 0)); b.f(b.t(s2, 1), b.t(r2, 0)); b.f(b.t(r2, 1), b.t(c1, 1)); b.f(b.t(c1, 1), b.t(v, 1));
            b.osc(c1, 'V'); b.osc(c1, 'I');
        },
    },
    {
        id: 'rl', titulo: 'RL com diodo de roda livre', nota: 'τ = L/R = 10 H / 100 Ω = 0,1 s. Ao abrir S1, o diodo D1 dá caminho à corrente do indutor e evita o pico de tensão.',
        sim: { vel: 0.5, janela: 1 },
        montar(b) {
            const v = b.c('fonte_cc', 0, 0, { p: { V: 5 } });
            const s1 = b.c('chave', 80, -40, { p: { fechada: true } });
            const r1 = b.c('resistor', 200, -40, { p: { R: 100, Pmax: 0.5 } });
            const l1 = b.c('indutor', 280, 0, { rot: 1, p: { L: 10 } });
            const d1 = b.c('diodo', 360, 0, { rot: 3 });
            b.c('terra', 0, 40);
            b.f(b.t(v, 0), b.t(s1, 0)); b.f(b.t(s1, 1), b.t(r1, 0)); b.f(b.t(r1, 1), b.t(l1, 0));
            b.f(b.t(l1, 0), b.t(d1, 1)); b.f(b.t(l1, 1), b.t(d1, 0)); b.f(b.t(l1, 1), b.t(v, 1));
            b.osc(l1, 'I'); b.osc(l1, 'V');
        },
    },
    {
        id: 'passa-baixa', titulo: 'Filtro RC passa-baixa', nota: 'fc = 1/(2πRC) ≈ 159 Hz. A 100 Hz a saída cai pouco; suba a frequência da fonte e veja a amplitude cair e a fase atrasar.',
        sim: { vel: 0.02, janela: 0.03 },
        montar(b) {
            const v = b.c('fonte_ca', 0, 0, { p: { Vp: 5, f: 100 } });
            const r = b.c('resistor', 80, -40, { p: { R: 1000 } });
            const c = b.c('capacitor', 160, 0, { rot: 1, p: { C: 1e-6, polar: false, Vmax: 50 } });
            b.c('terra', 0, 40);
            b.f(b.t(v, 0), b.t(r, 0)); b.f(b.t(r, 1), b.t(c, 0)); b.f(b.t(c, 1), b.t(v, 1));
            b.osc(v, 'V'); b.osc(c, 'V');
        },
    },
    {
        id: 'meia-onda', titulo: 'Retificador de meia onda', nota: 'O diodo só conduz no semiciclo positivo: a carga recebe pulsos de pico ≈ Vp − 0,7 V.',
        sim: { vel: 0.02, janela: 0.05 },
        montar(b) {
            const v = b.c('fonte_ca', 0, 0, { p: { Vp: 12, f: 60 } });
            const d = b.c('diodo', 80, -40);
            const r = b.c('resistor', 160, 0, { rot: 1, p: { R: 1000 } });
            b.c('terra', 0, 40);
            b.f(b.t(v, 0), b.t(d, 0)); b.f(b.t(d, 1), b.t(r, 0)); b.f(b.t(r, 1), b.t(v, 1));
            b.osc(v, 'V'); b.osc(r, 'V');
        },
    },
    {
        id: 'ponte', titulo: 'Ponte de diodos com filtro', nota: 'Onda completa: dois diodos conduzem em cada semiciclo (queda ≈ 1,4 V). O capacitor segura a tensão; ondulação ≈ I/(2·f·C).',
        sim: { vel: 0.02, janela: 0.06 },
        montar(b) {
            const v = b.c('fonte_ca', 0, 0, { p: { Vp: 12, f: 60 } });
            const d1 = b.c('diodo', 120, -60, { rot: 3 });
            const d3 = b.c('diodo', 120, 60, { rot: 3 });
            const d2 = b.c('diodo', 240, -60, { rot: 3 });
            const d4 = b.c('diodo', 240, 60, { rot: 3 });
            const r = b.c('resistor', 320, 0, { rot: 1, p: { R: 1000 } });
            const c = b.c('capacitor', 400, 0, { rot: 1, p: { C: 470e-6, Vmax: 25 } });
            b.c('terra', 320, 100);
            b.f(b.t(d1, 0), b.t(d3, 1)); b.f(b.t(d2, 0), b.t(d4, 1));
            b.f(b.t(v, 0), [80, -40]); b.f([80, -40], [120, 0], 'v');
            b.f(b.t(v, 1), [0, 180]); b.f([0, 180], [200, 180]); b.f([200, 180], [200, 0]); b.f([200, 0], [240, 0]);
            b.f(b.t(d1, 1), b.t(d2, 1)); b.f(b.t(d2, 1), [320, -100]); b.f([320, -100], b.t(r, 0)); b.f([320, -100], b.t(c, 0), 'h');
            b.f(b.t(d3, 0), b.t(d4, 0)); b.f(b.t(d4, 0), [320, 100]); b.f(b.t(r, 1), [320, 100]); b.f(b.t(c, 1), [320, 100], 'v');
            b.osc(v, 'V'); b.osc(c, 'V');
        },
    },
    {
        id: 'transistor', titulo: 'Transistor como chave', nota: 'Com S1 fechada, Ib ≈ (9 − 0,7)/10 kΩ ≈ 0,83 mA; β·Ib ≫ Ic do LED, então Q1 satura e o LED acende. Abra S1: Q1 corta.',
        montar(b) {
            const v = b.c('fonte_cc', 0, 0, { p: { V: 9 } });
            const rc = b.c('resistor', 240, -120, { rot: 1, p: { R: 390 } });
            const l = b.c('led', 240, -40, { rot: 1, p: { cor: 'verde' } });
            const q = b.c('npn', 220, 40);
            const rb = b.c('resistor', 120, 40, { p: { R: 10000 } });
            const s = b.c('chave', 80, -40, { rot: 1, p: { fechada: true } });
            b.c('terra', 0, 40);
            b.f(b.t(v, 0), b.t(rc, 0), 'v'); b.f(b.t(rc, 1), b.t(l, 0)); b.f(b.t(l, 1), b.t(q, 1));
            b.f(b.t(rb, 1), b.t(q, 0)); b.f(b.t(s, 1), b.t(rb, 0)); b.f(b.t(s, 0), [80, -160]);
            b.f(b.t(q, 2), [0, 120], 'v'); b.f([0, 120], b.t(v, 1));
            b.osc(l, 'I');
        },
    },
    {
        id: 'meio-somador', titulo: 'Meio somador (portas lógicas)', nota: 'S = A ⊕ B e Vai-um = A · B. Clique nas entradas A e B para alternar entre 0 e 1.',
        montar(b) {
            const a = b.c('entrada', 0, -40, { rotulo: 'A' });
            const bb = b.c('entrada', 0, 40, { rotulo: 'B' });
            const x = b.c('xor', 200, -80);
            const e = b.c('and', 200, 80);
            const s = b.c('saida', 320, -80, { rotulo: 'S' });
            const co = b.c('saida', 320, 80, { rotulo: 'Cout' });
            b.f(b.t(a, 0), [120, -40]); b.f([120, -40], b.t(x, 0), 'v'); b.f([120, -40], b.t(e, 0), 'v');
            b.f(b.t(bb, 0), [80, 40]); b.f([80, 40], b.t(x, 1), 'v'); b.f([80, 40], b.t(e, 1), 'v');
            b.f(b.t(x, 2), b.t(s, 0)); b.f(b.t(e, 2), b.t(co, 0));
        },
    },
    {
        id: 'kirchhoff', titulo: 'Leis de Kirchhoff (duas malhas)', nota: 'LKC no nó central: I1 + I2 = I3 (5,4 + 1,2 = 6,6 mA). LKT em cada malha: a soma das tensões é zero.',
        montar(b) {
            const v1 = b.c('fonte_cc', 0, 40, { p: { V: 12 } });
            const v2 = b.c('fonte_cc', 480, 40, { p: { V: 9 } });
            const a1 = b.c('amperimetro', 80, 0, { rotulo: 'I1' });
            const r1 = b.c('resistor', 200, 0, { p: { R: 1000 } });
            const r2 = b.c('resistor', 360, 0, { p: { R: 2000 } });
            const a2 = b.c('amperimetro', 440, 0, { esp: true, rotulo: 'I2' });
            const r3 = b.c('resistor', 280, 60, { rot: 1, p: { R: 1000 } });
            const a3 = b.c('amperimetro', 280, 140, { rot: 1, rotulo: 'I3' });
            b.c('terra', 0, 180);
            b.f(b.t(v1, 0), b.t(a1, 0)); b.f(b.t(a1, 1), b.t(r1, 0)); b.f(b.t(r1, 1), b.t(r2, 0));
            b.f([280, 0], b.t(r3, 0));
            b.f(b.t(v1, 1), [0, 180]); b.f([0, 180], b.t(a3, 1)); b.f(b.t(a3, 1), [480, 180]); b.f([480, 180], b.t(v2, 1));
        },
    },
    {
        id: 'motor', titulo: 'Motor CC com fusível', nota: 'Na partida a corrente é V/Ra (rotor parado); com a rotação surge a força contraeletromotriz E = k·ω e a corrente cai.',
        sim: { vel: 0.5, janela: 1.5 },
        montar(b) {
            const v = b.c('bateria', 0, 0, { p: { V: 12 } });
            const f = b.c('fusivel', 80, -40, { p: { In: 5 } });
            const s = b.c('chave', 200, -40, { p: { fechada: true } });
            const m = b.c('motor', 280, 0, { rot: 1 });
            b.c('terra', 0, 40);
            b.f(b.t(v, 0), b.t(f, 0)); b.f(b.t(f, 1), b.t(s, 0)); b.f(b.t(s, 1), b.t(m, 0)); b.f(b.t(m, 1), b.t(v, 1));
            b.osc(m, 'I');
        },
    },
];

export const LIVROS = {
    boylestad: 'BOYLESTAD, R. L. Introdução à análise de circuitos. 13. ed. São Paulo: Pearson, 2019.',
    sadiku: 'ALEXANDER, C. K.; SADIKU, M. N. O. Fundamentos de circuitos elétricos. 5. ed. Porto Alegre: AMGH, 2013.',
    nilsson: 'NILSSON, J. W.; RIEDEL, S. A. Circuitos elétricos. 10. ed. São Paulo: Pearson, 2016.',
    sedra: 'SEDRA, A. S.; SMITH, K. C. Microeletrônica. 5. ed. São Paulo: Pearson, 2007.',
    nashelsky: 'BOYLESTAD, R. L.; NASHELSKY, L. Dispositivos eletrônicos e teoria de circuitos. 11. ed. São Paulo: Pearson, 2013.',
    tocci: 'TOCCI, R. J.; WIDMER, N. S.; MOSS, G. L. Sistemas digitais: princípios e aplicações. 11. ed. São Paulo: Pearson, 2011.',
};

export const LIVROS_CURTO = {
    boylestad: 'Boylestad, Introdução à análise de circuitos',
    sadiku: 'Alexander & Sadiku, Fundamentos de circuitos elétricos',
    nilsson: 'Nilsson & Riedel, Circuitos elétricos',
    sedra: 'Sedra & Smith, Microeletrônica',
    nashelsky: 'Boylestad & Nashelsky, Dispositivos eletrônicos e teoria de circuitos',
    tocci: 'Tocci, Widmer & Moss, Sistemas digitais',
};

/** Conteúdo: explicações próprias e curtas; referências com capítulo aproximado. */
export const CONTEUDO = [
    {
        titulo: 'Lei de Ohm', formula: 'V = R · I',
        texto: 'Num condutor ôhmico, a corrente é proporcional à tensão aplicada; a constante de proporcionalidade é a resistência, medida em ohms (Ω). Dobrar a tensão dobra a corrente. LEDs e diodos não são ôhmicos: a curva I×V deles é exponencial.',
        ref: [['boylestad', 'cap. 4'], ['sadiku', 'cap. 2']],
    },
    {
        titulo: 'Potência e energia', formula: 'P = V · I = R · I² = V² / R      E = P · t',
        texto: 'Potência é a taxa de conversão de energia, em watts. Num resistor ela vira calor; por isso cada resistor tem uma potência nominal (1/4 W, 1/2 W…) que não deve ser ultrapassada. Pela convenção do receptor, P > 0 é potência absorvida; uma fonte entregando energia aparece com P < 0.',
        ref: [['boylestad', 'cap. 4'], ['nilsson', 'cap. 1']],
    },
    {
        titulo: 'Leis de Kirchhoff (LKC e LKT)', formula: 'LKC: Σ I (entrando num nó) = 0      LKT: Σ V (ao longo de uma malha) = 0',
        texto: 'A LKC expressa a conservação da carga: tudo que entra num nó sai dele. A LKT expressa a conservação da energia: ao percorrer qualquer caminho fechado, as subidas e quedas de tensão se anulam. A Análise Nodal Modificada usada neste simulador escreve a LKC em cada nó e acrescenta uma equação para cada fonte de tensão.',
        ref: [['sadiku', 'cap. 2 e 3'], ['nilsson', 'cap. 2 e 4']],
    },
    {
        titulo: 'Associação de resistores', formula: 'Série: Req = R1 + R2 + …      Paralelo: 1/Req = 1/R1 + 1/R2 + …   (dois: R1·R2/(R1+R2))',
        texto: 'Em série a corrente é a mesma em todos e as tensões se somam. Em paralelo a tensão é a mesma e as correntes se somam. O equivalente em paralelo é sempre menor que o menor resistor do grupo.',
        ref: [['boylestad', 'cap. 5 e 6'], ['sadiku', 'cap. 2']],
    },
    {
        titulo: 'Divisores de tensão e de corrente', formula: 'Vx = V · Rx / (R1 + R2)      Ix = I · R_outro / (R1 + R2)',
        texto: 'Num divisor de tensão a tensão se reparte na proporção das resistências em série. Ele só vale "em vazio": uma carga ligada à saída fica em paralelo com R2 e abaixa a tensão. No divisor de corrente, o ramo de menor resistência recebe a maior parte.',
        ref: [['boylestad', 'cap. 5'], ['sadiku', 'cap. 2']],
    },
    {
        titulo: 'Thévenin e Norton', formula: 'Vth = V em aberto      Rth = Vth / I_curto      In = Vth / Rth',
        texto: 'Qualquer circuito linear visto por dois terminais equivale a uma fonte de tensão Vth em série com Rth (Thévenin) ou a uma fonte de corrente In em paralelo com Rth (Norton). Para achar Rth, anulam-se as fontes independentes (tensão vira curto, corrente vira aberto). A máxima transferência de potência ocorre com R_carga = Rth.',
        ref: [['sadiku', 'cap. 4'], ['nilsson', 'cap. 4'], ['boylestad', 'cap. 9']],
    },
    {
        titulo: 'Circuito RC e constante de tempo', formula: 'τ = R · C      carga: vC(t) = V (1 − e^(−t/τ))      descarga: vC(t) = V0 e^(−t/τ)',
        texto: 'O capacitor se opõe a variações bruscas de tensão (i = C dv/dt). Após 1τ ele chega a 63,2 % do valor final e, após 5τ, considera-se em regime. Em CC, depois de carregado, ele se comporta como circuito aberto.',
        ref: [['boylestad', 'cap. 10'], ['sadiku', 'cap. 7']],
    },
    {
        titulo: 'Circuito RL', formula: 'τ = L / R      iL(t) = (V/R)(1 − e^(−t/τ))      v = L di/dt',
        texto: 'O indutor se opõe a variações bruscas de corrente. Em CC, em regime, comporta-se como um curto. Interromper de repente a corrente de um indutor gera um pico de tensão (v = L di/dt): por isso se usa um diodo de roda livre em relés e motores.',
        ref: [['boylestad', 'cap. 11'], ['sadiku', 'cap. 7']],
    },
    {
        titulo: 'Corrente alternada: valor eficaz', formula: 'v(t) = Vp sen(ωt + φ)      ω = 2πf      Vef = Vp / √2',
        texto: 'O valor eficaz (RMS) de uma tensão alternada é o valor CC que dissiparia a mesma potência média num resistor. Os 127 V ou 220 V da tomada são valores eficazes: o pico de 127 V eficazes é cerca de 180 V.',
        ref: [['boylestad', 'cap. 13'], ['sadiku', 'cap. 9 e 11']],
    },
    {
        titulo: 'Reatância e impedância', formula: 'XC = 1/(ωC)      XL = ωL      Z = R + jX      |Z| = √(R² + X²)',
        texto: 'Em CA, capacitores e indutores limitam a corrente por meio da reatância, que depende da frequência. No capacitor a corrente adianta 90° em relação à tensão; no indutor, atrasa 90°. Um filtro RC passa-baixa tem frequência de corte fc = 1/(2πRC), onde a saída cai para 70,7 % (−3 dB).',
        ref: [['boylestad', 'cap. 14 e 15'], ['sadiku', 'cap. 9 e 14']],
    },
    {
        titulo: 'Fator de potência', formula: 'P = Vef · Ief · cos φ      S = Vef · Ief      Q = Vef · Ief · sen φ      FP = P / S',
        texto: 'Com defasagem φ entre tensão e corrente, só parte da potência aparente S (VA) realiza trabalho (P, em W); o resto oscila entre fonte e carga (Q, em var). Cargas indutivas, como motores, baixam o FP; corrige-se com capacitores em paralelo.',
        ref: [['boylestad', 'cap. 19'], ['sadiku', 'cap. 11']],
    },
    {
        titulo: 'Diodos, LEDs e Zener', formula: 'I = Is (e^(V/(n·VT)) − 1)      VT ≈ 25,9 mV      R_LED = (V − Vf) / I_LED',
        texto: 'O diodo conduz quando polarizado diretamente (≈0,7 V no silício) e bloqueia no sentido reverso. O LED é um diodo que emite luz, com queda maior (≈1,8 V no vermelho a ≈3 V no azul e branco) e precisa de resistor para limitar a corrente. O Zener é feito para trabalhar em ruptura reversa, mantendo a tensão quase constante em Vz — base de reguladores simples.',
        ref: [['sedra', 'cap. 3'], ['nashelsky', 'cap. 1 e 2']],
    },
    {
        titulo: 'Retificação', formula: 'Meia onda: Vcc ≈ Vp/π      Onda completa: Vcc ≈ 2Vp/π      ondulação ≈ I / (2 f C)',
        texto: 'Retificadores convertem CA em CC pulsante; um capacitor de filtro carrega nos picos e alimenta a carga entre eles. Na ponte de diodos, dois diodos conduzem em cada semiciclo, então a queda é de cerca de 1,4 V.',
        ref: [['sedra', 'cap. 3']],
    },
    {
        titulo: 'Transistor bipolar como chave', formula: 'Ic = β · Ib (ativa)      saturação: β·Ib > Ic,sat ≈ (Vcc − Vce,sat − V_carga) / Rc      Ib = (Vin − 0,7) / Rb',
        texto: 'No corte (Ib ≈ 0) o transistor é uma chave aberta; na saturação (Vce ≈ 0,1–0,2 V) é uma chave fechada. Para garantir saturação, projeta-se Ib com folga (2 a 10 vezes Ic/β). O simulador usa o modelo de Ebers-Moll.',
        ref: [['sedra', 'cap. 5']],
    },
    {
        titulo: 'Álgebra booleana e portas lógicas', formula: 'AND: A·B   OR: A+B   NOT: Ā   XOR: A⊕B = A·B̄ + Ā·B   De Morgan: (A·B)‾ = Ā + B̄',
        texto: 'Portas lógicas implementam funções booleanas. NAND e NOR são universais: qualquer função pode ser montada só com uma delas. O meio somador soma dois bits: a soma é A⊕B e o "vai-um" é A·B. Aqui as portas usam lógica de 5 V (nível 0 abaixo de 1,5 V, nível 1 acima de 3,5 V).',
        ref: [['tocci', 'cap. 3 e 4']],
    },
    {
        titulo: 'Como o simulador funciona', formula: 'G·v = i (MNA)      capacitor (Euler regressivo): i = (C/Δt)(v − v_anterior)',
        texto: 'A cada passo de tempo o circuito vira um sistema linear: resistores entram como condutâncias, fontes de tensão ganham uma incógnita de corrente, e capacitores e indutores viram uma condutância em paralelo com uma fonte de corrente que guarda a história. Diodos e transistores são linearizados e o sistema é resolvido de novo até convergir (Newton-Raphson). A solução usa eliminação gaussiana com pivoteamento parcial.',
        ref: [['nilsson', 'cap. 4'], ['sadiku', 'cap. 3']],
    },
];
