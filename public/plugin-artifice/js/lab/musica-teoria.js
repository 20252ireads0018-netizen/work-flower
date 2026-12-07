/*
 * Música — teoria e catálogo de instrumentos (sem dependências).
 * Alturas da partitura: { s, a } — s = passo diatônico (oitava*7 + letra, C=0; C4 = 28), a = alteração (-2..2).
 * Durações em ticks: semínima = 480 (como no MIDI, PPQ 480).
 */

export const LETRAS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
export const SOLFEJO = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'];
export const LETRA_PC = [0, 2, 4, 5, 7, 9, 11];
export const SIMB_ACID = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' };
export const PPQ = 480;

export const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
export const midiDe = ({ s, a = 0 }) => 12 * (Math.floor(s / 7) + 1) + LETRA_PC[((s % 7) + 7) % 7] + a;
export const oitavaDe = (s) => Math.floor(s / 7);

export function nomeAltura({ s, a = 0 }, solfejo = false) {
    const l = ((s % 7) + 7) % 7;
    return (solfejo ? SOLFEJO[l] : LETRAS[l]) + SIMB_ACID[String(a)] + oitavaDe(s);
}
export const nomeDuplo = (alt) => nomeAltura(alt) + ' · ' + nomeAltura(alt, true);
export const hz = (midi) => freq(midi).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Hz';

/* ---------- armadura de clave ---------- */
const ORDEM_SUST = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
const ORDEM_BEM = [6, 2, 5, 1, 4, 0, 3];  // B E A D G C F
export function alteracaoArmadura(letra, fifths) {
    if (fifths > 0) return ORDEM_SUST.slice(0, fifths).includes(letra) ? 1 : 0;
    if (fifths < 0) return ORDEM_BEM.slice(0, -fifths).includes(letra) ? -1 : 0;
    return 0;
}
// passos (clave de sol) onde se escrevem os acidentes da armadura
export const POS_SUST_SOL = [38, 35, 39, 36, 33, 37, 34]; // F5 C5 G5 D5 A4 E5 B4
export const POS_BEM_SOL = [34, 37, 33, 36, 32, 35, 31];  // B4 E5 A4 D5 G4 C5 F4

