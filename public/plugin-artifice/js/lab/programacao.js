/*
 * Laboratório de Programação: editor de diagramas (fluxograma, UML de classes e entidade-relacionamento).
 * Estado: { nos: [...], ligacoes: [...], vista: {x, y, z} }, desenhado em SVG a cada mudança.
 */
import { iniciarLab, aviso, baixar, marcarAlterado, nomeProjeto, menuContexto, pedirTexto, pedirCor, pedirDetalhes, mostrarFicha, fecharFicha, somenteLeitura, PALETA, modoPreencher } from 'lab-comum';
import { PREENCHER, mascarar, operadoresEmPalavras, sentidoTrocado } from './programacao-preencher.js';

const ACENTO = '#4de2c5';
const GRADE = 20;
const NS = 'http://www.w3.org/2000/svg';

/* ---------------- tipos de bloco ---------------- */
const TIPOS = {
    inicio: { aba: 'fluxo', nome: 'Início / fim', w: 140, h: 50, texto: 'Início' },
    processo: { aba: 'fluxo', nome: 'Processo', w: 160, h: 64, texto: 'Processo' },
    decisao: { aba: 'fluxo', nome: 'Decisão', w: 150, h: 96, texto: 'Condição?' },
    es: { aba: 'fluxo', nome: 'Entrada / saída', w: 170, h: 60, texto: 'Ler dados' },
    subrotina: { aba: 'fluxo', nome: 'Sub-rotina', w: 170, h: 60, texto: 'Sub-rotina' },
    conector: { aba: 'fluxo', nome: 'Conector', w: 44, h: 44, texto: 'A' },
    comentario: { aba: 'fluxo', nome: 'Comentário', w: 170, h: 56, texto: 'Comentário' },
    classe: { aba: 'uml', nome: 'Classe', w: 200, h: 0, texto: 'Classe\n--\n- atributo: Tipo\n--\n+ metodo(): void' },
    interface: { aba: 'uml', nome: 'Interface', w: 200, h: 0, texto: 'Interface\n--\n+ operacao(): void' },
    enum: { aba: 'uml', nome: 'Enumeração', w: 180, h: 0, texto: 'Enumeracao\n--\nVALOR_A\nVALOR_B' },
    nota: { aba: 'uml', nome: 'Nota', w: 170, h: 70, texto: 'Nota' },
    entidade: { aba: 'er', nome: 'Entidade', w: 190, h: 0, texto: 'Entidade\nPK id\nnome' },
    relacionamento: { aba: 'er', nome: 'Relacionamento', w: 140, h: 76, texto: 'possui' },
    notaer: { aba: 'er', nome: 'Nota', w: 170, h: 70, texto: 'Nota', base: 'nota' },
};
const AUTO_ALTURA = new Set(['classe', 'interface', 'enum', 'entidade']);

const PONTAS = {
    seta: 'Seta (fluxo)',
    heranca: 'Herança (triângulo vazio)',
    realizacao: 'Realização (tracejada + triângulo)',
    composicao: 'Composição (losango cheio)',
    agregacao: 'Agregação (losango vazio)',
    dependencia: 'Dependência (tracejada)',
    associacao: 'Associação (linha simples)',
    er: 'ER (linha com cardinalidade)',
};
const CARDS = ['', '1', 'N', '0..1', '1..N', '0..N'];
const CORES = ['', '#4de2c5', '#8fb3ff', '#a78bfa', '#ff5d73', '#ffb547', '#7bd88f'];

/* ---------------- estado ---------------- */
let est = vazio();
let sel = new Set();      // ids de nós
let selLig = null;        // id de ligação
let hist = [];
let refazer = [];
let seq = 1;

// modo preencher: diagrama-modelo temporário (o do projeto fica guardado em `salvo` e volta ao sair)
const pre = { pr: null, dados: null, salvo: null, sel: [], id: null, textos: new Map(), cores: new Map(), cartoes: [] };
const preAtivo = () => !!pre.pr?.ativo();

function vazio() { return { nos: [], ligacoes: [], vista: { x: 60, y: 60, z: 1 } }; }
const novoId = (p) => p + (Date.now().toString(36)) + (seq++).toString(36);
const no = (id) => est.nos.find((n) => n.id === id);
const lig = (id) => est.ligacoes.find((l) => l.id === id);
const snap = (v) => (gradeLigada() ? Math.round(v / GRADE) * GRADE : Math.round(v));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function gravarHistorico() {
    if (somenteLeitura) return;
    hist.push(JSON.stringify({ nos: est.nos, ligacoes: est.ligacoes }));
    if (hist.length > 120) hist.shift();
    refazer = [];
    marcarAlterado();
}
function mudar(fn) { if (somenteLeitura || preAtivo()) return; gravarHistorico(); fn(); render(); }
function desfazer() {
    if (!hist.length || preAtivo()) return;
    refazer.push(JSON.stringify({ nos: est.nos, ligacoes: est.ligacoes }));
    Object.assign(est, JSON.parse(hist.pop()));
    limparSelecaoInvalida(); render(); marcarAlterado();
}
function refazerAcao() {
    if (!refazer.length || preAtivo()) return;
    hist.push(JSON.stringify({ nos: est.nos, ligacoes: est.ligacoes }));
    Object.assign(est, JSON.parse(refazer.pop()));
    limparSelecaoInvalida(); render(); marcarAlterado();
}
function limparSelecaoInvalida() {
    sel = new Set([...sel].filter((id) => no(id)));
    if (selLig && !lig(selLig)) selLig = null;
}

/* ---------------- DOM ---------------- */
const svg = document.getElementById('dg-svg');
const palco = document.getElementById('palco');
svg.innerHTML = `
<defs>
  <pattern id="dg-grade" width="${GRADE}" height="${GRADE}" patternUnits="userSpaceOnUse">
    <circle cx="1" cy="1" r="1" fill="#262c3d"/>
  </pattern>
</defs>
<rect class="ui" id="dg-fundo" x="0" y="0" width="100%" height="100%" fill="url(#dg-grade)"/>
<g id="dg-mundo"></g>
<rect class="ui" id="dg-laco" fill="rgba(77,226,197,.08)" stroke="${ACENTO}" stroke-dasharray="4 3" visibility="hidden"/>`;
const mundo = document.getElementById('dg-mundo');
const laco = document.getElementById('dg-laco');
const pattern = svg.querySelector('#dg-grade');
const gradeLigada = () => document.getElementById('dg-grade').checked;

/* estilo dentro do SVG: vale na tela e no arquivo exportado */
const ESTILO = `
.dg-no .forma{fill:#141826;stroke:#8a93a8;stroke-width:1.5}
.dg-no text{fill:#e7e9f0;font-family:'IBM Plex Sans',system-ui,'Segoe UI',sans-serif;font-size:13px}
.dg-no .cab{font-weight:600}
.dg-no .mono{font-family:'JetBrains Mono',Consolas,monospace;font-size:12px}
.dg-no .div{stroke:#8a93a8;stroke-width:1}
.dg-no .estereo{fill:#a3a9bc;font-size:11px;font-style:italic}
.dg-no .tag{font-family:'JetBrains Mono',Consolas,monospace;font-size:10px;font-weight:600}
.dg-no.comentario .forma{fill:none;stroke-dasharray:4 3}
.dg-no.comentario text{fill:#a3a9bc;font-style:italic}
.dg-no.nota .forma{fill:#1d1b14;stroke:#b8a36a}
.dg-lig path.linha{fill:none;stroke:#c9cfdd;stroke-width:1.6}
.dg-lig path.toque{fill:none;stroke:transparent;stroke-width:12}
.dg-lig.tracejada path.linha{stroke-dasharray:6 4}
.dg-lig text{fill:#e7e9f0;font-family:'IBM Plex Sans',system-ui,sans-serif;font-size:12px}
.dg-lig .card{font-family:'JetBrains Mono',Consolas,monospace;font-size:12px;fill:#ffb547}
.dg-lig rect.fundo-rotulo{fill:#0d0f16;stroke:#333a50}
`;

/* ---------------- geometria ---------------- */
function tipoBase(n) { return TIPOS[n.tipo]?.base || n.tipo; }

function quebrar(texto, larguraPx, px = 7.1) {
    const max = Math.max(4, Math.floor(larguraPx / px));
    const out = [];
    for (const linha of String(texto).split('\n')) {
        if (linha.length <= max) { out.push(linha); continue; }
        let atual = '';
        for (const p of linha.split(' ')) {
            if ((atual + ' ' + p).trim().length > max && atual) { out.push(atual); atual = p; }
            else atual = (atual ? atual + ' ' : '') + p;
            while (atual.length > max) { out.push(atual.slice(0, max)); atual = atual.slice(max); }
        }
        out.push(atual);
    }
    return out;
}

function compartimentos(texto) {
    const secs = [[]];
    for (const l of String(texto).split('\n')) {
        if (l.trim() === '--') secs.push([]); else secs[secs.length - 1].push(l);
    }
    return secs;
}

function alturaAuto(n) {
    if (tipoBase(n) === 'entidade') {
        const linhas = String(n.texto).split('\n');
        return 34 + Math.max(1, linhas.length - 1) * 20 + 8;
    }
    const secs = compartimentos(n.texto);
    const est0 = n.tipo === 'classe' ? 0 : 14;
    let h = 30 + est0;
    secs.slice(1).forEach((s) => { h += Math.max(1, s.length) * 18 + 10; });
    if (secs.length === 1) h += 10;
    return h;
}

function caixa(n) {
    if (AUTO_ALTURA.has(tipoBase(n))) {
        n.h = Math.max(alturaAuto(n), 40);
        // largura mínima para caber a linha mais longa (texto monoespaçado de 12 px)
        const maior = Math.max(...String(n.texto).split('\n').map((l) => l.length));
        const extra = tipoBase(n) === 'entidade' ? 70 : 20;
        n.w = Math.max(n.w, Math.ceil((maior * 7.3 + extra) / 10) * 10);
    }
    return { x: n.x, y: n.y, w: n.w, h: n.h };
}

const DIRS = { t: [0, -1], r: [1, 0], b: [0, 1], l: [-1, 0] };
function portaPos(n, p) {
    const c = caixa(n);
    return {
        t: { x: c.x + c.w / 2, y: c.y }, r: { x: c.x + c.w, y: c.y + c.h / 2 },
        b: { x: c.x + c.w / 2, y: c.y + c.h }, l: { x: c.x, y: c.y + c.h / 2 },
    }[p];
}
function centro(n) { const c = caixa(n); return { x: c.x + c.w / 2, y: c.y + c.h / 2 }; }

function portasAuto(a, b) {
    const ca = centro(a), cb = centro(b);
    const dx = cb.x - ca.x, dy = cb.y - ca.y;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? ['r', 'l'] : ['l', 'r'];
    return dy > 0 ? ['b', 't'] : ['t', 'b'];
}

function maisProxima(n, ponto) {
    let melhor = 't', d = Infinity;
    for (const p of ['t', 'r', 'b', 'l']) {
        const q = portaPos(n, p);
        const dd = (q.x - ponto.x) ** 2 + (q.y - ponto.y) ** 2;
        if (dd < d) { d = dd; melhor = p; }
    }
    return melhor;
}

