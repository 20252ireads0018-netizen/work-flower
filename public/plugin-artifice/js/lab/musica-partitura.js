/*
 * Música — editor de partitura em SVG (várias pautas, uma por instrumento).
 *
 * Formato salvo (comp):
 *   { v:1, titulo, subtitulo, bpm, num, den, fifths, modo, n,
 *     pautas: [{ id, inst, nome, vol, pan, mudo, solo, clave?, cor?, det?, cps: [[ev…] por compasso] }] }
 *   ev = { d:'w|h|q|e|s', p:0|1 (ponto), r:1 (pausa), n:[{s, a, cor?, det?}], lig:0|1,  leg:0|1 (ligadura de expressão vinda da anterior), din?, txt?, cor?, det? }
 *   Alturas são ESCRITAS (para instrumentos transpositores, som = escrita + inst.transp).
 */
import { menuContexto, mostrarFicha, fecharFicha, aviso, pedirTexto, pedirCor, pedirDetalhes, PALETA } from 'lab-comum';
const V = '?v=' + (document.getElementById('mus-cena')?.dataset.v || '1');
const T = await import('./musica-teoria.js' + V);
const { INSTRUMENTOS, DURACOES, ORDEM_DUR, CLAVES, PECAS, DINAMICAS } = T;

/* ======================= estado ======================= */
let comp = null;
let O = {};             // opções/callbacks
let leitura = false;
let raiz, rolagem, svg, paletaEl;
let layout = null;
let sel = { p: 0, c: 0, i: -1, k: null };   // i = -1: cursor antes do 1º evento do compasso
let selComp = null;                          // { p, ini, fim } compassos selecionados
let dur = 'q', ponto = 0, modoPausa = false, modoAcorde = false;
let clip = null;
let clipNota = null, ultimoClip = null;   // copiar uma nota só (Ctrl+C com nota selecionada)
let arrasto = null;                       // arrastar nota: { p, m, i, k, s0, x0, y0, ativo }
let multi = [];                           // seleção em massa: [{ p, m, i }] (Alt+clique, Shift+arrastar, Ctrl+A)
let caixa = null;                         // retângulo de seleção: { x0, y0, x1, y1, ativo, r }
let clipGrupo = null;                     // várias notas copiadas (Ctrl+C com seleção em massa)
let zoom = 1;
const pilhaDesfazer = [], pilhaRefazer = [];
let ultimaGravacao = 0;
let cursorTick = null;
let recemInserido = false; // depois de inserir, as figuras valem só para a próxima nota
let seq = 1;

const novoId = () => 'p' + Date.now().toString(36) + (seq++);
const instDe = (p) => INSTRUMENTOS[comp.pautas[p].inst] || INSTRUMENTOS.piano;
const claveDe = (p) => CLAVES[comp.pautas[p].clave || instDe(p).clave] ? (comp.pautas[p].clave || instDe(p).clave) : 'sol';
const cap = () => T.capacidade(comp.num, comp.den);
const usados = (p, m) => comp.pautas[p].cps[m].reduce((s, e) => s + T.ticksEv(e), 0);
const clone = (o) => JSON.parse(JSON.stringify(o));

export function novaPauta(inst = 'piano') {
    const I = INSTRUMENTOS[inst] || INSTRUMENTOS.piano;
    return { id: novoId(), inst, nome: I.nome, vol: 0.8, pan: 0, mudo: false, solo: false, cps: Array.from({ length: comp ? comp.n : 4 }, () => []) };
}
export function composicaoPadrao() {
    const c = { v: 1, titulo: '', subtitulo: '', bpm: 100, num: 4, den: 4, fifths: 0, modo: 'maior', n: 4, pautas: [] };
    const salvo = comp; comp = c;
    c.pautas.push(novaPauta('piano'));
    comp = salvo;
    return c;
}

/** Valida/normaliza uma composição vinda do arquivo (ou cria a padrão). */
export function normalizar(c) {
    if (!c || typeof c !== 'object' || !Array.isArray(c.pautas) || !c.pautas.length) return composicaoPadrao();
    const r = {
        v: 1, titulo: String(c.titulo || '').slice(0, 120), subtitulo: String(c.subtitulo || '').slice(0, 160),
        bpm: Math.max(30, Math.min(260, parseInt(c.bpm, 10) || 100)),
        num: Math.max(1, Math.min(16, parseInt(c.num, 10) || 4)),
        den: [2, 4, 8, 16].includes(+c.den) ? +c.den : 4,
        fifths: Math.max(-7, Math.min(7, parseInt(c.fifths, 10) || 0)),
        modo: c.modo === 'menor' ? 'menor' : 'maior',
        n: Math.max(1, Math.min(400, parseInt(c.n, 10) || 4)),
        pautas: [],
    };
    for (const p of c.pautas.slice(0, 16)) {
        const q = {
            id: String(p.id || novoId()), inst: INSTRUMENTOS[p.inst] ? p.inst : 'piano', nome: String(p.nome || INSTRUMENTOS[p.inst]?.nome || 'Piano').slice(0, 60),
            vol: Math.max(0, Math.min(1, +p.vol >= 0 ? +p.vol : 0.8)), pan: Math.max(-1, Math.min(1, +p.pan || 0)),
            mudo: !!p.mudo, solo: !!p.solo, cps: [],
        };
        if (CLAVES[p.clave]) q.clave = p.clave;
        if (p.cor) q.cor = String(p.cor);
        if (p.det) q.det = p.det;
        for (let m = 0; m < r.n; m++) {
            const lista = Array.isArray(p.cps?.[m]) ? p.cps[m] : [];
            const ok = [];
            let soma = 0;
            for (const e of lista) {
                if (!e || !DURACOES[e.d]) continue;
                const ev = { d: e.d };
                if (e.p) ev.p = 1;
                if (e.r) ev.r = 1;
                else {
                    ev.n = (Array.isArray(e.n) ? e.n : []).filter((n) => Number.isFinite(+n.s)).slice(0, 10)
                        .map((n) => { const o = { s: Math.max(0, Math.min(70, Math.round(+n.s))), a: Math.max(-2, Math.min(2, Math.round(+n.a || 0))) }; if (n.cor) o.cor = String(n.cor); if (n.det) o.det = n.det; return o; });
                    if (!ev.n.length) ev.r = 1, delete ev.n;
                }
                if (e.lig && !ev.r) ev.lig = 1;
                if (e.leg && !ev.r) ev.leg = 1;
                if (DINAMICAS[e.din]) ev.din = e.din;
                if (e.txt) ev.txt = String(e.txt).slice(0, 40);
                if (e.cor) ev.cor = String(e.cor);
                if (e.det) ev.det = e.det;
                if (soma + T.ticksEv(ev) > T.capacidade(r.num, r.den)) break;
                soma += T.ticksEv(ev);
                ok.push(ev);
            }
            q.cps.push(ok);
        }
        r.pautas.push(q);
    }
    return r;
}

/* ======================= histórico ======================= */
function antes() {
    pilhaDesfazer.push(JSON.stringify(comp));
    if (pilhaDesfazer.length > 120) pilhaDesfazer.shift();
    pilhaRefazer.length = 0;
}
function mudou(redesenhar = true) {
    if (redesenhar) desenhar();
    O.aoMudar?.();
}
export function desfazer() {
    if (leitura || !pilhaDesfazer.length) return aviso('Nada para desfazer.');
    pilhaRefazer.push(JSON.stringify(comp));
    comp = JSON.parse(pilhaDesfazer.pop());
    corrigirSel(); mudou();
}
export function refazer() {
    if (leitura || !pilhaRefazer.length) return aviso('Nada para refazer.');
    pilhaDesfazer.push(JSON.stringify(comp));
    comp = JSON.parse(pilhaRefazer.pop());
    corrigirSel(); mudou();
}
function corrigirSel() {
    sel.p = Math.min(sel.p, comp.pautas.length - 1);
    sel.c = Math.min(sel.c, comp.n - 1);
    sel.i = Math.min(sel.i, comp.pautas[sel.p].cps[sel.c].length - 1);
    if (selComp && (selComp.p >= comp.pautas.length || selComp.fim >= comp.n)) selComp = null;
    multi = multi.filter((q) => comp.pautas[q.p]?.cps[q.m]?.[q.i]);
}

/* ======================= API ======================= */
export function obter() { return clone(comp); }
export function definir(c) {
    comp = normalizar(c);
    pilhaDesfazer.length = 0; pilhaRefazer.length = 0;
    sel = { p: 0, c: 0, i: -1, k: null }; selComp = null; multi = [];
    desenhar();
}
export const composicao = () => comp;
export const selecao = () => ({ ...sel });
export function selecionarPauta(p) { sel = { p, c: sel.c, i: -1, k: null }; desenhar(); }

export function alterarGeral(campos) {
    antes();
    Object.assign(comp, campos);
    if (campos.num || campos.den) {
        // compassos que não cabem mais na nova fórmula perdem o excesso
        for (const pt of comp.pautas) for (let m = 0; m < comp.n; m++) {
            let soma = 0;
            pt.cps[m] = pt.cps[m].filter((e) => (soma += T.ticksEv(e)) <= cap());
        }
    }
    mudou();
}

export function garantirCompasso(m) {
    while (comp.n <= m) { comp.n++; comp.pautas.forEach((pt) => pt.cps.push([])); }
}
export function adicionarCompasso(depoisDe = comp.n - 1, qtd = 1) {
    if (leitura) return;
    antes();
    for (let k = 0; k < qtd; k++) { comp.n++; comp.pautas.forEach((pt) => pt.cps.splice(depoisDe + 1, 0, [])); }
    mudou();
}
function excluirCompasso(m) {
    if (comp.n <= 1) return aviso('A partitura precisa de pelo menos um compasso.', 'erro');
    antes();
    comp.n--; comp.pautas.forEach((pt) => pt.cps.splice(m, 1));
    corrigirSel(); selComp = null; mudou();
}
export function adicionarPauta(inst) {
    if (leitura) return;
    if (comp.pautas.length >= 16) return aviso('Limite de 16 pautas.', 'erro');
    antes();
    const p = novaPauta(inst);
    comp.pautas.push(p);
    sel = { p: comp.pautas.length - 1, c: 0, i: -1, k: null };
    mudou();
    aviso(`${INSTRUMENTOS[inst].nome} adicionado${INSTRUMENTOS[inst].perc ? ' (teclas A S D F G H J K L = peças)' : INSTRUMENTOS[inst].transp ? ' — ' + T.textoTransposicao(INSTRUMENTOS[inst]) : ''}.`);
}
export function alterarPauta(p, campos, redesenhar = true) {
    if (!campos.semHistorico) antes();
    delete campos.semHistorico;
    Object.assign(comp.pautas[p], campos);
    mudou(redesenhar);
}
function excluirPauta(p) {
    if (comp.pautas.length <= 1) return aviso('A partitura precisa de pelo menos uma pauta.', 'erro');
    antes();
    comp.pautas.splice(p, 1);
    corrigirSel(); mudou();
}
function duplicarPauta(p) {
    antes();
    const c = clone(comp.pautas[p]);
    c.id = novoId(); c.nome += ' (cópia)';
    comp.pautas.splice(p + 1, 0, c);
    mudou();
}
function trocarInstrumento(p, inst) {
    antes();
    const pt = comp.pautas[p];
    const velho = INSTRUMENTOS[pt.inst], novo = INSTRUMENTOS[inst];
    const eraNome = pt.nome === velho.nome;
    if (!velho.perc && !novo.perc && velho.transp !== novo.transp) transporNotas(pt, velho.transp - novo.transp); // mantém o som real
    pt.inst = inst;
    delete pt.clave;
    if (eraNome) pt.nome = novo.nome;
    if (velho.perc !== !!novo.perc) aviso('Pauta convertida entre percussão e altura definida: confira as notas.', 'erro');
    mudou();
}

/* ======================= transposição ======================= */
function transporAltura(n, semi, dir) {
    const m = T.midiDe(n) + semi;
    const r = T.soletrarMidi(m, comp.fifths, dir || Math.sign(semi));
    n.s = r.s; n.a = r.a;
}
function transporNotas(pt, semi) {
    if (INSTRUMENTOS[pt.inst]?.perc) return;
    for (const cp of pt.cps) for (const e of cp) for (const n of e.n || []) {
        if (semi % 12 === 0) n.s += 7 * (semi / 12); else transporAltura(n, semi);
    }
}
export function transporPauta(p, semi) {
    if (leitura) return;
    antes();
    transporNotas(comp.pautas[p], semi);
    mudou();
}
/** Transpõe a composição inteira, levando a armadura junto (transposição por intervalo, com grafia correta). */
export function transporComposicao(semi) {
    if (leitura) return;
    antes();
    const t0 = T.tonicaDe(comp.fifths, 'maior');
    const pc0 = (T.LETRA_PC[t0.letra] + t0.a + 12) % 12;
    let f1 = comp.fifths, melhor = 99;
    for (let f = -7; f <= 7; f++) {
        const t = T.tonicaDe(f, 'maior');
        if ((T.LETRA_PC[t.letra] + t.a + 12) % 12 === ((pc0 + semi) % 12 + 12) % 12 && Math.abs(f) < melhor) { melhor = Math.abs(f); f1 = f; }
    }
    const t1 = T.tonicaDe(f1, 'maior');
    let D = ((t1.letra - t0.letra) % 7 + 7) % 7;
    let melhorD = D, erro = 99;
    for (let k = -3; k <= 3; k++) { const c = D + 7 * k; const e = Math.abs(c * 12 / 7 - semi); if (e < erro) { erro = e; melhorD = c; } }
    D = melhorD;
    for (const pt of comp.pautas) {
        if (INSTRUMENTOS[pt.inst]?.perc) continue;
        for (const cp of pt.cps) for (const e of cp) for (const n of e.n || []) {
            const alvo = T.midiDe(n) + semi;
            const s = n.s + D;
            const a = alvo - T.midiDe({ s, a: 0 });
            if (Math.abs(a) <= 2) { n.s = s; n.a = a; } else { const r = T.soletrarMidi(alvo, f1, Math.sign(semi)); n.s = r.s; n.a = r.a; }
        }
    }
    comp.fifths = f1;
    mudou();
    aviso('Transposto para ' + T.nomeTonalidade(f1, comp.modo));
}

