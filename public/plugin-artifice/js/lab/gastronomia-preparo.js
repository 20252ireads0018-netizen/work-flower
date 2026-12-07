/*
 * Cortes, métodos de cocção, temperos e recipientes do laboratório de Gastronomia.
 * Temperaturas e tempos são REFERÊNCIAS didáticas (variam com tamanho da peça, equipamento e receita).
 * Bibliografia: McGee, Comida & Cozinha; Ornellas, Técnica Dietética; Philippi, Nutrição e Técnica Dietética;
 * USDA FSIS (temperaturas internas seguras); ANVISA RDC 216/2004 (boas práticas).
 */

/** Formas / cortes. min = minutos de corte por 500 g (mão treinada, faca afiada). */
export const CORTES = {
    inteiro: { nome: 'Inteiro', min: 0, desc: 'Peça inteira, sem corte.' },
    file: { nome: 'Filé / bife', min: 4, desc: 'Peça plana de 1–3 cm, cortada contra as fibras.' },
    fatias: { nome: 'Fatias', min: 4, desc: 'Lâminas de 3–8 mm.' },
    rodelas: { nome: 'Rodelas', min: 3, desc: 'Discos transversais de 3–10 mm.' },
    cubos: { nome: 'Cubos (2 cm)', min: 6, desc: 'Cubos grandes, ~2 cm: ensopados e assados.' },
    macedonia: { nome: 'Macedônia (1 cm)', min: 8, desc: 'Cubos de ~1 cm: saladas e sopas.' },
    brunoise: { nome: 'Brunoise (3 mm)', min: 14, desc: 'Cubinhos de 2–3 mm: refogados, molhos finos.' },
    julienne: { nome: 'Julienne', min: 12, desc: 'Palitos finos (~2 mm × 5 cm).' },
    picado: { nome: 'Picado', min: 6, desc: 'Pedaços pequenos irregulares.' },
    ralado: { nome: 'Ralado', min: 5, desc: 'Passado no ralador (grosso ou fino).' },
    pure: { nome: 'Purê / creme', min: 6, desc: 'Amassado ou batido até liso (normalmente após cozido).' },
    folha: { nome: 'Folhas', min: 3, desc: 'Folhas inteiras ou rasgadas.' },
    graos: { nome: 'Grãos (montinho)', min: 0, desc: 'Grãos soltos.' },
    fios: { nome: 'Fios (massa)', min: 0, desc: 'Fios longos.' },
    po: { nome: 'Pó / farinha', min: 0, desc: 'Montinho de pó.' },
    molho: { nome: 'Molho / creme', min: 0, desc: 'Camada espessa.' },
    liquido: { nome: 'Líquido', min: 0, desc: 'Poça líquida.' },
};

/*
 * Métodos de preparo.
 * fator: multiplicador do peso líquido ao ficar pronto por grupo (prot = carnes/aves/peixes, veg = vegetais, outro).
 *        Grãos/leguminosas/massas em cocção úmida usam o fator de cocção do próprio alimento (absorvem água).
 * oleo: g de óleo absorvidos por 100 g de alimento cru (fritura, refogado…). gorduraPerdida: fração de lipídio que escorre.
 * min: tempo típico por grupo. visual: cor-alvo, mistura (0–1), aspecto.
 */
