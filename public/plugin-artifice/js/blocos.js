/*
 * Artifice · Programar com blocos
 * Monta um programa arrastando blocos (Pointer Events: mouse e toque), gera o código em
 * Python/JavaScript/Java/C/PHP e executa passo a passo com um interpretador próprio.
 * Expressões digitadas nos blocos passam por tokenizador + parser de precedência (nada de eval).
 */

const app = document.getElementById('bl-app');
if (app) iniciar();

function iniciar() {
const $ = (id) => document.getElementById(id);
const CH_PROG = 'af-blocos-prog', CH_FEITOS = 'af-blocos-desafios';
const LIMITE = 5000;
const NOMES_LING = { python: 'Python', javascript: 'JavaScript', java: 'Java', c: 'C', php: 'PHP' };

const ler = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
// no Work Flower: além do navegador, guarda na conta (data-conta) para nunca perder o programa nem os desafios feitos
const paraConta = {};
let tConta = 0;
function enviarConta(final) {
    const url = app.dataset.conta; if (!url || !Object.keys(paraConta).length) return;
    const corpo = JSON.stringify({ itens: { ...paraConta } }); for (const k in paraConta) delete paraConta[k];
    fetch(url, { method: 'POST', keepalive: !!final && corpo.length < 60000, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '' }, body: corpo }).catch(() => { /* tenta na próxima mudança */ });
}
addEventListener('pagehide', () => enviarConta(true));
const gravar = (k, v) => {
    try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento */ }
    if (app.dataset.conta) { paraConta[k] = v; clearTimeout(tConta); tConta = setTimeout(enviarConta, 1200); }
};
const som = (n) => { try { window.artificeSom?.[n]?.(); } catch (e) { /* sem som */ } };

/* ================= definição dos blocos ================= */
// partes: texto fixo ou [campo, padrão, largura?] ; campos 'op' viram <select>
const CATS = {
    var: { nome: 'Variáveis', cor: '#f59e0b' },
    op: { nome: 'Operações', cor: '#22c55e' },
    saida: { nome: 'Saída', cor: '#38bdf8' },
    dec: { nome: 'Decisão', cor: '#a78bfa' },
    rep: { nome: 'Repetição', cor: '#f472b6' },
    func: { nome: 'Funções', cor: '#fb923c' },
    lst: { nome: 'Listas e textos', cor: '#2dd4bf' },
    dic: { nome: 'Dicionários', cor: '#eab308' },
    ctl: { nome: 'Controle avançado', cor: '#e879f9' },
};
const DEFS = {
    var: { cat: 'var', partes: ['criar', ['nome', 'x'], '=', ['valor', '0']], dica: 'Cria uma variável (uma caixinha com nome) e guarda um valor nela. Se ela já existe, troca o valor.' },
    lista: { cat: 'var', partes: ['lista', ['nome', 'nums'], '= [', ['valores', '3, 8, 1'], ']'], dica: 'Cria uma lista com vários valores separados por vírgula. As posições começam em 0: nums[0] é o primeiro.' },
    mudar: { cat: 'op', partes: ['mudar', ['nome', 'x'], ['op', '+'], ['valor', '1']], dica: 'Faz uma conta com a variável e guarda o resultado nela mesma (x = x + 1).' },
    adicionar: { cat: 'op', partes: ['adicionar', ['valor', '5'], 'ao fim de', ['lista', 'nums']], dica: 'Coloca um valor novo no fim da lista.' },
    trocar: { cat: 'op', partes: ['na lista', ['lista', 'nums'], 'posição', ['pos', '0'], 'guardar', ['valor', '9']], dica: 'Troca o valor que está numa posição da lista (a primeira posição é 0).' },
    mostrar: { cat: 'saida', partes: ['mostrar', ['expr', '"Olá!"']], dica: 'Escreve um texto ou o resultado de uma conta na saída. Texto vai entre aspas; junte partes com +.' },
    comentario: { cat: 'saida', partes: ['nota:', ['texto', 'explique aqui']], dica: 'Comentário: uma anotação para quem lê o código. Não é executado.' },
    se: { cat: 'dec', partes: ['se', ['cond', 'x > 0']], bocas: ['filhos'], dica: 'Só executa os blocos de dentro quando a condição é verdadeira.' },
    sesenao: { cat: 'dec', partes: ['se', ['cond', 'x > 0']], bocas: ['filhos', 'senao'], dica: 'Se a condição for verdadeira, executa a primeira parte; senão, a segunda.' },
    repetir: { cat: 'rep', partes: ['repetir', ['n', '3'], 'vezes'], bocas: ['filhos'], dica: 'Executa os blocos de dentro um número fixo de vezes.' },
    enquanto: { cat: 'rep', partes: ['enquanto', ['cond', 'x < 10']], bocas: ['filhos'], dica: 'Repete enquanto a condição for verdadeira. Cuidado: algo lá dentro precisa mudar, senão nunca para.' },
    para: { cat: 'rep', partes: ['para', ['var', 'i'], 'de', ['de', '1'], 'até', ['ate', '5'], 'passo', ['passo', '1']], bocas: ['filhos'], dica: 'Conta de um número até outro (incluindo o último). Passo negativo conta para trás.' },
    paracada: { cat: 'rep', partes: ['para cada', ['var', 'item'], 'em', ['lista', 'nums']], bocas: ['filhos'], dica: 'Passa por cada valor da lista, um de cada vez.' },
};
// recursos mais densos: cada um vira a forma própria da linguagem escolhida (f-string, list comprehension, match, streams…)
Object.assign(DEFS, {
    permutar: { cat: 'var', partes: ['trocar os valores de', ['nome', 'a'], 'e', ['nome2', 'b']], dica: 'Troca o conteúdo de duas variáveis numa linha (sem perder nenhum dos dois valores).' },
    formatado: { cat: 'saida', partes: ['mostrar formatado', ['modelo', 'Total: {x} itens']], dica: 'Texto com valores encaixados: o que estiver entre { } é calculado. Ex.: Olá, {nome}! Ano que vem você terá {idade + 1}.' },
    funcao: { cat: 'func', partes: ['função', ['nome', 'dobro'], '(', ['params', 'n'], ')'], bocas: ['filhos'], dica: 'Define uma função: um trecho com nome que recebe valores (parâmetros, separados por vírgula) e pode devolver um resultado. Depois, use nos campos: dobro(5). Pode chamar a si mesma (recursão).' },
    devolver: { cat: 'func', partes: ['devolver', ['valor', 'n * 2']], dica: 'Encerra a função e entrega este valor para quem chamou.' },
    executarf: { cat: 'func', partes: ['chamar', ['expr', 'dobro(5)']], dica: 'Chama uma função sem guardar o resultado (útil para funções que só mostram algo).' },
    transformar: { cat: 'lst', partes: ['nova lista', ['nome', 'dobros'], '=', ['expr', 'x * 2'], 'para cada', ['var', 'x'], 'em', ['lista', 'nums'], 'se', ['cond', 'x > 2']], dica: 'Monta uma lista nova a partir de outra numa linha: calcula a expressão para cada item que passa no "se" (deixe o "se" vazio para usar todos).' },
    ordenar: { cat: 'lst', partes: ['ordenar', ['lista', 'nums'], ['ordem', 'crescente']], dica: 'Coloca a lista em ordem (a própria lista muda). Funciona com números ou com textos.' },
    inverter: { cat: 'lst', partes: ['inverter', ['lista', 'nums']], dica: 'Vira a lista de trás para frente.' },
    remover: { cat: 'lst', partes: ['tirar o último de', ['lista', 'nums'], 'e guardar em', ['nome', 'ultimo']], dica: 'Remove o último item da lista e guarda numa variável (é assim que uma pilha funciona).' },
    dicionario: { cat: 'dic', partes: ['dicionário', ['nome', 'notas'], '= {', ['pares', '"ana": 7, "bia": 9'], '}'], dica: 'Guarda pares chave → valor. Pegue um valor com notas["ana"]; tamanho(notas) conta os pares; contem(notas, "ana") diz se a chave existe.' },
    guardarchave: { cat: 'dic', partes: ['em', ['dic', 'notas'], 'chave', ['chave', '"caio"'], 'guardar', ['valor', '8']], dica: 'Cria a chave, ou troca o valor dela se já existir.' },
    paracadachave: { cat: 'dic', partes: ['para cada', ['var', 'aluno'], '→', ['var2', 'nota'], 'em', ['dic', 'notas']], bocas: ['filhos'], dica: 'Passa por cada par do dicionário: a chave fica na primeira variável e o valor na segunda.' },
    parar: { cat: 'ctl', partes: ['parar o laço'], dica: 'Sai do laço na hora; o que falta dele não roda.' },
    continuar: { cat: 'ctl', partes: ['pular para a próxima volta'], dica: 'Pula o resto desta volta do laço e segue para a próxima.' },
    escolha: { cat: 'ctl', partes: ['escolher pelo valor de', ['expr', 'dia']], bocas: ['filhos'], dica: 'Compara um valor com vários casos. Dentro, ponha blocos "caso" e, se quiser, um "caso contrário" no fim.' },
    caso: { cat: 'ctl', partes: ['caso', ['valor', '1']], bocas: ['filhos'], dica: 'Um caso do "escolher": roda quando o valor é igual a este. Vários valores: 1, 2, 3.' },
    padrao: { cat: 'ctl', partes: ['caso contrário'], bocas: ['filhos'], dica: 'Roda quando nenhum caso do "escolher" bateu.' },
    tentar: { cat: 'ctl', partes: ['tentar'], bocas: ['filhos', 'senao'], senao: 'se der erro (a mensagem fica em erro)', dica: 'Roda os blocos de dentro; se algum der erro, em vez de parar o programa, roda a segunda parte. Atenção: em JavaScript e PHP várias contas (como dividir por zero) não geram erro de verdade.' },
});
// o nome do recurso em cada linguagem (aparece na paleta)
const NATIVO = {
    var: { python: 'x = 0', javascript: 'let', java: 'int / String', c: 'int / char*', php: '$x' },
    lista: { python: 'list [ ]', javascript: 'array [ ]', java: 'ArrayList', c: 'vetor v[ ]', php: 'array [ ]' },
    mudar: { all: '+= -= *= /=' },
    adicionar: { python: '.append()', javascript: '.push()', java: '.add()', c: 'v[n++]', php: '$v[] =' },
    trocar: { python: 'v[i] =', javascript: 'v[i] =', java: '.set()', c: 'v[i] =', php: '$v[i] =' },
    permutar: { python: 'a, b = b, a', javascript: '[a, b] = [b, a]', java: 'temporária', c: 'temporária', php: '[$a, $b] = …' },
    mostrar: { python: 'print()', javascript: 'console.log()', java: 'println()', c: 'printf()', php: 'echo' },
    formatado: { python: 'f-string', javascript: 'template `${}`', java: 'printf("%d")', c: 'printf("%d")', php: '"{$x}"' },
    comentario: { python: '#', javascript: '//', java: '//', c: '//', php: '//' },
    se: { python: 'if:', all: 'if ( )' },
    sesenao: { python: 'if / else:', all: 'if / else' },
    repetir: { python: 'range(n)', all: 'for (;;)' },
    enquanto: { all: 'while' },
    para: { python: 'for in range()', all: 'for (;;)' },
    paracada: { python: 'for in', javascript: 'for…of', java: 'for (T x : v)', c: 'for com índice', php: 'foreach' },
    funcao: { python: 'def', javascript: 'function', java: 'static int f()', c: 'int f()', php: 'function' },
    devolver: { all: 'return' },
    executarf: { all: 'f()' },
    transformar: { python: 'list comprehension', javascript: 'filter + map', java: 'stream()', c: 'laço for', php: 'array_map/filter' },
    ordenar: { python: '.sort()', javascript: '.sort(cmp)', java: 'Collections.sort', c: 'qsort', php: 'sort / rsort' },
    inverter: { python: '.reverse()', javascript: '.reverse()', java: 'Collections.reverse', c: 'troca as pontas', php: 'array_reverse' },
    remover: { python: '.pop()', javascript: '.pop()', java: '.remove()', c: 'v[--n]', php: 'array_pop' },
    dicionario: { python: 'dict { }', javascript: 'objeto { }', java: 'LinkedHashMap', c: 'vetores paralelos', php: 'array associativo' },
    guardarchave: { python: 'd[k] = v', javascript: 'd[k] = v', java: '.put(k, v)', c: 'função guardar()', php: '$d[k] = v' },
    paracadachave: { python: '.items()', javascript: 'Object.entries', java: 'entrySet()', c: 'for com índice', php: 'foreach $k => $v' },
    parar: { all: 'break' },
    continuar: { all: 'continue' },
    escolha: { python: 'match (3.10+)', php: 'switch', all: 'switch' },
    caso: { all: 'case' },
    padrao: { python: 'case _', all: 'default' },
    tentar: { python: 'try / except', c: 'não existe em C', php: 'try / catch', all: 'try / catch' },
};
const CAMPOS_NOME = new Set(['nome', 'nome2', 'var', 'var2', 'lista', 'dic']);
const OPS_MUDAR = ['+', '-', '*', '/'];
// campos que viram <select>: [valor, rótulo]
const SELECTS = {
    op: [['+', '+'], ['-', '−'], ['*', '×'], ['/', '÷']],
    ordem: [['crescente', 'crescente'], ['decrescente', 'decrescente']],
};

/* ================= estado ================= */
let seq = 1;
const novoId = () => 'b' + (seq++);
let prog = [];
let ling = Object.hasOwn(NOMES_LING, app.dataset.linguagem) ? app.dataset.linguagem : 'python';
let desafioAtivo = null;

function criarBloco(tipo, campos = {}) {
    const d = DEFS[tipo];
    const b = { id: novoId(), tipo, c: {} };
    d.partes.forEach((p) => { if (Array.isArray(p)) b.c[p[0]] = campos[p[0]] ?? p[1]; });
    (d.bocas || []).forEach((r) => { b[r] = []; });
    return b;
}
function normalizar(lista) { // valida o que veio do localStorage / exemplos
    if (!Array.isArray(lista)) return [];
    return lista.filter((b) => b && typeof b.tipo === 'string' && Object.hasOwn(DEFS, b.tipo)).map((b) => {
        const n = criarBloco(b.tipo, b.c || {});
        Object.keys(n.c).forEach((k) => { n.c[k] = String(n.c[k]).slice(0, 200); });
        (DEFS[b.tipo].bocas || []).forEach((r) => { n[r] = normalizar(b[r]); });
        return n;
    });
}
function acharPai(id, lista = prog, pai = null, ramo = 'raiz') {
    for (let i = 0; i < lista.length; i++) {
        const b = lista[i];
        if (b.id === id) return { lista, i, pai, ramo };
        for (const r of DEFS[b.tipo].bocas || []) { const a = acharPai(id, b[r], b, r); if (a) return a; }
    }
    return null;
}
function acharBloco(id) { const a = acharPai(id); return a ? a.lista[a.i] : null; }
function salvar() { gravar(CH_PROG, JSON.stringify(prog)); }

/* ================= expressões: tokenizador + parser ================= */
class ErroExpr extends Error {}
const PALAVRAS = { e: 'e', and: 'e', ou: 'ou', or: 'ou', 'não': 'nao', nao: 'nao', not: 'nao', verdadeiro: true, true: true, True: true, falso: false, false: false, False: false };

function tokenizar(s) {
    const t = []; let i = 0;
    while (i < s.length) {
        const c = s[i];
        if (/\s/.test(c)) { i++; continue; }
        if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) {
            const m = /^[0-9]*\.?[0-9]+|^[0-9]+/.exec(s.slice(i)); t.push({ k: 'num', v: Number(m[0]), txt: m[0] }); i += m[0].length; continue;
        }
        if (c === '"' || c === "'") {
            let j = i + 1, v = '';
            while (j < s.length && s[j] !== c) { if (s[j] === '\\' && j + 1 < s.length) { j++; v += s[j] === 'n' ? '\n' : s[j]; } else v += s[j]; j++; }
            if (j >= s.length) throw new ErroExpr('faltou fechar as aspas do texto');
            t.push({ k: 'str', v }); i = j + 1; continue;
        }
        const id = /^[A-Za-z_À-ÖØ-öø-ÿ][A-Za-z0-9_À-ÖØ-öø-ÿ]*/.exec(s.slice(i));
        if (id) {
            const w = id[0]; i += w.length;
            if (Object.hasOwn(PALAVRAS, w)) { const p = PALAVRAS[w]; t.push(typeof p === 'boolean' ? { k: 'bool', v: p } : { k: 'op', v: p }); } else t.push({ k: 'id', v: w });
            continue;
        }
        const dois = s.slice(i, i + 2);
        if (['==', '!=', '<=', '>=', '&&', '||'].includes(dois)) { t.push({ k: 'op', v: dois === '&&' ? 'e' : dois === '||' ? 'ou' : dois }); i += 2; continue; }
        if ('+-*/%<>()[],!'.includes(c)) { t.push({ k: 'op', v: c === '!' ? 'nao' : c }); i++; continue; }
        if (c === '=') throw new ErroExpr('para comparar use == (dois sinais de igual)');
        throw new ErroExpr(`símbolo "${c}" não reconhecido`);
    }
    return t;
}