/* ======================= inserção ======================= */
function alteracaoNoPonto(p, m, i, s) {
    let a = T.alteracaoArmadura(((s % 7) + 7) % 7, comp.fifths);
    const lista = comp.pautas[p].cps[m];
    for (let k = 0; k < Math.min(i, lista.length); k++) for (const n of lista[k].n || []) if (n.s === s) a = n.a;
    return a;
}
function evNovo(s, a, ehPausa) {
    const ev = { d: dur };
    if (ponto && dur !== 's') ev.p = 1;
    if (ehPausa) ev.r = 1; else ev.n = [{ s, a }];
    return ev;
}
/** Insere um evento; se não couber no fim do compasso, quebra com ligadura no seguinte. Devolve a posição final ou null. */
function inserirEvento(p, m, i, ev) {
    const lista = comp.pautas[p].cps[m];
    const t = T.ticksEv(ev);
    const livre = cap() - usados(p, m);
    if (t <= livre) { lista.splice(i, 0, ev); return { c: m, i }; }
    if (i < lista.length) { aviso(`Não cabe aqui: só há ${livre / 480} tempo(s) livre(s) neste compasso.`, 'erro'); return null; }
    if (livre === 0) {
        garantirCompasso(m + 1);
        if (comp.pautas[p].cps[m + 1].length && usados(p, m + 1) + t > cap()) { aviso('O próximo compasso está cheio.', 'erro'); return null; }
        return inserirEvento(p, m + 1, 0, ev);
    }
    // parte que cabe + resto no compasso seguinte (ligado)
    const a = T.decompor(livre), b = T.decompor(t - livre);
    garantirCompasso(m + 1);
    if (usados(p, m + 1) + (t - livre) > cap()) { aviso('Não cabe: o compasso seguinte já está cheio.', 'erro'); return null; }
    const partes = [...a, ...b].map((f, k, arr) => {
        const e = clone(ev); e.d = f.d; if (f.p) e.p = 1; else delete e.p;
        if (!e.r) { if (k < arr.length - 1) e.lig = 1; else if (!ev.lig) delete e.lig; }
        if (k > 0) { delete e.din; delete e.txt; }
        return e;
    });
    lista.push(...partes.slice(0, a.length));
    comp.pautas[p].cps[m + 1].unshift(...partes.slice(a.length));
    return { c: m + 1, i: b.length - 1 };
}
function pontoDeInsercao() {
    return { p: sel.p, c: sel.c, i: sel.i + 1 };
}
function tocarEvento(p, ev, soNota = null) {
    if (!ev || ev.r) return;
    const inst = instDe(p);
    const notas = soNota != null ? [ev.n[soNota]] : ev.n;
    for (const n of notas) {
        if (inst.perc) O.tocarPeca?.(T.pecaDoPasso(n.s), p);
        else O.tocarAltura?.(T.midiDe(n) + inst.transp, p, Math.min(1.2, T.ticksEv(ev) / 480 * 60 / comp.bpm));
    }
}
function avisarExtensao(p, n) {
    const inst = instDe(p);
    if (inst.perc) return;
    const m = T.midiDe(n) + inst.transp;
    if (m < inst.min || m > inst.max) aviso(`${T.nomeAltura(n)} está fora da extensão do ${inst.nome} (${T.textoExtensao(inst)}).`, 'erro');
}
function inserirNota(s, ehPausa = false, alter = null) {
    if (leitura) return;
    const { p, c, i } = pontoDeInsercao();
    if (instDe(p).perc && !ehPausa) s = PECAS[T.pecaDoPasso(s)].s;
    const a = ehPausa || instDe(p).perc ? 0 : (alter ?? alteracaoNoPonto(p, c, i, s));
    antes();
    const ev = evNovo(s, a, ehPausa);
    const pos = inserirEvento(p, c, i, ev);
    if (!pos) { pilhaDesfazer.pop(); return; }
    sel = { p, c: pos.c, i: pos.i, k: null }; recemInserido = true;
    if (!ehPausa) { tocarEvento(p, ev); avisarExtensao(p, ev.n[0]); }
    mudou();
}
function adicionarAoAcorde(s, alvo = sel) {
    if (leitura) return;
    const ev = comp.pautas[alvo.p].cps[alvo.c][alvo.i];
    if (!ev || ev.r) return inserirNota(s);
    if (instDe(alvo.p).perc) s = PECAS[T.pecaDoPasso(s)].s;
    if (ev.n.some((n) => n.s === s)) return;
    if (ev.n.length >= 10) return aviso('No máximo 10 notas por acorde.', 'erro');
    antes();
    const n = { s, a: instDe(alvo.p).perc ? 0 : alteracaoNoPonto(alvo.p, alvo.c, alvo.i, s) };
    ev.n.push(n);
    ev.n.sort((x, y) => x.s - y.s);
    sel = { ...alvo, k: ev.n.indexOf(n) };
    tocarEvento(alvo.p, ev, sel.k);
    avisarExtensao(alvo.p, n);
    mudou();
}
/** Gravação a partir dos instrumentos 3D (quantizada na duração escolhida). */
export function gravarSom({ midi = null, peca = null }) {
    if (leitura) return false;
    const p = sel.p;
    const inst = instDe(p);
    let s, a;
    if (inst.perc) {
        if (!peca) { aviso('A pauta ativa é de bateria: toque a bateria 3D ou escolha outra pauta.', 'erro'); return false; }
        s = PECAS[peca].s; a = 0;
    } else {
        if (midi == null) { aviso('A pauta ativa não é de percussão: escolha a pauta da bateria para gravar.', 'erro'); return false; }
        const r = T.soletrarMidi(midi - inst.transp, comp.fifths);
        s = r.s; a = r.a;
    }
    const agora = performance.now();
    const ev = comp.pautas[p].cps[sel.c]?.[sel.i];
    if (agora - ultimaGravacao < 90 && ev && !ev.r) {
        ultimaGravacao = agora;
        if (ev.n.some((n) => n.s === s)) return true;
        ev.n.push({ s, a }); ev.n.sort((x, y) => x.s - y.s);
        mudou();
        return true;
    }
    ultimaGravacao = agora;
    const { c, i } = pontoDeInsercao();
    antes();
    const pos = inserirEvento(p, c, i, evNovo(s, a, false));
    if (!pos) { pilhaDesfazer.pop(); return false; }
    sel = { p, c: pos.c, i: pos.i, k: null }; recemInserido = true;
    mudou();
    return true;
}

/* ======================= edição do selecionado ======================= */
const evSel = () => comp.pautas[sel.p]?.cps[sel.c]?.[sel.i] || null;

function mudarDuracao(d, pt) {
    dur = d; ponto = pt;
    const ev = evSel();
    if (ev && !leitura && !recemInserido) {
        const novo = DURACOES[d].ticks * (pt && d !== 's' ? 1.5 : 1);
        const livre = cap() - usados(sel.p, sel.c) + T.ticksEv(ev);
        if (novo > livre) { aviso(`Não cabe: há ${livre / 480} tempo(s) para esta figura.`, 'erro'); atualizarPaleta(); return; }
        antes();
        ev.d = d; if (pt && d !== 's') ev.p = 1; else delete ev.p;
        mudou();
    }
    atualizarPaleta();
}
function acidente(a) {
    const ev = evSel();
    if (!ev || ev.r || leitura || instDe(sel.p).perc) return;
    antes();
    const alvo = sel.k != null ? [ev.n[sel.k]] : ev.n;
    alvo.forEach((n) => { n.a = a; });
    tocarEvento(sel.p, ev, sel.k);
    alvo.forEach((n) => avisarExtensao(sel.p, n));
    mudou();
}
function moverAltura(semi) {
    const ev = evSel();
    if (!ev || ev.r || leitura) return;
    antes();
    const alvo = sel.k != null ? [ev.n[sel.k]] : ev.n;
    if (instDe(sel.p).perc) {
        const ordem = Object.values(PECAS).map((x) => x.s).sort((a, b) => a - b);
        alvo.forEach((n) => { const k = ordem.indexOf(n.s); n.s = ordem[Math.max(0, Math.min(ordem.length - 1, k + Math.sign(semi)))]; });
    } else if (Math.abs(semi) === 12) alvo.forEach((n) => { n.s += 7 * Math.sign(semi); });
    else alvo.forEach((n) => transporAltura(n, semi));
    ev.n.sort((x, y) => x.s - y.s);
    tocarEvento(sel.p, ev, sel.k != null ? ev.n.indexOf(alvo[0]) : null);
    alvo.forEach((n) => avisarExtensao(sel.p, n));
    mudou();
}
function alternarLigadura() {
    const ev = evSel();
    if (!ev || ev.r || leitura) return;
    antes();
    if (ev.lig) delete ev.lig; else ev.lig = 1;
    mudou();
}
function definirDinamica(d) {
    const ev = evSel();
    if (!ev || leitura) return;
    antes();
    if (d) ev.din = d; else delete ev.din;
    mudou();
}
async function editarLetra() {
    const ev = evSel();
    if (!ev || leitura) return;
    const t = await pedirTexto({ titulo: 'Letra / legenda da nota', valor: ev.txt || '', rotulo: 'Sílaba ou texto curto (vazio remove)', max: 40 });
    if (t === null) return;
    antes();
    if (t) ev.txt = t; else delete ev.txt;
    mudou();
}
function excluirSelecionado() {
    const ev = evSel();
    if (!ev || leitura) return;
    antes();
    if (sel.k != null && ev.n && ev.n.length > 1) { ev.n.splice(sel.k, 1); sel.k = null; }
    else { comp.pautas[sel.p].cps[sel.c].splice(sel.i, 1); sel.i -= 1; sel.k = null; }
    mudou();
}

/* ---------- navegação ---------- */
function mover(dir) {
    recemInserido = false;
    multi = [];
    const lista = comp.pautas[sel.p].cps[sel.c];
    sel.k = null;
    if (dir < 0) {
        if (sel.i >= 0) sel.i--;
        else if (sel.c > 0) { sel.c--; sel.i = comp.pautas[sel.p].cps[sel.c].length - 1; }
    } else if (sel.i < lista.length - 1) sel.i++;
    else if (sel.c < comp.n - 1) { sel.c++; sel.i = comp.pautas[sel.p].cps[sel.c].length ? 0 : -1; }
    desenhar(); rolarAte(sel.c);
    const ev = evSel();
    if (ev) tocarEvento(sel.p, ev);
}
function trocarPautaSel(dir) {
    recemInserido = false;
    const p = Math.max(0, Math.min(comp.pautas.length - 1, sel.p + dir));
    sel = { p, c: sel.c, i: Math.min(sel.i, comp.pautas[p].cps[sel.c].length - 1), k: null };
    desenhar();
    O.aoSelecionarPauta?.(p);
}

/* ---------- copiar / colar ---------- */
function intervaloCopia() {
    if (selComp) return selComp;
    return { p: sel.p, ini: sel.c, fim: sel.c };
}
/**
 * Copiar: com uma nota/pausa selecionada (sem compassos marcados com Ctrl+clique) copia só ela;
 * senão copia o(s) compasso(s). Colar segue o que foi copiado por último.
 */
export function copiar(forcarCompasso = false) {
    if (!forcarCompasso && multi.length > 1) return copiarMulti();
    const ev = evSel();
    if (!forcarCompasso && !selComp && ev) {
        clipNota = clone(ev);
        ultimoClip = 'nota';
        return aviso(ev.r ? 'Pausa copiada. Ctrl+V cola depois da seleção.' : 'Nota copiada. Ctrl+V cola depois da seleção.');
    }
    const r = intervaloCopia();
    clip = comp.pautas[r.p].cps.slice(r.ini, r.fim + 1).map(clone);
    ultimoClip = 'compassos';
    aviso(clip.length > 1 ? `${clip.length} compassos copiados.` : 'Compasso copiado.');
}
/** Cola a nota copiada depois da seleção (ou no próximo compasso com espaço). */
function colarNota(p = sel.p, m = sel.c, i = sel.i) {
    if (leitura || !clipNota) return;
    const t = T.ticksEv(clipNota);
    if (t > cap()) return aviso('Essa figura não cabe num compasso desta fórmula.', 'erro');
    antes();
    let mm = m, ii = i + 1;
    while (usados(p, mm) + t > cap()) { mm++; ii = 0; garantirCompasso(mm); }
    comp.pautas[p].cps[mm].splice(ii, 0, clone(clipNota));
    sel = { p, c: mm, i: ii, k: null };
    tocarEvento(p, comp.pautas[p].cps[mm][ii]);
    mudou(); rolarAte(mm);
    if (mm !== m) aviso(`Sem espaço aqui: colada no compasso ${mm + 1}.`);
}
/** Move o evento de [p, m, i] para [m2, i2] (mesma pauta) e, se dS, sobe/desce as notas em passos da pauta. */
function moverEvento(p, m, i, m2, i2, dS = 0, k = null) {
    const lista = comp.pautas[p].cps[m];
    const ev = lista[i];
    if (!ev || leitura) return false;
    const mesmo = m === m2;
    if (!mesmo && usados(p, m2) + T.ticksEv(ev) > cap()) { aviso(`Não cabe no compasso ${m2 + 1}: falta espaço.`, 'erro'); return false; }
    antes();
    if (dS && ev.n && !ev.r) {
        const alvo = k != null && ev.n[k] ? [ev.n[k]] : ev.n;
        if (instDe(p).perc) {
            const ordem = Object.values(PECAS).map((x) => x.s).sort((a, b) => a - b);
            alvo.forEach((n) => { const q = ordem.indexOf(n.s); n.s = ordem[Math.max(0, Math.min(ordem.length - 1, q + Math.sign(dS)))]; });
        } else alvo.forEach((n) => { n.s += dS; n.a = 0; });
        ev.n.sort((x, y) => x.s - y.s);
    }
    lista.splice(i, 1);
    if (mesmo && i2 > i) i2--;
    const destino = comp.pautas[p].cps[m2];
    i2 = Math.max(0, Math.min(destino.length, i2));
    destino.splice(i2, 0, ev);
    sel = { p, c: m2, i: i2, k: null };
    tocarEvento(p, ev);
    if (ev.n) ev.n.forEach((n) => avisarExtensao(p, n));
    mudou();
    return true;
}
/** Alt+← / Alt+→: troca a nota selecionada de lugar com a vizinha (ou leva para o compasso ao lado). */
function moverNotaLado(dir) {
    const ev = evSel();
    if (!ev || leitura) return;
    const lista = comp.pautas[sel.p].cps[sel.c];
    if (dir < 0 && sel.i > 0) return moverEvento(sel.p, sel.c, sel.i, sel.c, sel.i - 1);
    if (dir > 0 && sel.i < lista.length - 1) return moverEvento(sel.p, sel.c, sel.i, sel.c, sel.i + 2);
    if (dir < 0 && sel.c > 0) return moverEvento(sel.p, sel.c, sel.i, sel.c - 1, comp.pautas[sel.p].cps[sel.c - 1].length);
    if (dir > 0) { garantirCompasso(sel.c + 1); return moverEvento(sel.p, sel.c, sel.i, sel.c + 1, 0); }
}
export function colar(p = sel.p, m = sel.c) {
    if (leitura) return;
    if (ultimoClip === 'grupo' && clipGrupo && p === sel.p && m === sel.c) return colarGrupo();
    if (ultimoClip === 'nota' && clipNota) return colarNota(p, m, p === sel.p && m === sel.c ? sel.i : comp.pautas[p].cps[m].length - 1);
    if (!clip) return aviso('Nada copiado ainda (Ctrl+C sobre uma nota ou um compasso).', 'erro');
    antes();
    garantirCompasso(m + clip.length - 1);
    let soma = 0;
    clip.forEach((cp, k) => {
        soma = 0;
        comp.pautas[p].cps[m + k] = clone(cp).filter((e) => (soma += T.ticksEv(e)) <= cap());
    });
    sel = { p, c: m, i: -1, k: null };
    mudou();
    aviso('Colado.');
}

