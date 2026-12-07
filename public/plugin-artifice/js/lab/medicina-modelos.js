/*
 * Projetos prontos do laboratório de Medicina (botão "Projetos prontos" da barra, ver lab-comum).
 * Cada modelo é uma vista/roteiro de estudo no formato de obterDados() (versão 2):
 *   { versao, detalhes: { idEstrutura: { nota, subtitulo, campos, cor } }, pinos, camadas, selecionada, isolada, fluxo, camera, alvo }.
 * As anotações aparecem na lista de notas do laboratório e na ficha de cada estrutura; numeradas, formam o roteiro.
 * Obs.: o laboratório reenquadra o corpo inteiro ao abrir um projeto, então camera/alvo valem só como ponto de partida salvo.
 */

const camadas = (o) => {
    const padrao = { pele: { visivel: true, opacidade: 0.2 }, musculos: { visivel: true, opacidade: 0.85 }, esqueleto: { visivel: true, opacidade: 1 }, vasos: { visivel: true, opacidade: 1 }, orgaos: { visivel: true, opacidade: 1 } };
    for (const [k, v] of Object.entries(o)) padrao[k] = { ...padrao[k], ...v };
    return padrao;
};
const d = (subtitulo, nota, campos = [], cor) => ({ subtitulo, nota, campos: campos.map(([chave, valor]) => ({ chave, valor })), ...(cor ? { cor } : {}) });

function cardiovascular() {
    return {
        versao: 2,
        detalhes: {
            coracao: d('1 · Bomba dupla', 'Comece aqui. Lado direito recebe sangue venoso e manda aos pulmões; lado esquerdo recebe sangue arterial e manda ao corpo. Ative o "fluxo" para ver o sentido do sangue.',
                [['Débito cardíaco', '≈ 5 L/min (FC 70 × VS 70 mL)'], ['Posição', 'Mediastino médio, ápice no 5º EIC esquerdo']]),
            'atrio-direito': d('2 · Chegada do sangue venoso', 'Recebe as veias cavas superior e inferior e o seio coronário. Passa o sangue ao ventrículo direito pela valva tricúspide.'),
            'ventriculo-direito': d('3 · Circulação pulmonar', 'Bombeia para o tronco pulmonar com pressão baixa (≈ 25/8 mmHg); parede mais fina que a do esquerdo.'),
            'a-tronco-pulmonar': d('4 · Tronco pulmonar', 'Única artéria que leva sangue pobre em O₂. Divide-se nas artérias pulmonares direita e esquerda.'),
            'capilares-pulmonares': d('5 · Hematose', 'Nos alvéolos o sangue solta CO₂ e capta O₂.'),
            'v-pulmonares': d('6 · Volta ao coração', 'Quatro veias pulmonares trazem sangue oxigenado ao átrio esquerdo.'),
            'atrio-esquerdo': d('7 · Átrio esquerdo', 'Passa o sangue ao ventrículo esquerdo pela valva mitral (bicúspide).'),
            'ventriculo-esquerdo': d('8 · Circulação sistêmica', 'Parede mais espessa: gera ≈ 120/80 mmHg para vencer a resistência periférica.', [['Fração de ejeção normal', '≥ 55%']]),
            aorta: d('9 · Aorta', 'Ascendente (dá as coronárias), arco (tronco braquiocefálico, carótida comum e subclávia esquerdas), torácica e abdominal.'),
            'a-coronarias': d('10 · Irrigação do próprio coração', 'Coronária direita e esquerda (interventricular anterior e circunflexa). Obstrução = infarto do miocárdio.', [], '#ffd166'),
            'capilares-sistemicos': d('11 · Trocas nos tecidos', 'Entrega de O₂ e nutrientes; recolhe CO₂ e resíduos.'),
            'veia-cava': d('12 · Retorno venoso', 'Cava superior e inferior fecham o circuito no átrio direito. Válvulas venosas e a bomba muscular da panturrilha ajudam o retorno.'),
        },
        pinos: [],
        camadas: camadas({ pele: { visivel: false }, musculos: { visivel: false }, esqueleto: { opacidade: 0.25 } }),
        selecionada: 'coracao', isolada: null, fluxo: true,
        camera: [0.35, 1.38, 0.75], alvo: [0, 1.25, 0],
    };
}