// funções prontas (nome: quantos valores recebem); as outras chamadas são funções criadas com o bloco "função"
const FUNCOES = { tamanho: 1, soma: 1, maior: 1, menor: 1, maiusculas: 1, minusculas: 1, arredondar: 2, raiz: 1, absoluto: 1, potencia: 2,
    contem: 2, posicao: 2, juntar: 2, texto: 1, inteiro: 1, quando: 3, fatia: 3 };
function analisar(src) {
    const txt = String(src ?? '').trim();
    if (!txt) throw new ErroExpr('campo vazio');
    const t = tokenizar(txt); let p = 0;
    const ver = (v) => t[p] && t[p].k === 'op' && t[p].v === v;
    const pegar = (v) => { if (!ver(v)) throw new ErroExpr(`esperava "${v}"`); p++; };
    const NIVEIS = [['ou'], ['e'], null, ['==', '!=', '<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
    function bin(n) {
        if (n === 2) { if (ver('nao')) { p++; return { t: 'un', op: 'nao', a: bin(2) }; } return bin(3); }
        if (n === 6) return unario();
        let a = bin(n + 1);
        while (t[p] && t[p].k === 'op' && NIVEIS[n].includes(t[p].v)) { const op = t[p++].v; a = { t: 'bin', op, a, b: bin(n + 1) }; }
        return a;
    }
    function unario() { if (ver('-')) { p++; return { t: 'un', op: '-', a: unario() }; } if (ver('+')) { p++; return unario(); } return posfixo(); }
    function posfixo() {
        let a = primario();
        while (ver('[')) { p++; const i = bin(0); pegar(']'); a = { t: 'idx', a, i }; }
        return a;
    }
    function primario() {
        const k = t[p];
        if (!k) throw new ErroExpr('a expressão terminou antes da hora');
        p++;
        if (k.k === 'num') return { t: 'num', v: k.v, int: !k.txt.includes('.') };
        if (k.k === 'str') return { t: 'str', v: k.v };
        if (k.k === 'bool') return { t: 'bool', v: k.v };
        if (k.k === 'id') {
            if (ver('(')) {
                p++; const args = []; if (!ver(')')) { args.push(bin(0)); while (ver(',')) { p++; args.push(bin(0)); } }
                pegar(')');
                const q = FUNCOES[k.v];
                if (q !== undefined && args.length !== q) throw new ErroExpr(`${k.v}() recebe ${q} valor${q === 1 ? '' : 'es'}`);
                return { t: 'call', f: k.v, args };
            }
            return { t: 'var', n: k.v };
        }
        if (k.v === '(') { const e = bin(0); pegar(')'); return { t: 'par', a: e }; }
        throw new ErroExpr(`"${k.v}" fora do lugar`);
    }
    const r = bin(0);
    if (p < t.length) throw new ErroExpr(`sobrou "${t[p].v}" no fim`);
    return r;
}
function analisarLista(src) { // "3, 8, 1" → [ast...]
    const txt = String(src ?? '').trim();
    if (!txt) return [];
    const partes = []; let prof = 0, aspas = null, ini = 0;
    for (let i = 0; i < txt.length; i++) {
        const c = txt[i];
        if (aspas) { if (c === '\\') i++; else if (c === aspas) aspas = null; continue; }
        if (c === '"' || c === "'") aspas = c; else if (c === '(' || c === '[') prof++; else if (c === ')' || c === ']') prof--;
        else if (c === ',' && prof === 0) { partes.push(txt.slice(ini, i)); ini = i + 1; }
    }
    partes.push(txt.slice(ini));
    return partes.map(analisar);
}
const semPar = (e) => (e.t === 'par' ? semPar(e.a) : e);

/* ================= interpretador ================= */
class ErroBloco extends Error { constructor(msg, id) { super(msg); this.id = id; } }
let vars = new Map();

const ehNum = (v) => typeof v === 'number';
function nomeTipo(v) { return v instanceof Map ? 'dicionário' : Array.isArray(v) ? 'lista' : typeof v === 'string' ? 'texto' : typeof v === 'boolean' ? 'verdadeiro/falso' : v == null ? 'nada' : 'número'; }
function formatar(v, dentro = false) {
    if (v == null) return { python: 'None', javascript: 'undefined', java: 'null', c: '0', php: '' }[ling];
    if (Array.isArray(v)) return '[' + v.map((x) => formatar(x, true)).join(', ') + ']';
    if (v instanceof Map) {
        const pares = [...v].map(([k, x]) => [formatar(k, true), formatar(x, true)]);
        if (ling === 'java') return '{' + pares.map(([k, x]) => `${k.replace(/^"|"$/g, '')}=${x.replace(/^"|"$/g, '')}`).join(', ') + '}';
        if (ling === 'php') return '{' + pares.map(([k, x]) => `${k}:${x}`).join(',') + '}';
        if (ling === 'javascript') return '{ ' + pares.map(([k, x]) => `${k.replace(/^"([A-Za-z_]\w*)"$/, '$1')}: ${x}`).join(', ') + ' }';
        return '{' + pares.map(([k, x]) => `${k}: ${x}`).join(', ') + '}';
    }
    if (typeof v === 'string') return dentro ? (ling === 'python' ? `'${v}'` : `"${v}"`) : v;
    if (typeof v === 'boolean') return ling === 'python' ? (v ? 'True' : 'False') : (ling === 'c' || ling === 'php') ? (v ? '1' : (ling === 'php' && !dentro ? '' : '0')) : String(v);
    if (ehNum(v) && !Number.isFinite(v)) return String(v);
    return String(v);
}
function verdade(v) { if (Array.isArray(v)) return v.length > 0; if (v instanceof Map) return v.size > 0; return !!v; }

function avaliar(e) {
    switch (e.t) {
        case 'num': case 'str': case 'bool': return e.v;
        case 'par': return avaliar(e.a);
        case 'var':
            if (!temVar(e.n)) throw new ErroExpr(`a variável "${e.n}" ainda não foi criada${profundidade ? ' (dentro da função só valem os parâmetros e o que ela mesma criou ou o que existe fora dela)' : ''}`);
            return lerVar(e.n);
        case 'idx': {
            const l = avaliar(e.a), i = avaliar(e.i);
            if (l instanceof Map) {
                if (!l.has(i)) throw new ErroExpr(`a chave ${formatar(i, true)} não existe no dicionário`);
                return l.get(i);
            }
            if (!Array.isArray(l) && typeof l !== 'string') throw new ErroExpr('só dá para usar [posição] em listas');
            if (!Number.isInteger(i)) throw new ErroExpr('a posição precisa ser um número inteiro');
            if (i < 0 || i >= l.length) throw new ErroExpr(`a posição ${i} não existe (a lista tem ${l.length} ${l.length === 1 ? 'item' : 'itens'}, posições 0 a ${l.length - 1})`);
            return l[i];
        }
        case 'call': return chamarFuncao(e);

        case 'un': {
            const a = avaliar(e.a);
            if (e.op === 'nao') return !verdade(a);
            if (!ehNum(a)) throw new ErroExpr(`não dá para pôr sinal de menos em ${nomeTipo(a)}`);
            return -a;
        }
        case 'bin': {
            if (e.op === 'e') return verdade(avaliar(e.a)) ? verdade(avaliar(e.b)) : false;
            if (e.op === 'ou') return verdade(avaliar(e.a)) ? true : verdade(avaliar(e.b));
            const a = avaliar(e.a), b = avaliar(e.b);
            switch (e.op) {
                case '+':
                    if (typeof a === 'string' || typeof b === 'string') return formatar(a) + formatar(b);
                    if (ehNum(a) && ehNum(b)) return a + b;
                    throw new ErroExpr(`não dá para somar ${nomeTipo(a)} com ${nomeTipo(b)}`);
                case '==': return igual(a, b);
                case '!=': return !igual(a, b);
            }
            if (['<', '>', '<=', '>='].includes(e.op)) {
                if (!((ehNum(a) && ehNum(b)) || (typeof a === 'string' && typeof b === 'string'))) throw new ErroExpr(`não dá para comparar ${nomeTipo(a)} com ${nomeTipo(b)}`);
                return e.op === '<' ? a < b : e.op === '>' ? a > b : e.op === '<=' ? a <= b : a >= b;
            }
            if (!ehNum(a) || !ehNum(b)) throw new ErroExpr(`a conta "${e.op}" só funciona com números (veio ${nomeTipo(a)} e ${nomeTipo(b)})`);
            if ((e.op === '/' || e.op === '%') && b === 0) throw new ErroExpr('divisão por zero');
            if (e.op === '-') return a - b;
            if (e.op === '*') return a * b;
            if (e.op === '/') return a / b;
            return a % b;
        }
    }
    throw new ErroExpr('expressão inválida');
}
function igual(a, b) { return Array.isArray(a) && Array.isArray(b) ? JSON.stringify(a) === JSON.stringify(b) : a === b; }

function exprDe(b, campo) {
    try { return analisar(b.c[campo]); } catch (e) { throw new ErroBloco(`Erro em "${b.c[campo]}": ${e.message}`, b.id); }
}
function aval(b, campo) {
    const ast = exprDe(b, campo);
    try { return avaliar(ast); } catch (e) { if (e instanceof ErroExpr) throw new ErroBloco(e.message[0].toUpperCase() + e.message.slice(1) + '.', b.id); throw e; }
}
function nomeValido(b, campo) {
    const n = String(b.c[campo] || '').trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(n)) throw new ErroBloco(`"${n || '(vazio)'}" não serve como nome: use letras sem acento, números e _, começando por letra.`, b.id);
    if (RESERVADAS.has(n)) throw new ErroBloco(`"${n}" é uma palavra reservada das linguagens; escolha outro nome.`, b.id);
    return n;
}
function listaDe(b, campo) {
    const n = nomeValido(b, campo);
    if (!temVar(n)) throw new ErroBloco(`A lista "${n}" ainda não foi criada.`, b.id);
    const l = lerVar(n);
    if (!Array.isArray(l)) throw new ErroBloco(`"${n}" não é uma lista.`, b.id);
    return { n, l };
}
function numero(b, campo, v) {
    if (!ehNum(v)) throw new ErroBloco(`O campo "${b.c[campo]}" precisa dar um número (deu ${nomeTipo(v)}).`, b.id);
    return v;
}
const mudou = new Set();
function definir(n, v) { vars.set(n, v); mudou.add(n); }

/* ---------- funções, laços com parar/continuar, dicionários ---------- */
const PARAR = { sinal: 'parar' }, CONTINUAR = { sinal: 'continuar' };
class Retorno { constructor(v) { this.v = v; } }
let funcs = new Map(), globais = vars, profundidade = 0, lacos = 0, passosFunc = 0;
// dentro de uma função valem as variáveis dela e, para ler, as de fora
function temVar(n) { return vars.has(n) || (vars !== globais && globais.has(n)); }
function lerVar(n) { return vars.has(n) ? vars.get(n) : globais.get(n); }
function zerarFuncoes() { funcs = new Map(); globais = vars; profundidade = 0; lacos = 0; passosFunc = 0; }

/** corpo de um laço: devolve PARAR quando um "parar o laço" saiu dele */
function* corpoLaco(lista) {
    lacos++;
    try { yield* executar(lista); } catch (s) { if (s === PARAR) return PARAR; if (s !== CONTINUAR) throw s; } finally { lacos--; }
    return null;
}

function chamarUsuario(f, args) {
    const fn = funcs.get(f);
    if (!fn) throw new ErroExpr(`a função "${f}" ainda não existe (crie com o bloco "função" antes de chamar). Prontas: ${Object.keys(FUNCOES).join(', ')}`);
    if (args.length !== fn.params.length) throw new ErroExpr(`${f}() recebe ${fn.params.length} valor${fn.params.length === 1 ? '' : 'es'}, mas veio ${args.length}`);
    if (profundidade >= 200) throw new ErroExpr(`a função ${f}() se chamou vezes demais em sequência (recursão sem fim?)`);
    const salvo = vars, lacosAntes = lacos;
    vars = new Map(fn.params.map((p, i) => [p, args[i]]));
    profundidade++; lacos = 0;
    try {
        const g = executar(fn.corpo);
        while (!g.next().done) if (++passosFunc > LIMITE * 4) throw new ErroExpr(`a função ${f}() rodou passos demais (laço infinito?)`);
        return null;
    } catch (s) {
        if (s instanceof Retorno) return s.v;
        throw s;
    } finally { vars = salvo; profundidade--; lacos = lacosAntes; }
}

function chamarFuncao(e) {
    if (e.f === 'quando') return verdade(avaliar(e.args[0])) ? avaliar(e.args[1]) : avaliar(e.args[2]);
    if (!Object.hasOwn(FUNCOES, e.f)) return chamarUsuario(e.f, e.args.map(avaliar));
    const [x, y, z] = e.args.map(avaliar);
    const num = (v) => { if (!ehNum(v)) throw new ErroExpr(`${e.f}() precisa de número (veio ${nomeTipo(v)})`); return v; };
    const lista = (v) => { if (!Array.isArray(v)) throw new ErroExpr(`${e.f}() precisa de uma lista (veio ${nomeTipo(v)})`); return v; };
    switch (e.f) {
        case 'tamanho':
            if (x instanceof Map) return x.size;
            if (!Array.isArray(x) && typeof x !== 'string') throw new ErroExpr('tamanho() precisa de uma lista, texto ou dicionário');
            return x.length;
        case 'soma': { const l = lista(x); if (!l.every(ehNum)) throw new ErroExpr('soma() só funciona com lista de números'); return l.reduce((s, v) => s + v, 0); }
        case 'maior': case 'menor': {
            const l = lista(x); if (!l.length) throw new ErroExpr(`${e.f}() de uma lista vazia`);
            return l.reduce((m, v) => ((e.f === 'maior' ? v > m : v < m) ? v : m));
        }
        case 'maiusculas': case 'minusculas':
            if (typeof x !== 'string') throw new ErroExpr(`${e.f}() precisa de um texto`);
            return e.f === 'maiusculas' ? x.toUpperCase() : x.toLowerCase();
        case 'arredondar': { num(x); if (!Number.isInteger(y) || y < 0) throw new ErroExpr('arredondar(x, casas): casas precisa ser um inteiro ≥ 0'); const k = 10 ** y; return Math.round(x * k) / k; }
        case 'raiz': if (num(x) < 0) throw new ErroExpr('raiz de número negativo'); return Math.sqrt(x);
        case 'absoluto': return Math.abs(num(x));
        case 'potencia': return num(x) ** num(y);
        case 'contem':
            if (x instanceof Map) return x.has(y);
            if (typeof x === 'string') { if (typeof y !== 'string') throw new ErroExpr('contem(texto, pedaço): o pedaço precisa ser texto'); return x.includes(y); }
            return lista(x).some((v) => igual(v, y));
        case 'posicao': return lista(x).findIndex((v) => igual(v, y));
        case 'juntar': if (typeof y !== 'string') throw new ErroExpr('juntar(lista, separador): o separador é um texto, como ", "'); return lista(x).map((v) => formatar(v)).join(y);
        case 'texto': return formatar(x);
        case 'inteiro':
            if (typeof x === 'string') { if (!/^\s*-?\d+\s*$/.test(x)) throw new ErroExpr(`"${x}" não é um número inteiro`); return Number(x); }
            return Math.trunc(num(x));
        case 'fatia':
            if (!Array.isArray(x) && typeof x !== 'string') throw new ErroExpr('fatia(lista, de, até) precisa de uma lista ou texto');
            if (!Number.isInteger(y) || !Number.isInteger(z)) throw new ErroExpr('fatia(lista, de, até): as posições são inteiras');
            return x.slice(y, z);
    }
    throw new ErroExpr(`função "${e.f}" desconhecida`);
}

function dicDe(b, campo) {
    const n = nomeValido(b, campo);
    if (!temVar(n)) throw new ErroBloco(`O dicionário "${n}" ainda não foi criado.`, b.id);
    const d = lerVar(n);
    if (!(d instanceof Map)) throw new ErroBloco(`"${n}" não é um dicionário.`, b.id);
    return { n, d };
}
/** "Olá, {nome}!" → [{s:'Olá, '}, {e: ast}, {s:'!'}] */
function partesModelo(txt) {
    const s = String(txt ?? ''), partes = [];
    let buf = '', i = 0;
    while (i < s.length) {
        const ch = s[i];
        if (ch === '{') {
            const j = s.indexOf('}', i);
            if (j < 0) throw new ErroExpr('faltou fechar a chave }');
            if (buf) partes.push({ s: buf });
            buf = ''; partes.push({ e: analisar(s.slice(i + 1, j)) }); i = j + 1; continue;
        }
        if (ch === '}') throw new ErroExpr('tem uma } sem a { de abertura');
        buf += ch; i++;
    }
    if (buf) partes.push({ s: buf });
    return partes;
}
/** divide no separador, fora de aspas, parênteses e colchetes */
function dividirTopo(txt, sep) {
    const partes = []; let prof = 0, aspas = null, ini = 0;
    for (let i = 0; i < txt.length; i++) {
        const c = txt[i];
        if (aspas) { if (c === '\\') i++; else if (c === aspas) aspas = null; continue; }
        if (c === '"' || c === "'") aspas = c; else if (c === '(' || c === '[') prof++; else if (c === ')' || c === ']') prof--;
        else if (c === sep && prof === 0) { partes.push(txt.slice(ini, i)); ini = i + 1; }
    }
    partes.push(txt.slice(ini));
    return partes;
}
/** '"ana": 7, "bia": 9' → [[ast chave, ast valor], …] */
function analisarPares(src) {
    const txt = String(src ?? '').trim();
    if (!txt) return [];
    return dividirTopo(txt, ',').map((par) => {
        const kv = dividirTopo(par, ':');
        if (kv.length !== 2) throw new ErroExpr(`"${par.trim()}" não está no formato chave: valor`);
        return [analisar(kv[0]), analisar(kv[1])];
    });
}

function* executar(lista) {
    for (const b of lista) {
        const c = b.c;
        switch (b.tipo) {
            case 'comentario': break;
            case 'var': definir(nomeValido(b, 'nome'), aval(b, 'valor')); yield b.id; break;
            case 'lista': {
                const n = nomeValido(b, 'nome'); let asts;
                try { asts = analisarLista(c.valores); } catch (e) { throw new ErroBloco(`Erro na lista: ${e.message}.`, b.id); }
                try { definir(n, asts.map(avaliar)); } catch (e) { if (e instanceof ErroExpr) throw new ErroBloco(e.message + '.', b.id); throw e; }
                yield b.id; break;
            }
            case 'mudar': {
                const n = nomeValido(b, 'nome');
                if (!temVar(n)) throw new ErroBloco(`A variável "${n}" ainda não foi criada. Use antes um bloco "criar".`, b.id);
                const v = aval(b, 'valor'), op = OPS_MUDAR.includes(c.op) ? c.op : '+';
                let r;
                try { r = avaliar({ t: 'bin', op, a: { t: 'var', n }, b: { t: typeof v === 'string' ? 'str' : typeof v === 'boolean' ? 'bool' : 'num', v } }); }
                catch (e) { throw new ErroBloco(e.message[0].toUpperCase() + e.message.slice(1) + '.', b.id); }
                definir(n, r); yield b.id; break;
            }
            case 'adicionar': { const v = aval(b, 'valor'); const { n, l } = listaDe(b, 'lista'); l.push(v); mudou.add(n); yield b.id; break; }
            case 'trocar': {
                const { n, l } = listaDe(b, 'lista'); const i = aval(b, 'pos'); const v = aval(b, 'valor');
                if (!Number.isInteger(i) || i < 0 || i >= l.length) throw new ErroBloco(`A posição ${formatar(i)} não existe na lista "${n}" (posições 0 a ${l.length - 1}).`, b.id);
                l[i] = v; mudou.add(n); yield b.id; break;
            }
            case 'mostrar': escrever(formatar(aval(b, 'expr'))); yield b.id; break;
            case 'se': { const v = verdade(aval(b, 'cond')); yield b.id; if (v) yield* executar(b.filhos); break; }
            case 'sesenao': { const v = verdade(aval(b, 'cond')); yield b.id; yield* executar(v ? b.filhos : b.senao); break; }
            case 'repetir': {
                const n = numero(b, 'n', aval(b, 'n'));
                for (let k = 0; k < n; k++) { yield b.id; if ((yield* corpoLaco(b.filhos)) === PARAR) break; }
                yield b.id; break;
            }
            case 'enquanto': {
                while (true) { const v = verdade(aval(b, 'cond')); yield b.id; if (!v) break; if ((yield* corpoLaco(b.filhos)) === PARAR) break; }
                break;
            }
            case 'para': {
                const n = nomeValido(b, 'var');
                const de = numero(b, 'de', aval(b, 'de')), ate = numero(b, 'ate', aval(b, 'ate')), passo = numero(b, 'passo', aval(b, 'passo'));
                if (passo === 0) throw new ErroBloco('O passo não pode ser 0 (a contagem nunca andaria).', b.id);
                for (let i = de; passo > 0 ? i <= ate : i >= ate; i += passo) { definir(n, i); yield b.id; if ((yield* corpoLaco(b.filhos)) === PARAR) break; }
                yield b.id; break;
            }
            case 'paracada': {
                const n = nomeValido(b, 'var'); const { l } = listaDe(b, 'lista');
                for (const v of [...l]) { definir(n, v); yield b.id; if ((yield* corpoLaco(b.filhos)) === PARAR) break; }
                yield b.id; break;
            }
            case 'funcao': {
                const nome = nomeValido(b, 'nome');
                if (Object.hasOwn(FUNCOES, nome)) throw new ErroBloco(`"${nome}" já é uma função pronta; escolha outro nome.`, b.id);
                const params = String(c.params || '').split(',').map((x) => x.trim()).filter(Boolean);
                params.forEach((p) => { if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(p) || RESERVADAS.has(p)) throw new ErroBloco(`"${p}" não serve como nome de parâmetro.`, b.id); });
                funcs.set(nome, { params, corpo: b.filhos }); yield b.id; break;
            }
            case 'devolver':
                if (!profundidade) throw new ErroBloco('"devolver" só funciona dentro de uma função.', b.id);
                throw new Retorno(aval(b, 'valor'));
            case 'executarf': aval(b, 'expr'); yield b.id; break;
            case 'permutar': {
                const a = nomeValido(b, 'nome'), d = nomeValido(b, 'nome2');
                for (const x of [a, d]) if (!temVar(x)) throw new ErroBloco(`A variável "${x}" ainda não foi criada.`, b.id);
                const va = lerVar(a); definir(a, lerVar(d)); definir(d, va); yield b.id; break;
            }
            case 'formatado': {
                let partes; try { partes = partesModelo(c.modelo); } catch (e) { throw new ErroBloco(`Erro no modelo: ${e.message}.`, b.id); }
                let txt = '';
                try { for (const p of partes) txt += p.e ? formatar(avaliar(p.e)) : p.s; }
                catch (e) { if (e instanceof ErroExpr) throw new ErroBloco(e.message[0].toUpperCase() + e.message.slice(1) + '.', b.id); throw e; }
                escrever(txt); yield b.id; break;
            }
            case 'transformar': {
                const nome = nomeValido(b, 'nome'), x = nomeValido(b, 'var'); const { l } = listaDe(b, 'lista');
                const expr = exprDe(b, 'expr'), cond = String(c.cond || '').trim() ? exprDe(b, 'cond') : null;
                const tinha = vars.has(x), antes = vars.get(x), r = [];
                try { for (const item of l) { vars.set(x, item); if (!cond || verdade(avaliar(cond))) r.push(avaliar(expr)); } }
                catch (e) { if (e instanceof ErroExpr) throw new ErroBloco(e.message[0].toUpperCase() + e.message.slice(1) + '.', b.id); throw e; }
                finally { if (tinha) vars.set(x, antes); else vars.delete(x); }
                definir(nome, r); yield b.id; break;
            }
            case 'ordenar': {
                const { n, l } = listaDe(b, 'lista');
                if (!(l.every(ehNum) || l.every((v) => typeof v === 'string'))) throw new ErroBloco('Só dá para ordenar listas só de números ou só de textos.', b.id);
                l.sort((a, d) => (ehNum(a) ? a - d : a < d ? -1 : a > d ? 1 : 0));
                if (c.ordem === 'decrescente') l.reverse();
                mudou.add(n); yield b.id; break;
            }
            case 'inverter': { const { n, l } = listaDe(b, 'lista'); l.reverse(); mudou.add(n); yield b.id; break; }
            case 'remover': {
                const { n, l } = listaDe(b, 'lista');
                if (!l.length) throw new ErroBloco(`A lista "${n}" está vazia: não há o que tirar.`, b.id);
                const v = l.pop(); mudou.add(n); definir(nomeValido(b, 'nome'), v); yield b.id; break;
            }
            case 'dicionario': {
                const n = nomeValido(b, 'nome'); let pares;
                try { pares = analisarPares(c.pares); } catch (e) { throw new ErroBloco(`Erro no dicionário: ${e.message}.`, b.id); }
                const d = new Map();
                try {
                    for (const [k, v] of pares) {
                        const kk = avaliar(k);
                        if (typeof kk !== 'string' && !ehNum(kk)) throw new ErroExpr('a chave precisa ser texto ou número');
                        d.set(kk, avaliar(v));
                    }
                } catch (e) { if (e instanceof ErroExpr) throw new ErroBloco(e.message[0].toUpperCase() + e.message.slice(1) + '.', b.id); throw e; }
                definir(n, d); yield b.id; break;
            }
            case 'guardarchave': {
                const { n, d } = dicDe(b, 'dic'); const k = aval(b, 'chave');
                if (typeof k !== 'string' && !ehNum(k)) throw new ErroBloco('A chave precisa ser texto ou número.', b.id);
                d.set(k, aval(b, 'valor')); mudou.add(n); yield b.id; break;
            }
            case 'paracadachave': {
                const k = nomeValido(b, 'var'), v = nomeValido(b, 'var2'); const { d } = dicDe(b, 'dic');
                for (const [kk, vv] of [...d]) { definir(k, kk); definir(v, vv); yield b.id; if ((yield* corpoLaco(b.filhos)) === PARAR) break; }
                yield b.id; break;
            }
            case 'parar': case 'continuar':
                if (!lacos) throw new ErroBloco(`"${b.tipo === 'parar' ? 'parar o laço' : 'pular para a próxima volta'}" só funciona dentro de um laço (repetir, enquanto, para…).`, b.id);
                yield b.id;
                throw b.tipo === 'parar' ? PARAR : CONTINUAR;
            case 'escolha': {
                const v = aval(b, 'expr'); yield b.id;
                let achou = null;
                for (const k of b.filhos) {
                    if (k.tipo === 'padrao') continue;
                    if (k.tipo !== 'caso') throw new ErroBloco('Dentro de "escolher" só cabem blocos "caso" e "caso contrário".', k.id);
                    let vals; try { vals = analisarLista(k.c.valor).map(avaliar); } catch (e) { throw new ErroBloco(`Erro no caso: ${e.message}.`, k.id); }
                    if (vals.some((x) => igual(x, v))) { achou = k; break; }
                }
                achou = achou || b.filhos.find((k) => k.tipo === 'padrao');
                if (achou) { yield achou.id; yield* executar(achou.filhos); }
                break;
            }
            case 'caso': case 'padrao':
                throw new ErroBloco(`O bloco "${b.tipo === 'caso' ? 'caso' : 'caso contrário'}" precisa ficar dentro de um "escolher".`, b.id);
            case 'tentar': {
                yield b.id;
                try { yield* executar(b.filhos); } catch (e) {
                    if (!(e instanceof ErroBloco)) throw e;
                    definir('erro', e.message); yield* executar(b.senao);
                }
                break;
            }
        }
    }
}