/* ======================= seleção em massa ======================= */
const naMulti = (p, m, i) => multi.some((q) => q.p === p && q.m === m && q.i === i);
const ordemPos = (a, b) => a.p - b.p || a.m - b.m || a.i - b.i;
function limparMulti() { if (multi.length) { multi = []; return true; } return false; }
function alternarMulti(p, m, i) {
    if (!multi.length && evSel() && !(sel.p === p && sel.c === m && sel.i === i)) multi.push({ p: sel.p, m: sel.c, i: sel.i });
    const k = multi.findIndex((q) => q.p === p && q.m === m && q.i === i);
    if (k >= 0) multi.splice(k, 1); else multi.push({ p, m, i });
    multi.sort(ordemPos);
    sel = { p, c: m, i, k: null };
    desenhar();
    if (multi.length > 1) aviso(`${multi.length} notas selecionadas.`);
}
/** Ctrl+A: todas as notas da pauta ativa (ou só dos compassos marcados). */
function selecionarTudo() {
    const p = selComp ? selComp.p : sel.p;
    const ini = selComp ? selComp.ini : 0, fim = selComp ? selComp.fim : comp.n - 1;
    multi = [];
    for (let m = ini; m <= fim; m++) comp.pautas[p].cps[m].forEach((ev, i) => multi.push({ p, m, i }));
    desenhar();
    aviso(multi.length ? `${multi.length} notas selecionadas. Setas transpõem, Del apaga, Ctrl+C/X copia.` : 'Nada para selecionar.');
}
/** Seleciona tudo o que estiver dentro do retângulo (coordenadas do SVG). */
function selecionarCaixa(x0, y0, x1, y1, somar) {
    const [xa, xb] = [Math.min(x0, x1), Math.max(x0, x1)], [ya, yb] = [Math.min(y0, y1), Math.max(y0, y1)];
    const novos = [];
    for (const sis of layout.sistemas) for (const pt of sis.pautas) {
        if (pt.top + PAUTA_H + ABAIXO / 2 < ya || pt.top - ACIMA / 2 > yb) continue;
        for (const md of sis.comps) for (const it of md.porPauta[pt.p]) {
            if (it.fill || it.x == null || it.x < xa || it.x > xb) continue;
            novos.push({ p: pt.p, m: md.m, i: it.i });
        }
    }
    if (!somar) multi = [];
    for (const q of novos) if (!naMulti(q.p, q.m, q.i)) multi.push(q);
    multi.sort(ordemPos);
    if (multi.length) { const u = multi[multi.length - 1]; sel = { p: u.p, c: u.m, i: u.i, k: null }; }
    desenhar();
    aviso(multi.length ? `${multi.length} notas selecionadas.` : 'Nenhuma nota no retângulo.');
}
const evsMulti = () => multi.map((q) => comp.pautas[q.p].cps[q.m][q.i]).filter(Boolean);
function transporMulti(semi) {
    const evs = evsMulti().filter((ev) => ev.n && !ev.r);
    if (!evs.length || leitura) return;
    antes();
    multi.forEach((q) => {
        const ev = comp.pautas[q.p].cps[q.m][q.i];
        if (!ev?.n) return;
        if (instDe(q.p).perc) {
            const ordem = Object.values(PECAS).map((x) => x.s).sort((a, b) => a - b);
            ev.n.forEach((n) => { const k = ordem.indexOf(n.s); n.s = ordem[Math.max(0, Math.min(ordem.length - 1, k + Math.sign(semi)))]; });
        } else if (Math.abs(semi) === 12) ev.n.forEach((n) => { n.s += 7 * Math.sign(semi); });
        else ev.n.forEach((n) => transporAltura(n, semi));
        ev.n.sort((x, y) => x.s - y.s);
    });
    tocarEvento(multi[0].p, evs[0]);
    mudou();
}
function passosMulti(dS) {
    if (leitura || !multi.length) return;
    antes();
    multi.forEach((q) => {
        const ev = comp.pautas[q.p].cps[q.m][q.i];
        if (!ev?.n) return;
        if (instDe(q.p).perc) {
            const ordem = Object.values(PECAS).map((x) => x.s).sort((a, b) => a - b);
            ev.n.forEach((n) => { const k = ordem.indexOf(n.s); n.s = ordem[Math.max(0, Math.min(ordem.length - 1, k + Math.sign(dS)))]; });
        } else ev.n.forEach((n) => { n.s += dS; n.a = 0; });
        ev.n.sort((x, y) => x.s - y.s);
    });
    mudou();
}
function acidenteMulti(a) {
    if (leitura) return;
    antes();
    multi.forEach((q) => { const ev = comp.pautas[q.p].cps[q.m][q.i]; if (ev?.n && !instDe(q.p).perc) ev.n.forEach((n) => { n.a = a; }); });
    mudou();
}
function excluirMulti() {
    if (leitura || !multi.length) return;
    antes();
    [...multi].sort(ordemPos).reverse().forEach((q) => comp.pautas[q.p].cps[q.m].splice(q.i, 1));
    const q0 = multi[0];
    sel = { p: q0.p, c: q0.m, i: q0.i - 1, k: null };
    multi = [];
    mudou();
}
function copiarMulti(recortar = false) {
    clipGrupo = evsMulti().map(clone);
    ultimoClip = 'grupo';
    aviso(`${clipGrupo.length} notas ${recortar ? 'recortadas' : 'copiadas'}. Ctrl+V cola em sequência depois da seleção.`);
    if (recortar) excluirMulti();
}
/** Cola as notas copiadas em sequência, a partir da seleção (passando para os compassos seguintes). */
function colarGrupo() {
    if (leitura || !clipGrupo?.length) return;
    antes();
    let { p, c, i } = pontoDeInsercao();
    const novos = [];
    for (const ev0 of clipGrupo) {
        const ev = clone(ev0);
        const t = T.ticksEv(ev);
        if (t > cap()) continue;
        while (usados(p, c) + t > cap()) { c++; i = 0; garantirCompasso(c); }
        comp.pautas[p].cps[c].splice(i, 0, ev);
        novos.push({ p, m: c, i });
        i++;
    }
    multi = novos;
    if (novos.length) { const u = novos[novos.length - 1]; sel = { p, c: u.m, i: u.i, k: null }; rolarAte(u.m); }
    mudou();
    aviso(`${novos.length} notas coladas.`);
}
/**
 * Alt+←/→ com várias notas: cada bloco contínuo de notas selecionadas anda um lugar
 * (troca com a vizinha não selecionada; na borda do compasso, o bloco inteiro passa para o compasso ao lado se couber).
 */
function moverMultiLado(dir) {
    if (leitura || !multi.length) return;
    antes();
    const porComp = new Map();
    for (const q of multi) { const ch = q.p + ':' + q.m; if (!porComp.has(ch)) porComp.set(ch, { p: q.p, m: q.m, is: [] }); porComp.get(ch).is.push(q.i); }
    const grupos = [...porComp.values()].sort((a, b) => (a.p - b.p || a.m - b.m) * dir).reverse();
    const final = [];
    let bloqueado = false;
    for (const g of grupos) {
        const lista = comp.pautas[g.p].cps[g.m];
        // índices já vindos de outro compasso nesta rodada também andam juntos
        const sels = new Set(g.is.concat(final.filter((f) => f.p === g.p && f.m === g.m).map((f) => f.i)));
        final.splice(0, final.length, ...final.filter((f) => !(f.p === g.p && f.m === g.m)));
        const ordemIs = [...sels].sort((a, b) => a - b);
        const blocos = [];
        for (const i of ordemIs) { const b = blocos[blocos.length - 1]; if (b && b[b.length - 1] === i - 1) b.push(i); else blocos.push([i]); }
        if (dir > 0) blocos.reverse();
        for (const b of blocos) {
            const ini = b[0], fim = b[b.length - 1];
            const viz = dir > 0 ? fim + 1 : ini - 1;
            if (viz >= 0 && viz < lista.length) {
                const [ev] = lista.splice(viz, 1);
                lista.splice(dir > 0 ? ini : fim, 0, ev);
                b.forEach((i) => final.push({ p: g.p, m: g.m, i: i + dir }));
                continue;
            }
            const m2 = g.m + dir;
            const evs = lista.slice(ini, fim + 1);
            const t = evs.reduce((s2, e) => s2 + T.ticksEv(e), 0);
            if (m2 >= 0) {
                if (dir > 0) garantirCompasso(m2);
                if (usados(g.p, m2) + t <= cap()) {
                    lista.splice(ini, evs.length);
                    const dest = comp.pautas[g.p].cps[m2];
                    const i2 = dir > 0 ? 0 : dest.length;
                    if (dir > 0) final.forEach((f) => { if (f.p === g.p && f.m === m2) f.i += evs.length; });
                    dest.splice(i2, 0, ...evs);
                    evs.forEach((_, k) => final.push({ p: g.p, m: m2, i: i2 + k }));
                    continue;
                }
            }
            bloqueado = true;
            b.forEach((i) => final.push({ p: g.p, m: g.m, i }));
        }
    }
    multi = final.sort(ordemPos);
    if (bloqueado) aviso('Parte da seleção não tinha para onde ir (compasso vizinho cheio ou início da partitura).', 'erro');
    mudou();
}
/** Alt+1…8: nova nota no intervalo acima da selecionada (Alt+1 repete a nota). No modo acorde, acrescenta ao acorde. */
function notaPorIntervalo(n) {
    if (leitura) return;
    const ev = evSel();
    let base = ev && ev.n ? ev.n[ev.n.length - 1].s : null;
    if (base == null) return aviso('Selecione uma nota primeiro: Alt+número põe a próxima no intervalo acima dela (Alt+3 = 3ª, Alt+8 = 8ª).', 'erro');
    const alvo = base + (n - 1);
    if (modoAcorde && n > 1) return adicionarAoAcorde(alvo);
    inserirNota(alvo);
}

/* ======================= desenho ======================= */
const SP = 8;                       // espaço entre linhas
const ACIMA = 6 * SP, ABAIXO = 7 * SP, PAUTA_H = 4 * SP;
const BLOCO = ACIMA + PAUTA_H + ABAIXO;
const MARGEM = 14, NOME_W = 96, TOPO_TITULO = 64;
const RX = SP * 0.66, RY = SP * 0.47;
const TINTA = '#16161d', SELEC = '#2563eb', FORA = '#d0343f', FANTASMA = 'rgba(37,99,235,.45)';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f1 = (n) => Math.round(n * 10) / 10;

/* ---------- glifos ---------- */
function gClave(tipo, x, top, cor = TINTA, oit8 = 0) {
    const S = SP;
    if (tipo === 'sol') {
        const P = (px, py) => `${f1(x + px * S)},${f1(top + py * S)}`;
        let s = `<path d="M${P(1.05, 3)} C${P(0.55, 3)} ${P(0.5, 2.3)} ${P(1.0, 2.15)} C${P(1.65, 1.95)} ${P(2.15, 2.65)} ${P(1.95, 3.35)} C${P(1.7, 4.15)} ${P(0.25, 4.15)} ${P(0.15, 3.1)} C${P(0.05, 2.1)} ${P(1.0, 1.35)} ${P(1.45, 0.55)} C${P(1.85, -0.15)} ${P(1.8, -1.35)} ${P(1.35, -1.45)} C${P(0.85, -1.5)} ${P(0.8, -0.4)} ${P(0.98, 0.5)} L${P(1.5, 5.0)} C${P(1.6, 5.7)} ${P(0.9, 5.95)} ${P(0.6, 5.5)}" fill="none" stroke="${cor}" stroke-width="${S * 0.2}" stroke-linecap="round"/>`;
        s += `<circle cx="${f1(x + 0.72 * S)}" cy="${f1(top + 5.45 * S)}" r="${S * 0.3}" fill="${cor}"/>`;
        if (oit8) s += `<text x="${f1(x + 1.1 * S)}" y="${f1(top + (oit8 < 0 ? 7.3 : -2.0) * S)}" font-size="${S * 1.2}" font-style="italic" text-anchor="middle" fill="${cor}" font-family="Georgia,serif">8</text>`;
        return s;
    }
    if (tipo === 'fa') {
        const P = (px, py) => `${f1(x + px * S)},${f1(top + py * S)}`;
        return `<path d="M${P(0.35, 1.0)} C${P(0.25, 0.1)} ${P(1.2, -0.25)} ${P(1.75, 0.2)} C${P(2.5, 0.8)} ${P(2.15, 2.2)} ${P(0.3, 3.5)}" fill="none" stroke="${cor}" stroke-width="${S * 0.24}" stroke-linecap="round"/>
            <circle cx="${f1(x + 0.45 * S)}" cy="${f1(top + 1.0 * S)}" r="${S * 0.36}" fill="${cor}"/>
            <circle cx="${f1(x + 2.65 * S)}" cy="${f1(top + 0.5 * S)}" r="${S * 0.17}" fill="${cor}"/><circle cx="${f1(x + 2.65 * S)}" cy="${f1(top + 1.5 * S)}" r="${S * 0.17}" fill="${cor}"/>`;
    }
    if (tipo === 'do') {
        const c = top + 2 * S;
        const P = (px, py) => `${f1(x + px * S)},${f1(c + py * S)}`;
        return `<rect x="${x}" y="${top}" width="${S * 0.42}" height="${PAUTA_H}" fill="${cor}"/>
            <rect x="${f1(x + 0.65 * S)}" y="${top}" width="${S * 0.14}" height="${PAUTA_H}" fill="${cor}"/>
            <path d="M${P(0.85, 0)} L${P(1.2, -0.35)} C${P(1.6, -0.9)} ${P(1.4, -1.95)} ${P(2.1, -1.95)} C${P(2.7, -1.95)} ${P(2.6, -1.0)} ${P(2.0, -0.9)}" fill="none" stroke="${cor}" stroke-width="${S * 0.22}"/>
            <path d="M${P(0.85, 0)} L${P(1.2, 0.35)} C${P(1.6, 0.9)} ${P(1.4, 1.95)} ${P(2.1, 1.95)} C${P(2.7, 1.95)} ${P(2.6, 1.0)} ${P(2.0, 0.9)}" fill="none" stroke="${cor}" stroke-width="${S * 0.22}"/>`;
    }
    // percussão
    return `<rect x="${f1(x + 0.4 * S)}" y="${top + S}" width="${S * 0.4}" height="${2 * S}" fill="${cor}"/><rect x="${f1(x + 1.2 * S)}" y="${top + S}" width="${S * 0.4}" height="${2 * S}" fill="${cor}"/>`;
}
function gAcidente(a, x, y, cor = TINTA) {
    const S = SP;
    const L = (x1, y1, x2, y2, w) => `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${cor}" stroke-width="${w}"/>`;
    if (a === 1) return L(x - 0.3 * S, y - 1.4 * S, x - 0.3 * S, y + 1.3 * S, 1) + L(x + 0.3 * S, y - 1.5 * S, x + 0.3 * S, y + 1.2 * S, 1)
        + L(x - 0.65 * S, y - 0.3 * S, x + 0.65 * S, y - 0.65 * S, S * 0.32) + L(x - 0.65 * S, y + 0.65 * S, x + 0.65 * S, y + 0.3 * S, S * 0.32);
    if (a === -1) return L(x - 0.4 * S, y - 2.1 * S, x - 0.4 * S, y + 0.5 * S, 1.2)
        + `<path d="M${f1(x - 0.4 * S)},${f1(y + 0.5 * S)} C${f1(x + 0.9 * S)},${f1(y - 0.2 * S)} ${f1(x + 0.8 * S)},${f1(y - 1.0 * S)} ${f1(x - 0.4 * S)},${f1(y - 0.3 * S)}" fill="none" stroke="${cor}" stroke-width="${S * 0.24}"/>`;
    if (a === 0) return L(x - 0.35 * S, y - 1.4 * S, x - 0.35 * S, y + 0.55 * S, 1.1) + L(x + 0.35 * S, y - 0.55 * S, x + 0.35 * S, y + 1.4 * S, 1.1)
        + L(x - 0.35 * S, y - 0.25 * S, x + 0.35 * S, y - 0.5 * S, S * 0.3) + L(x - 0.35 * S, y + 0.5 * S, x + 0.35 * S, y + 0.25 * S, S * 0.3);
    if (a === 2) return L(x - 0.5 * S, y - 0.5 * S, x + 0.5 * S, y + 0.5 * S, S * 0.22) + L(x - 0.5 * S, y + 0.5 * S, x + 0.5 * S, y - 0.5 * S, S * 0.22);
    if (a === -2) return gAcidente(-1, x - 0.5 * S, y, cor) + gAcidente(-1, x + 0.45 * S, y, cor);
    return '';
}
function gPausa(d, x, top, cor = TINTA, op = 1) {
    const S = SP, mid = top + 2 * S;
    const o = op < 1 ? ` opacity="${op}"` : '';
    if (d === 'w') return `<rect x="${f1(x - 0.6 * S)}" y="${top + S}" width="${1.2 * S}" height="${0.5 * S}" fill="${cor}"${o}/>`;
    if (d === 'h') return `<rect x="${f1(x - 0.6 * S)}" y="${f1(mid - 0.5 * S)}" width="${1.2 * S}" height="${0.5 * S}" fill="${cor}"${o}/>`;
    if (d === 'q') {
        const P = (px, py) => `${f1(x + px * S)},${f1(mid + py * S)}`;
        return `<path d="M${P(-0.3, -1.5)} L${P(0.45, -0.65)} L${P(-0.1, 0.15)} L${P(0.5, 0.95)} C${P(-0.1, 0.7)} ${P(-0.35, 1.15)} ${P(0.05, 1.55)} C${P(-0.7, 1.1)} ${P(-0.55, 0.45)} ${P(0.05, 0.5)} L${P(-0.5, -0.25)} L${P(0.0, -0.9)} Z" fill="${cor}" stroke="${cor}" stroke-width="0.8" stroke-linejoin="round"${o}/>`;
    }
    const n = d === 's' ? 2 : 1;
    let s = `<g${o}><line x1="${f1(x + 0.55 * S)}" y1="${f1(mid - 0.9 * S)}" x2="${f1(x - 0.15 * S)}" y2="${f1(mid + (n === 2 ? 1.9 : 1.1) * S)}" stroke="${cor}" stroke-width="1.3"/>`;
    for (let k = 0; k < n; k++) {
        const yy = mid - 0.7 * S + k * S;
        const xx = x + 0.55 * S - k * 0.3 * S;
        s += `<circle cx="${f1(xx - 0.8 * S)}" cy="${f1(yy)}" r="${0.32 * S}" fill="${cor}"/><path d="M${f1(xx - 0.8 * S)},${f1(yy + 0.2 * S)} Q${f1(xx - 0.2 * S)},${f1(yy + 0.4 * S)} ${f1(xx)},${f1(yy - 0.2 * S)}" stroke="${cor}" stroke-width="1.1" fill="none"/>`;
    }
    return s + '</g>';
}
function gCabeca(d, x, y, cor, xis = false) {
    if (xis) return `<path d="M${f1(x - RX * 0.85)},${f1(y - RY * 1.1)} L${f1(x + RX * 0.85)},${f1(y + RY * 1.1)} M${f1(x - RX * 0.85)},${f1(y + RY * 1.1)} L${f1(x + RX * 0.85)},${f1(y - RY * 1.1)}" stroke="${cor}" stroke-width="1.6"/>`;
    if (d === 'w') return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(RX * 1.2)}" ry="${f1(RY * 1.05)}" fill="none" stroke="${cor}" stroke-width="${f1(SP * 0.28)}" transform="rotate(-25 ${f1(x)} ${f1(y)})"/>`;
    if (d === 'h') return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(RX)}" ry="${f1(RY)}" fill="none" stroke="${cor}" stroke-width="${f1(SP * 0.22)}" transform="rotate(-22 ${f1(x)} ${f1(y)})"/>`;
    return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(RX)}" ry="${f1(RY)}" fill="${cor}" transform="rotate(-22 ${f1(x)} ${f1(y)})"/>`;
}
function gBandeira(x, y, cima, n, cor) {
    let s = '';
    const k = cima ? 1 : -1;
    for (let j = 0; j < n; j++) {
        const y0 = y + k * j * 0.85 * SP;
        s += `<path d="M${f1(x)},${f1(y0)} C${f1(x)},${f1(y0 + k * 1.3 * SP)} ${f1(x + 1.7 * SP)},${f1(y0 + k * 1.7 * SP)} ${f1(x + 1.0 * SP)},${f1(y0 + k * 3.1 * SP)} C${f1(x + 1.3 * SP)},${f1(y0 + k * 2.0 * SP)} ${f1(x + 0.4 * SP)},${f1(y0 + k * 1.55 * SP)} ${f1(x)},${f1(y0 + k * 1.15 * SP)} Z" fill="${cor}"/>`;
    }
    return s;
}
/** Ícone de figura para a paleta. */
export function iconeFigura(d, pausa = false) {
    const W = 26, H = 30;
    if (pausa) return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${gPausa(d, 13, -1, 'currentColor')}</svg>`;
    const y = 22, x = 11;
    let s = gCabeca(d, x, y, 'currentColor');
    if (d !== 'w') s += `<line x1="${x + RX - 0.6}" y1="${y}" x2="${x + RX - 0.6}" y2="${y - 3.3 * SP}" stroke="currentColor" stroke-width="1.3"/>`;
    if (d === 'e' || d === 's') s += gBandeira(x + RX - 0.6, y - 3.3 * SP, true, d === 's' ? 2 : 1, 'currentColor');
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${s}</svg>`;
}

