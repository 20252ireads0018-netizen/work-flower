/*
 * Bancada de circuitos — Arduino Uno simulado.
 *
 * - Peça "arduino" no catálogo (categoria Microcontroladores): pinos D0–D13, A0–A5, 5V, 3V3 e GND ligáveis por fios.
 * - Modelo elétrico (MNA): saída digital = fonte de 0/5 V com ~25 Ω (equivalente de Norton); INPUT = alta impedância;
 *   INPUT_PULLUP = 35 kΩ para 5 V; PWM (analogWrite nos pinos ~3, 5, 6, 9, 10, 11) chaveia de verdade a 490/980 Hz.
 *   5V e 3V3 são fontes da placa; o GND da placa é a referência (preso ao 0 V do simulador).
 * - Linguagem: subconjunto de C/C++ do Arduino interpretado em JS (a CSP não permite eval), com geradores para delay().
 *   O tempo do sketch é o tempo simulado (millis() = t da bancada); cada instrução consome ~2 µs de "CPU".
 * - Interface: editor do sketch, monitor serial, exemplos e painel de pinos. Tudo em português.
 *
 * Instalação (eletrica.js): import { instalarArduino } from './eletrica-arduino.js'; instalarArduino({ ...api }).
 */
import { TIPOS, CATEGORIAS, si } from './eletrica-pecas.js';
import { MODELOS, Simulador } from './eletrica-sim.js';
import { MODELOS as CIRCUITOS } from './eletrica-dados.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ==================================================================================
 * Pinagem
 * ================================================================================== */

export const NPINOS = 20;                 // 0–13 digitais, 14–19 = A0–A5
const T5V = 20, T3V3 = 21, TGND1 = 22, TGND2 = 23;
const PWM = new Set([3, 5, 6, 9, 10, 11]);
const R_SAIDA = 25;                       // resistência interna de um pino de saída (Ω)
const R_PULLUP = 35000;                   // pull-up interno (Ω)
const R_5V = 0.05, R_3V3 = 0.5;
const G_GND = 1e3;
const I_MAX_PINO = 0.04;                  // 40 mA (máximo absoluto do ATmega328P)
const NOME_PINO = (k) => (k < 14 ? 'D' + k : 'A' + (k - 14));

/** Terminais em coordenadas locais (grade de 20 px). Índice = número do pino no Arduino (A0 = 14). */
const TERMS = (() => {
    const t = [];
    for (let k = 0; k < 14; k++) t.push([-120 + (13 - k) * 20, -80, 'D' + k]);
    for (let k = 0; k < 6; k++) t.push([20 + k * 20, 80, 'A' + k]);
    t.push([-100, 80, '5V'], [-120, 80, '3V3'], [-140, -80, 'GND'], [-80, 80, 'GND']);
    return t;
})();

/* ==================================================================================
 * Linguagem: léxico
 * ================================================================================== */

class ErroSketch extends Error {
    constructor(msg, linha) { super(msg); this.linha = linha; }
}
class ErroExec extends Error {}

const OPS = ['<<=', '>>=', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||', '::', '->',
    '+', '-', '*', '/', '%', '=', '<', '>', '!', '~', '&', '|', '^', '?', ':', ';', ',', '.', '(', ')', '[', ']', '{', '}'];

function lexico(fonte) {
    const toks = [];
    const macros = new Map();
    let i = 0, linha = 1;
    const n = fonte.length;
    let inicioLinha = true;
    while (i < n) {
        const ch = fonte[i];
        if (ch === '\n') { linha++; i++; inicioLinha = true; continue; }
        if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\f' || ch === '\v') { i++; continue; }
        if (ch === '/' && fonte[i + 1] === '/') { while (i < n && fonte[i] !== '\n') i++; continue; }
        if (ch === '/' && fonte[i + 1] === '*') {
            const f = fonte.indexOf('*/', i + 2);
            const fim = f < 0 ? n : f + 2;
            for (let j = i; j < fim; j++) if (fonte[j] === '\n') linha++;
            i = fim;
            continue;
        }
        if (ch === '#' && inicioLinha) {
            let j = i;
            while (j < n && fonte[j] !== '\n') {
                if (fonte[j] === '\\' && fonte[j + 1] === '\n') { j += 2; linha++; continue; }
                j++;
            }
            const dir = fonte.slice(i + 1, j).replace(/\\\n/g, ' ').replace(/\/\/.*$/, '').trim();
            const m = dir.match(/^define\s+([A-Za-z_]\w*)(\(.*?\))?\s*(.*)$/);
            if (m) {
                if (m[2]) throw new ErroSketch(`#define com parâmetros (${m[1]}) não é suportado; use uma função.`, linha);
                macros.set(m[1], lexico(m[3]).toks.filter((t) => t.t !== 'fim').map((t) => ({ ...t, l: linha })));
            } else if (!/^(include|pragma|ifndef|ifdef|endif|if|else|undef)\b/.test(dir)) {
                throw new ErroSketch(`diretiva #${dir.split(/\s/)[0]} não suportada.`, linha);
            }
            i = j;
            continue;
        }
        inicioLinha = false;
        if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(fonte[i + 1]))) {
            let m = fonte.slice(i).match(/^0[xX][0-9a-fA-F]+[uUlL]*/) || fonte.slice(i).match(/^0[bB][01]+[uUlL]*/);
            if (m) {
                const s = m[0].replace(/[uUlL]+$/, '');
                toks.push({ t: 'num', v: s[1] === 'x' || s[1] === 'X' ? parseInt(s.slice(2), 16) : parseInt(s.slice(2), 2), f: false, l: linha });
                i += m[0].length;
                continue;
            }
            m = fonte.slice(i).match(/^(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?([fFuUlL]*)/);
            const corpo = m[1] + (m[2] || '');
            const ehFloat = /[.eE]/.test(corpo) || /[fF]/.test(m[3]);
            toks.push({ t: 'num', v: ehFloat ? parseFloat(corpo) : parseInt(corpo, 10), f: ehFloat, l: linha });
            i += m[0].length;
            continue;
        }
        if (/[A-Za-z_]/.test(ch)) {
            let j = i + 1;
            while (j < n && /\w/.test(fonte[j])) j++;
            toks.push({ t: 'id', v: fonte.slice(i, j), l: linha });
            i = j;
            continue;
        }
        if (ch === '"') {
            let j = i + 1, s = '';
            while (j < n && fonte[j] !== '"') {
                if (fonte[j] === '\n') throw new ErroSketch('texto entre aspas não foi fechado (falta ").', linha);
                if (fonte[j] === '\\') { s += escape(fonte[j + 1]); j += 2; continue; }
                s += fonte[j++];
            }
            if (j >= n) throw new ErroSketch('texto entre aspas não foi fechado (falta ").', linha);
            // "a" "b" vira "ab"
            const ult = toks[toks.length - 1];
            if (ult && ult.t === 'str') ult.v += s; else toks.push({ t: 'str', v: s, l: linha });
            i = j + 1;
            continue;
        }
        if (ch === "'") {
            let j = i + 1, s;
            if (fonte[j] === '\\') { s = escape(fonte[j + 1]); j += 2; } else s = fonte[j++];
            if (fonte[j] !== "'") throw new ErroSketch("caractere entre aspas simples mal formado (use 'a').", linha);
            toks.push({ t: 'num', v: s.charCodeAt(0), f: false, chr: true, l: linha });
            i = j + 1;
            continue;
        }
        const op = OPS.find((o) => fonte.startsWith(o, i));
        if (!op) throw new ErroSketch(`caractere inesperado '${ch}'.`, linha);
        toks.push({ t: 'op', v: op, l: linha });
        i += op.length;
    }
    // substitui macros (#define), com até 8 níveis de aninhamento
    let saida = toks;
    for (let nivel = 0; nivel < 8 && macros.size; nivel++) {
        let trocou = false;
        const nova = [];
        for (const t of saida) {
            if (t.t === 'id' && macros.has(t.v)) { trocou = true; for (const m of macros.get(t.v)) nova.push({ ...m, l: t.l }); } else nova.push(t);
        }
        saida = nova;
        if (!trocou) break;
    }
    saida.push({ t: 'fim', v: '', l: linha });
    return { toks: saida, macros };
}

function escape(c) {
    return { n: '\n', t: '\t', r: '\r', '0': '\0', '\\': '\\', "'": "'", '"': '"' }[c] ?? c;
}

/* ==================================================================================
 * Linguagem: sintaxe (árvore)
 * ================================================================================== */

const PAL_TIPO = new Set(['void', 'int', 'long', 'short', 'unsigned', 'signed', 'char', 'byte', 'bool', 'boolean', 'float', 'double', 'word',
    'String', 'uint8_t', 'int8_t', 'uint16_t', 'int16_t', 'uint32_t', 'int32_t', 'size_t', 'const', 'static', 'volatile']);

function tipoDe(palavras, linha) {
    const p = new Set(palavras);
    const sem = p.has('unsigned');
    let k;
    if (p.has('float') || p.has('double')) k = 'float';
    else if (p.has('bool') || p.has('boolean')) k = 'bool';
    else if (p.has('void')) k = 'void';
    else if (p.has('String')) k = 'str';
    else if (p.has('byte') || p.has('uint8_t')) k = 'uint8';
    else if (p.has('char')) k = sem ? 'uint8' : 'char';
    else if (p.has('int8_t')) k = 'int8';
    else if (p.has('long') || p.has('int32_t') || p.has('uint32_t')) k = sem || p.has('uint32_t') ? 'uint32' : 'int32';
    else if (p.has('word') || p.has('uint16_t') || p.has('size_t')) k = 'uint16';
    else if (p.has('int') || p.has('short') || p.has('int16_t') || sem || p.has('signed')) k = sem ? 'uint16' : 'int16';
    else throw new ErroSketch('tipo incompleto: ' + palavras.join(' '), linha);
    return { k, constante: p.has('const'), estatico: p.has('static') };
}