/* ================= geração de código ================= */
const RESERVADAS = new Set(('and or not if else elif while for in range def return print True False None class import from pass break continue lambda '
    + 'let const var function console true false null undefined new this typeof switch case default do try catch finally throw '
    + 'int double float char long short void String boolean public private static final main System echo array list foreach as '
    + 'struct return sizeof unsigned signed e ou nao verdadeiro falso tamanho').split(' '));

const PREC = { ou: 1, e: 2, '==': 4, '!=': 4, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };

// tipos: 'int' | 'double' | 'str' | 'bool' | 'lista:<elem>'
function tipoDe(e, tipos) {
    switch (e.t) {
        case 'num': return e.int ? 'int' : 'double';
        case 'str': return 'str';
        case 'bool': return 'bool';
        case 'par': return tipoDe(e.a, tipos);
        case 'var': return tipos.get(e.n) || 'int';
        case 'idx': { const t = tipoDe(e.a, tipos); return t.startsWith('lista:') ? t.slice(6) : t.startsWith('dic:') ? t.slice(4) : t === 'str' ? 'str' : 'int'; }
        case 'call': return tipoChamada(e, tipos);
        case 'un': return e.op === 'nao' ? 'bool' : tipoDe(e.a, tipos);
        case 'bin': {
            if (PREC[e.op] <= 4) return 'bool';
            const a = tipoDe(e.a, tipos), b = tipoDe(e.b, tipos);
            if (e.op === '+' && (a === 'str' || b === 'str')) return 'str';
            if (e.op === '/' ) return 'double';
            return a === 'double' || b === 'double' ? 'double' : 'int';
        }
    }
    return 'int';
}

// o que o código gerado precisa no topo (import math, java.util.stream, funções auxiliares em C…) e as assinaturas das funções criadas
let usos = new Set(), assinaturas = new Map();

function tipoChamada(e, tipos) {
    const t0 = e.args[0] ? tipoDe(e.args[0], tipos) : 'int';
    const elem = t0.startsWith('lista:') ? t0.slice(6) : 'int';
    switch (e.f) {
        case 'tamanho': case 'posicao': case 'inteiro': return 'int';
        case 'soma': case 'maior': case 'menor': return elem;
        case 'maiusculas': case 'minusculas': case 'juntar': case 'texto': return 'str';
        case 'arredondar': case 'raiz': return 'double';
        case 'absoluto': return t0 === 'double' ? 'double' : 'int';
        case 'potencia': return t0 === 'int' && tipoDe(e.args[1], tipos) === 'int' ? 'int' : 'double';
        case 'contem': return 'bool';
        case 'quando': return tipoDe(e.args[1], tipos);
        case 'fatia': return t0;
    }
    const r = assinaturas.get(e.f)?.ret;
    return r && r !== 'void' ? r : 'int';
}