/** Caminho ortogonal simples entre duas portas. */
function rota(p1, d1, p2, d2) {
    const S = 22;
    const e1 = { x: p1.x + DIRS[d1][0] * S, y: p1.y + DIRS[d1][1] * S };
    const e2 = { x: p2.x + DIRS[d2][0] * S, y: p2.y + DIRS[d2][1] * S };
    const pts = [p1, e1];
    const h1 = d1 === 'l' || d1 === 'r';
    const h2 = d2 === 'l' || d2 === 'r';
    if (h1 && h2) {
        // mesma direção (ex.: direita→direita): contorna por fora; opostas: corta no meio
        const mx = d1 === d2 ? (d1 === 'r' ? Math.max(e1.x, e2.x) : Math.min(e1.x, e2.x)) : (e1.x + e2.x) / 2;
        pts.push({ x: mx, y: e1.y }, { x: mx, y: e2.y });
    } else if (!h1 && !h2) {
        const my = d1 === d2 ? (d1 === 'b' ? Math.max(e1.y, e2.y) : Math.min(e1.y, e2.y)) : (e1.y + e2.y) / 2;
        pts.push({ x: e1.x, y: my }, { x: e2.x, y: my });
    }
    else if (h1) pts.push({ x: e2.x, y: e1.y });
    else pts.push({ x: e1.x, y: e2.y });
    pts.push(e2, p2);
    // remove pontos repetidos/colineares
    const limpos = [];
    for (const p of pts) {
        const u = limpos[limpos.length - 1];
        if (u && Math.abs(u.x - p.x) < .5 && Math.abs(u.y - p.y) < .5) continue;
        limpos.push(p);
    }
    return limpos;
}

function pontosLig(l) {
    const a = no(l.de), b = no(l.para);
    if (!a || !b) return null;
    let [pa, pb] = [l.portaDe, l.portaPara];
    if (!pa || pa === 'auto' || !pb || pb === 'auto') {
        const [xa, xb] = portasAuto(a, b);
        pa = pa && pa !== 'auto' ? pa : xa;
        pb = pb && pb !== 'auto' ? pb : xb;
    }
    return { pts: rota(portaPos(a, pa), pa, portaPos(b, pb), pb), pa, pb };
}

/* ---------------- desenho ---------------- */
function textoCentral(c, linhas, cls = '') {
    const lh = 17;
    const y0 = c.y + c.h / 2 - ((linhas.length - 1) * lh) / 2 + 4.5;
    return `<text class="${cls}" text-anchor="middle">${linhas.map((l, i) =>
        `<tspan x="${c.x + c.w / 2}" y="${y0 + i * lh}">${esc(l)}</tspan>`).join('')}</text>`;
}

function corDe(n) {
    const borda = n.corBorda || n.cor;
    const fundo = n.corFundo || (n.cor ? n.cor + '22' : '');
    if (!borda && !fundo) return '';
    return ` style="${borda ? `stroke:${borda};` : ''}${fundo ? `fill:${fundo}` : ''}"`;
}

function desenharNo(n) {
    const c = caixa(n);
    const t = tipoBase(n);
    const st = corDe(n);
    let s = '';
    const { x, y, w, h } = c;
    switch (t) {
        case 'inicio':
            s += `<rect class="forma" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"${st}/>`;
            s += textoCentral(c, quebrar(n.texto, w - 20));
            break;
        case 'processo':
            s += `<rect class="forma" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"${st}/>`;
            s += textoCentral(c, quebrar(n.texto, w - 16));
            break;
        case 'subrotina':
            s += `<rect class="forma" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"${st}/>`;
            s += `<line class="div" x1="${x + 11}" y1="${y}" x2="${x + 11}" y2="${y + h}"${(n.corBorda || n.cor) ? ` style="stroke:${n.corBorda || n.cor}"` : ''}/><line class="div" x1="${x + w - 11}" y1="${y}" x2="${x + w - 11}" y2="${y + h}"${(n.corBorda || n.cor) ? ` style="stroke:${n.corBorda || n.cor}"` : ''}/>`;
            s += textoCentral(c, quebrar(n.texto, w - 34));
            break;
        case 'decisao':
        case 'relacionamento':
            s += `<polygon class="forma" points="${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}"${st}/>`;
            s += textoCentral(c, quebrar(n.texto, w * .55));
            break;
        case 'es': {
            const k = Math.min(18, w / 6);
            s += `<polygon class="forma" points="${x + k},${y} ${x + w},${y} ${x + w - k},${y + h} ${x},${y + h}"${st}/>`;
            s += textoCentral(c, quebrar(n.texto, w - 2 * k - 12));
            break;
        }
        case 'conector':
            s += `<ellipse class="forma" cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}"${st}/>`;
            s += textoCentral(c, [String(n.texto).split('\n')[0]]);
            break;
        case 'comentario':
            s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent"/>`;
            s += `<path class="forma" d="M${x + 12},${y} H${x} V${y + h} H${x + 12}"${(n.corBorda || n.cor) ? ` style="stroke:${n.corBorda || n.cor}"` : ''}/>`;
            s += `<text text-anchor="start">${quebrar(n.texto, w - 18).map((l, i) =>
                `<tspan x="${x + 10}" y="${y + 20 + i * 17}">${esc(l)}</tspan>`).join('')}</text>`;
            break;
        case 'nota': {
            const d = 14;
            s += `<path class="forma" d="M${x},${y} H${x + w - d} L${x + w},${y + d} V${y + h} H${x} Z"${st}/>`;
            s += `<path class="div" d="M${x + w - d},${y} V${y + d} H${x + w}" fill="none"/>`;
            s += `<text text-anchor="start">${quebrar(n.texto, w - 20).map((l, i) =>
                `<tspan x="${x + 10}" y="${y + 21 + i * 17}">${esc(l)}</tspan>`).join('')}</text>`;
            break;
        }
        case 'classe': case 'interface': case 'enum': {
            const secs = compartimentos(n.texto);
            s += `<rect class="forma" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"${st}/>`;
            let cy = y;
            if (t !== 'classe') {
                s += `<text class="estereo" text-anchor="middle" x="${x + w / 2}" y="${y + 15}">${t === 'interface' ? '«interface»' : '«enumeração»'}</text>`;
                cy += 14;
            }
            const nome = (secs[0] || []).join(' ') || '';
            s += `<text class="cab" text-anchor="middle" x="${x + w / 2}" y="${cy + 20}"${t === 'interface' ? ' font-style="italic"' : ''}>${esc(nome)}</text>`;
            cy += 30;
            secs.slice(1).forEach((sec) => {
                s += `<line class="div" x1="${x}" y1="${cy}" x2="${x + w}" y2="${cy}"${(n.corBorda || n.cor) ? ` style="stroke:${n.corBorda || n.cor}"` : ''}/>`;
                sec.forEach((l, i) => {
                    s += `<text class="mono" x="${x + 9}" y="${cy + 17 + i * 18}">${esc(l)}</text>`;
                });
                cy += Math.max(1, sec.length) * 18 + 10;
            });
            break;
        }
        case 'entidade': {
            const linhas = String(n.texto).split('\n');
            s += `<rect class="forma" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"${st}/>`;
            s += `<rect x="${x}" y="${y}" width="${w}" height="30" rx="3" fill="${n.cor || ACENTO}" opacity=".16"/>`;
            s += `<text class="cab" text-anchor="middle" x="${x + w / 2}" y="${y + 20}">${esc(linhas[0])}</text>`;
            s += `<line class="div" x1="${x}" y1="${y + 30}" x2="${x + w}" y2="${y + 30}"${(n.corBorda || n.cor) ? ` style="stroke:${n.corBorda || n.cor}"` : ''}/>`;
            linhas.slice(1).forEach((l, i) => {
                const yy = y + 50 + i * 20;
                const m = l.match(/^\s*(PK|FK|PK\/FK|PK,\s*FK)\s+(.*)$/i);
                if (m) {
                    const pk = /PK/i.test(m[1]);
                    s += `<text class="tag" x="${x + 9}" y="${yy}" fill="${pk ? ACENTO : '#ffb547'}">${esc(m[1].toUpperCase())}</text>`;
                    const dx = Math.max(46, 16 + m[1].length * 6.4);
                    s += `<text class="mono" x="${x + dx}" y="${yy}"${pk ? ' text-decoration="underline" font-weight="600"' : ''}>${esc(m[2])}</text>`;
                } else {
                    s += `<text class="mono" x="${x + 46}" y="${yy}">${esc(l)}</text>`;
                }
            });
            break;
        }
        default:
            s += `<rect class="forma" x="${x}" y="${y}" width="${w}" height="${h}"${st}/>`;
            s += textoCentral(c, quebrar(n.texto, w - 16));
    }
    return `<g class="dg-no ${t}" data-id="${n.id}">${s}</g>`;
}

function marcadores() {
    const cor = '#c9cfdd';
    return `
<marker id="mk-seta" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,1 L11,6 L1,11 Z" fill="${cor}"/></marker>
<marker id="mk-aberta" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,1 L11,6 L1,11" fill="none" stroke="${cor}" stroke-width="1.5"/></marker>
<marker id="mk-triangulo" viewBox="0 0 16 16" refX="15" refY="8" markerWidth="16" markerHeight="16" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,1 L15,8 L1,15 Z" fill="#0d0f16" stroke="${cor}" stroke-width="1.5"/></marker>
<marker id="mk-losango-cheio" viewBox="0 0 22 12" refX="21" refY="6" markerWidth="22" markerHeight="12" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,6 L11,1 L21,6 L11,11 Z" fill="${cor}"/></marker>
<marker id="mk-losango-vazio" viewBox="0 0 22 12" refX="21" refY="6" markerWidth="22" markerHeight="12" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,6 L11,1 L21,6 L11,11 Z" fill="#0d0f16" stroke="${cor}" stroke-width="1.4"/></marker>`;
}

function pontaFinal(tipo) {
    return {
        seta: 'url(#mk-seta)', heranca: 'url(#mk-triangulo)', realizacao: 'url(#mk-triangulo)',
        composicao: 'url(#mk-losango-cheio)', agregacao: 'url(#mk-losango-vazio)', dependencia: 'url(#mk-aberta)',
    }[tipo] || '';
}

function desenharLig(l) {
    const r = pontosLig(l);
    if (!r) return '';
    const { pts, pa, pb } = r;
    const d = 'M' + pts.map((p) => `${p.x},${p.y}`).join(' L');
    const tracejada = l.tracejada ?? (l.tipo === 'dependencia' || l.tipo === 'realizacao');
    const ponta = pontaFinal(l.tipo);
    let s = `<path class="toque" d="${d}"/>`;
    s += `<path class="linha" d="${d}"${ponta ? ` marker-end="${ponta}"` : ''}${selLig === l.id ? ` style="stroke:${ACENTO}"` : (l.cor ? ` style="stroke:${l.cor}"` : '')}/>`;
    if (l.rotulo) {
        const meio = rotuloPos(pts);
        const lw = Math.max(24, l.rotulo.length * 7 + 12);
        s += `<rect class="fundo-rotulo" x="${meio.x - lw / 2}" y="${meio.y - 11}" width="${lw}" height="20" rx="5"/>`;
        s += `<text text-anchor="middle" x="${meio.x}" y="${meio.y + 4}">${esc(l.rotulo)}</text>`;
    }
    const card = (p, porta, txt) => {
        if (!txt) return '';
        const off = { t: [12, -8], b: [12, 18], l: [-14, -8], r: [14, -8] }[porta];
        return `<text class="card" text-anchor="middle" x="${p.x + off[0]}" y="${p.y + off[1]}">${esc(txt)}</text>`;
    };
    s += card(pts[0], pa, l.cardDe);
    s += card(pts[pts.length - 1], pb, l.cardPara);
    return `<g class="dg-lig${tracejada ? ' tracejada' : ''}" data-lig="${l.id}">${s}</g>`;
}

