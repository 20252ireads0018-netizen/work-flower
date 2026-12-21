/*
 * Projetos prontos do laboratório de Música (botão "Projetos prontos" da barra, ver lab-comum).
 * Cada modelo vira o formato de obterDados(): { tonica, escala, acorde, bpm, grade, foco, mostrar, nomes, timbre, vista, comp }.
 * Partitura (comp): alturas { s, a } com s = oitava·7 + letra (C4 = 28) e a = alteração; durações w h q e s (+ p = ponto).
 * Peças em domínio público, em arranjos simplificados próprios.
 */

const LETRA = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
/** 'C4', 'F#4', 'Bb3' → { s, a } */
function alt(nome) {
    const m = /^([A-G])([#b]?)(\d)$/.exec(nome);
    if (!m) throw new Error('Nota inválida: ' + nome);
    return { s: Number(m[3]) * 7 + LETRA[m[1]], a: m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0 };
}
/** Evento: 'q:E4', 'h.:C4', 'w:C4+E4+G4', 'e:r' (pausa). */
function ev(txt) {
    const [d, notas] = txt.split(':');
    const e = { d: d.replace('.', '') };
    if (d.includes('.')) e.p = 1;
    if (notas === 'r') e.r = 1;
    else e.n = notas.split('+').map(alt);
    return e;
}
const compasso = (txt) => txt.trim().split(/\s+/).map(ev);
const pauta = (id, inst, nome, compassos, vol = 0.8) => ({ id, inst, nome, vol, pan: 0, mudo: false, solo: false, cps: compassos.map(compasso) });

function projeto({ titulo, subtitulo, bpm, num = 4, den = 4, fifths = 0, modo = 'maior', tonica, escala, acorde, pautas }) {
    const n = Math.max(...pautas.map((p) => p.cps.length));
    for (const p of pautas) while (p.cps.length < n) p.cps.push([]);
    return {
        tonica, escala, acorde, bpm,
        grade: { melodia: Array.from({ length: 8 }, () => Array(16).fill(false)), bateria: Array.from({ length: 3 }, () => Array(16).fill(false)) },
        foco: 'piano', mostrar: 'escala', nomes: 'cifra', timbre: 'piano', vista: 'dividido',
        comp: { v: 1, titulo, subtitulo, bpm, num, den, fifths, modo, n, pautas },
    };
}

function odeAlegria() {
    const C = 'w:C3+E3+G3', G = 'w:G2+B2+D3';
    return projeto({
        titulo: 'Ode à Alegria (tema)', subtitulo: 'L. van Beethoven, Sinfonia nº 9, 4º mov. (1824) · domínio público · arranjo simplificado',
        bpm: 108, tonica: 'C', escala: 'maior', acorde: { tonica: 'C', tipo: 'maior' },
        pautas: [
            pauta('md', 'piano', 'Piano (melodia)', [
                'q:E4 q:E4 q:F4 q:G4', 'q:G4 q:F4 q:E4 q:D4', 'q:C4 q:C4 q:D4 q:E4', 'q.:E4 e:D4 h:D4',
                'q:E4 q:E4 q:F4 q:G4', 'q:G4 q:F4 q:E4 q:D4', 'q:C4 q:C4 q:D4 q:E4', 'q.:D4 e:C4 h:C4',
            ]),
            pauta('me', 'pianoEsq', 'Piano (mão esq.)', [C, G, C, G, C, G, C, 'h:G2+B2+D3 h:C3+E3+G3'], 0.6),
        ],
    });
}

function furElise() {
    const rh = ['q:r s:E5 s:D#5', 's:E5 s:D#5 s:E5 s:B4 s:D5 s:C5', 'e:A4 s:r s:C4 s:E4 s:A4', 'e:B4 s:r s:E4 s:G#4 s:B4',
        'e:C5 s:r s:E4 s:E5 s:D#5', 's:E5 s:D#5 s:E5 s:B4 s:D5 s:C5', 'e:A4 s:r s:C4 s:E4 s:A4', 'e:B4 s:r s:E4 s:C5 s:B4', 'q:A4 e:r'];
    const lhA = 's:A2 s:E3 s:A3 s:r e:r', lhE = 's:E2 s:E3 s:G#3 s:r e:r', vazio = 'q.:r';
    return projeto({
        titulo: 'Für Elise (trecho inicial)', subtitulo: 'L. van Beethoven, Bagatela WoO 59 (c. 1810) · domínio público',
        bpm: 66, num: 3, den: 8, modo: 'menor', tonica: 'A', escala: 'harmonica', acorde: { tonica: 'A', tipo: 'menor' },
        pautas: [
            pauta('md', 'piano', 'Piano (mão dir.)', rh),
            pauta('me', 'pianoEsq', 'Piano (mão esq.)', [vazio, vazio, lhA, lhE, lhA, vazio, lhA, lhE, lhA], 0.6),
        ],
    });
}

function escalaCadencia() {
    return projeto({
        titulo: 'Escala de Dó maior e cadência perfeita', subtitulo: 'I – IV – V – I: tônica, subdominante, dominante e volta à tônica',
        bpm: 96, tonica: 'C', escala: 'maior', acorde: { tonica: 'G', tipo: 'maior' },
        pautas: [
            pauta('md', 'piano', 'Piano (mão dir.)', [
                'q:C4 q:D4 q:E4 q:F4', 'q:G4 q:A4 q:B4 q:C5', 'q:C5 q:B4 q:A4 q:G4', 'q:F4 q:E4 q:D4 q:C4',
                'h:C4+E4+G4 h:C4+F4+A4', 'h:B3+D4+G4 h:C4+E4+G4',
            ]),
            pauta('me', 'pianoEsq', 'Piano (mão esq.)', ['w:C3', 'w:C3', 'w:C3', 'w:C3', 'h:C3 h:F2', 'h:G2 h:C3'], 0.6),
        ],
    });
}

function pachelbel() {
    const A = (n) => n;
    return projeto({
        titulo: 'Progressão do Cânone de Pachelbel', subtitulo: 'J. Pachelbel, Cânone em Ré (c. 1700) · domínio público · baixo e acordes',
        bpm: 72, fifths: 2, tonica: 'D', escala: 'maior', acorde: { tonica: 'D', tipo: 'maior' },
        pautas: [
            pauta('md', 'piano', 'Piano (acordes)', [
                A('h:D4+F#4+A4 h:C#4+E4+A4'), A('h:D4+F#4+B4 h:C#4+F#4+A4'), A('h:D4+G4+B4 h:D4+F#4+A4'), A('h:D4+G4+B4 h:C#4+E4+A4'),
                'q:F#5 q:E5 q:D5 q:C#5', 'q:B4 q:A4 q:B4 q:C#5', 'q:D5 q:C#5 q:B4 q:A4', 'q:G4 q:F#4 q:G4 q:E4',
            ]),
            pauta('me', 'pianoEsq', 'Piano (baixo)', [
                'h:D3 h:A2', 'h:B2 h:F#2', 'h:G2 h:D2', 'h:G2 h:A2', 'h:D3 h:A2', 'h:B2 h:F#2', 'h:G2 h:D2', 'h:G2 h:A2',
            ], 0.6),
        ],
    });
}

function popIVviIV() {
    return projeto({
        titulo: 'Progressão I – V – vi – IV em Dó', subtitulo: 'C – G – Am – F, a sequência de acordes mais comum da música pop',
        bpm: 92, tonica: 'C', escala: 'maior', acorde: { tonica: 'A', tipo: 'menor' },
        pautas: [
            pauta('md', 'piano', 'Piano (acordes)', ['w:C4+E4+G4', 'w:B3+D4+G4', 'w:C4+E4+A4', 'w:C4+F4+A4', 'h:C4+E4+G4 h:C4+E4+G4', 'h:B3+D4+G4 h:B3+D4+G4', 'h:C4+E4+A4 h:C4+E4+A4', 'h:C4+F4+A4 h:C4+F4+A4']),
            pauta('me', 'pianoEsq', 'Piano (baixo)', ['w:C3', 'w:G2', 'w:A2', 'w:F2', 'q:C3 q:C3 q:C3 q:C3', 'q:G2 q:G2 q:G2 q:G2', 'q:A2 q:A2 q:A2 q:A2', 'q:F2 q:F2 q:F2 q:F2'], 0.6),
        ],
    });
}

/* Melodias famosas (domínio público / folclore), escritas na altura que o músico lê. */
const ACMP = { C: 'w:C3+E3+G3', F: 'w:F2+A2+C3', G: 'w:G2+B2+D3', Am: 'w:A2+C3+E3', Dm: 'w:D3+F3+A3', E: 'w:E2+G#2+B2', G7: 'w:G2+B2+F3' };
const ACMP3 = { C: 'h.:C3+E3+G3', F: 'h.:F2+A2+C3', G: 'h.:G2+B2+D3', Am: 'h.:A2+C3+E3', Dm: 'h.:D3+F3+A3', E: 'h.:E2+G#2+B2', G7: 'h.:G2+B2+F3' };
function famosa({ titulo, subtitulo, bpm, num = 4, modo = 'maior', tonica = 'C', inst, nomeInst, melodia, cifras }) {
    const tab = num === 3 ? ACMP3 : ACMP;
    return projeto({
        titulo, subtitulo, bpm, num, modo, tonica, escala: modo === 'menor' ? 'harmonica' : 'maior', acorde: { tonica, tipo: modo === 'menor' ? 'menor' : 'maior' },
        pautas: [pauta('mel', inst, nomeInst, melodia), pauta('acp', 'piano', 'Piano (acompanhamento)', cifras.map((c) => tab[c]), 0.5)],
    });
}
const FAMOSAS = [
    { id: 'brilha', nome: 'Brilha, Brilha Estrelinha', inst: 'flautaDoce', ni: 'Flauta doce', bpm: 100, sub: 'Melodia francesa do séc. XVIII · domínio público',
        mel: ['q:C5 q:C5 q:G5 q:G5', 'q:A5 q:A5 h:G5', 'q:F5 q:F5 q:E5 q:E5', 'q:D5 q:D5 h:C5', 'q:G5 q:G5 q:F5 q:F5', 'q:E5 q:E5 h:D5', 'q:G5 q:G5 q:F5 q:F5', 'q:E5 q:E5 h:D5', 'q:C5 q:C5 q:G5 q:G5', 'q:A5 q:A5 h:G5', 'q:F5 q:F5 q:E5 q:E5', 'q:D5 q:D5 h:C5'],
        cif: ['C', 'F', 'G', 'C', 'C', 'G', 'C', 'G', 'C', 'F', 'G', 'C'] },
    { id: 'parabens', nome: 'Parabéns a Você', inst: 'saxAlto', ni: 'Sax alto', bpm: 110, num: 3, sub: 'Melodia de "Good Morning to All" (1893) · domínio público',
        mel: ['h:r q:G4', 'q.:G4 e:A4 q:G4', 'h:C5 q:B4', 'h:r q:G4', 'q.:G4 e:A4 q:G4', 'h:D5 q:C5', 'h:r q:G4', 'q:G5 q:E5 q:C5', 'q:B4 q:A4 q:F5', 'q.:F5 e:E5 q:C5', 'q:D5 h:C5'],
        cif: ['C', 'C', 'G', 'G', 'G', 'C', 'C', 'F', 'F', 'C', 'G'] },
    { id: 'jingle', nome: 'Jingle Bells (refrão)', inst: 'violino', ni: 'Violino', bpm: 120, sub: 'J. Pierpont (1857) · domínio público',
        mel: ['q:E5 q:E5 h:E5', 'q:E5 q:E5 h:E5', 'q:E5 q:G5 q.:C5 e:D5', 'w:E5', 'q:F5 q:F5 q.:F5 e:F5', 'q:F5 q:E5 q:E5 e:E5 e:E5', 'q:E5 q:D5 q:D5 q:E5', 'h:D5 h:G5'],
        cif: ['C', 'C', 'C', 'C', 'F', 'C', 'G', 'G'] },
    { id: 'saints', nome: 'When the Saints Go Marching In', inst: 'trompete', ni: 'Trompete', bpm: 130, sub: 'Spiritual tradicional · domínio público',
        mel: ['q:r q:C5 q:E5 q:F5', 'w:G5', 'q:r q:C5 q:E5 q:F5', 'w:G5', 'q:r q:C5 q:E5 q:F5', 'h:G5 h:E5', 'h:C5 h:E5', 'w:D5', 'q:r q:E5 q:E5 q:D5', 'h.:C5 q:C5', 'h:E5 q:G5 q:G5', 'h.:F5 q:F5', 'q:r q:E5 q:F5 q:G5', 'h:E5 h:C5', 'h:D5 h:D5', 'w:C5'],
        cif: ['C', 'C', 'C', 'C', 'C', 'C', 'C', 'G', 'C', 'C', 'C', 'F', 'C', 'C', 'G', 'C'] },
    { id: 'greensleeves', nome: 'Greensleeves', inst: 'violino', ni: 'Violino', bpm: 90, num: 3, modo: 'menor', ton: 'A', sub: 'Canção inglesa do séc. XVI · domínio público',
        mel: ['h:r q:A4', 'h:C5 q:D5', 'q.:E5 e:F5 q:E5', 'h:D5 q:B4', 'q.:G4 e:A4 q:B4', 'h:C5 q:A4', 'q.:A4 e:G#4 q:A4', 'h:B4 q:G#4', 'h:E4 q:A4', 'h:C5 q:D5', 'q.:E5 e:F5 q:E5', 'h:D5 q:B4', 'q.:G4 e:A4 q:B4', 'q.:C5 e:B4 q:A4', 'q.:G#4 e:F#4 q:G#4', 'h.:A4'],
        cif: ['Am', 'Am', 'Am', 'G', 'G', 'Am', 'Am', 'E', 'E', 'Am', 'Am', 'G', 'G', 'Am', 'E', 'Am'] },
    { id: 'ciranda', nome: 'Ciranda, Cirandinha', inst: 'saxAlto', ni: 'Sax alto', bpm: 110, sub: 'Cantiga de roda brasileira · folclore',
        mel: ['q:G4 q:G4 q:A4 q:G4', 'q:F4 q:E4 h:D4', 'q:D4 q:D4 q:E4 q:F4', 'h:E4 h:C4', 'q:G4 q:G4 q:A4 q:G4', 'q:F4 q:E4 h:D4', 'q:D4 q:E4 q:D4 q:B3', 'w:C4'],
        cif: ['C', 'G', 'G7', 'C', 'C', 'G', 'G7', 'C'] },
    { id: 'atirei', nome: 'Atirei o Pau no Gato', inst: 'flautaDoce', ni: 'Flauta doce', bpm: 116, sub: 'Cantiga de roda brasileira · folclore',
        mel: ['q:G5 q:F5 q:E5 q:D5', 'q:E5 q:F5 h:G5', 'q:G5 q:A5 q:G5 q:F5', 'h:E5 h:r', 'q:F5 q:E5 q:D5 q:E5', 'q:F5 q:G5 h:G5', 'q:G5 q:F5 q:E5 q:D5', 'w:C5'],
        cif: ['C', 'C', 'G', 'C', 'G', 'C', 'G', 'C'] },
    { id: 'ode-sax', nome: 'Ode à Alegria (sax)', inst: 'saxAlto', ni: 'Sax alto', bpm: 108, sub: 'L. van Beethoven (1824) · domínio público',
        mel: ['q:E5 q:E5 q:F5 q:G5', 'q:G5 q:F5 q:E5 q:D5', 'q:C5 q:C5 q:D5 q:E5', 'q.:E5 e:D5 h:D5', 'q:E5 q:E5 q:F5 q:G5', 'q:G5 q:F5 q:E5 q:D5', 'q:C5 q:C5 q:D5 q:E5', 'q.:D5 e:C5 h:C5'],
        cif: ['C', 'G', 'C', 'G', 'C', 'G', 'C', 'C'] },
];
const MODELOS_FAMOSAS = FAMOSAS.map((f) => ({
    id: 'fam-' + f.id, grupo: 'Músicas famosas', nome: `${f.nome} (${f.ni.toLowerCase()})`, texto: `${f.ni} com acompanhamento de piano. ${f.sub}.`,
    dados: () => famosa({ titulo: f.nome, subtitulo: f.sub, bpm: f.bpm, num: f.num || 4, modo: f.modo, tonica: f.ton || 'C', inst: f.inst, nomeInst: f.ni, melodia: f.mel, cifras: f.cif }),
}));

export const MODELOS = [
    { id: 'ode-alegria', grupo: 'Peças (domínio público)', nome: 'Ode à Alegria (Beethoven)', texto: 'Tema da 9ª Sinfonia em Dó maior, melodia em graus conjuntos e acordes I e V na mão esquerda.', dados: odeAlegria },
    { id: 'fur-elise', grupo: 'Peças (domínio público)', nome: 'Für Elise, trecho inicial (Beethoven)', texto: 'Lá menor em 3/8: o motivo Mi–Ré♯ e os arpejos de Lá menor e Mi maior (sensível Sol♯).', dados: furElise },
    { id: 'pachelbel', grupo: 'Progressões', nome: 'Cânone de Pachelbel', texto: 'Ré maior: D – A – Bm – F♯m – G – D – G – A, primeiro em acordes e depois com uma linha melódica.', dados: pachelbel },
    { id: 'pop', grupo: 'Progressões', nome: 'Progressão I – V – vi – IV', texto: 'C – G – Am – F com condução de vozes próxima e baixo na fundamental.', dados: popIVviIV },
    { id: 'escala-cadencia', grupo: 'Escalas e cadências', nome: 'Escala de Dó maior e cadência I–IV–V–I', texto: 'Escala ascendente e descendente seguida da cadência perfeita (V → I).', dados: escalaCadencia },
    ...MODELOS_FAMOSAS,
];