/** chamadas: as funções prontas viram a forma de cada linguagem; as criadas pelo aluno ficam como estão */
function gerarChamada(e, L, tipos, pai) {
    const g = (x, p = 0) => gerarExpr(x, L, tipos, p);
    const A = e.args, a = A[0], b = A[1];
    const t0 = a ? tipoDe(a, tipos) : 'int', ehDic = t0.startsWith('dic:'), ehTxt = t0 === 'str';
    const elem = t0.startsWith('lista:') ? t0.slice(6) : 'int';
    const r = (x) => g(x, 9); // quem recebe o método
    const nomeC = (x) => (semPar(x).t === 'var' ? semPar(x).n : g(x));
    const listaC = (x) => `${nomeC(x)}, ${nomeC(x)}_n`;
    const ajuda = (k, ...inc) => { usos.add('c:' + k); inc.forEach((i) => usos.add('inc:' + i)); };
    const emPar = (s, p) => (pai > p ? `(${s})` : s);
    switch (e.f) {
        case 'tamanho':
            if (L === 'python') return `len(${g(a)})`;
            if (L === 'javascript') return ehDic ? `Object.keys(${g(a)}).length` : `${r(a)}.length`;
            if (L === 'java') return ehTxt ? `${r(a)}.length()` : `${r(a)}.size()`;
            if (L === 'c') return ehTxt ? (usos.add('inc:string.h'), `strlen(${g(a)})`) : `${nomeC(a)}_n`;
            return ehTxt ? `strlen(${g(a)})` : `count(${g(a)})`;
        case 'soma':
            if (L === 'python') return `sum(${g(a)})`;
            if (L === 'javascript') return `${r(a)}.reduce((s, v) => s + v, 0)`;
            if (L === 'java') return elem === 'double' ? `${r(a)}.stream().mapToDouble(Double::doubleValue).sum()` : `${r(a)}.stream().mapToInt(Integer::intValue).sum()`;
            if (L === 'c') { ajuda('soma'); return `soma_lista(${listaC(a)})`; }
            return `array_sum(${g(a)})`;
        case 'maior': case 'menor': {
            const py = e.f === 'maior' ? 'max' : 'min';
            if (L === 'python' || L === 'php') return `${py}(${g(a)})`;
            if (L === 'javascript') return `Math.${py}(...${g(a, 9)})`;
            if (L === 'java') return `Collections.${py}(${g(a)})`;
            ajuda(e.f); return `${e.f}_lista(${listaC(a)})`;
        }
        case 'maiusculas': case 'minusculas': {
            const up = e.f === 'maiusculas';
            if (L === 'python') return `${r(a)}.${up ? 'upper' : 'lower'}()`;
            if (L === 'javascript' || L === 'java') return `${r(a)}.${up ? 'toUpperCase' : 'toLowerCase'}()`;
            if (L === 'c') { ajuda(e.f, 'ctype.h'); return `${e.f}(${g(a)})`; }
            return `${up ? 'strtoupper' : 'strtolower'}(${g(a)})`;
        }
        case 'arredondar':
            if (L === 'python' || L === 'php') return `round(${g(a)}, ${g(b)})`;
            if (L === 'javascript') return `Number(${r(a)}.toFixed(${g(b)}))`;
            if (L === 'java') return `Math.round(${g(a, 6)} * Math.pow(10, ${g(b)})) / Math.pow(10, ${g(b)})`;
            usos.add('inc:math.h'); return `round(${g(a, 6)} * pow(10, ${g(b)})) / pow(10, ${g(b)})`;
        case 'raiz':
            if (L === 'python') { usos.add('math'); return `math.sqrt(${g(a)})`; }
            if (L === 'javascript' || L === 'java') return `Math.sqrt(${g(a)})`;
            if (L === 'c') usos.add('inc:math.h');
            return `sqrt(${g(a)})`;
        case 'absoluto':
            if (L === 'javascript' || L === 'java') return `Math.abs(${g(a)})`;
            if (L === 'c') { if (t0 === 'double') { usos.add('inc:math.h'); return `fabs(${g(a)})`; } usos.add('inc:stdlib.h'); }
            return `abs(${g(a)})`;
        case 'potencia':
            if (L === 'python' || L === 'javascript' || L === 'php') return emPar(`${g(a, 8)} ** ${g(b, 8)}`, 6);
            if (L === 'java') return tipoChamada(e, tipos) === 'int' ? `(int) Math.pow(${g(a)}, ${g(b)})` : `Math.pow(${g(a)}, ${g(b)})`;
            usos.add('inc:math.h'); return `pow(${g(a)}, ${g(b)})`;
        case 'contem':
            if (L === 'python') return emPar(`${g(b, 5)} in ${g(a, 5)}`, 4);
            if (ehDic) {
                if (L === 'javascript') return emPar(`${g(b, 5)} in ${g(a, 5)}`, 4);
                if (L === 'java') return `${r(a)}.containsKey(${g(b)})`;
                if (L === 'c') { ajuda('temchave', 'string.h'); return `tem_chave(${nomeC(a)}_chaves, ${nomeC(a)}_n, ${g(b)})`; }
                return `array_key_exists(${g(b)}, ${g(a)})`;
            }
            if (ehTxt) {
                if (L === 'javascript') return `${r(a)}.includes(${g(b)})`;
                if (L === 'java') return `${r(a)}.contains(${g(b)})`;
                if (L === 'c') { usos.add('inc:string.h'); return emPar(`strstr(${g(a)}, ${g(b)}) != NULL`, 3); }
                return `str_contains(${g(a)}, ${g(b)})`;
            }
            if (L === 'javascript') return `${r(a)}.includes(${g(b)})`;
            if (L === 'java') return `${r(a)}.contains(${g(b)})`;
            if (L === 'c') { ajuda('contem'); return `contem_lista(${listaC(a)}, ${g(b)})`; }
            return `in_array(${g(b)}, ${g(a)})`;
        case 'posicao':
            if (L === 'python') return emPar(`${r(a)}.index(${g(b)}) if ${g(b, 5)} in ${g(a, 5)} else -1`, 0);
            if (L === 'javascript' || L === 'java') return `${r(a)}.indexOf(${g(b)})`;
            if (L === 'c') { ajuda('posicao'); return `posicao_lista(${listaC(a)}, ${g(b)})`; }
            return emPar(`array_search(${g(b)}, ${g(a)}) !== false ? array_search(${g(b)}, ${g(a)}) : -1`, 0);
        case 'juntar':
            if (L === 'python') return `${g(b, 9)}.join(map(str, ${g(a)}))`;
            if (L === 'javascript') return `${r(a)}.join(${g(b)})`;
            if (L === 'java') { usos.add('stream'); return `${r(a)}.stream().map(String::valueOf).collect(Collectors.joining(${g(b)}))`; }
            if (L === 'c') { ajuda('juntar', 'string.h'); return `juntar_lista(${listaC(a)}, ${g(b)})`; }
            return `implode(${g(b)}, ${g(a)})`;
        case 'texto':
            if (L === 'python') return `str(${g(a)})`;
            if (L === 'javascript') return `String(${g(a)})`;
            if (L === 'java') return `String.valueOf(${g(a)})`;
            if (L === 'c') { ajuda('texto'); return `texto(${g(a)})`; }
            return `strval(${g(a)})`;
        case 'inteiro':
            if (L === 'python') return `int(${g(a)})`;
            if (L === 'php') return `intval(${g(a)})`;
            if (ehTxt) {
                if (L === 'javascript') return `parseInt(${g(a)})`;
                if (L === 'java') return `Integer.parseInt(${g(a)})`;
                usos.add('inc:stdlib.h'); return `atoi(${g(a)})`;
            }
            if (L === 'javascript') return `Math.trunc(${g(a)})`;
            return `(int) ${g(a, 7)}`;
        case 'quando': {
            const [c, x, y] = A;
            if (L === 'python') return emPar(`${g(x, 1)} if ${g(c, 1)} else ${g(y, 1)}`, 0);
            return emPar(`${g(c, 1)} ? ${g(x, 1)} : ${g(y, 1)}`, 0);
        }
        case 'fatia': {
            const c = A[2];
            if (L === 'python') return `${r(a)}[${g(b)}:${g(c)}]`;
            if (L === 'javascript') return `${r(a)}.slice(${g(b)}, ${g(c)})`;
            if (L === 'java') return ehTxt ? `${r(a)}.substring(${g(b)}, ${g(c)})` : `new ArrayList<>(${r(a)}.subList(${g(b)}, ${g(c)}))`;
            if (L === 'c') return `&${nomeC(a)}[${g(b)}]  /* a partir da posição ${g(b)} */`;
            return ehTxt ? `substr(${g(a)}, ${g(b)}, ${g(c, 5)} - ${g(b, 6)})` : `array_slice(${g(a)}, ${g(b)}, ${g(c, 5)} - ${g(b, 6)})`;
        }
    }
    return `${e.f}(${A.map((x) => g(x)).join(', ')})`;
}

/** funções auxiliares em C (C não tem soma, maior, juntar… prontos) */
const AJUDA_C = {
    soma: ['int soma_lista(int v[], int n) {', '    int s = 0;', '    for (int i = 0; i < n; i++) s += v[i];', '    return s;', '}'],
    maior: ['int maior_lista(int v[], int n) {', '    int m = v[0];', '    for (int i = 1; i < n; i++) if (v[i] > m) m = v[i];', '    return m;', '}'],
    menor: ['int menor_lista(int v[], int n) {', '    int m = v[0];', '    for (int i = 1; i < n; i++) if (v[i] < m) m = v[i];', '    return m;', '}'],
    contem: ['int contem_lista(int v[], int n, int x) {', '    for (int i = 0; i < n; i++) if (v[i] == x) return 1;', '    return 0;', '}'],
    posicao: ['int posicao_lista(int v[], int n, int x) {', '    for (int i = 0; i < n; i++) if (v[i] == x) return i;', '    return -1;', '}'],
    inverter: ['void inverter_lista(int v[], int n) {', '    for (int i = 0, j = n - 1; i < j; i++, j--) { int t = v[i]; v[i] = v[j]; v[j] = t; }', '}'],
    cresc: ['int crescente(const void *a, const void *b) { return *(const int *) a - *(const int *) b; }'],
    decresc: ['int decrescente(const void *a, const void *b) { return *(const int *) b - *(const int *) a; }'],
    maiusculas: ['char *maiusculas(const char *s) {', '    static char r[256]; int i = 0;', '    for (; s[i] && i < 255; i++) r[i] = toupper((unsigned char) s[i]);', '    r[i] = 0; return r;', '}'],
    minusculas: ['char *minusculas(const char *s) {', '    static char r[256]; int i = 0;', '    for (; s[i] && i < 255; i++) r[i] = tolower((unsigned char) s[i]);', '    r[i] = 0; return r;', '}'],
    texto: ['char *texto(int x) {', '    static char r[32]; sprintf(r, "%d", x); return r;', '}'],
    juntar: ['char *juntar_lista(int v[], int n, const char *sep) {', '    static char r[512]; r[0] = 0;', '    for (int i = 0; i < n; i++) { char t[32]; sprintf(t, "%s%d", i ? sep : "", v[i]); strcat(r, t); }', '    return r;', '}'],
    valor: ['int valor_de(char *chaves[], int valores[], int n, const char *k) {', '    for (int i = 0; i < n; i++) if (strcmp(chaves[i], k) == 0) return valores[i];', '    return 0; /* chave não encontrada */', '}'],
    guardar: ['void guardar(char *chaves[], int valores[], int *n, char *k, int v) {', '    for (int i = 0; i < *n; i++) if (strcmp(chaves[i], k) == 0) { valores[i] = v; return; }', '    chaves[*n] = k; valores[*n] = v; (*n)++;', '}'],
    temchave: ['int tem_chave(char *chaves[], int n, const char *k) {', '    for (int i = 0; i < n; i++) if (strcmp(chaves[i], k) == 0) return 1;', '    return 0;', '}'],
};

/** percorre o programa antes de gerar: tipos dos parâmetros (pela 1ª chamada com valores fixos) e do retorno de cada função */
function prepararAssinaturas() {
    assinaturas = new Map();
    const funcoes = [], chamadas = new Map();
    const visitar = (x) => {
        if (!x || typeof x !== 'object') return;
        if (x.t === 'call' && !Object.hasOwn(FUNCOES, x.f) && !chamadas.has(x.f)) chamadas.set(x.f, x.args);
        ['a', 'b', 'i'].forEach((k) => visitar(x[k]));
        (x.args || []).forEach(visitar);
    };
    const andar = (lista) => lista.forEach((b) => {
        if (b.tipo === 'funcao') funcoes.push(b);
        Object.values(b.c).forEach((txt) => { try { visitar(analisar(txt)); } catch (e) { /* campo que não é expressão */ } });
        (DEFS[b.tipo].bocas || []).forEach((r) => andar(b[r]));
    });
    andar(prog);
    for (const fn of funcoes) {
        const nome = String(fn.c.nome || '').trim();
        const ps = String(fn.c.params || '').split(',').map((x) => x.trim()).filter(Boolean);
        const args = chamadas.get(nome) || [];
        const params = ps.map((p, i) => [p, args[i] && ['num', 'str', 'bool'].includes(semPar(args[i]).t) ? tipoDe(args[i], new Map()) : 'int']);
        const tp = new Map(params);
        assinaturas.set(nome, { params, ret: 'int' }); // provisório (recursão)
        let ret = 'void';
        const procurar = (lista) => lista.forEach((b) => {
            if (b.tipo === 'devolver') { if (ret === 'void') { try { ret = tipoDe(analisar(b.c.valor), tp); } catch (e) { ret = 'int'; } } }
            else if (b.tipo !== 'funcao') (DEFS[b.tipo].bocas || []).forEach((r) => procurar(b[r]));
        });
        procurar(fn.filhos);
        assinaturas.set(nome, { params, ret });
    }
}