/* ---------- preparação: eventos com posição em ticks, acidentes visíveis, preenchimento ---------- */
function prepararCompasso(p, m) {
    const lista = comp.pautas[p].cps[m];
    const fifths = comp.fifths;
    const perc = instDe(p).perc;
    const estado = new Map();
    const out = [];
    let t = 0;
    const ant = m > 0 ? comp.pautas[p].cps[m - 1] : null;
    let ligadoDe = ant && ant.length && ant[ant.length - 1].lig ? ant[ant.length - 1] : null;
    lista.forEach((ev, i) => {
        const dt = T.ticksEv(ev);
        const item = { ev, i, tick: t, dt, acids: [] };
        if (!ev.r && !perc) {
            for (const n of ev.n) {
                const atual = estado.has(n.s) ? estado.get(n.s) : T.alteracaoArmadura(((n.s % 7) + 7) % 7, fifths);
                const ligada = ligadoDe && ligadoDe.n?.some((x) => x.s === n.s && x.a === n.a);
                item.acids.push(atual !== n.a && !ligada ? n.a : null);
                estado.set(n.s, n.a);
            }
        }
        ligadoDe = ev.lig ? ev : null;
        out.push(item);
        t += dt;
    });
    if (!lista.length) out.push({ fill: true, inteiro: true, tick: 0, dt: cap(), ev: { d: 'w', r: 1 }, acids: [] });
    else {
        let r = cap() - t;
        for (const f of T.decompor(r)) {
            const ev = { d: f.d, r: 1 }; if (f.p) ev.p = 1;
            out.push({ fill: true, tick: t, dt: T.ticksEv(ev), ev, acids: [] });
            t += T.ticksEv(ev);
        }
    }
    return out;
}
const larguraSeg = (dt) => SP * (1.7 + 3.2 * Math.pow(dt / 480, 0.6));

function medir(largura) {
    const P = comp.pautas.length;
    const C = cap();
    const medidas = [];
    for (let m = 0; m < comp.n; m++) {
        const porPauta = comp.pautas.map((_, p) => prepararCompasso(p, m));
        const ticks = new Set([C]);
        const extraAntes = new Map(), extraDepois = new Map(), minSeg = new Map();
        porPauta.forEach((itens) => itens.forEach((it) => {
            if (it.inteiro) return;
            ticks.add(it.tick);
            const nAc = it.acids.filter((a) => a != null).length;
            if (nAc) extraAntes.set(it.tick, Math.max(extraAntes.get(it.tick) || 0, SP * (1.3 + 0.9 * Math.min(2, nAc - 1))));
            if (it.ev.p) extraDepois.set(it.tick, Math.max(extraDepois.get(it.tick) || 0, SP * 0.7));
            if (it.ev.txt) minSeg.set(it.tick, Math.max(minSeg.get(it.tick) || 0, it.ev.txt.length * 6.6 + 6));
            if (it.ev.n && it.ev.n.some((n, k, a) => k && n.s - a[k - 1].s === 1)) extraDepois.set(it.tick, Math.max(extraDepois.get(it.tick) || 0, RX * 2));
        }));
        if (ticks.size === 1) ticks.add(0);
        const lista = [...ticks].sort((a, b) => a - b);
        const rel = new Map();
        let x = SP * 1.4;
        for (let k = 0; k < lista.length; k++) {
            const tk = lista[k];
            if (tk === C) { rel.set(tk, x); break; }
            x += extraAntes.get(tk) || 0;
            rel.set(tk, x);
            const seg = Math.max(larguraSeg(lista[k + 1] - tk) + (extraDepois.get(tk) || 0), minSeg.get(tk) || 0);
            x += seg;
        }
        const w = Math.max(SP * 13, x + SP * 0.8);
        medidas.push({ m, porPauta, rel, w, fimConteudo: x });
    }
    // quebra em sistemas
    const cab0 = NOME_W + SP * 3.8 + Math.abs(comp.fifths) * SP * 1.1 + SP * 0.8;
    const sistemas = [];
    let atual = null;
    medidas.forEach((md) => {
        const cab = cab0 + (sistemas.length === 0 && !atual ? SP * 3.2 : 0);
        if (!atual) atual = { cab, comps: [], soma: 0 };
        const disp = largura - MARGEM * 2 - atual.cab;
        if (atual.comps.length && atual.soma + md.w > disp) { sistemas.push(atual); atual = { cab: cab0, comps: [], soma: 0 }; }
        atual.comps.push(md); atual.soma += md.w;
    });
    if (atual) sistemas.push(atual);
    // posições finais
    let y = TOPO_TITULO + (comp.titulo || comp.subtitulo ? 22 : 0);
    sistemas.forEach((sis, k) => {
        const disp = largura - MARGEM * 2 - sis.cab;
        const ultimo = k === sistemas.length - 1;
        const fator = (!ultimo || sis.soma > disp * 0.72) ? Math.max(1, disp / sis.soma) : 1;
        let x = MARGEM + sis.cab;
        sis.y0 = y;
        sis.pautas = comp.pautas.map((_, p) => ({ p, top: y + ACIMA + p * BLOCO, topo: CLAVES[claveDe(p)].topo }));
        sis.y1 = y + P * BLOCO;
        sis.comps.forEach((md) => {
            md.x0 = x;
            md.x1 = x + md.w * fator;
            md.tickX = new Map([...md.rel].map(([tk, rx]) => [tk, x + rx * fator]));
            x = md.x1;
        });
        y = sis.y1 + 26;
    });
    return { sistemas, altura: y + 20, largura };
}

/* ---------- desenho principal ---------- */
function yPasso(pt, s) { return pt.top + (pt.topo - s) * SP / 2; }

export function desenhar() {
    if (!svg || !comp) return;
    const largura = Math.max(480, (rolagem.clientWidth - 4) / zoom);
    layout = medir(largura);
    const h = [];
    // título e andamento
    if (comp.titulo) h.push(`<text x="${largura / 2}" y="34" text-anchor="middle" font-family="Georgia,serif" font-size="22" fill="${TINTA}">${esc(comp.titulo)}</text>`);
    if (comp.subtitulo) h.push(`<text x="${largura / 2}" y="${comp.titulo ? 56 : 36}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="13" fill="#444">${esc(comp.subtitulo)}</text>`);
    const yAnd = layout.sistemas[0].y0 + ACIMA - 26;
    h.push(`<g transform="translate(${MARGEM + NOME_W - 8},${yAnd})">${gCabeca('q', 4, 0, TINTA)}<line x1="${4 + RX - 0.6}" y1="0" x2="${4 + RX - 0.6}" y2="-22" stroke="${TINTA}" stroke-width="1.2"/>
        <text x="16" y="4" font-family="Georgia,serif" font-size="13" fill="${TINTA}">= ${comp.bpm}</text>
        <text x="64" y="4" font-family="Georgia,serif" font-size="12" font-style="italic" fill="#555">${esc(T.nomeTonalidade(comp.fifths, comp.modo))}</text></g>`);

    layout.sistemas.forEach((sis, k) => {
        const xi = MARGEM + NOME_W, xf = sis.comps[sis.comps.length - 1].x1;
        // chave do sistema
        if (sis.pautas.length > 1) {
            const a = sis.pautas[0].top, b = sis.pautas[sis.pautas.length - 1].top + PAUTA_H;
            h.push(`<line x1="${xi}" y1="${a}" x2="${xi}" y2="${b}" stroke="${TINTA}" stroke-width="1.2"/><rect x="${xi - 6}" y="${a - 3}" width="3.4" height="${b - a + 6}" fill="${TINTA}"/>`);
        }
        // número do compasso
        h.push(`<text x="${xi + 2}" y="${sis.pautas[0].top - 12}" font-size="10" font-family="Georgia,serif" font-style="italic" fill="#666">${sis.comps[0].m + 1}</text>`);
        sis.pautas.forEach((pt) => {
            const p = pt.p;
            const pauta = comp.pautas[p];
            const inst = instDe(p);
            const ativa = p === sel.p;
            // seleção de compassos (fundo)
            if (selComp && selComp.p === p) sis.comps.forEach((md) => {
                if (md.m >= selComp.ini && md.m <= selComp.fim) h.push(`<rect x="${md.x0}" y="${pt.top - SP}" width="${md.x1 - md.x0}" height="${PAUTA_H + 2 * SP}" fill="rgba(37,99,235,.12)"/>`);
            });
            if (ativa) h.push(`<rect x="${MARGEM - 6}" y="${pt.top - 2}" width="3" height="${PAUTA_H + 4}" rx="1.5" fill="${SELEC}"/>`);
            // nome
            const nome = k === 0 ? pauta.nome : (inst.abrev || pauta.nome);
            const corNome = pauta.cor || (pauta.mudo ? '#999' : TINTA);
            h.push(`<text x="${MARGEM + NOME_W - 12}" y="${pt.top + 2 * SP + 4}" text-anchor="end" font-family="Georgia,serif" font-size="${nome.length > 11 ? 10 : 12}" fill="${corNome}"${pauta.mudo ? ' text-decoration="line-through"' : ''}>${esc(nome.length > 16 ? nome.slice(0, 15) + '…' : nome)}</text>`);
            if (pauta.solo) h.push(`<text x="${MARGEM + NOME_W - 12}" y="${pt.top + 2 * SP + 16}" text-anchor="end" font-size="9" font-family="monospace" fill="#b7791f">SOLO</text>`);
            // linhas
            for (let l = 0; l < 5; l++) h.push(`<line x1="${xi}" y1="${pt.top + l * SP}" x2="${xf}" y2="${pt.top + l * SP}" stroke="#555" stroke-width="0.9"/>`);
            // clave, armadura, fórmula
            const cl = claveDe(p);
            let x = xi + SP * 0.6;
            h.push(gClave(cl, x, pt.top, TINTA, cl === 'sol' ? inst.clave8 || 0 : 0));
            x += SP * 3.4;
            if (cl !== 'perc' && comp.fifths) {
                const pos = comp.fifths > 0 ? T.POS_SUST_SOL : T.POS_BEM_SOL;
                const desl = CLAVES[cl].deslocArmadura;
                for (let j = 0; j < Math.abs(comp.fifths); j++) {
                    h.push(gAcidente(Math.sign(comp.fifths), x + SP * 0.7, yPasso(pt, pos[j] + desl)));
                    x += SP * 1.1;
                }
            }
            if (k === 0) {
                const xm = x + SP * 1.4;
                h.push(`<text x="${xm}" y="${pt.top + SP * 1.75}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${SP * 2.5}" fill="${TINTA}">${comp.num}</text>
                    <text x="${xm}" y="${pt.top + SP * 3.75}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${SP * 2.5}" fill="${TINTA}">${comp.den}</text>`);
            }
            // compassos
            sis.comps.forEach((md) => {
                const ultimoComp = md.m === comp.n - 1;
                if (ultimoComp) h.push(`<line x1="${md.x1 - 5}" y1="${pt.top}" x2="${md.x1 - 5}" y2="${pt.top + PAUTA_H}" stroke="${TINTA}" stroke-width="1"/><rect x="${md.x1 - 3}" y="${pt.top}" width="3" height="${PAUTA_H}" fill="${TINTA}"/>`);
                else h.push(`<line x1="${md.x1}" y1="${pt.top}" x2="${md.x1}" y2="${pt.top + PAUTA_H}" stroke="${TINTA}" stroke-width="1"/>`);
                desenharCompasso(h, sis, pt, md);
            });
        });
        // barras ligando as pautas
        if (sis.pautas.length > 1) {
            const a = sis.pautas[0].top + PAUTA_H, b = sis.pautas[sis.pautas.length - 1].top;
            sis.comps.forEach((md) => h.push(`<line x1="${md.x1 - (md.m === comp.n - 1 ? 1.5 : 0)}" y1="${a}" x2="${md.x1 - (md.m === comp.n - 1 ? 1.5 : 0)}" y2="${b}" stroke="${TINTA}" stroke-width="${md.m === comp.n - 1 ? 3 : 0.6}" opacity="${md.m === comp.n - 1 ? 1 : 0.35}"/>`));
        }
    });
    h.push('<g id="mus-fantasma"></g><g id="mus-cursor"></g>');
    svg.setAttribute('viewBox', `0 0 ${largura} ${layout.altura}`);
    svg.setAttribute('width', Math.round(largura * zoom));
    svg.setAttribute('height', Math.round(layout.altura * zoom));
    svg.innerHTML = h.join('');
    if (cursorTick != null) cursorReproducao(cursorTick, false);
    atualizarPaleta();
}

