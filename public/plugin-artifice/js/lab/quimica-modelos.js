/*
 * Projetos prontos do laboratório de Engenharia Química (botão "Projetos prontos" da barra, ver lab-comum).
 * Cada modelo vira o formato de obterDados(): { versao, ativa, mesas: [{ id, nome, log, recs: [...] }] }.
 * Os conteúdos dos recipientes são montados com as mesmas funções do motor (solução pronta, quantidade, gotas).
 */
import { estabilizar, juntar, itensDeSolucao, itensDeQuantidade, itensDeGotas } from './quimica-motor.js';

let seq = 0;
const id = () => 'm' + (++seq).toString(36) + Math.random().toString(36).slice(2, 6);
const CAP = { bequer: 'Béquer', erlenmeyer: 'Erlenmeyer', balao: 'Balão volumétrico', proveta: 'Proveta', tubo: 'Tubo de ensaio', bureta: 'Bureta', frasco: 'Frasco de reagente' };

/** Recipiente no formato salvo. partes: listas de itens do motor que são juntadas. */
function rec(tipo, nome, x, z, partes = [], extra = {}) {
    let itens = [];
    for (const p of partes) itens = juntar(itens, p);
    if (itens.length) itens = estabilizar(itens, extra.T ?? 25).pool.serializar();
    return { id: id(), tipo, nome: nome || CAP[tipo], x, z, escala: 1, T: 25, chama: false, itens, cor: null, det: null, curva: null, ultima: null, ...extra };
}
const det = (subtitulo, nota, campos = []) => ({ subtitulo, nota, campos: campos.map(([chave, valor]) => ({ chave, valor })) });
const mesa = (nome, recs, log = []) => ({ id: id(), nome, log, recs });
const agua = (mL) => [{ k: 'H2O', fase: 'l', n: (mL * 0.997) / 18.015 }];

function titulacao() {
    return {
        versao: 1, ativa: 0,
        mesas: [
            mesa('Ácido forte × base forte', [
                rec('erlenmeyer', 'Erlenmeyer · HCl 0,1 mol/L (25 mL) + fenolftaleína', 0, 6, [itensDeSolucao('HCl', 0.1, 25), itensDeGotas('C20H14O4', 2)], {
                    det: det('Titulado (analito)', 'Goteje a base da bureta aos poucos. A fenolftaleína fica rosa quando o pH passa de ~8,2: é o ponto de viragem.',
                        [['n(HCl)', '2,5 mmol'], ['Volume de equivalência', '25,0 mL de NaOH 0,1 mol/L'], ['pH na equivalência', '7,0 (sal neutro NaCl)']]),
                }),
                rec('bureta', 'Bureta · NaOH 0,1 mol/L', 2, 6, [itensDeSolucao('NaOH', 0.1, 50)], {
                    det: det('Titulante (padrão)', 'NaOH + HCl → NaCl + H₂O. Na equivalência n(NaOH) = n(HCl): C₁V₁ = C₂V₂.'),
                }),
                rec('bequer', 'Água destilada (lavar as paredes)', -26, 2, [agua(100)]),
            ]),
            mesa('Ácido fraco × base forte (vinagre)', [
                rec('erlenmeyer', 'Erlenmeyer · ácido acético 0,1 mol/L (25 mL) + fenolftaleína', 0, 6, [itensDeSolucao('CH3COOH', 0.1, 25), itensDeGotas('C20H14O4', 2)], {
                    det: det('Titulado (ácido fraco)', 'A meia equivalência (12,5 mL) o pH é igual ao pKa ≈ 4,76. Na equivalência o pH fica básico (~8,7), por isso se usa fenolftaleína, não alaranjado de metila.',
                        [['Ka', '1,8 × 10⁻⁵'], ['Volume de equivalência', '25,0 mL de NaOH 0,1 mol/L']]),
                }),
                rec('bureta', 'Bureta · NaOH 0,1 mol/L', 2, 6, [itensDeSolucao('NaOH', 0.1, 50)]),
            ]),
        ],
    };
}

function precipitacao() {
    const tubo = (nome, x, sol, c, notaDet) => rec('tubo', nome, x, 10, [itensDeSolucao(sol, c, 5)], notaDet ? { det: notaDet } : {});
    return {
        versao: 1, ativa: 0,
        mesas: [mesa('Reações de precipitação', [
            tubo('AgNO₃ 0,1 mol/L', -36, 'AgNO3', 0.1, det('Par 1', 'Verta no tubo de NaCl: Ag⁺ + Cl⁻ → AgCl(s), precipitado branco (Kps ≈ 1,8 × 10⁻¹⁰).')),
            tubo('NaCl 0,1 mol/L', -22, 'NaCl', 0.1),
            tubo('Pb(NO₃)₂ 0,1 mol/L', -4, 'Pb(NO3)2', 0.1, det('Par 2', 'Verta no tubo de KI: Pb²⁺ + 2 I⁻ → PbI₂(s), precipitado amarelo ("chuva de ouro").')),
            tubo('KI 0,1 mol/L', 10, 'KI', 0.1),
            tubo('BaCl₂ 0,1 mol/L', 28, 'BaCl2', 0.1, det('Par 3', 'Verta no tubo de sulfato: Ba²⁺ + SO₄²⁻ → BaSO₄(s), branco e muito insolúvel (usado como contraste em raio X).')),
            tubo('Na₂SO₄ 0,1 mol/L', 42, 'Na2SO4', 0.1),
            rec('bequer', 'Béquer para misturas maiores', 0, -8, [], { det: det('Dica', 'Compare a massa de precipitado com o cálculo estequiométrico: n = C·V do reagente limitante.') }),
        ])],
    };
}

