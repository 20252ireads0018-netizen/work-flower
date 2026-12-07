/*
 * Modo preencher da engenharia mecânica: para cada peça do conjunto, o tipo (com sinônimos) e grandezas do projeto
 * calculadas a partir dos parâmetros (diâmetro primitivo, relação de transmissão, passo, curso, massa…).
 * Fórmulas clássicas de elementos de máquinas (ver Shigley/Budynas; Melconian, Elementos de Máquinas).
 */
import { MATERIAIS, TIPOS, massaG, passoRoda } from './engenharia-pecas.js';

export const NOMES_TIPO = {
    eixo: ['eixo', 'árvore', 'eixo de transmissão', 'veio'],
    mancal: ['mancal', 'mancal de deslizamento', 'mancal de apoio', 'bucha'],
    rolamento: ['rolamento', 'rolimã', 'mancal de rolamento'],
    acoplamento: ['acoplamento', 'luva de acoplamento', 'luva'],
    pino: ['pino', 'cavilha', 'pino cilíndrico'],
    suporte: ['suporte', 'base', 'apoio', 'bloco', 'calço'],
    engrenagem: ['engrenagem reta', 'engrenagem', 'engrenagem cilíndrica', 'engrenagem de dentes retos', 'pinhão', 'coroa'],
    conica: ['engrenagem cônica', 'cônica', 'engrenagem conica'],
    cremalheira: ['cremalheira'],
    semfim: ['rosca sem-fim', 'sem-fim', 'sem fim', 'rosca sem fim', 'parafuso sem-fim', 'parafuso sem fim'],
    coroa: ['coroa', 'coroa do sem-fim', 'coroa sem-fim', 'roda helicoidal', 'engrenagem helicoidal'],
    polia: ['polia'],
    correia: ['correia', 'correia em V', 'correia trapezoidal', 'correia plana'],
    rodaDentada: ['roda dentada', 'catraca', 'coroa de corrente', 'pinhão de corrente', 'engrenagem de corrente'],
    corrente: ['corrente', 'corrente de rolos'],
    volante: ['volante', 'volante de inércia'],
    biela: ['biela-manivela', 'biela', 'manivela', 'biela e manivela'],
    pistao: ['pistão e cilindro', 'pistão', 'êmbolo', 'cilindro'],
    came: ['came', 'excêntrico', 'ressalto'],
    seguidor: ['seguidor', 'seguidor do came', 'tucho', 'haste seguidora'],
    mola: ['mola helicoidal', 'mola', 'mola de compressão'],
    viga: ['viga', 'perfil', 'viga de perfil', 'perfil estrutural'],
    chapa: ['chapa', 'placa', 'flange'],
    tubo: ['tubo', 'cano'],
    parafuso: ['parafuso sextavado', 'parafuso'],
    porca: ['porca sextavada', 'porca'],
    arruela: ['arruela'],
};

const FUNCAO = {
    eixo: ['transmitir rotação', 'transmitir torque', 'transmitir movimento', 'girar as peças', 'suportar peças girantes'],
    mancal: ['apoiar o eixo', 'sustentar o eixo', 'apoio do eixo', 'suportar o eixo', 'guiar o eixo', 'apoiar eixo'],
    rolamento: ['apoiar o eixo', 'reduzir o atrito', 'apoio do eixo', 'sustentar o eixo', 'permitir a rotação'],
    acoplamento: ['unir eixos', 'ligar dois eixos', 'acoplar eixos', 'transmitir torque entre eixos', 'unir dois eixos'],
    pino: ['fixar', 'fixação', 'posicionar', 'articular', 'unir peças', 'travar'],
    suporte: ['apoiar', 'sustentar', 'base', 'suporte', 'fixar', 'apoio'],
    cremalheira: ['transformar rotação em translação', 'converter rotação em movimento linear', 'movimento linear', 'movimento retilíneo'],
    polia: ['transmitir rotação por correia', 'transmitir movimento', 'transmitir potência', 'transmitir rotação'],
    correia: ['transmitir movimento entre polias', 'transmitir rotação', 'transmitir potência', 'transmitir movimento', 'ligar as polias'],
    rodaDentada: ['transmitir rotação por corrente', 'transmitir movimento', 'transmitir potência', 'transmitir rotação'],
    corrente: ['transmitir movimento entre rodas dentadas', 'transmitir rotação', 'transmitir potência', 'transmitir movimento'],
    volante: ['armazenar energia', 'acumular energia', 'regularizar a rotação', 'uniformizar a rotação', 'estabilizar a rotação', 'inércia'],
    biela: ['transformar rotação em translação', 'converter rotação em movimento linear', 'movimento alternativo', 'mover o pistão'],
    pistao: ['transformar pressão em força', 'movimento alternativo', 'comprimir', 'movimento linear', 'transformar translação em rotação'],
    came: ['acionar o seguidor', 'transformar rotação em translação', 'movimento alternado', 'comandar válvulas', 'mover o seguidor'],
    seguidor: ['seguir o came', 'acompanhar o came', 'transformar rotação em translação', 'movimento alternado', 'transmitir o movimento do came'],
    mola: ['armazenar energia', 'absorver impacto', 'amortecer', 'exercer força', 'elasticidade', 'manter contato'],
    chapa: ['estrutura', 'suporte', 'base', 'fixação', 'fechamento', 'apoio'],
    parafuso: ['unir peças', 'fixar', 'fixação', 'apertar', 'unir'],
    porca: ['fixar', 'fixação', 'travar o parafuso', 'unir peças', 'apertar'],
    arruela: ['distribuir a carga', 'proteger a superfície', 'evitar afrouxamento', 'travar', 'apoio do parafuso'],
};