function direcaoHaste(notas, meio) {
    const soma = notas.reduce((s, n) => s + (n.s - meio), 0) + (notas.length > 1 ? (notas[notas.length - 1].s - meio) + (notas[0].s - meio) : 0);
    return soma >= 0 ? 'baixo' : 'cima';
}

function desenharCompasso(h, sis, pt, md) {
    const p = pt.p;
    const inst = instDe(p);
    const perc = !!inst.perc;
    const itens = md.porPauta[p];
    const meio = pt.topo - 4;
    const corBase = comp.pautas[p].cor || TINTA;
    const xDe = (tk) => md.tickX.get(tk);
    // caret (cursor de inserção antes do 1º evento)
    if (!leitura && p === sel.p && md.m === sel.c && sel.i === -1) {
        h.push(`<rect x="${md.x0 + 3}" y="${pt.top - SP}" width="3" height="${PAUTA_H + 2 * SP}" rx="1.5" fill="${SELEC}" opacity=".75"/>`);
    }
    // grupos de barras (colcheias/semicolcheias no mesmo tempo)
    const u = T.unidadeTempo(comp.num, comp.den);
    const grupos = [];
    let g = null;
    itens.forEach((it) => {
        const ok = !it.fill && !it.ev.r && (it.ev.d === 'e' || it.ev.d === 's');
        const chave = Math.floor(it.tick / u);
        if (ok && g && g.chave === chave) g.itens.push(it);
        else { if (g && g.itens.length > 1) grupos.push(g); g = ok ? { chave, itens: [it] } : null; }
    });
    if (g && g.itens.length > 1) grupos.push(g);
    const emGrupo = new Map();
    grupos.forEach((gr) => {
        const todas = gr.itens.flatMap((it) => [it.ev.n[0], it.ev.n[it.ev.n.length - 1]]);
        gr.dir = perc ? 'cima' : direcaoHaste(todas, meio);
        gr.itens.forEach((it) => emGrupo.set(it, gr));
    });

    itens.forEach((it, idx) => {
        const ev = it.ev;
        const selecionado = !it.fill && ((p === sel.p && md.m === sel.c && it.i === sel.i) || naMulti(p, md.m, it.i));
        const cor = selecionado ? SELEC : (ev.cor || corBase);
        let x = it.inteiro ? (md.x0 + md.x1) / 2 : xDe(it.tick);
        it.x = x;
        if (ev.r) {
            h.push(gPausa(it.inteiro ? 'w' : ev.d, x, pt.top, cor, it.fill ? 0.28 : 1));
            if (ev.p) h.push(`<circle cx="${x + SP * 1.1}" cy="${pt.top + 1.5 * SP}" r="1.6" fill="${cor}" opacity="${it.fill ? 0.28 : 1}"/>`);
            if (selecionado) h.push(`<rect x="${x - SP}" y="${pt.top - 2}" width="${2 * SP}" height="${PAUTA_H + 4}" fill="none" stroke="${SELEC}" stroke-dasharray="3 2" rx="3"/>`);
            return;
        }
        const notas = ev.n;
        const gr = emGrupo.get(it);
        const dir = perc ? 'cima' : gr ? gr.dir : direcaoHaste(notas, meio);
        const cima = dir === 'cima';
        // deslocamento de segundas
        const desl = notas.map(() => 0);
        if (cima) { for (let k = 1; k < notas.length; k++) if (notas[k].s - notas[k - 1].s === 1 && desl[k - 1] === 0) desl[k] = 1; }
        else { for (let k = notas.length - 2; k >= 0; k--) if (notas[k + 1].s - notas[k].s === 1 && desl[k + 1] === 0) desl[k] = -1; }
        // suplementares
        const topoS = pt.topo, baseS = pt.topo - 8;
        const sMax = notas[notas.length - 1].s, sMin = notas[0].s;
        const lw = RX * 1.6;
        for (let s = topoS + 2; s <= sMax; s += 2) h.push(`<line x1="${x - lw}" y1="${yPasso(pt, s)}" x2="${x + lw + (desl.some((d) => d > 0) ? 2 * RX : 0)}" y2="${yPasso(pt, s)}" stroke="#444" stroke-width="1"/>`);
        for (let s = baseS - 2; s >= sMin; s -= 2) h.push(`<line x1="${x - lw + (desl.some((d) => d < 0) ? -2 * RX : 0)}" y1="${yPasso(pt, s)}" x2="${x + lw}" y2="${yPasso(pt, s)}" stroke="#444" stroke-width="1"/>`);
        // cabeças, acidentes, pontos
        let colunaAc = [];
        notas.forEach((n, k) => {
            const y = yPasso(pt, n.s);
            const xn = x + desl[k] * 2 * RX * 0.92;
            const som = T.midiDe(n) + inst.transp;
            const fora = !perc && (som < inst.min || som > inst.max);
            const ehSel = selecionado && (sel.k == null || sel.k === k);
            const c = ehSel ? SELEC : (n.cor || (fora ? FORA : cor));
            const xis = perc && PECAS[T.pecaDoPasso(n.s)]?.x;
            h.push(gCabeca(ev.d, xn, y, c, xis));
            if (perc && T.pecaDoPasso(n.s) === 'chimbalAberto') h.push(`<circle cx="${x}" cy="${pt.top - 2.2 * SP}" r="${SP * 0.4}" fill="none" stroke="${c}" stroke-width="1"/>`);
            if (n.det || ev.det) h.push(`<circle cx="${xn + RX + 2}" cy="${y - RY - 2}" r="2" fill="#b7791f"/>`);
            const a = it.acids[k];
            if (a != null) {
                let col = 0;
                while (colunaAc.some((q) => q.col === col && Math.abs(q.s - n.s) < 6)) col++;
                colunaAc.push({ col, s: n.s });
                h.push(gAcidente(a, x - RX - SP * 0.95 - col * SP * 1.15 + Math.min(0, desl[k]) * 2 * RX, y, c));
            }
            if (ev.p) {
                const yp = n.s % 2 === pt.topo % 2 ? y - SP / 2 : y;
                h.push(`<circle cx="${x + RX + SP * 0.65 + (desl.some((d) => d > 0) ? 2 * RX : 0)}" cy="${yp}" r="1.7" fill="${c}"/>`);
            }
        });
        // haste
        if (ev.d !== 'w') {
            const xh = cima ? x + RX - 0.7 : x - RX + 0.7;
            const yBase = yPasso(pt, cima ? sMin : sMax);
            let yPonta;
            if (gr) yPonta = null; // definido pela barra
            else {
                yPonta = cima ? yPasso(pt, sMax) - 3.5 * SP : yPasso(pt, sMin) + 3.5 * SP;
                const yMeio = yPasso(pt, meio);
                if (cima && yPonta > yMeio) yPonta = yMeio;
                if (!cima && yPonta < yMeio) yPonta = yMeio;
            }
            it.haste = { xh, yBase, cima, yLonge: yPasso(pt, cima ? sMax : sMin) };
            if (yPonta != null) {
                h.push(`<line x1="${xh}" y1="${yBase}" x2="${xh}" y2="${yPonta}" stroke="${cor}" stroke-width="1.2"/>`);
                if (ev.d === 'e' || ev.d === 's') h.push(gBandeira(xh, yPonta, cima, ev.d === 's' ? 2 : 1, cor));
            }
        }
        // dinâmica e letra
        if (ev.din) h.push(`<text x="${x - 4}" y="${pt.top + PAUTA_H + 3.4 * SP}" font-family="Georgia,serif" font-style="italic" font-weight="700" font-size="14" fill="${cor}">${ev.din}</text>`);
        if (ev.txt) h.push(`<text x="${x}" y="${pt.top + PAUTA_H + 5.8 * SP}" text-anchor="middle" font-family="Georgia,serif" font-size="12" fill="${cor}">${esc(ev.txt)}</text>`);
        // ligadura de expressão (legato): arco por cima, da nota anterior até esta
        if (ev.leg && notas.length) {
            const ant = eventoAnterior(p, md.m, it.i);
            const pos = ant && posicaoEvento(p, ant.m, ant.i);
            const yAlto = Math.min(...notas.map((n) => yPasso(pt, n.s)), ...(ant?.ev.n || []).map((n) => yPasso(pt, n.s))) - 2.2 * SP;
            const x1 = pos && pos.sis === sis ? pos.x : sis.comps[0].x0 ?? x - 4 * SP;
            const x2 = x, meio = (x1 + x2) / 2, alt = Math.min(2.2 * SP, 6 + (x2 - x1) * 0.12);
            h.push(`<path class="mus-leg" d="M${x1},${yAlto + SP} Q${meio},${yAlto - alt} ${x2},${yAlto + SP} Q${meio},${yAlto - alt * 0.7} ${x1},${yAlto + SP} Z" fill="${cor}" stroke="${cor}" stroke-width="0.5"/>`);
        }
        // ligadura de prolongamento
        if (ev.lig) {
            const prox = proximoEvento(p, md.m, it.i);
            notas.forEach((n) => {
                const y = yPasso(pt, n.s);
                const k = cima ? 1 : -1;
                let x2;
                if (prox && prox.ev.n?.some((q) => q.s === n.s)) {
                    const pos = posicaoEvento(p, prox.m, prox.i);
                    x2 = pos && pos.sis === sis ? pos.x - RX - 1 : sis.comps[sis.comps.length - 1].x1 + SP;
                } else x2 = x + RX + 2.4 * SP;
                const x1 = x + RX + 1;
                const yc = y + k * (RY + 1);
                const curva = k * Math.min(SP * 1.2, 4 + (x2 - x1) * 0.08);
                h.push(`<path d="M${x1},${yc} Q${(x1 + x2) / 2},${yc + curva * 1.6} ${x2},${yc} Q${(x1 + x2) / 2},${yc + curva * 1.15} ${x1},${yc} Z" fill="${cor}" stroke="${cor}" stroke-width="0.5"/>`);
            });
        }
    });
    // barras
    grupos.forEach((gr) => {
        const its = gr.itens;
        const cima = gr.dir === 'cima';
        const k = cima ? -1 : 1;
        const xs = its.map((it) => it.haste.xh);
        const longe = its.map((it) => it.haste.yLonge);
        let y1 = longe[0] + k * 3.5 * SP, y2 = longe[longe.length - 1] + k * 3.5 * SP;
        let incl = (y2 - y1) / Math.max(1, xs[xs.length - 1] - xs[0]);
        incl = Math.max(-0.18, Math.min(0.18, incl));
        const linha = (xx) => y1 + incl * (xx - xs[0]);
        let ajuste = 0;
        its.forEach((it, j) => {
            const minimo = longe[j] + k * 3 * SP;
            const d = cima ? linha(xs[j]) - minimo : minimo - linha(xs[j]);
            if (d > ajuste) ajuste = d;
        });
        const yb = (xx) => linha(xx) - (cima ? ajuste : -ajuste);
        const corG = its.some((it) => p === sel.p && md.m === sel.c && it.i === sel.i) ? SELEC : (comp.pautas[p].cor || TINTA);
        its.forEach((it, j) => h.push(`<line x1="${xs[j]}" y1="${it.haste.yBase}" x2="${xs[j]}" y2="${yb(xs[j])}" stroke="${it.ev.cor || corG}" stroke-width="1.2"/>`));
        const esp = SP * 0.5;
        const viga = (xa, xb, desloc) => {
            const ya = yb(xa) - k * desloc, yb2 = yb(xb) - k * desloc;
            return `<path d="M${xa},${ya} L${xb},${yb2} L${xb},${yb2 - k * esp} L${xa},${ya - k * esp} Z" fill="${corG}"/>`;
        };
        h.push(viga(xs[0] - 0.6, xs[xs.length - 1] + 0.6, 0));
        its.forEach((it, j) => {
            if (it.ev.d !== 's') return;
            const desloc = SP * 0.8;
            if (its[j + 1]?.ev.d === 's') h.push(viga(xs[j] - 0.6, xs[j + 1] + 0.6, desloc));
            else if (its[j - 1]?.ev.d !== 's') {
                const lado = j === 0 ? 1 : -1;
                h.push(viga(lado > 0 ? xs[j] - 0.6 : xs[j] - SP * 1.1, lado > 0 ? xs[j] + SP * 1.1 : xs[j] + 0.6, desloc));
            }
        });
    });
}

function proximoEvento(p, m, i) {
    const cps = comp.pautas[p].cps;
    if (i + 1 < cps[m].length) return { m, i: i + 1, ev: cps[m][i + 1] };
    if (m + 1 < comp.n && cps[m + 1].length) return { m: m + 1, i: 0, ev: cps[m + 1][0] };
    return null;
}
function eventoAnterior(p, m, i) {
    const cps = comp.pautas[p].cps;
    if (i > 0) return { m, i: i - 1, ev: cps[m][i - 1] };
    if (m > 0 && cps[m - 1].length) return { m: m - 1, i: cps[m - 1].length - 1, ev: cps[m - 1][cps[m - 1].length - 1] };
    return null;
}
function posicaoEvento(p, m, i) {
    for (const sis of layout.sistemas) for (const md of sis.comps) if (md.m === m) {
        const it = md.porPauta[p].find((q) => !q.fill && q.i === i);
        return it ? { sis, x: md.tickX.get(it.tick) } : null;
    }
    return null;
}

