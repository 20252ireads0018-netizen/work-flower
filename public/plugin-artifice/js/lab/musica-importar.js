/*
 * Importar partituras de fora para o laboratório de Música:
 *   lerMusicXml(texto, alvo)  → composição (formato de musica-partitura: { titulo, bpm, num, den, fifths, n, pautas })
 *   lerMidi(arrayBuffer, alvo) → composição
 * alvo = id de instrumento (T.INSTRUMENTOS) ou 'auto' (adivinha pelo nome/programa de cada parte).
 * Tudo vira notas { tick, dur, midi (som real) } por parte; depois é quantizado em semicolcheias e escrito em compassos,
 * com ligaduras quando a nota atravessa a barra. Quiálteras e vozes simultâneas viram a aproximação mais próxima.
 */
const V = new URL(import.meta.url).search;
const T = await import('./musica-teoria.js' + V);

const Q = 120; // semicolcheia em ticks (PPQ 480)

const PALAVRAS = [
    [/alto\s*sax|sax.*alto|saxofone\s*alto|\bsax\b|saxophone|saxofone/i, 'saxAlto'], [/tenor\s*sax|sax.*tenor/i, 'saxTenor'],
    [/violin|violino/i, 'violino'], [/viola/i, 'viola'], [/cello|violoncelo/i, 'cello'],
    [/recorder|flauta\s*doce/i, 'flautaDoce'], [/flute|flauta/i, 'flauta'], [/clarinet/i, 'clarinete'],
    [/trumpet|trompete/i, 'trompete'], [/trombone/i, 'trombone'],
    [/bass|baixo/i, 'baixo'], [/guitar|viol[aã]o/i, 'violao'], [/harp|harpa/i, 'harpa'],
    [/kalimba/i, 'kalimba'], [/xylo|xilofone|marimba|vibraphone/i, 'xilofone'], [/drum|bateria|percuss/i, 'bateria'],
    [/voice|voz|vocal|soprano|tenor|alto/i, 'voz'], [/piano|keyboard|teclado/i, 'piano'],
];
const GM = (prog) => (prog < 8 ? 'piano' : prog < 16 ? 'xilofone' : prog < 24 ? 'piano' : prog < 32 ? 'violao' : prog < 40 ? 'baixo'
    : prog === 40 ? 'violino' : prog === 41 ? 'viola' : prog === 42 ? 'cello' : prog < 56 ? 'violino' : prog < 64 ? (prog === 56 ? 'trompete' : prog === 57 ? 'trombone' : 'trompete')
        : prog < 72 ? (prog === 64 || prog === 65 ? 'saxAlto' : prog === 66 || prog === 67 ? 'saxTenor' : 'clarinete') : prog < 80 ? (prog === 74 ? 'flautaDoce' : 'flauta') : 'piano');

function escolherInst(alvo, nome, prog) {
    const existe = (id) => id && T.INSTRUMENTOS[id];
    if (alvo && alvo !== 'auto' && existe(alvo)) return alvo;
    for (const [re, id] of PALAVRAS) if (re.test(nome || '') && existe(id)) return id;
    if (prog != null && existe(GM(prog))) return GM(prog);
    return 'piano';
}

/** Notas (som real) → compassos com eventos { d, p, n:[{s,a}], lig, r } escritos para o instrumento. */
function montarPauta(notas, instId, C, n, fifths) {
    const I = T.INSTRUMENTOS[instId];
    const cps = Array.from({ length: n }, () => []);
    // quantiza e agrupa por início (acordes); uma "voz" só: a próxima entrada corta a anterior
    const grupos = new Map();
    for (const x of notas) {
        const t = Math.round(x.tick / Q) * Q;
        const d = Math.max(Q, Math.round(x.dur / Q) * Q);
        const g = grupos.get(t) || { t, dur: d, midis: [] };
        g.dur = Math.min(g.dur, d);
        if (!g.midis.includes(x.midi)) g.midis.push(x.midi);
        grupos.set(t, g);
    }
    const lista = [...grupos.values()].sort((a, b) => a.t - b.t);
    lista.forEach((g, i) => { const prox = lista[i + 1]; if (prox && g.t + g.dur > prox.t) g.dur = prox.t - g.t; });
    const escrever = (m, ticks, base) => {
        for (const f of T.decompor(ticks)) cps[m].push({ ...base(), d: f.d, ...(f.p ? { p: 1 } : {}) });
    };
    let cursor = 0;
    const alturas = (midis) => midis.sort((a, b) => a - b).map((mi) => {
        const escrita = I.perc ? mi : mi - (I.transp || 0);
        if (I.perc) return { s: T.passoDaPeca ? T.passoDaPeca(mi) ?? 30 : 30, a: 0 };
        return T.soletrarMidi(escrita, fifths);
    });
    const encher = (ate, fazer) => {
        // escreve de cursor até "ate", quebrando nas barras de compasso
        while (cursor < ate) {
            const m = Math.floor(cursor / C);
            if (m >= n) return;
            const fimComp = (m + 1) * C;
            const pedaco = Math.min(ate, fimComp) - cursor;
            const ultimo = cursor + pedaco >= ate;
            const antes = cps[m].length;
            escrever(m, pedaco, fazer);
            if (!ultimo || fazer().n) {
                // ligadura entre os pedaços da mesma nota (não na última figura)
                for (let k = antes; k < cps[m].length; k++) if (cps[m][k].n && !(ultimo && k === cps[m].length - 1)) cps[m][k].lig = 1;
            }
            cursor += pedaco;
        }
    };
    for (const g of lista) {
        if (g.t > cursor) encher(g.t, () => ({ r: 1 }));
        if (g.t < cursor) continue;
        const ns = alturas(g.midis);
        encher(g.t + g.dur, () => ({ n: ns.map((x) => ({ ...x })) }));
    }
    return cps;
}