export const METODOS = {
    cru: { nome: 'Cru', temp: '—', meio: 'nenhum', min: { prot: 0, veg: 0, hidrata: 0, outro: 0 },
        fator: { prot: 1, veg: 1, outro: 1 }, oleo: 0, umido: false,
        efeito: 'Sem cocção: preserva vitaminas sensíveis ao calor (C, folato) e a textura crocante. Exige higienização rigorosa de vegetais e matéria-prima própria para consumo cru em proteínas.',
        visual: null },
    cozido: { nome: 'Cozido em água', temp: '100 °C (fervura) · 118 °C na pressão', meio: 'água', min: { prot: 60, veg: 12, hidrata: 20, outro: 10 },
        fator: { prot: 0.7, veg: 0.95, outro: 1 }, oleo: 0, umido: true,
        efeito: 'Calor úmido e uniforme a 100 °C: gelatiniza o amido (grãos incham absorvendo água), amolece fibras e transforma colágeno em gelatina em cortes duros. Não doura (sem Maillard). Vitaminas hidrossolúveis e minerais passam para a água — aproveite o caldo.',
        visual: { cor: '#f1ece2', mistura: 0.22, rugosidade: 0.45 } },
    vapor: { nome: 'A vapor', temp: '100 °C', meio: 'vapor', min: { prot: 15, veg: 7, hidrata: 25, outro: 10 },
        fator: { prot: 0.8, veg: 0.95, outro: 1 }, oleo: 0, umido: true,
        efeito: 'O alimento não fica imerso: perde menos vitaminas e minerais que na fervura e mantém cor e forma. Ótimo para peixes delicados e hortaliças.',
        visual: { cor: '#ffffff', mistura: 0.08, rugosidade: 0.4, saturar: 0.08 } },
    branqueado: { nome: 'Branqueado', temp: '100 °C + choque em água gelada', meio: 'água', min: { prot: 2, veg: 2, hidrata: 3, outro: 2 },
        fator: { prot: 0.95, veg: 1, outro: 1 }, oleo: 0, umido: true,
        efeito: 'Imersão rápida em água fervente seguida de choque térmico: inativa enzimas que escurecem e degradam (útil antes de congelar), fixa o verde da clorofila, facilita pelar tomate e amêndoa.',
        visual: { cor: '#ffffff', mistura: 0, rugosidade: 0.35, saturar: 0.18 } },
    refogado: { nome: 'Refogado', temp: '120–160 °C (pouca gordura)', meio: 'gordura + umidade', min: { prot: 12, veg: 8, hidrata: 3, outro: 4 },
        fator: { prot: 0.75, veg: 0.85, outro: 1 }, oleo: 3, umido: false,
        efeito: 'Pouca gordura e fogo moderado, às vezes com tampa: amacia e libera aromas (alho, cebola) sem dourar muito. Compostos aromáticos lipossolúveis passam para a gordura e perfumam o prato.',
        visual: { cor: '#d9b25a', mistura: 0.18, rugosidade: 0.35 } },
    salteado: { nome: 'Salteado', temp: '160–200 °C (fogo alto)', meio: 'gordura', min: { prot: 6, veg: 4, hidrata: 3, outro: 3 },
        fator: { prot: 0.78, veg: 0.85, outro: 1 }, oleo: 3, umido: false,
        efeito: 'Pedaços pequenos em frigideira bem quente, movimentando sempre: superfície doura (Maillard acima de ~140 °C) e o interior fica firme. Não amontoar, senão vira cozido no próprio vapor.',
        visual: { cor: '#b9802f', mistura: 0.28, rugosidade: 0.4 } },
    grelhado: { nome: 'Grelhado', temp: '200–260 °C (chapa/grelha)', meio: 'calor seco, contato', min: { prot: 10, veg: 6, hidrata: 5, outro: 4 },
        fator: { prot: 0.7, veg: 0.8, outro: 1 }, oleo: 0, gorduraPerdida: 0.12, umido: false,
        efeito: 'Calor intenso e direto forma crosta e marcas: reação de Maillard (aminoácidos + açúcares, acima de ~140 °C) gera cor e centenas de aromas; nos vegetais, o açúcar carameliza (~160 °C). Desnaturação das proteínas expulsa água: a peça encolhe e perde peso.',
        visual: { cor: '#5a2e17', mistura: 0.5, rugosidade: 0.7, marcas: true } },
    assado: { nome: 'Assado (forno)', temp: '160–220 °C', meio: 'ar quente', min: { prot: 45, veg: 30, hidrata: 25, outro: 20 },
        fator: { prot: 0.68, veg: 0.75, outro: 0.95 }, oleo: 0, gorduraPerdida: 0.1, umido: false,
        efeito: 'Ar quente envolve a peça: superfície seca e doura (Maillard e caramelização) enquanto o interior cozinha devagar. Peças grandes: forno mais baixo e por mais tempo para não secar a borda antes do centro.',
        visual: { cor: '#8a4a1f', mistura: 0.38, rugosidade: 0.6 } },
    frito: { nome: 'Frito por imersão', temp: '160–180 °C (óleo)', meio: 'óleo', min: { prot: 8, veg: 8, hidrata: 4, outro: 4 },
        fator: { prot: 0.65, veg: 0.6, outro: 0.9 }, oleo: 8, oleoTuberculo: 12, umido: false,
        efeito: 'Óleo a 160–180 °C desidrata a superfície rapidamente (a água sai como vapor e forma crosta) e doura por Maillard. O alimento absorve óleo — principalmente ao sair da fritura e se o óleo estiver frio demais. Escorrer em papel e não reaproveitar óleo escurecido.',
        visual: { cor: '#c9852a', mistura: 0.55, rugosidade: 0.5, brilho: true } },
    milanesa: { nome: 'À milanesa (empanado e frito)', temp: '170–180 °C (óleo)', meio: 'óleo', min: { prot: 8, veg: 6, hidrata: 4, outro: 5 },
        fator: { prot: 0.8, veg: 0.8, outro: 0.95 }, oleo: 12, umido: false, empanado: true,
        efeito: 'Farinha, ovo e farinha de rosca formam uma casca que protege o interior da desidratação e fica crocante e dourada. A casca soma carboidrato, proteína e muito óleo absorvido; inclui os alergênicos trigo e ovo.',
        visual: { cor: '#c98a3a', mistura: 0.85, rugosidade: 0.85, crosta: true } },
    braseado: { nome: 'Braseado', temp: 'Selar a 200 °C · depois 90–150 °C tampado', meio: 'misto (seco + úmido)', min: { prot: 150, veg: 40, hidrata: 30, outro: 30 },
        fator: { prot: 0.62, veg: 0.85, outro: 1 }, oleo: 2, umido: true,
        efeito: 'Sela-se para dourar (Maillard) e cozinha-se tampado em pouco líquido por horas: o colágeno de cortes duros vira gelatina (acima de ~70 °C, ao longo do tempo) e a carne fica macia e úmida.',
        visual: { cor: '#4a2414', mistura: 0.55, rugosidade: 0.3, brilho: true } },
    sousvide: { nome: 'Sous-vide', temp: '55–85 °C (banho controlado)', meio: 'água, embalado a vácuo', min: { prot: 120, veg: 60, hidrata: 60, outro: 45 },
        fator: { prot: 0.88, veg: 0.97, outro: 1 }, oleo: 0, umido: true,
        efeito: 'Cocção embalada a vácuo em banho com temperatura exata: o ponto é igual da borda ao centro e a perda de suco é mínima. A segurança depende de tempo × temperatura (pasteurização); não doura — selar depois.',
        visual: { cor: '#f4e2d8', mistura: 0.12, rugosidade: 0.4 } },
    confitado: { nome: 'Confitado', temp: '80–100 °C (imerso em gordura)', meio: 'gordura', min: { prot: 150, veg: 40, hidrata: 30, outro: 30 },
        fator: { prot: 0.75, veg: 0.85, outro: 1 }, oleo: 6, umido: false,
        efeito: 'Cocção lenta submersa em gordura abaixo da fritura: textura muito macia, sem crosta. Clássicos: coxa de pato, alho e tomate confitados. Absorve parte da gordura.',
        visual: { cor: '#d4a03a', mistura: 0.25, rugosidade: 0.25, brilho: true } },
    defumado: { nome: 'Defumado', temp: 'Quente 60–120 °C · frio < 30 °C', meio: 'fumaça', min: { prot: 180, veg: 45, hidrata: 30, outro: 30 },
        fator: { prot: 0.7, veg: 0.75, outro: 0.95 }, oleo: 0, umido: false,
        efeito: 'A fumaça da madeira deposita compostos aromáticos (fenóis) e antimicrobianos; a superfície escurece e seca. A defumação a quente também cozinha; a fria só aromatiza (exige cura prévia).',
        visual: { cor: '#6a2a14', mistura: 0.45, rugosidade: 0.7 } },
    marinado: { nome: 'Marinado', temp: 'Refrigerado (≤ 5 °C)', meio: 'líquido ácido/aromático', min: { prot: 60, veg: 20, hidrata: 10, outro: 20 },
        fator: { prot: 1.02, veg: 1, outro: 1 }, oleo: 0, umido: true,
        efeito: 'Imersão em mistura ácida (limão, vinagre, vinho, iogurte), óleo e aromáticos: tempera a superfície e o ácido desnatura proteínas superficiais (no ceviche, "cozinha" o peixe sem calor). Sempre na geladeira; descartar a marinada usada em carne crua ou fervê-la.',
        visual: { cor: '#7a3a2a', mistura: 0.12, rugosidade: 0.3, brilho: true } },
};