function sintaxe(toks) {
    let p = 0;
    const olha = (d = 0) => toks[Math.min(p + d, toks.length - 1)];
    const ehOp = (v, d = 0) => olha(d).t === 'op' && olha(d).v === v;
    const ehPal = (v, d = 0) => olha(d).t === 'id' && olha(d).v === v;
    const ehTipo = (d = 0) => olha(d).t === 'id' && PAL_TIPO.has(olha(d).v);
    const anda = () => toks[p++];
    const descreve = (t) => (t.t === 'fim' ? 'o fim do código' : t.t === 'str' ? `"${t.v}"` : `'${t.v}'`);
    const espera = (v, onde = '') => {
        if (ehOp(v)) return anda();
        const t = olha();
        // o ';' que falta costuma ser no fim da linha anterior
        const linha = v === ';' && p > 0 && toks[p - 1].l < t.l ? toks[p - 1].l : t.l;
        throw new ErroSketch(`esperava '${v}'${onde ? ' ' + onde : ''}, mas encontrei ${descreve(t)}.`, linha);
    };
    const nome = (oque = 'um nome') => {
        const t = olha();
        if (t.t !== 'id' || PAL_TIPO.has(t.v)) throw new ErroSketch(`esperava ${oque}, mas encontrei ${descreve(t)}.`, t.l);
        return anda().v;
    };
    const lerTipo = () => {
        const pal = [];
        const l = olha().l;
        while (ehTipo()) pal.push(anda().v);
        return { ...tipoDe(pal, l), l };
    };

    function programa() {
        const itens = [];
        while (olha().t !== 'fim') {
            if (ehOp(';')) { anda(); continue; }
            if (!ehTipo()) throw new ErroSketch(`esperava uma declaração (tipo como int, void, float…), mas encontrei ${descreve(olha())}.`, olha().l);
            const tipo = lerTipo();
            const l = olha().l;
            const n = nome('o nome da variável ou função');
            if (ehOp('(')) {
                anda();
                const params = [];
                if (ehPal('void') && ehOp(')', 1)) anda();
                while (!ehOp(')')) {
                    const tp = lerTipo();
                    if (ehOp('&')) anda();
                    const pn = nome('o nome do parâmetro');
                    let vetor = false;
                    if (ehOp('[')) { anda(); if (!ehOp(']')) expressao(); espera(']'); vetor = true; }
                    params.push({ nome: pn, k: tp.k, vetor });
                    if (!ehOp(')')) espera(',', 'entre os parâmetros');
                }
                anda();
                if (ehOp(';')) { anda(); continue; }          // protótipo
                itens.push({ tipo: 'func', nome: n, ret: tipo.k, params, corpo: bloco(), l });
            } else {
                p--;
                itens.push({ tipo: 'decl', tk: tipo, vars: declaradores(), l });
                espera(';', 'no fim da declaração');
            }
        }
        return itens;
    }

    function declaradores() {
        const vs = [];
        do {
            if (vs.length) anda();
            const l = olha().l;
            const n = nome('o nome da variável');
            let tam = null, vetor = false, init = null, lista = null;
            if (ehOp('[')) {
                anda(); vetor = true;
                if (!ehOp(']')) tam = expressao();
                espera(']');
                if (ehOp('[')) throw new ErroSketch('vetores de mais de uma dimensão não são suportados.', l);
            }
            if (ehOp('=')) {
                anda();
                if (ehOp('{')) {
                    anda(); lista = [];
                    while (!ehOp('}')) { lista.push(atribuicao()); if (!ehOp('}')) espera(',', 'entre os valores'); }
                    anda();
                } else init = atribuicao();
            }
            vs.push({ nome: n, vetor, tam, init, lista, l });
        } while (ehOp(','));
        return vs;
    }

    function bloco() {
        const l = espera('{').l;
        const corpo = [];
        while (!ehOp('}')) {
            if (olha().t === 'fim') throw new ErroSketch("falta '}' para fechar o bloco aberto aqui.", l);
            corpo.push(comando());
        }
        anda();
        return { tipo: 'bloco', corpo, l };
    }

    function comando() {
        const t = olha(), l = t.l;
        if (ehOp('{')) return bloco();
        if (ehOp(';')) { anda(); return { tipo: 'vazio', l }; }
        if (t.t === 'id') {
            switch (t.v) {
                case 'if': {
                    anda(); espera('(', 'depois de if'); const c = expressao(); espera(')', 'fechando a condição do if');
                    const ent = comando();
                    let sen = null;
                    if (ehPal('else')) { anda(); sen = comando(); }
                    return { tipo: 'if', c, ent, sen, l };
                }
                case 'while': {
                    anda(); espera('(', 'depois de while'); const c = expressao(); espera(')', 'fechando a condição do while');
                    return { tipo: 'while', c, corpo: comando(), l };
                }
                case 'do': {
                    anda(); const corpo = comando();
                    if (!ehPal('while')) throw new ErroSketch("esperava 'while' depois do bloco do do.", olha().l);
                    anda(); espera('('); const c = expressao(); espera(')'); espera(';');
                    return { tipo: 'do', c, corpo, l };
                }
                case 'for': {
                    anda(); espera('(', 'depois de for');
                    let ini = null;
                    if (ehTipo()) { const tk = lerTipo(); ini = { tipo: 'decl', tk, vars: declaradores(), l }; espera(';'); } else if (ehOp(';')) anda(); else { ini = { tipo: 'expr', e: expressao(), l }; espera(';'); }
                    const c = ehOp(';') ? null : expressao();
                    espera(';', 'depois da condição do for');
                    const passos = [];
                    while (!ehOp(')')) { passos.push(atribuicao()); if (!ehOp(')')) espera(',', 'entre os passos do for'); }
                    anda();
                    return { tipo: 'for', ini, c, passos, corpo: comando(), l };
                }
                case 'switch': {
                    anda(); espera('('); const e = expressao(); espera(')'); espera('{', 'abrindo o switch');
                    const casos = [], corpo = [];
                    let padrao = -1;
                    while (!ehOp('}')) {
                        if (ehPal('case')) { anda(); const v = condicional(); espera(':', 'depois do case'); casos.push({ v, i: corpo.length }); continue; }
                        if (ehPal('default')) { anda(); espera(':', 'depois de default'); padrao = corpo.length; continue; }
                        if (olha().t === 'fim') throw new ErroSketch("falta '}' no fim do switch.", l);
                        corpo.push(comando());
                    }
                    anda();
                    return { tipo: 'switch', e, casos, padrao, corpo, l };
                }
                case 'break': anda(); espera(';'); return { tipo: 'break', l };
                case 'continue': anda(); espera(';'); return { tipo: 'continue', l };
                case 'return': { anda(); const e = ehOp(';') ? null : expressao(); espera(';', 'depois do return'); return { tipo: 'return', e, l }; }
                case 'else': throw new ErroSketch("'else' sem 'if' antes (confira as chaves { }).", l);
                case 'case': case 'default': throw new ErroSketch(`'${t.v}' fora de um switch.`, l);
                default: break;
            }
            if (ehTipo() && !(t.v === 'String' && ehOp('(', 1)) && !(ehOp('(', 1) && !['const', 'static', 'unsigned', 'signed', 'volatile'].includes(t.v))) {
                const tk = lerTipo();
                const d = { tipo: 'decl', tk, vars: declaradores(), l };
                espera(';', 'no fim da declaração');
                return d;
            }
        }
        const e = expressao();
        espera(';', 'no fim do comando');
        return { tipo: 'expr', e, l };
    }

    // ----- expressões -----
    function expressao() {
        const e = atribuicao();
        if (ehOp(',')) {
            const lista = [e];
            while (ehOp(',')) { anda(); lista.push(atribuicao()); }
            return { tipo: 'virgula', lista, l: e.l };
        }
        return e;
    }
    const ATRIB = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
    function atribuicao() {
        const e = condicional();
        if (olha().t === 'op' && ATRIB.has(olha().v)) {
            const op = anda().v;
            return { tipo: 'atrib', op, alvo: e, v: atribuicao(), l: e.l };
        }
        return e;
    }
    function condicional() {
        const c = binaria(0);
        if (ehOp('?')) {
            anda(); const a = expressao(); espera(':', 'no operador ? :'); const b = condicional();
            return { tipo: 'cond', c, a, b, l: c.l };
        }
        return c;
    }
    const NIVEIS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '<=', '>', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
    function binaria(n) {
        if (n >= NIVEIS.length) return unaria();
        let e = binaria(n + 1);
        while (olha().t === 'op' && NIVEIS[n].includes(olha().v)) {
            const op = anda().v;
            e = { tipo: 'bin', op, a: e, b: binaria(n + 1), l: e.l };
        }
        return e;
    }
    function unaria() {
        const t = olha();
        if (t.t === 'op' && ['-', '+', '!', '~'].includes(t.v)) { anda(); return { tipo: 'un', op: t.v, e: unaria(), l: t.l }; }
        if (t.t === 'op' && (t.v === '++' || t.v === '--')) { anda(); return { tipo: 'inc', op: t.v, pre: true, alvo: unaria(), l: t.l }; }
        if (t.t === 'op' && t.v === '(' && ehTipo(1)) {
            anda();
            const tk = lerTipo();
            espera(')', 'fechando a conversão de tipo');
            return { tipo: 'cast', k: tk.k, e: unaria(), l: t.l };
        }
        if (t.t === 'id' && t.v === 'sizeof') {
            anda(); espera('(');
            let r;
            if (ehTipo()) r = { tipo: 'sizeof', k: lerTipo().k, l: t.l }; else r = { tipo: 'sizeof', e: expressao(), l: t.l };
            espera(')');
            return r;
        }
        return posfixa();
    }
    function posfixa() {
        let e = primaria();
        for (;;) {
            if (ehOp('[')) { anda(); const i = expressao(); espera(']'); e = { tipo: 'idx', v: e, i, l: e.l }; continue; }
            if (ehOp('++') || ehOp('--')) { e = { tipo: 'inc', op: anda().v, pre: false, alvo: e, l: e.l }; continue; }
            if (ehOp('(')) {
                if (e.tipo !== 'id') throw new ErroSketch('só é possível chamar funções pelo nome.', e.l);
                anda();
                const args = [];
                while (!ehOp(')')) { args.push(atribuicao()); if (!ehOp(')')) espera(',', 'entre os argumentos'); }
                anda();
                e = { tipo: 'chamada', nome: e.nome, args, l: e.l };
                continue;
            }
            if (ehOp('.')) {
                anda();
                const m = nome('o nome do método');
                if (e.tipo !== 'id') throw new ErroSketch(`'.${m}' só é suportado em Serial.`, e.l);
                e = { tipo: 'id', nome: e.nome + '.' + m, l: e.l };
                continue;
            }
            return e;
        }
    }
    function primaria() {
        const t = olha();
        if (t.t === 'num') { anda(); return { tipo: 'num', v: t.v, f: t.f, chr: !!t.chr, l: t.l }; }
        if (t.t === 'str') { anda(); return { tipo: 'str', v: t.v, l: t.l }; }
        if (t.t === 'op' && t.v === '(') { anda(); const e = expressao(); espera(')', 'fechando o parêntese'); return e; }
        if (t.t === 'id') {
            if (PAL_TIPO.has(t.v) && ehOp('(', 1)) {
                // conversão funcional: int(x), float(x), byte(x), String(x)
                anda(); anda();
                const e = expressao();
                let casas = null;
                if (ehOp(',')) { anda(); casas = expressao(); }
                espera(')');
                return { tipo: 'cast', k: tipoDe([t.v], t.l).k, e, casas, l: t.l };
            }
            anda();
            return { tipo: 'id', nome: t.v, l: t.l };
        }
        throw new ErroSketch(`expressão inválida: não esperava ${descreve(t)}.`, t.l);
    }

    return programa();
}

/* ==================================================================================
 * Linguagem: tipos e operações
 * ================================================================================== */

const CONV = {
    int16: (v) => ((Math.trunc(+v) || 0) << 16) >> 16,
    uint16: (v) => (Math.trunc(+v) || 0) & 0xffff,
    int32: (v) => (Math.trunc(+v) || 0) | 0,
    uint32: (v) => (Math.trunc(+v) || 0) >>> 0,
    int8: (v) => ((Math.trunc(+v) || 0) << 24) >> 24,
    uint8: (v) => (Math.trunc(+v) || 0) & 0xff,
    char: (v) => ((Math.trunc(+v) || 0) << 24) >> 24,
    bool: (v) => (v ? 1 : 0),
    float: (v) => +v,
    void: () => undefined,
};
const BYTES = { int16: 2, uint16: 2, int32: 4, uint32: 4, int8: 1, uint8: 1, char: 1, bool: 1, float: 4, str: 6 };
const ehInt = (k) => k !== 'float' && k !== 'str' && k !== 'vetor';

function fmtFloat(v, casas = 2) {
    if (Number.isNaN(v)) return 'nan';
    if (!Number.isFinite(v)) return v > 0 ? 'inf' : '-inf';
    if (Math.abs(v) > 4294967040) return 'ovf';
    return v.toFixed(Math.max(0, Math.min(10, casas | 0)));
}

/** Valor → texto como o Arduino imprime. */
function texto(v, k, fmt = null) {
    if (k === 'str') return String(v);
    if (k === 'float') return fmtFloat(v, fmt ?? 2);
    if (k === 'char' && fmt === null) return String.fromCharCode(v & 255);
    if (fmt === 16 || fmt === 8 || fmt === 2) return ((v < 0 ? v >>> 0 : v) >>> 0).toString(fmt).toUpperCase();
    return String(Math.trunc(v));
}

/** Conversor do tipo de origem para o tipo de destino (atribuição, parâmetro, retorno). */
function conversor(dest, orig) {
    if (dest === 'str') return orig === 'str' ? (v) => v : (v) => texto(v, orig);
    if (orig === 'str') return null;
    return CONV[dest] || ((v) => v);
}

/* ==================================================================================
 * Linguagem: compilação para closures (geradores onde pode haver espera)
 * ================================================================================== */

const FATIA = 0, ESPERA = 1;              // o que o sketch "rende" ao simulador
const BRK = { brk: 1 }, CNT = { cnt: 1 };

const CONSTANTES = {
    HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, LED_BUILTIN: 13, true: 1, false: 0,
    A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, DEC: 10, HEX: 16, OCT: 8, BIN: 2,
    PI: Math.PI, HALF_PI: Math.PI / 2, TWO_PI: Math.PI * 2, DEG_TO_RAD: Math.PI / 180, RAD_TO_DEG: 180 / Math.PI,
    LSBFIRST: 0, MSBFIRST: 1, CHANGE: 1, FALLING: 2, RISING: 3,
};

const mk = (k, s) => ({ k, s, g: function* (fr) { return s(fr); } });
const mkg = (k, g) => ({ k, s: null, g });
const ev = function* (x, fr) { return x.s ? x.s(fr) : yield* x.g(fr); };

/** Junta filhos numa operação f(valores) → valor; sync se todos forem sync. */
function combinar(k, filhos, f) {
    if (filhos.every((x) => x.s)) {
        const s = filhos.map((x) => x.s);
        switch (s.length) {
            case 0: return mk(k, () => f());
            case 1: { const [a] = s; return mk(k, (fr) => f(a(fr))); }
            case 2: { const [a, b] = s; return mk(k, (fr) => f(a(fr), b(fr))); }
            case 3: { const [a, b, c] = s; return mk(k, (fr) => f(a(fr), b(fr), c(fr))); }
            default: return mk(k, (fr) => f(...s.map((x) => x(fr))));
        }
    }
    return mkg(k, function* (fr) {
        const vs = [];
        for (const x of filhos) vs.push(x.s ? x.s(fr) : yield* x.g(fr));
        return f(...vs);
    });
}