const PERFIS = [['I', 'perfil I', 'duplo T', 'H'], ['U', 'perfil U', 'canal', 'C'], ['L', 'cantoneira', 'perfil L']];

const r2 = (v) => Math.round(v * 100) / 100;
const br = (v) => String(r2(v)).replace('.', ',');
const ehEngr = (x) => ['engrenagem', 'coroa', 'conica'].includes(x?.tipo) && x.p.z;

/**
 * Alvo do modo preencher para uma peça. `A` é a análise do conjunto (engrenamentos, correias) e `volume` o volume da peça (mm³).
 */
export function alvoPeca(peca, A, volume) {
    const t = TIPOS[peca.tipo], p = peca.p, mat = MATERIAIS[peca.mat] || MATERIAIS.aco;
    const nome = [t.nome, ...(NOMES_TIPO[peca.tipo] || [])];
    const funcao = FUNCAO[peca.tipo] ? { rotulo: 'Função (1 a 4 palavras)', aceitos: FUNCAO[peca.tipo] } : null;
    const num = (rotulo, valor, unidade = '', tolerancia = 0.02) => ({ rotulo, aceitos: [r2(valor)], unidade, tolerancia });
    let dica = '', campos = [], explicacao = '';
    const parEng = A?.engrenamentos?.find((o) => o.a === peca || o.b === peca);
    const outro = parEng ? (parEng.a === peca ? parEng.b : parEng.a) : null;
    switch (peca.tipo) {
        case 'eixo': {
            const m = massaG(peca, volume);
            dica = `Ø ${br(p.d)} × ${br(p.L)} mm · ${mat.nome}, ρ = ${br(mat.densidade)} g/cm³`;
            campos = [funcao, num('Massa aproximada', m, 'g', 0.1)];
            explicacao = `Massa = ρ·V = ${br(mat.densidade)} g/cm³ × π·d²/4·L ≈ ${br(m)} g (vale com 10% de erro).`;
            break;
        }
        case 'engrenagem': case 'coroa': {
            dica = `m = ${br(p.m)} mm · z = ${Math.round(p.z)} dentes`;
            campos = [num('Diâmetro primitivo d', p.m * p.z, 'mm')];
            explicacao = `d = m·z = ${br(p.m)} × ${Math.round(p.z)} = ${br(p.m * p.z)} mm.`;
            if (ehEngr(outro)) {
                const i = outro.p.z / p.z;
                campos.push(num(`Relação de transmissão i = z do par ÷ z desta (o par tem z = ${Math.round(outro.p.z)})`, i));
                explicacao += ` i = ${Math.round(outro.p.z)}/${Math.round(p.z)} = ${br(i)}.`;
            } else if (outro?.tipo === 'semfim') {
                const i = p.z / Math.round(outro.p.entradas);
                campos.push(num(`Relação de transmissão com o sem-fim de ${Math.round(outro.p.entradas)} entrada(s)`, i));
                explicacao += ` No sem-fim, i = z da coroa ÷ entradas = ${br(i)}.`;
            } else {
                campos.push(num('Diâmetro externo', p.m * (p.z + 2), 'mm'));
                explicacao += ` Externo = m·(z + 2) = ${br(p.m * (p.z + 2))} mm.`;
            }
            break;
        }
        case 'conica': {
            const i = p.zPar / p.z;
            dica = `m = ${br(p.m)} mm · z = ${Math.round(p.z)} · par com ${Math.round(p.zPar)} dentes`;
            campos = [num('Diâmetro primitivo (externo) d', p.m * p.z, 'mm'), num('Relação de transmissão i = z do par ÷ z desta', i)];
            explicacao = `d = m·z = ${br(p.m * p.z)} mm; i = ${Math.round(p.zPar)}/${Math.round(p.z)} = ${br(i)}. Eixos a 90°.`;
            break;
        }
        case 'semfim': {
            const e = Math.round(p.entradas);
            dica = `módulo axial m = ${br(p.m)} mm · ${e} entrada(s)`;
            campos = [num('Passo axial', Math.PI * p.m, 'mm'), num('Avanço por volta', e * Math.PI * p.m, 'mm')];
            explicacao = `Passo axial = π·m = ${br(Math.PI * p.m)} mm; avanço = entradas × passo = ${br(e * Math.PI * p.m)} mm.`;
            break;
        }
        case 'cremalheira':
            dica = `m = ${br(p.m)} mm`;
            campos = [num('Passo entre dentes', Math.PI * p.m, 'mm'), funcao];
            explicacao = `Passo = π·m = ${br(Math.PI * p.m)} mm. Com um pinhão, transforma rotação em translação.`;
            break;
        case 'polia': {
            const c = A?.correias?.find((o) => (o.a === peca || o.b === peca) && o.a?.tipo === 'polia' && o.b?.tipo === 'polia');
            const o2 = c ? (c.a === peca ? c.b : c.a) : null;
            dica = `Ø primitivo ${br(p.d)} mm`;
            if (o2) {
                const i = o2.p.d / p.d;
                campos = [num(`Relação de transmissão i = Ø da outra polia ÷ Ø desta (a outra tem Ø ${br(o2.p.d)} mm)`, i)];
                explicacao = `Sem escorregamento a velocidade da correia é a mesma: i = ${br(o2.p.d)}/${br(p.d)} = ${br(i)}.`;
            } else { campos = [funcao]; explicacao = 'A polia transmite rotação a outra polia por meio de uma correia.'; }
            break;
        }
        case 'rodaDentada': {
            const d = 2 * passoRoda(p);
            dica = `passo ${br(p.passo)} mm · z = ${Math.round(p.z)}`;
            campos = [num('Diâmetro primitivo', d, 'mm', 0.03), funcao];
            explicacao = `d = passo ÷ sen(180°/z) = ${br(d)} mm.`;
            break;
        }
        case 'biela':
            dica = `raio da manivela r = ${br(p.r)} mm · biela L = ${br(p.L)} mm`;
            campos = [num('Curso do pistão', 2 * p.r, 'mm'), funcao];
            explicacao = `Curso = 2r = ${br(2 * p.r)} mm; a biela converte a rotação da manivela em translação.`;
            break;
        case 'pistao':
            dica = `Ø do cilindro ${br(p.D)} mm`;
            campos = [num('Área do pistão', Math.PI * p.D ** 2 / 4, 'mm²', 0.03)];
            explicacao = `A = π·D²/4 = ${br(Math.PI * p.D ** 2 / 4)} mm².`;
            break;
        case 'came':
            dica = `raio de base ${br(p.rb)} mm · curso ${br(p.h)} mm`;
            campos = [num('Raio máximo do came', p.rb + p.h, 'mm'), funcao];
            explicacao = `Raio máximo = raio de base + curso = ${br(p.rb + p.h)} mm.`;
            break;
        case 'mola':
            dica = `arame Ø ${br(p.d)} mm · Ø médio ${br(p.D)} mm · ${Math.round(p.n)} espiras ativas`;
            campos = [num('Índice da mola C = D/d', p.D / p.d, '', 0.03), funcao];
            explicacao = `C = D/d = ${br(p.D / p.d)} (molas usuais ficam entre 4 e 12). Rigidez k = G·d⁴/(8·D³·n).`;
            break;
        case 'tubo':
            dica = `Ø externo ${br(p.De)} mm · Ø interno ${br(p.Di)} mm`;
            campos = [num('Espessura da parede', (p.De - p.Di) / 2, 'mm')];
            explicacao = `e = (De − Di)/2 = ${br((p.De - p.Di) / 2)} mm.`;
            break;
        case 'viga': {
            const k = Math.max(0, Math.min(2, Math.round(p.perfil)));
            campos = [{ rotulo: 'Tipo de perfil (letra)', aceitos: PERFIS[k] }];
            explicacao = 'Perfis I e U resistem bem à flexão no plano da alma; a cantoneira (L) é usada em treliças e reforços.';
            break;
        }
        default:
            campos = funcao ? [funcao] : [];
            explicacao = `${t.nome}.`;
    }
    return { id: peca.id, nome, dica, pergunta: 'Que peça é esta?', campos: campos.filter(Boolean), explicacao };
}
