/*
 * Mecanismos prontos (modelos para carregar). Coordenadas em mm; eixos horizontais ao longo de Z salvo indicação.
 * `liga: [i, j]` aponta para índices dentro do próprio modelo (correias e correntes).
 */
const mancal = (x, y, z, d, extra = {}) => ({ tipo: 'mancal', nome: 'Mancal', pos: [x, y, z], p: { d, H: y, L: 50, B: 12 }, ...extra });
const XAXIS = [0, 90, 0];

export const MECANISMOS = [
    {
        id: 'trem', nome: 'Trem de engrenagens (i = 6)',
        texto: 'Dois pares de engrenagens retas m = 2 em série: 40/20 × 45/15 = 6. O eixo intermediário leva duas engrenagens (trem composto).',
        pecas: [
            { tipo: 'eixo', nome: 'Eixo de entrada', pos: [0, 70, 10], p: { d: 12, L: 90 }, motor: true },
            { tipo: 'eixo', nome: 'Eixo intermediário', pos: [60, 70, 10], p: { d: 12, L: 90 } },
            { tipo: 'eixo', nome: 'Eixo de saída', pos: [120, 70, 10], p: { d: 12, L: 90 }, saida: true },
            { tipo: 'engrenagem', nome: 'Pinhão z20', pos: [0, 70, 20], p: { m: 2, z: 20, b: 12, furo: 12 } },
            { tipo: 'engrenagem', nome: 'Coroa z40', mat: 'latao', pos: [60, 70, 20], p: { m: 2, z: 40, b: 12, furo: 12 } },
            { tipo: 'engrenagem', nome: 'Pinhão z15', pos: [60, 70, 0], p: { m: 2, z: 15, b: 12, furo: 12 } },
            { tipo: 'engrenagem', nome: 'Coroa z45', mat: 'latao', pos: [120, 70, 0], p: { m: 2, z: 45, b: 12, furo: 12 } },
            mancal(0, 70, -25, 12), mancal(0, 70, 45, 12),
            mancal(60, 70, -25, 12), mancal(60, 70, 45, 12),
            mancal(120, 70, -25, 12), mancal(120, 70, 45, 12),
        ],
    },
    {
        id: 'semfim', nome: 'Redutor sem-fim (i = 30)',
        texto: 'Sem-fim de 1 entrada e coroa de 30 dentes, eixos a 90°: i = z/entradas = 30. Distância entre eixos (dp + m·z)/2 = 40 mm. O torque de saída é alto: o eixo da coroa precisa ser mais grosso (Ø20).',
        pecas: [
            { tipo: 'eixo', nome: 'Eixo do sem-fim', pos: [0, 50, 0], rot: XAXIS, p: { d: 10, L: 140 }, motor: true },
            { tipo: 'semfim', nome: 'Sem-fim', pos: [0, 50, 0], rot: XAXIS, p: { m: 2, entradas: 1, dp: 20, L: 60, furo: 10 } },
            { tipo: 'eixo', nome: 'Eixo da coroa', pos: [0, 90, 0], p: { d: 20, L: 80 }, saida: true },
            { tipo: 'coroa', nome: 'Coroa z30', pos: [0, 90, 0], p: { m: 2, z: 30, b: 16, furo: 20 } },
            mancal(-55, 50, 0, 10, { rot: XAXIS }), mancal(55, 50, 0, 10, { rot: XAXIS }),
            mancal(0, 90, -30, 20), mancal(0, 90, 30, 20),
        ],
    },
    {
        id: 'biela', nome: 'Biela-manivela e pistão',
        texto: 'A manivela (r = 25) gira com o eixo e a biela (L = 90) converte a rotação em translação do pistão: x = r·cosθ + √(L² − r²·sen²θ). Curso = 2r.',
        pecas: [
            { tipo: 'eixo', nome: 'Virabrequim', pos: [0, 80, 0], p: { d: 16, L: 120 }, motor: true },
            mancal(0, 80, -45, 16, { p: { d: 16, H: 80, L: 60, B: 12 } }), mancal(0, 80, 10, 16, { p: { d: 16, H: 80, L: 60, B: 12 } }),
            { tipo: 'volante', nome: 'Volante', pos: [0, 80, -15], p: { D: 120, b: 20, aro: 14, furo: 16 } },
            { tipo: 'biela', nome: 'Biela-manivela', pos: [0, 80, 30], p: { r: 25, L: 90, d: 10, e: 10, furo: 16 }, saida: true },
            { tipo: 'pistao', nome: 'Pistão e cilindro', pos: [60, 80, 41], rot: XAXIS, p: { D: 40, Lc: 100, hp: 30 } },
            { tipo: 'suporte', nome: 'Apoio do cilindro', pos: [110, 28, 41], p: { L: 100, H: 56, B: 40 } },
        ],
    },
    {
        id: 'came', nome: 'Came e seguidor',
        texto: 'Came de perfil cicloidal (pera) com curso de 15 mm: a cada volta o seguidor sobe e desce uma vez, com aceleração finita nas transições.',
        pecas: [
            { tipo: 'eixo', nome: 'Eixo de comando', pos: [0, 70, -10], p: { d: 12, L: 70 }, motor: true },
            mancal(0, 70, -38, 12), mancal(0, 70, -15, 12),
            { tipo: 'came', nome: 'Came', pos: [0, 70, 15], p: { perfil: 1, rb: 25, h: 15, e: 12, furo: 12 }, saida: true },
            { tipo: 'seguidor', nome: 'Seguidor', pos: [0, 95, 15], rot: [-90, 0, 0], p: { d: 10, L: 80, rr: 6 } },
            { tipo: 'suporte', nome: 'Coluna da guia', pos: [0, 80.5, 36], p: { L: 20, H: 161, B: 20 } },
        ],
    },
    {
        id: 'polia', nome: 'Polias e correia (i = 2)',
        texto: 'Correia em V aberta: as polias giram no mesmo sentido e a velocidade periférica é igual, n1·d1 = n2·d2, logo i = d2/d1 = 120/60 = 2.',
        pecas: [
            { tipo: 'eixo', nome: 'Eixo motor', pos: [0, 90, -10], p: { d: 12, L: 80 }, motor: true },
            { tipo: 'eixo', nome: 'Eixo movido', pos: [200, 90, -10], p: { d: 12, L: 80 }, saida: true },
            { tipo: 'polia', nome: 'Polia motora Ø60', pos: [0, 90, 0], p: { d: 60, b: 20, furo: 12 } },
            { tipo: 'polia', nome: 'Polia movida Ø120', pos: [200, 90, 0], p: { d: 120, b: 20, furo: 12 } },
            { tipo: 'correia', nome: 'Correia', liga: [2, 3], p: { b: 12, e: 6 } },
            mancal(0, 90, -35, 12), mancal(0, 90, 20, 12), mancal(200, 90, -35, 12), mancal(200, 90, 20, 12),
        ],
    },
    {
        id: 'corrente', nome: 'Rodas dentadas e corrente (i = 2)',
        texto: 'Corrente de rolos de passo 12,7 mm (1/2"): i = z2/z1 = 30/15 = 2, as rodas giram no mesmo sentido.',
        pecas: [
            { tipo: 'eixo', nome: 'Eixo motor', pos: [0, 90, -10], p: { d: 12, L: 80 }, motor: true },
            { tipo: 'eixo', nome: 'Eixo movido', pos: [180, 90, -10], p: { d: 12, L: 80 }, saida: true },
            { tipo: 'rodaDentada', nome: 'Roda z15', pos: [0, 90, 0], p: { passo: 12.7, z: 15, b: 7, furo: 12 } },
            { tipo: 'rodaDentada', nome: 'Roda z30', pos: [180, 90, 0], p: { passo: 12.7, z: 30, b: 7, furo: 12 } },
            { tipo: 'corrente', nome: 'Corrente', liga: [2, 3], p: { b: 8 } },
            mancal(0, 90, -35, 12), mancal(0, 90, 20, 12), mancal(180, 90, -35, 12), mancal(180, 90, 20, 12),
        ],
    },
    {
        id: 'cremalheira', nome: 'Pinhão e cremalheira',
        texto: 'Converte rotação em translação: a cada volta o pinhão avança a cremalheira π·m·z = 125,7 mm (m = 2, z = 20).',
        pecas: [
            { tipo: 'eixo', nome: 'Eixo do pinhão', pos: [0, 80, 0], p: { d: 12, L: 80 }, motor: true },
            { tipo: 'engrenagem', nome: 'Pinhão z20', pos: [0, 80, 0], p: { m: 2, z: 20, b: 16, furo: 12 } },
            { tipo: 'cremalheira', nome: 'Cremalheira', pos: [0, 60, 0], p: { m: 2, L: 300, b: 16, H: 20 }, saida: true },
            { tipo: 'suporte', nome: 'Guia da cremalheira', pos: [0, 20, 0], p: { L: 320, H: 40, B: 30 } },
            mancal(0, 80, -28, 12, { p: { d: 12, H: 80, L: 50, B: 12 } }), mancal(0, 80, 28, 12, { p: { d: 12, H: 80, L: 50, B: 12 } }),
        ],
    },
    {
        id: 'conica', nome: 'Par cônico a 90° (i = 2)',
        texto: 'Engrenagens cônicas transmitem movimento entre eixos concorrentes. Os ápices dos cones primitivos coincidem; tg δ1 = z1/z2.',
        pecas: [
            { tipo: 'eixo', nome: 'Eixo de entrada', pos: [0, 80, -30], p: { d: 12, L: 80 }, motor: true },
            { tipo: 'conica', nome: 'Cônica z16', pos: [0, 80, 0], p: { m: 2, z: 16, zPar: 32, b: 10, furo: 12 } },
            { tipo: 'conica', nome: 'Cônica z32', mat: 'latao', pos: [16, 80, 32], rot: [0, -90, 0], p: { m: 2, z: 32, zPar: 16, b: 10, furo: 12 } },
            { tipo: 'eixo', nome: 'Eixo de saída', pos: [50, 80, 32], rot: XAXIS, p: { d: 12, L: 80 }, saida: true },
            mancal(0, 80, -60, 12, { p: { d: 12, H: 80, L: 50, B: 12 } }), mancal(0, 80, -20, 12, { p: { d: 12, H: 80, L: 50, B: 12 } }),
            mancal(40, 80, 32, 12, { rot: XAXIS, p: { d: 12, H: 80, L: 50, B: 12 } }), mancal(80, 80, 32, 12, { rot: XAXIS, p: { d: 12, H: 80, L: 50, B: 12 } }),
        ],
    },
];