function operacao(op, ka, kb, l) {
    const float = ka === 'float' || kb === 'float';
    const str = ka === 'str' || kb === 'str';
    if (str) {
        if (op === '+') return { k: 'str', f: (a, b) => texto(a, ka) + texto(b, kb) };
        if (op === '==') return { k: 'bool', f: (a, b) => (String(a) === String(b) ? 1 : 0) };
        if (op === '!=') return { k: 'bool', f: (a, b) => (String(a) !== String(b) ? 1 : 0) };
        throw new ErroSketch(`operador '${op}' não funciona com String.`, l);
    }
    const ki = 'int32';
    const div0 = () => { throw new ErroExec('divisão inteira por zero'); };
    switch (op) {
        case '+': return { k: float ? 'float' : ki, f: (a, b) => a + b };
        case '-': return { k: float ? 'float' : ki, f: (a, b) => a - b };
        case '*': return { k: float ? 'float' : ki, f: (a, b) => a * b };
        case '/': return float ? { k: 'float', f: (a, b) => a / b } : { k: ki, f: (a, b) => (b === 0 ? div0() : Math.trunc(a / b)) };
        case '%':
            if (float) throw new ErroSketch("o operador % só vale para inteiros (use fmod para float).", l);
            return { k: ki, f: (a, b) => (b === 0 ? div0() : a % b) };
        case '<': return { k: 'bool', f: (a, b) => (a < b ? 1 : 0) };
        case '<=': return { k: 'bool', f: (a, b) => (a <= b ? 1 : 0) };
        case '>': return { k: 'bool', f: (a, b) => (a > b ? 1 : 0) };
        case '>=': return { k: 'bool', f: (a, b) => (a >= b ? 1 : 0) };
        case '==': return { k: 'bool', f: (a, b) => (a === b ? 1 : 0) };
        case '!=': return { k: 'bool', f: (a, b) => (a !== b ? 1 : 0) };
    }
    if (float) throw new ErroSketch(`o operador '${op}' só vale para inteiros.`, l);
    switch (op) {
        case '&': return { k: ki, f: (a, b) => a & b };
        case '|': return { k: ki, f: (a, b) => a | b };
        case '^': return { k: ki, f: (a, b) => a ^ b };
        case '<<': return { k: ki, f: (a, b) => a * 2 ** b };
        case '>>': return { k: ki, f: (a, b) => Math.floor(a / 2 ** b) };
    }
    throw new ErroSketch(`operador '${op}' desconhecido.`, l);
}

/**
 * Compila o sketch para a placa P. Devolve { principal: gerador, avisos }.
 * P oferece: P.orc (orçamento de instruções), P.prof, P.t, e as funções de E/S (pinMode, digitalWrite…).
 */