function rotuloPos(pts) {
    // ponto no meio do comprimento do caminho
    let total = 0;
    const seg = [];
    for (let i = 1; i < pts.length; i++) {
        const c = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        seg.push(c); total += c;
    }
    let alvo = total / 2;
    for (let i = 1; i < pts.length; i++) {
        if (alvo <= seg[i - 1]) {
            const k = seg[i - 1] ? alvo / seg[i - 1] : 0;
            return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k };
        }
        alvo -= seg[i - 1];
    }
    return pts[0];
}

function desenharUi() {
    let s = '';
    const z = est.vista.z;
    for (const id of sel) {
        const n = no(id);
        if (!n) continue;
        const c = caixa(n);
        s += `<rect x="${c.x - 4}" y="${c.y - 4}" width="${c.w + 8}" height="${c.h + 8}" rx="6" fill="none" stroke="${ACENTO}" stroke-width="${1.4 / z}" stroke-dasharray="${5 / z} ${3 / z}" pointer-events="none"/>`;
        if (sel.size === 1 && !somenteLeitura) {
            const r = 7 / z;
            s += `<rect data-redim="${n.id}" x="${c.x + c.w - r / 2}" y="${c.y + c.h - r / 2}" width="${r}" height="${r}" fill="${ACENTO}" style="cursor:nwse-resize"/>`;
        }
    }
    // portas nos blocos selecionados ou sob o mouse
    const comPortas = new Set(somenteLeitura ? [] : [...sel]);
    if (hoverId && !somenteLeitura) comPortas.add(hoverId);
    if (arrasto?.modo === 'ligar' && arrasto.alvo) comPortas.add(arrasto.alvo);
    for (const id of comPortas) {
        const n = no(id);
        if (!n) continue;
        for (const p of ['t', 'r', 'b', 'l']) {
            const q = portaPos(n, p);
            s += `<circle data-porta="${p}" data-no="${n.id}" cx="${q.x}" cy="${q.y}" r="${6 / z}" fill="#07080c" stroke="${ACENTO}" stroke-width="${1.6 / z}" style="cursor:crosshair"/>`;
        }
    }
    if (arrasto?.modo === 'ligar' && arrasto.atual) {
        const a = arrasto.origemPos;
        const b = arrasto.atual;
        s += `<path d="M${a.x},${a.y} L${b.x},${b.y}" stroke="${ACENTO}" stroke-width="${1.6 / z}" stroke-dasharray="${6 / z} ${4 / z}" fill="none" pointer-events="none"/>`;
    }
    return `<g class="ui">${s}</g>`;
}

let hoverId = null;

function render() {
    const v = est.vista;
    mundo.setAttribute('transform', `translate(${v.x},${v.y}) scale(${v.z})`);
    pattern.setAttribute('patternTransform', `translate(${v.x},${v.y}) scale(${v.z})`);
    mundo.innerHTML = `<style>${ESTILO}</style><defs>${marcadores()}</defs>`
        + est.ligacoes.map(desenharLig).join('')
        + est.nos.map(desenharNo).join('')
        + desenharUi();
    document.getElementById('dg-zoom').textContent = Math.round(v.z * 100) + '%';
    document.getElementById('dg-desfazer').disabled = !hist.length;
    document.getElementById('dg-refazer').disabled = !refazer.length;
    document.getElementById('dg-dica').style.display = est.nos.length ? 'none' : '';
    renderPainel();
}

/* ---------------- coordenadas ---------------- */
function paraMundo(ev) {
    const r = svg.getBoundingClientRect();
    return { x: (ev.clientX - r.left - est.vista.x) / est.vista.z, y: (ev.clientY - r.top - est.vista.y) / est.vista.z };
}
function centroVista() {
    const r = svg.getBoundingClientRect();
    return { x: (r.width / 2 - est.vista.x) / est.vista.z, y: (r.height / 2 - est.vista.y) / est.vista.z };
}

/* ---------------- criar ---------------- */
function criarNo(tipo, x, y, extra = {}) {
    const t = TIPOS[tipo];
    const n = {
        id: novoId('n'), tipo, x: snap(x - t.w / 2), y: snap(y - (t.h || 60) / 2),
        w: t.w, h: t.h || 60, texto: t.texto, cor: '', ...extra,
    };
    mudar(() => { est.nos.push(n); sel = new Set([n.id]); selLig = null; });
    return n;
}

function tipoLigPadrao(a, b) {
    const ta = tipoBase(a), tb = tipoBase(b);
    if (['entidade', 'relacionamento'].includes(ta) || ['entidade', 'relacionamento'].includes(tb)) return 'er';
    if (['classe', 'interface', 'enum'].includes(ta) && tb === 'interface') return 'realizacao';
    if (['classe', 'interface', 'enum'].includes(ta)) return 'associacao';
    if (ta === 'nota' || tb === 'nota' || ta === 'comentario' || tb === 'comentario') return 'dependencia';
    return 'seta';
}

/* ---------------- interação no palco ---------------- */
let arrasto = null;
let espaco = false;

svg.addEventListener('pointerdown', (ev) => {
    if (editorAtivo) fecharEditor(true);
    svg.focus({ preventScroll: true });
    const alvo = ev.target;
    const p = paraMundo(ev);

    if (ev.button === 2) return;
    if (preAtivo()) {
        // modo preencher: clicar num bloco pergunta sobre ele; o resto só move a vista (nada é editado)
        const g = alvo.closest('[data-id]');
        if (ev.button === 0 && g && !espaco) {
            if (!pre.pr.perguntar(g.dataset.id)) aviso('Este bloco não faz parte do exercício.', 'erro');
            return;
        }
        if (ev.button > 1) return;
        arrasto = { modo: 'pan', sx: ev.clientX, sy: ev.clientY, vx: est.vista.x, vy: est.vista.y };
        svg.classList.add('pan');
        svg.setPointerCapture(ev.pointerId);
        return;
    }
    if (ev.button === 1 || espaco || (ev.button === 0 && !alvo.closest('[data-id],[data-lig],[data-porta],[data-redim]') && !ev.shiftKey)) {
        if (ev.button === 0 && !espaco && !ev.shiftKey) {
            sel.clear(); selLig = null; fecharFicha();
            if (ligando) { aviso('Ligação cancelada.'); cancelarLigar(); }
            render();
        }
        arrasto = { modo: 'pan', sx: ev.clientX, sy: ev.clientY, vx: est.vista.x, vy: est.vista.y };
        svg.classList.add('pan');
        svg.setPointerCapture(ev.pointerId);
        return;
    }
    if (ev.button !== 0) return;

    if (ligando) {
        const g = alvo.closest('[data-id]');
        if (g && g.dataset.id !== ligando) criarLigacao(ligando, g.dataset.id);
        else if (!g) aviso('Ligação cancelada.');
        cancelarLigar();
        return;
    }
    fecharFicha();
    if (somenteLeitura) {
        const g = alvo.closest('[data-id]');
        const gl = alvo.closest('[data-lig]');
        if (g) { sel = new Set([g.dataset.id]); selLig = null; render(); fichaNo(g.dataset.id, ev); }
        else if (gl) { selLig = gl.dataset.lig; sel.clear(); render(); fichaLig(gl.dataset.lig, ev); }
        return;
    }

    const porta = alvo.closest('[data-porta]');
    if (porta) {
        const n = no(porta.dataset.no);
        arrasto = { modo: 'ligar', de: n.id, portaDe: porta.dataset.porta, origemPos: portaPos(n, porta.dataset.porta), atual: p, alvo: null };
        svg.setPointerCapture(ev.pointerId);
        render();
        return;
    }
    const redim = alvo.closest('[data-redim]');
    if (redim) {
        const n = no(redim.dataset.redim);
        arrasto = { modo: 'redim', id: n.id, p0: p, w0: n.w, h0: n.h, antes: JSON.stringify({ nos: est.nos, ligacoes: est.ligacoes }), mexeu: false };
        svg.setPointerCapture(ev.pointerId);
        return;
    }
    const gNo = alvo.closest('[data-id]');
    if (gNo) {
        const id = gNo.dataset.id;
        if (ev.shiftKey) { sel.has(id) ? sel.delete(id) : sel.add(id); }
        else if (!sel.has(id)) sel = new Set([id]);
        selLig = null;
        arrasto = {
            modo: 'mover', p0: p, mexeu: false,
            orig: [...sel].map((i) => ({ id: i, x: no(i).x, y: no(i).y })),
            antes: JSON.stringify({ nos: est.nos, ligacoes: est.ligacoes }),
        };
        svg.setPointerCapture(ev.pointerId);
        render();
        return;
    }
    const gLig = alvo.closest('[data-lig]');
    if (gLig) {
        selLig = gLig.dataset.lig;
        sel.clear();
        render();
        fichaLig(selLig, ev);
        return;
    }
    if (ev.shiftKey) {
        arrasto = { modo: 'laco', p0: p, base: new Set(sel) };
        svg.setPointerCapture(ev.pointerId);
    }
});

svg.addEventListener('pointermove', (ev) => {
    const p = paraMundo(ev);
    if (!arrasto) {
        const g = ev.target.closest?.('[data-id],[data-porta]');
        const id = g ? (g.dataset.id || g.dataset.no) : null;
        if (id !== hoverId) { hoverId = id; render(); }
        return;
    }
    if (arrasto.modo === 'pan') {
        est.vista.x = arrasto.vx + ev.clientX - arrasto.sx;
        est.vista.y = arrasto.vy + ev.clientY - arrasto.sy;
        render();
    } else if (arrasto.modo === 'mover') {
        const dx = p.x - arrasto.p0.x, dy = p.y - arrasto.p0.y;
        if (!arrasto.mexeu && Math.hypot(dx, dy) < 3 / est.vista.z) return;
        arrasto.mexeu = true;
        for (const o of arrasto.orig) { const n = no(o.id); n.x = snap(o.x + dx); n.y = snap(o.y + dy); }
        render();
    } else if (arrasto.modo === 'redim') {
        const n = no(arrasto.id);
        arrasto.mexeu = true;
        n.w = Math.max(40, snap(arrasto.w0 + p.x - arrasto.p0.x));
        if (!AUTO_ALTURA.has(tipoBase(n))) n.h = Math.max(30, snap(arrasto.h0 + p.y - arrasto.p0.y));
        if (n.tipo === 'conector') n.h = n.w;
        render();
    } else if (arrasto.modo === 'ligar') {
        arrasto.atual = p;
        const g = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('[data-id],[data-porta]');
        const id = g ? (g.dataset.id || g.dataset.no) : null;
        arrasto.alvo = id && id !== arrasto.de ? id : null;
        render();
    } else if (arrasto.modo === 'laco') {
        const x = Math.min(p.x, arrasto.p0.x), y = Math.min(p.y, arrasto.p0.y);
        const w = Math.abs(p.x - arrasto.p0.x), h = Math.abs(p.y - arrasto.p0.y);
        const v = est.vista;
        laco.setAttribute('x', x * v.z + v.x); laco.setAttribute('y', y * v.z + v.y);
        laco.setAttribute('width', w * v.z); laco.setAttribute('height', h * v.z);
        laco.setAttribute('visibility', 'visible');
        sel = new Set(arrasto.base);
        for (const n of est.nos) {
            const c = caixa(n);
            if (c.x >= x && c.y >= y && c.x + c.w <= x + w && c.y + c.h <= y + h) sel.add(n.id);
        }
        render();
    }
});

