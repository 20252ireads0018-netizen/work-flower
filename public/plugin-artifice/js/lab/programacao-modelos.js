/*
 * Projetos prontos do laboratório de Programação (botão "Projetos prontos" da barra, ver lab-comum).
 * Cada modelo vira o formato de obterDados(): { versao, nos, ligacoes, vista }.
 * Nó: { id, tipo, x, y, w, h, texto, cor }; ligação: { id, de, para, portaDe, portaPara, tipo, rotulo, cardDe, cardPara }.
 */

const TAM = {
    inicio: [140, 50], processo: [160, 64], decisao: [150, 96], es: [170, 60], subrotina: [170, 60],
    conector: [44, 44], comentario: [170, 56],
};
function N(id, tipo, x, y, texto, extra = {}) {
    const [w, h] = TAM[tipo];
    return { id, tipo, x, y, w, h, texto, cor: '', ...extra };
}
function fabricaLigacoes(prefixo) {
    let n = 0;
    return (de, para, extra = {}) => ({ id: prefixo + (++n), de, para, portaDe: 'auto', portaPara: 'auto', tipo: 'seta', rotulo: '', cardDe: '', cardPara: '', ...extra });
}
const centro = (x, w, larg) => x + (larg - w) / 2; // alinha o centro de nós de larguras diferentes

function buscaBinaria() {
    const L = fabricaLigacoes('lbb');
    const cx = 300, col = (tipo) => centro(cx, TAM[tipo][0], 170);
    return {
        versao: 1, vista: { x: 60, y: 30, z: 0.75 },
        nos: [
            N('i', 'inicio', col('inicio'), 0, 'Início'),
            N('ler', 'es', col('es'), 90, 'Ler vetor v (ordenado),\nn e x'),
            N('ini', 'processo', col('processo'), 190, 'esq ← 0\ndir ← n − 1'),
            N('laco', 'decisao', col('decisao'), 300, 'esq ≤ dir?'),
            N('meio', 'processo', col('processo'), 440, 'meio ← (esq + dir) div 2'),
            N('achou', 'decisao', col('decisao'), 550, 'v[meio] = x?'),
            N('menor', 'decisao', col('decisao'), 700, 'v[meio] < x?'),
            N('dir', 'processo', 40, 714, 'dir ← meio − 1'),
            N('esq', 'processo', 560, 714, 'esq ← meio + 1'),
            N('ret', 'es', 560, 568, 'Escrever "achou na\nposição", meio', { cor: '#7bd88f' }),
            N('nao', 'es', 560, 318, 'Escrever "não\nencontrado"', { cor: '#ff5d73' }),
            N('f', 'inicio', 800, 450, 'Fim'),
            N('obs', 'comentario', 20, 300, 'A cada volta o intervalo\ncai pela metade:\nO(log n) comparações'),
        ],
        ligacoes: [
            L('i', 'ler'), L('ler', 'ini'), L('ini', 'laco'),
            L('laco', 'meio', { rotulo: 'sim', portaDe: 'b', portaPara: 't' }),
            L('laco', 'nao', { rotulo: 'não', portaDe: 'r', portaPara: 'l' }),
            L('meio', 'achou'),
            L('achou', 'ret', { rotulo: 'sim', portaDe: 'r', portaPara: 'l' }),
            L('achou', 'menor', { rotulo: 'não', portaDe: 'b', portaPara: 't' }),
            L('menor', 'esq', { rotulo: 'sim', portaDe: 'r', portaPara: 'l' }),
            L('menor', 'dir', { rotulo: 'não', portaDe: 'l', portaPara: 'r' }),
            L('esq', 'laco', { portaDe: 'b', portaPara: 'r' }),
            L('dir', 'laco', { portaDe: 't', portaPara: 'l' }),
            L('ret', 'f', { portaDe: 'r', portaPara: 'b' }), L('nao', 'f', { portaDe: 'r', portaPara: 't' }),
            L('obs', 'laco', { tipo: 'dependencia', portaDe: 'r', portaPara: 'l' }),
        ],
    };
}