const MAIORES = ['C♭', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯'];
const MENORES = ['A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'A♯'];
const SOLF = (n) => SOLFEJO[LETRAS.indexOf(n[0])] + n.slice(1);
export function nomeTonalidade(fifths, modo = 'maior') {
    const n = (modo === 'menor' ? MENORES : MAIORES)[fifths + 7];
    return SOLF(n) + (modo === 'menor' ? ' menor' : ' maior') + ` (${n}${modo === 'menor' ? 'm' : ''})`;
}
/** Tônica { letra, a } da tonalidade. */
export function tonicaDe(fifths, modo = 'maior') {
    const n = (modo === 'menor' ? MENORES : MAIORES)[fifths + 7];
    return { letra: LETRAS.indexOf(n[0]), a: n.includes('♯') ? 1 : n.includes('♭') ? -1 : 0 };
}

/* ---------- intervalos e graus ---------- */
const NUM_NOME = ['uníssono', '2ª', '3ª', '4ª', '5ª', '6ª', '7ª', '8ª'];
/** Intervalo simples (passos 0–6 de letra, semi 0–11 ascendente). */
export function nomeIntervaloCompleto(semi, passos) {
    const p = ((passos % 7) + 7) % 7;
    let dif = semi - LETRA_PC[p];
    if (dif > 6) dif -= 12;
    if (dif < -6) dif += 12;
    const justo = [0, 3, 4].includes(p);
    const q = justo ? ({ '-2': 'dupl. diminuta', '-1': 'diminuta', '0': 'justa', '1': 'aumentada', '2': 'dupl. aumentada' }[dif])
        : ({ '-2': 'diminuta', '-1': 'menor', '0': 'maior', '1': 'aumentada', '2': 'dupl. aumentada' }[dif]);
    if (p === 0) return dif === 0 ? 'uníssono (a própria tônica)' : 'uníssono ' + (q || 'alterado');
    return `${NUM_NOME[p]} ${q || 'alterada'}`;
}
const NOMES_GRAU = ['tônica', 'supertônica', 'mediante', 'subdominante', 'dominante', 'superdominante', 'sensível'];
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
/** Grau e intervalo de uma altura em relação à tônica da tonalidade. */
export function grauNaTonalidade(alt, fifths, modo = 'maior') {
    const t = tonicaDe(fifths, modo);
    const l = ((alt.s % 7) + 7) % 7;
    const passos = (l - t.letra + 7) % 7;
    const pcT = (LETRA_PC[t.letra] + t.a + 12) % 12;
    const semi = ((midiDe(alt) - pcT) % 12 + 12) % 12;
    const intervalo = nomeIntervaloCompleto(semi, passos);
    const naEscala = alteracaoArmadura(l, fifths) === (alt.a || 0) || (modo === 'menor' && passos === 6 && semi === 11);
    let nomeG = NOMES_GRAU[passos];
    if (passos === 6 && semi === 10) nomeG = 'subtônica';
    return { grau: ROMANOS[passos], nome: nomeG, intervalo, naEscala, semi };
}

/** Reescreve um MIDI como { s, a }: prefere a nota da armadura, depois natural, depois a direção (1 sustenido, -1 bemol). */
export function soletrarMidi(midi, fifths = 0, dir = 0) {
    const pc = ((midi % 12) + 12) % 12;
    const oit = Math.floor(midi / 12) - 1;
    const cands = [];
    for (let l = 0; l < 7; l++) {
        for (let a = -2; a <= 2; a++) {
            if (((LETRA_PC[l] + a) % 12 + 12) % 12 !== pc) continue;
            // oitava da letra: B♯ pertence à oitava anterior, C♭ à seguinte
            const o = oit + (LETRA_PC[l] + a >= 12 ? -1 : LETRA_PC[l] + a < 0 ? 1 : 0);
            let custo = Math.abs(a) * 3;
            if (alteracaoArmadura(l, fifths) === a) custo -= 4;
            if (a !== 0 && Math.sign(a) === (dir || Math.sign(fifths) || 1)) custo -= 1;
            cands.push({ s: o * 7 + l, a, custo });
        }
    }
    cands.sort((x, y) => x.custo - y.custo);
    return { s: cands[0].s, a: cands[0].a };
}

/* ---------- durações ---------- */
export const DURACOES = {
    w: { nome: 'Semibreve', ticks: 1920, valor: 'vale 4 tempos (semínima = 1)', tipo: 'whole', tecla: '1' },
    h: { nome: 'Mínima', ticks: 960, valor: 'vale 2 tempos', tipo: 'half', tecla: '2' },
    q: { nome: 'Semínima', ticks: 480, valor: 'vale 1 tempo', tipo: 'quarter', tecla: '3' },
    e: { nome: 'Colcheia', ticks: 240, valor: 'vale ½ tempo', tipo: 'eighth', tecla: '4' },
    s: { nome: 'Semicolcheia', ticks: 120, valor: 'vale ¼ de tempo', tipo: '16th', tecla: '5' },
};
export const ORDEM_DUR = ['w', 'h', 'q', 'e', 's'];
export const ticksEv = (ev) => DURACOES[ev.d].ticks * (ev.p ? 1.5 : 1);
/** Quebra uma quantidade de ticks em figuras válidas (maiores primeiro). */
export function decompor(ticks) {
    const out = [];
    const op = [];
    for (const d of ORDEM_DUR) { op.push({ d, p: 1, t: DURACOES[d].ticks * 1.5 }); op.push({ d, p: 0, t: DURACOES[d].ticks }); }
    op.sort((a, b) => b.t - a.t);
    let r = ticks;
    while (r >= 120) {
        const f = op.find((o) => o.t <= r && (o.p === 0 || o.d !== 's'));
        if (!f) break;
        out.push({ d: f.d, p: f.p });
        r -= f.t;
    }
    return out;
}
export const capacidade = (num, den) => num * (1920 / den);
/** Unidade de tempo (ticks): compostos (6/8, 9/8, 12/8) contam a semínima pontuada. */
export const unidadeTempo = (num, den) => (den === 8 && num % 3 === 0 && num > 3 ? 720 : 1920 / den);
export const tempoComposto = (num, den) => den === 8 && num % 3 === 0 && num > 3;

export const DINAMICAS = {
    pp: { nome: 'pianíssimo', vel: 0.26 }, p: { nome: 'piano', vel: 0.36 }, mp: { nome: 'mezzo-piano', vel: 0.48 },
    mf: { nome: 'mezzo-forte', vel: 0.6 }, f: { nome: 'forte', vel: 0.76 }, ff: { nome: 'fortíssimo', vel: 0.92 },
};

/* ---------- claves ---------- */
// passo da linha de cima do pentagrama em cada clave
export const CLAVES = {
    sol: { nome: 'Clave de sol', topo: 38, sinal: 'G', linha: 2, deslocArmadura: 0 },
    fa: { nome: 'Clave de fá', topo: 26, sinal: 'F', linha: 4, deslocArmadura: -14 },
    do: { nome: 'Clave de dó (3ª linha)', topo: 32, sinal: 'C', linha: 3, deslocArmadura: -7 },
    perc: { nome: 'Clave de percussão', topo: 38, sinal: 'percussion', linha: 2, deslocArmadura: 0 },
};

/* ---------- bateria (pauta de percussão: posição → peça) ---------- */
export const PECAS = {
    bumbo: { nome: 'Bumbo', s: 31, gm: 36, x: false, tecla: 'a' },
    surdo: { nome: 'Surdo (tom de chão)', s: 33, gm: 43, x: false, tecla: 'g' },
    caixa: { nome: 'Caixa', s: 35, gm: 38, x: false, tecla: 's' },
    tom2: { nome: 'Tom médio', s: 36, gm: 47, x: false, tecla: 'f' },
    tom1: { nome: 'Tom agudo', s: 37, gm: 50, x: false, tecla: 'd' },
    conducao: { nome: 'Prato de condução', s: 38, gm: 51, x: true, tecla: 'l' },
    chimbal: { nome: 'Chimbal fechado', s: 39, gm: 42, x: true, tecla: 'h' },
    prato: { nome: 'Prato de ataque', s: 40, gm: 49, x: true, tecla: 'k' },
    chimbalAberto: { nome: 'Chimbal aberto', s: 41, gm: 46, x: true, tecla: 'j' },
};
export function pecaDoPasso(s) {
    let melhor = null, d = 99;
    for (const [id, p] of Object.entries(PECAS)) if (Math.abs(p.s - s) < d) { d = Math.abs(p.s - s); melhor = id; }
    return melhor;
}

/* ---------- instrumentos ---------- */
// min/max = extensão REAL (som, MIDI). transp = som − escrita (semitons). gm = programa General MIDI (0–127).
export const INSTRUMENTOS = {
    piano: {
        nome: 'Piano', abrev: 'Pno.', familia: 'Teclas (cordas percutidas)', clave: 'sol', transp: 0, min: 21, max: 108, timbre: 'piano', gm: 0,
        afinacao: '88 teclas, de A0 (27,5 Hz) a C8 (4186 Hz); temperamento igual.',
        som: 'Cada tecla aciona um martelo de feltro que percute cordas de aço esticadas sobre uma tábua harmônica; o abafador cai ao soltar a tecla.',
    },
    pianoEsq: {
        nome: 'Piano (mão esq.)', abrev: 'Pno. E', familia: 'Teclas (cordas percutidas)', clave: 'fa', transp: 0, min: 21, max: 108, timbre: 'piano', gm: 0,
        afinacao: 'Mesmo piano, escrito em clave de fá para a região grave.',
        som: 'Martelos percutem as cordas; nos graves as cordas são revestidas de cobre para vibrar mais devagar.',
    },
    violao: {
        nome: 'Violão', abrev: 'Vl.', familia: 'Cordas dedilhadas', clave: 'sol', clave8: -1, transp: -12, min: 40, max: 83, timbre: 'violao', gm: 24,
        afinacao: 'E2 A2 D3 G3 B3 E4 (6ª → 1ª corda). Escreve-se uma oitava acima do som.',
        som: 'A corda dedilhada vibra; o tampo e a caixa de ressonância amplificam o som. Os trastes dividem a corda em semitons.',
    },
    baixo: {
        nome: 'Baixo elétrico', abrev: 'Bx.', familia: 'Cordas dedilhadas (elétrico)', clave: 'fa', transp: -12, min: 28, max: 63, timbre: 'baixo', gm: 33,
        afinacao: 'E1 A1 D2 G2 (4 cordas, 20 trastes). Escreve-se uma oitava acima do som.',
        som: 'A corda de aço vibra sobre captadores magnéticos, que convertem a vibração em sinal elétrico para o amplificador.',
    },
    harpa: {
        nome: 'Harpa', abrev: 'Hp.', familia: 'Cordas dedilhadas', clave: 'sol', transp: 0, min: 24, max: 103, timbre: 'harpa', gm: 46,
        afinacao: '47 cordas em escala diatônica; 7 pedais mudam cada nota em ♭, ♮ ou ♯.',
        som: 'Cordas pinçadas com a polpa dos dedos; a caixa inclinada amplifica.',
    },
    kalimba: {
        nome: 'Kalimba', abrev: 'Kal.', familia: 'Idiofone dedilhado (lamelofone)', clave: 'sol', transp: 0, min: 60, max: 88, timbre: 'kalimba', gm: 108,
        afinacao: '17 lâminas em Dó maior, de C4 a E6, alternadas do centro para as bordas.',
        som: 'O polegar dobra e solta lâminas metálicas presas numa ponte; o comprimento livre de cada lâmina define a nota.',
    },
    flauta: {
        nome: 'Flauta transversal', abrev: 'Fl.', familia: 'Sopros — madeiras (aresta)', clave: 'sol', transp: 0, min: 60, max: 96, timbre: 'flauta', gm: 73,
        afinacao: 'Em Dó, de C4 a C7 (B3 com pé em Si).',
        som: 'O jato de ar bate na aresta do bocal e faz a coluna de ar vibrar; as chaves encurtam ou alongam o tubo.',
    },
    flautaDoce: {
        nome: 'Flauta doce soprano', abrev: 'Fl. d.', familia: 'Sopros — madeiras (aresta, com bisel)', clave: 'sol', clave8: 1, transp: 12, min: 72, max: 98, timbre: 'flautaDoce', gm: 74,
        afinacao: 'Em Dó: escrita de C4 a D6, soa uma oitava acima (C5 a D7). 7 furos na frente e 1 do polegar.',
        som: 'O canal dirige o ar contra o bisel; tampar furos alonga a coluna de ar e abaixa a nota. O polegar entreaberto ajuda a passar para a oitava de cima.',
    },
    clarinete: {
        nome: 'Clarinete em Si♭', abrev: 'Cl.', familia: 'Sopros — madeiras (palheta simples)', clave: 'sol', transp: -2, min: 50, max: 94, timbre: 'clarinete', gm: 71,
        afinacao: 'Transpositor: o C escrito soa B♭ (2ª maior abaixo). Escrito de E3 a C7.',
        som: 'Uma palheta de cana vibra contra a boquilha; o tubo cilíndrico favorece harmônicos ímpares (som "oco") e sobe uma 12ª com a chave de registro.',
    },
    saxAlto: {
        nome: 'Sax alto em Mi♭', abrev: 'Sax A.', familia: 'Sopros — madeiras (palheta simples, corpo de metal)', clave: 'sol', transp: -9, min: 49, max: 81, timbre: 'sax', gm: 65, escrita: 'B♭3–F♯6',
        afinacao: 'Transpositor: o C escrito soa E♭ (6ª maior abaixo). Escrito de B♭3 a F♯6.',
        som: 'Palheta simples como o clarinete, mas o tubo cônico de latão produz todos os harmônicos e sobe uma oitava com a chave de oitava.',
    },
    saxTenor: {
        nome: 'Sax tenor em Si♭', abrev: 'Sax T.', familia: 'Sopros — madeiras (palheta simples, corpo de metal)', clave: 'sol', transp: -14, min: 44, max: 76, timbre: 'saxTenor', gm: 66, escrita: 'B♭3–F♯6',
        afinacao: 'Transpositor: soa uma 9ª maior abaixo do escrito. Escrito de B♭3 a F♯6.',
        som: 'Palheta simples, tubo cônico de latão; mesma digitação do sax alto.',
    },
    trompete: {
        nome: 'Trompete em Si♭', abrev: 'Tpt.', familia: 'Sopros — metais (bocal)', clave: 'sol', transp: -2, min: 52, max: 82, timbre: 'trompete', gm: 56, escrita: 'F♯3–C6',
        afinacao: 'Transpositor: o C escrito soa B♭. Escrito de F♯3 a C6 (extensão usual).',
        som: 'Os lábios vibram no bocal; a série harmônica é escolhida pela pressão dos lábios e os 3 pistões acrescentam tubo: 2º = ½ tom, 1º = 1 tom, 3º = 1 tom e meio.',
    },
    trombone: {
        nome: 'Trombone', abrev: 'Tbn.', familia: 'Sopros — metais (bocal, vara)', clave: 'fa', transp: 0, min: 40, max: 72, timbre: 'trombone', gm: 57,
        afinacao: 'Em Si♭, não transpositor; 7 posições da vara, de E2 a C5 (usual).',
        som: 'Vibração dos lábios no bocal; a vara alonga o tubo em 7 posições, cada uma meio tom abaixo da anterior.',
    },
    violino: {
        nome: 'Violino', abrev: 'Vln.', familia: 'Cordas friccionadas', clave: 'sol', transp: 0, min: 55, max: 100, timbre: 'violino', gm: 40,
        afinacao: 'G3 D4 A4 E5, em quintas justas.',
        som: 'A crina do arco (com breu) prende e solta a corda muitas vezes por segundo; o cavalete passa a vibração ao tampo e a alma ao fundo.',
    },
    viola: {
        nome: 'Viola', abrev: 'Vla.', familia: 'Cordas friccionadas', clave: 'do', transp: 0, min: 48, max: 88, timbre: 'viola', gm: 41,
        afinacao: 'C3 G3 D4 A4, em quintas justas; escrita na clave de dó na 3ª linha.',
        som: 'Como o violino, um pouco maior, com timbre mais escuro.',
    },
    violoncelo: {
        nome: 'Violoncelo', abrev: 'Vc.', familia: 'Cordas friccionadas', clave: 'fa', transp: 0, min: 36, max: 81, timbre: 'cello', gm: 42,
        afinacao: 'C2 G2 D3 A3, em quintas justas.',
        som: 'Tocado sentado com espigão no chão; arco friccionando cordas longas e grossas.',
    },
    contrabaixo: {
        nome: 'Contrabaixo', abrev: 'Cb.', familia: 'Cordas friccionadas', clave: 'fa', transp: -12, min: 28, max: 67, timbre: 'contrabaixo', gm: 43,
        afinacao: 'E1 A1 D2 G2, em quartas justas. Escreve-se uma oitava acima do som.',
        som: 'O maior das cordas da orquestra; arco ou pizzicato.',
    },
    xilofone: {
        nome: 'Xilofone', abrev: 'Xil.', familia: 'Percussão de altura definida (idiofone)', clave: 'sol', transp: 12, min: 65, max: 108, timbre: 'xilofone', gm: 13,
        afinacao: 'Teclas de madeira dispostas como um piano; escreve-se uma oitava abaixo do som (F3–C7 escrito).',
        som: 'Baquetas duras percutem barras de madeira; tubos ressonadores sob as barras reforçam a fundamental.',
    },
    marimba: {
        nome: 'Marimba', abrev: 'Mar.', familia: 'Percussão de altura definida (idiofone)', clave: 'sol', transp: 0, min: 45, max: 96, timbre: 'marimba', gm: 12,
        afinacao: 'Barras de madeira afinadas com a fundamental e o 4º harmônico (duas oitavas acima).',
        som: 'Baquetas macias percutem barras largas; ressonadores longos dão o som grave e redondo.',
    },
    voz: {
        nome: 'Voz (soprano)', abrev: 'S.', familia: 'Voz', clave: 'sol', transp: 0, min: 60, max: 84, timbre: 'voz', gm: 52,
        afinacao: 'Soprano: C4 a C6, aproximadamente.',
        som: 'As pregas vocais vibram com o ar dos pulmões; a boca e a garganta filtram o som (formantes) e formam as vogais.',
    },
    bateria: {
        nome: 'Bateria', abrev: 'Bat.', familia: 'Percussão (altura indefinida)', clave: 'perc', transp: 0, min: 0, max: 127, timbre: 'bateria', gm: 0, perc: true,
        afinacao: 'Bumbo, caixa, tons, surdo, chimbal e pratos. Na pauta, cada linha/espaço é uma peça (pratos com cabeça em x).',
        som: 'Peles esticadas (membranofones) e pratos de bronze (idiofones) percutidos com baquetas e pedais.',
    },
};

export const nomeClaveInstrumento = (inst) => CLAVES[inst.clave].nome + (inst.clave8 ? (inst.clave8 < 0 ? ' com 8 abaixo' : ' com 8 acima') : '');

/** Texto da transposição. */
export function textoTransposicao(inst) {
    if (!inst.transp) return 'Não transpositor (soa como se escreve).';
    const t = inst.transp;
    const tab = { '-2': '2ª maior abaixo', '-9': '6ª maior abaixo', '-14': '9ª maior abaixo', '-12': 'uma oitava abaixo', '12': 'uma oitava acima', '-7': '5ª justa abaixo' };
    return 'Soa ' + (tab[String(t)] || `${t} semitons`) + ' do escrito.';
}

/** Extensão escrita em texto, ex.: "E3–C7 (escrita) · D3–B♭6 (som real)". */
export function textoExtensao(inst) {
    if (inst.perc) return 'Altura indefinida';
    const n = (m) => { const a = soletrarMidi(m, inst.transp ? -1 : 0, -1); return nomeAltura(a); };
    const real = `${n(inst.min)}–${n(inst.max)}`;
    if (!inst.transp) return real + ` (${freq(inst.min).toFixed(1)}–${freq(inst.max).toFixed(0)} Hz)`;
    return `${inst.escrita || `${n(inst.min - inst.transp)}–${n(inst.max - inst.transp)}`} escrita · ${real} som real`;
}