export function compilar(fonte, P) {
    const { toks } = lexico(String(fonte ?? ''));
    const itens = sintaxe(toks);
    const G = [];                         // variáveis globais (e static locais)
    const GINI = [];                      // static locais já inicializados
    const globais = new Map();
    const funcs = new Map();
    const iniciais = [];                  // inicialização das globais (comandos)

    for (const it of itens) {
        if (it.tipo !== 'func') continue;
        if (funcs.has(it.nome) && funcs.get(it.nome).corpoAst) throw new ErroSketch(`a função '${it.nome}' foi definida duas vezes (sobrecarga não é suportada).`, it.l);
        if (BUILTIN[it.nome]) throw new ErroSketch(`'${it.nome}' já é uma função do Arduino; escolha outro nome.`, it.l);
        funcs.set(it.nome, { nome: it.nome, ret: it.ret, params: it.params, corpoAst: it.corpo, tam: 0, corpo: null, l: it.l });
    }

    // ---- escopos ----
    let escopos = [];                     // pilha de Map(nome → info) dentro de função
    let fnAtual = null;
    let nLocais = 0;
    const procurar = (nome) => {
        for (let i = escopos.length - 1; i >= 0; i--) if (escopos[i].has(nome)) return escopos[i].get(nome);
        return globais.get(nome) || null;
    };
    const declarar = (nome, info, l) => {
        const esc = escopos.length ? escopos[escopos.length - 1] : globais;
        if (esc.has(nome)) throw new ErroSketch(`'${nome}' já foi declarada neste escopo.`, l);
        if (CONSTANTES[nome] !== undefined || BUILTIN[nome]) throw new ErroSketch(`'${nome}' é um nome reservado do Arduino.`, l);
        esc.set(nome, info);
        return info;
    };
    const novoSlot = (global) => (global ? G.push(0) - 1 : nLocais++);

    // ---- referências (lvalues) → [objeto, chave] ----
    function referencia(n) {
        if (n.tipo === 'id') {
            const v = procurar(n.nome);
            if (!v) throw new ErroSketch(`'${n.nome}' não foi declarada neste escopo.`, n.l);
            if (v.constante) throw new ErroSketch(`'${n.nome}' é constante (const) e não pode ser alterada.`, n.l);
            if (v.vetor) throw new ErroSketch(`'${n.nome}' é um vetor: use ${n.nome}[índice].`, n.l);
            const slot = v.slot;
            return v.global ? mk(v.k, () => [G, slot]) : mk(v.k, (fr) => [fr, slot]);
        }
        if (n.tipo === 'idx') {
            const vet = expr(n.v), i = expr(n.i);
            if (vet.k !== 'vetor') throw new ErroSketch('só vetores podem ser indexados com [ ].', n.l);
            if (!ehInt(i.k)) throw new ErroSketch('o índice do vetor precisa ser inteiro.', n.l);
            const nome = n.v.nome || 'vetor';
            return combinar(vet.ek, [vet, i], (a, k) => {
                if (k < 0 || k >= a.length) throw new ErroExec(`índice ${k} fora do vetor '${nome}' (tamanho ${a.length})`);
                return [a, k];
            });
        }
        throw new ErroSketch('o lado esquerdo da atribuição precisa ser uma variável.', n.l);
    }

    // ---- expressões ----
    function expr(n) {
        switch (n.tipo) {
            case 'num': { const v = n.v; return mk(n.chr ? 'char' : n.f ? 'float' : (v > 32767 ? 'int32' : 'int16'), () => v); }
            case 'str': { const v = n.v; return mk('str', () => v); }
            case 'id': {
                const v = procurar(n.nome);
                if (v) {
                    const slot = v.slot;
                    const x = v.global ? mk(v.vetor ? 'vetor' : v.k, () => G[slot]) : mk(v.vetor ? 'vetor' : v.k, (fr) => fr[slot]);
                    if (v.vetor) x.ek = v.k;
                    return x;
                }
                if (CONSTANTES[n.nome] !== undefined) {
                    const c = CONSTANTES[n.nome];
                    return mk(n.nome === 'true' || n.nome === 'false' ? 'bool' : Number.isInteger(c) ? 'int16' : 'float', () => c);
                }
                if (funcs.has(n.nome) || BUILTIN[n.nome]) throw new ErroSketch(`'${n.nome}' é uma função: chame com parênteses, ${n.nome}(…).`, n.l);
                throw new ErroSketch(`'${n.nome}' não foi declarada neste escopo.`, n.l);
            }
            case 'virgula': {
                const xs = n.lista.map(expr);
                return combinar(xs[xs.length - 1].k, xs, (...vs) => vs[vs.length - 1]);
            }
            case 'cast': {
                const x = expr(n.e);
                if (n.k === 'str') {
                    const casas = n.casas ? expr(n.casas) : null;
                    if (casas) return combinar('str', [x, casas], (v, c) => texto(v, x.k, c));
                    return combinar('str', [x], (v) => texto(v, x.k));
                }
                if (x.k === 'str') throw new ErroSketch('não é possível converter String em número aqui.', n.l);
                const c = CONV[n.k];
                return combinar(n.k, [x], c);
            }
            case 'sizeof': {
                let b;
                if (n.k) b = BYTES[n.k] ?? 2;
                else if (n.e.tipo === 'id' && procurar(n.e.nome)?.vetor) { const v = procurar(n.e.nome); b = v.tam * (BYTES[v.k] ?? 2); } else b = BYTES[expr(n.e).k] ?? 2;
                return mk('uint16', () => b);
            }
            case 'un': {
                const x = expr(n.e);
                if (x.k === 'str') throw new ErroSketch(`operador '${n.op}' não funciona com String.`, n.l);
                if (n.op === '-') return combinar(x.k === 'float' ? 'float' : 'int32', [x], (v) => -v);
                if (n.op === '+') return combinar(x.k === 'float' ? 'float' : 'int32', [x], (v) => +v);
                if (n.op === '!') return combinar('bool', [x], (v) => (v ? 0 : 1));
                if (x.k === 'float') throw new ErroSketch("o operador ~ só vale para inteiros.", n.l);
                return combinar('int32', [x], (v) => ~v);
            }
            case 'bin': {
                const a = expr(n.a), b = expr(n.b);
                if (a.k === 'vetor' || b.k === 'vetor') throw new ErroSketch('não é possível fazer contas com o vetor inteiro; use um elemento, como v[0].', n.l);
                if (n.op === '&&' || n.op === '||') {
                    const e = n.op === '&&';
                    if (a.s && b.s) { const sa = a.s, sb = b.s; return mk('bool', e ? (fr) => (sa(fr) && sb(fr) ? 1 : 0) : (fr) => (sa(fr) || sb(fr) ? 1 : 0)); }
                    return mkg('bool', function* (fr) {
                        const va = yield* ev(a, fr);
                        if (e ? !va : va) return e ? 0 : 1;
                        return (yield* ev(b, fr)) ? 1 : 0;
                    });
                }
                const o = operacao(n.op, a.k, b.k, n.l);
                return combinar(o.k, [a, b], o.f);
            }
            case 'cond': {
                const c = expr(n.c), a = expr(n.a), b = expr(n.b);
                const k = a.k === b.k ? a.k : (a.k === 'str' || b.k === 'str') ? 'str' : (a.k === 'float' || b.k === 'float') ? 'float' : 'int32';
                if (c.s && a.s && b.s) { const sc = c.s, sa = a.s, sb = b.s; return mk(k, (fr) => (sc(fr) ? sa(fr) : sb(fr))); }
                return mkg(k, function* (fr) { return (yield* ev(c, fr)) ? yield* ev(a, fr) : yield* ev(b, fr); });
            }
            case 'atrib': {
                const r = referencia(n.alvo), v = expr(n.v);
                const cv = conversor(r.k, n.op === '=' ? v.k : operacao(n.op.slice(0, -1), r.k, v.k, n.l).k);
                if (!cv) throw new ErroSketch('não é possível guardar um texto (String) numa variável numérica.', n.l);
                if (n.op === '=') return combinar(r.k, [r, v], (ref, val) => (ref[0][ref[1]] = cv(val)));
                const o = operacao(n.op.slice(0, -1), r.k, v.k, n.l);
                return combinar(r.k, [r, v], (ref, val) => (ref[0][ref[1]] = cv(o.f(ref[0][ref[1]], val))));
            }
            case 'inc': {
                const r = referencia(n.alvo);
                if (r.k === 'str') throw new ErroSketch(`operador '${n.op}' não funciona com String.`, n.l);
                const d = n.op === '++' ? 1 : -1, cv = CONV[r.k];
                if (n.pre) return combinar(r.k, [r], (ref) => (ref[0][ref[1]] = cv(ref[0][ref[1]] + d)));
                return combinar(r.k, [r], (ref) => { const ant = ref[0][ref[1]]; ref[0][ref[1]] = cv(ant + d); return ant; });
            }
            case 'idx': {
                const r = referencia(n);
                return combinar(r.k, [r], (ref) => ref[0][ref[1]]);
            }
            case 'chamada': return chamada(n);
        }
        throw new ErroSketch('expressão não suportada.', n.l);
    }

    function chamada(n) {
        const args = n.args.map(expr);
        const fn = funcs.get(n.nome);
        if (fn) {
            if (args.length !== fn.params.length) throw new ErroSketch(`'${n.nome}' recebe ${fn.params.length} argumento(s), mas foi chamada com ${args.length}.`, n.l);
            const convs = fn.params.map((pa, i) => {
                if (pa.vetor) {
                    if (args[i].k !== 'vetor') throw new ErroSketch(`o argumento ${i + 1} de '${n.nome}' precisa ser um vetor.`, n.l);
                    return (v) => v;
                }
                const c = conversor(pa.k, args[i].k);
                if (!c || args[i].k === 'vetor') throw new ErroSketch(`tipo errado no argumento ${i + 1} de '${n.nome}'.`, n.l);
                return c;
            });
            return mkg(fn.ret, function* (fr) {
                const vs = new Array(args.length);
                for (let i = 0; i < args.length; i++) vs[i] = convs[i](args[i].s ? args[i].s(fr) : yield* args[i].g(fr));
                return yield* executar(fn, vs);
            });
        }
        const b = BUILTIN[n.nome];
        if (!b) {
            if (n.nome.startsWith('Serial.')) throw new ErroSketch(`'${n.nome}' não é suportado (use Serial.begin, print, println).`, n.l);
            throw new ErroSketch(`a função '${n.nome}' não existe (não foi declarada).`, n.l);
        }
        const [min, max] = b.n;
        if (args.length < min || args.length > max) {
            throw new ErroSketch(`'${n.nome}' recebe ${min === max ? min : `de ${min} a ${max}`} argumento(s), mas foi chamada com ${args.length}.`, n.l);
        }
        args.forEach((a, i) => { if (a.k === 'vetor') throw new ErroSketch(`o argumento ${i + 1} de '${n.nome}' não pode ser um vetor inteiro.`, n.l); });
        const ks = args.map((a) => a.k);
        const k = typeof b.k === 'function' ? b.k(ks) : b.k;
        if (b.espera) {
            return mkg('void', function* (fr) {
                const vs = [];
                for (const a of args) vs.push(a.s ? a.s(fr) : yield* a.g(fr));
                const seg = b.espera(P, vs);
                if (seg > 0) { P.acordar = P.t + seg; yield ESPERA; }
            });
        }
        if (b.texto) args.forEach((a, i) => { if (a.k === 'str' && !b.texto.includes(i)) throw new ErroSketch(`o argumento ${i + 1} de '${n.nome}' não pode ser texto.`, n.l); });
        else args.forEach((a, i) => { if (a.k === 'str') throw new ErroSketch(`o argumento ${i + 1} de '${n.nome}' não pode ser texto.`, n.l); });
        const f = b.f;
        return combinar(k, args, (...vs) => f(P, vs, ks));
    }

    function* executar(fn, vs) {
        if (++P.prof > 120) throw new ErroExec(`chamadas aninhadas demais em '${fn.nome}' (recursão sem fim?)`);
        const fr = new Array(fn.tam).fill(0);
        for (let i = 0; i < vs.length; i++) fr[i] = vs[i];
        if (--P.orc <= 0) yield FATIA;
        const r = yield* fn.corpo(fr);
        P.prof--;
        if (r && r.ret !== undefined) return r.ret;
        return fn.ret === 'str' ? '' : 0;
    }

    // ---- comandos: { s: sync | null, g: gerador } que devolvem undefined | BRK | CNT | { ret } ----
    const cmdS = (s) => ({ s, g: function* (fr) { return s(fr); } });
    const cmdG = (g) => ({ s: null, g });

    function declaracao(n, global) {
        const partes = [];
        for (const v of n.vars) {
            if (n.tk.k === 'void') throw new ErroSketch(`a variável '${v.nome}' não pode ser void.`, v.l);
            const estatico = !global && n.tk.estatico;
            const info = { k: n.tk.k, constante: n.tk.constante, vetor: v.vetor, global: global || estatico, slot: 0, tam: 0 };
            info.slot = novoSlot(info.global);
            if (v.vetor) {
                let tam;
                if (v.tam) {
                    const t = expr(v.tam);
                    if (!t.s) throw new ErroSketch('o tamanho do vetor precisa ser constante.', v.l);
                    try { tam = t.s([]); } catch (e) { throw new ErroSketch('o tamanho do vetor precisa ser constante.', v.l); }
                } else if (v.lista) tam = v.lista.length;
                else if (v.init && v.init.tipo === 'str') tam = v.init.v.length + 1;
                else throw new ErroSketch(`informe o tamanho do vetor '${v.nome}'.`, v.l);
                if (!Number.isInteger(tam) || tam < 1 || tam > 2048) throw new ErroSketch(`tamanho inválido para o vetor '${v.nome}' (1 a 2048).`, v.l);
                if (v.lista && v.lista.length > tam) throw new ErroSketch(`valores demais para o vetor '${v.nome}' (tamanho ${tam}).`, v.l);
                info.tam = tam;
                const elems = (v.lista || []).map(expr);
                elems.forEach((e) => { if (e.k === 'str' && info.k !== 'str') throw new ErroSketch(`o vetor '${v.nome}' não guarda texto.`, v.l); });
                const cv = (e) => conversor(info.k, e.k);
                const cvs = elems.map(cv);
                const zero = info.k === 'str' ? '' : 0;
                const strIni = v.init && v.init.tipo === 'str' ? v.init.v : null;
                declarar(v.nome, info, v.l);
                const slot = info.slot;
                const criar = combinar('void', elems, (...vs) => {
                    const a = new Array(tam).fill(zero);
                    vs.forEach((x, i) => { a[i] = cvs[i](x); });
                    if (strIni !== null) for (let i = 0; i < strIni.length; i++) a[i] = strIni.charCodeAt(i);
                    return a;
                });
                partes.push({ slot, global: info.global, estatico, val: criar });
            } else {
                if (v.lista) throw new ErroSketch(`'${v.nome}' não é vetor: não use { }.`, v.l);
                let val;
                if (v.init) {
                    const x = expr(v.init);           // antes de declarar: "int x = x" não vale
                    const cv = conversor(info.k, x.k);
                    if (!cv || x.k === 'vetor') throw new ErroSketch(`valor de tipo errado para '${v.nome}'.`, v.l);
                    val = combinar(info.k, [x], cv);
                } else { const z = info.k === 'str' ? '' : 0; val = mk(info.k, () => z); }
                if (info.constante && !v.init) throw new ErroSketch(`a constante '${v.nome}' precisa de um valor inicial.`, v.l);
                declarar(v.nome, info, v.l);
                partes.push({ slot: info.slot, global: info.global, estatico, val });
            }
        }
        // monta o comando que inicializa
        const passos = partes.map((pt) => {
            const { slot, val } = pt;
            if (pt.estatico) {
                return val.s ? cmdS(() => { if (!GINI[slot]) { GINI[slot] = 1; G[slot] = val.s(null); } })
                    : cmdG(function* (fr) { if (!GINI[slot]) { GINI[slot] = 1; G[slot] = yield* val.g(fr); } });
            }
            if (pt.global) return val.s ? cmdS((fr) => { G[slot] = val.s(fr); }) : cmdG(function* (fr) { G[slot] = yield* val.g(fr); });
            return val.s ? cmdS((fr) => { fr[slot] = val.s(fr); }) : cmdG(function* (fr) { fr[slot] = yield* val.g(fr); });
        });
        if (passos.length === 1) return passos[0];
        if (passos.every((x) => x.s)) { const ss = passos.map((x) => x.s); return cmdS((fr) => { for (const s of ss) s(fr); }); }
        return cmdG(function* (fr) { for (const x of passos) { if (x.s) x.s(fr); else yield* x.g(fr); } });
    }

    const tique = function* () { if (--P.orc <= 0) yield FATIA; };

    function comando(n) {
        switch (n.tipo) {
            case 'vazio': return cmdS(() => undefined);
            case 'expr': {
                const x = expr(n.e);
                return x.s ? cmdS((fr) => { x.s(fr); }) : cmdG(function* (fr) { yield* x.g(fr); });
            }
            case 'decl': return declaracao(n, false);
            case 'bloco': {
                escopos.push(new Map());
                const cs = n.corpo.map(comando);
                escopos.pop();
                const m = cs.length;
                return cmdG(function* (fr) {
                    for (let i = 0; i < m; i++) {
                        const c = cs[i];
                        const r = c.s ? c.s(fr) : yield* c.g(fr);
                        if (r !== undefined) return r;
                        if (--P.orc <= 0) yield FATIA;
                    }
                    return undefined;
                });
            }
            case 'if': {
                const c = expr(n.c);
                escopos.push(new Map()); const a = comando(n.ent); escopos.pop();
                escopos.push(new Map()); const b = n.sen ? comando(n.sen) : null; escopos.pop();
                return cmdG(function* (fr) {
                    const v = c.s ? c.s(fr) : yield* c.g(fr);
                    const x = v ? a : b;
                    if (!x) return undefined;
                    return x.s ? x.s(fr) : yield* x.g(fr);
                });
            }
            case 'while': case 'do': {
                const c = expr(n.c);
                escopos.push(new Map()); const corpo = comando(n.corpo); escopos.pop();
                const ehDo = n.tipo === 'do';
                return cmdG(function* (fr) {
                    let primeira = ehDo;
                    for (;;) {
                        if (!primeira) { const v = c.s ? c.s(fr) : yield* c.g(fr); if (!v) return undefined; }
                        primeira = false;
                        const r = corpo.s ? corpo.s(fr) : yield* corpo.g(fr);
                        if (r === BRK) return undefined;
                        if (r !== undefined && r !== CNT) return r;
                        if (--P.orc <= 0) yield FATIA;
                    }
                });
            }
            case 'for': {
                escopos.push(new Map());
                const ini = n.ini ? comando(n.ini) : null;
                const c = n.c ? expr(n.c) : null;
                const passos = n.passos.map(expr);
                escopos.push(new Map()); const corpo = comando(n.corpo); escopos.pop();
                escopos.pop();
                return cmdG(function* (fr) {
                    if (ini) { if (ini.s) ini.s(fr); else yield* ini.g(fr); }
                    for (;;) {
                        if (c) { const v = c.s ? c.s(fr) : yield* c.g(fr); if (!v) return undefined; }
                        const r = corpo.s ? corpo.s(fr) : yield* corpo.g(fr);
                        if (r === BRK) return undefined;
                        if (r !== undefined && r !== CNT) return r;
                        for (const p of passos) { if (p.s) p.s(fr); else yield* p.g(fr); }
                        if (--P.orc <= 0) yield FATIA;
                    }
                });
            }
            case 'switch': {
                const e = expr(n.e);
                if (!ehInt(e.k)) throw new ErroSketch('o switch só funciona com valores inteiros.', n.l);
                const casos = n.casos.map((cs) => {
                    const x = expr(cs.v);
                    if (!x.s) throw new ErroSketch('o valor do case precisa ser constante.', n.l);
                    return { v: x.s, i: cs.i };
                });
                escopos.push(new Map());
                const corpo = n.corpo.map(comando);
                escopos.pop();
                const padrao = n.padrao;
                return cmdG(function* (fr) {
                    const v = e.s ? e.s(fr) : yield* e.g(fr);
                    let ini = padrao;
                    for (const cs of casos) if (cs.v(fr) === v) { ini = cs.i; break; }
                    if (ini < 0) return undefined;
                    for (let i = ini; i < corpo.length; i++) {
                        const c = corpo[i];
                        const r = c.s ? c.s(fr) : yield* c.g(fr);
                        if (r === BRK) return undefined;
                        if (r !== undefined) return r;
                        if (--P.orc <= 0) yield FATIA;
                    }
                    return undefined;
                });
            }
            case 'break': return cmdS(() => BRK);
            case 'continue': return cmdS(() => CNT);
            case 'return': {
                if (!fnAtual) throw new ErroSketch('return fora de função.', n.l);
                if (!n.e) return cmdS(() => ({ ret: undefined }));
                if (fnAtual.ret === 'void') throw new ErroSketch(`'${fnAtual.nome}' é void e não pode devolver valor.`, n.l);
                const x = expr(n.e);
                const cv = conversor(fnAtual.ret, x.k);
                if (!cv || x.k === 'vetor') throw new ErroSketch(`tipo errado no return de '${fnAtual.nome}'.`, n.l);
                return x.s ? cmdS((fr) => ({ ret: cv(x.s(fr)) })) : cmdG(function* (fr) { return { ret: cv(yield* x.g(fr)) }; });
            }
        }
        throw new ErroSketch('comando não suportado.', n.l);
    }

    // globais (na ordem do código, intercaladas com as funções só para a visibilidade)
    for (const it of itens) if (it.tipo === 'decl') iniciais.push(declaracao(it, true));
    // corpos das funções
    for (const fn of funcs.values()) {
        fnAtual = fn;
        nLocais = 0;
        escopos = [new Map()];
        fn.params.forEach((pa, i) => {
            if (pa.k === 'void') throw new ErroSketch(`parâmetro '${pa.nome}' não pode ser void.`, fn.l);
            declarar(pa.nome, { k: pa.k, vetor: pa.vetor, global: false, slot: nLocais++, tam: 0 }, fn.l);
        });
        const corpo = comando(fn.corpoAst);
        escopos = [];
        fn.tam = Math.max(nLocais, 1);
        fn.corpo = corpo.g;
        fnAtual = null;
    }
    const setup = funcs.get('setup'), loop = funcs.get('loop');
    if (!setup) throw new ErroSketch('falta a função void setup() { … } (roda uma vez ao ligar).', 1);
    if (!loop) throw new ErroSketch('falta a função void loop() { … } (repete para sempre).', 1);
    if (setup.params.length || loop.params.length) throw new ErroSketch('setup() e loop() não recebem parâmetros.', setup.params.length ? setup.l : loop.l);

    function* principal() {
        G.fill(0); GINI.length = 0;
        P.prof = 0;
        for (const c of iniciais) { if (c.s) c.s(null); else yield* c.g(null); }
        yield* executar(setup, []);
        for (;;) {
            yield* executar(loop, []);
            if (--P.orc <= 0) yield FATIA;
        }
    }
    return { principal, funcoes: [...funcs.keys()] };
}