function bubbleSort() {
    const L = fabricaLigacoes('lbs');
    const cx = 300, col = (tipo) => centro(cx, TAM[tipo][0], 170);
    return {
        versao: 1, vista: { x: 60, y: 30, z: 0.7 },
        nos: [
            N('i', 'inicio', col('inicio'), 0, 'Início'),
            N('ler', 'es', col('es'), 90, 'Ler vetor v e n'),
            N('i0', 'processo', col('processo'), 190, 'i ← 0'),
            N('ext', 'decisao', col('decisao'), 300, 'i < n − 1?'),
            N('j0', 'processo', col('processo'), 440, 'j ← 0\ntrocou ← falso'),
            N('int', 'decisao', col('decisao'), 550, 'j < n − 1 − i?'),
            N('cmp', 'decisao', col('decisao'), 700, 'v[j] > v[j + 1]?'),
            N('troca', 'processo', 560, 714, 'trocar v[j] e v[j + 1]\ntrocou ← verdadeiro'),
            N('jinc', 'processo', col('processo'), 850, 'j ← j + 1'),
            N('parou', 'decisao', 40, 550, 'trocou?'),
            N('iinc', 'processo', 40, 400, 'i ← i + 1'),
            N('esc', 'es', 600, 318, 'Escrever v (ordenado)', { cor: '#7bd88f' }),
            N('f', 'inicio', 615, 440, 'Fim'),
            N('obs', 'comentario', 600, 150, 'Cada passada leva o maior\nelemento para o fim.\nPior caso O(n²); se uma\npassada não troca nada, para.', { h: 90 }),
        ],
        ligacoes: [
            L('i', 'ler'), L('ler', 'i0'), L('i0', 'ext'),
            L('ext', 'j0', { rotulo: 'sim', portaDe: 'b', portaPara: 't' }),
            L('ext', 'esc', { rotulo: 'não', portaDe: 'r', portaPara: 'l' }),
            L('j0', 'int'),
            L('int', 'cmp', { rotulo: 'sim', portaDe: 'b', portaPara: 't' }),
            L('int', 'parou', { rotulo: 'não', portaDe: 'l', portaPara: 'r' }),
            L('cmp', 'troca', { rotulo: 'sim', portaDe: 'r', portaPara: 'l' }),
            L('cmp', 'jinc', { rotulo: 'não', portaDe: 'b', portaPara: 't' }),
            L('troca', 'jinc', { portaDe: 'b', portaPara: 'r' }),
            L('jinc', 'int', { portaDe: 'l', portaPara: 'l' }),
            L('parou', 'iinc', { rotulo: 'sim', portaDe: 't', portaPara: 'b' }),
            L('parou', 'esc', { rotulo: 'não', portaDe: 'b', portaPara: 'b' }),
            L('iinc', 'ext', { portaDe: 't', portaPara: 'l' }),
            L('esc', 'f'),
            L('obs', 'esc', { tipo: 'dependencia', portaDe: 'b', portaPara: 't' }),
        ],
    };
}

function maquinaEstados() {
    const L = fabricaLigacoes('lme');
    return {
        versao: 1, vista: { x: 60, y: 60, z: 0.85 },
        nos: [
            N('ini', 'conector', 0, 128, '●'),
            N('trav', 'processo', 140, 118, 'TRAVADA\nentrada: acender luz vermelha', { w: 230, h: 64, cor: '#ff5d73' }),
            N('dest', 'processo', 560, 118, 'DESTRAVADA\nentrada: acender luz verde', { w: 230, h: 64, cor: '#7bd88f' }),
            N('alar', 'processo', 140, 360, 'ALARME\nentrada: tocar sirene', { w: 230, h: 64, cor: '#ffb547' }),
            N('obs', 'comentario', 560, 330, 'Máquina de estados finita\n(catraca de ônibus): o estado\natual + o evento decidem\no próximo estado.\nEventos sem seta (moeda em\nDESTRAVADA, empurrar em\nTRAVADA) mantêm o estado.', { w: 230, h: 130 }),
            N('tab', 'comentario', 900, 60, 'Tabela de transição\nTRAVADA + moeda → DESTRAVADA\nTRAVADA + empurrar → TRAVADA\nTRAVADA + forçar → ALARME\nDESTRAVADA + empurrar → TRAVADA\nDESTRAVADA + moeda → DESTRAVADA\nALARME + chave → TRAVADA', { w: 250, h: 150 }),
        ],
        ligacoes: [
            L('ini', 'trav', { rotulo: 'início' }),
            L('trav', 'dest', { rotulo: 'moeda / liberar', portaDe: 't', portaPara: 't' }),
            L('dest', 'trav', { rotulo: 'empurrar / travar', portaDe: 'b', portaPara: 'b' }),
            L('trav', 'alar', { rotulo: 'forçar', portaDe: 'b', portaPara: 't' }),
            L('alar', 'trav', { rotulo: 'chave do fiscal', portaDe: 'l', portaPara: 'l' }),
        ],
    };
}

export const MODELOS = [
    { id: 'busca-binaria', nome: 'Fluxograma: busca binária', texto: 'Procura x num vetor ordenado dividindo o intervalo pela metade a cada passo: no máximo ⌊log₂ n⌋ + 1 comparações.', dados: buscaBinaria },
    { id: 'bubble-sort', nome: 'Fluxograma: bubble sort', texto: 'Ordenação por bolha com dois laços e parada antecipada quando uma passada não faz trocas.', dados: bubbleSort },
    { id: 'maquina-estados', nome: 'Máquina de estados: catraca', texto: 'Estados TRAVADA, DESTRAVADA e ALARME, com eventos (moeda, empurrar, forçar) nas setas e a tabela de transição ao lado.', dados: maquinaEstados },
];