function fimArrasto(ev) {
    if (!arrasto) return;
    const a = arrasto;
    arrasto = null;
    svg.classList.remove('pan');
    laco.setAttribute('visibility', 'hidden');
    if (a.modo === 'mover' && !a.mexeu && ev && sel.size === 1) fichaNo([...sel][0], ev);
    if ((a.modo === 'mover' || a.modo === 'redim') && a.mexeu) {
        hist.push(a.antes); if (hist.length > 120) hist.shift();
        refazer = []; marcarAlterado();
    }
    if (a.modo === 'ligar' && ev) {
        const p = paraMundo(ev);
        const el = document.elementFromPoint(ev.clientX, ev.clientY);
        const portaEl = el?.closest?.('[data-porta]');
        const gNo = el?.closest?.('[data-id]');
        const alvoId = portaEl?.dataset.no || gNo?.dataset.id || a.alvo;
        if (alvoId && alvoId !== a.de) {
            const b = no(alvoId);
            const portaPara = portaEl && portaEl.dataset.no === alvoId ? portaEl.dataset.porta : maisProxima(b, a.origemPos);
            criarLigacao(a.de, alvoId, a.portaDe, portaPara);
            return;
        }
        // soltou no vazio: cria um bloco do mesmo tipo já ligado (fluxo rápido)
        const origem = no(a.de);
        if (Math.hypot(p.x - a.origemPos.x, p.y - a.origemPos.y) > 60) {
            const tipo = ['inicio', 'decisao', 'conector', 'comentario'].includes(origem.tipo) ? 'processo' : origem.tipo;
            const t = TIPOS[tipo];
            const n = { id: novoId('n'), tipo, x: snap(p.x - t.w / 2), y: snap(p.y - (t.h || 60) / 2), w: t.w, h: t.h || 60, texto: t.texto, cor: '' };
            const nova = { id: novoId('l'), de: a.de, para: n.id, portaDe: a.portaDe, portaPara: 'auto', tipo: tipoLigPadrao(origem, n), rotulo: '', cardDe: '', cardPara: '' };
            mudar(() => { est.nos.push(n); est.ligacoes.push(nova); sel = new Set([n.id]); selLig = null; });
            return;
        }
    }
    render();
}
svg.addEventListener('pointerup', fimArrasto);
svg.addEventListener('pointercancel', () => { arrasto = null; svg.classList.remove('pan'); render(); });
svg.addEventListener('pointerleave', () => { if (!arrasto && hoverId) { hoverId = null; render(); } });

/* zoom suave: a roda define um alvo e a vista interpola até ele, sempre em direção ao cursor */
let zoomAlvo = null, zoomPos = { x: 0, y: 0 }, zoomRaf = 0;
function passoZoom() {
    zoomRaf = 0;
    if (zoomAlvo == null) return;
    let z = est.vista.z + (zoomAlvo - est.vista.z) * 0.2;
    if (Math.abs(zoomAlvo - z) < zoomAlvo * 0.002) { z = zoomAlvo; zoomAlvo = null; }
    zoomEm(zoomPos.x, zoomPos.y, z);
    if (zoomAlvo != null) zoomRaf = requestAnimationFrame(passoZoom);
}
svg.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const r = svg.getBoundingClientRect();
    zoomPos = { x: ev.clientX - r.left, y: ev.clientY - r.top };
    const fator = Math.exp(-ev.deltaY * (ev.deltaMode === 1 ? 16 : 1) * 0.0011);
    zoomAlvo = Math.min(3, Math.max(0.2, (zoomAlvo ?? est.vista.z) * fator));
    if (!zoomRaf) zoomRaf = requestAnimationFrame(passoZoom);
}, { passive: false });

function zoomEm(mx, my, z) {
    const v = est.vista;
    z = Math.min(3, Math.max(0.2, z));
    v.x = mx - ((mx - v.x) / v.z) * z;
    v.y = my - ((my - v.y) / v.z) * z;
    v.z = z;
    render();
}

svg.addEventListener('dblclick', (ev) => {
    if (somenteLeitura || preAtivo()) return;
    const gNo = ev.target.closest('[data-id]');
    if (gNo) { abrirEditorNo(gNo.dataset.id); return; }
    const gLig = ev.target.closest('[data-lig]');
    if (gLig) { abrirEditorLig(gLig.dataset.lig, ev); return; }
    // duplo clique no vazio: novo processo
    const p = paraMundo(ev);
    const aba = document.querySelector('.dg-abas .ativo')?.dataset.aba || 'fluxo';
    criarNo({ fluxo: 'processo', uml: 'classe', er: 'entidade' }[aba], p.x, p.y);
});

/* ---------------- edição de texto sobreposta ---------------- */
let editorAtivo = null;
function abrirEditor(valor, retangulo, aoSalvar) {
    fecharEditor(true);
    const ta = document.createElement('textarea');
    ta.className = 'dg-editor';
    ta.value = valor;
    Object.assign(ta.style, {
        left: retangulo.x + 'px', top: retangulo.y + 'px',
        width: Math.max(160, retangulo.w) + 'px', height: Math.max(48, retangulo.h) + 'px',
    });
    palco.appendChild(ta);
    ta.focus();
    ta.select();
    editorAtivo = { ta, aoSalvar, original: valor };
    ta.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); fecharEditor(false); }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); fecharEditor(true); }
    });
    ta.addEventListener('blur', () => setTimeout(() => fecharEditor(true), 0));
}
function fecharEditor(salvar) {
    if (!editorAtivo) return;
    const { ta, aoSalvar, original } = editorAtivo;
    editorAtivo = null;
    if (salvar && ta.value !== original) aoSalvar(ta.value);
    ta.remove();
    svg.focus({ preventScroll: true });
}
function telaDe(c) {
    const v = est.vista;
    const rs = svg.getBoundingClientRect(), rp = palco.getBoundingClientRect();
    return { x: c.x * v.z + v.x + rs.left - rp.left, y: c.y * v.z + v.y + rs.top - rp.top, w: c.w * v.z, h: c.h * v.z };
}
function abrirEditorNo(id) {
    const n = no(id);
    sel = new Set([id]); selLig = null; render();
    const r = telaDe(caixa(n));
    const linhas = String(n.texto).split('\n').length;
    abrirEditor(n.texto, { ...r, h: Math.max(r.h, linhas * 18 + 16) }, (t) => mudar(() => { n.texto = t; }));
}
function abrirEditorLig(id, ev) {
    const l = lig(id);
    selLig = id; sel.clear(); render();
    const r = pontosLig(l);
    const m = rotuloPos(r.pts);
    const t = telaDe({ x: m.x, y: m.y, w: 0, h: 0 });
    abrirEditor(l.rotulo || '', { x: t.x - 80, y: t.y - 20, w: 160, h: 40 }, (txt) => mudar(() => { l.rotulo = txt.replace(/\n/g, ' ').trim(); }));
}

/* ---------------- teclado ---------------- */
document.addEventListener('keydown', (ev) => {
    if (ev.target.closest('input, textarea, select')) return;
    const ctrl = ev.ctrlKey || ev.metaKey;
    if (preAtivo() && ev.key !== ' ') return;
    if (somenteLeitura && !(ev.key === ' ' || ev.key === 'Escape' || (ctrl && ev.key.toLowerCase() === 'a'))) return;
    if (ctrl && ev.key.toLowerCase() === 'c') { if (sel.size) { ev.preventDefault(); copiar(); } return; }
    if (ctrl && ev.key.toLowerCase() === 'v') { ev.preventDefault(); colar(); return; }
    if (ev.key === ' ' && !espaco) { espaco = true; svg.classList.add('espaco'); ev.preventDefault(); return; }
    if (ctrl && ev.key.toLowerCase() === 'z' && !ev.shiftKey) { ev.preventDefault(); desfazer(); return; }
    if (ctrl && (ev.key.toLowerCase() === 'y' || (ev.key.toLowerCase() === 'z' && ev.shiftKey))) { ev.preventDefault(); refazerAcao(); return; }
    if (ctrl && ev.key.toLowerCase() === 'd') { ev.preventDefault(); duplicar(); return; }
    if (ctrl && ev.key.toLowerCase() === 'a') { ev.preventDefault(); sel = new Set(est.nos.map((n) => n.id)); selLig = null; render(); return; }
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); excluirSelecao(); return; }
    if (ev.key === 'Escape') { sel.clear(); selLig = null; fecharFicha(); cancelarLigar(); render(); return; }
    if (ev.key === 'Enter' && sel.size === 1) { ev.preventDefault(); abrirEditorNo([...sel][0]); return; }
    const setas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (setas && sel.size) {
        ev.preventDefault();
        const passo = ev.shiftKey ? GRADE * 2 : (gradeLigada() ? GRADE : 2);
        mudar(() => { for (const id of sel) { const n = no(id); n.x += setas[0] * passo; n.y += setas[1] * passo; } });
    }
});
document.addEventListener('keyup', (ev) => { if (ev.key === ' ') { espaco = false; svg.classList.remove('espaco'); } });

function excluirSelecao() {
    if (selLig) { mudar(() => { est.ligacoes = est.ligacoes.filter((l) => l.id !== selLig); selLig = null; }); return; }
    if (!sel.size) return;
    mudar(() => {
        est.nos = est.nos.filter((n) => !sel.has(n.id));
        est.ligacoes = est.ligacoes.filter((l) => !sel.has(l.de) && !sel.has(l.para));
        sel.clear();
    });
}

function duplicar() {
    if (!sel.size) return;
    mudar(() => {
        const mapa = {};
        const novos = [];
        for (const id of sel) {
            const n = no(id);
            const c = { ...n, id: novoId('n'), x: n.x + GRADE * 2, y: n.y + GRADE * 2 };
            if (n.det) c.det = JSON.parse(JSON.stringify(n.det));
            mapa[id] = c.id; novos.push(c);
        }
        const ligs = est.ligacoes.filter((l) => mapa[l.de] && mapa[l.para])
            .map((l) => ({ ...l, id: novoId('l'), de: mapa[l.de], para: mapa[l.para] }));
        est.nos.push(...novos);
        est.ligacoes.push(...ligs);
        sel = new Set(novos.map((n) => n.id));
    });
}

/* ---------------- ligações, ficha e menu do botão direito ---------------- */
let ligando = null;
let area = null;      // área de transferência interna (cópia de blocos)