/* ==================================================================================
 * Funções do Arduino
 * ================================================================================== */

const kMaior = (ks) => (ks.some((k) => k === 'float') ? 'float' : 'int32');
const pinoValido = (pino, oque) => {
    if (!Number.isInteger(pino) || pino < 0 || pino >= NPINOS) throw new ErroExec(`${oque}: o pino ${pino} não existe no Arduino Uno (use 0–13 ou A0–A5)`);
    return pino;
};

const BUILTIN = {
    pinMode: { n: [2, 2], k: 'void', f: (P, [p, m]) => { P.modo(pinoValido(p, 'pinMode'), m); } },
    digitalWrite: { n: [2, 2], k: 'void', f: (P, [p, v]) => { P.escrever(pinoValido(p, 'digitalWrite'), v); } },
    digitalRead: { n: [1, 1], k: 'int16', f: (P, [p]) => P.ler(pinoValido(p, 'digitalRead')) },
    analogRead: { n: [1, 1], k: 'int16', f: (P, [p]) => P.lerAnalogico(p) },
    analogWrite: { n: [2, 2], k: 'void', f: (P, [p, v]) => { P.pwm(pinoValido(p, 'analogWrite'), v); } },
    millis: { n: [0, 0], k: 'uint32', f: (P) => Math.floor(P.t * 1000 + 1e-9) >>> 0 },
    micros: { n: [0, 0], k: 'uint32', f: (P) => Math.floor(P.t * 1e6 + 1e-6) >>> 0 },
    delay: { n: [1, 1], espera: (P, [ms]) => Math.max(0, +ms || 0) / 1000 },
    delayMicroseconds: { n: [1, 1], espera: (P, [us]) => Math.max(0, +us || 0) / 1e6 },
    'Serial.begin': { n: [1, 2], k: 'void', f: (P, [b]) => { P.serialBegin(b); } },
    'Serial.end': { n: [0, 0], k: 'void', f: () => {} },
    'Serial.print': { n: [1, 2], k: 'uint16', texto: [0], f: (P, vs, ks) => P.imprimir(texto(vs[0], ks[0], vs.length > 1 ? vs[1] : null)) },
    'Serial.println': { n: [0, 2], k: 'uint16', texto: [0], f: (P, vs, ks) => P.imprimir((vs.length ? texto(vs[0], ks[0], vs.length > 1 ? vs[1] : null) : '') + '\n') },
    'Serial.write': { n: [1, 1], k: 'uint16', texto: [0], f: (P, [v], [k]) => P.imprimir(k === 'str' ? v : String.fromCharCode(v & 255)) },
    'Serial.available': { n: [0, 0], k: 'int16', f: () => 0 },
    'Serial.read': { n: [0, 0], k: 'int16', f: () => -1 },
    'Serial.flush': { n: [0, 0], k: 'void', f: () => {} },
    F: { n: [1, 1], k: 'str', texto: [0], f: (P, [v]) => v },
    map: { n: [5, 5], k: 'int32', f: (P, [x, a, b, c, d]) => {
        if (b === a) throw new ErroExec('map(): o intervalo de entrada tem largura zero');
        return Math.trunc((Math.trunc(x) - Math.trunc(a)) * (Math.trunc(d) - Math.trunc(c)) / (Math.trunc(b) - Math.trunc(a))) + Math.trunc(c);
    } },
    constrain: { n: [3, 3], k: kMaior, f: (P, [x, a, b]) => (x < a ? a : x > b ? b : x) },
    min: { n: [2, 2], k: kMaior, f: (P, [a, b]) => (a < b ? a : b) },
    max: { n: [2, 2], k: kMaior, f: (P, [a, b]) => (a > b ? a : b) },
    abs: { n: [1, 1], k: kMaior, f: (P, [a]) => Math.abs(a) },
    sq: { n: [1, 1], k: kMaior, f: (P, [a]) => a * a },
    sqrt: { n: [1, 1], k: 'float', f: (P, [a]) => Math.sqrt(a) },
    pow: { n: [2, 2], k: 'float', f: (P, [a, b]) => a ** b },
    sin: { n: [1, 1], k: 'float', f: (P, [a]) => Math.sin(a) },
    cos: { n: [1, 1], k: 'float', f: (P, [a]) => Math.cos(a) },
    tan: { n: [1, 1], k: 'float', f: (P, [a]) => Math.tan(a) },
    atan2: { n: [2, 2], k: 'float', f: (P, [a, b]) => Math.atan2(a, b) },
    exp: { n: [1, 1], k: 'float', f: (P, [a]) => Math.exp(a) },
    log: { n: [1, 1], k: 'float', f: (P, [a]) => Math.log(a) },
    log10: { n: [1, 1], k: 'float', f: (P, [a]) => Math.log10(a) },
    fabs: { n: [1, 1], k: 'float', f: (P, [a]) => Math.abs(a) },
    fmod: { n: [2, 2], k: 'float', f: (P, [a, b]) => a % b },
    floor: { n: [1, 1], k: 'float', f: (P, [a]) => Math.floor(a) },
    ceil: { n: [1, 1], k: 'float', f: (P, [a]) => Math.ceil(a) },
    round: { n: [1, 1], k: 'int32', f: (P, [a]) => (a >= 0 ? Math.floor(a + 0.5) : -Math.floor(-a + 0.5)) },
    random: { n: [1, 2], k: 'int32', f: (P, vs) => {
        const [a, b] = vs.length === 1 ? [0, vs[0]] : vs;
        return b <= a ? a : a + Math.floor(Math.random() * (b - a));
    } },
    randomSeed: { n: [1, 1], k: 'void', f: () => {} },
    bitRead: { n: [2, 2], k: 'int16', f: (P, [x, b]) => (Math.floor(x / 2 ** b) & 1) },
    bit: { n: [1, 1], k: 'int32', f: (P, [b]) => 2 ** b },
    lowByte: { n: [1, 1], k: 'uint8', f: (P, [x]) => x & 255 },
    highByte: { n: [1, 1], k: 'uint8', f: (P, [x]) => (x >> 8) & 255 },
    tone: { n: [2, 3], k: 'void', f: (P, [p, f]) => { P.pwm(pinoValido(p, 'tone'), 128, f); } },
    noTone: { n: [1, 1], k: 'void', f: (P, [p]) => { P.escrever(pinoValido(p, 'noTone'), 0); } },
};

/* ==================================================================================
 * A placa (estado de execução de um Arduino da bancada)
 * ================================================================================== */

const placas = new Map();                 // id do componente → Placa
let api = null;                           // ganchos do eletrica.js (instalarArduino)

class Placa {
    constructor(id) {
        this.id = id;
        this.fonte = null;                // código compilado
        this.prog = null;
        this.erro = null;                 // { msg, linha, exec? }
        this.serial = '';
        this.serialVersao = 0;
        this.txAte = 0;
        this.baud = 0;
        this.zerar();
    }

    zerar() {
        this.modos = new Array(NPINOS).fill(0);     // 0 INPUT, 1 OUTPUT, 2 INPUT_PULLUP
        this.niveis = new Array(NPINOS).fill(0);
        this.duty = new Array(NPINOS).fill(-1);     // -1 = sem PWM; 0..1
        this.freq = new Array(NPINOS).fill(490);
        this.lidos = new Array(NPINOS).fill(0);
        this.gen = null;
        this.acordar = 0;
        this.t = 0;
        this.tUlt = -1;
        this.prof = 0;
        this.orc = 0;
        this.sobre = null;                // { pino, I }
        if (this.erro?.exec) this.erro = null;
    }

    /** Garante que o programa compilado é o do componente; recompila (e reinicia) se mudou. */
    sincronizar(codigo) {
        if (codigo === this.fonte) return;
        this.fonte = codigo;
        this.zerar();
        try { this.prog = compilar(codigo, this); this.erro = null; } catch (e) {
            this.prog = null;
            this.erro = { msg: e.message, linha: e.linha || 0 };
            if (!(e instanceof ErroSketch)) console.error(e);
        }
    }

    reiniciar() { this.zerar(); }

    // --- E/S chamadas pelo sketch ---
    modo(p, m) {
        this.modos[p] = m === 1 ? 1 : m === 2 ? 2 : 0;
        if (this.modos[p] !== 1) { this.duty[p] = -1; this.niveis[p] = 0; }
    }
    escrever(p, v) {
        this.duty[p] = -1;
        if (this.modos[p] === 1) this.niveis[p] = v ? 1 : 0;
        else this.modos[p] = v ? 2 : 0;      // como no AVR: HIGH num pino de entrada liga o pull-up
    }
    tensao(p) {
        const s = this.s, n = this.it.n;
        return s.v(n[p]) - s.v(n[TGND1]);
    }
    ler(p) {
        const v = this.tensao(p);
        if (v >= 3.0) this.lidos[p] = 1; else if (v <= 1.5) this.lidos[p] = 0;   // entre 1,5 e 3 V: indefinido (mantém)
        return this.lidos[p];
    }
    lerAnalogico(p) {
        if (p >= 0 && p <= 5) p += 14;
        if (!Number.isInteger(p) || p < 14 || p > 19) throw new ErroExec(`analogRead: o pino ${p} não é analógico (use A0–A5)`);
        const v = this.tensao(p);
        return Math.max(0, Math.min(1023, Math.floor(v / 5 * 1024)));
    }
    pwm(p, v, f = null) {
        v = Math.max(0, Math.min(255, Math.round(+v || 0)));
        this.modos[p] = 1;
        if (f) { this.freq[p] = Math.max(1, Math.min(20000, +f)); this.duty[p] = 0.5; return; }
        if (v === 0 || v === 255 || !PWM.has(p)) { this.duty[p] = -1; this.niveis[p] = v >= 128 ? 1 : 0; return; }
        this.freq[p] = p === 5 || p === 6 ? 980 : 490;
        this.duty[p] = v / 255;
    }
    serialBegin(b) { this.baud = +b || 9600; }
    imprimir(txt) {
        this.serial += txt;
        if (this.serial.length > 40000) this.serial = this.serial.slice(-30000);
        this.serialVersao++;
        this.txAte = this.t + 0.05;
        return txt.length;
    }
    limparSerial() { this.serial = ''; this.serialVersao++; }

    /** Tensão que o pino k impõe no instante t: { V, g } ou null (alta impedância). */
    saida(k, t) {
        const m = this.modos[k];
        if (m === 2) return { V: 5, g: 1 / R_PULLUP };
        if (m !== 1) return null;
        const d = this.duty[k];
        if (d >= 0) {
            const fase = (t * this.freq[k]) % 1;
            return { V: fase < d ? 5 : 0, g: 1 / R_SAIDA };
        }
        return { V: this.niveis[k] ? 5 : 0, g: 1 / R_SAIDA };
    }

    /** Nível visual de um pino: -1 entrada, 0..1 saída (PWM = ciclo de trabalho). */
    visual(k) {
        if (this.modos[k] !== 1) return this.modos[k] === 2 ? -2 : -1;
        return this.duty[k] >= 0 ? this.duty[k] : this.niveis[k];
    }

    temPWM() { return this.duty.some((d) => d > 0); }

    /** Roda o sketch durante um passo do simulador. */
    passo(s, it, dt) {
        if (!this.prog) return;
        if (s.t < this.tUlt - 1e-12) this.zerar();       // simulação voltou a t = 0: reset
        this.tUlt = s.t;
        this.s = s; this.it = it;
        this.t = s.t;
        if (this.t < this.acordar) return;
        if (!this.gen) this.gen = this.prog.principal();
        this.orc = Math.max(20, Math.min(400, Math.round(dt / 2e-6)));
        try {
            for (let volta = 0; volta < 50; volta++) {
                const r = this.gen.next();
                if (r.done) { this.prog = null; return; }
                if (r.value === FATIA) return;
                if (this.t < this.acordar || this.orc <= 0) return;
            }
        } catch (e) {
            this.erro = { msg: e instanceof ErroExec ? e.message : 'erro interno: ' + e.message, linha: 0, exec: true };
            if (!(e instanceof ErroExec)) console.error(e);
            this.prog = null;
            this.gen = null;
            this.imprimir(`\n[Arduino parou: ${this.erro.msg}]\n`);
        }
    }
}

function placaDe(c) {
    let p = placas.get(c.id);
    if (!p) { p = new Placa(c.id); placas.set(c.id, p); }
    p.sincronizar(String(c.p.codigo ?? ''));
    // limpa placas de componentes apagados
    if (api && placas.size > 1 && Math.random() < 0.001) {
        const ids = new Set(api.circ().comps.map((x) => x.id));
        for (const id of placas.keys()) if (!ids.has(id)) placas.delete(id);
    }
    return p;
}

const algumPWM = () => { for (const p of placas.values()) if (p.temPWM()) return true; return false; };

/* ==================================================================================
 * Modelo elétrico (MNA)
 * ================================================================================== */