function destilacao() {
    return {
        versao: 1, ativa: 0,
        mesas: [mesa('Destilação simples (etanol e água)', [
            rec('balao', 'Balão de destilação · 30 mL etanol + 60 mL água', 0, 6, [itensDeQuantidade('C2H5OH', 30, 'mL'), agua(60)], {
                det: det('Mistura a separar', 'Acenda a chama e acompanhe a temperatura. O etanol (PE 78 °C) é mais volátil que a água (PE 100 °C) e evapora primeiro; na bancada real o vapor passa pelo condensador e é recolhido no erlenmeyer.',
                    [['PE etanol', '78,4 °C'], ['PE água', '100 °C'], ['Azeótropo', '95,6% etanol, 78,2 °C (destilação simples não passa disso)']]),
            }),
            rec('erlenmeyer', 'Erlenmeyer coletor (destilado)', 14, 6, [], { det: det('Coletor', 'Passe para cá as frações recolhidas e compare volumes e densidades.') }),
            rec('proveta', 'Proveta para medir o destilado', 26, 6),
            rec('bequer', 'Água fria (banho do condensador)', -16, 4, [agua(200)], { T: 10 }),
        ])],
    };
}

function daniell() {
    return {
        versao: 1, ativa: 0,
        mesas: [mesa('Pilha de Daniell', [
            rec('bequer', 'Ânodo · Zn em ZnSO₄ 1 mol/L', -20, 6, [itensDeSolucao('ZnSO4', 1, 100), itensDeQuantidade('Zn', 5, 'g')], {
                det: det('Semicélula do ânodo (−)', 'Oxidação: Zn(s) → Zn²⁺(aq) + 2 e⁻. A placa de zinco se desgasta e a concentração de Zn²⁺ aumenta.',
                    [['E° (Zn²⁺/Zn)', '−0,76 V']]),
            }),
            rec('bequer', 'Cátodo · Cu em CuSO₄ 1 mol/L', 20, 6, [itensDeSolucao('CuSO4.5H2O', 1, 100), itensDeQuantidade('Cu', 5, 'g')], {
                det: det('Semicélula do cátodo (+)', 'Redução: Cu²⁺(aq) + 2 e⁻ → Cu(s). Cobre se deposita na placa e a solução perde o azul.',
                    [['E° (Cu²⁺/Cu)', '+0,34 V'], ['ΔE° da pilha', '0,34 − (−0,76) = 1,10 V'], ['Notação', 'Zn | Zn²⁺ ‖ Cu²⁺ | Cu']]),
            }),
            rec('tubo', 'Ponte salina · KCl saturado', 0, 12, [itensDeSolucao('KCl', 3, 15)], {
                det: det('Ponte salina', 'Fecha o circuito interno: K⁺ migra para o cátodo e Cl⁻ para o ânodo, mantendo as soluções neutras.'),
            }),
            rec('bequer', 'Comparação · Zn direto no CuSO₄', 44, 4, [itensDeSolucao('CuSO4.5H2O', 0.1, 50)], {
                det: det('Reação direta', 'Ponha zinco aqui: a mesma reação acontece sem separar as semicélulas, mas a energia sai como calor e não como corrente elétrica.'),
            }),
            rec('frasco', 'Zinco em granalha', -44, 0, [itensDeQuantidade('Zn', 20, 'g')]),
        ])],
    };
}

export const MODELOS = [
    { id: 'titulacao', nome: 'Titulação ácido-base', texto: 'HCl 0,1 mol/L × NaOH 0,1 mol/L com fenolftaleína (equivalência em 25 mL) e, na segunda mesa, ácido acético × NaOH.', dados: titulacao },
    { id: 'precipitacao', nome: 'Reações de precipitação', texto: 'Tubos prontos para formar AgCl (branco), PbI₂ (amarelo) e BaSO₄ (branco): verta um tubo no par indicado.', dados: precipitacao },
    { id: 'destilacao', nome: 'Destilação simples', texto: 'Mistura de etanol e água no balão, coletor e proveta. Aqueça e acompanhe a separação pelo ponto de ebulição.', dados: destilacao },
    { id: 'daniell', nome: 'Pilha de Daniell', texto: 'Semicélulas Zn/ZnSO₄ e Cu/CuSO₄ 1 mol/L com ponte salina: ΔE° = 1,10 V. Inclui um béquer para comparar com a reação direta.', dados: daniell },
];
