/*
 * Música — reprodução da composição (todas as pautas juntas), mixer, metrônomo, loop,
 * e exportação: WAV (OfflineAudioContext), MIDI formato 1 (encoder próprio) e MusicXML 4.0 simples.
 */
const V = '?v=' + (document.getElementById('mus-cena')?.dataset.v || '1');
const T = await import('./musica-teoria.js' + V);
const S = await import('./musica-sintese.js' + V);
const { INSTRUMENTOS, PECAS, DINAMICAS, DURACOES } = T;

const seg = (comp) => 60 / comp.bpm / T.PPQ; // segundos por tick

/** Lista de notas com ticks absolutos (ligaduras somadas, dinâmica vigente). */
export function eventos(comp) {
    const C = T.capacidade(comp.num, comp.den);
    const notas = [];
    comp.pautas.forEach((pt, p) => {
        const inst = INSTRUMENTOS[pt.inst] || INSTRUMENTOS.piano;
        let vel = DINAMICAS.mf.vel;
        let pend = new Map();
        for (let m = 0; m < comp.n; m++) {
            let t = m * C;
            const lista = pt.cps[m] || [];
            lista.forEach((ev) => {
                const dt = T.ticksEv(ev);
                if (ev.din) vel = DINAMICAS[ev.din].vel;
                const novo = new Map();
                if (!ev.r) for (const n of ev.n) {
                    const chave = inst.perc ? 'p' + n.s : T.midiDe(n) + inst.transp;
                    let nota = pend.get(chave);
                    if (nota) nota.dur += dt;
                    else {
                        nota = { tick: t, dur: dt, p, vel, s: n.s };
                        if (inst.perc) nota.peca = T.pecaDoPasso(n.s); else nota.midi = chave;
                        notas.push(nota);
                    }
                    if (ev.lig) novo.set(chave, nota);
                }
                pend = novo;
                t += dt;
            });
            // pausa implícita no fim de compasso incompleto quebra a ligadura
            if (lista.reduce((s, e) => s + T.ticksEv(e), 0) < C) pend = new Map();
        }
    });
    notas.sort((a, b) => a.tick - b.tick);
    return { notas, total: comp.n * C, C };
}

const audivel = (comp, pt) => (comp.pautas.some((q) => q.solo) ? pt.solo : !pt.mudo);

/* ======================= mixer ao vivo ======================= */
const canais = new Map(); // id da pauta → { g, pan }
function canal(c, destino, pt, mapa = canais) {
    let k = mapa.get(pt.id);
    if (!k) {
        const g = c.createGain();
        const pan = c.createStereoPanner();
        g.connect(pan).connect(destino);
        k = { g, pan };
        mapa.set(pt.id, k);
    }
    return k;
}
export function atualizarMixer(comp) {
    if (!comp) return;
    const { c, mestre } = S.audio();
    for (const pt of comp.pautas) {
        const k = canal(c, mestre, pt);
        k.g.gain.setTargetAtTime(audivel(comp, pt) ? pt.vol : 0, c.currentTime, 0.03);
        k.pan.pan.setTargetAtTime(pt.pan, c.currentTime, 0.03);
    }
}
/** Saída de uma pauta (para tocar pré-escuta com o volume/pan dela). */
export function saidaPauta(comp, p) {
    const { c, mestre } = S.audio();
    const pt = comp.pautas[p];
    if (!pt) return mestre;
    const k = canal(c, mestre, pt);
    k.g.gain.value = pt.vol; k.pan.pan.value = pt.pan; // pré-escuta ignora mudo/solo
    return k.g;
}

function agendarNota(c, destino, comp, n, t) {
    const pt = comp.pautas[n.p];
    const inst = INSTRUMENTOS[pt.inst] || INSTRUMENTOS.piano;
    const d = n.dur * seg(comp);
    if (n.peca) S.tocarPeca(c, destino, n.peca, t, n.vel);
    else S.tocarNota(c, destino, inst.timbre, n.midi, t, Math.max(0.06, d * 0.95), n.vel);
}

/** Timbres usados pelas pautas melódicas da composição. */
export function timbresDe(comp) {
    return [...new Set(comp.pautas.map((pt) => INSTRUMENTOS[pt.inst] || INSTRUMENTOS.piano).filter((i) => !i.perc).map((i) => i.timbre))];
}
/** Carrega as amostras da composição (resolve true quando todas estão prontas). */
export const prepararAmostras = (comp) => S.preparar(timbresDe(comp));

/* ======================= reprodução ======================= */
let rep = null;
export const tocando = () => !!rep;

/**
 * tocar(comp, { de: compasso, loop: [a, b] | null, metronomo: () => bool, aoCursor(tick), aoNota(nota, atrasoSeg), aoFim() })
 */