MODELOS.arduino = {
    estampar(s, it) {
        const P = placaDe(it.c);
        const n = it.n, t = s.tSol ?? s.t;
        s.cond(n[TGND1], 0, G_GND);
        s.cond(n[TGND2], 0, G_GND);
        s.cond(n[T5V], 0, 1 / R_5V); s.fonteI(0, n[T5V], 5 / R_5V);
        s.cond(n[T3V3], 0, 1 / R_3V3); s.fonteI(0, n[T3V3], 3.3 / R_3V3);
        for (let k = 0; k < NPINOS; k++) {
            const o = P.saida(k, t);
            if (!o) continue;
            s.cond(n[k], 0, o.g);
            if (o.V) s.fonteI(0, n[k], o.V * o.g);
        }
    },
    /** Correntes que entram pelos terminais (do circuito para a placa). */
    correntes(s, it) {
        const P = placaDe(it.c);
        const n = it.n, t = s.tSol ?? s.t;
        const i = new Array(TERMS.length).fill(0);
        for (let k = 0; k < NPINOS; k++) {
            const o = P.saida(k, t);
            if (o) i[k] = o.g * (s.v(n[k]) - o.V);
        }
        i[T5V] = (s.v(n[T5V]) - 5) / R_5V;
        i[T3V3] = (s.v(n[T3V3]) - 3.3) / R_3V3;
        i[TGND1] = G_GND * s.v(n[TGND1]);
        i[TGND2] = G_GND * s.v(n[TGND2]);
        return i;
    },
    aceitar(s, it, dt) {
        if (!api || s !== api.sim()) return;      // só a simulação da bancada roda o sketch (o depurador não)
        const P = placaDe(it.c);
        // sobrecorrente nos pinos (aviso, não queima), antes de o sketch mudar as saídas
        const i = this.correntes(s, it);
        let pior = null;
        for (let k = 0; k < NPINOS; k++) if (Math.abs(i[k]) > I_MAX_PINO && (!pior || Math.abs(i[k]) > pior.I)) pior = { pino: k, I: Math.abs(i[k]) };
        if (pior) { P.sobre = pior; P.sobreAte = s.t + 0.5; } else if (P.sobre && s.t > P.sobreAte) P.sobre = null;
        P.passo(s, it, dt);
    },
};

// medidas da placa: V = 5V − GND; I = corrente total que a placa fornece
const medirOriginal = Simulador.prototype.medir;
Simulador.prototype.medir = function (it) {
    const m = medirOriginal.call(this, it);
    if (m && !m.ard && (typeof it === 'string' ? this.porId.get(it) : it)?.c.tipo === 'arduino') {
        m.ard = true;
        m.V = m.v[T5V] - m.v[TGND1];
        let I = 0;
        for (let k = 0; k <= T3V3; k++) I -= m.i[k] || 0;
        m.I = I;
    }
    return m;
};

// LED alimentado por PWM: brilho pela corrente média (o olho integra o pisca-pisca de 490 Hz)
const ledOriginal = MODELOS.led;
MODELOS.led = {
    ...ledOriginal,
    aceitar(s, it, dt) {
        ledOriginal.aceitar.call(this, s, it, dt);
        const e = it.e;
        if (placas.size && algumPWM()) {
            const i = this.correntes(s, it)[0];
            e.imed = e.imed === undefined ? i : e.imed + (i - e.imed) * Math.min(1, dt / 0.03);
        } else if (e.imed !== undefined) delete e.imed;
    },
};

/* ==================================================================================
 * Catálogo: desenho da placa
 * ================================================================================== */

function txt(c, x, y, s, extra = '', cls = '') {
    const ang = ((c.rot || 0) % 4) * 90;
    // o CSS .el-tx fixa a fonte em 12px e passaria por cima dos atributos font-size/font-style: viram style inline
    const est = [];
    extra = extra.replace(/font-size="([\d.]+)"/, (_, n) => (est.push(`font-size:${n}px`), '')).replace(/font-style="(\w+)"/, (_, v) => (est.push(`font-style:${v}`), ''));
    if (est.length) extra += ` style="${est.join(';')}"`;
    return `<g transform="translate(${x} ${y}) scale(${c.esp ? -1 : 1} 1) rotate(${-ang})"><text class="el-tx ${cls}" text-anchor="middle" dominant-baseline="central" ${extra}>${esc(s)}</text></g>`;
}

const ROT_PINO = (k) => (k >= 14 ? 'A' + (k - 14) : (PWM.has(k) ? '~' : '') + k);

const CODIGO_PADRAO = `// Pisca o LED "L" da placa (ligado ao pino 13).
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);  // acende
  delay(500);                       // espera 0,5 s
  digitalWrite(LED_BUILTIN, LOW);   // apaga
  delay(500);
}
`;

TIPOS.arduino = {
    nome: 'Arduino Uno', cat: 'Microcontroladores', prefixo: 'U', terms: TERMS, caixa: [-160, -80, 160, 80],
    params: { codigo: { rotulo: 'Código (sketch)', tipo: 'texto', padrao: CODIGO_PADRAO } },
    fonte: true,                         // fornece energia (depurador)
    pinosOpcionais: true,                // pinos sem fio não são "terminais soltos"
    ligacoes: (n) => n.map((x) => [x, 0]),
    nominal: () => 'Uno',
    desenhar(c) {
        let h = '<rect class="ard-placa" x="-156" y="-70" width="312" height="140" rx="9"/>';
        h += '<rect class="ard-usb" x="-166" y="-50" width="30" height="34" rx="2"/><rect class="ard-usb" x="-162" y="22" width="24" height="30" rx="3"/>';
        h += '<rect class="ard-chip" x="10" y="2" width="118" height="24" rx="2"/>';
        h += '<rect class="ard-header" x="-150" y="-76" width="300" height="12" rx="2"/><rect class="ard-header" x="-130" y="64" width="260" height="12" rx="2"/>';
        TERMS.forEach(([x, y], k) => {
            const cima = y < 0;
            h += `<path class="el-tr" d="M${x} ${y}V${cima ? y + 10 : y - 10}"/>`;
            if (k < NPINOS) h += `<circle class="ard-led-pino" data-pino="${k}" cx="${x}" cy="${cima ? -56 : 56}" r="3"/>`;
            h += txt(c, x, cima ? -45 : 45, k < NPINOS ? ROT_PINO(k) : TERMS[k][2], `font-size="${k < NPINOS ? 8 : 7}"`, 'ard-rot');
        });
        h += txt(c, -36, -12, 'ARDUINO', 'font-size="19" font-style="italic"', 'ard-marca');
        h += txt(c, 64, -14, 'UNO', 'font-size="12"', 'ard-marca');
        h += txt(c, 69, 14, 'ATmega328P', 'font-size="8"', 'ard-chip-tx');
        h += txt(c, -60, -30, 'DIGITAL (PWM ~)', 'font-size="7"', 'ard-rot');
        h += txt(c, -60, 30, 'POWER', 'font-size="7"', 'ard-rot');
        h += '<circle class="ard-L" cx="-118" cy="-30" r="4"/>' + txt(c, -106, -30, 'L', 'font-size="8"', 'ard-rot');
        h += '<circle class="ard-tx" cx="-118" cy="-18" r="3"/>' + txt(c, -106, -18, 'TX', 'font-size="7"', 'ard-rot');
        h += '<circle class="ard-on" cx="136" cy="-30" r="4"/>' + txt(c, 136, -19, 'ON', 'font-size="7"', 'ard-rot');
        h += txt(c, 70, 34, 'ANALOG IN', 'font-size="7"', 'ard-rot');
        return h;
    },
};
if (!CATEGORIAS.includes('Microcontroladores')) CATEGORIAS.push('Microcontroladores');

/* ==================================================================================
 * Exemplos (circuitos prontos + código)
 * ================================================================================== */

export const EXEMPLOS = {
    blink: {
        titulo: 'Blink (LED no pino 13)',
        codigo: `// Blink: pisca o LED ligado ao pino 13 (com resistor de 220 Ω).
const int LED = 13;

void setup() {
  pinMode(LED, OUTPUT);       // o pino 13 vira saída (0 V ou 5 V)
  Serial.begin(9600);
  Serial.println("Blink iniciado");
}

void loop() {
  digitalWrite(LED, HIGH);    // 5 V no pino: o LED acende
  Serial.println("aceso");
  delay(1000);                // espera 1 s
  digitalWrite(LED, LOW);     // 0 V no pino: o LED apaga
  Serial.println("apagado");
  delay(1000);
}
`,
    },
    botao: {
        titulo: 'Botão acende o LED',
        codigo: `// Botão no pino 2 com resistor de 10 kΩ para o GND (pull-down):
// solto, o pino lê LOW; apertado, o botão liga o pino aos 5 V e ele lê HIGH.
const int BOTAO = 2;
const int LED = 13;
int anterior = LOW;

void setup() {
  pinMode(BOTAO, INPUT);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int estado = digitalRead(BOTAO);
  digitalWrite(LED, estado);          // LED segue o botão
  if (estado != anterior) {           // só avisa quando muda
    if (estado == HIGH) {
      Serial.println("Botão apertado");
    } else {
      Serial.println("Botão solto");
    }
    anterior = estado;
  }
  delay(10);                          // evita ler o "repique" do contato
}
`,
    },
    pot: {
        titulo: 'Potenciômetro controla o brilho (PWM)',
        codigo: `// O potenciômetro no A0 controla o brilho do LED no pino 9.
// analogRead: 0–1023 para 0–5 V. analogWrite: PWM de 0 a 255 (só nos pinos com ~).
const int POT = A0;
const int LED = 9;
unsigned long ultimo = 0;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int leitura = analogRead(POT);
  int brilho = map(leitura, 0, 1023, 0, 255);
  analogWrite(LED, brilho);           // ciclo de trabalho = brilho / 255

  if (millis() - ultimo >= 500) {     // imprime 2 vezes por segundo
    ultimo = millis();
    float tensao = leitura * 5.0 / 1023.0;
    Serial.print("A0 = ");
    Serial.print(leitura);
    Serial.print(" (");
    Serial.print(tensao);
    Serial.print(" V)  PWM = ");
    Serial.println(brilho);
  }
  delay(5);
}
`,
    },
    semaforo: {
        titulo: 'Semáforo',
        codigo: `// Semáforo: verde 4 s, amarelo 1 s, vermelho 4 s.
const int VERMELHO = 12;
const int AMARELO = 11;
const int VERDE = 10;

void acender(int pino, int tempo) {
  digitalWrite(VERMELHO, LOW);
  digitalWrite(AMARELO, LOW);
  digitalWrite(VERDE, LOW);
  digitalWrite(pino, HIGH);
  delay(tempo);
}

void setup() {
  pinMode(VERMELHO, OUTPUT);
  pinMode(AMARELO, OUTPUT);
  pinMode(VERDE, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  Serial.println("Verde: siga");
  acender(VERDE, 4000);
  Serial.println("Amarelo: atenção");
  acender(AMARELO, 1000);
  Serial.println("Vermelho: pare");
  acender(VERMELHO, 4000);
}
`,
    },
    contador: {
        titulo: 'Contador no monitor serial',
        codigo: `// Conta de 1 a 10, calcula quadrados e médias (só monitor serial).
int total = 0;

int quadrado(int x) {
  return x * x;
}

void setup() {
  Serial.begin(9600);
  for (int i = 1; i <= 10; i++) {
    total += quadrado(i);
    Serial.print(i);
    Serial.print("² = ");
    Serial.println(quadrado(i));
  }
  float media = total / 10.0;
  Serial.print("Soma dos quadrados: ");
  Serial.println(total);
  Serial.print("Média: ");
  Serial.println(media);
}

void loop() {
  Serial.print("t = ");
  Serial.print(millis() / 1000.0, 1);
  Serial.println(" s");
  delay(1000);
}
`,
    },
};

// arduino na origem: pinos de cima em y = −80 (Dk em x = −120 + (13 − k)·20, GND em −140); embaixo em y = 80
const P_D = (k) => [-120 + (13 - k) * 20, -80];
const rota = (b, pts) => { for (let i = 0; i < pts.length - 1; i++) b.f(pts[i], pts[i + 1]); };
const ledPino = (b, k, y, cor, xLed) => {
    const [px] = P_D(k);
    const r = b.c('resistor', px + 40, y, { p: { R: 220 } });
    const l = b.c('led', xLed, y, { p: { cor } });
    rota(b, [P_D(k), [px, y]]);
    if (xLed - 40 !== px + 80) rota(b, [[px + 80, y], [xLed - 40, y]]);
    b.c('terra', xLed + 40, y);
    return { r, l };
};