/* ---------- cursor de reprodução ---------- */
export function cursorReproducao(tick, rolar = true) {
    cursorTick = tick;
    const g = svg?.querySelector('#mus-cursor');
    if (!g || !layout) return;
    if (tick == null) { g.innerHTML = ''; return; }
    const C = cap();
    const m = Math.min(comp.n - 1, Math.floor(tick / C));
    const local = tick - m * C;
    for (const sis of layout.sistemas) for (const md of sis.comps) if (md.m === m) {
        const ts = [...md.tickX.keys()].sort((a, b) => a - b);
        let x = md.x0;
        for (let k = 0; k < ts.length; k++) {
            if (ts[k] <= local && (k === ts.length - 1 || ts[k + 1] > local)) {
                const xa = md.tickX.get(ts[k]), xb = k + 1 < ts.length ? md.tickX.get(ts[k + 1]) : md.x1;
                const ta = ts[k], tb = k + 1 < ts.length ? ts[k + 1] : C;
                x = xa + (xb - xa) * ((local - ta) / Math.max(1, tb - ta));
            }
        }
        g.innerHTML = `<rect x="${md.x0}" y="${sis.y0 + ACIMA - 10}" width="${md.x1 - md.x0}" height="${sis.y1 - sis.y0 - ACIMA - ABAIXO + 20}" fill="rgba(37,99,235,.06)"/>
            <rect x="${x - 1.5}" y="${sis.y0 + ACIMA - 14}" width="3" height="${sis.y1 - sis.y0 - ACIMA - ABAIXO + 28}" fill="#2563eb" opacity=".8" rx="1.5"/>`;
        if (rolar) {
            const topo = sis.y0 * zoom, base = sis.y1 * zoom;
            if (topo < rolagem.scrollTop || base > rolagem.scrollTop + rolagem.clientHeight) rolagem.scrollTo({ top: Math.max(0, topo - 10), behavior: 'smooth' });
        }
        return;
    }
}
function rolarAte(m) {
    for (const sis of layout.sistemas) if (sis.comps.some((md) => md.m === m)) {
        const topo = sis.y0 * zoom, base = sis.y1 * zoom;
        if (topo < rolagem.scrollTop || base > rolagem.scrollTop + rolagem.clientHeight) rolagem.scrollTo({ top: Math.max(0, topo - 10) });
    }
}

/* ======================= acerto do ponteiro ======================= */
function pontoSvg(e) {
    const r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
}
function acertar(e) {
    if (!layout) return null;
    const { x, y } = pontoSvg(e);
    const sis = layout.sistemas.find((s) => y >= s.y0 && y < s.y1 + 10);
    if (!sis) return { vazio: true, x, y };
    const pt = sis.pautas.reduce((a, b) => (Math.abs(y - (b.top + PAUTA_H / 2)) < Math.abs(y - (a.top + PAUTA_H / 2)) ? b : a));
    const s = Math.round(pt.topo - (y - pt.top) / (SP / 2));
    if (x < MARGEM + NOME_W) return { cabecalho: true, p: pt.p, sis, pt, x, y };
    const md = sis.comps.find((q) => x >= q.x0 && x < q.x1) || (x >= sis.comps[sis.comps.length - 1].x1 ? null : sis.comps[0]);
    if (!md) return { vazio: true, p: pt.p, x, y };
    const itens = md.porPauta[pt.p];
    let perto = null, dist = 1e9;
    for (const it of itens) {
        if (it.fill || it.x == null) continue;
        const d = Math.abs(it.x - x);
        if (d < dist) { dist = d; perto = it; }
    }
    const res = { p: pt.p, m: md.m, s, x, y, sis, pt, md };
    if (perto && dist <= RX + 5) {
        res.evento = perto;
        if (perto.ev.n) {
            const k = perto.ev.n.findIndex((n) => Math.abs(n.s - s) <= 1);
            if (k >= 0) res.nota = k;
        }
    }
    res.indice = itens.filter((it) => !it.fill && it.x != null && it.x < x).length;
    return res;
}

/* ---------- ficha de nota ---------- */
export function infoNota(p, m, i, k = 0) {
    const ev = comp.pautas[p].cps[m]?.[i];
    if (!ev) return null;
    const inst = instDe(p);
    const durTxt = DURACOES[ev.d].nome + (ev.p ? ' pontuada' : '') + ' — ' + (T.ticksEv(ev) / 480).toLocaleString('pt-BR') + ' tempo(s) de semínima';
    const din = dinamicaVigente(p, m, i);
    if (ev.r) return { titulo: 'Pausa: ' + DURACOES[ev.d].nome.toLowerCase() + (ev.p ? ' pontuada' : ''), subtitulo: `${comp.pautas[p].nome} · compasso ${m + 1}`, linhas: [['Duração', durTxt]] };
    const n = ev.n[k ?? 0] || ev.n[0];
    if (inst.perc) {
        const pc = PECAS[T.pecaDoPasso(n.s)];
        return { titulo: pc.nome, subtitulo: `${comp.pautas[p].nome} · compasso ${m + 1}`, linhas: [['Duração', durTxt], ['Dinâmica', din ? `${din} (${DINAMICAS[din].nome})` : '—'], ['Nota MIDI (GM)', String(pc.gm)]] };
    }
    const som = T.midiDe(n) + inst.transp;
    const altSom = inst.transp ? T.soletrarMidi(som, comp.fifths) : n;
    const g = T.grauNaTonalidade(altSom, comp.fifths, comp.modo);
    const linhas = [
        ['Nota escrita', T.nomeDuplo(n)],
    ];
    if (inst.transp) linhas.push(['Som real', T.nomeDuplo(altSom) + ` (${T.textoTransposicao(inst).toLowerCase()})`]);
    linhas.push(
        ['Frequência', T.hz(som) + ' (A4 = 440 Hz)'],
        ['MIDI', String(som)],
        ['Duração', durTxt],
        ['Tonalidade', T.nomeTonalidade(comp.fifths, comp.modo)],
        ['Grau', `${g.grau} — ${g.nome}${g.naEscala ? '' : ' (alterado / fora da escala)'}`],
        ['Intervalo da tônica', g.intervalo],
    );
    if (ev.n.length > 1) linhas.push(['Acorde', ev.n.map((q) => T.nomeAltura(q)).join(' · ')]);
    if (din) linhas.push(['Dinâmica', `${din} (${DINAMICAS[din].nome})`]);
    if (ev.txt) linhas.push(['Letra', ev.txt]);
    if (som < inst.min || som > inst.max) linhas.push(['Atenção', 'Fora da extensão: ' + T.textoExtensao(inst)]);
    const det = n.det || ev.det;
    if (det) {
        if (det.nome) linhas.push(['Nome', det.nome]);
        for (const c of det.campos || []) linhas.push([c.chave, c.valor]);
    }
    return { titulo: T.nomeDuplo(n), subtitulo: `${comp.pautas[p].nome} · compasso ${m + 1}${det?.subtitulo ? ' · ' + det.subtitulo : ''}`, linhas, texto: det?.nota || '' };
}
function dinamicaVigente(p, m, i) {
    for (let mm = m; mm >= 0; mm--) {
        const l = comp.pautas[p].cps[mm];
        for (let k = (mm === m ? i : l.length - 1); k >= 0; k--) if (l[k]?.din) return l[k].din;
    }
    return null;
}

/* ======================= eventos do ponteiro ======================= */
function aoClicar(e) {
    if (e.button !== 0) return;
    recemInserido = false;
    e.preventDefault(); // o nó clicado é recriado no redesenho: o foco fica no contêiner
    raiz.focus({ preventScroll: true });
    fecharFicha();
    const r = acertar(e);
    if (!r || r.vazio) { if (limparMulti()) desenhar(); return; }
    if (!r.cabecalho && e.altKey && r.evento) { selComp = null; alternarMulti(r.p, r.m, r.evento.i); return; }
    if (!r.cabecalho && e.shiftKey && !r.evento) {
        // Shift+arrastar em área vazia: retângulo de seleção (sem arrastar, insere como antes)
        caixa = { x0: r.x, y0: r.y, x1: r.x, y1: r.y, cx: e.clientX, cy: e.clientY, ativo: false, r, somar: multi.length > 0 };
        return;
    }
    if (r.cabecalho) { sel = { p: r.p, c: sel.c, i: -1, k: null }; selComp = null; multi = []; desenhar(); O.aoSelecionarPauta?.(r.p); mostrarFichaPauta(r.p, e.clientX, e.clientY); return; }
    if (e.ctrlKey || e.metaKey) {
        // seleção de compassos (Ctrl+clique; Ctrl+Shift+clique estende)
        if (e.shiftKey && selComp && selComp.p === r.p) selComp = { p: r.p, ini: Math.min(selComp.ini, r.m), fim: Math.max(selComp.fim, r.m) };
        else selComp = { p: r.p, ini: r.m, fim: r.m };
        sel = { p: r.p, c: r.m, i: -1, k: null };
        desenhar(); O.aoSelecionarPauta?.(r.p);
        return;
    }
    selComp = null;
    const arrastarGrupo = r.evento && multi.length > 1 && naMulti(r.p, r.m, r.evento.i);
    if (!arrastarGrupo) multi = [];
    if (r.evento) {
        const it = r.evento;
        if (!leitura && (e.shiftKey || modoAcorde) && !it.ev.r) {
            sel = { p: r.p, c: r.m, i: it.i, k: null };
            adicionarAoAcorde(r.s);
            return;
        }
        sel = { p: r.p, c: r.m, i: it.i, k: r.nota ?? null };
        desenhar();
        O.aoSelecionarPauta?.(r.p);
        tocarEvento(r.p, it.ev, r.nota ?? null);
        // arrastar a nota: para cima/baixo muda a altura; para o lado, muda de lugar (até em outro compasso)
        if (!leitura) arrasto = { p: r.p, m: r.m, i: it.i, k: r.nota ?? null, s0: r.s, x0: e.clientX, y0: e.clientY, ativo: false, grupo: arrastarGrupo };
        const info = infoNota(r.p, r.m, it.i, r.nota ?? 0);
        if (info && (r.nota != null || it.ev.r)) mostrarFicha(e.clientX, e.clientY, info);
        return;
    }
    if (leitura) { sel = { p: r.p, c: r.m, i: r.indice - 1, k: null }; desenhar(); return; }
    // inserir na posição do clique
    sel = { p: r.p, c: r.m, i: r.indice - 1, k: null };
    O.aoSelecionarPauta?.(r.p);
    inserirNota(r.s, modoPausa);
}
function desenharCaixa() {
    const g = svg.querySelector('#mus-fantasma');
    if (!g) return;
    if (!caixa?.ativo) { g.innerHTML = ''; return; }
    const x = Math.min(caixa.x0, caixa.x1), y = Math.min(caixa.y0, caixa.y1);
    g.innerHTML = `<rect x="${x}" y="${y}" width="${Math.abs(caixa.x1 - caixa.x0)}" height="${Math.abs(caixa.y1 - caixa.y0)}" fill="rgba(37,99,235,.08)" stroke="${SELEC}" stroke-dasharray="4 3"/>`;
}
function aoArrastar(e) {
    if (!arrasto) return;
    if (!arrasto.ativo && Math.hypot(e.clientX - arrasto.x0, e.clientY - arrasto.y0) < 6) return;
    arrasto.ativo = true;
    raiz.classList.add('mp-arrastando');
}
function aoSoltar(e) {
    if (caixa) {
        const c = caixa;
        caixa = null;
        if (c.ativo) { desenharCaixa(); return selecionarCaixa(c.x0, c.y0, c.x1, c.y1, c.somar); }
        // Shift+clique sem arrastar: insere a nota como antes
        if (leitura) return;
        multi = [];
        sel = { p: c.r.p, c: c.r.m, i: c.r.indice - 1, k: null };
        O.aoSelecionarPauta?.(c.r.p);
        return inserirNota(c.r.s, modoPausa);
    }
    const a = arrasto;
    arrasto = null;
    raiz.classList.remove('mp-arrastando');
    if (!a || !a.ativo) return;
    fecharFicha();
    const r = acertar(e);
    if (!r || r.vazio || r.cabecalho) return;
    if (r.p !== a.p) return aviso('Para levar a nota a outro instrumento, use copiar (Ctrl+C) e colar (Ctrl+V).');
    const dS = r.s - a.s0;
    if (a.grupo) {
        if (dS) passosMulti(dS);
        else aviso('Para levar várias notas para o lado, use Alt+← / Alt+→ (ou Ctrl+X e Ctrl+V).');
        return;
    }
    const mesmoLugar = r.m === a.m && (r.evento ? r.evento.i === a.i : (r.indice === a.i || r.indice === a.i + 1));
    if (mesmoLugar) { if (dS) moverEvento(a.p, a.m, a.i, a.m, a.i, dS, a.k); return; }
    const destino = r.evento ? r.evento.i + (r.x > r.evento.x ? 1 : 0) : r.indice;
    moverEvento(a.p, a.m, a.i, r.m, destino, dS, a.k);
}
function aoMover(e) {
    if (caixa) {
        if (!caixa.ativo && Math.hypot(e.clientX - caixa.cx, e.clientY - caixa.cy) < 6) return;
        caixa.ativo = true;
        const { x, y } = pontoSvg(e);
        caixa.x1 = x; caixa.y1 = y;
        return desenharCaixa();
    }
    if (arrasto) return aoArrastar(e);
    const g = svg.querySelector('#mus-fantasma');
    if (!g) return;
    if (leitura) { g.innerHTML = ''; return; }
    const r = acertar(e);
    if (!r || r.vazio || r.cabecalho || modoPausa) { g.innerHTML = ''; raiz.title = ''; return; }
    const pt = r.pt;
    const x = r.evento ? r.evento.x : r.x;
    let s = r.s;
    const inst = instDe(r.p);
    if (inst.perc) s = PECAS[T.pecaDoPasso(s)].s;
    const y = yPasso(pt, s);
    let linhas = '';
    for (let q = pt.topo + 2; q <= s; q += 2) linhas += `<line x1="${x - RX * 1.6}" y1="${yPasso(pt, q)}" x2="${x + RX * 1.6}" y2="${yPasso(pt, q)}" stroke="${FANTASMA}"/>`;
    for (let q = pt.topo - 10; q >= s; q -= 2) linhas += `<line x1="${x - RX * 1.6}" y1="${yPasso(pt, q)}" x2="${x + RX * 1.6}" y2="${yPasso(pt, q)}" stroke="${FANTASMA}"/>`;
    const a = inst.perc ? 0 : alteracaoNoPonto(r.p, r.m, r.evento ? r.evento.i : r.indice, s);
    const nome = inst.perc ? PECAS[T.pecaDoPasso(s)].nome : T.nomeAltura({ s, a });
    g.innerHTML = linhas + gCabeca(dur, x, y, FANTASMA) + `<text x="${x + 10}" y="${y - 8}" font-size="10" font-family="monospace" fill="#2563eb">${esc(nome)}${r.evento && (e.shiftKey || modoAcorde) ? ' +acorde' : ''}</text>`;
}