/** "mostrar formatado": f-string, template literal, printf, "{$x}" */
function gerarFormatado(b, L, tipos) {
    let partes;
    try { partes = partesModelo(b.c.modelo); } catch (e) { return (L === 'python' ? '# ' : '// ') + 'modelo com erro'; }
    const ex = (a) => gerarExpr(a, L, tipos, 0);
    if (L === 'python') {
        const t = partes.map((p) => (p.e ? '{' + ex(p.e).replace(/"/g, "'") + '}' : p.s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[{}]/g, '$&$&').replace(/\n/g, '\\n'))).join('');
        return `print(f"${t}")`;
    }
    if (L === 'javascript') {
        const t = partes.map((p) => (p.e ? '${' + ex(p.e) + '}' : p.s.replace(/[\\`]/g, '\\$&').replace(/\$\{/g, '\\${').replace(/\n/g, '\\n'))).join('');
        return 'console.log(`' + t + '`);';
    }
    if (L === 'java' || L === 'c') {
        let fmt = '';
        const args = [];
        for (const p of partes) {
            if (!p.e) { fmt += p.s.replace(/\\/g, '\\\\').replace(/%/g, '%%').replace(/"/g, '\\"').replace(/\n/g, '\\n'); continue; }
            const t = tipoDe(p.e, tipos);
            if (L === 'c' && (t.startsWith('lista:') || t.startsWith('dic:'))) { fmt += '[lista]'; continue; }
            fmt += L === 'java' ? (t === 'int' ? '%d' : '%s') : (FMT_C[t] || '%d');
            args.push(ex(p.e));
        }
        const resto = args.map((x) => ', ' + x).join('');
        return L === 'java' ? `System.out.printf("${fmt}%n"${resto});` : `printf("${fmt}\\n"${resto});`;
    }
    const t = partes.map((p) => {
        if (!p.e) return p.s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/\n/g, '\\n');
        const x = semPar(p.e), code = ex(p.e);
        if (x.t === 'var' || (x.t === 'idx' && semPar(x.a).t === 'var')) return '{' + code + '}';
        return '" . ' + (x.t === 'bin' || x.t === 'call' && x.f === 'quando' ? '(' + code + ')' : code) + ' . "';
    }).join('');
    return `echo "${t}\\n";`.replace(/"" \. /g, '').replace(/ \. ""/g, '');
}

function gerarExpr(e, L, tipos, pai = 0) {
    const g = (x, p) => gerarExpr(x, L, tipos, p);
    switch (e.t) {
        case 'par': return g(e.a, pai);
        case 'num': return String(e.v);
        case 'str': {
            const v = e.v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
            if (L === 'python') return `"${v.replace(/"/g, '\\"')}"`;
            if (L === 'php') return `"${v.replace(/"/g, '\\"').replace(/\$/g, '\\$')}"`;
            return `"${v.replace(/"/g, '\\"')}"`;
        }
        case 'bool': return L === 'python' ? (e.v ? 'True' : 'False') : L === 'c' ? (e.v ? '1' : '0') : String(e.v);
        case 'var': return L === 'php' ? '$' + e.n : e.n;
        case 'idx': {
            const lt = tipoDe(e.a, tipos);
            if (lt.startsWith('dic:') && L === 'java') return `${g(e.a, 9)}.get(${g(e.i, 0)})`;
            if (lt.startsWith('dic:') && L === 'c') {
                const n = semPar(e.a).t === 'var' ? semPar(e.a).n : g(e.a);
                usos.add('c:valor'); usos.add('inc:string.h');
                return `valor_de(${n}_chaves, ${n}_valores, ${n}_n, ${g(e.i, 0)})`;
            }
            if (L === 'java' && lt.startsWith('lista:')) return `${g(e.a, 9)}.get(${g(e.i, 0)})`;
            if (L === 'java' && lt === 'str') return `${g(e.a, 9)}.charAt(${g(e.i, 0)})`;
            return `${g(e.a, 9)}[${g(e.i, 0)}]`;
        }
        case 'call': return gerarChamada(e, L, tipos, pai);

        case 'un': {
            if (e.op === '-') return '-' + g(e.a, 7);
            if (L === 'python') { const s = 'not ' + g(e.a, 3); return pai > 3 ? `(${s})` : s; }
            return '!' + g(e.a, 7);
        }
        case 'bin': {
            const p = PREC[e.op];
            const ta = tipoDe(e.a, tipos), tb = tipoDe(e.b, tipos);
            let a = g(e.a, p), b = g(e.b, p + 1), op = e.op, s;
            if (op === 'e') op = L === 'python' ? 'and' : '&&';
            else if (op === 'ou') op = L === 'python' ? 'or' : '||';
            const texto = op === '+' && (ta === 'str' || tb === 'str');
            if (texto && L === 'python') {
                if (ta !== 'str') a = `str(${g(e.a, 0)})`;
                if (tb !== 'str') b = `str(${g(e.b, 0)})`;
            }
            if (texto && L === 'php') { op = '.'; if (tb !== 'str' && semPar(e.b).t === 'bin') b = `(${g(e.b, 0)})`; }
            if (L === 'javascript' && (op === '==' || op === '!=')) op += '=';
            if (L === 'java' && (op === '==' || op === '!=') && ta === 'str' && tb === 'str') s = `${op === '!=' ? '!' : ''}${g(e.a, 9)}.equals(${g(e.b, 0)})`;
            if (L === 'c' && (op === '==' || op === '!=') && ta === 'str' && tb === 'str') s = `strcmp(${g(e.a, 0)}, ${g(e.b, 0)}) ${op} 0`;
            if ((L === 'java' || L === 'c') && op === '/' && ta === 'int' && tb === 'int') a = `(double) ${g(e.a, 7)}`;
            if (s === undefined) s = `${a} ${op} ${b}`;
            return p < pai ? `(${s})` : s;
        }
    }
    return '?';
}

const TIPO_JAVA = { int: 'int', double: 'double', str: 'String', bool: 'boolean' };
const OBJ_JAVA = { int: 'Integer', double: 'Double', str: 'String', bool: 'Boolean' };
const TIPO_C = { int: 'int', double: 'double', str: 'char*', bool: 'int' };
const FMT_C = { int: '%d', double: '%g', str: '%s', bool: '%d' };

function gerarCodigo(L) {
    const linhas = []; // {txt, id}
    const funcLinhas = []; // Java e C: funções ficam fora do main
    let destino = linhas;
    const tipos = new Map(), declaradas = new Set(), chaveDic = new Map();
    let usaLista = false, usaStr = false, contadores = 0;
    usos = new Set(); prepararAssinaturas();
    const ind = (n) => '    '.repeat(n);
    const fim = L === 'python' ? '' : ';';
    const v = (n) => (L === 'php' ? '$' + n : n);
    const add = (n, txt, id = null) => destino.push({ txt: ind(n) + txt, id });
    const abre = (n, cab, id) => add(n, L === 'python' ? cab + ':' : cab + ' {', id);
    const fecha = (n) => { if (L !== 'python') add(n, '}'); };
    const ex = (b, campo, pai = 0) => { try { return gerarExpr(analisar(b.c[campo]), L, tipos, pai); } catch (e) { return `/* ${String(b.c[campo]).replace(/\*\//g, '')} ? */`; } };
    const ty = (b, campo) => { try { return tipoDe(analisar(b.c[campo]), tipos); } catch (e) { return 'int'; } };
    const nm = (b, campo) => String(b.c[campo] || '').trim() || '_';
    const coment = (t) => (L === 'python' ? '# ' : '// ') + t;
    const declarar = (n, t) => {
        if (L === 'python' || L === 'php') return '';
        if (declaradas.has(n) && tipos.get(n) === t) return '';
        declaradas.add(n); tipos.set(n, t);
        if (L === 'javascript') return 'let ';
        return (L === 'java' ? TIPO_JAVA[t] : TIPO_C[t]) + ' ';
    };
    const corpo = (lista, n) => { if (!lista.length && L === 'python') add(n, 'pass'); lista.forEach((b) => bloco(b, n)); };
    function mostrarC(b, n) {
        let ast; try { ast = analisar(b.c.expr); } catch (e) { add(n, `printf("?\\n");`, b.id); return; }
        const partes = [];
        const juntar = (e) => { e = semPar(e); if (e.t === 'bin' && e.op === '+' && tipoDe(e, tipos) === 'str') { juntar(e.a); juntar(e.b); } else partes.push(e); };
        juntar(ast);
        let fmt = '', args = [];
        for (const p of partes) {
            if (p.t === 'str') fmt += p.v.replace(/\\/g, '\\\\').replace(/%/g, '%%').replace(/"/g, '\\"').replace(/\n/g, '\\n');
            else {
                const t = tipoDe(p, tipos);
                if (t.startsWith('lista:')) { fmt += '[lista]'; continue; }
                fmt += FMT_C[t] || '%d'; args.push(gerarExpr(p, 'c', tipos, 0));
            }
        }
        add(n, `printf("${fmt}\\n"${args.map((a) => ', ' + a).join('')});`, b.id);
    }
    function bloco(b, n) {
        const c = b.c;
        switch (b.tipo) {
            case 'comentario': add(n, coment(String(c.texto).replace(/\n/g, ' ')), b.id); break;
            case 'var': {
                const nome = nm(b, 'nome'), t = ty(b, 'valor');
                const val = ex(b, 'valor');
                if (t === 'str') usaStr = true;
                add(n, declarar(nome, t) + `${v(nome)} = ${val}${fim}`, b.id);
                tipos.set(nome, t); break;
            }
            case 'lista': {
                usaLista = true;
                const nome = nm(b, 'nome'); let asts = [];
                try { asts = analisarLista(c.valores); } catch (e) { /* mostra vazio */ }
                const et = asts.length ? tipoDe(asts[0], tipos) : 'int';
                const vals = asts.map((a) => gerarExpr(a, L, tipos, 0)).join(', ');
                tipos.set(nome, 'lista:' + et);
                if (L === 'python') add(n, `${nome} = [${vals}]`, b.id);
                else if (L === 'javascript') add(n, `let ${nome} = [${vals}];`, b.id);
                else if (L === 'php') add(n, `$${nome} = [${vals}];`, b.id);
                else if (L === 'java') add(n, `ArrayList<${OBJ_JAVA[et]}> ${nome} = new ArrayList<>(${asts.length ? `List.of(${vals})` : ''});`, b.id);
                else { add(n, `${TIPO_C[et]} ${nome}[100] = {${vals}};  // espaço fixo para até 100 itens`, b.id); add(n, `int ${nome}_n = ${asts.length};  // quantos itens estão em uso`, b.id); }
                declaradas.add(nome); break;
            }
            case 'mudar': {
                const nome = nm(b, 'nome'), op = OPS_MUDAR.includes(c.op) ? c.op : '+';
                const val = ex(b, 'valor', 6);
                const tv = ty(b, 'valor'), tn = tipos.get(nome);
                if (op === '+' && tn === 'str' && L === 'php') { add(n, `$${nome} .= ${val};`, b.id); break; }
                if (op === '+' && tn === 'str' && L === 'c') { add(n, `strcat(${nome}, ${ex(b, 'valor')});  // em C, ${nome} teria de ser um vetor char[] com espaço`, b.id); break; }
                if (op === '+' && tn === 'str' && L === 'python' && tv !== 'str') { add(n, `${nome} += str(${ex(b, 'valor')})`, b.id); break; }
                if (op === '/' && tn === 'int' && (L === 'java' || L === 'c')) {
                    add(n, `${nome} /= ${val};  ${coment('atenção: com int, a divisão descarta a parte decimal')}`, b.id); break;
                }
                if (L !== 'python' && (op === '+' || op === '-') && String(c.valor).trim() === '1') add(n, `${v(nome)}${op}${op};`, b.id);
                else add(n, `${v(nome)} ${op}= ${val}${fim}`, b.id);
                if (tn && tv === 'double' && tn === 'int') tipos.set(nome, 'double');
                break;
            }
            case 'adicionar': {
                const l = nm(b, 'lista'), val = ex(b, 'valor');
                if (L === 'python') add(n, `${l}.append(${val})`, b.id);
                else if (L === 'javascript') add(n, `${l}.push(${val});`, b.id);
                else if (L === 'java') add(n, `${l}.add(${val});`, b.id);
                else if (L === 'php') add(n, `$${l}[] = ${val};`, b.id);
                else add(n, `${l}[${l}_n++] = ${val};`, b.id);
                break;
            }
            case 'trocar': {
                const l = nm(b, 'lista'), pos = ex(b, 'pos'), val = ex(b, 'valor');
                if (L === 'java') add(n, `${l}.set(${pos}, ${val});`, b.id);
                else add(n, `${v(l)}[${pos}] = ${val}${fim}`, b.id);
                break;
            }
            case 'mostrar': {
                const e = ex(b, 'expr');
                let t = ty(b, 'expr');
                if (L === 'python') add(n, `print(${e})`, b.id);
                else if (L === 'javascript') add(n, `console.log(${e});`, b.id);
                else if (L === 'java') add(n, `System.out.println(${e});`, b.id);
                else if (L === 'c') mostrarC(b, n);
                else if (t.startsWith('lista:')) add(n, `echo "[" . implode(", ", ${e}) . "]\\n";`, b.id);
                else { let ast = null; try { ast = semPar(analisar(c.expr)); } catch (er) { /* */ }
                    if (ast && ast.t === 'str') { add(n, `echo ${e.slice(0, -1)}\\n";`, b.id); break; }
                    add(n, `echo ${ast && ast.t === 'bin' && !(ast.op === '+' && t === 'str') ? `(${e})` : e} . "\\n";`, b.id); }
                break;
            }
            case 'se': abre(n, L === 'python' ? `if ${ex(b, 'cond')}` : `if (${ex(b, 'cond')})`, b.id); corpo(b.filhos, n + 1); fecha(n); break;
            case 'sesenao':
                abre(n, L === 'python' ? `if ${ex(b, 'cond')}` : `if (${ex(b, 'cond')})`, b.id); corpo(b.filhos, n + 1);
                if (L === 'python') add(n, 'else:'); else add(n, '} else {');
                corpo(b.senao, n + 1); fecha(n); break;
            case 'repetir': {
                const k = contadores ? `vez${contadores + 1}` : 'vez'; contadores++;
                const qt = ex(b, 'n');
                if (L === 'python') abre(n, `for ${k} in range(${qt})`, b.id);
                else if (L === 'php') abre(n, `for ($${k} = 0; $${k} < ${qt}; $${k}++)`, b.id);
                else abre(n, `for (${L === 'javascript' ? 'let' : 'int'} ${k} = 0; ${k} < ${qt}; ${k}++)`, b.id);
                corpo(b.filhos, n + 1); fecha(n); contadores--; break;
            }
            case 'enquanto': abre(n, L === 'python' ? `while ${ex(b, 'cond')}` : `while (${ex(b, 'cond')})`, b.id); corpo(b.filhos, n + 1); fecha(n); break;
            case 'para': {
                const i = nm(b, 'var'); let passo = 1;
                try { const a = analisar(c.passo); const pv = avaliarConst(a); if (pv !== null) passo = pv; } catch (e) { /* padrão */ }
                const tP = ty(b, 'passo'), tD = ty(b, 'de');
                const t = tP === 'double' || tD === 'double' ? 'double' : 'int';
                const de = ex(b, 'de'), ate = ex(b, 'ate', 5), ps = ex(b, 'passo');
                const desce = passo < 0;
                if (L === 'python') {
                    let lim;
                    try { const av = avaliarConst(analisar(c.ate)); lim = av !== null ? String(av + (desce ? -1 : 1)) : `${ate} ${desce ? '-' : '+'} 1`; } catch (e) { lim = ate; }
                    abre(n, `for ${i} in range(${de}, ${lim}${String(c.passo).trim() === '1' ? '' : ', ' + ps})`, b.id);
                } else {
                    const cmp = desce ? '>=' : '<=';
                    const inc = String(c.passo).trim() === '1' ? `${v(i)}++` : String(c.passo).trim() === '-1' ? `${v(i)}--` : `${v(i)} += ${ps}`;
                    const decl = L === 'javascript' ? 'let ' : L === 'php' ? '' : (L === 'java' ? TIPO_JAVA[t] : TIPO_C[t]) + ' ';
                    abre(n, `for (${decl}${v(i)} = ${de}; ${v(i)} ${cmp} ${ate}; ${inc})`, b.id);
                }
                const antes = tipos.get(i); tipos.set(i, t);
                corpo(b.filhos, n + 1); fecha(n);
                if (antes) tipos.set(i, antes);
                break;
            }
            case 'paracada': {
                const i = nm(b, 'var'), l = nm(b, 'lista');
                const lt = tipos.get(l) || 'lista:int', et = lt.startsWith('lista:') ? lt.slice(6) : 'int';
                if (L === 'python') abre(n, `for ${i} in ${l}`, b.id);
                else if (L === 'javascript') abre(n, `for (const ${i} of ${l})`, b.id);
                else if (L === 'java') abre(n, `for (${TIPO_JAVA[et]} ${i} : ${l})`, b.id);
                else if (L === 'php') abre(n, `foreach ($${l} as $${i})`, b.id);
                else { abre(n, `for (int p_${i} = 0; p_${i} < ${l}_n; p_${i}++)`, b.id); add(n + 1, `${TIPO_C[et]} ${i} = ${l}[p_${i}];`, b.id); }
                const antes = tipos.get(i); tipos.set(i, et);
                corpo(b.filhos, n + 1); fecha(n);
                if (antes) tipos.set(i, antes);
                break;
            }
            case 'funcao': {
                const nome = nm(b, 'nome'), sig = assinaturas.get(nome) || { params: [], ret: 'void' };
                const tiposAntes = new Map(tipos), declAntes = new Set(declaradas);
                sig.params.forEach(([p, t]) => { tipos.set(p, t); declaradas.add(p); });
                const fora = L === 'java' || L === 'c';
                const destAntes = destino, nn = fora ? 0 : n;
                if (fora) destino = funcLinhas;
                const ps = sig.params.map(([p, t]) => (L === 'python' || L === 'javascript' ? p : L === 'php' ? '$' + p : `${L === 'java' ? TIPO_JAVA[t] : TIPO_C[t]} ${p}`)).join(', ');
                const ret = sig.ret === 'void' ? 'void' : (L === 'java' ? TIPO_JAVA[sig.ret] : TIPO_C[sig.ret]) || 'int';
                abre(nn, L === 'python' ? `def ${nome}(${ps})` : L === 'java' ? `static ${ret} ${nome}(${ps})` : L === 'c' ? `${ret} ${nome}(${ps})` : `function ${nome}(${ps})`, b.id);
                corpo(b.filhos, nn + 1); fecha(nn);
                if (fora) { funcLinhas.push({ txt: '', id: null }); destino = destAntes; add(n, coment(`a função ${nome}() fica antes do main (lá em cima)`), b.id); }
                tipos.clear(); tiposAntes.forEach((x, k) => tipos.set(k, x));
                declaradas.clear(); declAntes.forEach((k) => declaradas.add(k));
                break;
            }
            case 'devolver': add(n, `return ${ex(b, 'valor')}${fim}`, b.id); break;
            case 'executarf': add(n, ex(b, 'expr') + fim, b.id); break;
            case 'permutar': {
                const a = nm(b, 'nome'), d = nm(b, 'nome2'), t = tipos.get(a) || 'int';
                if (L === 'python') add(n, `${a}, ${d} = ${d}, ${a}`, b.id);
                else if (L === 'javascript') add(n, `[${a}, ${d}] = [${d}, ${a}];`, b.id);
                else if (L === 'php') add(n, `[$${a}, $${d}] = [$${d}, $${a}];`, b.id);
                else add(n, `{ ${(L === 'java' ? TIPO_JAVA[t] : TIPO_C[t]) || 'int'} tmp = ${a}; ${a} = ${d}; ${d} = tmp; }`, b.id);
                break;
            }
            case 'formatado': add(n, gerarFormatado(b, L, tipos), b.id); break;
            case 'transformar': {
                const nome = nm(b, 'nome'), x = nm(b, 'var'), l = nm(b, 'lista');
                const lt = tipos.get(l) || 'lista:int', et = lt.startsWith('lista:') ? lt.slice(6) : 'int';
                const antes = tipos.get(x); tipos.set(x, et);
                const temCond = String(c.cond || '').trim() !== '';
                const e = ex(b, 'expr'), cnd = temCond ? ex(b, 'cond') : '', rt = ty(b, 'expr');
                if (antes) tipos.set(x, antes); else tipos.delete(x);
                const igual = String(c.expr).trim() === x;
                usaLista = true;
                if (L === 'python') add(n, `${nome} = [${e} for ${x} in ${l}${temCond ? ` if ${cnd}` : ''}]`, b.id);
                else if (L === 'javascript') add(n, `${declaradas.has(nome) ? '' : 'let '}${nome} = ${l}${temCond ? `.filter((${x}) => ${cnd})` : ''}${igual ? (temCond ? '' : '.slice()') : `.map((${x}) => ${e})`};`, b.id);
                else if (L === 'java') {
                    usos.add('stream');
                    add(n, `${declaradas.has(nome) ? '' : `ArrayList<${OBJ_JAVA[rt] || 'Integer'}> `}${nome} = ${l}.stream()${temCond ? `.filter(${x} -> ${cnd})` : ''}${igual ? '' : `.map(${x} -> ${e})`}.collect(Collectors.toCollection(ArrayList::new));`, b.id);
                } else if (L === 'php') {
                    let t = `$${l}`;
                    if (temCond) t = `array_filter(${t}, fn($${x}) => ${cnd})`;
                    if (!igual) t = `array_map(fn($${x}) => ${e}, ${t})`;
                    add(n, `$${nome} = array_values(${t});`, b.id);
                } else {
                    add(n, `${TIPO_C[rt] || 'int'} ${nome}[100]; int ${nome}_n = 0;`, b.id);
                    abre(n, `for (int p_${x} = 0; p_${x} < ${l}_n; p_${x}++)`, b.id);
                    add(n + 1, `${TIPO_C[et]} ${x} = ${l}[p_${x}];`, b.id);
                    add(n + 1, `${temCond ? `if (${cnd}) ` : ''}${nome}[${nome}_n++] = ${e};`, b.id);
                    fecha(n);
                }
                declaradas.add(nome); tipos.set(nome, 'lista:' + rt); break;
            }
            case 'ordenar': {
                const l = nm(b, 'lista'), desc = c.ordem === 'decrescente', et = (tipos.get(l) || 'lista:int').slice(6);
                if (L === 'python') add(n, `${l}.sort(${desc ? 'reverse=True' : ''})`, b.id);
                else if (L === 'javascript') add(n, et === 'str' ? `${l}.sort()${desc ? '.reverse()' : ''};` : `${l}.sort((a, b) => ${desc ? 'b - a' : 'a - b'});`, b.id);
                else if (L === 'java') add(n, desc ? `${l}.sort(Collections.reverseOrder());` : `Collections.sort(${l});`, b.id);
                else if (L === 'php') add(n, `${desc ? 'rsort' : 'sort'}($${l});`, b.id);
                else { usos.add(desc ? 'c:decresc' : 'c:cresc'); usos.add('inc:stdlib.h'); add(n, `qsort(${l}, ${l}_n, sizeof(${l}[0]), ${desc ? 'decrescente' : 'crescente'});`, b.id); }
                break;
            }
            case 'inverter': {
                const l = nm(b, 'lista');
                if (L === 'python') add(n, `${l}.reverse()`, b.id);
                else if (L === 'javascript') add(n, `${l}.reverse();`, b.id);
                else if (L === 'java') add(n, `Collections.reverse(${l});`, b.id);
                else if (L === 'php') add(n, `$${l} = array_reverse($${l});`, b.id);
                else { usos.add('c:inverter'); add(n, `inverter_lista(${l}, ${l}_n);`, b.id); }
                break;
            }
            case 'remover': {
                const nome = nm(b, 'nome'), l = nm(b, 'lista'), et = (tipos.get(l) || 'lista:int').slice(6);
                if (L === 'python') add(n, `${nome} = ${l}.pop()`, b.id);
                else if (L === 'php') add(n, `$${nome} = array_pop($${l});`, b.id);
                else if (L === 'javascript') add(n, `${declarar(nome, et)}${nome} = ${l}.pop();`, b.id);
                else if (L === 'java') add(n, `${declarar(nome, et)}${nome} = ${l}.remove(${l}.size() - 1);`, b.id);
                else add(n, `${declarar(nome, et)}${nome} = ${l}[--${l}_n];`, b.id);
                tipos.set(nome, et); break;
            }
            case 'dicionario': {
                const nome = nm(b, 'nome');
                let pares = [];
                try { pares = analisarPares(c.pares); } catch (e) { /* mostra vazio */ }
                const kt = pares.length ? tipoDe(pares[0][0], tipos) : 'str', vt = pares.length ? tipoDe(pares[0][1], tipos) : 'int';
                const g2 = (a) => gerarExpr(a, L, tipos, 0);
                usaLista = true;
                if (L === 'python') add(n, `${nome} = {${pares.map(([k, x]) => `${g2(k)}: ${g2(x)}`).join(', ')}}`, b.id);
                else if (L === 'javascript') add(n, `${declaradas.has(nome) ? '' : 'let '}${nome} = { ${pares.map(([k, x]) => `${g2(k)}: ${g2(x)}`).join(', ')} };`, b.id);
                else if (L === 'php') add(n, `$${nome} = [${pares.map(([k, x]) => `${g2(k)} => ${g2(x)}`).join(', ')}];`, b.id);
                else if (L === 'java') {
                    add(n, `LinkedHashMap<${OBJ_JAVA[kt]}, ${OBJ_JAVA[vt]}> ${nome} = new LinkedHashMap<>();  // guarda na ordem em que entrou`, b.id);
                    pares.forEach(([k, x]) => add(n, `${nome}.put(${g2(k)}, ${g2(x)});`, b.id));
                } else {
                    usaStr = true;
                    add(n, `${TIPO_C[kt]} ${nome}_chaves[100] = {${pares.map((p) => g2(p[0])).join(', ')}};  // C não tem dicionário:`, b.id);
                    add(n, `${TIPO_C[vt]} ${nome}_valores[100] = {${pares.map((p) => g2(p[1])).join(', ')}};  // dois vetores lado a lado`, b.id);
                    add(n, `int ${nome}_n = ${pares.length};`, b.id);
                }
                declaradas.add(nome); tipos.set(nome, 'dic:' + vt); chaveDic.set(nome, kt); break;
            }
            case 'guardarchave': {
                const d = nm(b, 'dic'), k = ex(b, 'chave'), x = ex(b, 'valor');
                if (L === 'java') add(n, `${d}.put(${k}, ${x});`, b.id);
                else if (L === 'c') { usos.add('c:guardar'); usos.add('inc:string.h'); add(n, `guardar(${d}_chaves, ${d}_valores, &${d}_n, ${k}, ${x});`, b.id); }
                else add(n, `${v(d)}[${k}] = ${x}${fim}`, b.id);
                break;
            }
            case 'paracadachave': {
                const k = nm(b, 'var'), x = nm(b, 'var2'), d = nm(b, 'dic');
                const vt = (tipos.get(d) || 'dic:int').slice(4), kt = chaveDic.get(d) || 'str';
                if (L === 'python') abre(n, `for ${k}, ${x} in ${d}.items()`, b.id);
                else if (L === 'javascript') abre(n, `for (const [${k}, ${x}] of Object.entries(${d}))`, b.id);
                else if (L === 'php') abre(n, `foreach ($${d} as $${k} => $${x})`, b.id);
                else if (L === 'java') {
                    abre(n, `for (Map.Entry<${OBJ_JAVA[kt]}, ${OBJ_JAVA[vt]}> par : ${d}.entrySet())`, b.id);
                    add(n + 1, `${TIPO_JAVA[kt]} ${k} = par.getKey();`, b.id); add(n + 1, `${TIPO_JAVA[vt]} ${x} = par.getValue();`, b.id);
                } else {
                    abre(n, `for (int p = 0; p < ${d}_n; p++)`, b.id);
                    add(n + 1, `${TIPO_C[kt]} ${k} = ${d}_chaves[p];`, b.id); add(n + 1, `${TIPO_C[vt]} ${x} = ${d}_valores[p];`, b.id);
                }
                const ak = tipos.get(k), ax = tipos.get(x); tipos.set(k, kt); tipos.set(x, vt);
                corpo(b.filhos, n + 1); fecha(n);
                if (ak) tipos.set(k, ak); if (ax) tipos.set(x, ax);
                break;
            }
            case 'parar': add(n, 'break' + fim, b.id); break;
            case 'continuar': add(n, 'continue' + fim, b.id); break;
            case 'escolha': {
                const e = ex(b, 'expr'), t = ty(b, 'expr'), casos = b.filhos;
                const valsDe = (k) => { try { return analisarLista(k.c.valor).map((a) => gerarExpr(a, L, tipos, 0)); } catch (er) { return ['?']; } };
                if (L === 'python') {
                    add(n, `match ${e}:  # Python 3.10 ou mais novo`, b.id);
                    casos.forEach((k) => {
                        if (k.tipo === 'caso') add(n + 1, `case ${valsDe(k).join(' | ')}:`, k.id);
                        else if (k.tipo === 'padrao') add(n + 1, 'case _:', k.id);
                        else { bloco(k, n + 1); return; }
                        corpo(k.filhos, n + 2);
                    });
                    break;
                }
                if (L === 'c' && t === 'str') {
                    usaStr = true;
                    add(n, coment('em C o switch não aceita texto: vira if com strcmp'), b.id);
                    let primeiro = true;
                    casos.filter((k) => k.tipo === 'caso').forEach((k) => {
                        const cond = valsDe(k).map((x) => `strcmp(${e}, ${x}) == 0`).join(' || ');
                        add(n, primeiro ? `if (${cond}) {` : `} else if (${cond}) {`, k.id); primeiro = false;
                        corpo(k.filhos, n + 1);
                    });
                    const pd = casos.find((k) => k.tipo === 'padrao');
                    if (pd) { add(n, primeiro ? '{' : '} else {', pd.id); primeiro = false; corpo(pd.filhos, n + 1); }
                    if (!primeiro) add(n, '}');
                    break;
                }
                abre(n, `switch (${e})`, b.id);
                casos.forEach((k) => {
                    if (k.tipo === 'caso') { add(n + 1, valsDe(k).map((x) => `case ${x}:`).join(' '), k.id); corpo(k.filhos, n + 2); add(n + 2, 'break;'); }
                    else if (k.tipo === 'padrao') { add(n + 1, 'default:', k.id); corpo(k.filhos, n + 2); add(n + 2, 'break;'); }
                    else bloco(k, n + 1);
                });
                fecha(n); break;
            }
            case 'caso': case 'padrao': add(n, coment('este caso precisa ficar dentro de um "escolher"'), b.id); break;
            case 'tentar': {
                if (L === 'c') {
                    add(n, coment('C não tem try/catch: os erros precisam ser evitados com if antes'), b.id);
                    corpo(b.filhos, n);
                    if (b.senao.length) add(n, coment('(o trecho "se der erro" não tem equivalente direto em C)'));
                    break;
                }
                abre(n, 'try', b.id); corpo(b.filhos, n + 1);
                add(n, L === 'python' ? 'except Exception as erro:' : L === 'javascript' ? '} catch (erro) {' : L === 'java' ? '} catch (Exception erro) {' : '} catch (Throwable $erro) {');
                const antes = tipos.get('erro'); tipos.set('erro', 'str');
                corpo(b.senao, n + 1); fecha(n);
                if (antes) tipos.set('erro', antes);
                break;
            }
        }
    }
    prog.forEach((b) => bloco(b, 0));
    const topo = [];
    const T = (txt) => topo.push({ txt, id: null });
    if (L === 'python') { if (usos.has('math')) T('import math'); }
    else if (L === 'java') {
        if (usaLista || usos.has('stream')) T('// no topo do arquivo: import java.util.*;' + (usos.has('stream') ? ' import java.util.stream.*;' : ''));
        if (funcLinhas.length) { T('// funções: dentro da classe, fora do main'); topo.push(...funcLinhas); }
        T('// o resto vai dentro do main:');
        T('// public static void main(String[] args) { ... }');
    } else if (L === 'c') {
        const inc = new Set(['stdio.h']);
        if (usaStr) inc.add('string.h');
        usos.forEach((u) => { if (u.startsWith('inc:')) inc.add(u.slice(4)); });
        inc.forEach((i) => T(`#include <${i}>`));
        const aux = [...usos].filter((u) => u.startsWith('c:')).map((u) => u.slice(2));
        if (aux.length) { T(''); T('// funções auxiliares (C não traz estas prontas)'); aux.forEach((k) => (AJUDA_C[k] || []).forEach(T)); }
        if (funcLinhas.length) { T(''); topo.push(...funcLinhas); } else T('');
        T('// o resto vai dentro do main: int main(void) { ... }');
        if (usaLista) T('// listas viram vetores de tamanho fixo (simplificação)');
    } else if (L === 'php') T('<?php');
    if (topo.length) linhas.unshift(...topo, ...(L === 'php' ? [] : [{ txt: '', id: null }]));
    return linhas;
}
function avaliarConst(a) { // valor de uma expressão sem variáveis (para o range do Python)
    const temVar = (e) => e.t === 'var' || e.t === 'call' || ['a', 'b', 'i'].some((k) => e[k] && typeof e[k] === 'object' && temVar(e[k]));
    if (temVar(a)) return null;
    try { const v = avaliar(a); return ehNum(v) ? v : null; } catch (e) { return null; }
}

/* ================= destaque de sintaxe ================= */
const PCHAVE = {
    python: 'if else elif for in range while and or not print True False None pass len str append def return match case try except as break continue import math sum max min round abs upper lower join map pop sort reverse items index int',
    javascript: 'let const if else for of while console log true false length push function return switch case default break continue try catch Math reduce filter map includes indexOf join pop sort reverse slice Object entries keys String Number parseInt toFixed',
    java: 'int double String boolean void static if else for while new true false System out println printf ArrayList List of get add set size equals return switch case default break continue try catch Exception Collections Collectors stream filter map collect LinkedHashMap Map Entry put entrySet getKey getValue Math remove valueOf',
    c: 'int double char void const static if else for while printf strlen strcmp return switch case default break continue qsort sizeof',
    php: 'if else for foreach as while echo true false count implode function return fn switch case default break continue try catch array_map array_filter array_values array_sum array_pop array_reverse sort rsort in_array strtoupper strtolower round sqrt abs max min intval strval',
};
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function realcar(linha, L) {
    const chaves = new Set(PCHAVE[L].split(' '));
    const re = /("(?:\\.|[^"\\])*")|(#.*$|\/\/.*$|\/\*.*?\*\/)|(\b\d+(?:\.\d+)?\b)|(\$?[A-Za-z_][A-Za-z0-9_]*)|(<\?php)/g;
    let out = '', ult = 0, m;
    while ((m = re.exec(linha))) {
        out += esc(linha.slice(ult, m.index)); ult = re.lastIndex;
        if (m[1]) out += `<span class="bl-s">${esc(m[1])}</span>`;
        else if (m[2]) { if (m[2].startsWith('#') && L !== 'python') { out += esc(m[2]); } else out += `<span class="bl-c">${esc(m[2])}</span>`; }
        else if (m[3]) out += `<span class="bl-n">${m[3]}</span>`;
        else if (m[4]) out += chaves.has(m[4]) ? `<span class="bl-k">${m[4]}</span>` : m[4].startsWith('$') ? `<span class="bl-v">${m[4]}</span>` : m[4];
        else out += `<span class="bl-k">${esc(m[5])}</span>`;
    }
    return out + esc(linha.slice(ult));
}

/* ================= desenho ================= */
const elMont = $('bl-montagem'), elRaiz = elMont.querySelector('.bl-raiz');
let codigoLinhas = [];

function largura(inp) { inp.style.width = `calc(${Math.max(2, Math.min(36, inp.value.length + 1))}ch + 14px)`; }

function montarBloco(b, paleta = false) {
    const d = DEFS[b.tipo];
    const el = document.createElement('div');
    el.className = `bl-bloco bl-cat-${d.cat}` + (d.bocas ? ' bl-controle' : '') + (b.tipo === 'comentario' ? ' bl-nota' : '');
    el.style.setProperty('--bc', CATS[d.cat].cor);
    el.dataset.tipo = b.tipo;
    if (b.id) el.dataset.id = b.id;
    el.title = d.dica;
    const cab = document.createElement('div');
    cab.className = 'bl-cab';
    d.partes.forEach((p) => {
        if (!Array.isArray(p)) { const s = document.createElement('span'); s.className = 'bl-rot'; s.textContent = p; cab.append(s); return; }
        const [campo] = p;
        if (paleta) { const s = document.createElement('span'); s.className = 'bl-campo bl-campo-falso mono'; s.textContent = b.c[campo]; cab.append(s); return; }
        let inp;
        if (SELECTS[campo]) {
            inp = document.createElement('select');
            SELECTS[campo].forEach(([val, rot]) => { const op = document.createElement('option'); op.value = val; op.textContent = rot; inp.append(op); });
            inp.value = b.c[campo];
        } else {
            inp = document.createElement('input'); inp.type = 'text'; inp.value = b.c[campo]; inp.spellcheck = false; inp.autocomplete = 'off';
            largura(inp);
        }
        inp.className = 'bl-campo mono' + (CAMPOS_NOME.has(campo) ? ' bl-campo-nome' : '');
        inp.dataset.campo = campo;
        inp.setAttribute('aria-label', `${d.partes[0]}: ${campo}`);
        cab.append(inp);
    });
    el.append(cab);
    if (paleta && d.bocas?.length > 1) { const s = document.createElement('span'); s.className = 'bl-rot'; s.textContent = d.senao ? '… se der erro …' : '… senão …'; cab.append(s); }
    if (paleta && NATIVO[b.tipo]) { const s = document.createElement('span'); s.className = 'bl-nativo mono'; s.dataset.tipo = b.tipo; cab.append(s); }
    if (d.bocas && !paleta) {
        d.bocas.forEach((r, k) => {
            if (k > 0) { const s = document.createElement('div'); s.className = 'bl-cab bl-cab-senao'; const t = document.createElement('span'); t.className = 'bl-rot'; t.textContent = d.senao || 'senão'; s.append(t); el.append(s); }
            const boca = document.createElement('div'); boca.className = 'bl-pilha bl-boca'; boca.dataset.pai = b.id; boca.dataset.ramo = r;
            b[r].forEach((f) => boca.append(montarBloco(f)));
            el.append(boca);
        });
        const pe = document.createElement('div'); pe.className = 'bl-pe'; el.append(pe);
    }
    return el;
}
function desenhar() {
    elRaiz.replaceChildren(...prog.map((b) => montarBloco(b)));
    $('bl-vazio').hidden = prog.length > 0;
    gerar();
}
function gerar() {
    codigoLinhas = gerarCodigo(ling);
    const el = $('bl-codigo');
    el.replaceChildren(...codigoLinhas.map((l, i) => {
        const d = document.createElement('div'); d.className = 'bl-linha-cod'; if (l.id) d.dataset.id = l.id;
        d.innerHTML = `<span class="bl-num">${i + 1}</span><span class="bl-txt">${realcar(l.txt, ling) || ' '}</span>`;
        return d;
    }));
    $('bl-nome-ling').textContent = NOMES_LING[ling];
    atualizarNativos();
    if (atualId) realcarAtual(atualId, false);
}
function mudado() { pararExecucao(true); salvar(); gerar(); $('bl-vazio').hidden = prog.length > 0; }
/** selo de cada bloco da paleta com o nome do recurso na linguagem escolhida */
function atualizarNativos() {
    document.querySelectorAll('#bl-paleta .bl-nativo').forEach((s) => {
        const m = NATIVO[s.dataset.tipo] || {};
        const t = m[ling] ?? m.all ?? '';
        s.textContent = t; s.hidden = !t;
        s.title = `Em ${NOMES_LING[ling]}: ${t}`;
    });
}

/* paleta */
const elPaleta = $('bl-paleta');
Object.entries(CATS).forEach(([cat, info]) => {
    // cada grupo abre e fecha (a paleta ficou grande)
    const g = document.createElement('details'); g.className = 'bl-grupo'; g.open = true;
    const h = document.createElement('summary'); h.className = 'bl-grupo-nome'; h.textContent = info.nome; h.style.color = info.cor; g.append(h);
    Object.entries(DEFS).filter(([, d]) => d.cat === cat).forEach(([tipo]) => {
        const el = montarBloco(criarBlocoSemId(tipo), true);
        el.classList.add('bl-modelo'); el.tabIndex = 0; el.setAttribute('role', 'button');
        el.setAttribute('aria-label', `Acrescentar bloco: ${el.textContent.trim()}`);
        g.append(el);
    });
    elPaleta.append(g);
});
function criarBlocoSemId(tipo) { const b = criarBloco(tipo); seq--; b.id = ''; return b; }
elPaleta.addEventListener('keydown', (e) => {
    const m = e.target.closest('.bl-modelo');
    if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); acrescentar(m.dataset.tipo); }
});
function acrescentar(tipo, lista = prog, idx = lista.length) {
    const b = criarBloco(tipo); lista.splice(idx, 0, b);
    desenhar(); mudado();
    const el = elMont.querySelector(`[data-id="${b.id}"]`);
    if (el) { el.classList.add('bl-novo'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    return b;
}

/* edição dos campos */
elMont.addEventListener('input', (e) => {
    const inp = e.target.closest('.bl-campo'); if (!inp) return;
    const b = acharBloco(inp.closest('.bl-bloco').dataset.id); if (!b) return;
    b.c[inp.dataset.campo] = inp.value;
    if (inp.tagName === 'INPUT') largura(inp);
    limparErro(); mudado();
});

/* ================= arrastar e soltar (Pointer Events) ================= */
let arr = null;
const marca = document.createElement('div'); marca.className = 'bl-marca';
const lixeira = $('bl-lixeira');

document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('input, select, button, textarea')) return;
    const el = e.target.closest('.bl-bloco'); if (!el) return;
    const daPaleta = el.classList.contains('bl-modelo');
    if (!daPaleta && !elMont.contains(el)) return;
    arr = { el, daPaleta, x0: e.clientX, y0: e.clientY, ativo: false, id: el.dataset.id, tipo: el.dataset.tipo, pid: e.pointerId };
});
document.addEventListener('pointermove', (e) => {
    if (!arr || e.pointerId !== arr.pid) return;
    if (!arr.ativo) {
        if (Math.hypot(e.clientX - arr.x0, e.clientY - arr.y0) < 6) return;
        comecarArrasto(e);
    }
    e.preventDefault();
    moverFantasma(e);
}, { passive: false });
document.addEventListener('pointerup', (e) => {
    if (!arr || e.pointerId !== arr.pid) return;
    const a = arr; arr = null;
    if (!a.ativo) { if (a.daPaleta) acrescentar(a.tipo); return; }
    soltar(a, e);
});
document.addEventListener('pointercancel', (e) => { if (arr && e.pointerId === arr.pid) { const a = arr; arr = null; if (a.ativo) encerrarArrasto(a); } });