export function tocar(comp, o = {}) {
    parar(false);
    const { c, mestre } = S.audio();
    const { notas, C } = eventos(comp);
    const spt = seg(comp);
    const loop = o.loop && o.loop[1] >= o.loop[0] ? o.loop : null;
    const L0 = (loop ? loop[0] : Math.max(0, Math.min(comp.n - 1, o.de || 0))) * C;
    const L1 = loop ? (loop[1] + 1) * C : comp.n * C;
    const regiao = notas.filter((n) => n.tick >= L0 && n.tick < L1);
    // tempos do metrônomo
    const u = T.unidadeTempo(comp.num, comp.den);
    const cliques = [];
    for (let t = L0; t < L1; t += u) cliques.push({ tick: t, forte: (t % C) === 0 });
    atualizarMixer(comp);
    const destinos = comp.pautas.map((pt) => canal(c, mestre, pt).g);
    const durRegiao = (L1 - L0) * spt;
    const inicio = c.currentTime + 0.08;
    rep = { inicio, volta: 0, idx: 0, idxC: 0, intervalo: null, raf: 0 };
    const meu = rep;
    const passo = () => {
        if (rep !== meu) return;
        const agora = c.currentTime;
        let base = inicio + meu.volta * durRegiao;
        while (true) {
            while (meu.idx < regiao.length && base + (regiao[meu.idx].tick - L0) * spt < agora + 0.18) {
                const n = regiao[meu.idx++];
                const t = base + (n.tick - L0) * spt;
                if (t >= agora - 0.05) {
                    agendarNota(c, destinos[n.p], comp, n, Math.max(t, agora));
                    o.aoNota?.(n, Math.max(0, t - agora), n.dur * spt);
                }
            }
            while (meu.idxC < cliques.length && base + (cliques[meu.idxC].tick - L0) * spt < agora + 0.18) {
                const k = cliques[meu.idxC++];
                if (o.metronomo?.()) S.clique(c, mestre, Math.max(agora, base + (k.tick - L0) * spt), k.forte);
            }
            if (meu.idx >= regiao.length && meu.idxC >= cliques.length) {
                if (loop && base + durRegiao < agora + 0.18) { meu.volta++; meu.idx = 0; meu.idxC = 0; base = inicio + meu.volta * durRegiao; continue; }
                if (!loop && agora > base + durRegiao + 0.1) { parar(); return; }
            }
            break;
        }
    };
    passo();
    meu.intervalo = setInterval(passo, 25);
    const cursor = () => {
        if (rep !== meu) return;
        const dec = c.currentTime - inicio;
        if (dec >= 0) {
            const tk = loop ? L0 + ((dec / spt) % (L1 - L0)) : Math.min(L1, L0 + dec / spt);
            o.aoCursor?.(tk);
        }
        meu.raf = requestAnimationFrame(cursor);
    };
    meu.raf = requestAnimationFrame(cursor);
    meu.aoFim = o.aoFim;
}
export function parar(avisar = true) {
    if (!rep) return;
    clearInterval(rep.intervalo);
    cancelAnimationFrame(rep.raf);
    const fim = rep.aoFim;
    rep = null;
    if (avisar) fim?.();
}

/* ======================= WAV ======================= */
export async function renderizarWav(comp, { metronomo = false } = {}) {
    const { notas, total, C } = eventos(comp);
    if (!notas.length) throw new Error('a partitura está vazia');
    const spt = seg(comp);
    const sr = 44100;
    const dur = total * spt + 2.5;
    if (dur > 600) throw new Error('composição longa demais para exportar (máx. 10 min)');
    await S.preparar(timbresDe(comp)); // amostras reais no arquivo (as que falharem saem sintetizadas)
    const off = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
    const comp2 = off.createDynamicsCompressor();
    comp2.threshold.value = -14; comp2.ratio.value = 4;
    const mestre = off.createGain();
    mestre.gain.value = 0.8;
    mestre.connect(comp2).connect(off.destination);
    const mapa = new Map();
    const destinos = comp.pautas.map((pt) => {
        const k = canal(off, mestre, pt, mapa);
        k.g.gain.value = audivel(comp, pt) ? pt.vol : 0;
        k.pan.pan.value = pt.pan;
        return k.g;
    });
    for (const n of notas) if (audivel(comp, comp.pautas[n.p])) agendarNota(off, destinos[n.p], comp, n, 0.05 + n.tick * spt);
    if (metronomo) {
        const u = T.unidadeTempo(comp.num, comp.den);
        for (let t = 0; t < total; t += u) S.clique(off, mestre, 0.05 + t * spt, t % C === 0);
    }
    const buf = await off.startRendering();
    return S.paraWav(buf);
}

