/*
 * Projetos prontos do laboratório de Gastronomia (botão "Projetos prontos" da barra, ver lab-comum).
 * Cada modelo é uma ficha técnica no formato de obterDados() (versão 2):
 *   { versao, nome, categoria, porcoes, cmv, encaixe, recipientes, itens, temperosPrato, etapas }.
 * Os ingredientes copiam composição, FC e preço do banco (gastronomia-alimentos.js), como o laboratório faz ao inserir.
 * Cocções feitas em etapa manual (assar o pão, ferver o leite) ficam com método "cru" no item para não duplicar as etapas automáticas.
 */
import { POR_ID, CATEGORIAS } from './gastronomia-alimentos.js';
import { METODOS } from './gastronomia-preparo.js';

const NUTRI = ['kcal', 'prot', 'carb', 'lip', 'sat', 'fibra', 'sodio'];

/* mesmo cálculo do laboratório: fator de cocção pelo método e pelo grupo do alimento */
function grupoDe(i) {
    const g = CATEGORIAS[i.cat]?.grupo || 'outro';
    if (g === 'hidrata' && !((POR_ID[i.ref]?.coccao ?? i.coccao) > 1)) return 'outro';
    return g;
}
function fatorCoccao(i) {
    const m = METODOS[i.metodo] || METODOS.cru;
    const grupo = grupoDe(i);
    if (grupo === 'hidrata') {
        const base = POR_ID[i.ref]?.coccao ?? i.coccao;
        return (m.umido && !['marinado', 'branqueado'].includes(i.metodo)) ? base : m.fator.outro;
    }
    if (grupo === 'prot') return m.fator.prot;
    if (grupo === 'ovo') return Math.min(1, (1 + m.fator.prot) / 2 + 0.1);
    if (grupo === 'veg') return m.fator.veg;
    return m.fator.outro;
}

/** Ingrediente do banco: item(ref, peso bruto em g, { metodo, x, z, ... }). */
function item(ref, bruto, extra = {}) {
    const a = POR_ID[ref];
    if (!a) throw new Error('Alimento não encontrado: ' + ref);
    const it = {
        ref: a.id, nome: a.nome, cat: a.cat, forma: a.forma, cor: a.cor, metodo: 'cru', temperos: [], bruto: Math.round(bruto),
        fc: a.fc, preco: a.preco, alerg: [...a.alerg], x: 0, y: 1000, z: 0, rot: 0, visivel: true, det: null,
    };
    for (const k of NUTRI) it[k] = a[k];
    Object.assign(it, extra);
    it.coccao = fatorCoccao(it);
    return it;
}
/** Ingrediente fora do banco (composição por 100 g informada). */
function itemLivre(nome, cat, forma, cor, nutri, bruto, extra = {}) {
    const it = { ref: null, nome, cat, forma, cor, metodo: 'cru', temperos: [], bruto, fc: 1, preco: nutri.preco || 0, alerg: nutri.alerg || [], x: 0, y: 1000, z: 0, rot: 0, visivel: true, det: null };
    for (const k of NUTRI) it[k] = nutri[k] || 0;
    Object.assign(it, extra);
    it.coccao = fatorCoccao(it);
    return it;
}
const rec = (tipo, nome, x = 0, z = 0) => ({ tipo, nome, x, z, rot: 0 });
const etapa = (tecnica, descricao, min, temp = '', pcc = false, controle = '') => ({ descricao, tecnica, temp, min, pcc, controle });
const det = (subtitulo, nota) => ({ subtitulo, nota, campos: [] });

function paoFrances() {
    return {
        versao: 2, nome: 'Pão francês', categoria: 'Panificação', porcoes: 26, cmv: 30, encaixe: false,
        recipientes: [rec('assadeira', 'Assadeira')],
        itens: [
            item('farinha-trigo', 1000, { x: -0.55, z: -0.25, det: det('Farinha de trigo tipo 1', 'Base da massa (100%). Glúten formado na sova segura o gás da fermentação.') }),
            item('agua', 600, { visivel: false, det: det('60% da farinha', 'Água gelada no verão ajuda a massa a não passar de 26 °C na sova.') }),
            itemLivre('Fermento biológico seco', 'especiarias', 'po', '#d9c49a', { kcal: 325, prot: 40.4, carb: 41.2, lip: 7.6, sat: 1.0, fibra: 26.9, sodio: 51, preco: 60 }, 10, { visivel: false, det: det('1% da farinha (USDA)', 'Leveduras Saccharomyces cerevisiae: consomem açúcares e liberam CO₂ e álcool.') }),
            item('sal', 20, { visivel: false, det: det('2% da farinha', 'Controla a fermentação e fortalece o glúten.') }),
            item('acucar', 10, { visivel: false }),
            item('manteiga-sem-sal', 20, { visivel: false, det: det('Gordura (2%)', 'Deixa o miolo mais macio; pode ser trocada por banha ou óleo.') }),
        ],
        temperosPrato: [],
        etapas: [
            etapa('Pré-preparo', 'Pesar todos os ingredientes (padeiro: % sobre a farinha).', 10),
            etapa('Pré-preparo', 'Misturar e sovar até o ponto de véu (massa lisa que estica sem rasgar).', 15, 26, false, 'Massa até 26 °C'),
            etapa('Pré-preparo', 'Primeira fermentação, coberta.', 60, 28),
            etapa('Cortar', 'Dividir em porções de 60 g, bolear, descansar 10 min e modelar em bastões.', 25),
            etapa('Pré-preparo', 'Fermentação final até quase dobrar de volume.', 60, 28),
            etapa('Cortar', 'Fazer o corte (pestana) com lâmina, a 30–45° na superfície.', 5),
            etapa('Assar', 'Assar com vapor nos primeiros minutos (casca fina e crocante).', 20, 220, true, 'Miolo ≥ 93 °C'),
            etapa('Resfriar', 'Esfriar em grade antes de embalar.', 30),
        ],
    };
}