function finalizar({ titulo, bpm, num, den, fifths, partes, alvo }) {
    const C = T.capacidade(num, den);
    const fim = Math.max(C, ...partes.flatMap((p) => p.notas.map((x) => x.tick + x.dur)));
    const n = Math.min(400, Math.ceil(fim / C));
    const pautas = partes.filter((p) => p.notas.length).slice(0, 16).map((p, i) => {
        const inst = escolherInst(alvo, p.nome, p.prog);
        return { id: 'imp' + i + Date.now().toString(36), inst, nome: p.nome || T.INSTRUMENTOS[inst].nome, vol: 0.8, pan: 0, mudo: false, solo: false, cps: montarPauta(p.notas, inst, C, n, fifths) };
    });
    if (!pautas.length) throw new Error('Não achei notas neste arquivo.');
    return { v: 1, titulo: titulo || 'Partitura importada', subtitulo: 'Importada', bpm: Math.round(bpm || 100), num, den, fifths, modo: 'maior', n, pautas };
}

/* ---------------- MusicXML (partwise) ---------------- */
const TIPO_TICKS = { whole: 1920, half: 960, quarter: 480, eighth: 240, '16th': 120, '32nd': 60, '64th': 30, breve: 3840 };
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function lerMusicXml(texto, alvo = 'auto') {
    const doc = new DOMParser().parseFromString(texto, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('Arquivo MusicXML inválido.');
    if (doc.querySelector('score-timewise')) throw new Error('MusicXML "timewise" não é suportado; exporte como "partwise".');
    const q = (el, sel) => el.querySelector(sel);
    const num = parseInt(q(doc, 'time beats')?.textContent, 10) || 4;
    const den = parseInt(q(doc, 'time beat-type')?.textContent, 10) || 4;
    const fifths = parseInt(q(doc, 'key fifths')?.textContent, 10) || 0;
    const bpm = parseFloat(q(doc, 'sound[tempo]')?.getAttribute('tempo')) || parseFloat(q(doc, 'metronome per-minute')?.textContent) || 100;
    const titulo = (q(doc, 'work-title') || q(doc, 'movement-title') || q(doc, 'credit-words'))?.textContent?.trim();
    const nomes = {};
    for (const sp of doc.querySelectorAll('score-part')) {
        nomes[sp.id] = { nome: (q(sp, 'part-name')?.textContent || '').trim(), prog: q(sp, 'midi-program') ? parseInt(q(sp, 'midi-program').textContent, 10) - 1 : null };
    }
    const partes = [];
    for (const part of doc.querySelectorAll('part')) {
        let div = 1, transp = 0, t = 0, ultimoInicio = 0;
        const notas = [];
        const abertas = new Map(); // midi -> nota com ligadura aberta
        for (const med of part.querySelectorAll(':scope > measure')) {
            const inicioMed = t;
            let maxT = t;
            for (const el of med.children) {
                if (el.tagName === 'attributes') {
                    div = parseInt(q(el, 'divisions')?.textContent, 10) || div;
                    const tr = q(el, 'transpose chromatic');
                    if (tr) transp = parseInt(tr.textContent, 10) + 12 * (parseInt(q(el, 'transpose octave-change')?.textContent, 10) || 0);
                } else if (el.tagName === 'backup') { t -= (parseInt(q(el, 'duration')?.textContent, 10) || 0) * 480 / div; }
                else if (el.tagName === 'forward') { t += (parseInt(q(el, 'duration')?.textContent, 10) || 0) * 480 / div; }
                else if (el.tagName === 'note') {
                    if (q(el, 'grace')) continue;
                    const durEl = q(el, 'duration');
                    const tipo = q(el, 'type')?.textContent;
                    let dur = durEl ? parseInt(durEl.textContent, 10) * 480 / div : (TIPO_TICKS[tipo] || 480) * (q(el, 'dot') ? 1.5 : 1);
                    const acorde = !!q(el, 'chord');
                    const inicio = acorde ? ultimoInicio : t;
                    const voz = q(el, 'voice')?.textContent || '1';
                    const p = q(el, 'pitch');
                    if (p && (voz === '1' || !notas.some((x) => x.tick === inicio))) {
                        const midi = 12 * (parseInt(q(p, 'octave').textContent, 10) + 1) + STEP[q(p, 'step').textContent.trim()] + (parseFloat(q(p, 'alter')?.textContent) || 0) + transp;
                        const ties = [...el.querySelectorAll('tie')].map((x) => x.getAttribute('type'));
                        const aberta = abertas.get(midi);
                        if (ties.includes('stop') && aberta) { aberta.dur = inicio + dur - aberta.tick; if (!ties.includes('start')) abertas.delete(midi); }
                        else {
                            const nota = { tick: inicio, dur, midi: Math.round(midi) };
                            notas.push(nota);
                            if (ties.includes('start')) abertas.set(midi, nota);
                        }
                    }
                    if (!acorde) { ultimoInicio = t; t += dur; }
                    maxT = Math.max(maxT, t);
                }
            }
            t = Math.max(maxT, inicioMed);
        }
        const info = nomes[part.id] || {};
        partes.push({ nome: info.nome, prog: info.prog, notas });
    }
    return finalizar({ titulo, bpm, num, den, fifths, partes, alvo });
}

/* ---------------- MIDI (formato 0 e 1) ---------------- */
export function lerMidi(buf, alvo = 'auto') {
    const d = new DataView(buf);
    let o = 0;
    const str = (n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(d.getUint8(o + i)); o += n; return s; };
    const u32 = () => { const v = d.getUint32(o); o += 4; return v; };
    const u16 = () => { const v = d.getUint16(o); o += 2; return v; };
    const vlq = () => { let v = 0, b; do { b = d.getUint8(o++); v = (v << 7) | (b & 0x7f); } while (b & 0x80); return v; };
    if (str(4) !== 'MThd') throw new Error('Arquivo MIDI inválido.');
    const tamCab = u32();
    u16(); const nTrilhas = u16(); const ppq = u16();
    if (ppq & 0x8000) throw new Error('MIDI com tempo SMPTE não é suportado.');
    o = 8 + tamCab;
    let bpm = 0, num = 4, den = 4, fifths = 0, titulo = '';
    const canais = new Map(); // canal -> { nome, prog, notas }
    const pegar = (ch) => { if (!canais.has(ch)) canais.set(ch, { nome: '', prog: null, notas: [], abertas: new Map() }); return canais.get(ch); };
    for (let tr = 0; tr < nTrilhas && o < d.byteLength - 8; tr++) {
        if (str(4) !== 'MTrk') break;
        const fim = o + 4 + d.getUint32(o); o += 4;
        let t = 0, status = 0, nomeTrilha = '';
        while (o < fim) {
            t += vlq();
            let b = d.getUint8(o);
            if (b & 0x80) { status = b; o++; } else b = status;
            const tipo = status & 0xf0, ch = status & 0x0f;
            if (status === 0xff) {
                const meta = d.getUint8(o++); const len = vlq();
                if (meta === 0x51 && !bpm) bpm = 60000000 / ((d.getUint8(o) << 16) | (d.getUint8(o + 1) << 8) | d.getUint8(o + 2));
                else if (meta === 0x58 && t === 0) { num = d.getUint8(o); den = 2 ** d.getUint8(o + 1); }
                else if (meta === 0x59 && t === 0) fifths = d.getInt8(o);
                else if (meta === 0x03) { const s0 = o; nomeTrilha = str(len); o = s0; if (tr === 0 && !titulo) titulo = nomeTrilha; }
                o += len;
            } else if (status === 0xf0 || status === 0xf7) { o += vlq(); }
            else if (tipo === 0x90 || tipo === 0x80) {
                const nota = d.getUint8(o), vel = d.getUint8(o + 1); o += 2;
                const c = pegar(ch);
                if (nomeTrilha && !c.nome) c.nome = nomeTrilha;
                const tick = t * 480 / ppq;
                if (tipo === 0x90 && vel > 0) c.abertas.set(nota, tick);
                else if (c.abertas.has(nota)) { const ini = c.abertas.get(nota); c.abertas.delete(nota); c.notas.push({ tick: ini, dur: Math.max(1, tick - ini), midi: nota }); }
            } else if (tipo === 0xc0) { pegar(ch).prog = d.getUint8(o); o += 1; }
            else if (tipo === 0xd0) o += 1;
            else o += 2;
        }
        o = fim;
    }
    const partes = [...canais.entries()].sort((a, b) => a[0] - b[0]).map(([ch, c]) => ({ nome: c.nome, prog: ch === 9 ? null : c.prog, notas: ch === 9 ? [] : c.notas.sort((a, b) => a.tick - b.tick) }));
    if ([2, 4, 8, 16].indexOf(den) < 0) den = 4;
    return finalizar({ titulo, bpm: bpm || 100, num, den, fifths: Math.max(-7, Math.min(7, fifths)), partes, alvo });
}

/** Escolhe o leitor pelo nome do arquivo. */
export async function lerArquivo(arquivo, alvo = 'auto') {
    const nome = arquivo.name.toLowerCase();
    if (nome.endsWith('.mid') || nome.endsWith('.midi')) return lerMidi(await arquivo.arrayBuffer(), alvo);
    if (nome.endsWith('.mxl')) throw new Error('.mxl é MusicXML compactado: no programa de partitura, exporte como .musicxml (não compactado).');
    return lerMusicXml(await arquivo.text(), alvo);
}