CIRCUITOS.push(
    {
        id: 'arduino-blink', titulo: 'Arduino: Blink (LED no pino 13)',
        nota: 'O pino 13 vira uma fonte de 0/5 V. R = (5 − 1,8) / 14,5 mA ≈ 220 Ω. Dê dois cliques no Arduino para abrir o código e o monitor serial.',
        montar(b) {
            b.c('arduino', 0, 0, { p: { codigo: EXEMPLOS.blink.codigo } });
            b.c('terra', -140, -80, { rot: 2 });
            const { l } = ledPino(b, 13, -160, 'vermelho', 40);
            b.osc(l, 'I');
        },
    },
    {
        id: 'arduino-botao', titulo: 'Arduino: botão acende o LED',
        nota: 'Segure o botão SB1 com o mouse. Pull-down de 10 kΩ: solto, D2 lê 0 V (LOW); apertado, 5 V (HIGH).',
        montar(b) {
            b.c('arduino', 0, 0, { p: { codigo: EXEMPLOS.botao.codigo } });
            b.c('terra', -140, -80, { rot: 2 });
            ledPino(b, 13, -160, 'vermelho', 40);
            const sb = b.c('botao', 180, -200, { rot: 1 });
            const rp = b.c('resistor', 260, -80, { rot: 1, p: { R: 10000 } });
            b.c('terra', 260, -40);
            rota(b, [P_D(2), [100, -120], [180, -120]]);
            rota(b, [[180, -120], b.t(sb, 1)]);
            rota(b, [[180, -120], [260, -120]]);
            void rp;
            rota(b, [b.t(sb, 0), [300, -240], [300, 120], [-100, 120], [-100, 80]]);
        },
    },
    {
        id: 'arduino-pot', titulo: 'Arduino: potenciômetro controla o brilho (PWM)',
        nota: 'Mova o cursor do potenciômetro (painel Selecionado). A0 lê 0–1023; o pino ~9 gera PWM e o LED brilha conforme o ciclo de trabalho. O osciloscópio mostra a onda quadrada.',
        sim: { janela: 0.01 },
        montar(b) {
            b.c('arduino', 0, 0, { p: { codigo: EXEMPLOS.pot.codigo } });
            b.c('terra', -140, -80, { rot: 2 });
            const { l } = ledPino(b, 9, -160, 'verde', 120);
            const pot = b.c('potenciometro', -20, 200, { p: { R: 10000, pos: 0.5 } });
            rota(b, [b.t(pot, 0), [-100, 200], [-100, 80]]);
            rota(b, [b.t(pot, 2), [20, 160], [20, 80]]);
            b.c('terra', 20, 200);
            b.osc(l, 'I');
        },
    },
    {
        id: 'arduino-semaforo', titulo: 'Arduino: semáforo',
        nota: 'Três saídas digitais (12, 11 e 10), cada uma com seu resistor de 220 Ω. O sketch usa uma função acender(pino, tempo).',
        montar(b) {
            b.c('arduino', 0, 0, { p: { codigo: EXEMPLOS.semaforo.codigo } });
            b.c('terra', -140, -80, { rot: 2 });
            ledPino(b, 12, -280, 'vermelho', 80);
            ledPino(b, 11, -220, 'amarelo', 80);
            ledPino(b, 10, -160, 'verde', 80);
        },
    },
);

/* ==================================================================================
 * Interface: editor, monitor serial, painel e ficha
 * ================================================================================== */

const CSS = `
.ard-placa { fill: color-mix(in srgb, #00979d 34%, var(--fundo, #0b0d14)); stroke: #4fb8bd; stroke-width: 1.6; }
.el-c.queimado .ard-placa { stroke: #f2667a; }
.ard-usb { fill: #9aa3b5; stroke: #6b7080; stroke-width: 1; }
.ard-chip { fill: #1a1c22; stroke: #3b3f4c; stroke-width: 1; }
.ard-header { fill: #15171c; stroke: #2a2d36; stroke-width: 1; }
.ard-rot { fill: #e6f6f7 !important; font-weight: 600; }
.ard-marca { fill: #e6f6f7 !important; font-weight: 800; letter-spacing: .03em; }
.ard-chip-tx { fill: #8b8f9c !important; font-weight: 500; }
.ard-led-pino { fill: #24303a; stroke: #0d1116; stroke-width: 1; transition: fill .08s; }
.ard-led-pino.alto { fill: #ff5d5d; filter: drop-shadow(0 0 3px #ff5d5d); }
.ard-led-pino.entrada { fill: #24303a; stroke: #4fb8bd; }
.ard-led-pino.pullup { fill: #24303a; stroke: #facc15; }
.ard-L, .ard-tx { fill: #3a2c14; }
.ard-L.aceso { fill: #ffb547; filter: drop-shadow(0 0 4px #ffb547); }
.ard-tx.aceso { fill: #ffd166; filter: drop-shadow(0 0 3px #ffd166); }
.ard-on { fill: #3bff6e; filter: drop-shadow(0 0 3px #3bff6e); }
.el-peca svg .ard-rot, .el-peca svg .ard-marca, .el-peca svg .ard-chip-tx { display: none; }

.ard-janela { position: absolute; top: 56px; right: 12px; width: min(560px, calc(100% - 24px)); height: min(640px, calc(100% - 70px));
  display: flex; flex-direction: column; z-index: 4; background: var(--painel, #12151d); border: 1px solid var(--linha-forte, #2a2f3c);
  border-radius: 12px; box-shadow: 0 18px 50px rgba(0,0,0,.55); overflow: hidden; resize: both; min-width: 320px; min-height: 300px; }
.ard-janela[hidden] { display: none; }
.ard-cab { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid var(--linha, #232734); cursor: move; user-select: none; background: var(--painel-2, #171b25); }
.ard-cab strong { font-size: .9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ard-cab .ard-esp { flex: 1; }
.ard-cab select { max-width: 170px; font-size: .78rem; padding: 3px 6px; background: var(--fundo, #0b0d14); color: var(--texto, #e6e7eb); border: 1px solid var(--linha, #232734); border-radius: 6px; }
.ard-x { background: none; border: 0; color: var(--texto-2, #a5aab8); font-size: 1.3rem; line-height: 1; cursor: pointer; padding: 0 4px; }
.ard-editor { flex: 1 1 60%; display: flex; min-height: 120px; background: #0a0c11; position: relative; }
.ard-gutter { flex: none; width: 40px; padding: 10px 6px 10px 0; text-align: right; font: 12.5px/1.5 var(--mono, monospace); color: #4b5163; overflow: hidden; user-select: none; white-space: pre; }
.ard-gutter .erro { color: #fff; background: #b4233a; border-radius: 3px; }
.ard-codigo { flex: 1; resize: none; border: 0; outline: none; background: transparent; color: #d7dce6; font: 12.5px/1.5 var(--mono, monospace);
  padding: 10px 10px 10px 8px; tab-size: 2; white-space: pre; overflow: auto; caret-color: #facc15; }
.ard-codigo[readonly] { color: #aab0bd; }
.ard-status { padding: 6px 10px; font-size: .8rem; border-top: 1px solid var(--linha, #232734); color: var(--texto-2, #a5aab8); display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.ard-status.erro { color: #ffb3bf; background: color-mix(in srgb, #f2667a 12%, transparent); }
.ard-status.ok { color: #9be8c4; }
.ard-serial-cab { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-top: 1px solid var(--linha-forte, #2a2f3c); background: var(--painel-2, #171b25); font-size: .8rem; color: var(--texto-2, #a5aab8); }
.ard-serial-cab b { color: var(--texto, #e6e7eb); font-weight: 600; }
.ard-serial { flex: 1 1 40%; min-height: 70px; margin: 0; overflow: auto; padding: 8px 10px; background: #05070b; color: #7bd88f; font: 12px/1.45 var(--mono, monospace); white-space: pre-wrap; word-break: break-word; }
.ard-janela.so-serial .ard-editor, .ard-janela.so-serial .ard-status { display: none; }
.ard-pinos { display: grid; grid-template-columns: repeat(10, 1fr); gap: 3px; margin: 8px 0; }
.ard-pino { text-align: center; font: 10px/1.25 var(--mono, monospace); padding: 3px 0; border-radius: 5px; background: var(--painel-2, #171b25); border: 1px solid var(--linha, #232734); color: var(--texto-3, #6b7080); }
.ard-pino b { display: block; font-size: 10.5px; color: var(--texto-2, #a5aab8); }
.ard-pino.saida { border-color: #4fb8bd; color: #9fe0e3; }
.ard-pino.alto { background: color-mix(in srgb, #ff5d5d 28%, var(--painel-2, #171b25)); border-color: #ff5d5d; color: #fff; }
.ard-pino.pwm { border-color: #e879f9; color: #f5c6fb; }
.ard-erro { color: #ffb3bf; font-size: .82rem; margin: 6px 0; }
.ard-legenda { font-size: .72rem !important; color: var(--texto-3, #6b7080) !important; margin: 2px 0 6px !important; }
`;

/** Estado da placa em texto curto. */
function resumo(c) {
    const P = placas.get(c.id);
    if (!P) return '';
    if (P.erro) return P.erro.exec ? '⚠ parou (erro de execução)' : '⚠ erro no código';
    if (P.sobre) return `⚠ ${NOME_PINO(P.sobre.pino)}: ${si(P.sobre.I, 'A')} (máx. 40 mA)`;
    return '';
}

function pinosHtml(P) {
    let h = '';
    for (let k = 0; k < NPINOS; k++) {
        const v = P ? P.visual(k) : -1;
        const cls = v >= 0 ? (P.duty[k] >= 0 ? 'saida pwm' : v ? 'saida alto' : 'saida') : '';
        const est = v === -2 ? 'pull' : v === -1 ? 'in' : P.duty[k] >= 0 ? Math.round(P.duty[k] * 255) : v ? 'HIGH' : 'LOW';
        h += `<div class="ard-pino ${cls}" data-pino="${k}"><b>${NOME_PINO(k)}</b><span>${est}</span></div>`;
    }
    return h;
}