function cancelarLigar() { ligando = null; svg.style.cursor = ''; }
function iniciarLigar(id) {
    ligando = id;
    svg.style.cursor = 'crosshair';
    aviso('Clique no bloco de destino (Esc cancela).');
}

function criarLigacao(de, para, portaDe = 'auto', portaPara = 'auto') {
    const a = no(de), b = no(para);
    if (!a || !b || de === para) return;
    if (portaPara === 'auto' && portaDe !== 'auto') portaPara = maisProxima(b, portaPos(a, portaDe));
    const nova = { id: novoId('l'), de, para, portaDe, portaPara, tipo: tipoLigPadrao(a, b), rotulo: '', cardDe: '', cardPara: '' };
    mudar(() => { est.ligacoes.push(nova); selLig = nova.id; sel.clear(); });
}

function nomeNo(n) { return (n.det?.nome || primeiraLinha(n)) || TIPOS[n.tipo]?.nome || n.tipo; }

function fichaNo(id, ev) {
    const n = no(id);
    if (!n) return;
    const entra = est.ligacoes.filter((l) => l.para === id).map((l) => nomeNo(no(l.de) || { tipo: '?' }));
    const sai = est.ligacoes.filter((l) => l.de === id).map((l) => nomeNo(no(l.para) || { tipo: '?' }));
    const d = n.det || {};
    const linhas = [['Tipo', TIPOS[n.tipo]?.nome || n.tipo]];
    linhas.push(['Entradas', entra.length ? entra.join(', ') : 'nenhuma']);
    linhas.push(['Saídas', sai.length ? sai.join(', ') : 'nenhuma']);
    (d.campos || []).forEach((c) => linhas.push([c.chave || '—', c.valor]));
    const acoes = somenteLeitura ? [] : [{ rotulo: 'Detalhar…', acao: () => { fecharFicha(); detalhar(n); } }];
    mostrarFicha(ev.clientX, ev.clientY, {
        titulo: nomeNo(n), subtitulo: d.subtitulo || '', linhas,
        texto: String(n.texto).replace(/\n--\n?/g, '\n').slice(0, 400),
        html: d.nota ? `<p class="nota">${esc(d.nota)}</p>` : '', acoes,
    });
}

function fichaLig(id, ev) {
    const l = lig(id);
    if (!l) return;
    const linhas = [['Tipo', PONTAS[l.tipo] || l.tipo], ['De', nomeNo(no(l.de))], ['Para', nomeNo(no(l.para))]];
    if (l.rotulo) linhas.push(['Rótulo', l.rotulo]);
    if (l.cardDe || l.cardPara) linhas.push(['Cardinalidade', `${l.cardDe || '—'} → ${l.cardPara || '—'}`]);
    mostrarFicha(ev.clientX, ev.clientY, { titulo: 'Ligação', linhas });
}

async function detalhar(n) {
    const d = n.det || {};
    const r = await pedirDetalhes({ titulo: 'Detalhes: ' + nomeNo(n), nome: d.nome || '', subtitulo: d.subtitulo || '', nota: d.nota || '', campos: d.campos || [] });
    if (r) mudar(() => { n.det = r; });
}

async function renomear(n) {
    const linhas = String(n.texto).split('\n');
    const v = await pedirTexto({ titulo: 'Renomear', rotulo: 'Nome / título', valor: linhas[0] });
    if (v === null) return;
    linhas[0] = v;
    mudar(() => { n.texto = linhas.join('\n'); });
}

function copiar() {
    const ids = new Set(sel);
    area = {
        nos: est.nos.filter((n) => ids.has(n.id)).map((n) => JSON.parse(JSON.stringify(n))),
        ligacoes: est.ligacoes.filter((l) => ids.has(l.de) && ids.has(l.para)).map((l) => ({ ...l })),
    };
    aviso(area.nos.length + ' bloco(s) copiado(s).');
}
function colar(p) {
    if (somenteLeitura) return;
    if (!area?.nos.length) { aviso('Nada copiado ainda. Selecione blocos e use Ctrl+C.', 'erro'); return; }
    const x0 = Math.min(...area.nos.map((n) => n.x)), y0 = Math.min(...area.nos.map((n) => n.y));
    const alvo = p || { x: x0 + GRADE * 2, y: y0 + GRADE * 2 };
    const mapa = {};
    const novos = area.nos.map((n) => {
        const c = { ...JSON.parse(JSON.stringify(n)), id: novoId('n'), x: snap(alvo.x + n.x - x0), y: snap(alvo.y + n.y - y0) };
        mapa[n.id] = c.id;
        return c;
    });
    const ligs = area.ligacoes.map((l) => ({ ...l, id: novoId('l'), de: mapa[l.de], para: mapa[l.para] }));
    mudar(() => { est.nos.push(...novos); est.ligacoes.push(...ligs); sel = new Set(novos.map((n) => n.id)); selLig = null; });
}

function alvosDe(n) { return sel.has(n.id) ? [...sel].map(no).filter(Boolean) : [n]; }

function escalar(n, f) {
    mudar(() => {
        for (const m of alvosDe(n)) {
            const c = caixa(m), cx = c.x + c.w / 2, cy = c.y + c.h / 2;
            m.w = Math.max(40, Math.round(c.w * f));
            if (!AUTO_ALTURA.has(tipoBase(m))) m.h = Math.max(30, Math.round(c.h * f));
            if (m.tipo === 'conector') m.h = m.w;
            m.x = Math.round(cx - m.w / 2); m.y = Math.round(cy - caixa(m).h / 2);
        }
    });
}
function empurrar(n, dx, dy) {
    mudar(() => { for (const m of alvosDe(n)) { m.x += dx; m.y += dy; } });
}
function pintar(n, campo, cor) {
    mudar(() => { for (const m of alvosDe(n)) { if (m.cor) { m.corBorda = m.corBorda || m.cor; m.corFundo = m.corFundo || m.cor + '22'; m.cor = ''; } m[campo] = cor; } });
}
function itensCor(aplicar, atual) {
    const it = [{ rotulo: 'Padrão', acao: () => aplicar('') }];
    PALETA.forEach((c) => it.push({ rotulo: c === atual ? c + ' ✓' : c, cor: c, acao: () => aplicar(c) }));
    it.push({ rotulo: 'Personalizada…', acao: async () => { const c = await pedirCor(atual || '#8fb3ff'); if (c) aplicar(c); } });
    return it;
}
function ordem(n, frente) {
    mudar(() => {
        const ms = alvosDe(n);
        const resto = est.nos.filter((x) => !ms.includes(x));
        est.nos = frente ? resto.concat(ms) : ms.concat(resto);
    });
}
function trocarForma(n, tipo) {
    mudar(() => { const t = TIPOS[tipo]; n.tipo = tipo; n.w = t.w; n.h = t.h || 60; });
}
function abaAtiva() { return document.querySelector('.dg-abas .ativo')?.dataset.aba || 'fluxo'; }
function itensCriar(p) {
    const aba = abaAtiva();
    return Object.entries(TIPOS).filter(([, t]) => t.aba === aba).map(([tipo, t]) => ({ rotulo: t.nome, acao: () => criarNo(tipo, p.x, p.y) }));
}

function menuNo(n, ev) {
    if (!sel.has(n.id)) { sel = new Set([n.id]); selLig = null; render(); }
    if (somenteLeitura) return [{ rotulo: 'Ver detalhes', acao: () => fichaNo(n.id, ev) }];
    const aba = TIPOS[n.tipo]?.aba;
    const multi = sel.size > 1;
    const passo = gradeLigada() ? GRADE : 10;
    return [
        { titulo: multi ? sel.size + ' blocos' : nomeNo(n) },
        { rotulo: 'Detalhar…', desativado: multi, acao: () => detalhar(n) },
        { rotulo: 'Renomear / Título…', desativado: multi, acao: () => renomear(n) },
        { rotulo: 'Editar texto', atalho: 'Enter', desativado: multi, acao: () => abrirEditorNo(n.id) },
        { rotulo: 'Colorir', itens: [
            { titulo: 'Preenchimento' }, ...itensCor((c) => pintar(n, 'corFundo', c), n.corFundo),
            '-', { titulo: 'Borda' }, ...itensCor((c) => pintar(n, 'corBorda', c), n.corBorda || n.cor),
        ] },
        { rotulo: 'Aumentar', acao: () => escalar(n, 1.2) },
        { rotulo: 'Reduzir', acao: () => escalar(n, 1 / 1.2) },
        { rotulo: 'Mover', itens: [
            { rotulo: 'Para cima', atalho: '↑', acao: () => empurrar(n, 0, -passo) },
            { rotulo: 'Para baixo', atalho: '↓', acao: () => empurrar(n, 0, passo) },
            { rotulo: 'Para a esquerda', atalho: '←', acao: () => empurrar(n, -passo, 0) },
            { rotulo: 'Para a direita', atalho: '→', acao: () => empurrar(n, passo, 0) },
            '-', { rotulo: 'Arrastar com o mouse', acao: () => aviso('Arraste o bloco com o botão esquerdo.') },
        ] },
        { rotulo: 'Trocar forma', desativado: multi, itens: Object.entries(TIPOS).filter(([, t]) => t.aba === aba)
            .map(([tipo, t]) => ({ rotulo: n.tipo === tipo ? t.nome + ' ✓' : t.nome, acao: () => trocarForma(n, tipo) })) },
        { rotulo: 'Ligar a…', desativado: multi, acao: () => iniciarLigar(n.id) },
        '-',
        { rotulo: 'Copiar', atalho: 'Ctrl+C', acao: copiar },
        { rotulo: 'Duplicar', atalho: 'Ctrl+D', acao: duplicar },
        { rotulo: 'Trazer para frente', acao: () => ordem(n, true) },
        { rotulo: 'Enviar para trás', acao: () => ordem(n, false) },
        '-',
        { rotulo: 'Excluir', atalho: 'Del', perigo: true, acao: excluirSelecao },
    ];
}

function menuLig(l, ev) {
    selLig = l.id; sel.clear(); render();
    if (somenteLeitura) return [{ rotulo: 'Ver detalhes', acao: () => fichaLig(l.id, ev) }];
    const card = (campo) => CARDS.map((c) => ({ rotulo: (l[campo] === c ? '✓ ' : '') + (c || 'nenhuma'), acao: () => mudar(() => { l[campo] = c; }) }));
    const tracejada = l.tracejada ?? (l.tipo === 'dependencia' || l.tipo === 'realizacao');
    return [
        { titulo: 'Ligação' },
        { rotulo: 'Rótulo…', acao: () => abrirEditorLig(l.id, ev) },
        { rotulo: 'Estilo', itens: [
            { titulo: 'Tipo de relação / seta' },
            ...Object.entries(PONTAS).map(([k, v]) => ({ rotulo: (l.tipo === k ? '✓ ' : '') + v, acao: () => mudar(() => { l.tipo = k; delete l.tracejada; }) })),
            '-', { rotulo: (tracejada ? '✓ ' : '') + 'Tracejada', acao: () => mudar(() => { l.tracejada = !tracejada; }) },
            '-', { rotulo: 'Cardinalidade na origem', itens: card('cardDe') },
            { rotulo: 'Cardinalidade no destino', itens: card('cardPara') },
        ] },
        { rotulo: 'Colorir', itens: itensCor((c) => mudar(() => { l.cor = c; }), l.cor) },
        { rotulo: 'Rota automática', acao: () => mudar(() => { l.portaDe = 'auto'; l.portaPara = 'auto'; }) },
        { rotulo: 'Inverter sentido', acao: () => mudar(() => {
            [l.de, l.para] = [l.para, l.de]; [l.portaDe, l.portaPara] = [l.portaPara, l.portaDe]; [l.cardDe, l.cardPara] = [l.cardPara, l.cardDe];
        }) },
        '-',
        { rotulo: 'Excluir', atalho: 'Del', perigo: true, acao: excluirSelecao },
    ];
}