/* ======================= MIDI (SMF formato 1) ======================= */
const utf8 = (s) => new TextEncoder().encode(s);
function vlq(n) {
    const bytes = [n & 0x7f];
    while ((n >>= 7)) bytes.unshift((n & 0x7f) | 0x80);
    return bytes;
}
function faixa(eventosFaixa) {
    // eventosFaixa: [{ tick, dados: [bytes], ordem }]
    eventosFaixa.sort((a, b) => a.tick - b.tick || a.ordem - b.ordem);
    const out = [];
    let ult = 0;
    for (const e of eventosFaixa) { out.push(...vlq(e.tick - ult), ...e.dados); ult = e.tick; }
    out.push(0, 0xff, 0x2f, 0x00);
    const cab = [0x4d, 0x54, 0x72, 0x6b, (out.length >>> 24) & 255, (out.length >>> 16) & 255, (out.length >>> 8) & 255, out.length & 255];
    return [...cab, ...out];
}
const meta = (tipo, bytes) => [0xff, tipo, ...vlq(bytes.length), ...bytes];

export function gerarMidi(comp) {
    const { notas } = eventos(comp);
    const faixas = [];
    // faixa 0: andamento, fórmula, armadura, título
    const usPorSeminima = Math.round(60000000 / comp.bpm);
    const f0 = [
        { tick: 0, ordem: 0, dados: meta(0x03, utf8(comp.titulo || 'Artifice')) },
        { tick: 0, ordem: 1, dados: meta(0x51, [(usPorSeminima >> 16) & 255, (usPorSeminima >> 8) & 255, usPorSeminima & 255]) },
        { tick: 0, ordem: 2, dados: meta(0x58, [comp.num, Math.log2(comp.den), 24, 8]) },
        { tick: 0, ordem: 3, dados: meta(0x59, [comp.fifths & 255, comp.modo === 'menor' ? 1 : 0]) },
    ];
    faixas.push(faixa(f0));
    let proxCanal = 0;
    comp.pautas.forEach((pt, p) => {
        const inst = INSTRUMENTOS[pt.inst] || INSTRUMENTOS.piano;
        let ch;
        if (inst.perc) ch = 9;
        else { if (proxCanal === 9) proxCanal++; ch = proxCanal % 16; proxCanal++; if (ch === 9) ch = 10; }
        const ev = [
            { tick: 0, ordem: 0, dados: meta(0x03, utf8(pt.nome)) },
            { tick: 0, ordem: 1, dados: [0xb0 | ch, 7, Math.round((audivel(comp, pt) ? pt.vol : 0) * 127)] },
            { tick: 0, ordem: 2, dados: [0xb0 | ch, 10, Math.max(0, Math.min(127, Math.round(64 + pt.pan * 63)))] },
        ];
        if (!inst.perc) ev.push({ tick: 0, ordem: 3, dados: [0xc0 | ch, inst.gm & 127] });
        for (const n of notas) {
            if (n.p !== p) continue;
            const nota = n.peca ? PECAS[n.peca].gm : n.midi;
            if (nota < 0 || nota > 127) continue;
            const v = Math.max(1, Math.min(127, Math.round(n.vel * 127)));
            ev.push({ tick: n.tick, ordem: 5, dados: [0x90 | ch, nota, v] });
            ev.push({ tick: n.tick + Math.max(1, n.dur - (n.peca ? Math.max(0, n.dur - 60) : 0)), ordem: 4, dados: [0x80 | ch, nota, 0] });
        }
        faixas.push(faixa(ev));
    });
    const cab = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, (faixas.length >> 8) & 255, faixas.length & 255, (T.PPQ >> 8) & 255, T.PPQ & 255];
    return new Uint8Array([...cab, ...faixas.flat()]);
}