/** Ponto / temperatura interna segura por categoria (referência). */
export const SEGURANCA = {
    carnes: 'centro ≥ 63 °C + 3 min de descanso (moída ≥ 71 °C)',
    aves: 'centro ≥ 74 °C',
    peixes: 'centro ≥ 63 °C (opaco, lascando)',
    ovos: 'clara e gema firmes (≥ 70 °C) para grupos de risco',
};

/*
 * Temperos. ref = id do alimento no banco (nutrição por 100 g). g = porção sugerida (g).
 * particula: po | flocos | gota | folha. combina: notas de combinação.
 */
export const TEMPEROS = {
    sal: { nome: 'Sal', ref: 'sal', g: 1, cor: '#ffffff', particula: 'po', combina: 'Realça todos os sabores e reduz o amargor. 1 g ≈ 390 mg de sódio.' },
    pimenta: { nome: 'Pimenta-do-reino', ref: 'pimenta-reino', g: 0.5, cor: '#2a2420', particula: 'po', combina: 'Carnes, ovos, molhos brancos; moer na hora.' },
    alho: { nome: 'Alho', ref: 'alho', g: 5, cor: '#f4efe0', particula: 'flocos', combina: 'Base de refogados; com azeite, ervas, carnes, feijão.' },
    cebola: { nome: 'Cebola', ref: 'cebola', g: 20, cor: '#efe2c8', particula: 'flocos', combina: 'Base de quase tudo salgado; caramelizada adoça.' },
    paprica: { nome: 'Páprica', ref: 'paprica', g: 1, cor: '#c8371f', particula: 'po', combina: 'Frango, batatas, ovos; a defumada imita churrasco.' },
    cominho: { nome: 'Cominho', ref: 'cominho', g: 0.5, cor: '#8a6a3a', particula: 'po', combina: 'Feijão, carne moída, grão-de-bico, cenoura.' },
    oregano: { nome: 'Orégano', ref: 'oregano', g: 0.5, cor: '#6f7d3c', particula: 'folha', combina: 'Tomate, queijos, pizza, carnes grelhadas.' },
    alecrim: { nome: 'Alecrim', ref: 'alecrim', g: 1, cor: '#4c7a4a', particula: 'folha', combina: 'Cordeiro, batatas assadas, frango, porco.' },
    tomilho: { nome: 'Tomilho', ref: 'tomilho', g: 0.5, cor: '#6b8f5a', particula: 'folha', combina: 'Cogumelos, aves, caldos, assados.' },
    louro: { nome: 'Louro', ref: 'louro', g: 0.3, cor: '#7f8f4a', particula: 'folha', combina: 'Feijão, ensopados, molhos de cocção longa (retirar).' },
    curcuma: { nome: 'Cúrcuma', ref: 'curcuma', g: 0.5, cor: '#e3a21a', particula: 'po', combina: 'Arroz, frango, curries, legumes; com pimenta-do-reino.' },
    gengibre: { nome: 'Gengibre', ref: 'gengibre', g: 3, cor: '#d9b36a', particula: 'flocos', combina: 'Peixes, frango, shoyu, cenoura, abóbora.' },
    curry: { nome: 'Curry', ref: 'curry', g: 1, cor: '#d49a2a', particula: 'po', combina: 'Frango, grão-de-bico, leite de coco, couve-flor.' },
    noz: { nome: 'Noz-moscada', ref: 'noz-moscada', g: 0.2, cor: '#9a6b3e', particula: 'po', combina: 'Molho branco, purês, espinafre (pitada).' },
    canela: { nome: 'Canela', ref: 'canela', g: 0.5, cor: '#a0522d', particula: 'po', combina: 'Frutas assadas, doces de leite, carnes árabes.' },
    salsinha: { nome: 'Salsinha', ref: 'salsa', g: 2, cor: '#2e8b3e', particula: 'folha', combina: 'Finaliza peixes, batatas, arroz e molhos verdes.' },
    coentro: { nome: 'Coentro', ref: 'coentro', g: 2, cor: '#3a9b44', particula: 'folha', combina: 'Peixes, moquecas, abacate, pimenta e limão.' },
    cebolinha: { nome: 'Cebolinha', ref: 'cebolinha', g: 2, cor: '#4caa3c', particula: 'folha', combina: 'Ovos, arroz, saladas, cozinha oriental.' },
    manjericao: { nome: 'Manjericão', ref: 'manjericao', g: 2, cor: '#2f7d32', particula: 'folha', combina: 'Tomate, mussarela, massas, azeite.' },
    calabresa: { nome: 'Pimenta calabresa', ref: 'calabresa-flocos', g: 0.3, cor: '#b8321e', particula: 'flocos', combina: 'Azeite, massas, pizzas, refogados.' },
    limao: { nome: 'Limão (suco)', ref: 'limao', g: 10, cor: '#d8ec8a', particula: 'gota', combina: 'Peixes, saladas, frango; equilibra gordura e realça o sal.' },
    azeite: { nome: 'Azeite', ref: 'azeite', g: 5, cor: '#b5a32a', particula: 'gota', combina: 'Finaliza saladas, legumes, peixes e pães.' },
    shoyu: { nome: 'Molho shoyu', ref: 'shoyu', g: 5, cor: '#3a1d10', particula: 'gota', combina: 'Gengibre, alho, gergelim, peixes e legumes salteados.' },
    vinagre: { nome: 'Vinagre', ref: 'vinagre', g: 5, cor: '#e8d0b8', particula: 'gota', combina: 'Vinagretes, conservas, saladas de folhas.' },
    mel: { nome: 'Mel', ref: 'mel', g: 5, cor: '#e0a526', particula: 'gota', combina: 'Mostarda, shoyu, frango e porco glaceados.' },
};