function comecarArrasto(e) {
    arr.ativo = true;
    const r = arr.el.getBoundingClientRect();
    const f = arr.el.cloneNode(true);
    f.classList.add('bl-fantasma'); f.removeAttribute('data-id');
    f.querySelectorAll('[data-id]').forEach((x) => x.removeAttribute('data-id'));
    f.style.width = Math.min(r.width, 420) + 'px';
    document.body.append(f);
    arr.f = f; arr.dx = e.clientX - r.left; arr.dy = e.clientY - r.top;
    if (!arr.daPaleta) arr.el.classList.add('bl-arrastando');
    document.body.classList.add('bl-arrastando-algo');
    pararExecucao(true);
}
function alvo(e, a = arr) {
    const sob = document.elementFromPoint(e.clientX, e.clientY);
    if (!sob) return null;
    if (sob.closest('#bl-lixeira') || sob.closest('#bl-paleta')) return { apagar: true };
    let pilha = sob.closest('.bl-pilha');
    if (!pilha && sob.closest('#bl-montagem')) pilha = elRaiz;
    if (!pilha || !elMont.contains(pilha)) return null;
    if (!a.daPaleta && a.el.contains(pilha)) return null; // não cai dentro de si mesmo
    const filhos = [...pilha.children].filter((c) => c.classList.contains('bl-bloco'));
    let idx = filhos.length;
    for (let i = 0; i < filhos.length; i++) { const r = filhos[i].getBoundingClientRect(); if (e.clientY < r.top + Math.min(r.height / 2, 22)) { idx = i; break; } }
    return { pilha, idx, filhos };
}
function moverFantasma(e) {
    arr.f.style.transform = `translate(${e.clientX - arr.dx}px, ${e.clientY - arr.dy}px)`;
    // rolar a montagem quando chega perto da borda
    const rm = elMont.getBoundingClientRect();
    if (e.clientY > rm.top && e.clientY < rm.top + 30) elMont.scrollTop -= 10;
    else if (e.clientY < rm.bottom && e.clientY > rm.bottom - 30) elMont.scrollTop += 10;
    const a = alvo(e); arr.alvo = a;
    lixeira.classList.toggle('bl-lixeira-ativa', !!(a && a.apagar));
    arr.f.classList.toggle('bl-vai-apagar', !!(a && a.apagar));
    if (!a || a.apagar) { marca.remove(); return; }
    const pr = a.pilha.getBoundingClientRect();
    let y;
    if (a.idx < a.filhos.length) y = a.filhos[a.idx].getBoundingClientRect().top - pr.top - 3;
    else if (a.filhos.length) y = a.filhos[a.filhos.length - 1].getBoundingClientRect().bottom - pr.top + 1;
    else y = 2;
    marca.style.top = y + 'px';
    if (marca.parentNode !== a.pilha) a.pilha.append(marca);
}
function encerrarArrasto(a) {
    a.f?.remove(); marca.remove(); a.el.classList.remove('bl-arrastando');
    lixeira.classList.remove('bl-lixeira-ativa'); document.body.classList.remove('bl-arrastando-algo');
}
function soltar(a, e) {
    const t = alvo(e, a);
    encerrarArrasto(a);
    if (!t) return;
    if (t.apagar) {
        if (!a.daPaleta) { const p = acharPai(a.id); if (p) { p.lista.splice(p.i, 1); desenhar(); mudado(); } }
        return;
    }
    const pai = t.pilha.dataset.pai ? acharBloco(t.pilha.dataset.pai) : null;
    const destino = pai ? pai[t.pilha.dataset.ramo] : prog;
    if (a.daPaleta) { acrescentar(a.tipo, destino, t.idx); return; }
    const p = acharPai(a.id); if (!p) return;
    let idx = t.idx;
    const [b] = p.lista.splice(p.i, 1);
    if (p.lista === destino && p.i < idx) idx--;
    destino.splice(idx, 0, b);
    desenhar(); mudado();
}

