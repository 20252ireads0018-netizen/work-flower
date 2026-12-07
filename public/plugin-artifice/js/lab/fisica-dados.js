/*
 * Dados do laboratório de Física: cenários prontos e conteúdo teórico (texto próprio, com referências).
 * Cenário: { nome, g?, ar?, cam:{x,y,s}, corpos:[spec], vinculos:[spec] } — ids locais, o laboratório renumera.
 */

const R = Math.PI / 180;
const CHAO = (o = {}) => ({ id: 1, tipo: 'chao', x: 0, y: -0.5, ...o });

export const CENARIOS = [
    {
        id: 'queda', nome: 'Queda livre',
        cam: { x: 0, y: 10, s: 30 },
        corpos: [CHAO(), { id: 2, tipo: 'bola', nome: 'Bola', x: -2, y: 20, e: 0.5 }, { id: 3, tipo: 'caixa', nome: 'Caixa', x: 2, y: 10.4, m: 10 }],
    },
    {
        id: 'carro', nome: 'Lançamento vertical do carro',
        cam: { x: 0, y: 11, s: 26 },
        corpos: [CHAO(), { id: 2, tipo: 'carro', nome: 'Carro', x: 0, y: 0, vy: 20, apoiar: true }],
    },
    {
        id: 'obliquo', nome: 'Lançamento oblíquo (45°)',
        cam: { x: 6, y: 9, s: 20 },
        corpos: [CHAO(), { id: 2, tipo: 'bola', nome: 'Projétil', x: -15, y: 0.25, vx: 20 * Math.cos(45 * R), vy: 20 * Math.sin(45 * R), e: 0.3, mu: 0.8 },
            { id: 3, tipo: 'alvo', x: -15 + 400 / 9.81, y: 0.7 }],
    },
    {
        id: 'rampa', nome: 'Plano inclinado com atrito',
        cam: { x: 1, y: 3, s: 55 },
        construir() {
            const b = 8, ang = 30, h = b * Math.tan(ang * R), x0 = -4;
            const f = 0.85, px = x0 + f * b, py = f * h, l = 0.6;
            return {
                corpos: [CHAO(), { id: 2, tipo: 'rampa', x: x0 + b / 3, y: h / 3, p: { b, ang, esp: true }, mu: 0.3 },
                    { id: 3, tipo: 'caixa', nome: 'Bloco', m: 5, mu: 0.3, p: { l, h: l }, a: -ang * R,
                        x: (x0 + b) - f * b + Math.sin(-ang * R) * 0 + (l / 2) * Math.sin(ang * R), y: py + (l / 2) * Math.cos(ang * R) }],
            };
        },
    },
    {
        id: 'pendulo', nome: 'Pêndulo simples',
        cam: { x: 0, y: 5, s: 55 },
        construir() {
            const ay = 9, L1 = 4, L2 = 1, t = 15 * R;
            return {
                corpos: [CHAO(), { id: 2, tipo: 'suporte', x: 0, y: ay, p: { l: 3 } },
                    { id: 3, tipo: 'bola', nome: 'Pêndulo L = 4 m', m: 1, p: { r: 0.2 }, x: -0.8 + L1 * Math.sin(t), y: ay - L1 * Math.cos(t), e: 0.5 },
                    { id: 4, tipo: 'bola', nome: 'Pêndulo L = 1 m', m: 1, cor: '#4de2c5', p: { r: 0.15 }, x: 0.9 + L2 * Math.sin(t), y: ay - L2 * Math.cos(t), e: 0.5 }],
                vinculos: [{ id: 5, tipo: 'corda', a: 2, pa: { x: -0.8, y: 0 }, b: 3, L: L1 }, { id: 6, tipo: 'corda', a: 2, pa: { x: 0.9, y: 0 }, b: 4, L: L2 }],
            };
        },
    },
    {
        id: 'mola', nome: 'Massa-mola (MHS)',
        cam: { x: 0, y: 5, s: 60 },
        construir() {
            const ay = 8, k = 40, m = 1, L0 = 2, x = m * 9.81 / k + 0.5;
            return {
                corpos: [CHAO(), { id: 2, tipo: 'suporte', x: 0, y: ay },
                    { id: 3, tipo: 'caixa', nome: 'Massa 1 kg', m, p: { l: 0.4, h: 0.4 }, x: 0, y: ay - 0.06 - L0 - x - 0.2, travaRot: true }],
                vinculos: [{ id: 4, tipo: 'mola', a: 2, pa: { x: 0, y: -0.06 }, b: 3, pb: { x: 0, y: 0.2 }, k, L0, c: 0 }],
            };
        },
    },
    {
        id: 'atrito', nome: 'Atrito: bloco freando',
        cam: { x: 2, y: 2, s: 50 },
        corpos: [CHAO({ mu: 0.4 }), { id: 2, tipo: 'caixa', nome: 'Bloco', m: 5, mu: 0.4, p: { l: 0.6, h: 0.6 }, x: -4, y: 0.3, vx: 6 }],
    },
    {
        id: 'elastica', nome: 'Colisão elástica',
        cam: { x: 0, y: 2, s: 50 },
        corpos: [CHAO({ mu: 0 }), { id: 2, tipo: 'caixa', nome: 'Carrinho A', m: 1, e: 1, mu: 0, p: { l: 0.6, h: 0.4 }, x: -5, y: 0.2, vx: 4 },
            { id: 3, tipo: 'caixa', nome: 'Carrinho B', m: 1, e: 1, mu: 0, cor: '#4de2c5', p: { l: 0.6, h: 0.4 }, x: 0, y: 0.2 }],
    },
    {
        id: 'inelastica', nome: 'Colisão perfeitamente inelástica',
        cam: { x: 0, y: 2, s: 50 },
        corpos: [CHAO({ mu: 0 }), { id: 2, tipo: 'caixa', nome: 'Carrinho A', m: 2, e: 0, mu: 0, p: { l: 0.6, h: 0.4 }, x: -5, y: 0.2, vx: 4 },
            { id: 3, tipo: 'caixa', nome: 'Carrinho B', m: 2, e: 0, mu: 0, cor: '#4de2c5', p: { l: 0.6, h: 0.4 }, x: 0, y: 0.2 }],
    },
    {
        id: 'berco', nome: 'Pêndulo de Newton (simplificado)',
        cam: { x: 0, y: 5.5, s: 80 },
        construir() {
            const ay = 7, L = 3, r = 0.25, n = 5, gap = 0.002, passo = 2 * r + gap, corpos = [CHAO(), { id: 2, tipo: 'suporte', x: 0, y: ay, p: { l: 3.2 } }], vinculos = [];
            for (let i = 0; i < n; i++) {
                const ax = (i - (n - 1) / 2) * passo; let x = ax, y = ay - L;
                if (i === 0) { const t = 35 * R; x = ax - L * Math.sin(t); y = ay - L * Math.cos(t); }
                corpos.push({ id: 10 + i, tipo: 'bola', nome: 'Esfera ' + (i + 1), m: 1, e: 1, mu: 0, cor: '#c0c6d4', p: { r }, x, y });
                vinculos.push({ id: 20 + i, tipo: 'corda', a: 2, pa: { x: ax, y: 0 }, b: 10 + i, L });
            }
            return { corpos, vinculos };
        },
    },
    {
        id: 'atwood', nome: 'Roldana (máquina de Atwood)',
        cam: { x: 0, y: 5, s: 60 },
        construir() {
            const ry = 8, r = 0.3;
            return {
                corpos: [CHAO(), { id: 2, tipo: 'roldana', x: 0, y: ry, p: { r } },
                    { id: 3, tipo: 'caixa', nome: 'm₁ = 2 kg', m: 2, p: { l: 0.4, h: 0.4 }, x: -r, y: 5, travaRot: true },
                    { id: 4, tipo: 'caixa', nome: 'm₂ = 3 kg', m: 3, cor: '#4de2c5', p: { l: 0.45, h: 0.45 }, x: r, y: 5, travaRot: true }],
                vinculos: [{ id: 5, tipo: 'roldana', roda: 2, a: 3, b: 4, L: 6 }],
            };
        },
    },
    {
        id: 'cargas', nome: 'Cargas elétricas (Coulomb, sem gravidade)',
        g: 0, cam: { x: 0, y: 3, s: 80 },
        corpos: [CHAO(), { id: 2, tipo: 'carga', nome: '+5 μC', q: 5, x: -1.5, y: 3, m: 0.1 },
            { id: 3, tipo: 'carga', nome: '−5 μC', q: -5, cor: '#8fb3ff', x: 1.5, y: 3, m: 0.1 }],
    },
];