/** Recipientes. piso = altura do fundo interno; raio ou ret = área útil; borda = altura da parede. */
export const RECIPIENTES = {
    raso: { nome: 'Prato raso', piso: 0.035, raio: 0.85, borda: 0.13 },
    fundo: { nome: 'Prato fundo', piso: 0.035, raio: 0.7, borda: 0.27 },
    tigela: { nome: 'Tigela', piso: 0.04, raio: 0.8, borda: 0.6 },
    travessa: { nome: 'Travessa', piso: 0.04, ret: [1.1, 0.62], borda: 0.16 },
    panela: { nome: 'Panela', piso: 0.06, raio: 0.68, borda: 0.5 },
    frigideira: { nome: 'Frigideira', piso: 0.035, raio: 0.72, borda: 0.12 },
    assadeira: { nome: 'Assadeira', piso: 0.03, ret: [1.15, 0.72], borda: 0.14 },
    tabua: { nome: 'Tábua', piso: 0.085, ret: [1.1, 0.65], borda: 0 },
};

/** Técnicas para etapas manuais (compatível com o formato antigo). */
export const TECNICAS = ['Pré-preparo', 'Higienizar', 'Cortar', 'Marinar', 'Refogar', 'Saltear', 'Fritar', 'Grelhar', 'Assar',
    'Cozinhar', 'Cozinhar sob pressão', 'Branquear', 'Escalfar', 'Vapor', 'Brasear', 'Sous-vide', 'Confitar', 'Defumar',
    'Reduzir', 'Gratinar', 'Resfriar', 'Montar', 'Servir'];