/* ================= execução ================= */
let escreverFn = null; // usado quando a conferência roda em silêncio
let gen = null, passos = 0, timer = null, rodando = false, atualId = null, terminou = false;
const elSaida = $('bl-saida'), elVars = $('bl-vars'), elEstado = $('bl-estado');
const DELAYS = [1100, 800, 560, 400, 280, 180, 110, 60, 25, 0];
let saidaLinhas = [];

function escrever(txt) {
    if (escreverFn) { escreverFn(txt); return; }
    saidaLinhas.push(...String(txt).split('\n'));
    const d = document.createElement('div'); d.className = 'bl-saida-linha'; d.textContent = txt; elSaida.append(d);
    elSaida.scrollTop = elSaida.scrollHeight;
}
function estado(t) { elEstado.textContent = t; }
function desenharVars() {
    const linhas = [...vars.entries()].map(([n, v]) => {
        const tr = document.createElement('tr'); if (mudou.has(n)) tr.className = 'bl-mudou';
        const a = document.createElement('td'); a.textContent = n;
        const b = document.createElement('td'); b.textContent = formatar(v, true); b.title = nomeTipo(v);
        tr.append(a, b); return tr;
    });
    if (!linhas.length) { const tr = document.createElement('tr'); tr.innerHTML = '<td colspan="2" class="bl-sem-vars">nenhuma variável ainda</td>'; linhas.push(tr); }
    elVars.replaceChildren(...linhas);
    mudou.clear();
}
function realcarAtual(id, rolar = true) {
    document.querySelectorAll('.bl-atual').forEach((x) => x.classList.remove('bl-atual'));
    atualId = id; if (!id) return;
    const el = elMont.querySelector(`.bl-bloco[data-id="${id}"]`);
    if (el) { el.classList.add('bl-atual'); if (rolar) rolarDentro(elMont, el); }
    const ls = [...$('bl-codigo').querySelectorAll(`[data-id="${id}"]`)];
    ls.forEach((l) => l.classList.add('bl-atual'));
    if (ls[0] && rolar) rolarDentro($('bl-codigo'), ls[0]);
}
function rolarDentro(caixa, el) {
    const rc = caixa.getBoundingClientRect(), re = el.getBoundingClientRect();
    if (re.top < rc.top + 8 || re.top > rc.bottom - 30) caixa.scrollTop += re.top - rc.top - rc.height / 3;
}
function limparErro() { elMont.querySelectorAll('.bl-erro').forEach((x) => x.classList.remove('bl-erro')); elMont.querySelectorAll('.bl-msg-erro').forEach((x) => x.remove()); }
function reiniciar() { pararExecucao(false); zerar(); }
function zerar() {
    gen = null; passos = 0; terminou = false; vars = new Map(); zerarFuncoes(); mudou.clear(); saidaLinhas = [];
    elSaida.replaceChildren(); desenharVars(); realcarAtual(null); limparErro(); estado('');
}
function pararExecucao(invalidar) {
    clearTimeout(timer); timer = null; rodando = false; botoes();
    if (invalidar && gen) { gen = null; terminou = false; estado('O programa mudou: a execução recomeça do início.'); realcarAtual(null); }
}
function botoes() {
    $('bl-pausar').disabled = !rodando;
    $('bl-executar').disabled = rodando;
}
/** um passo; devolve false quando acabou ou deu erro */
function passo(mostrar = true) {
    if (!gen) {
        zerar();
        if (!prog.length) { estado('A montagem está vazia.'); pararExecucao(false); return false; }
        gen = executar(prog);
    }
    try {
        const r = gen.next();
        if (r.done) { fim(); return false; }
        passos++;
        if (passos > LIMITE) throw new ErroBloco(`Passou de ${LIMITE} passos e não terminou. Laço infinito? Confira se a condição um dia fica falsa.`, r.value);
        atualId = r.value;
        if (mostrar) { realcarAtual(r.value); desenharVars(); estado(`passo ${passos}`); }
        return true;
    } catch (er) {
        erro(er); return false;
    }
}
function erro(er) {
    pararExecucao(false); gen = null; terminou = true; desenharVars();
    const msg = er instanceof ErroBloco ? er.message : 'Erro inesperado: ' + er.message;
    if (!(er instanceof ErroBloco)) console.error(er);
    if (er.id) {
        realcarAtual(er.id);
        const el = elMont.querySelector(`.bl-bloco[data-id="${er.id}"]`);
        if (el) { el.classList.add('bl-erro'); const m = document.createElement('div'); m.className = 'bl-msg-erro'; m.textContent = msg; el.querySelector('.bl-cab').after(m); }
    }
    const d = document.createElement('div'); d.className = 'bl-saida-linha bl-saida-erro'; d.textContent = '⚠ ' + msg; elSaida.append(d);
    estado('Parou com erro.'); som('erro');
}
function fim() {
    pararExecucao(false); gen = null; terminou = true; realcarAtual(null); desenharVars();
    estado(`Terminou em ${passos} passo${passos === 1 ? '' : 's'}.`);
    if (desafioAtivo) conferir(true);
}
function rodar() {
    if (rodando) return;
    if (terminou || !gen) { reiniciar(); }
    rodando = true; botoes(); estado('executando…');
    const tic = () => {
        if (!rodando) return;
        const d = DELAYS[(+$('bl-velocidade').value || 5) - 1];
        if (d === 0) { for (let k = 0; k < 150; k++) if (!passo(k === 149)) return; timer = setTimeout(tic, 16); return; }
        if (passo()) timer = setTimeout(tic, d);
    };
    tic();
}
$('bl-executar').addEventListener('click', rodar);
$('bl-passo').addEventListener('click', () => { pararExecucao(false); passo(); });
$('bl-pausar').addEventListener('click', () => { pararExecucao(false); realcarAtual(atualId); desenharVars(); estado(`pausado no passo ${passos}`); });
$('bl-reiniciar').addEventListener('click', reiniciar);