/* Conteúdo: explicações próprias, curtas, com referência bibliográfica (capítulos aproximados, variam por edição). */
export const TOPICOS = [
    {
        nome: 'Cinemática',
        texto: 'Descreve o movimento sem perguntar a causa. No MRU a velocidade é constante; no MRUV a aceleração é constante. Perto da superfície da Terra, sem ar, todo corpo cai com a mesma aceleração g ≈ 9,81 m/s², independente da massa. No lançamento oblíquo os eixos são independentes: na horizontal o movimento é uniforme, na vertical é uniformemente variado.',
        formulas: ['x = x₀ + v·t (MRU)', 'v = v₀ + a·t', 'x = x₀ + v₀t + ½at²', 'v² = v₀² + 2aΔx (Torricelli)', 'hₘₐₓ = v₀²/(2g)   t_sub = v₀/g', 'vₓ = v₀cosθ   vᵧ = v₀senθ − g·t', 'A = v₀²·sen2θ / g'],
        ref: 'Halliday, Resnick & Walker, Fundamentos de Física, v.1, cap. 2–4; Young & Freedman, Física I, cap. 2–3; Nussenzveig, Curso de Física Básica, v.1, cap. 2–3.',
    },
    {
        nome: 'Leis de Newton e atrito',
        texto: '1ª lei: sem força resultante, a velocidade não muda. 2ª lei: a força resultante é igual à massa vezes a aceleração. 3ª lei: forças aparecem aos pares, iguais e opostas, em corpos diferentes. O atrito seco depende da força normal: o estático segura até μₑN; o cinético vale μ꜀N e se opõe ao deslizamento. No plano inclinado decompomos o peso em uma parte paralela (mg senθ) e outra perpendicular (mg cosθ) à superfície.',
        formulas: ['ΣF = m·a', 'P = m·g', 'Fat ≤ μₑN (repouso)   Fat = μ꜀N (deslizando)', 'P∥ = mg senθ   N = mg cosθ', 'a = g(senθ − μcosθ) (descendo o plano)', 'a = −μg (freando no plano horizontal)', 'F_ar = ½ρC_dAv²   v_t = √(2mg/(ρC_dA))'],
        ref: 'Halliday, Resnick & Walker, Fundamentos de Física, v.1, cap. 5–6; Young & Freedman, Física I, cap. 4–5; Tipler & Mosca, Física para Cientistas e Engenheiros, v.1, cap. 4–5.',
    },
    {
        nome: 'Trabalho e energia',
        texto: 'Trabalho é a transferência de energia feita por uma força ao longo de um deslocamento. O teorema trabalho–energia diz que o trabalho total muda a energia cinética. Forças conservativas (peso, mola, elétrica) guardam energia potencial; sem atrito nem ar, a energia mecânica (Ec + Ep) se conserva. Atrito e colisões inelásticas convertem parte dela em calor e deformação: aqui ela aparece como "dissipada".',
        formulas: ['W = F·d·cosθ', 'Ec = ½mv²', 'Ep = mgh', 'Epel = ½kx²', 'W_total = ΔEc', 'Eₘ = Ec + Ep = constante (só forças conservativas)', 'v = √(2gh) (queda a partir do repouso)'],
        ref: 'Halliday, Resnick & Walker, Fundamentos de Física, v.1, cap. 7–8; Young & Freedman, Física I, cap. 6–7; Nussenzveig, Curso de Física Básica, v.1, cap. 6–7.',
    },
    {
        nome: 'Quantidade de movimento e colisões',
        texto: 'A quantidade de movimento p = mv de um sistema isolado se conserva, inclusive numa colisão, porque as forças internas se cancelam aos pares. A energia cinética só se conserva na colisão elástica. O coeficiente de restituição e compara a velocidade relativa de afastamento com a de aproximação: e = 1 elástica, 0 < e < 1 parcialmente inelástica, e = 0 perfeitamente inelástica (os corpos seguem juntos).',
        formulas: ['p = m·v', 'J = F·Δt = Δp (impulso)', 'm₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′', 'e = (v₂′ − v₁′)/(v₁ − v₂)', 'v′ = (m₁v₁ + m₂v₂)/(m₁ + m₂) (e = 0)'],
        ref: 'Halliday, Resnick & Walker, Fundamentos de Física, v.1, cap. 9; Young & Freedman, Física I, cap. 8; Nussenzveig, Curso de Física Básica, v.1, cap. 8–9.',
    },
    {
        nome: 'Rotação e rolamento',
        texto: 'Corpos extensos também giram: o torque faz o papel da força e o momento de inércia, o da massa. Um disco que rola sem deslizar por um plano inclinado acelera menos que um bloco sem atrito, porque parte da energia vai para a rotação.',
        formulas: ['τ = I·α', 'Ec = ½mv² + ½Iω²', 'I_disco = ½mr²', 'a = ⅔·g·senθ (disco rolando sem deslizar)'],
        ref: 'Halliday, Resnick & Walker, Fundamentos de Física, v.1, cap. 10–11; Young & Freedman, Física I, cap. 9–10; Tipler & Mosca, v.1, cap. 9–10.',
    },
    {
        nome: 'Movimento harmônico simples (MHS)',
        texto: 'Quando a força restauradora é proporcional ao deslocamento, o movimento é senoidal e o período não depende da amplitude. Na mola isso é exato (lei de Hooke); no pêndulo simples vale para ângulos pequenos (até uns 15°, o erro fica abaixo de 0,5%). A energia troca entre cinética e potencial a cada meio ciclo.',
        formulas: ['F = −k·x (Hooke)', 'T = 2π√(m/k) (massa-mola)', 'T = 2π√(L/g) (pêndulo, ângulos pequenos)', 'x(t) = A·cos(ωt + φ)   ω = 2π/T', 'Eₘ = ½kA²'],
        ref: 'Halliday, Resnick & Walker, Fundamentos de Física, v.2, cap. 15; Young & Freedman, Física II, cap. 14; Nussenzveig, Curso de Física Básica, v.2, cap. 3; Tipler & Mosca, v.1, cap. 14.',
    },
    {
        nome: 'Gravitação',
        texto: 'Toda massa atrai toda massa com força proporcional ao produto das massas e inversamente proporcional ao quadrado da distância. Perto da superfície de um planeta essa força é praticamente constante e vira o peso P = mg, com g = GM/R². Por isso g muda de planeta para planeta: 9,81 m/s² na Terra, 1,62 na Lua e 3,71 em Marte.',
        formulas: ['F = G·m₁m₂/r²', 'G = 6,674·10⁻¹¹ N·m²/kg²', 'g = G·M/R²', 'v_orbital = √(GM/r)'],
        ref: 'Halliday, Resnick & Walker, Fundamentos de Física, v.2, cap. 13; Young & Freedman, Física II, cap. 13; Nussenzveig, Curso de Física Básica, v.1, cap. 10; Tipler & Mosca, v.1, cap. 11.',
    },
    {
        nome: 'Força elétrica (Coulomb)',
        texto: 'Cargas de mesmo sinal se repelem e de sinais opostos se atraem, com força que cai com o quadrado da distância, como na gravitação, mas muito mais intensa. Aqui as cargas são dadas em microcoulombs (μC).',
        formulas: ['F = k·|q₁q₂|/r²', 'k = 8,99·10⁹ N·m²/C²', 'U = k·q₁q₂/r'],
        ref: 'Halliday, Resnick & Walker, Fundamentos de Física, v.3, cap. 21; Young & Freedman, Física III, cap. 21; Nussenzveig, Curso de Física Básica, v.3, cap. 2; Tipler & Mosca, v.2, cap. 21.',
    },
];