export function instalarArduino(a) {
    api = a;
    const estilo = document.createElement('style');
    estilo.id = 'ard-estilo';
    estilo.textContent = CSS;
    document.head.appendChild(estilo);
    const RO = !!a.RO;
    const porId = (id) => a.circ().comps.find((c) => c.id === id);

    /* ----- janela do editor + monitor serial ----- */
    const palco = document.getElementById('palco');
    const jan = document.createElement('div');
    jan.className = 'ard-janela';
    jan.hidden = true;
    jan.setAttribute('role', 'dialog');
    jan.setAttribute('aria-label', 'Editor do Arduino');
    jan.innerHTML = `
        <div class="ard-cab">
            <strong class="ard-titulo">Arduino</strong>
            <span class="ard-esp"></span>
            ${RO ? '' : `<select class="ard-exemplos" aria-label="Exemplos de código"><option value="">Exemplos…</option>${Object.entries(EXEMPLOS).map(([k, e]) => `<option value="${k}">${esc(e.titulo)}</option>`).join('')}</select>
            <button type="button" class="botao botao-pequeno ard-enviar" title="Compila e grava na placa (Ctrl+Enter)">▶ Enviar</button>`}
            <button type="button" class="ard-x" title="Fechar" aria-label="Fechar">×</button>
        </div>
        <div class="ard-editor">
            <div class="ard-gutter" aria-hidden="true"></div>
            <textarea class="ard-codigo" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Código do sketch" ${RO ? 'readonly' : ''}></textarea>
        </div>
        <div class="ard-status"></div>
        <div class="ard-serial-cab"><b>Monitor serial</b><span class="ard-baud"></span><span class="ard-esp" style="flex:1"></span>
            <label class="el-caixa" style="margin:0"><input type="checkbox" class="ard-rolar" checked> rolar</label>
            <button type="button" class="botao botao-fantasma botao-pequeno ard-limpar">limpar</button>
            <button type="button" class="botao botao-fantasma botao-pequeno ard-alternar" title="Mostrar só o monitor serial / o código também">só serial</button></div>
        <pre class="ard-serial" aria-live="polite"></pre>`;
    palco.appendChild(jan);
    const $j = (s) => jan.querySelector(s);
    const ta = $j('.ard-codigo'), gutter = $j('.ard-gutter'), status = $j('.ard-status'), serial = $j('.ard-serial');
    let atual = null;          // id do Arduino aberto
    let modificado = false;
    let linhaErro = 0;
    let versaoSerial = -1, serialMostrado = '';

    jan.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { fechar(); return; }
        if (e.target === ta && (e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); enviar(); return; }
        if (e.target === ta && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); enviar(); return; }
        if (e.target === ta && e.key === 'Tab' && !RO) {
            e.preventDefault();
            const { selectionStart: i, selectionEnd: f, value: v } = ta;
            if (i === f) { ta.setRangeText('  ', i, f, 'end'); } else {
                const ini = v.lastIndexOf('\n', i - 1) + 1;
                const bloco = v.slice(ini, f);
                const novo = e.shiftKey ? bloco.replace(/^ {1,2}/gm, '') : bloco.replace(/^/gm, '  ');
                ta.setRangeText(novo, ini, f, 'select');
            }
            aoEditar();
        }
        if (e.target === ta && e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !RO) {
            // mantém a indentação da linha anterior
            e.preventDefault();
            const { selectionStart: i, value: v } = ta;
            const ini = v.lastIndexOf('\n', i - 1) + 1;
            const ind = v.slice(ini, i).match(/^\s*/)[0] + (/\{\s*$/.test(v.slice(ini, i)) ? '  ' : '');
            ta.setRangeText('\n' + ind, i, ta.selectionEnd, 'end');
            aoEditar();
        }
    });
    jan.addEventListener('keyup', (e) => e.stopPropagation());
    ta.addEventListener('input', aoEditar);
    ta.addEventListener('scroll', () => { gutter.scrollTop = ta.scrollTop; });
    $j('.ard-x').addEventListener('click', fechar);
    $j('.ard-limpar').addEventListener('click', () => { const P = atual && placas.get(atual); if (P) P.limparSerial(); serial.textContent = ''; serialMostrado = ''; });
    $j('.ard-alternar').addEventListener('click', () => {
        jan.classList.toggle('so-serial');
        $j('.ard-alternar').textContent = jan.classList.contains('so-serial') ? 'ver código' : 'só serial';
    });
    $j('.ard-enviar')?.addEventListener('click', enviar);
    $j('.ard-exemplos')?.addEventListener('change', (e) => {
        const ex = EXEMPLOS[e.target.value];
        e.target.value = '';
        if (!ex) return;
        if ((modificado || ta.value.trim()) && ta.value !== ex.codigo && !confirm(`Trocar o código do editor pelo exemplo "${ex.titulo}"? (o código atual da placa só muda ao clicar em Enviar)`)) return;
        ta.value = ex.codigo;
        aoEditar();
    });
    // arrastar pela barra de título
    $j('.ard-cab').addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, select, input')) return;
        const r = jan.getBoundingClientRect(), pr = palco.getBoundingClientRect();
        const dx = e.clientX - r.left, dy = e.clientY - r.top;
        const mover = (ev) => {
            jan.style.left = Math.max(0, Math.min(pr.width - 80, ev.clientX - pr.left - dx)) + 'px';
            jan.style.top = Math.max(0, Math.min(pr.height - 40, ev.clientY - pr.top - dy)) + 'px';
            jan.style.right = 'auto';
        };
        const soltar = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); };
        window.addEventListener('pointermove', mover);
        window.addEventListener('pointerup', soltar);
    });

    function numerar() {
        const n = ta.value.split('\n').length;
        let h = '';
        for (let i = 1; i <= n; i++) h += (i === linhaErro ? `<span class="erro">${i}</span>` : i) + '\n';
        gutter.innerHTML = h;
        gutter.scrollTop = ta.scrollTop;
    }
    function aoEditar() {
        const c = atual && porId(atual);
        modificado = !!c && ta.value !== String(c.p.codigo ?? '');
        linhaErro = 0;
        numerar();
        mostrarStatus();
    }
    function mostrarStatus(msg = null, tipo = '') {
        const c = atual && porId(atual);
        const P = c && placas.get(c.id);
        status.className = 'ard-status' + (tipo ? ' ' + tipo : '');
        if (msg) { status.textContent = msg; return; }
        if (P?.erro && !modificado) {
            status.className = 'ard-status erro';
            status.textContent = P.erro.exec ? `O sketch parou: ${P.erro.msg}. Corrija e envie de novo (ou use Reset).` : `Erro${P.erro.linha ? ' na linha ' + P.erro.linha : ''}: ${P.erro.msg}`;
            return;
        }
        status.textContent = RO ? 'Somente leitura.' : modificado ? '● Código alterado — clique em ▶ Enviar (Ctrl+Enter) para gravar na placa.' : 'Código gravado na placa. Simule (▶) para rodar.';
    }

    function enviar() {
        if (RO) return;
        const c = atual && porId(atual);
        if (!c) return;
        const fonte = ta.value;
        if (fonte.length > 30000) { mostrarStatus('Código grande demais (máx. 30 000 caracteres).', 'erro'); return; }
        try { compilar(fonte, new Placa('teste')); } catch (e) {
            linhaErro = e.linha || 0;
            numerar();
            mostrarStatus(`Erro${linhaErro ? ' na linha ' + linhaErro : ''}: ${e.message}`, 'erro');
            if (linhaErro) {
                const linhas = fonte.split('\n');
                const ini = linhas.slice(0, linhaErro - 1).join('\n').length + (linhaErro > 1 ? 1 : 0);
                ta.focus();
                ta.setSelectionRange(ini, ini + (linhas[linhaErro - 1] || '').length);
            }
            return;
        }
        a.registrar();
        c.p.codigo = fonte;
        const P = placaDe(c);
        P.imprimir(`\n— sketch enviado (${fonte.length} bytes de código) —\n`);
        a.marcarAlterado();
        modificado = false;
        linhaErro = 0;
        numerar();
        mostrarStatus('Compilado e gravado. A placa reiniciou.', 'ok');
        a.aviso(`Sketch gravado em ${c.rotulo || 'Arduino'}.`);
        a.painelSelecao();
    }

    function abrir(c, soSerial = false) {
        if (!c) return;
        if (atual !== c.id || !modificado) {
            atual = c.id;
            ta.value = String(c.p.codigo ?? '');
            modificado = false;
        }
        linhaErro = placas.get(c.id)?.erro?.linha || 0;
        $j('.ard-titulo').textContent = `${c.rotulo || 'Arduino'} · Arduino Uno`;
        jan.classList.toggle('so-serial', soSerial);
        $j('.ard-alternar').textContent = soSerial ? 'ver código' : 'só serial';
        jan.hidden = false;
        versaoSerial = -1;
        numerar();
        mostrarStatus();
        if (!soSerial && !RO) ta.focus();
    }
    function fechar() {
        if (modificado && !confirm('Fechar sem enviar o código alterado para a placa?')) return;
        jan.hidden = true;
        modificado = false;
    }
    function reset(c) {
        const P = placas.get(c.id);
        if (!P) return;
        P.reiniciar();
        P.imprimir('\n— reset —\n');
        a.aviso(`${c.rotulo || 'Arduino'} reiniciado.`);
    }

    /* ----- ganchos do catálogo (usados pelo eletrica.js) ----- */
    const T = TIPOS.arduino;
    T.abrir = (c) => abrir(c);
    T.acoes = (c) => [
        { rotulo: RO ? 'Ver código (sketch)' : 'Editar código (sketch)…', acao: () => abrir(c) },
        { rotulo: 'Monitor serial', acao: () => abrir(c, true) },
        { rotulo: 'Reset da placa', acao: () => reset(c) },
    ];
    T.leitura = (c) => resumo(c);
    T.spice = (c, n, id) => [`* ${id}: Arduino Uno (simulado na bancada; não exportável para SPICE). 5V=${n[T5V]} GND=${n[TGND1]}`];
    T.ficha = (c, m) => {
        const P = placas.get(c.id);
        const linhas = [];
        if (P?.erro) linhas.push(['Estado', P.erro.exec ? 'parou: ' + P.erro.msg : 'erro no código (linha ' + P.erro.linha + ')']);
        else linhas.push(['Estado', P?.prog ? 'executando o sketch' : 'sem programa']);
        if (m) {
            linhas.push(['Tensão 5V', si(m.V, 'V')], ['Corrente fornecida', si(m.I, 'A')]);
            const saidas = [];
            for (let k = 0; k < NPINOS; k++) {
                const v = P?.visual(k) ?? -1;
                if (v >= 0) saidas.push(`${NOME_PINO(k)}=${P.duty[k] >= 0 ? 'PWM ' + Math.round(P.duty[k] * 100) + '%' : v ? '1' : '0'}`);
            }
            linhas.push(['Saídas', saidas.join(', ') || 'nenhuma']);
        }
        if (P?.sobre) linhas.push(['Atenção', `${NOME_PINO(P.sobre.pino)} com ${si(P.sobre.I, 'A')} (máx. 40 mA por pino)`]);
        return { linhas, formula: 'Saída: 0 V ou 5 V com ≈ 25 Ω internos (máx. 40 mA por pino)\nEntrada: HIGH acima de 3 V, LOW abaixo de 1,5 V\nanalogRead = V/5 × 1024 (0–1023)   PWM: Vmédia = 5 V × valor/255' };
    };
    T.painel = (c, box) => {
        const P = placaDe(c);
        const div = document.createElement('div');
        div.className = 'ard-painel';
        div.innerHTML = `${P.erro ? `<p class="ard-erro">${P.erro.exec ? 'Parou: ' : 'Erro' + (P.erro.linha ? ' na linha ' + P.erro.linha : '') + ': '}${esc(P.erro.msg)}</p>` : ''}
            <div class="lab-linha"><button type="button" class="botao botao-pequeno" data-ard="codigo">${RO ? 'Ver código' : 'Editar código'}</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" data-ard="serial">Monitor serial</button>
            <button type="button" class="botao botao-fantasma botao-pequeno" data-ard="reset" title="Reinicia o sketch (como o botão RESET da placa)">Reset</button></div>
            <div class="ard-pinos" data-ard-pinos="${c.id}">${pinosHtml(P)}</div>
            <p class="ard-legenda">Pinos: in = entrada, pull = INPUT_PULLUP, HIGH/LOW = saída, número = PWM (0–255). Dê dois cliques na placa para abrir o código.</p>`;
        const acoes = box.querySelector('.lab-linha');
        if (acoes) box.insertBefore(div, acoes); else box.appendChild(div);
        div.querySelector('[data-ard="codigo"]').addEventListener('click', () => abrir(c));
        div.querySelector('[data-ard="serial"]').addEventListener('click', () => abrir(c, true));
        div.querySelector('[data-ard="reset"]').addEventListener('click', () => reset(c));
    };

    /* ----- animação: LEDs da placa, tabela de pinos, monitor serial ----- */
    let ultimo = 0;
    const cache = new Map();
    function quadro(agora) {
        requestAnimationFrame(quadro);
        if (agora - ultimo < 60) return;
        ultimo = agora;
        const comps = a.circ().comps.filter((c) => c.tipo === 'arduino');
        for (const c of comps) {
            const P = placas.get(c.id);
            if (!P) continue;
            let el = cache.get(c.id);
            if (!el || !el.g.isConnected) {
                const g = document.querySelector(`#el-c-comps .el-c[data-id="${CSS_ESC(c.id)}"]`);
                if (!g) continue;
                el = { g, pinos: [...g.querySelectorAll('.ard-led-pino')], L: g.querySelector('.ard-L'), tx: g.querySelector('.ard-tx'), est: [] };
                cache.set(c.id, el);
            }
            el.pinos.forEach((d) => {
                const k = +d.dataset.pino;
                const v = P.visual(k);
                const cls = v === -2 ? 'ard-led-pino pullup' : v < 0 ? 'ard-led-pino entrada' : v > 0 ? 'ard-led-pino alto' : 'ard-led-pino';
                const op = v > 0 && v < 1 ? (0.25 + 0.75 * v).toFixed(2) : '1';
                if (el.est[k] !== cls + op) { el.est[k] = cls + op; d.setAttribute('class', cls); d.style.opacity = op; }
            });
            const l13 = P.visual(13);
            el.L?.classList.toggle('aceso', l13 > 0);
            if (el.L) el.L.style.opacity = l13 > 0 && l13 < 1 ? (0.3 + 0.7 * l13).toFixed(2) : '';
            el.tx?.classList.toggle('aceso', P.t < P.txAte);
            const tab = document.querySelector(`[data-ard-pinos="${CSS_ESC(c.id)}"]`);
            if (tab) { const h = pinosHtml(P); if (tab._h !== h) { tab._h = h; tab.innerHTML = h; } }
        }
        if (!jan.hidden && atual) {
            const c = porId(atual);
            if (!c) { jan.hidden = true; atual = null; return; }
            if (!modificado && document.activeElement !== ta && ta.value !== String(c.p.codigo ?? '')) { ta.value = String(c.p.codigo ?? ''); numerar(); mostrarStatus(); }
            const P = placaDe(c);
            if (P.serialVersao !== versaoSerial) {
                versaoSerial = P.serialVersao;
                if (P.serial !== serialMostrado) {
                    if (P.serial.startsWith(serialMostrado) && serialMostrado) serial.append(P.serial.slice(serialMostrado.length));
                    else serial.textContent = P.serial;
                    serialMostrado = P.serial;
                    if ($j('.ard-rolar').checked) serial.scrollTop = serial.scrollHeight;
                }
                $j('.ard-baud').textContent = P.baud ? `${P.baud} baud` : '(Serial.begin não chamado)';
                if (!modificado) mostrarStatus();
            }
        }
    }
    requestAnimationFrame(quadro);
}

const CSS_ESC = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'));

/* para testes */
export const _interno = { lexico, sintaxe, compilar, Placa, placas, texto };