/* execução instantânea (para conferir desafios) */
function executarTudo() {
    const v0 = vars, f0 = [funcs, globais, profundidade, lacos, passosFunc]; vars = new Map(); zerarFuncoes(); const s0 = saidaLinhas; saidaLinhas = [];
    const esc0 = escreverFn; escreverFn = (t) => saidaLinhas.push(...String(t).split('\n'));
    let n = 0, err = null;
    try { const g = executar(prog); while (!g.next().done) if (++n > LIMITE) throw new ErroBloco('laço infinito?', null); } catch (e) { err = e; }
    const out = saidaLinhas; vars = v0; [funcs, globais, profundidade, lacos, passosFunc] = f0; saidaLinhas = s0; escreverFn = esc0;
    return { out, err };
}

/* ================= linguagem ================= */
$('bl-linguagem').addEventListener('change', (e) => {
    const novo = e.target.value; if (!Object.hasOwn(NOMES_LING, novo)) return;
    ling = novo; gerar(); desenharVars();
    const url = app.dataset.salvar;
    if (!url) return;
    const token = document.querySelector('meta[name="csrf-token"]')?.content || '';
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': token }, body: JSON.stringify({ linguagem: ling }), credentials: 'same-origin' })
        .catch(() => { /* preferência não salva: tudo bem */ });
});

/* ================= exemplos ================= */
const B = (tipo, c = {}, filhos, senao) => ({ tipo, c, filhos: filhos || [], senao: senao || [] });
const EXEMPLOS = {
    contar: { nome: 'Contar até 3', prog: [B('comentario', { texto: 'conta de 1 até 3' }), B('para', { var: 'i', de: '1', ate: '3', passo: '1' }, [B('mostrar', { expr: '"Número " + i' })]), B('mostrar', { expr: '"Pronto!"' })] },
    parimpar: { nome: 'Par ou ímpar numa lista', prog: [
        B('lista', { nome: 'nums', valores: '4, 7, 10, 13' }),
        B('paracada', { var: 'n', lista: 'nums' }, [B('sesenao', { cond: 'n % 2 == 0' }, [B('mostrar', { expr: 'n + " é par"' })], [B('mostrar', { expr: 'n + " é ímpar"' })])]),
    ] },
    dobrar: { nome: 'Dobrar até passar de 100', prog: [
        B('var', { nome: 'x', valor: '1' }), B('var', { nome: 'vezes', valor: '0' }),
        B('enquanto', { cond: 'x <= 100' }, [B('mudar', { nome: 'x', op: '*', valor: '2' }), B('mudar', { nome: 'vezes', op: '+', valor: '1' })]),
        B('mostrar', { expr: '"x = " + x + " depois de " + vezes + " dobras"' }),
    ] },
    funcoes: { nome: 'Função e recursão (fatorial)', prog: [
        B('funcao', { nome: 'fat', params: 'n' }, [B('sesenao', { cond: 'n <= 1' }, [B('devolver', { valor: '1' })], [B('devolver', { valor: 'n * fat(n - 1)' })])]),
        B('para', { var: 'i', de: '1', ate: '5', passo: '1' }, [B('formatado', { modelo: '{i}! = {fat(i)}' })]),
    ] },
    listas: { nome: 'Listas: ordenar, transformar, somar', prog: [
        B('lista', { nome: 'nums', valores: '5, 3, 8, 1, 9' }),
        B('ordenar', { lista: 'nums', ordem: 'crescente' }),
        B('transformar', { nome: 'quadrados', expr: 'x * x', var: 'x', lista: 'nums', cond: 'x > 2' }),
        B('mostrar', { expr: '"Quadrados: " + juntar(quadrados, ", ")' }),
        B('formatado', { modelo: 'Soma: {soma(nums)}, maior: {maior(nums)}, tem 8? {contem(nums, 8)}' }),
    ] },
    dicionario: { nome: 'Dicionário de notas', prog: [
        B('dicionario', { nome: 'notas', pares: '"ana": 7, "bia": 9, "caio": 5' }),
        B('guardarchave', { dic: 'notas', chave: '"duda"', valor: '10' }),
        B('paracadachave', { var: 'aluno', var2: 'nota', dic: 'notas' }, [B('se', { cond: 'nota >= 7' }, [B('formatado', { modelo: '{maiusculas(aluno)} passou com {nota}' })])]),
        B('formatado', { modelo: 'Turma com {tamanho(notas)} alunos' }),
    ] },
    escolha: { nome: 'Escolher, parar e tentar', prog: [
        B('lista', { nome: 'entradas', valores: '"12", "7", "abc", "3", "fim", "5"' }),
        B('var', { nome: 'total', valor: '0' }),
        B('paracada', { var: 't', lista: 'entradas' }, [
            B('escolha', { expr: 't' }, [B('caso', { valor: '"fim"' }, [B('mostrar', { expr: '"achei o fim"' })])]),
            B('se', { cond: 't == "fim"' }, [B('parar')]),
            B('tentar', {}, [B('mudar', { nome: 'total', op: '+', valor: 'inteiro(t)' })], [B('formatado', { modelo: 'ignorei "{t}"' })]),
        ]),
        B('formatado', { modelo: 'Total: {total}' }),
    ] },
};
const selEx = $('bl-exemplo');
Object.entries(EXEMPLOS).forEach(([k, ex]) => { const o = document.createElement('option'); o.value = k; o.textContent = ex.nome; selEx.append(o); });
selEx.addEventListener('change', () => {
    const ex = EXEMPLOS[selEx.value]; selEx.value = '';
    if (!ex) return;
    if (prog.length && !confirm('Trocar o programa atual pelo exemplo?')) return;
    prog = normalizar(ex.prog); reiniciar(); desenhar(); salvar();
});
$('bl-limpar').addEventListener('click', () => {
    if (prog.length && !confirm('Apagar todos os blocos da montagem?')) return;
    prog = []; reiniciar(); desenhar(); salvar();
});

/* ================= desafios ================= */
const faixa = (a, b, f = (i) => String(i)) => { const r = []; for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) r.push(f(i)); return r; };
const DESAFIOS = [
    { id: 'ola', titulo: 'Primeira mensagem', texto: 'Mostre a frase Olá, mundo! (exatamente assim).', dica: 'Use um bloco "mostrar" com o texto entre aspas: "Olá, mundo!"', saida: ['Olá, mundo!'] },
    { id: 'um-a-cinco', titulo: 'De 1 a 5', texto: 'Mostre os números de 1 a 5, um por linha.', dica: 'Um bloco "para i de 1 até 5" com "mostrar i" dentro da boca.', saida: faixa(1, 5) },
    { id: 'regressiva', titulo: 'Contagem regressiva', texto: 'Mostre a contagem de 10 até 1 e, no fim, a palavra Já!', dica: 'No bloco "para", use de 10 até 1 com passo -1. O "mostrar" do Já! fica fora do laço.', saida: [...faixa(10, 1), 'Já!'] },
    { id: 'soma', titulo: 'Soma de 1 a 10', texto: 'Some os números de 1 a 10 e mostre só o total.', dica: 'Crie soma = 0 antes do laço; dentro, "mudar soma + i"; depois do laço, mostre soma.', saida: ['55'] },
    { id: 'pares', titulo: 'Só os pares', texto: 'Mostre os números pares de 1 até 20, um por linha.', dica: 'Dentro do "para", um "se i % 2 == 0" (o resto da divisão por 2 é zero nos pares). Ou use passo 2.', saida: faixa(1, 10, (i) => String(i * 2)) },
    { id: 'tabuada', titulo: 'Tabuada do 7', texto: 'Mostre a tabuada do 7 de 1 a 10 no formato 7 x 1 = 7.', dica: 'Junte texto e números com +: "7 x " + i + " = " + 7 * i', saida: faixa(1, 10, (i) => `7 x ${i} = ${7 * i}`) },
    { id: 'fatorial', titulo: 'Fatorial de 5', texto: 'Calcule 5! = 5 × 4 × 3 × 2 × 1 e mostre o resultado.', dica: 'Comece com f = 1 e, para i de 1 até 5, "mudar f × i".', saida: ['120'] },
    { id: 'maior', titulo: 'Maior da lista', texto: 'Crie a lista 4, 17, 9, 23, 12 e mostre o maior valor percorrendo a lista (sem escrever 23 direto!).', dica: 'Guarde maior = nums[0]; "para cada n em nums", se n > maior, criar maior = n.', saida: ['23'] },
    { id: 'fibonacci', titulo: 'Fibonacci', texto: 'Mostre os 10 primeiros termos de Fibonacci: 0, 1, 1, 2, 3, 5… (um por linha).', dica: 'Use a = 0 e b = 1. Repita 10 vezes: mostre a, crie prox = a + b, depois a = b e b = prox.', saida: ['0', '1', '1', '2', '3', '5', '8', '13', '21', '34'] },
    { id: 'funcao', titulo: 'Sua primeira função', texto: 'Crie a função quadrado(n), que devolve n × n, e mostre quadrado(1) até quadrado(5), um por linha.', dica: 'Bloco "função quadrado(n)" com "devolver n * n" dentro. Depois, "para i de 1 até 5" com "mostrar quadrado(i)".', saida: ['1', '4', '9', '16', '25'] },
    { id: 'transformar', titulo: 'Lista nova numa linha', texto: 'Crie a lista 3, 10, 4, 15, 8 e, com um bloco "nova lista", monte só os maiores que 5, dobrados. Mostre a lista nova.', dica: 'nova lista r = x * 2 para cada x em nums se x > 5. Depois, mostrar r.', saida: ['[20, 30, 16]'] },
    { id: 'parar', titulo: 'Até o primeiro grandão', texto: 'Percorra 7, 12, 9, 20, 5 mostrando cada número, mas pare (sem mostrar) no primeiro maior que 15.', dica: 'Dentro do "para cada": primeiro "se n > 15" com "parar o laço"; depois "mostrar n".', saida: ['7', '12', '9'] },
    { id: 'escolha', titulo: 'Um, dois, três, muitos', texto: 'Para n de 1 até 4, use "escolher" para mostrar um, dois, três e, do 4 em diante, muitos.', dica: '"escolher pelo valor de n" com casos 1, 2, 3 e um "caso contrário" com "muitos".', saida: ['um', 'dois', 'três', 'muitos'] },
    { id: 'dicionario', titulo: 'Estoque da feira', texto: 'Crie o dicionário "maçã": 3, "pera": 0, "uva": 7 e mostre só as frutas com estoque, no formato maçã: 3.', dica: '"para cada fruta → qtd em estoque" com "se qtd > 0" e "mostrar formatado {fruta}: {qtd}".', saida: ['maçã: 3', 'uva: 7'] },
    { id: 'fizzbuzz', titulo: 'FizzBuzz até 15', texto: 'De 1 a 15: mostre Fizz nos múltiplos de 3, Buzz nos de 5, FizzBuzz nos de 3 e 5 ao mesmo tempo e o próprio número nos outros.', dica: 'Teste primeiro i % 15 == 0 (ou i % 3 == 0 e i % 5 == 0), depois 3, depois 5. Encaixe "se-senão" dentro do "senão".', saida: faixa(1, 15, (i) => (i % 15 === 0 ? 'FizzBuzz' : i % 3 === 0 ? 'Fizz' : i % 5 === 0 ? 'Buzz' : String(i))) },
];
let feitos = new Set();
try { feitos = new Set(JSON.parse(ler(CH_FEITOS) || '[]')); } catch (e) { feitos = new Set(); }
function desenharDesafios() {
    $('bl-desafios').replaceChildren(...DESAFIOS.map((d, i) => {
        const li = document.createElement('li');
        const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'bl-desafio' + (feitos.has(d.id) ? ' bl-feito' : '') + (desafioAtivo === d ? ' bl-ativo' : '');
        bt.dataset.id = d.id;
        bt.innerHTML = `<span class="bl-d-num mono">${String(i + 1).padStart(2, '0')}</span><span class="bl-d-txt"><strong></strong><span></span></span><span class="bl-d-ok" aria-label="${feitos.has(d.id) ? 'concluído' : 'não concluído'}">${feitos.has(d.id) ? '✓' : ''}</span>`;
        bt.querySelector('strong').textContent = d.titulo; bt.querySelector('.bl-d-txt span').textContent = d.texto;
        li.append(bt); return li;
    }));
}
$('bl-desafios').addEventListener('click', (e) => {
    const bt = e.target.closest('.bl-desafio'); if (!bt) return;
    abrirDesafio(DESAFIOS.find((d) => d.id === bt.dataset.id));
});
function abrirDesafio(d) {
    desafioAtivo = d;
    $('bl-desafio-ativo').hidden = !d;
    if (d) {
        $('bl-da-titulo').textContent = `Desafio ${DESAFIOS.indexOf(d) + 1}: ${d.titulo}` + (feitos.has(d.id) ? ' ✓' : '');
        $('bl-da-texto').textContent = d.texto; $('bl-da-dica').textContent = d.dica;
        $('bl-da-resultado').textContent = ''; $('bl-da-resultado').className = 'bl-da-resultado';
        $('bl-desafio-ativo').querySelector('details').open = false;
        $('bl-desafio-ativo').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    desenharDesafios();
}
$('bl-sair-desafio').addEventListener('click', () => abrirDesafio(null));
$('bl-conferir').addEventListener('click', () => conferir(false));
function conferir(daExecucao) {
    const d = desafioAtivo; if (!d) return;
    const res = $('bl-da-resultado');
    let out;
    if (daExecucao) out = saidaLinhas;
    else { const r = executarTudo(); if (r.err) { res.className = 'bl-da-resultado bl-da-erro'; res.textContent = 'O programa parou com erro: ' + r.err.message + ' Use ▶ Executar para ver onde.'; som('erro'); return; } out = r.out; }
    const limpo = (l) => l.map((x) => x.replace(/\s+$/, ''));
    const a = limpo(out); while (a.length && a[a.length - 1] === '') a.pop();
    const esperado = d.saida;
    let dif = -1;
    for (let i = 0; i < Math.max(a.length, esperado.length); i++) if (a[i] !== esperado[i]) { dif = i; break; }
    if (dif === -1) {
        res.className = 'bl-da-resultado bl-da-ok';
        res.textContent = 'Acertou! A saída bate linha por linha. ' + (DESAFIOS.indexOf(d) < DESAFIOS.length - 1 ? 'Siga para o próximo desafio.' : 'Você completou todos!');
        if (!feitos.has(d.id)) { feitos.add(d.id); gravar(CH_FEITOS, JSON.stringify([...feitos])); }
        $('bl-da-titulo').textContent = `Desafio ${DESAFIOS.indexOf(d) + 1}: ${d.titulo} ✓`;
        desenharDesafios(); som('acerto');
    } else {
        res.className = 'bl-da-resultado bl-da-erro';
        const tem = a[dif], quer = esperado[dif];
        res.textContent = !a.length ? 'O programa não mostrou nada ainda.'
            : quer === undefined ? `Linha ${dif + 1}: sobrou "${tem}" (era para acabar antes).`
            : tem === undefined ? `Faltou a linha ${dif + 1}: era para aparecer "${quer}".`
            : `Linha ${dif + 1}: apareceu "${tem}", mas o esperado era "${quer}".`;
        som('erro');
    }
}

/* ================= início ================= */
try { prog = normalizar(JSON.parse(ler(CH_PROG) || 'null')); } catch (e) { prog = []; }
if (!ler(CH_PROG)) prog = normalizar(EXEMPLOS.contar.prog);
$('bl-linguagem').value = ling;
desenhar(); desenharVars(); desenharDesafios(); botoes();
}