menuContexto(svg, (ev) => {
    fecharFicha();
    if (editorAtivo) fecharEditor(true);
    const gNo = ev.target.closest('[data-id]');
    if (preAtivo()) {
        const id = gNo?.dataset.id;
        return [{ titulo: 'Modo preencher' },
            { rotulo: 'Perguntar sobre este bloco', desativado: !id || !pre.dados.itens.some((i) => i.id === id), acao: () => pre.pr.perguntar(id) },
            { rotulo: 'Enquadrar o diagrama', acao: ajustar },
            '-', { rotulo: 'Sair do modo preencher', acao: () => pre.pr.sair() }];
    }
    const itensPreencher = { rotulo: 'Modo preencher (completar blocos)', itens: [['fluxo', 'Fluxograma'], ['uml', 'Diagrama de classes (UML)'], ['er', 'Modelo ER']].map(([k, r]) => ({ rotulo: r, acao: () => iniciarPreencher(k) })) };
    if (gNo && no(gNo.dataset.id)) return menuNo(no(gNo.dataset.id), ev);
    const gLig = ev.target.closest('[data-lig]');
    if (gLig && lig(gLig.dataset.lig)) return menuLig(lig(gLig.dataset.lig), ev);
    const p = paraMundo(ev);
    const comum = [
        { rotulo: 'Selecionar tudo', atalho: 'Ctrl+A', acao: () => { sel = new Set(est.nos.map((n) => n.id)); selLig = null; render(); } },
        { rotulo: 'Enquadrar', acao: ajustar },
    ];
    if (somenteLeitura) return [...comum, '-', itensPreencher];
    return [
        { titulo: 'Diagrama' },
        { rotulo: 'Criar aqui', itens: itensCriar(p) },
        { rotulo: 'Colar', atalho: 'Ctrl+V', desativado: !area?.nos.length, acao: () => colar(p) },
        '-', ...comum,
        '-', itensPreencher,
    ];
});

/* ---------------- barra de ferramentas ---------------- */
document.getElementById('dg-desfazer').addEventListener('click', desfazer);
document.getElementById('dg-refazer').addEventListener('click', refazerAcao);
const zoomCentro = (f) => { zoomAlvo = null; const r = svg.getBoundingClientRect(); zoomEm(r.width / 2, r.height / 2, est.vista.z * f); };
document.getElementById('dg-mais').addEventListener('click', () => zoomCentro(1.2));
document.getElementById('dg-menos').addEventListener('click', () => zoomCentro(1 / 1.2));
document.getElementById('dg-zoom').addEventListener('click', () => zoomCentro(1 / est.vista.z));
document.getElementById('dg-ajustar').addEventListener('click', ajustar);

function limites() {
    if (!est.nos.length) return null;
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const n of est.nos) {
        const c = caixa(n);
        x1 = Math.min(x1, c.x); y1 = Math.min(y1, c.y); x2 = Math.max(x2, c.x + c.w); y2 = Math.max(y2, c.y + c.h);
    }
    for (const l of est.ligacoes) {
        const r = pontosLig(l);
        if (!r) continue;
        for (const p of r.pts) { x1 = Math.min(x1, p.x - 20); y1 = Math.min(y1, p.y - 20); x2 = Math.max(x2, p.x + 20); y2 = Math.max(y2, p.y + 20); }
    }
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

function ajustar() {
    const b = limites();
    const r = svg.getBoundingClientRect();
    if (!b || !r.width) { est.vista = { x: 60, y: 60, z: 1 }; render(); return; }
    const m = 50;
    const z = Math.min(1.5, Math.max(0.2, Math.min((r.width - 2 * m) / b.w, (r.height - 2 * m) / b.h)));
    est.vista = { z, x: (r.width - b.w * z) / 2 - b.x * z, y: (r.height - b.h * z) / 2 - b.y * z };
    render();
}

/* ---------------- paleta ---------------- */
function icone(tipo) {
    const st = `fill="none" stroke="${ACENTO}" stroke-width="1.4"`;
    const f = {
        inicio: `<rect x="2" y="7" width="24" height="12" rx="6" ${st}/>`,
        processo: `<rect x="3" y="6" width="22" height="14" rx="1.5" ${st}/>`,
        decisao: `<path d="M14 3 L25 13 L14 23 L3 13 Z" ${st}/>`,
        es: `<path d="M7 6 H25 L21 20 H3 Z" ${st}/>`,
        subrotina: `<rect x="3" y="6" width="22" height="14" ${st}/><path d="M6.5 6 V20 M21.5 6 V20" ${st}/>`,
        conector: `<circle cx="14" cy="13" r="8" ${st}/>`,
        comentario: `<path d="M9 5 H4 V21 H9" ${st} stroke-dasharray="2 2"/><path d="M11 10 H23 M11 15 H20" ${st}/>`,
        classe: `<rect x="4" y="3" width="20" height="20" rx="1.5" ${st}/><path d="M4 9 H24 M4 16 H24" ${st}/>`,
        interface: `<rect x="4" y="3" width="20" height="20" rx="1.5" ${st} stroke-dasharray="3 2"/><path d="M4 10 H24" ${st}/>`,
        enum: `<rect x="4" y="3" width="20" height="20" rx="1.5" ${st}/><path d="M4 9 H24 M8 13 H18 M8 17 H18" ${st}/>`,
        nota: `<path d="M4 4 H19 L24 9 V22 H4 Z M19 4 V9 H24" ${st}/>`,
        notaer: `<path d="M4 4 H19 L24 9 V22 H4 Z M19 4 V9 H24" ${st}/>`,
        entidade: `<rect x="3" y="4" width="22" height="18" rx="1.5" ${st}/><path d="M3 9 H25 M7 13 H17 M7 17 H17" ${st}/>`,
        relacionamento: `<path d="M14 5 L26 13 L14 21 L2 13 Z" ${st}/>`,
    }[tipo];
    return `<svg viewBox="0 0 28 26" width="26" height="24" aria-hidden="true">${f}</svg>`;
}

function montarPaleta(aba) {
    const pal = document.getElementById('dg-paleta');
    pal.innerHTML = '';
    for (const [tipo, t] of Object.entries(TIPOS)) {
        if (t.aba !== aba) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'dg-item';
        b.draggable = true;
        b.dataset.tipo = tipo;
        b.innerHTML = icone(tipo) + `<span>${esc(t.nome)}</span>`;
        b.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/x-dg-tipo', tipo); e.dataTransfer.effectAllowed = 'copy'; });
        b.addEventListener('click', () => { const c = centroVista(); criarNo(tipo, c.x + (Math.random() - .5) * 60, c.y + (Math.random() - .5) * 60); });
        pal.appendChild(b);
    }
    document.querySelectorAll('.dg-abas [data-aba]').forEach((x) => x.classList.toggle('ativo', x.dataset.aba === aba));
}
document.querySelectorAll('.dg-abas [data-aba]').forEach((b) => b.addEventListener('click', () => montarPaleta(b.dataset.aba)));
svg.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/x-dg-tipo')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
svg.addEventListener('drop', (e) => {
    if (somenteLeitura) return;
    const tipo = e.dataTransfer.getData('text/x-dg-tipo');
    if (!tipo || !TIPOS[tipo]) return;
    e.preventDefault();
    const p = paraMundo(e);
    criarNo(tipo, p.x, p.y);
});

/* ---------------- painel de propriedades e lista ---------------- */
const props = document.getElementById('dg-props');
let assinaturaPainel = '';