/* ======================= MusicXML ======================= */
const x = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const SINAL_CLAVE = { sol: ['G', 2], fa: ['F', 4], do: ['C', 3], perc: ['percussion', 2] };
const DIATONICO = { 0: 0, '-2': -1, '-9': -5, '-7': -4, '-3': -2, '-5': -3, 2: 1, 7: 4, 9: 5, 3: 2, 5: 3 };
function transporXml(t) {
    if (!t) return '';
    const oit = Math.trunc(t / 12);
    const resto = t - 12 * oit;
    const d = DIATONICO[String(resto)] ?? Math.round(resto * 7 / 12);
    return `<transpose><diatonic>${d}</diatonic><chromatic>${resto}</chromatic>${oit ? `<octave-change>${oit}</octave-change>` : ''}</transpose>`;
}
export function gerarMusicXml(comp) {
    const C = T.capacidade(comp.num, comp.den);
    const partes = comp.pautas.map((pt, p) => `<score-part id="P${p + 1}"><part-name>${x(pt.nome)}</part-name>${INSTRUMENTOS[pt.inst]?.perc ? '' : `<midi-instrument id="P${p + 1}-I1"><midi-channel>${p + 1 > 9 ? p + 2 : p + 1}</midi-channel><midi-program>${(INSTRUMENTOS[pt.inst]?.gm ?? 0) + 1}</midi-program></midi-instrument>`}</score-part>`).join('');
    const corpo = comp.pautas.map((pt, p) => {
        const inst = INSTRUMENTOS[pt.inst] || INSTRUMENTOS.piano;
        const cl = pt.clave || inst.clave;
        const [sinal, linha] = SINAL_CLAVE[cl] || SINAL_CLAVE.sol;
        let s = `<part id="P${p + 1}">`;
        for (let m = 0; m < comp.n; m++) {
            s += `<measure number="${m + 1}">`;
            if (m === 0) {
                s += `<attributes><divisions>${T.PPQ}</divisions><key><fifths>${comp.fifths}</fifths><mode>${comp.modo === 'menor' ? 'minor' : 'major'}</mode></key>`
                    + `<time><beats>${comp.num}</beats><beat-type>${comp.den}</beat-type></time>`
                    + `<clef><sign>${sinal}</sign><line>${linha}</line>${inst.clave8 && cl === 'sol' ? `<clef-octave-change>${inst.clave8}</clef-octave-change>` : ''}</clef>${transporXml(inst.transp)}</attributes>`;
                s += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${comp.bpm}</per-minute></metronome></direction-type><sound tempo="${comp.bpm}"/></direction>`;
            }
            const lista = pt.cps[m] || [];
            let soma = 0;
            const anterior = m > 0 ? pt.cps[m - 1] : null;
            let ligDe = anterior?.length && anterior[anterior.length - 1].lig ? anterior[anterior.length - 1] : null;
            lista.forEach((ev) => {
                const dt = T.ticksEv(ev);
                soma += dt;
                if (ev.din) s += `<direction placement="below"><direction-type><dynamics><${ev.din}/></dynamics></direction-type></direction>`;
                const tipo = `<type>${DURACOES[ev.d].tipo}</type>${ev.p ? '<dot/>' : ''}`;
                if (ev.r) { s += `<note><rest/><duration>${dt}</duration><voice>1</voice>${tipo}</note>`; ligDe = null; return; }
                ev.n.forEach((n, k) => {
                    const l = ((n.s % 7) + 7) % 7;
                    const altura = inst.perc
                        ? `<unpitched><display-step>${T.LETRAS[l]}</display-step><display-octave>${Math.floor(n.s / 7)}</display-octave></unpitched>`
                        : `<pitch><step>${T.LETRAS[l]}</step>${n.a ? `<alter>${n.a}</alter>` : ''}<octave>${Math.floor(n.s / 7)}</octave></pitch>`;
                    const fim = ligDe?.n?.some((q) => q.s === n.s);
                    const lig = (fim ? '<tie type="stop"/>' : '') + (ev.lig ? '<tie type="start"/>' : '');
                    const nots = (fim ? '<tied type="stop"/>' : '') + (ev.lig ? '<tied type="start"/>' : '');
                    const cabeca = inst.perc && PECAS[T.pecaDoPasso(n.s)]?.x ? '<notehead>x</notehead>' : '';
                    s += `<note>${k ? '<chord/>' : ''}${altura}<duration>${dt}</duration>${lig}<voice>1</voice>${tipo}${cabeca}${nots ? `<notations>${nots}</notations>` : ''}${!k && ev.txt ? `<lyric number="1"><syllabic>single</syllabic><text>${x(ev.txt)}</text></lyric>` : ''}</note>`;
                });
                ligDe = ev.lig ? ev : null;
            });
            if (soma < C) for (const f of T.decompor(C - soma)) {
                const dt = DURACOES[f.d].ticks * (f.p ? 1.5 : 1);
                s += `<note><rest${!soma ? ' measure="yes"' : ''}/><duration>${dt}</duration><voice>1</voice><type>${DURACOES[f.d].tipo}</type>${f.p ? '<dot/>' : ''}</note>`;
            }
            if (m === comp.n - 1) s += '<barline location="right"><bar-style>light-heavy</bar-style></barline>';
            s += '</measure>';
        }
        return s + '</part>';
    }).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0"><work><work-title>${x(comp.titulo || 'Sem título')}</work-title></work>
<identification><encoding><software>Artifice — laboratório de música</software></encoding></identification>
<part-list>${partes}</part-list>${corpo}</score-partwise>`;
}
