/*
 * Laboratório de Matemática: leitor de expressões (sem eval).
 * compilar('2x^2 + a*sin(x)') => { f(vars) => número, variaveis: Set }. Aceita multiplicação implícita (2x, 3(x+1), x sin x),
 * ^ à direita, % ("15% de 80"), vírgula decimal quando não há parênteses de função com dois argumentos.
 */
const FUNCOES = {
    sin: Math.sin, sen: Math.sin, cos: Math.cos, tan: Math.tan, tg: Math.tan,
    asin: Math.asin, arcsen: Math.asin, acos: Math.acos, arccos: Math.acos, atan: Math.atan, arctg: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    sqrt: Math.sqrt, raiz: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, ln: Math.log, log: Math.log10, log2: Math.log2,
    exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign,
    fat: fatorial,
    mdc: (a, b) => mdc(a, b), mmc: (a, b) => (a && b ? Math.abs(a * b) / mdc(a, b) : 0),
    min: Math.min, max: Math.max,
};
const CONSTANTES = { pi: Math.PI, 'π': Math.PI, e: Math.E };
export const PARAMETROS = ['a', 'b', 'c', 'd', 'k'];

function mdc(a, b) { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) [a, b] = [b, a % b]; return a; }
function fatorial(n) { n = Math.round(n); if (n < 0 || n > 170) return NaN; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }

function preparar(txt) {
    let s = String(txt).toLowerCase().trim();
    s = s.replace(/^\s*(y|f\(x\))\s*=/, '');
    s = s.replace(/(\d+(?:[.,]\d+)?)\s*%\s*(de|of)\s*/g, '($1/100)*');
    s = s.replace(/(\d),(\d)/g, (m, a, b, i, todo) => (/\b(mdc|mmc|min|max)\(/.test(todo) ? m : a + '.' + b));
    s = s.replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/²/g, '^2').replace(/³/g, '^3').replace(/√/g, 'sqrt');
    return s;
}

function tokens(s) {
    const t = [];
    let i = 0;
    while (i < s.length) {
        const c = s[i];
        if (/\s/.test(c)) { i++; continue; }
        if (/[0-9.]/.test(c)) {
            let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
            if (s[j] === 'e' && /[-+0-9]/.test(s[j + 1] || '') && /[0-9]/.test(s[j + 1] === '-' || s[j + 1] === '+' ? s[j + 2] || '' : s[j + 1])) {
                j += 2; while (j < s.length && /[0-9]/.test(s[j])) j++;
            }
            const v = Number(s.slice(i, j));
            if (Number.isNaN(v)) throw new Error('Número inválido: ' + s.slice(i, j));
            t.push({ k: 'n', v }); i = j; continue;
        }
        if (/[a-zπ]/.test(c)) {
            let j = i; while (j < s.length && /[a-z0-9π]/.test(s[j])) j++;
            let nome = s.slice(i, j);
            // separa nomes colados (ex.: "ax" => a·x, "xsin" => x·sin): pega o maior prefixo conhecido
            while (nome) {
                let achou = null;
                for (let n = nome.length; n > 0; n--) {
                    const p = nome.slice(0, n);
                    if (FUNCOES[p] || p in CONSTANTES || p === 'x' || PARAMETROS.includes(p) || p === 'y' || p === 't') { achou = p; break; }
                }
                if (!achou) throw new Error('Não conheço “' + nome + '”');
                t.push(FUNCOES[achou] ? { k: 'f', v: achou } : { k: 'id', v: achou });
                nome = nome.slice(achou.length);
            }
            i = j; continue;
        }
        if ('+-*/^(),!'.includes(c)) { t.push({ k: c }); i++; continue; }
        throw new Error('Símbolo inesperado: ' + c);
    }
    return t;
}

export function compilar(txt) {
    const tk = tokens(preparar(txt));
    let p = 0;
    const variaveis = new Set();
    const ver = () => tk[p];
    const comer = (k) => { if (tk[p]?.k !== k) throw new Error(k === ')' ? 'Falta fechar parêntese' : 'Esperava ' + k); p++; };
    const comecaFator = (t) => t && (t.k === 'n' || t.k === 'id' || t.k === 'f' || t.k === '(');

    function soma() {
        let a = produto();
        while (ver() && (ver().k === '+' || ver().k === '-')) {
            const op = tk[p++].k, b = produto(), x = a;
            a = op === '+' ? (v) => x(v) + b(v) : (v) => x(v) - b(v);
        }
        return a;
    }
    function produto() {
        let a = unario();
        for (;;) {
            const t = ver();
            if (t && (t.k === '*' || t.k === '/')) {
                p++; const b = unario(), x = a;
                a = t.k === '*' ? (v) => x(v) * b(v) : (v) => x(v) / b(v);
            } else if (comecaFator(t)) { // multiplicação implícita
                const b = potencia(), x = a;
                a = (v) => x(v) * b(v);
            } else return a;
        }
    }
    function unario() {
        if (ver()?.k === '-') { p++; const a = unario(); return (v) => -a(v); }
        if (ver()?.k === '+') { p++; return unario(); }
        return potencia();
    }
    function potencia() {
        const base = posfixo();
        if (ver()?.k === '^') { p++; const exp = unario(); return (v) => Math.pow(base(v), exp(v)); }
        return base;
    }
    function posfixo() {
        let a = atomo();
        while (ver()?.k === '!') { p++; const x = a; a = (v) => fatorial(x(v)); }
        return a;
    }
    function atomo() {
        const t = tk[p++];
        if (!t) throw new Error('Expressão incompleta');
        if (t.k === 'n') return () => t.v;
        if (t.k === '(') { const a = soma(); comer(')'); return a; }
        if (t.k === 'id') {
            if (t.v in CONSTANTES) { const c = CONSTANTES[t.v]; return () => c; }
            variaveis.add(t.v);
            return (v) => v[t.v] ?? 0;
        }
        if (t.k === 'f') {
            const fn = FUNCOES[t.v];
            if (ver()?.k === '(') {
                p++; const args = [soma()];
                while (ver()?.k === ',') { p++; args.push(soma()); }
                comer(')');
                return (v) => fn(...args.map((g) => g(v)));
            }
            const arg = potencia(); // sin x, ln x
            return (v) => fn(arg(v));
        }
        throw new Error('Não esperava “' + t.k + '”');
    }

    if (!tk.length) throw new Error('Vazio');
    const f = soma();
    if (p < tk.length) throw new Error('Sobrou “' + (tk[p].v ?? tk[p].k) + '”');
    return { f, variaveis };
}

/** Avalia uma conta da calculadora; devolve número. */
export function calcular(txt) { return compilar(txt).f({}); }

/** Número bonito: até 10 algarismos significativos, vírgula decimal. */
export function fmt(n, casas = 10) {
    if (!Number.isFinite(n)) return Number.isNaN(n) ? 'indefinido' : (n > 0 ? '∞' : '−∞');
    if (Math.abs(n) < 1e-12) return '0';
    const s = Math.abs(n) >= 1e9 || Math.abs(n) < 1e-5 ? n.toExponential(4) : String(Number(n.toPrecision(casas)));
    return s.replace('.', ',').replace('-', '−');
}