function renderPainel() {
    // reconstrói só quando muda o que está selecionado (para não roubar o foco ao digitar)
    const assin = JSON.stringify([[...sel], selLig, sel.size === 1 ? no([...sel][0])?.cor : null,
        selLig ? lig(selLig) : null, est.nos.length]);
    renderLista();
    if (assin === assinaturaPainel) return;
    assinaturaPainel = assin;

    if (somenteLeitura) {
        props.innerHTML = `<h3>Propriedades</h3><p class="nota">${est.nos.length} blocos · ${est.ligacoes.length} ligações. Clique num bloco para ver os detalhes.</p>`;
        return;
    }
    if (selLig) {
        const l = lig(selLig);
        props.innerHTML = `<h3>Ligação</h3>
        <label class="lab-campo">Tipo de ponta
            <select id="dg-p-tipo">${Object.entries(PONTAS).map(([k, v]) => `<option value="${k}"${l.tipo === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="lab-campo">Rótulo <input id="dg-p-rotulo" value="${esc(l.rotulo)}" maxlength="40" placeholder="ex.: sim, não, 1..*"></label>
        <div class="lab-linha">
            <label class="lab-campo">Cardinalidade na origem <select id="dg-p-cde">${CARDS.map((c) => `<option${l.cardDe === c ? ' selected' : ''} value="${c}">${c || '—'}</option>`).join('')}</select></label>
            <label class="lab-campo">No destino <select id="dg-p-cpara">${CARDS.map((c) => `<option${l.cardPara === c ? ' selected' : ''} value="${c}">${c || '—'}</option>`).join('')}</select></label>
        </div>
        <p class="nota">De <b>${esc(primeiraLinha(no(l.de)))}</b> para <b>${esc(primeiraLinha(no(l.para)))}</b>. Losangos e triângulos ficam no destino.</p>
        <div class="lab-linha">
            <button type="button" class="lab-chip" id="dg-p-inverter">Inverter sentido</button>
            <button type="button" class="lab-chip" id="dg-p-auto">Rota automática</button>
            <button type="button" class="lab-chip lab-perigo" id="dg-p-excluir">Excluir</button>
        </div>`;
        props.querySelector('#dg-p-tipo').addEventListener('change', (e) => mudar(() => { l.tipo = e.target.value; }));
        ligarCampoTexto(props.querySelector('#dg-p-rotulo'), (v) => { l.rotulo = v; });
        props.querySelector('#dg-p-cde').addEventListener('change', (e) => mudar(() => { l.cardDe = e.target.value; }));
        props.querySelector('#dg-p-cpara').addEventListener('change', (e) => mudar(() => { l.cardPara = e.target.value; }));
        props.querySelector('#dg-p-inverter').addEventListener('click', () => mudar(() => {
            [l.de, l.para] = [l.para, l.de]; [l.portaDe, l.portaPara] = [l.portaPara, l.portaDe]; [l.cardDe, l.cardPara] = [l.cardPara, l.cardDe];
        }));
        props.querySelector('#dg-p-auto').addEventListener('click', () => mudar(() => { l.portaDe = 'auto'; l.portaPara = 'auto'; }));
        props.querySelector('#dg-p-excluir').addEventListener('click', excluirSelecao);
        return;
    }
    if (sel.size === 1) {
        const n = no([...sel][0]);
        const auto = AUTO_ALTURA.has(tipoBase(n));
        props.innerHTML = `<h3>${esc(TIPOS[n.tipo]?.nome || n.tipo)}</h3>
        <label class="lab-campo">Texto ${auto ? '<span class="nota">(-- separa compartimentos)</span>' : ''}
            <textarea id="dg-p-texto" rows="${Math.min(10, Math.max(3, String(n.texto).split('\n').length + 1))}" spellcheck="false">${esc(n.texto)}</textarea></label>
        <div class="lab-campo">Cor de destaque <div class="dg-cores">${CORES.map((c) =>
            `<button type="button" class="dg-cor${(n.cor || '') === c ? ' ativo' : ''}" data-cor="${c}" title="${c || 'padrão'}" style="background:${c || '#141826'}"></button>`).join('')}</div></div>
        <div class="lab-linha">
            <label class="lab-campo">Largura <input type="number" id="dg-p-w" value="${n.w}" min="40" max="800" step="10"></label>
            <label class="lab-campo">Altura <input type="number" id="dg-p-h" value="${Math.round(n.h)}" min="30" max="800" step="10"${auto ? ' disabled title="Automática"' : ''}></label>
        </div>
        <div class="lab-linha">
            <button type="button" class="lab-chip" id="dg-p-frente">Trazer para frente</button>
            <button type="button" class="lab-chip" id="dg-p-dup">Duplicar</button>
            <button type="button" class="lab-chip lab-perigo" id="dg-p-excluir">Excluir</button>
        </div>`;
        ligarCampoTexto(props.querySelector('#dg-p-texto'), (v) => { n.texto = v; });
        props.querySelectorAll('[data-cor]').forEach((b) => b.addEventListener('click', () => mudar(() => { n.cor = b.dataset.cor; })));
        props.querySelector('#dg-p-w').addEventListener('change', (e) => mudar(() => { n.w = Math.max(40, +e.target.value || n.w); if (n.tipo === 'conector') n.h = n.w; }));
        props.querySelector('#dg-p-h').addEventListener('change', (e) => mudar(() => { n.h = Math.max(30, +e.target.value || n.h); }));
        props.querySelector('#dg-p-frente').addEventListener('click', () => mudar(() => { est.nos = est.nos.filter((x) => x !== n).concat(n); }));
        props.querySelector('#dg-p-dup').addEventListener('click', duplicar);
        props.querySelector('#dg-p-excluir').addEventListener('click', excluirSelecao);
        return;
    }
    if (sel.size > 1) {
        props.innerHTML = `<h3>${sel.size} blocos selecionados</h3>
        <div class="lab-linha">
            <button type="button" class="lab-chip" data-alinhar="esq">Alinhar à esquerda</button>
            <button type="button" class="lab-chip" data-alinhar="cx">Centralizar na vertical</button>
            <button type="button" class="lab-chip" data-alinhar="topo">Alinhar ao topo</button>
            <button type="button" class="lab-chip" data-alinhar="cy">Centralizar na horizontal</button>
        </div>
        <div class="lab-campo" style="margin-top:8px">Cor de destaque <div class="dg-cores">${CORES.map((c) =>
            `<button type="button" class="dg-cor" data-cor="${c}" title="${c || 'padrão'}" style="background:${c || '#141826'}"></button>`).join('')}</div></div>
        <div class="lab-linha">
            <button type="button" class="lab-chip" id="dg-p-dup">Duplicar</button>
            <button type="button" class="lab-chip lab-perigo" id="dg-p-excluir">Excluir</button>
        </div>`;
        props.querySelectorAll('[data-alinhar]').forEach((b) => b.addEventListener('click', () => alinhar(b.dataset.alinhar)));
        props.querySelectorAll('[data-cor]').forEach((b) => b.addEventListener('click', () => mudar(() => { for (const id of sel) no(id).cor = b.dataset.cor; })));
        props.querySelector('#dg-p-dup').addEventListener('click', duplicar);
        props.querySelector('#dg-p-excluir').addEventListener('click', excluirSelecao);
        return;
    }
    props.innerHTML = `<h3>Propriedades</h3><p class="nota">Selecione um bloco ou uma ligação.</p>
        <p class="nota">${est.nos.length} blocos · ${est.ligacoes.length} ligações</p>`;
}

/** Campo de texto que edita ao vivo e grava UM passo de histórico por foco. */
function ligarCampoTexto(el, aplicar) {
    let gravou = false;
    el.addEventListener('focus', () => { gravou = false; });
    el.addEventListener('input', () => {
        if (!gravou) { gravarHistorico(); gravou = true; }
        aplicar(el.value);
        const a = assinaturaPainel;
        render();
        assinaturaPainel = a;
    });
}

function alinhar(modo) {
    const ns = [...sel].map(no);
    mudar(() => {
        if (modo === 'esq') { const x = Math.min(...ns.map((n) => n.x)); ns.forEach((n) => { n.x = x; }); }
        if (modo === 'topo') { const y = Math.min(...ns.map((n) => n.y)); ns.forEach((n) => { n.y = y; }); }
        if (modo === 'cx') { const cx = ns.reduce((s, n) => s + n.x + n.w / 2, 0) / ns.length; ns.forEach((n) => { n.x = snap(cx - n.w / 2); }); }
        if (modo === 'cy') { const cy = ns.reduce((s, n) => s + n.y + caixa(n).h / 2, 0) / ns.length; ns.forEach((n) => { n.y = snap(cy - caixa(n).h / 2); }); }
    });
}

function primeiraLinha(n) { return n ? (String(n.texto).split('\n')[0] || TIPOS[n.tipo]?.nome || '') : '?'; }

let assinaturaLista = '';
function renderLista() {
    const assin = JSON.stringify([est.nos.map((n) => [n.id, primeiraLinha(n), n.tipo]), [...sel]]);
    if (assin === assinaturaLista) return;
    assinaturaLista = assin;
    const ul = document.getElementById('dg-itens');
    document.getElementById('dg-contagem').textContent = est.nos.length ? `(${est.nos.length})` : '';
    ul.innerHTML = '';
    if (!est.nos.length) { ul.innerHTML = '<li class="nota">Nenhum bloco ainda.</li>'; return; }
    for (const n of est.nos) {
        const li = document.createElement('li');
        li.className = sel.has(n.id) ? 'ativo' : '';
        li.innerHTML = `<span>${esc(primeiraLinha(n))}</span><small>${esc(TIPOS[n.tipo]?.nome || n.tipo)}</small>`;
        li.addEventListener('click', () => {
            sel = new Set([n.id]); selLig = null;
            const r = svg.getBoundingClientRect();
            const c = centro(n);
            est.vista.x = r.width / 2 - c.x * est.vista.z;
            est.vista.y = r.height / 2 - c.y * est.vista.z;
            render();
        });
        ul.appendChild(li);
    }
}

/* ---------------- modelos prontos ---------------- */
function L(de, para, tipo, extra = {}) { return { id: novoId('l'), de, para, portaDe: 'auto', portaPara: 'auto', tipo, rotulo: '', cardDe: '', cardPara: '', ...extra }; }
function N(id, tipo, x, y, texto, extra = {}) { const t = TIPOS[tipo]; return { id, tipo, x, y, w: t.w, h: t.h || 60, texto, cor: '', ...extra }; }

const MODELOS = {
    fluxo: () => ({
        nos: [
            N('i', 'inicio', 300, 0, 'Início'),
            N('ler', 'es', 285, 100, 'Ler nota1, nota2'),
            N('calc', 'processo', 290, 210, 'media ← (nota1 + nota2) / 2'),
            N('dec', 'decisao', 295, 330, 'media ≥ 7?'),
            N('ap', 'es', 520, 348, 'Escrever "Aprovado"', { cor: '#7bd88f' }),
            N('rec', 'decisao', 295, 490, 'media ≥ 5?'),
            N('re', 'es', 520, 508, 'Escrever "Recuperação"', { cor: '#ffb547' }),
            N('rp', 'es', 285, 650, 'Escrever "Reprovado"', { cor: '#ff5d73' }),
            N('f', 'inicio', 300, 770, 'Fim'),
            N('obs', 'comentario', 20, 330, 'Regra da escola:\n7 aprova, 5 a 6,9\nvai para recuperação'),
        ],
        ligacoes: [
            L('i', 'ler', 'seta'), L('ler', 'calc', 'seta'), L('calc', 'dec', 'seta'),
            L('dec', 'ap', 'seta', { rotulo: 'sim', portaDe: 'r', portaPara: 'l' }),
            L('dec', 'rec', 'seta', { rotulo: 'não', portaDe: 'b', portaPara: 't' }),
            L('rec', 're', 'seta', { rotulo: 'sim', portaDe: 'r', portaPara: 'l' }),
            L('rec', 'rp', 'seta', { rotulo: 'não', portaDe: 'b', portaPara: 't' }),
            L('ap', 'f', 'seta', { portaDe: 'r', portaPara: 'r' }), L('re', 'f', 'seta', { portaDe: 'b', portaPara: 'r' }), L('rp', 'f', 'seta'),
            L('obs', 'dec', 'dependencia', { portaDe: 'r', portaPara: 'l' }),
        ],
    }),
    uml: () => ({
        nos: [
            N('usu', 'classe', 40, 20, 'Usuario {abstrata}\n--\n# id: int\n# nome: String\n# email: String\n--\n+ limiteEmprestimos(): int\n+ podeEmprestar(): boolean', { w: 230 }),
            N('alu', 'classe', 0, 300, 'Aluno\n--\n- matricula: String\n--\n+ limiteEmprestimos(): int', { w: 210 }),
            N('pro', 'classe', 240, 300, 'Professor\n--\n- siape: String\n--\n+ limiteEmprestimos(): int', { w: 210 }),
            N('emp', 'classe', 560, 20, 'Emprestimo\n--\n- dataSaida: Date\n- dataPrevista: Date\n- dataDevolucao: Date\n--\n+ devolver(): void\n+ estaAtrasado(): boolean\n+ multa(): decimal', { w: 230 }),
            N('liv', 'classe', 920, 20, 'Livro\n--\n- isbn: String\n- titulo: String\n- autores: List<String>\n--\n+ disponivel(): boolean', { w: 230 }),
            N('exe', 'classe', 920, 300, 'Exemplar\n--\n- codigo: String\n- estado: EstadoExemplar', { w: 230 }),
            N('est', 'enum', 600, 330, 'EstadoExemplar\n--\nDISPONIVEL\nEMPRESTADO\nEXTRAVIADO'),
            N('ie', 'interface', 1240, 300, 'Emprestavel\n--\n+ emprestar(u: Usuario): Emprestimo\n+ devolver(): void', { w: 260 }),
            N('nota', 'nota', 560, 470, 'Aluno: até 3 livros.\nProfessor: até 8 livros.', { w: 200 }),
        ],
        ligacoes: [
            L('alu', 'usu', 'heranca', { portaDe: 't', portaPara: 'b' }), L('pro', 'usu', 'heranca', { portaDe: 't', portaPara: 'b' }),
            L('emp', 'usu', 'associacao', { cardDe: '0..N', cardPara: '1', rotulo: 'feito por' }),
            L('emp', 'exe', 'associacao', { cardDe: '0..N', cardPara: '1', portaDe: 'b', portaPara: 'l' }),
            L('exe', 'liv', 'composicao', { cardDe: '1..N', cardPara: '1', portaDe: 't', portaPara: 'b' }),
            L('exe', 'est', 'dependencia', { portaDe: 'l', portaPara: 'r' }),
            L('exe', 'ie', 'realizacao', { portaDe: 'r', portaPara: 'l' }),
            L('nota', 'pro', 'dependencia', { portaDe: 'l', portaPara: 'r' }),
        ],
    }),
    er: () => ({
        nos: [
            N('cli', 'entidade', 0, 40, 'Cliente\nPK id\nnome\nemail\ncpf\nFK cidade_id'),
            N('cid', 'entidade', 0, 340, 'Cidade\nPK id\nnome\nuf'),
            N('faz', 'relacionamento', 290, 70, 'faz'),
            N('ped', 'entidade', 500, 40, 'Pedido\nPK id\nFK cliente_id\ndata\nstatus\ntotal'),
            N('cont', 'relacionamento', 525, 330, 'contém'),
            N('item', 'entidade', 500, 480, 'ItemPedido\nPK, FK pedido_id\nPK, FK produto_id\nquantidade\npreco_unitario', { w: 220 }),
            N('ref', 'relacionamento', 820, 500, 'refere'),
            N('pro', 'entidade', 1040, 460, 'Produto\nPK id\nnome\npreco\nestoque\nFK categoria_id'),
            N('cat', 'entidade', 1040, 160, 'Categoria\nPK id\nnome'),
            N('per', 'relacionamento', 1065, 340, 'pertence'),
            N('mora', 'relacionamento', 25, 245, 'mora em'),
        ],
        ligacoes: [
            L('cli', 'faz', 'er', { cardDe: '1' }), L('faz', 'ped', 'er', { cardPara: 'N' }),
            L('ped', 'cont', 'er', { cardDe: '1' }), L('cont', 'item', 'er', { cardPara: '1..N' }),
            L('item', 'ref', 'er', { cardDe: 'N' }), L('ref', 'pro', 'er', { cardPara: '1' }),
            L('pro', 'per', 'er', { cardDe: 'N' }), L('per', 'cat', 'er', { cardPara: '1' }),
            L('cli', 'mora', 'er', { cardDe: 'N' }), L('mora', 'cid', 'er', { cardPara: '1' }),
        ],
    }),
};
document.querySelectorAll('[data-modelo]').forEach((b) => b.addEventListener('click', () => {
    if (est.nos.length && !confirm('Substituir o diagrama atual pelo modelo?')) return;
    const m = MODELOS[b.dataset.modelo]();
    mudar(() => { est.nos = m.nos; est.ligacoes = m.ligacoes; sel.clear(); selLig = null; });
    montarPaleta(b.dataset.modelo);
    setTimeout(ajustar, 0);
}));

/* ---------------- exportar ---------------- */
function svgExportado() {
    const b = limites();
    if (!b) return null;
    const m = 30;
    const vb = { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m };
    const corpo = `<style>${ESTILO}</style><defs>${marcadores()}</defs>`
        + est.ligacoes.map((l) => { const s = selLig; selLig = null; const r = desenharLig(l); selLig = s; return r; }).join('')
        + est.nos.map(desenharNo).join('');
    return {
        texto: `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="${NS}" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" width="${Math.ceil(vb.w)}" height="${Math.ceil(vb.h)}">`
            + `<rect x="${vb.x}" y="${vb.y}" width="${vb.w}" height="${vb.h}" fill="#0b0d14"/>${corpo}</svg>`,
        w: vb.w, h: vb.h,
    };
}
const nomeArquivo = (ext) => (nomeProjeto().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'diagrama') + '.' + ext;

document.getElementById('dg-svg-baixar').addEventListener('click', () => {
    const s = svgExportado();
    if (!s) { aviso('O diagrama está vazio.', 'erro'); return; }
    baixar(nomeArquivo('svg'), s.texto, 'image/svg+xml');
});
document.getElementById('dg-png-baixar').addEventListener('click', () => {
    const s = svgExportado();
    if (!s) { aviso('O diagrama está vazio.', 'erro'); return; }
    const img = new Image();
    const url = URL.createObjectURL(new Blob([s.texto], { type: 'image/svg+xml' }));
    img.onload = () => {
        const escala = 2;
        const lim = 8000;
        const k = Math.min(escala, lim / s.w, lim / s.h);
        const c = document.createElement('canvas');
        c.width = Math.ceil(s.w * k); c.height = Math.ceil(s.h * k);
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((blob) => blob ? baixar(nomeArquivo('png'), blob) : aviso('Não foi possível gerar o PNG.', 'erro'), 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); aviso('Não foi possível gerar o PNG.', 'erro'); };
    img.src = url;
});

/* ---------------- modo preencher: completar os blocos de um diagrama-modelo ---------------- */
const prs = {};
function revelar(id) {
    const n = no(id);
    if (n && pre.textos.has(id)) { n.texto = pre.textos.get(id); render(); }
}
function realcarNo(id) {
    for (const [i, c] of pre.cores) { const n = no(i); if (n) Object.assign(n, c); }
    pre.cores.clear();
    const n = no(id);
    if (!n) return;
    pre.cores.set(id, { corBorda: n.corBorda, corFundo: n.corFundo });
    n.corBorda = '#ffd166';
    n.corFundo = '#ffd16630';
    // leva o bloco para o centro da parte visível (no celular o painel do exercício cobre a metade de baixo)
    const r = svg.getBoundingClientRect(), c = caixa(n), z = est.vista.z;
    const fy = window.innerWidth <= 760 ? 0.22 : 0.5, fx = window.innerWidth <= 760 ? 0.5 : 0.38;
    est.vista = { z, x: r.width * fx - (c.x + c.w / 2) * z, y: r.height * fy - (c.y + c.h / 2) * z };
    render();
}
function prDe(aba) {
    const dados = PREENCHER[aba];
    return prs[aba] ||= modoPreencher({
        titulo: dados.titulo,
        alvos: () => dados.itens.filter((i) => no(i.id)).map((i) => ({ id: i.id, nome: i.nome, pergunta: i.pergunta, campos: i.campos, explicacao: i.explicacao })),
        destacar: (alvo) => { pre.id = alvo.id; fecharFicha(); realcarNo(alvo.id); },
        limpar: () => {
            pre.id = null;
            if (pre.salvo) { est = pre.salvo; sel = new Set(pre.sel.filter((i) => no(i))); }
            pre.salvo = null;
            pre.textos.clear();
            pre.cores.clear();
            selLig = null;
            document.body.classList.remove('dg-preenchendo');
            document.getElementById('dg-preencher').textContent = 'Modo preencher';
            render();
        },
    });
}
function iniciarPreencher(aba = abaAtiva()) {
    if (preAtivo()) pre.pr.sair();
    if (editorAtivo) fecharEditor(true);
    cancelarLigar();
    fecharFicha();
    const dados = PREENCHER[aba] || PREENCHER.fluxo;
    pre.salvo = est;
    pre.sel = [...sel];
    pre.dados = dados;
    const m = MODELOS[PREENCHER[aba] ? aba : 'fluxo']();
    est = { nos: m.nos, ligacoes: m.ligacoes, vista: { ...est.vista } };
    for (const it of dados.itens) {
        const n = no(it.id);
        if (!n) continue;
        pre.textos.set(n.id, n.texto);
        n.texto = mascarar(n.texto, it.ocultar);
    }
    // cardinalidades e multiplicidades também ficam escondidas (algumas são perguntadas)
    if (dados.cards) for (const l of est.ligacoes) { if (l.cardDe) l.cardDe = '?'; if (l.cardPara) l.cardPara = '?'; }
    sel = new Set();
    selLig = null;
    document.body.classList.add('dg-preenchendo');
    document.getElementById('dg-preencher').textContent = 'Sair do modo preencher';
    ajustar();
    pre.pr = prDe(PREENCHER[aba] ? aba : 'fluxo');
    pre.pr.iniciar();
}
document.getElementById('dg-preencher').addEventListener('click', () => (preAtivo() ? pre.pr.sair() : iniciarPreencher()));
// antes da correção do painel comum: operadores viram palavras ("i < n" = "i menor que n"); depois de conferir, o texto aparece no bloco
palco.addEventListener('submit', (ev) => {
    if (!preAtivo() || !ev.target.closest('.preencher-form') || !pre.id) return;
    const it = pre.dados.itens.find((i) => i.id === pre.id);
    if (it?.ops) {
        const nome = ev.target.querySelector('[name=nome]');
        nome.value = operadoresEmPalavras(nome.value);
        if (sentidoTrocado(nome.value, it.ops)) nome.value = '(sinal invertido) ' + nome.value;
    }
    const id = pre.id;
    setTimeout(() => revelar(id), 0);
}, true);
palco.addEventListener('click', (ev) => {
    if (preAtivo() && ev.target.closest('.preencher [data-pular]') && pre.id) { const id = pre.id; setTimeout(() => revelar(id), 0); }
}, true);

/* ---------------- ligação com os projetos salvos ---------------- */
iniciarLab({
    // no modo preencher o que está na tela é o modelo de treino: salva sempre o diagrama do projeto
    obterDados: () => { const e = pre.salvo || est; return { versao: 1, nos: e.nos, ligacoes: e.ligacoes, vista: e.vista }; },
    aplicarDados: (d) => {
        if (preAtivo()) pre.pr.sair();
        est = {
            nos: Array.isArray(d.nos) ? d.nos.filter((n) => n && TIPOS[n.tipo]) : [],
            ligacoes: Array.isArray(d.ligacoes) ? d.ligacoes : [],
            vista: d.vista && isFinite(d.vista.z) ? d.vista : { x: 60, y: 60, z: 1 },
        };
        est.ligacoes = est.ligacoes.filter((l) => no(l.de) && no(l.para));
        sel.clear(); selLig = null; hist = []; refazer = []; cancelarLigar(); fecharFicha();
        render();
    },
    limpar: () => { if (preAtivo()) pre.pr.sair(); est = vazio(); sel.clear(); selLig = null; hist = []; refazer = []; render(); },
});

montarPaleta('fluxo');
render();

// link direto para um modelo pronto: /programacao/laboratorio?modelo=uml
{
    const m = new URLSearchParams(location.search).get('modelo');
    const b = m && document.querySelector(`[data-modelo="${CSS.escape(m)}"]`);
    if (b && !est.nos.length) b.click();
}

if (somenteLeitura) {
    document.querySelectorAll('#dg-desfazer,#dg-refazer,.dg-ferramentas label').forEach((e) => { e.style.display = 'none'; });
    document.querySelectorAll('.lab-secao').forEach((s) => {
        if (s.querySelector('#dg-paleta, .dg-modelos')) s.style.display = 'none';
    });
    document.getElementById('dg-dica').textContent = 'Modo leitura: clique nos blocos para ver os detalhes. Arraste o fundo para mover a vista.';
}