function bechamel() {
    return {
        versao: 2, nome: 'Molho bechamel', categoria: 'Molho', porcoes: 10, cmv: 30, encaixe: false,
        recipientes: [rec('panela', 'Panela')],
        itens: [
            item('leite', 1000, { det: det('Líquido do molho', 'Leite morno evita grumos ao juntar no roux.') }),
            item('manteiga-sem-sal', 60, { metodo: 'refogado', visivel: false, det: det('Roux claro (gordura)', 'Partes iguais de manteiga e farinha em peso.') }),
            item('farinha-trigo', 60, { metodo: 'refogado', visivel: false, det: det('Roux claro (amido)', 'Cozinhar 2–3 min sem dourar para tirar o gosto de farinha crua.') }),
            item('sal', 6, { visivel: false }),
            item('noz-moscada', 1, { visivel: false, det: det('Aroma clássico', 'Uma pitada ralada na hora, no fim.') }),
        ],
        temperosPrato: [],
        etapas: [
            etapa('Pré-preparo', 'Aquecer o leite sem ferver.', 5, 70),
            etapa('Refogar', 'Derreter a manteiga, juntar a farinha e cozinhar o roux mexendo, sem dourar.', 3),
            etapa('Cozinhar', 'Juntar o leite aos poucos batendo com batedor de arame; ferver em fogo baixo até nappé (cobre a colher).', 12, 95, true, 'Ferver ≥ 2 min (gelatinização do amido)'),
            etapa('Pré-preparo', 'Temperar com sal e noz-moscada e coar se houver grumos.', 2),
            etapa('Resfriar', 'Se não for usar na hora: filme em contato com a superfície e resfriar rápido.', 60, 5, true, 'Chegar a 10 °C em até 2 h'),
        ],
    };
}

function maionese() {
    return {
        versao: 2, nome: 'Maionese caseira (ovo pasteurizado)', categoria: 'Molho', porcoes: 15, cmv: 30, encaixe: false,
        recipientes: [rec('tigela', 'Tigela')],
        itens: [
            item('gema', 40, { forma: 'liquido', det: det('2 gemas pasteurizadas', 'Lecitina e proteínas da gema emulsificam o óleo. Use ovo pasteurizado: a maionese não vai ao fogo.') }),
            item('oleo-soja', 250, { visivel: false, det: det('Fase oleosa', 'Em fio fino no começo; depois que a emulsão "pegar", pode ser mais rápido.') }),
            item('limao', 30, { visivel: false, forma: 'liquido', det: det('Suco de limão', 'Água e ácido da emulsão; o ácido também ajuda na conservação.') }),
            item('mostarda', 10, { visivel: false }),
            item('sal', 3, { visivel: false }),
        ],
        temperosPrato: [],
        etapas: [
            etapa('Higienizar', 'Higienizar utensílios; ingredientes em temperatura ambiente.', 5),
            etapa('Montar', 'Bater gemas, mostarda, sal e metade do limão.', 1),
            etapa('Montar', 'Juntar o óleo em fio, batendo sem parar, até emulsionar e firmar.', 6),
            etapa('Montar', 'Acertar a acidez com o resto do limão.', 1),
            etapa('Resfriar', 'Guardar refrigerada em pote fechado e consumir em até 2 dias.', 0, 4, true, 'Refrigerar ≤ 5 °C'),
        ],
    };
}

export const MODELOS = [
    { id: 'pao-frances', nome: 'Pão francês', texto: 'Ficha técnica de panificação com % do padeiro (farinha 100%, água 60%, sal 2%, fermento 1%), 26 pães de ~60 g e etapas com tempos e temperaturas.', dados: paoFrances },
    { id: 'bechamel', nome: 'Molho bechamel', texto: 'Molho-mãe francês: roux claro (manteiga + farinha 1:1) e 1 L de leite, com ponto nappé e resfriamento seguro.', dados: bechamel },
    { id: 'maionese', nome: 'Maionese caseira', texto: 'Emulsão de óleo em água estabilizada pela lecitina da gema; ficha com ovo pasteurizado e controle de refrigeração.', dados: maionese },
];