function locomotor() {
    return {
        versao: 2,
        detalhes: {
            coluna: d('1 · Eixo do corpo', '33 vértebras (7 C, 12 T, 5 L, sacro e cóccix). Curvaturas: lordose cervical e lombar, cifose torácica e sacral.'),
            cranio: d('2 · Esqueleto axial: crânio', 'Protege o encéfalo; a mandíbula é o único osso móvel da cabeça (ATM).'),
            costelas: d('3 · Caixa torácica', '12 pares: 7 verdadeiras, 3 falsas e 2 flutuantes; com o esterno protegem coração e pulmões.'),
            clavicula: d('4 · Cíngulo do membro superior', 'Clavícula e escápula prendem o braço ao tronco; a clavícula é o osso mais fraturado em quedas sobre a mão.'),
            umero: d('5 · Braço', 'Úmero: cabeça na cavidade glenoidal (ombro, articulação mais móvel do corpo).'),
            biceps: d('6 · Flexores do cotovelo', 'Bíceps braquial: flexiona o cotovelo e supina o antebraço. Antagonista: tríceps.', [['Inervação', 'Nervo musculocutâneo (C5–C6)']], '#ffd166'),
            triceps: d('7 · Extensor do cotovelo', 'Tríceps braquial: três cabeças, estende o cotovelo.', [['Inervação', 'Nervo radial (C6–C8)']]),
            pelve: d('8 · Cíngulo do membro inferior', 'Ílio, ísquio e púbis fundidos; transmite o peso do tronco para os membros inferiores.'),
            femur: d('9 · Coxa', 'Fêmur: o osso mais longo e forte do corpo. A fratura do colo do fêmur é típica de idosos com osteoporose.'),
            quadriceps: d('10 · Extensores do joelho', 'Quadríceps femoral (reto femoral + três vastos): estende o joelho; o tendão patelar é testado no reflexo.', [['Inervação', 'Nervo femoral (L2–L4)']], '#ffd166'),
            isquiotibiais: d('11 · Flexores do joelho', 'Bíceps femoral, semitendíneo e semimembranáceo: flexionam o joelho e estendem o quadril.', [['Inervação', 'Nervo isquiático (L5–S2)']]),
            patela: d('12 · Joelho', 'Patela: osso sesamoide no tendão do quadríceps, aumenta o braço de alavanca da extensão.'),
            gastrocnemio: d('13 · Panturrilha', 'Gastrocnêmio e sóleo formam o tríceps sural e se inserem no calcâneo pelo tendão calcâneo (de Aquiles): flexão plantar.'),
        },
        pinos: [],
        camadas: camadas({ pele: { visivel: false }, musculos: { opacidade: 0.55 }, vasos: { visivel: false }, orgaos: { visivel: false } }),
        selecionada: 'femur', isolada: null, fluxo: false,
        camera: [0.9, 1.25, 2.6], alvo: [0, 0.95, 0],
    };
}

function esqueletoMembroSuperior() {
    return {
        versao: 2,
        detalhes: {
            escapula: d('1 · Escápula', 'Osso plano triangular no dorso; a cavidade glenoidal recebe a cabeça do úmero.'),
            umero: d('2 · Úmero', 'Colo cirúrgico (fratura em quedas) e sulco do nervo radial na diáfise.'),
            radio: d('3 · Rádio', 'Lateral (lado do polegar); fratura distal de Colles na queda com a mão estendida.'),
            ulna: d('4 · Ulna', 'Medial; o olécrano forma a ponta do cotovelo.'),
            carpo: d('5 · Carpo', '8 ossos em duas fileiras. O escafoide é o mais fraturado e pode necrosar.'),
            metacarpos: d('6 · Metacarpos', 'Cinco ossos da palma, numerados do polegar (I) ao mínimo (V).'),
            'falanges-mao': d('7 · Falanges', '14 por mão: o polegar tem duas, os outros dedos três.'),
        },
        pinos: [],
        camadas: camadas({ pele: { visivel: false }, musculos: { visivel: false }, vasos: { visivel: false }, orgaos: { visivel: false } }),
        selecionada: 'umero', isolada: null, fluxo: false,
        camera: [-0.9, 1.2, 1.1], alvo: [-0.25, 1.05, 0],
    };
}

export const MODELOS = [
    { id: 'cardiovascular', nome: 'Roteiro: sistema cardiovascular', texto: 'Sem pele e músculos, com o fluxo de sangue ligado e o coração selecionado (F foca), e 12 notas em ordem: pequena circulação, grande circulação e coronárias.', dados: cardiovascular },
    { id: 'locomotor', nome: 'Roteiro: aparelho locomotor', texto: 'Esqueleto com músculos semitransparentes e 13 notas: esqueleto axial, cíngulos, ossos longos e pares de músculos agonista/antagonista.', dados: locomotor },
    { id: 'membro-superior', nome: 'Roteiro: ossos do membro superior', texto: 'Só o esqueleto, com o úmero selecionado (F foca), e 7 notas: escápula, úmero, rádio, ulna, carpo, metacarpos e falanges.', dados: esqueletoMembroSuperior },
];