/* ======================= menus de contexto ======================= */
function itensDuracao(acao) {
    return ORDEM_DUR.flatMap((d) => [
        { rotulo: DURACOES[d].nome, atalho: DURACOES[d].tecla, acao: () => acao(d, 0) },
        ...(d !== 's' ? [{ rotulo: DURACOES[d].nome + ' pontuada', acao: () => acao(d, 1) }] : []),
    ]);
}
function menuNota(r) {
    recemInserido = false;
    const it = r.evento;
    sel = { p: r.p, c: r.m, i: it.i, k: r.nota ?? null };
    desenhar();
    const ev = it.ev;
    const ver = { rotulo: 'Ver ficha', acao: () => { const info = infoNota(r.p, r.m, it.i, r.nota ?? 0); if (info) mostrarFicha(r.cx, r.cy, info); } };
    const ouvir = { rotulo: 'Ouvir', acao: () => tocarEvento(r.p, ev) };
    const daqui = { rotulo: 'Tocar daqui', acao: () => O.tocarDe?.(r.m) };
    if (leitura) return [{ titulo: ev.r ? 'Pausa' : T.nomeAltura(ev.n[r.nota ?? 0]) }, ver, ouvir, daqui];
    const alvoNota = ev.n ? ev.n[r.nota ?? 0] : null;
    const itens = [{ titulo: ev.r ? 'Pausa' : (ev.n.length > 1 ? 'Acorde · ' : '') + T.nomeAltura(alvoNota) }, ver,
        { rotulo: 'Duração', itens: itensDuracao((d, pt) => mudarDuracao(d, pt)) }];
    if (!ev.r) {
        if (!instDe(r.p).perc) itens.push({ rotulo: 'Acidente', itens: [[1, '♯ Sustenido', '+'], [-1, '♭ Bemol', '-'], [0, '♮ Bequadro', '='], [2, '𝄪 Dobrado sustenido'], [-2, '𝄫 Dobrado bemol']].map(([a, rot, at]) => ({ rotulo: rot, atalho: at, acao: () => acidente(a) })) });
        itens.push({ rotulo: ev.lig ? 'Desligar da próxima' : 'Ligar à próxima', atalho: 'L', acao: alternarLigadura });
        itens.push({ rotulo: 'Transpor', itens: [
            { rotulo: '+1 semitom', atalho: '↑', acao: () => moverAltura(1) }, { rotulo: '−1 semitom', atalho: '↓', acao: () => moverAltura(-1) },
            { rotulo: '+1 oitava', atalho: 'Ctrl+↑', acao: () => moverAltura(12) }, { rotulo: '−1 oitava', atalho: 'Ctrl+↓', acao: () => moverAltura(-12) }] });
        if (!instDe(r.p).perc) itens.push({ rotulo: 'Acrescentar ao acorde', itens: [[2, '3ª acima'], [4, '5ª acima'], [7, '8ª acima'], [-2, '3ª abaixo']].map(([d, rot]) => ({ rotulo: rot, acao: () => adicionarAoAcorde(d > 0 ? ev.n[ev.n.length - 1].s + d : ev.n[0].s + d) })) });
    }
    itens.push({ rotulo: 'Dinâmica', itens: [...Object.entries(DINAMICAS).map(([k, v]) => ({ rotulo: `${k} — ${v.nome}`, acao: () => definirDinamica(k) })), '-', { rotulo: 'Sem dinâmica', acao: () => definirDinamica(null) }] });
    if (!ev.r) itens.push({ rotulo: 'Letra / legenda…', atalho: 'Y', acao: editarLetra });
    itens.push({ rotulo: 'Colorir', itens: [...PALETA.slice(1, 10).map((c) => ({ rotulo: c, cor: c, acao: () => colorirNota(ev, alvoNota, c) })), { rotulo: 'Outra cor…', acao: async () => { const c = await pedirCor(alvoNota?.cor || ev.cor || '#2563eb'); if (c) colorirNota(ev, alvoNota, c); } }, { rotulo: 'Cor padrão', acao: () => colorirNota(ev, alvoNota, null) }] });
    itens.push({ rotulo: 'Detalhar (anotação)…', acao: () => detalharNota(ev, alvoNota) });
    itens.push(ouvir, daqui, '-');
    if (ev.n && ev.n.length > 1 && r.nota != null) itens.push({ rotulo: 'Excluir só esta nota', perigo: true, acao: () => { sel.k = r.nota; excluirSelecionado(); } });
    itens.push({ rotulo: 'Excluir', atalho: 'Del', perigo: true, acao: () => { sel.k = null; excluirSelecionado(); } });
    return itens;
}
function colorirNota(ev, n, c) {
    antes();
    const alvo = n || ev;
    if (c) alvo.cor = c; else { delete alvo.cor; delete ev.cor; }
    mudou();
}
async function detalharNota(ev, n) {
    const alvo = n || ev;
    const d = alvo.det || {};
    const r = await pedirDetalhes({ titulo: 'Anotação da nota', nome: d.nome, subtitulo: d.subtitulo, nota: d.nota, campos: d.campos || [] });
    if (!r) return;
    antes();
    if (r.nome || r.subtitulo || r.nota || r.campos.length) alvo.det = r; else delete alvo.det;
    mudou();
}
function menuPauta(r) {
    const p = r.p;
    const pt = comp.pautas[p];
    const itens = [{ titulo: pt.nome }, { rotulo: 'Ver ficha do instrumento', acao: () => mostrarFichaPauta(p, r.cx, r.cy) }];
    if (!leitura) {
        itens.push(
            { rotulo: 'Renomear…', acao: async () => { const t = await pedirTexto({ titulo: 'Nome da pauta', valor: pt.nome, max: 60 }); if (t) alterarPauta(p, { nome: t }); } },
            { rotulo: 'Trocar instrumento', itens: Object.entries(INSTRUMENTOS).map(([id, I]) => ({ rotulo: I.nome + (id === pt.inst ? '  ✓' : ''), acao: () => trocarInstrumento(p, id) })) },
            { rotulo: 'Clave', itens: Object.entries(CLAVES).filter(([id]) => (id === 'perc') === !!instDe(p).perc).map(([id, c]) => ({ rotulo: c.nome + (claveDe(p) === id ? '  ✓' : ''), acao: () => alterarPauta(p, { clave: id }) })) },
        );
    }
    itens.push(
        { rotulo: 'Volume', itens: [100, 80, 60, 40, 20].map((v) => ({ rotulo: v + '%' + (Math.round(pt.vol * 100) === v ? '  ✓' : ''), acao: () => alterarPauta(p, { vol: v / 100, semHistorico: true }) })) },
        { rotulo: pt.mudo ? 'Tirar o mudo' : 'Mudo', acao: () => alterarPauta(p, { mudo: !pt.mudo, semHistorico: true }) },
        { rotulo: pt.solo ? 'Tirar o solo' : 'Solo', acao: () => alterarPauta(p, { solo: !pt.solo, semHistorico: true }) },
    );
    if (!leitura) {
        itens.push(
            { rotulo: 'Transpor pauta', itens: [[1, '+1 semitom'], [-1, '−1 semitom'], [2, '+1 tom'], [-2, '−1 tom'], [12, '+1 oitava'], [-12, '−1 oitava']].map(([s, rot]) => ({ rotulo: rot, acao: () => transporPauta(p, s) })) },
            { rotulo: 'Colorir', itens: [...PALETA.slice(1, 10).map((c) => ({ rotulo: c, cor: c, acao: () => alterarPauta(p, { cor: c }) })), { rotulo: 'Cor padrão', acao: () => { antes(); delete pt.cor; mudou(); } }] },
            { rotulo: 'Detalhar…', acao: async () => { const d = pt.det || {}; const x = await pedirDetalhes({ titulo: pt.nome, nome: d.nome, subtitulo: d.subtitulo, nota: d.nota, campos: d.campos || [] }); if (x) alterarPauta(p, { det: x }); } },
            { rotulo: 'Duplicar pauta', acao: () => duplicarPauta(p) },
            { rotulo: 'Excluir pauta', perigo: true, acao: () => excluirPauta(p) },
        );
    }
    return itens;
}
function menuCompasso(r) {
    const itens = [{ titulo: `Compasso ${r.m + 1}` },
        { rotulo: 'Tocar daqui', acao: () => O.tocarDe?.(r.m) },
        { rotulo: 'Repetir este compasso (loop)', acao: () => O.definirLoop?.(r.m, selComp && selComp.p === r.p ? selComp.fim : r.m) },
        { rotulo: 'Copiar compasso', atalho: 'Ctrl+C', acao: () => { if (!selComp || selComp.p !== r.p || r.m < selComp.ini || r.m > selComp.fim) selComp = { p: r.p, ini: r.m, fim: r.m }; copiar(true); desenhar(); } }];
    if (!leitura) itens.push(
        { rotulo: 'Colar aqui', atalho: 'Ctrl+V', desativado: !clip, acao: () => colar(r.p, r.m) },
        { rotulo: 'Inserir compasso antes', acao: () => adicionarCompasso(r.m - 1) },
        { rotulo: 'Inserir compasso depois', acao: () => adicionarCompasso(r.m) },
        { rotulo: 'Limpar compasso (só esta pauta)', acao: () => { antes(); comp.pautas[r.p].cps[r.m] = []; corrigirSel(); mudou(); } },
        { rotulo: 'Excluir compasso (todas as pautas)', perigo: true, acao: () => excluirCompasso(r.m) },
    );
    return itens;
}
export function itensAdicionarInstrumento() {
    return Object.entries(INSTRUMENTOS).map(([id, I]) => ({ rotulo: I.nome, acao: () => adicionarPauta(id) }));
}
function menuVazio(r) {
    const itens = [];
    if (!leitura) itens.push({ rotulo: 'Adicionar instrumento', itens: itensAdicionarInstrumento() }, { rotulo: 'Adicionar compasso', acao: () => adicionarCompasso() }, { rotulo: 'Colar', desativado: !clip, acao: () => colar(sel.p, sel.c) });
    itens.push({ rotulo: 'Tocar do início', acao: () => O.tocarDe?.(0) }, { rotulo: 'Tocar daqui (compasso selecionado)', acao: () => O.tocarDe?.(sel.c) });
    if (!leitura) itens.push('-', { rotulo: 'Desfazer', atalho: 'Ctrl+Z', acao: desfazer }, { rotulo: 'Refazer', atalho: 'Ctrl+Y', acao: refazer });
    return itens;
}
function mostrarFichaPauta(p, x, y) {
    const pt = comp.pautas[p];
    const I = instDe(p);
    const linhas = [['Família', I.familia], ['Clave', T.nomeClaveInstrumento(I)], ['Extensão', T.textoExtensao(I)], ['Transposição', T.textoTransposicao(I)], ['Afinação', I.afinacao],
        ['Mixer', `volume ${Math.round(pt.vol * 100)}% · pan ${pt.pan > 0 ? 'D ' : pt.pan < 0 ? 'E ' : ''}${Math.round(Math.abs(pt.pan) * 100)}%${pt.mudo ? ' · mudo' : ''}${pt.solo ? ' · solo' : ''}`]];
    for (const c of pt.det?.campos || []) linhas.push([c.chave, c.valor]);
    mostrarFicha(x, y, { titulo: pt.nome, subtitulo: I.nome + (pt.det?.subtitulo ? ' · ' + pt.det.subtitulo : ''), linhas, texto: (I.som || '') + (pt.det?.nota ? '\n' + pt.det.nota : '') });
}

/* ======================= teclado ======================= */
function letraParaPasso(l) {
    const p = sel.p;
    const ev = evSel();
    let ref = ev && ev.n ? ev.n[0].s : null;
    if (ref == null) {
        // última nota antes do cursor nesta pauta
        outer: for (let m = sel.c; m >= 0; m--) {
            const lst = comp.pautas[p].cps[m];
            for (let k = (m === sel.c ? sel.i : lst.length - 1); k >= 0; k--) if (lst[k]?.n) { ref = lst[k].n[0].s; break outer; }
        }
    }
    if (ref == null) ref = CLAVES[claveDe(p)].topo - 4;
    let melhor = null;
    for (let o = Math.floor(ref / 7) - 1; o <= Math.floor(ref / 7) + 1; o++) {
        const s = o * 7 + l;
        if (melhor == null || Math.abs(s - ref) < Math.abs(melhor - ref)) melhor = s;
    }
    return melhor;
}
function aoTeclar(e) {
    if (e.target.closest?.('input, select, textarea')) return;
    const k = e.key;
    const ctrl = e.ctrlKey || e.metaKey;
    const parar = () => { e.preventDefault(); e.stopPropagation(); };
    if (ctrl && k.toLowerCase() === 'z') { parar(); return e.shiftKey ? refazer() : desfazer(); }
    if (ctrl && k.toLowerCase() === 'a') { parar(); return selecionarTudo(); }
    if (multi.length > 1) {
        if (ctrl && k.toLowerCase() === 'c') { parar(); return copiarMulti(); }
        if (ctrl && k.toLowerCase() === 'x') { parar(); return copiarMulti(true); }
        if (ctrl && (k === 'ArrowUp' || k === 'ArrowDown')) { parar(); return transporMulti(k === 'ArrowUp' ? 12 : -12); }
        if (!ctrl && !e.altKey && (k === 'ArrowUp' || k === 'ArrowDown')) { parar(); return transporMulti(k === 'ArrowUp' ? 1 : -1); }
        if (e.altKey && (k === 'ArrowLeft' || k === 'ArrowRight')) { parar(); return moverMultiLado(k === 'ArrowLeft' ? -1 : 1); }
        if (k === 'Delete' || k === 'Backspace') { parar(); return excluirMulti(); }
        if (k === '+' || k === '#') { parar(); return acidenteMulti(1); }
        if (k === '-') { parar(); return acidenteMulti(-1); }
        if (k === '=') { parar(); return acidenteMulti(0); }
        if (k === 'Escape') { multi = []; desenhar(); return; }
    }
    if (ctrl && k.toLowerCase() === 'x') { parar(); copiar(); if (ultimoClip === 'nota') excluirSelecionado(); return; }
    if (ctrl && k.toLowerCase() === 'v' && ultimoClip === 'grupo') { parar(); return colarGrupo(); }
    if (e.altKey && !ctrl && /^(Digit|Numpad)[1-8]$/.test(e.code)) { parar(); return notaPorIntervalo(+e.code.slice(-1)); }
    if (ctrl && k.toLowerCase() === 'y') { parar(); return refazer(); }
    if (ctrl && k.toLowerCase() === 'c') { parar(); return copiar(); }
    if (ctrl && k.toLowerCase() === 'v') { parar(); return colar(); }
    if (ctrl && k === 'ArrowUp') { parar(); return moverAltura(12); }
    if (ctrl && k === 'ArrowDown') { parar(); return moverAltura(-12); }
    if (ctrl) return;
    if (e.altKey && (k === 'ArrowUp' || k === 'ArrowDown')) { parar(); return trocarPautaSel(k === 'ArrowUp' ? -1 : 1); }
    if (e.altKey && (k === 'ArrowLeft' || k === 'ArrowRight')) { parar(); return moverNotaLado(k === 'ArrowLeft' ? -1 : 1); }
    if (k === ' ') { parar(); return O.alternarReproducao?.(); }
    if (k === 'ArrowLeft') { parar(); return mover(-1); }
    if (k === 'ArrowRight') { parar(); return mover(1); }
    if (k === 'ArrowUp') { parar(); return moverAltura(1); }
    if (k === 'ArrowDown') { parar(); return moverAltura(-1); }
    if (k === 'Escape') { selComp = null; multi = []; sel.k = null; modoAcorde = false; desenhar(); return; }
    if (leitura) return;
    if (instDe(sel.p).perc && k.length === 1) {
        const peca = Object.entries(PECAS).find(([, q]) => q.tecla === k.toLowerCase())?.[0];
        if (peca) { parar(); return e.shiftKey ? adicionarAoAcorde(PECAS[peca].s) : inserirNota(PECAS[peca].s); }
    }
    const L = k.toUpperCase();
    const li = T.LETRAS.indexOf(L);
    if (li >= 0 && k.length === 1) {
        parar();
        const s = letraParaPasso(li);
        if (e.shiftKey) {
            const ev = evSel();
            if (ev && ev.n) { let s2 = ev.n[ev.n.length - 1].s + 1; while (((s2 % 7) + 7) % 7 !== li) s2++; return adicionarAoAcorde(s2); }
        }
        return inserirNota(s);
    }
    const d = ORDEM_DUR.find((q) => DURACOES[q].tecla === k);
    if (d) { parar(); return mudarDuracao(d, 0); }
    if (k === '.') { parar(); return mudarDuracao(dur, ponto ? 0 : 1); }
    if (k === '0' || k.toLowerCase() === 'r') { parar(); return inserirNota(0, true); }
    if (k === '+' || k === '#') { parar(); return acidente(1); }
    if (k === '-') { parar(); return acidente(-1); }
    if (k === '=') { parar(); return acidente(0); }
    if (k.toLowerCase() === 'l') { parar(); return alternarLigadura(); }
    if (k.toLowerCase() === 'y') { parar(); return editarLetra(); }
    if (k === 'Delete' || k === 'Backspace') { parar(); return excluirSelecionado(); }
}

/* ======================= paleta ======================= */
function montarPaleta() {
    const b = (attrs, html, titulo) => `<button type="button" class="mp-b" ${attrs} title="${esc(titulo)}">${html}</button>`;
    const dinOps = Object.entries(DINAMICAS).map(([k, v]) => `<option value="${k}">${k} · ${v.nome}</option>`).join('');
    paletaEl.innerHTML = `
        <div class="mp-g mp-edicao">${ORDEM_DUR.map((d) => b(`data-dur="${d}"`, iconeFigura(d), `${DURACOES[d].nome} (${DURACOES[d].tecla})`)).join('')}
            ${b('data-ponto', '<span class="mp-t">•</span>', 'Ponto de aumento (.) — soma metade da duração')}
            ${b('data-pausa', iconeFigura('q', true), 'Modo pausa: clicar insere pausa (0 ou R insere uma pausa)')}</div>
        <div class="mp-g mp-edicao">${b('data-ac="1"', '<span class="mp-t">♯</span>', 'Sustenido (+)')}${b('data-ac="-1"', '<span class="mp-t">♭</span>', 'Bemol (-)')}${b('data-ac="0"', '<span class="mp-t">♮</span>', 'Bequadro (=)')}
            ${b('data-lig', '<span class="mp-t">‿</span>', 'Ligadura com a próxima nota (L)')}${b('data-acorde', '<span class="mp-t mp-p">acorde</span>', 'Modo acorde: clicar sobre uma nota acrescenta outra na mesma posição (ou Shift+clique)')}
            <select data-din title="Dinâmica da nota selecionada"><option value="">dinâmica</option>${dinOps}<option value="-">remover</option></select>
            ${b('data-letra', '<span class="mp-t mp-p">letra</span>', 'Letra/legenda da nota (Y)')}</div>
        <div class="mp-g mp-edicao">${b('data-desfazer', '<span class="mp-t">↶</span>', 'Desfazer (Ctrl+Z)')}${b('data-refazer', '<span class="mp-t">↷</span>', 'Refazer (Ctrl+Y)')}
            ${b('data-copiar', '<span class="mp-t mp-p">copiar</span>', 'Copiar a nota selecionada ou o(s) compasso(s) (Ctrl+C; Ctrl+clique seleciona compassos)')}${b('data-colar', '<span class="mp-t mp-p">colar</span>', 'Colar depois da seleção (Ctrl+V)')}
            ${b('data-mais-comp', '<span class="mp-t mp-p">+ compasso</span>', 'Adicionar compasso no fim')}</div>
        <div class="mp-g">${b('data-zoom="-1"', '<span class="mp-t">−</span>', 'Diminuir')}<span class="mp-zoom mono">100%</span>${b('data-zoom="1"', '<span class="mp-t">+</span>', 'Aumentar')}</div>`;
    paletaEl.addEventListener('click', (e) => {
        const t = e.target.closest('button');
        if (!t) return;
        if (t.dataset.dur) mudarDuracao(t.dataset.dur, ponto && t.dataset.dur !== 's' ? 1 : 0);
        else if ('ponto' in t.dataset) mudarDuracao(dur, ponto ? 0 : 1);
        else if ('pausa' in t.dataset) { modoPausa = !modoPausa; atualizarPaleta(); }
        else if (t.dataset.ac) acidente(+t.dataset.ac);
        else if ('lig' in t.dataset) alternarLigadura();
        else if ('acorde' in t.dataset) { modoAcorde = !modoAcorde; atualizarPaleta(); }
        else if ('letra' in t.dataset) editarLetra();
        else if ('desfazer' in t.dataset) desfazer();
        else if ('refazer' in t.dataset) refazer();
        else if ('copiar' in t.dataset) copiar();
        else if ('colar' in t.dataset) colar();
        else if ('maisComp' in t.dataset) adicionarCompasso();
        else if (t.dataset.zoom) definirZoom(zoom + 0.15 * +t.dataset.zoom);
        raiz.focus({ preventScroll: true });
    });
    paletaEl.querySelector('[data-din]').addEventListener('change', (e) => {
        const v = e.target.value;
        if (v) definirDinamica(v === '-' ? null : v);
        e.target.value = '';
        raiz.focus({ preventScroll: true });
    });
}
function atualizarPaleta() {
    if (!paletaEl) return;
    paletaEl.querySelectorAll('[data-dur]').forEach((b) => b.classList.toggle('ativo', b.dataset.dur === dur));
    paletaEl.querySelector('[data-ponto]')?.classList.toggle('ativo', !!ponto);
    paletaEl.querySelector('[data-pausa]')?.classList.toggle('ativo', modoPausa);
    paletaEl.querySelector('[data-acorde]')?.classList.toggle('ativo', modoAcorde);
    const ev = evSel();
    paletaEl.querySelector('[data-lig]')?.classList.toggle('ativo', !!ev?.lig);
    const z = paletaEl.querySelector('.mp-zoom');
    if (z) z.textContent = Math.round(zoom * 100) + '%';
}
function definirZoom(z) {
    zoom = Math.max(0.6, Math.min(2, Math.round(z * 100) / 100));
    desenhar();
}
export const duracaoAtual = () => ({ d: dur, p: ponto });

/* ======================= início ======================= */
export function iniciarPartitura(opcoes) {
    O = opcoes;
    leitura = !!opcoes.somenteLeitura;
    raiz = opcoes.elemento;
    paletaEl = opcoes.paleta;
    raiz.tabIndex = 0;
    rolagem = raiz;
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'mus-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Partitura');
    raiz.appendChild(svg);
    comp = composicaoPadrao();
    if (paletaEl) { montarPaleta(); if (leitura) paletaEl.querySelectorAll('.mp-edicao').forEach((g) => { g.hidden = true; }); }
    svg.addEventListener('pointerdown', aoClicar);
    window.addEventListener('pointerup', aoSoltar);
    window.addEventListener('pointercancel', () => { arrasto = null; caixa = null; raiz.classList.remove('mp-arrastando'); });
    svg.addEventListener('pointermove', aoMover);
    svg.addEventListener('pointerleave', () => { const g = svg.querySelector('#mus-fantasma'); if (g) g.innerHTML = ''; });
    raiz.addEventListener('keydown', aoTeclar);
    raiz.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); definirZoom(zoom * Math.exp(-e.deltaY * 0.0015)); } }, { passive: false });
    menuContexto(raiz, (e) => {
        const r = acertar(e);
        if (!r) return [];
        r.cx = e.clientX; r.cy = e.clientY;
        if (r.vazio) return menuVazio(r);
        if (r.cabecalho) return menuPauta(r);
        if (r.evento) return menuNota(r);
        sel = { p: r.p, c: r.m, i: r.indice - 1, k: null };
        desenhar();
        return [...menuCompasso(r), '-', { titulo: comp.pautas[r.p].nome }, ...menuPauta(r).slice(1), '-', ...menuVazio(r)];
    });
    let larg = 0;
    new ResizeObserver(() => { if (Math.abs(raiz.clientWidth - larg) > 8) { larg = raiz.clientWidth; desenhar(); } }).observe(raiz);
    desenhar();
}

/* ======================= utilidades para o laboratório ======================= */
/** Pauta pequena com uma nota (para o painel dos instrumentos 3D). */
export function svgNotaUnica(instId, { midi = null, peca = null }) {
    const I = INSTRUMENTOS[instId] || INSTRUMENTOS.piano;
    const cl = I.clave;
    const pt = { top: 34, topo: CLAVES[cl].topo };
    let n;
    if (I.perc) n = { s: PECAS[peca || 'caixa'].s, a: 0 };
    else n = T.soletrarMidi(midi - I.transp, 0);
    const x = 80;
    const h = [];
    for (let l = 0; l < 5; l++) h.push(`<line x1="4" y1="${pt.top + l * SP}" x2="126" y2="${pt.top + l * SP}" stroke="#555" stroke-width="0.9"/>`);
    h.push(gClave(cl, 8, pt.top, TINTA, cl === 'sol' ? I.clave8 || 0 : 0));
    const y = yPasso(pt, n.s);
    for (let s = pt.topo + 2; s <= n.s; s += 2) h.push(`<line x1="${x - 11}" y1="${yPasso(pt, s)}" x2="${x + 11}" y2="${yPasso(pt, s)}" stroke="#444"/>`);
    for (let s = pt.topo - 10; s >= n.s; s -= 2) h.push(`<line x1="${x - 11}" y1="${yPasso(pt, s)}" x2="${x + 11}" y2="${yPasso(pt, s)}" stroke="#444"/>`);
    const xis = I.perc && PECAS[peca]?.x;
    h.push(gCabeca('q', x, y, '#2563eb', xis));
    if (!I.perc && n.a) h.push(gAcidente(n.a, x - RX - SP, y, '#2563eb'));
    const cima = n.s < pt.topo - 4 || I.perc;
    h.push(`<line x1="${cima ? x + RX - 0.7 : x - RX + 0.7}" y1="${y}" x2="${cima ? x + RX - 0.7 : x - RX + 0.7}" y2="${cima ? Math.min(y - 3.5 * SP, pt.top + 2 * SP) : Math.max(y + 3.5 * SP, pt.top + 2 * SP)}" stroke="#2563eb" stroke-width="1.2"/>`);
    return { svg: `<svg viewBox="0 0 130 104" width="130" height="104" role="img" aria-label="Nota na pauta">${h.join('')}</svg>`, escrita: n };
}
/** Escreve um compasso inteiro de uma pauta (usado pelo sequenciador). */
export function escreverCompasso(p, m, evs) {
    if (leitura) return;
    antes();
    garantirCompasso(m);
    comp.pautas[p].cps[m] = evs;
    mudou();
}
/**
 * Gravação ao vivo: escreve na pauta p, a partir do compasso m0, o que foi tocado.
 * eventos: [{ t (ticks desde o início, já quantizado), midi?, peca? }]; fim: ticks em que a gravação parou.
 * Notas no mesmo instante viram acorde; o intervalo até a próxima nota define a duração (com ligadura
 * entre compassos); os vazios viram pausas. Os compassos alcançados são substituídos (Ctrl+Z desfaz).
 */
export function escreverGravacao(p, m0, eventos, fim) {
    if (leitura || !eventos.length) return 0;
    const C = cap(), inst = instDe(p);
    const notaDe = (e) => {
        if (inst.perc) return e.peca && PECAS[e.peca] ? { s: PECAS[e.peca].s, a: 0 } : null;
        if (e.midi == null) return null;
        const r = T.soletrarMidi(e.midi - inst.transp, comp.fifths);
        return { s: r.s, a: r.a };
    };
    const grupos = [];
    for (const e of [...eventos].sort((x, y) => x.t - y.t)) {
        const n = notaDe(e);
        if (!n) continue;
        const g = grupos[grupos.length - 1];
        const fimE = e.fim != null ? Math.max(e.t + 120, e.fim) : null;
        if (g && g.t === e.t) {
            if (!g.notas.some((q) => q.s === n.s && q.a === n.a)) g.notas.push(n);
            if (fimE != null) g.fim = Math.max(g.fim ?? 0, fimE);
            if (e.leg) g.leg = true;
        } else grupos.push({ t: e.t, notas: [n], fim: fimE, leg: !!e.leg });
    }
    if (!grupos.length) return 0;
    antes();
    const segs = [];
    let cur = 0;
    grupos.forEach((g, i) => {
        if (g.t > cur) segs.push({ ini: cur, len: g.t - cur, notas: null });
        const prox = i + 1 < grupos.length ? grupos[i + 1].t : Math.max(g.t + 120, fim);
        // com o tempo em que a nota ficou apertada (g.fim), ela dura até soltar e o resto vira pausa
        const ate = g.fim != null ? Math.min(prox, g.fim) : prox;
        g.notas.sort((x, y) => x.s - y.s);
        // ligadura de expressão: nota emendada na anterior sem pausa no meio (legato)
        const leg = g.leg && i > 0 && segs.length && segs[segs.length - 1].notas && segs[segs.length - 1].ini + segs[segs.length - 1].len === g.t;
        segs.push({ ini: g.t, len: ate - g.t, notas: g.notas.slice(0, 10), leg });
        cur = ate;
    });
    const nComp = Math.max(1, Math.ceil(cur / C));
    for (let k = 0; k < nComp; k++) { garantirCompasso(m0 + k); comp.pautas[p].cps[m0 + k] = []; }
    for (const sg of segs) {
        let ini = sg.ini, resto = sg.len;
        const partes = [];
        while (resto >= 120) {
            const m = Math.floor(ini / C), cabe = Math.min(resto, C - (ini - m * C));
            for (const f of T.decompor(cabe)) {
                const ev = { d: f.d };
                if (f.p) ev.p = 1;
                if (sg.notas) ev.n = clone(sg.notas); else ev.r = 1;
                if (sg.leg && !partes.length) ev.leg = 1;
                comp.pautas[p].cps[m0 + m].push(ev);
                partes.push(ev);
            }
            ini += cabe; resto -= cabe;
        }
        if (sg.notas) partes.slice(0, -1).forEach((ev) => { ev.lig = 1; });
    }
    sel = { p, c: m0, i: -1, k: null }; multi = [];
    mudou(); rolarAte(m0);
    return nComp;
}
/** Índice da primeira pauta com o instrumento (cria se pedir). */
export function indicePauta(teste, criarInst = null) {
    const k = comp.pautas.findIndex((pt) => teste(INSTRUMENTOS[pt.inst], pt));
    if (k >= 0 || !criarInst || leitura) return k;
    adicionarPauta(criarInst);
    return comp.pautas.length - 1;
}
