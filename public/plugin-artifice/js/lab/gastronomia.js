/*
 * Laboratório de Gastronomia: bancada 3D livre (vários recipientes, alimentos que se movem, giram, empilham,
 * mudam de tamanho/forma/cor), temperos, métodos de preparo e ficha técnica ao vivo
 * (custo, rendimento, rotulagem nutricional RDC 429/2020, alérgenos, modo de preparo e linha do tempo).
 *
 * Dados: gastronomia-alimentos.js (banco de alimentos), gastronomia-preparo.js (cortes, métodos, temperos,
 * recipientes) e gastronomia-formas.js (geometria 3D de cada corte).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import {
    iniciarLab, aviso, baixar, marcarAlterado, nomeProjeto, menuContexto, abrirMenu, pedirTexto, pedirCor,
    pedirDetalhes, mostrarFicha, fecharFicha, somenteLeitura, zoomSuave,
} from 'lab-comum';
import { ALIMENTOS, POR_ID, CATEGORIAS, ALERGENOS, VD, LIMITES } from './gastronomia-alimentos.js';
import { CORTES, METODOS, TEMPEROS, RECIPIENTES, TECNICAS, SEGURANCA } from './gastronomia-preparo.js';
import { construirForma, aplicarParticulas, descartar, hash } from './gastronomia-formas.js';
import { instalarPreencher } from './gastronomia-preencher.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, padrao = 0) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : padrao; };
const fmt = (n, d = 0) => (Number.isFinite(n) ? n : 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const real = (n) => 'R$ ' + fmt(n, 2);
const semAcento = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const minutos = (m) => (m >= 60 ? Math.floor(m / 60) + ' h ' : '') + Math.round(m % 60) + ' min';
let proximoUid = 1;
const uid = () => 'i' + Date.now().toString(36) + (proximoUid++);

/* ======================= estado ======================= */

const NUTRI = ['kcal', 'prot', 'carb', 'lip', 'sat', 'fibra', 'sodio'];
const CAMPOS_ITEM = ['ref', 'nome', 'cat', 'forma', 'cor', 'metodo', 'temperos', 'bruto', 'fc', 'coccao', 'preco', ...NUTRI, 'alerg', 'x', 'y', 'z', 'rot', 'visivel', 'det'];
const CORES_COMIDA = ['#f3efe4', '#f2c94c', '#e6962f', '#e8412f', '#9e2b25', '#6e3b22', '#c98a3a', '#79c043', '#2f7a3a', '#8e1f45', '#4b2a5a', '#f6dc7a'];

function grupoDe(i) {
    const g = CATEGORIAS[i.cat]?.grupo || 'outro';
    if (g === 'hidrata' && !((POR_ID[i.ref]?.coccao ?? i.coccao) > 1)) return 'outro';
    return g;
}

function metodoPadrao(a) {
    return (['graos', 'leguminosas', 'massas'].includes(a.cat) && a.coccao > 1) ? 'cozido' : 'cru';
}

/** fator de cocção (peso pronto ÷ peso líquido) conforme o método */
function fatorCoccao(i) {
    const m = METODOS[i.metodo] || METODOS.cru;
    const grupo = grupoDe(i);
    if (grupo === 'hidrata') {
        const base = POR_ID[i.ref]?.coccao ?? i.coccao;
        return (m.umido && !['marinado', 'branqueado'].includes(i.metodo)) ? base : m.fator.outro;
    }
    if (grupo === 'prot') return m.fator.prot;
    if (grupo === 'ovo') return Math.min(1, (1 + m.fator.prot) / 2 + 0.1);
    if (grupo === 'veg') return m.fator.veg;
    return m.fator.outro;
}

function novoItem(a, bruto, extra = {}) {
    const it = {
        uid: uid(), ref: a.id, nome: a.nome, cat: a.cat, forma: a.forma, cor: a.cor, metodo: metodoPadrao(a),
        temperos: [], bruto: Math.round(bruto), fc: a.fc, preco: a.preco, alerg: [...a.alerg],
        x: 0, y: 1000, z: 0, rot: 0, visivel: true, det: null, aberto: false,
    };
    for (const k of NUTRI) it[k] = a[k];
    Object.assign(it, extra);
    it.coccao = fatorCoccao(it);
    return it;
}

function novoRecipiente(tipo, x = 0, z = 0, extra = {}) {
    return { uid: uid(), tipo, nome: RECIPIENTES[tipo].nome, x, z, rot: 0, ...extra };
}

function estadoVazio() {
    return { nome: '', categoria: 'Prato principal', porcoes: 4, cmv: 30, encaixe: false,
        recipientes: [novoRecipiente('raso')], itens: [], temperosPrato: [], etapas: [] };
}

function estadoExemplo() {
    const a = (id) => POR_ID[id];
    return {
        nome: 'Arroz, feijão, bife e salada',
        categoria: 'Prato principal', porcoes: 4, cmv: 30, encaixe: false,
        recipientes: [novoRecipiente('raso')],
        itens: [
            novoItem(a('arroz'), 280, { x: -0.38, z: 0.12, temperos: [{ id: 'alho', g: 6 }, { id: 'cebola', g: 30 }, { id: 'sal', g: 3 }] }),
            novoItem(a('feijao-carioca'), 200, { x: -0.05, z: -0.42, temperos: [{ id: 'alho', g: 6 }, { id: 'louro', g: 0.5 }, { id: 'sal', g: 3 }] }),
            novoItem(a('patinho'), 560, { x: 0.36, z: 0.02, metodo: 'grelhado', temperos: [{ id: 'sal', g: 2.5 }, { id: 'pimenta', g: 1 }] }),
            novoItem(a('alface'), 160, { x: 0.05, z: 0.48, temperos: [{ id: 'azeite', g: 15 }, { id: 'limao', g: 10 }] }),
            novoItem(a('tomate'), 200, { x: 0.42, z: 0.44 }),
            novoItem(a('oleo-soja'), 25, { visivel: false }),
        ].map((i) => { i.coccao = fatorCoccao(i); return i; }),
        temperosPrato: [],
        etapas: [],
    };
}

let estado = estadoExemplo();
let preencher = null;        // modo preencher (montado no fim)
/** o projeto de verdade (durante o modo preencher com prato de exemplo temporário, o salvo fica guardado) */
const estadoAtual = () => preencher?.projetoReal() || estado;
let selecionado = null;      // uid de item
let recSelecionado = null;   // uid de recipiente
let copiado = null;

/* ---------- compatibilidade com o formato antigo (versão 1) ---------- */

const FORMA_ANTIGA = { graos: 'graos', massa: 'fios', po: 'po', pao: 'inteiro', legume: 'cubos', rodela: 'rodelas', folha: 'folha', fruta: 'fatias',
    carne: 'file', ave: 'file', peixe: 'file', ovo: 'inteiro', queijo: 'cubos', molho: 'molho', liquido: 'liquido', gordura: 'liquido' };
const CAT_ANTIGA = { carne: 'carnes', ave: 'aves', peixe: 'peixes', ovo: 'ovos', queijo: 'ovos', graos: 'graos', massa: 'massas', po: 'graos',
    pao: 'graos', legume: 'hortalicas', rodela: 'hortalicas', folha: 'hortalicas', fruta: 'frutas', molho: 'molhos', liquido: 'bebidas', gordura: 'gorduras' };
const REC_ANTIGO = { raso: 'raso', fundo: 'fundo', bowl: 'tigela', tabua: 'tabua' };

function normalizarTemperos(lista) {
    return (Array.isArray(lista) ? lista : []).filter((t) => t && TEMPEROS[t.id]).map((t) => ({ id: t.id, g: Math.max(0, num(t.g)) }));
}

function normalizarItem(i, antigo) {
    const ref = POR_ID[i.ref] ? i.ref : (ALIMENTOS.find((a) => a.nome === i.nome)?.id || null);
    const a = ref ? POR_ID[ref] : null;
    const it = { uid: uid(), aberto: false, ref };
    for (const c of CAMPOS_ITEM) if (c !== 'ref') it[c] = i[c];
    it.nome = String(it.nome || a?.nome || 'Ingrediente').slice(0, 80);
    if (antigo) {
        const formaVelha = i.forma;
        it.cat = a?.cat || CAT_ANTIGA[formaVelha] || 'hortalicas';
        it.forma = /camar/i.test(it.nome) ? 'inteiro' : (FORMA_ANTIGA[formaVelha] || a?.forma || 'cubos');
        const cc = num(i.coccao, 1);
        it.metodo = formaVelha === 'ovo' ? 'salteado' : cc > 1 ? 'cozido' : (cc < 1 && ['carne', 'ave', 'peixe'].includes(formaVelha)) ? 'grelhado' : (cc < 1 ? 'cozido' : 'cru');
        it.sat = a ? a.sat : num(i.lip) * 0.3;
        it.alerg = a ? [...a.alerg] : [];
        it.temperos = [];
        it.y = 1000; it.rot = 0;
    }
    for (const k of [...NUTRI, 'preco', 'bruto']) it[k] = Math.max(0, num(it[k]));
    it.fc = Math.max(1, num(it.fc, 1));
    it.coccao = Math.max(0.05, num(it.coccao, 1));
    it.cat = CATEGORIAS[it.cat] ? it.cat : (a?.cat || 'hortalicas');
    it.forma = CORTES[it.forma] ? it.forma : (a?.forma || 'cubos');
    it.metodo = METODOS[it.metodo] ? it.metodo : 'cru';
    it.cor = /^#[0-9a-f]{6}$/i.test(it.cor) ? it.cor : (a?.cor || '#cccccc');
    it.temperos = normalizarTemperos(it.temperos);
    it.alerg = (Array.isArray(it.alerg) ? it.alerg : []).filter((x) => ALERGENOS[x]);
    it.visivel = it.visivel !== false;
    it.x = it.x == null ? null : num(it.x);
    it.z = it.z == null ? null : num(it.z);
    it.y = it.y == null ? 1000 : num(it.y, 1000);
    it.rot = num(it.rot);
    it.det = it.det && typeof it.det === 'object' ? {
        subtitulo: String(it.det.subtitulo || ''), nota: String(it.det.nota || ''),
        campos: (Array.isArray(it.det.campos) ? it.det.campos : []).map((c) => ({ chave: String(c.chave || ''), valor: String(c.valor || '') })),
    } : null;
    return it;
}

function normalizar(d) {
    d = d || {};
    const antigo = !d.versao || d.versao < 2;
    const e = { ...estadoVazio(), ...d };
    e.porcoes = Math.max(1, Math.round(num(e.porcoes, 1)));
    e.cmv = Math.min(90, Math.max(5, num(e.cmv, 30)));
    e.encaixe = !!e.encaixe;
    if (antigo && !Array.isArray(d.recipientes)) {
        e.recipientes = [novoRecipiente(REC_ANTIGO[d.recipiente] || 'raso')];
    } else {
        e.recipientes = (Array.isArray(e.recipientes) ? e.recipientes : []).filter((r) => r && RECIPIENTES[r.tipo]).map((r) => ({
            uid: uid(), tipo: r.tipo, nome: String(r.nome || RECIPIENTES[r.tipo].nome).slice(0, 80), x: num(r.x), z: num(r.z), rot: num(r.rot),
        }));
    }
    e.itens = (Array.isArray(e.itens) ? e.itens : []).map((i) => normalizarItem(i || {}, antigo));
    e.temperosPrato = normalizarTemperos(e.temperosPrato);
    e.etapas = (Array.isArray(e.etapas) ? e.etapas : []).map((s) => ({
        descricao: String(s.descricao || ''), tecnica: String(s.tecnica || 'Pré-preparo'),
        temp: s.temp === '' || s.temp == null ? '' : num(s.temp), min: Math.max(0, num(s.min)),
        pcc: !!s.pcc, controle: String(s.controle || ''),
    }));
    // projetos antigos: posições relativas ao centro do prato, sem altura
    e.itens.forEach((i, k) => { if (i.x == null || i.z == null) { const p = posicaoLivre(e, k); i.x = p[0]; i.z = p[1]; } });
    return e;
}

function dados(estado = estadoAtual()) {
    return {
        versao: 2,
        nome: estado.nome, categoria: estado.categoria, porcoes: estado.porcoes, cmv: estado.cmv, encaixe: estado.encaixe,
        recipientes: estado.recipientes.map(({ tipo, nome, x, z, rot }) => ({ tipo, nome, x: +x.toFixed(3), z: +z.toFixed(3), rot })),
        itens: estado.itens.map((i) => {
            const o = Object.fromEntries(CAMPOS_ITEM.map((c) => [c, i[c]]));
            o.x = +num(i.x).toFixed(3); o.z = +num(i.z).toFixed(3); o.y = +num(i.y).toFixed(3);
            return o;
        }),
        temperosPrato: estado.temperosPrato.map((t) => ({ ...t })),
        etapas: estado.etapas.map((s) => ({ ...s })),
    };
}

/* ======================= cálculos ======================= */

// empanado (farinha de trigo 3 g + ovo 3 g + farinha de rosca 6 g para cada 100 g de alimento), por grama de empanado
const EMPANADO = { g100: 12, kcal: 3.23, carb: 0.55, prot: 0.12, lip: 0.05, sat: 0.015, fibra: 0.025, sodio: 4.1, preco: 14 };
const OLEO_FRITURA = { lip: 1, sat: 0.152, kcal: 8.84, preco: 9 };

function nutrTempero(t) {
    const def = TEMPEROS[t.id];
    const a = POR_ID[def.ref];
    const n = {};
    for (const k of NUTRI) n[k] = (t.g / 100) * (a?.[k] || 0);
    return { n, custo: (t.g / 1000) * (a?.preco || 0), alerg: a?.alerg || [] };
}

function calcItem(i) {
    const liquido = i.bruto / i.fc;
    let pronto = liquido * i.coccao;
    let custo = (i.bruto / 1000) * i.preco;
    const n = {};
    for (const k of NUTRI) n[k] = (liquido / 100) * i[k];
    const m = METODOS[i.metodo] || METODOS.cru;
    const grupo = grupoDe(i);
    if (m.gorduraPerdida && grupo === 'prot') {
        const p = n.lip * m.gorduraPerdida;
        n.lip -= p; n.sat -= n.sat * m.gorduraPerdida; n.kcal -= p * 9;
    }
    const oleo = (liquido / 100) * ((i.cat === 'tuberculos' && m.oleoTuberculo) || m.oleo || 0);
    if (oleo) {
        n.lip += oleo; n.sat += oleo * OLEO_FRITURA.sat; n.kcal += oleo * OLEO_FRITURA.kcal;
        pronto += oleo; custo += (oleo / 1000) * OLEO_FRITURA.preco;
    }
    let empanado = 0;
    if (m.empanado) {
        empanado = (liquido / 100) * EMPANADO.g100;
        for (const k of NUTRI) n[k] += empanado * EMPANADO[k];
        pronto += empanado; custo += (empanado / 1000) * EMPANADO.preco;
    }
    let gTemp = 0;
    for (const t of i.temperos) {
        const r = nutrTempero(t);
        for (const k of NUTRI) n[k] += r.n[k];
        custo += r.custo; gTemp += t.g;
    }
    pronto += gTemp * 0.9;
    return { i, liquido, pronto, custo, n, oleo, empanado };
}

function calcular() {
    const t = { custo: 0, bruto: 0, liquido: 0, pronto: 0, oleo: 0 };
    for (const k of NUTRI) t[k] = 0;
    const linhas = estado.itens.map((i) => {
        const c = calcItem(i);
        for (const k of NUTRI) t[k] += c.n[k];
        t.custo += c.custo; t.bruto += i.bruto; t.liquido += c.liquido; t.pronto += c.pronto; t.oleo += c.oleo;
        return c;
    });
    for (const tp of estado.temperosPrato) {
        const r = nutrTempero(tp);
        for (const k of NUTRI) t[k] += r.n[k];
        t.custo += r.custo; t.pronto += tp.g * 0.9;
    }
    const p = estado.porcoes;
    const porcao = t.pronto / p;
    const custoPorcao = t.custo / p;
    return { t, linhas, porcao, custoPorcao, precoVenda: custoPorcao / (estado.cmv / 100), markup: 100 / estado.cmv };
}

function alergenos() {
    const s = new Set();
    for (const i of estado.itens) {
        i.alerg.forEach((x) => s.add(x));
        if (METODOS[i.metodo]?.empanado) { s.add('gluten'); s.add('ovo'); }
        i.temperos.forEach((t) => nutrTempero(t).alerg.forEach((x) => s.add(x)));
    }
    estado.temperosPrato.forEach((t) => nutrTempero(t).alerg.forEach((x) => s.add(x)));
    return [...s];
}

function nutrientes(c) {
    const fPorcao = 1 / estado.porcoes;
    const f100 = c.t.pronto > 0 ? 100 / c.t.pronto : 0;
    return [
        ['Valor energético (kcal)', 'kcal', 0],
        ['Carboidratos (g)', 'carb', 1],
        ['Proteínas (g)', 'prot', 1],
        ['Gorduras totais (g)', 'lip', 1],
        ['  Gorduras saturadas (g)', 'sat', 1],
        ['Fibras alimentares (g)', 'fibra', 1],
        ['Sódio (mg)', 'sodio', 0],
    ].map(([rotulo, k, d]) => ({
        rotulo, k, d, cem: c.t[k] * f100, porcao: c.t[k] * fPorcao, vd: VD[k] ? (c.t[k] * fPorcao) / VD[k] * 100 : null,
    }));
}

function alertas(c) {
    const out = [];
    const f100 = c.t.pronto > 0 ? 100 / c.t.pronto : 0;
    const na100 = c.t.sodio * f100, sat100 = c.t.sat * f100;
    const naPorcao = c.t.sodio / estado.porcoes;
    if (na100 >= LIMITES.sodio100) out.push(['erro', `ALTO EM SÓDIO: ${fmt(na100)} mg/100 g (lupa da RDC 429/2020 a partir de ${LIMITES.sodio100} mg/100 g).`]);
    if (sat100 >= LIMITES.sat100) out.push(['erro', `ALTO EM GORDURA SATURADA: ${fmt(sat100, 1)} g/100 g (lupa a partir de ${LIMITES.sat100} g/100 g).`]);
    if (c.t.sodio > 0) {
        const pct = naPorcao / LIMITES.sodioDiaOMS * 100;
        out.push([pct > 33 ? 'erro' : 'ok', `Sódio por porção: ${fmt(naPorcao)} mg = ${fmt(pct)}% do limite diário da OMS (2.000 mg ≈ 5 g de sal)${pct > 33 ? ' — mais de 1/3 do dia numa só refeição' : ''}.`]);
    }
    for (const i of estado.itens) {
        const g = grupoDe(i);
        if (g === 'prot' && i.metodo === 'cru' && !['presunto', 'atum-lata'].includes(i.ref)) out.push(['erro', `${i.nome} está cru: só com matéria-prima própria para consumo cru (${SEGURANCA[i.cat] || ''}).`]);
        if (g === 'hidrata' && i.metodo === 'cru' && i.cat === 'leguminosas') out.push(['erro', `${i.nome} cru: leguminosas precisam de cocção completa.`]);
    }
    if (c.t.oleo > 0) out.push(['ok', `Óleo absorvido na fritura/refogado: ≈ ${fmt(c.t.oleo, 1)} g na receita (somado à gordura e às calorias).`]);
    return out;
}

/* ======================= linha do tempo do preparo ======================= */

const listaNomes = (l) => l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
const nomeCurto = (i) => i.nome.replace(/\s*\(.*?\)\s*/g, ' ').trim();
const temperoTexto = (lista) => listaNomes(lista.map((t) => `${TEMPEROS[t.id].nome.toLowerCase()} (${fmt(t.g, t.g < 1 ? 1 : 0)} g)`));

function descricaoCoccao(i, m) {
    const n = nomeCurto(i);
    if (i.metodo === 'cozido' && grupoDe(i) === 'hidrata') {
        if (/arroz/i.test(i.nome)) return `Refogar o ${n.toLowerCase()} lavado, juntar água fervente (1 parte de arroz : 2 de água) e cozinhar tampado em fogo baixo até secar (~18 min); descansar 5 min.`;
        if (i.cat === 'leguminosas') return `Cozinhar ${n.toLowerCase()} demolhado em água nova, sob pressão (~25–35 min após o apito) até amaciar; depois temperar.`;
        if (i.cat === 'massas') return `Cozinhar ${n.toLowerCase()} em água fervente salgada (1 L e 10 g de sal para cada 100 g) até al dente.`;
    }
    const seg = (grupoDe(i) === 'prot' || grupoDe(i) === 'ovo') && SEGURANCA[i.cat] ? ` Ponto seguro: ${SEGURANCA[i.cat]}.` : '';
    return `${m.nome}: ${n} — ${m.temp}.${seg}`;
}

function gerarEtapas() {
    const e = [];
    const itens = estado.itens;
    const higien = itens.filter((i) => ['hortalicas', 'frutas', 'ervas', 'tuberculos'].includes(i.cat));
    if (higien.length) e.push({ fase: 'pre', tecnica: 'Higienizar', min: 15 + 2 * higien.length, temp: '', pcc: true, controle: 'Cloro ativo ~200 ppm por 15 min',
        descricao: `Selecionar e lavar ${listaNomes(higien.map((i) => nomeCurto(i).toLowerCase()))} em água corrente; deixar 15 min em solução clorada (~200 ppm) e enxaguar em água potável.` });
    for (const i of itens) {
        if (i.cat === 'leguminosas' && i.metodo !== 'cru' && !/lata|conserva|tofu/i.test(i.nome + i.ref))
            e.push({ fase: 'pre', tecnica: 'Pré-preparo', min: 5, temp: '', pcc: false, descricao: `Catar e lavar ${nomeCurto(i).toLowerCase()}; deixar de molho 8–12 h na geladeira (tempo de molho fora da conta) e descartar a água.` });
        if (['charque', 'bacalhau'].includes(i.ref))
            e.push({ fase: 'pre', tecnica: 'Pré-preparo', min: 5, temp: '≤ 5', pcc: false, descricao: `Dessalgar ${nomeCurto(i).toLowerCase()} na geladeira por 24 h trocando a água 3–4 vezes (fora da conta de tempo).` });
    }
    for (const i of itens) {
        const corte = CORTES[i.forma];
        if (!corte?.min) continue;
        e.push({ fase: 'pre', tecnica: 'Cortar', min: Math.max(1, Math.ceil(corte.min * i.bruto / 500)), temp: '', pcc: false,
            descricao: `Cortar ${nomeCurto(i).toLowerCase()} em ${corte.nome.toLowerCase()} — ${corte.desc.toLowerCase()}` });
    }
    for (const i of itens.filter((x) => x.metodo === 'marinado'))
        e.push({ fase: 'pre', tecnica: 'Marinar', min: METODOS.marinado.min[grupoDe(i) === 'prot' ? 'prot' : 'veg'], temp: '≤ 5', pcc: false,
            descricao: `Marinar ${nomeCurto(i).toLowerCase()}${i.temperos.length ? ' com ' + temperoTexto(i.temperos) : ''} na geladeira.` });
    const temperar = itens.filter((i) => i.temperos.length && i.metodo !== 'marinado');
    for (const i of temperar)
        e.push({ fase: 'pre', tecnica: 'Temperar', min: 2, temp: '', pcc: false, descricao: `Temperar ${nomeCurto(i).toLowerCase()} com ${temperoTexto(i.temperos)}.` });
    for (const i of itens) {
        if (['cru', 'marinado'].includes(i.metodo)) continue;
        const m = METODOS[i.metodo];
        const g = grupoDe(i) === 'ovo' ? 'prot' : grupoDe(i);
        const prot = grupoDe(i) === 'prot' || grupoDe(i) === 'ovo';
        e.push({ fase: 'coccao', tecnica: m.nome, min: m.min[g] ?? m.min.outro, temp: m.temp, pcc: prot, controle: prot ? (SEGURANCA[i.cat] || '') : '',
            descricao: descricaoCoccao(i, m) });
    }
    for (const s of estado.etapas) e.push({ ...s, fase: 'extra', manual: true });
    const recs = listaNomes(estado.recipientes.map((r) => r.nome.toLowerCase()));
    e.push({ fase: 'final', tecnica: 'Montar', min: 5, temp: '', pcc: false,
        descricao: `Montar ${estado.porcoes} porções${recs ? ' (' + recs + ')' : ''}${estado.temperosPrato.length ? ' e finalizar com ' + temperoTexto(estado.temperosPrato) : ''}; servir quente acima de 60 °C ou frio abaixo de 5 °C.` });
    const soma = (f) => e.filter(f).reduce((s, x) => s + num(x.min), 0);
    const sequencial = soma(() => true);
    const maxCoccao = Math.max(0, ...e.filter((x) => x.fase === 'coccao').map((x) => x.min));
    const paralelo = soma((x) => x.fase !== 'coccao') + maxCoccao;
    return { etapas: e, sequencial, paralelo };
}

/* ======================= cena 3D ======================= */

const palco = $('palco');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio((window.artificeDPR || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
palco.prepend(renderer.domElement);

const cena = new THREE.Scene();
cena.background = new THREE.Color('#0b0c10');
cena.fog = new THREE.Fog('#0b0c10', 8, 16);
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 60);
camera.position.set(0, 2.9, 3.4);

cena.add(new THREE.HemisphereLight('#ffe9cc', '#2a1d14', 0.55));
const sol = new THREE.DirectionalLight('#ffd7a3', 2.2);
sol.position.set(2.2, 4, 1.8);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
sol.shadow.bias = -0.0004;
sol.shadow.radius = 4;
cena.add(sol);
const pendente = new THREE.PointLight('#ffb36b', 6, 7, 1.6);
pendente.position.set(-1.2, 1.8, 0.6);
cena.add(pendente);

function texturaCanvas(w, h, desenhar, repetir = 1) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    desenhar(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repetir, repetir);
    t.anisotropy = 8;
    return t;
}

const granito = texturaCanvas(512, 512, (g, w, h) => {
    g.fillStyle = '#1d1c1f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
        const v = Math.random();
        g.fillStyle = v < 0.5 ? `rgba(255,255,255,${Math.random() * 0.08})` : v < 0.8 ? `rgba(0,0,0,${Math.random() * 0.4})` : `rgba(190,150,110,${Math.random() * 0.12})`;
        const s = Math.random() * 3 + 0.5;
        g.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
}, 3);
const bancada = new THREE.Mesh(new THREE.BoxGeometry(10, 0.24, 6), new THREE.MeshStandardMaterial({ map: granito, roughness: 0.35, metalness: 0.05 }));
bancada.position.y = -0.12;
bancada.receiveShadow = true;
cena.add(bancada);

const azulejo = texturaCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#121418'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1f27';
    for (let y = 0; y < 4; y++) {
        const off = y % 2 ? 64 : 0;
        for (let x = -1; x < 2; x++) g.fillRect(x * 128 + off + 3, y * 64 + 3, 122, 58);
    }
}, 4);
const parede = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), new THREE.MeshStandardMaterial({ map: azulejo, roughness: 0.6 }));
parede.position.set(0, 1.9, -3);
cena.add(parede);

const controles = new OrbitControls(camera, renderer.domElement);
controles.target.set(0, 0.1, 0);
controles.enableDamping = true;
controles.maxPolarAngle = Math.PI * 0.47;
controles.mouseButtons.RIGHT = null;
controles.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
const zoom = zoomSuave(controles, camera, { min: 1.1, max: 10 });
renderer.domElement.addEventListener('pointerdown', (e) => {
    controles.mouseButtons.LEFT = e.shiftKey ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
}, true);

/* ---------- recipientes ---------- */

const louca = () => new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.22, metalness: 0.02, side: THREE.DoubleSide });
const inox = () => new THREE.MeshStandardMaterial({ color: '#c3c7ce', roughness: 0.32, metalness: 0.85, side: THREE.DoubleSide });
const antiaderente = () => new THREE.MeshStandardMaterial({ color: '#26262b', roughness: 0.45, metalness: 0.3, side: THREE.DoubleSide });
const torno = (pts, segs = 96) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs);
let madeiraTex = null;

function geometriaRecipiente(tipo) {
    const g = new THREE.Group();
    const add = (m) => { m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    const filete = (raio, y) => { const f = new THREE.Mesh(new THREE.TorusGeometry(raio, 0.006, 8, 128), new THREE.MeshStandardMaterial({ color: '#7bd88f', roughness: 0.4, metalness: 0.4 })); f.rotation.x = Math.PI / 2; f.position.y = y; g.add(f); };
    if (tipo === 'raso') {
        add(new THREE.Mesh(torno([[0, 0.03], [0.85, 0.03], [0.95, 0.07], [1.12, 0.13], [1.16, 0.13], [1.15, 0.115], [0.94, 0.05], [0.75, 0.012], [0.55, 0], [0, 0]]), louca()));
        filete(1.14, 0.132);
    } else if (tipo === 'fundo') {
        add(new THREE.Mesh(torno([[0, 0.03], [0.6, 0.03], [0.8, 0.15], [0.92, 0.22], [1.18, 0.27], [1.22, 0.27], [1.2, 0.25], [0.9, 0.19], [0.62, 0.012], [0.5, 0], [0, 0]]), louca()));
        filete(1.2, 0.272);
    } else if (tipo === 'tigela') {
        const p = [];
        for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; p.push([Math.sin(a) * 0.82, 0.04 + (1 - Math.cos(a)) * 0.56]); }
        p.push([0.86, 0.6]);
        for (let i = 16; i >= 0; i--) { const a = (i / 16) * Math.PI / 2; p.push([Math.sin(a) * 0.88, (1 - Math.cos(a)) * 0.6]); }
        add(new THREE.Mesh(torno(p), louca()));
        filete(0.87, 0.6);
    } else if (tipo === 'travessa') {
        const m = add(new THREE.Mesh(torno([[0, 0.04], [0.95, 0.04], [1.15, 0.16], [1.22, 0.17], [1.2, 0.15], [0.97, 0.015], [0.8, 0], [0, 0]]), louca()));
        m.scale.z = 0.62;
    } else if (tipo === 'panela') {
        add(new THREE.Mesh(torno([[0, 0], [0.74, 0], [0.76, 0.02], [0.76, 0.5], [0.78, 0.51], [0.74, 0.51], [0.735, 0.06], [0, 0.06]], 64), inox()));
        for (const s of [-1, 1]) {
            const alca = add(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 20, Math.PI), inox()));
            alca.position.set(s * 0.8, 0.42, 0); alca.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2);
        }
    } else if (tipo === 'frigideira') {
        add(new THREE.Mesh(torno([[0, 0], [0.7, 0], [0.84, 0.12], [0.86, 0.125], [0.82, 0.125], [0.69, 0.035], [0, 0.035]], 64), antiaderente()));
        const cabo = add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.9, 16), new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.7 })));
        cabo.rotation.z = Math.PI / 2 - 0.12; cabo.position.set(1.28, 0.16, 0);
    } else if (tipo === 'assadeira') {
        const m = inox();
        add(new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.03, 1.5), m)).position.y = 0.015;
        for (const [sx, sz, w, d] of [[0, 0.74, 2.36, 0.02], [0, -0.74, 2.36, 0.02], [1.17, 0, 0.02, 1.5], [-1.17, 0, 0.02, 1.5]]) {
            add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), m)).position.set(sx, 0.07, sz);
        }
    } else { // tábua
        madeiraTex ??= texturaCanvas(512, 256, (c, w, h) => {
            c.fillStyle = '#8a5a35'; c.fillRect(0, 0, w, h);
            for (let y = 0; y < h; y += 2) {
                c.strokeStyle = `rgba(${60 + Math.random() * 40},${30 + Math.random() * 20},10,${0.15 + Math.random() * 0.25})`;
                c.beginPath(); c.moveTo(0, y);
                for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x / 70 + y / 9) * 2.5);
                c.stroke();
            }
        });
        const mat = new THREE.MeshStandardMaterial({ map: madeiraTex, roughness: 0.75 });
        add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.45), mat)).position.y = 0.04;
        add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.32), mat)).position.set(1.42, 0.04, 0);
    }
    return g;
}

const grupoRecipientes = new THREE.Group();
cena.add(grupoRecipientes);

function montarRecipientes() {
    for (const c of [...grupoRecipientes.children]) { grupoRecipientes.remove(c); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map !== madeiraTex) o.material.dispose(); }); }
    for (const r of estado.recipientes) {
        const g = geometriaRecipiente(r.tipo);
        g.position.set(r.x, 0, r.z);
        g.rotation.y = THREE.MathUtils.degToRad(r.rot);
        g.userData.recUid = r.uid;
        g.traverse((o) => { o.userData.recUid = r.uid; });
        grupoRecipientes.add(g);
    }
    destacar();
}

function recipienteEm(x, z, lista = estado.recipientes) {
    let melhor = null;
    for (const r of lista) {
        const def = RECIPIENTES[r.tipo];
        const a = -THREE.MathUtils.degToRad(r.rot);
        const dx = x - r.x, dz = z - r.z;
        const lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a);
        const dentro = def.ret ? (Math.abs(lx) <= def.ret[0] && Math.abs(lz) <= def.ret[1]) : Math.hypot(lx, lz) <= def.raio * 1.08;
        if (dentro && (!melhor || def.piso > RECIPIENTES[melhor.tipo].piso)) melhor = r;
    }
    return melhor;
}

/** altura do fundo interno do recipiente sob uma peça de raio R (tigela e prato fundo são curvos) */
function pisoEm(rec, x, z, R = 0) {
    const def = RECIPIENTES[rec.tipo];
    const d = Math.hypot(x - rec.x, z - rec.z) + R * 0.5;
    if (rec.tipo === 'tigela') { const a = Math.asin(Math.min(1, d / 0.82)); return Math.min(0.5, 0.04 + (1 - Math.cos(a)) * 0.56); }
    if (rec.tipo === 'fundo' && d > 0.6) return Math.min(0.22, 0.03 + (d - 0.6) * 0.6);
    return def.piso;
}

/* ---------- comida ---------- */

function corExibida(i) {
    const base = new THREE.Color(i.cor);
    const v = METODOS[i.metodo]?.visual;
    if (!v) return base;
    let alvo = new THREE.Color(v.cor);
    let mistura = v.mistura;
    // camarão e crustáceos ficam rosados; peixes brancos clareiam em vez de escurecer tanto
    if (i.cat === 'peixes' && /camar|lagost/i.test(i.nome)) { alvo = new THREE.Color('#ff7a52'); mistura = 0.6; }
    else if (i.cat === 'peixes' && !['grelhado', 'frito', 'milanesa', 'assado', 'defumado'].includes(i.metodo)) { alvo = new THREE.Color('#f5efe6'); mistura = 0.5; }
    else if (i.cat === 'aves' && ['cozido', 'vapor', 'sousvide'].includes(i.metodo)) { alvo = new THREE.Color('#f3e6d6'); mistura = 0.5; }
    else if (i.cat === 'carnes' && ['cozido', 'vapor', 'sousvide'].includes(i.metodo)) { alvo = new THREE.Color('#8a5a4a'); mistura = 0.6; }
    base.lerp(alvo, mistura);
    if (v.saturar) base.offsetHSL(0, v.saturar, 0.02);
    return base;
}

const comidas = new THREE.Group();
cena.add(comidas);

function gramasPorcao(i) { return calcItem(i).pronto / estado.porcoes; }
function escalaDe(i) { return THREE.MathUtils.clamp(Math.cbrt(Math.max(gramasPorcao(i), 0.1) / 90), 0.22, 2.4); }

function montarComidas() {
    for (const c of [...comidas.children]) { comidas.remove(c); descartar(c); }
    const visiveis = estado.itens.filter((i) => i.visivel);
    const nVis = Math.max(1, visiveis.length);
    const construidos = visiveis.map((i) => {
        const g = construirForma({ forma: i.forma, cor: corExibida(i), cat: i.cat, nome: i.nome, metodo: i.metodo, visual: METODOS[i.metodo]?.visual, semente: hash(i.uid + i.forma) });
        const temps = [...i.temperos, ...estado.temperosPrato.map((t) => ({ id: t.id, g: t.g / nVis }))].map((t) => ({ id: t.id, g: t.g / estado.porcoes }));
        aplicarParticulas(g, temps, TEMPEROS, hash(i.uid + 't'));
        const s = escalaDe(i);
        g.scale.setScalar(s);
        g.rotation.y = THREE.MathUtils.degToRad(i.rot);
        const caixa = new THREE.Box3().setFromObject(g);
        g.userData = { uid: i.uid, altura: caixa.max.y, raio: Math.max(caixa.max.x - caixa.min.x, caixa.max.z - caixa.min.z) / 2, gramas: gramasPorcao(i) };
        g.traverse((o) => { o.userData.uid = i.uid; });
        return { i, g };
    });
    // empilhar: na ordem da altura salva, cada peça pousa no recipiente ou sobre as peças já pousadas embaixo dela
    construidos.sort((a, b) => a.i.y - b.i.y);
    const pousados = [];
    for (const { i, g } of construidos) {
        const rec = recipienteEm(i.x, i.z);
        let base = rec ? pisoEm(rec, i.x, i.z, g.userData.raio) : 0;
        for (const p of pousados) {
            const d = Math.hypot(p.i.x - i.x, p.i.z - i.z);
            if (d < p.g.userData.raio * 0.7) base = Math.max(base, p.i.y + p.g.userData.altura * 0.8);
        }
        i.y = +base.toFixed(4);
        g.position.set(i.x, i.y, i.z);
        comidas.add(g);
        pousados.push({ i, g });
    }
    destacar();
}

function destacar() {
    comidas.children.forEach((g) => {
        const ativo = g.userData.uid === selecionado;
        g.traverse((o) => {
            if (o.material && 'emissive' in o.material) {
                o.material.emissive.set(ativo ? '#3a5a3f' : '#000000');
                o.material.emissiveIntensity = ativo ? 0.45 : 0;
            }
        });
    });
    grupoRecipientes.children.forEach((g) => {
        const ativo = g.userData.recUid === recSelecionado;
        g.traverse((o) => { if (o.material && 'emissive' in o.material) { o.material.emissive.set(ativo ? '#1f3a2a' : '#000000'); o.material.emissiveIntensity = ativo ? 0.22 : 0; } });
    });
}

let agendado = false;
function atualizar3d() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => { agendado = false; montarComidas(); });
}

/* ---------- posição livre e encaixe ---------- */

function posicaoLivre(e = estado, indice = null) {
    const rec = e.recipientes.find((r) => r.uid === recSelecionado) || e.recipientes[0];
    const def = rec ? RECIPIENTES[rec.tipo] : { raio: 1 };
    const raio = (def.ret ? Math.min(...def.ret) : def.raio) * 0.6;
    const cx = rec?.x || 0, cz = rec?.z || 0;
    const ocupados = e.itens.filter((i) => i.visivel && i.x != null);
    for (let k = indice ?? 0; k < 60; k++) {
        const a = k * 2.39996 + 0.6, rr = raio * Math.min(1, 0.35 + 0.65 * ((k % 4) / 3));
        const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
        if (indice != null || ocupados.every((i) => Math.hypot(i.x - x, i.z - z) > 0.4)) return [+x.toFixed(3), +z.toFixed(3)];
    }
    return [cx + (Math.random() - 0.5) * raio, cz + (Math.random() - 0.5) * raio];
}

const encaixar = (v) => (estado.encaixe ? Math.round(v / 0.1) * 0.1 : v);

/* ---------- ponteiro: selecionar, arrastar, mover ---------- */

const raio = new THREE.Raycaster();
const ponteiro = new THREE.Vector2();
const planoArraste = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const rotulo = document.createElement('div');
rotulo.className = 'lab-rotulo3d';
rotulo.hidden = true;
palco.appendChild(rotulo);
let arrastando = null;   // { tipo:'item'|'rec', uid, g, desloc, x0, y0, movido, filhos }
let modoMover = null;    // mesmo formato, segue o cursor até o clique

function mirar(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ponteiro.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raio.setFromCamera(ponteiro, camera);
}
function pontoNoPlano(y = 0) {
    planoArraste.constant = -y;
    const p = new THREE.Vector3();
    return raio.ray.intersectPlane(planoArraste, p) ? p : null;
}
function itemSob() {
    const hit = raio.intersectObjects(comidas.children, true)[0];
    return hit ? estado.itens.find((i) => i.uid === hit.object.userData.uid) : null;
}
function recSob() {
    const hit = raio.intersectObjects(grupoRecipientes.children, true)[0];
    return hit ? estado.recipientes.find((r) => r.uid === hit.object.userData.recUid) : null;
}
const grupoItem = (u) => comidas.children.find((g) => g.userData.uid === u);
const grupoRec = (u) => grupoRecipientes.children.find((g) => g.userData.recUid === u);
const itemPorUid = (u) => estado.itens.find((i) => i.uid === u);
const recPorUid = (u) => estado.recipientes.find((r) => r.uid === u);

function iniciarMovimento(tipo, u, p) {
    const obj = tipo === 'item' ? itemPorUid(u) : recPorUid(u);
    const g = tipo === 'item' ? grupoItem(u) : grupoRec(u);
    if (!obj || !g || !p) return null;
    const filhos = tipo === 'rec' ? estado.itens.filter((i) => i.visivel && recipienteEm(i.x, i.z, [obj]) === obj).map((i) => ({ i, dx: i.x - obj.x, dz: i.z - obj.z, g: grupoItem(i.uid) })) : [];
    return { tipo, uid: u, obj, g, desloc: { x: obj.x - p.x, z: obj.z - p.z }, inicio: { x: obj.x, z: obj.z }, filhos, movido: false };
}

function moverPara(m, p) {
    const x = encaixar(p.x + m.desloc.x), z = encaixar(p.z + m.desloc.z);
    m.obj.x = x; m.obj.z = z;
    m.g.position.x = x; m.g.position.z = z;
    if (m.tipo === 'item') m.g.position.y = m.obj.y + 0.06;
    for (const f of m.filhos) { f.i.x = x + f.dx; f.i.z = z + f.dz; if (f.g) { f.g.position.x = f.i.x; f.g.position.z = f.i.z; } }
}

function concluirMovimento(m) {
    if (m.tipo === 'item') m.obj.y = 1000; // pousa por cima do que estiver embaixo
    m.obj.x = +m.obj.x.toFixed(3); m.obj.z = +m.obj.z.toFixed(3);
    marcarAlterado();
    montarComidas();
}

function cancelarMovimento(m) {
    m.obj.x = m.inicio.x; m.obj.z = m.inicio.z;
    for (const f of m.filhos) { f.i.x = m.inicio.x + f.dx; f.i.z = m.inicio.z + f.dz; }
    montarRecipientes(); montarComidas();
}

renderer.domElement.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    mirar(ev);
    if (preencher?.ativo() && !modoMover) { preencher.clicar(ev); return; } // modo preencher: clique pergunta (no soltar)
    if (modoMover) {
        ev.stopImmediatePropagation();
        const m = modoMover; modoMover = null;
        renderer.domElement.style.cursor = '';
        concluirMovimento(m);
        aviso('Posição definida.');
        return;
    }
    const i = itemSob();
    if (i) {
        controles.enabled = false;
        arrastando = { ...(iniciarMovimento('item', i.uid, pontoNoPlano(i.y)) || {}), x0: ev.clientX, y0: ev.clientY, alvo: { tipo: 'item', uid: i.uid } };
        try { renderer.domElement.setPointerCapture(ev.pointerId); } catch (e) { /* ponteiro sintético */ }
        return;
    }
    const r = recSob();
    arrastando = { x0: ev.clientX, y0: ev.clientY, alvo: r ? { tipo: 'rec', uid: r.uid } : null, soClique: true };
}, true);

renderer.domElement.addEventListener('pointermove', (ev) => {
    mirar(ev);
    if (modoMover) {
        const p = pontoNoPlano(modoMover.tipo === 'item' ? modoMover.obj.y : 0);
        if (p) moverPara(modoMover, p);
        posicionarRotulo(modoMover.g);
        return;
    }
    if (preencher?.ativo()) { rotulo.hidden = true; renderer.domElement.style.cursor = ''; return; } // sem nome no rótulo
    if (arrastando) {
        if (Math.hypot(ev.clientX - arrastando.x0, ev.clientY - arrastando.y0) > 4) arrastando.movido = true;
        if (arrastando.movido && arrastando.g && !somenteLeitura && !arrastando.soClique) {
            const p = pontoNoPlano(arrastando.obj.y);
            if (p) moverPara(arrastando, p);
            posicionarRotulo(arrastando.g);
        }
        return;
    }
    const i = itemSob();
    if (i) {
        rotulo.textContent = `${i.nome} · ${fmt(gramasPorcao(i))} g/porção · ${METODOS[i.metodo].nome}`;
        rotulo.hidden = false;
        posicionarRotulo(grupoItem(i.uid));
        renderer.domElement.style.cursor = somenteLeitura ? 'pointer' : 'grab';
    } else {
        rotulo.hidden = true;
        renderer.domElement.style.cursor = '';
    }
});

function soltar(ev) {
    if (preencher?.soltar(ev)) return;
    if (!arrastando) return;
    const a = arrastando;
    arrastando = null;
    controles.enabled = true;
    if (a.movido && a.g && !somenteLeitura && !a.soClique) { concluirMovimento(a); return; }
    if (a.movido) return;
    // clique simples: seleciona e mostra a ficha
    if (!a.alvo) { fecharFicha(); selecionar(null); return; }
    if (a.alvo.tipo === 'item') { selecionar(a.alvo.uid, true); fichaItem(itemPorUid(a.alvo.uid), ev.clientX, ev.clientY); }
    else { selecionarRec(a.alvo.uid); fichaRecipiente(recPorUid(a.alvo.uid), ev.clientX, ev.clientY); }
}
renderer.domElement.addEventListener('pointerup', soltar);
renderer.domElement.addEventListener('pointercancel', () => { if (arrastando?.g && arrastando.movido) cancelarMovimento(arrastando); arrastando = null; controles.enabled = true; });
renderer.domElement.addEventListener('pointerleave', () => { if (!arrastando && !modoMover) rotulo.hidden = true; });

// Alt + roda sobre um alimento: muda o tamanho (e o peso)
renderer.domElement.addEventListener('wheel', (ev) => {
    if (!ev.altKey || somenteLeitura) return;
    mirar(ev);
    const i = itemSob();
    if (!i) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    redimensionarItem(i, Math.exp(-ev.deltaY * 0.0012));
}, { capture: true, passive: false });

function posicionarRotulo(g) {
    if (!g) return;
    const box = new THREE.Box3().setFromObject(g);
    const topo = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2).project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    rotulo.style.left = ((topo.x + 1) / 2) * r.width + 'px';
    rotulo.style.top = ((1 - topo.y) / 2) * r.height + 'px';
}

// arrastar do banco de alimentos para a cena
renderer.domElement.addEventListener('dragover', (ev) => { if (!somenteLeitura) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; } });
renderer.domElement.addEventListener('drop', (ev) => {
    const dado = ev.dataTransfer.getData('text/plain');
    if (somenteLeitura || !dado.startsWith('alimento:')) return;
    ev.preventDefault();
    ev.stopPropagation();
    mirar(ev);
    const p = pontoNoPlano(0);
    if (p) adicionarAlimento(dado.slice(9), encaixar(p.x), encaixar(p.z));
});

let alvoCentro = null;
function enquadrar() {
    const box = new THREE.Box3();
    grupoRecipientes.children.forEach((g) => box.expandByObject(g));
    comidas.children.forEach((g) => box.expandByObject(g));
    if (box.isEmpty()) box.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 0.3, 1));
    alvoCentro = box.getCenter(new THREE.Vector3());
    alvoCentro.y = Math.min(alvoCentro.y, 0.2);
    const r = box.getSize(new THREE.Vector3()).length() / 2;
    zoom.definir(THREE.MathUtils.clamp(r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.85, 1.6, 10));
}

function redimensionarRender() {
    const w = palco.clientWidth, h = palco.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
}
new ResizeObserver(redimensionarRender).observe(palco);
redimensionarRender();

renderer.setAnimationLoop(() => {
    if (alvoCentro) {
        const d = alvoCentro.clone().sub(controles.target).multiplyScalar(0.12);
        controles.target.add(d); camera.position.add(d);
        if (d.lengthSq() < 1e-8) alvoCentro = null;
    }
    controles.update();
    renderer.render(cena, camera);
});

/* ======================= ações ======================= */

function mudou({ cena3d = true, lista = false } = {}) {
    marcarAlterado();
    if (lista) { renderItens(); renderTemperosPrato(); }
    renderNumeros();
    if (cena3d) atualizar3d();
}

function adicionarAlimento(id, x, z) {
    const a = POR_ID[id];
    if (!a) return null;
    if (x == null) [x, z] = posicaoLivre();
    const bruto = Math.max(1, Math.round((CATEGORIAS[a.cat].porcao * estado.porcoes) * a.fc));
    const novo = novoItem(a, bruto, { x, z });
    estado.itens.push(novo);
    selecionado = novo.uid;
    mudou({ lista: true });
    aviso(`${a.nome} adicionado (${fmt(bruto)} g brutos na receita).`);
    return novo;
}

function adicionarRecipiente(tipo, x, z) {
    if (x == null) {
        // ao lado do último recipiente
        const ult = estado.recipientes[estado.recipientes.length - 1];
        x = ult ? ult.x + 2.6 : 0; z = ult ? ult.z : 0;
        if (x > 4) { x = -2.6; z = (ult?.z || 0) + 1.8; }
    }
    const r = novoRecipiente(tipo, x, z);
    estado.recipientes.push(r);
    recSelecionado = r.uid;
    montarRecipientes();
    mudou();
    enquadrar();
    return r;
}

function redimensionarItem(i, fator) {
    i.bruto = Math.max(1, Math.round(i.bruto * fator));
    const campo = document.querySelector(`.gas-item[data-uid="${i.uid}"] [data-k="bruto"]`);
    if (campo) campo.value = i.bruto;
    mudou();
}

function girar(obj, graus, rec = false) {
    obj.rot = ((num(obj.rot) + graus) % 360 + 360) % 360;
    if (rec) montarRecipientes();
    mudou();
}

function duplicar(i, dx = 0.25) {
    const novo = { ...JSON.parse(JSON.stringify(i)), uid: uid(), x: i.x + dx, z: i.z + dx * 0.4, y: 1000 };
    estado.itens.push(novo);
    selecionado = novo.uid;
    mudou({ lista: true });
}

function excluirItem(i) {
    estado.itens = estado.itens.filter((x) => x !== i);
    if (selecionado === i.uid) selecionado = null;
    fecharFicha();
    mudou({ lista: true });
}

function trocarMetodo(i, metodo) {
    i.metodo = metodo;
    i.coccao = +fatorCoccao(i).toFixed(2);
    mudou({ lista: true });
}

function aplicarTempero(lista, id, g) {
    const t = lista.find((x) => x.id === id);
    if (t) t.g = +(t.g + g).toFixed(2); else lista.push({ id, g });
}

function colar(x, z) {
    if (!copiado) return;
    const novo = { ...JSON.parse(JSON.stringify(copiado)), uid: uid(), y: 1000 };
    if (x != null) { novo.x = x; novo.z = z; } else { novo.x += 0.25; novo.z += 0.1; }
    estado.itens.push(novo);
    selecionado = novo.uid;
    mudou({ lista: true });
}

function entrarModoMover(tipo, u) {
    const obj = tipo === 'item' ? itemPorUid(u) : recPorUid(u);
    // o objeto "gruda" no cursor: o deslocamento é zero
    modoMover = iniciarMovimento(tipo, u, new THREE.Vector3(obj.x, 0, obj.z));
    if (!modoMover) return;
    renderer.domElement.style.cursor = 'move';
    aviso('Mova o cursor e clique para soltar (Esc cancela).');
}

/* ---------- fichas (balões) ---------- */

function htmlDetalhes(det) {
    if (!det || (!det.subtitulo && !det.nota && !det.campos?.length)) return '';
    return `<div class="gas-ficha-det">${det.subtitulo ? `<p><b>${esc(det.subtitulo)}</b></p>` : ''}${det.nota ? `<p>${esc(det.nota)}</p>` : ''}
        ${det.campos?.length ? `<dl>${det.campos.map((c) => `<dt>${esc(c.chave)}</dt><dd>${esc(c.valor)}</dd>`).join('')}</dl>` : ''}</div>`;
}

function htmlAlerg(lista) {
    return lista.length ? `<p class="gas-alerg">ALÉRGICOS: CONTÉM ${esc(lista.map((x) => ALERGENOS[x]).join(', ').toUpperCase())}.</p>` : '';
}

function fichaItem(i, x, y) {
    if (!i) return;
    const c = calcItem(i);
    const p = estado.porcoes;
    const a = POR_ID[i.ref];
    const m = METODOS[i.metodo];
    const temps = i.temperos.length ? temperoTexto(i.temperos) : 'nenhum';
    mostrarFicha(x, y, {
        titulo: i.nome,
        subtitulo: `${CATEGORIAS[i.cat]?.nome || ''} · ${CORTES[i.forma].nome} · ${m.nome}`,
        linhas: [
            ['Peso bruto (receita)', `${fmt(i.bruto)} g`],
            ['FC · peso líquido', `${fmt(i.fc, 2)} · ${fmt(c.liquido)} g`],
            ['Pronto por porção', `${fmt(c.pronto / p)} g (cocção ${fmt(i.coccao, 2)})`],
            ['Energia por porção', `${fmt(c.n.kcal / p)} kcal`],
            ['Carb. · prot. · gord.', `${fmt(c.n.carb / p, 1)} · ${fmt(c.n.prot / p, 1)} · ${fmt(c.n.lip / p, 1)} g`],
            ['Sódio por porção', `${fmt(c.n.sodio / p)} mg`],
            ['Custo na receita', real(c.custo)],
            ['Temperos', temps],
        ],
        html: `<p class="gas-ficha-prep">${esc(a?.preparo || 'Ingrediente próprio: descreva o preparo em Detalhar.')}</p>
            <p class="pequeno"><b>${esc(m.nome)}</b> (${esc(m.temp)}): ${esc(m.efeito)}</p>
            ${htmlAlerg(i.alerg)}${htmlDetalhes(i.det)}`,
        acoes: [
            { rotulo: 'Ficha completa', acao: () => fichaCompleta(i, x, y) },
            ...(somenteLeitura ? [] : [{ rotulo: 'Detalhar', acao: () => detalhar(i) }]),
        ],
    });
}

function fichaAlimento(a, x, y, extra = '') {
    const cat = CATEGORIAS[a.cat];
    mostrarFicha(x, y, {
        titulo: a.nome,
        subtitulo: `${cat.nome} · fonte ${a.fonte} · por 100 g ${/cru|crua/i.test(a.nome) ? 'cru' : ''}`,
        linhas: [
            ['Energia', `${fmt(a.kcal)} kcal`], ['Proteínas', `${fmt(a.prot, 1)} g`], ['Carboidratos', `${fmt(a.carb, 1)} g`],
            ['Gorduras totais', `${fmt(a.lip, 1)} g`], ['Gorduras saturadas', `${fmt(a.sat, 1)} g`], ['Fibras', `${fmt(a.fibra, 1)} g`],
            ['Sódio', `${fmt(a.sodio)} mg`], ['Custo médio (estimativa)', `${real(a.preco)}/kg`],
            ['Fator de correção', fmt(a.fc, 2)], ['Fator de cocção típico', fmt(a.coccao, 2)],
        ],
        html: `<p class="gas-ficha-prep"><b>Modo de preparo:</b> ${esc(a.preparo)}</p>
            <p class="pequeno"><b>${esc(cat.nome)}:</b> ${esc(cat.guia)}</p>${htmlAlerg(a.alerg)}${extra}`,
        acoes: somenteLeitura ? [] : [{ rotulo: 'Adicionar à cena', acao: () => { fecharFicha(); adicionarAlimento(a.id); } }],
    });
}

function fichaCompleta(i, x, y) {
    const a = POR_ID[i.ref];
    const m = METODOS[i.metodo];
    if (!a) {
        mostrarFicha(x, y, { titulo: i.nome, subtitulo: 'Ingrediente próprio · por 100 g',
            linhas: NUTRI.map((k) => [k, fmt(i[k], 1)]), html: htmlDetalhes(i.det) });
        return;
    }
    fichaAlimento(a, x, y, `<p class="pequeno"><b>Método escolhido — ${esc(m.nome)}</b> (${esc(m.temp)}; meio: ${esc(m.meio)}): ${esc(m.efeito)}</p>${htmlDetalhes(i.det)}`);
}

function fichaRecipiente(r, x, y) {
    if (!r) return;
    const dentro = estado.itens.filter((i) => i.visivel && recipienteEm(i.x, i.z) === r);
    mostrarFicha(x, y, {
        titulo: r.nome, subtitulo: RECIPIENTES[r.tipo].nome,
        linhas: [['Alimentos', String(dentro.length)], ['Peso por porção', `${fmt(dentro.reduce((s, i) => s + gramasPorcao(i), 0))} g`]],
        texto: dentro.map((i) => i.nome).join(' · ') || 'Vazio. Arraste alimentos do banco para cá.',
    });
}

async function detalhar(i) {
    const r = await pedirDetalhes({ titulo: 'Detalhes do ingrediente', nome: i.nome, subtitulo: i.det?.subtitulo || '', nota: i.det?.nota || '', campos: i.det?.campos || [] });
    if (!r) return;
    i.nome = r.nome || i.nome;
    i.det = { subtitulo: r.subtitulo, nota: r.nota, campos: r.campos };
    mudou({ lista: true, cena3d: false });
}

/* ---------- menu do botão direito ---------- */

const marca = (ativo) => (ativo ? '✓ ' : '');

function submenuAlimentos(acao) {
    const porCat = Object.entries(CATEGORIAS).map(([k, c]) => {
        const lista = ALIMENTOS.filter((a) => a.cat === k).map((a) => ({ rotulo: a.nome, cor: a.cor, acao: () => acao(a.id) }));
        const itens = lista.length > 14 ? [...lista.slice(0, 13), { rotulo: 'Mais…', itens: lista.slice(13) }] : lista;
        return { rotulo: c.nome, itens };
    });
    return [{ rotulo: 'Buscar alimento…', atalho: '/', acao: async () => {
        const t = await pedirTexto({ titulo: 'Buscar alimento', rotulo: 'Nome (ex.: salmão, batata, arroz)' });
        if (!t) return;
        const a = buscar(t)[0];
        if (a) acao(a.id); else aviso('Nenhum alimento encontrado.', 'erro');
    } }, '-', ...porCat];
}

function submenuTemperos(lista, ao) {
    return [
        ...Object.entries(TEMPEROS).map(([id, t]) => {
            const atual = lista.find((x) => x.id === id);
            return { rotulo: `${t.nome} (+${fmt(t.g, t.g < 1 ? 1 : 0)} g)${atual ? ` · ${fmt(atual.g, 1)} g` : ''}`, cor: t.cor, acao: () => { aplicarTempero(lista, id, t.g); ao(); } };
        }),
        '-',
        { rotulo: 'Remover todos os temperos', desativado: !lista.length, perigo: true, acao: () => { lista.splice(0); ao(); } },
    ];
}

function menuItem(i, ev) {
    selecionar(i.uid, true);
    const ficha = { rotulo: 'Ver ficha do ingrediente', acao: () => fichaCompleta(i, ev.clientX, ev.clientY) };
    if (somenteLeitura) return [{ titulo: i.nome }, { rotulo: 'Detalhar', acao: () => fichaItem(i, ev.clientX, ev.clientY) }, ficha];
    const a = POR_ID[i.ref];
    return [
        { titulo: i.nome },
        { rotulo: 'Detalhar…', acao: () => detalhar(i) },
        { rotulo: 'Renomear / título…', atalho: 'F2', acao: async () => {
            const t = await pedirTexto({ titulo: 'Nome do ingrediente', valor: i.nome, max: 80 });
            if (t) { i.nome = t; mudou({ lista: true, cena3d: false }); }
        } },
        { rotulo: 'Colorir', itens: [
            { rotulo: 'Cor natural', cor: a?.cor || i.cor, desativado: !a, acao: () => { i.cor = a.cor; mudou({ lista: true }); } },
            { rotulo: 'Escolher cor…', acao: async () => { const c = await pedirCor(i.cor, 'Cor do alimento'); if (c) { i.cor = c; mudou({ lista: true }); } } },
            '-',
            ...CORES_COMIDA.map((c) => ({ rotulo: c, cor: c, acao: () => { i.cor = c; mudou({ lista: true }); } })),
        ] },
        { rotulo: 'Aumentar (+25%)', atalho: '+', acao: () => redimensionarItem(i, 1.25) },
        { rotulo: 'Reduzir (−20%)', atalho: '−', acao: () => redimensionarItem(i, 0.8) },
        { rotulo: 'Definir peso bruto…', acao: async () => {
            const t = await pedirTexto({ titulo: 'Peso bruto na receita (g)', valor: String(i.bruto), max: 8 });
            if (t != null && num(t) > 0) { i.bruto = Math.round(num(t)); mudou({ lista: true }); }
        } },
        '-',
        { rotulo: 'Forma / corte', itens: Object.entries(CORTES).map(([k, c]) => ({ rotulo: marca(i.forma === k) + c.nome, acao: () => { i.forma = k; mudou({ lista: true }); } })) },
        { rotulo: 'Método de preparo', itens: Object.entries(METODOS).map(([k, m]) => ({ rotulo: `${marca(i.metodo === k)}${m.nome} · ${m.temp}`, acao: () => trocarMetodo(i, k) })) },
        { rotulo: 'Temperar', itens: submenuTemperos(i.temperos, () => mudou({ lista: true })) },
        '-',
        { rotulo: 'Mover', atalho: 'M', acao: () => entrarModoMover('item', i.uid) },
        { rotulo: 'Girar 45°', atalho: 'R', acao: () => girar(i, 45) },
        { rotulo: 'Girar −45°', atalho: '⇧R', acao: () => girar(i, -45) },
        { rotulo: 'Duplicar', atalho: 'Ctrl+D', acao: () => duplicar(i) },
        { rotulo: 'Copiar', atalho: 'Ctrl+C', acao: () => { copiado = JSON.parse(JSON.stringify(i)); aviso('Copiado.'); } },
        { rotulo: 'Esconder da cena (fica na ficha)', acao: () => { i.visivel = false; mudou({ lista: true }); } },
        ficha,
        '-',
        { rotulo: 'Excluir', atalho: 'Del', perigo: true, acao: () => excluirItem(i) },
    ];
}

function menuRecipiente(r, ev, p) {
    selecionarRec(r.uid);
    if (somenteLeitura) return [{ titulo: r.nome }, { rotulo: 'Detalhar', acao: () => fichaRecipiente(r, ev.clientX, ev.clientY) }];
    return [
        { titulo: r.nome },
        { rotulo: 'Adicionar alimento aqui', itens: submenuAlimentos((id) => adicionarAlimento(id, encaixar(p.x), encaixar(p.z))) },
        { rotulo: 'Trocar recipiente', itens: Object.entries(RECIPIENTES).map(([k, d]) => ({ rotulo: marca(r.tipo === k) + d.nome, acao: () => {
            if (r.nome === RECIPIENTES[r.tipo].nome) r.nome = d.nome;
            r.tipo = k; montarRecipientes(); mudou();
        } })) },
        { rotulo: 'Renomear…', acao: async () => { const t = await pedirTexto({ titulo: 'Nome do recipiente', valor: r.nome, max: 80 }); if (t) { r.nome = t; mudou({ cena3d: false }); } } },
        { rotulo: 'Temperar o prato', itens: submenuTemperos(estado.temperosPrato, () => mudou({ lista: true })) },
        { rotulo: 'Mover', atalho: 'M', acao: () => entrarModoMover('rec', r.uid) },
        { rotulo: 'Girar 45°', acao: () => girar(r, 45, true) },
        { rotulo: 'Colar aqui', desativado: !copiado, acao: () => colar(encaixar(p.x), encaixar(p.z)) },
        '-',
        { rotulo: 'Esvaziar', perigo: true, acao: () => {
            const antes = estado.itens.length;
            estado.itens = estado.itens.filter((i) => !(i.visivel && recipienteEm(i.x, i.z) === r));
            aviso(`${antes - estado.itens.length} alimento(s) removido(s).`);
            mudou({ lista: true });
        } },
        { rotulo: 'Excluir recipiente', perigo: true, acao: () => {
            estado.recipientes = estado.recipientes.filter((x) => x !== r);
            montarRecipientes(); mudou();
        } },
    ];
}

function menuVazio(ev, p) {
    const enq = { rotulo: 'Enquadrar vista', atalho: 'F', acao: enquadrar };
    const pr = { rotulo: 'Modo preencher', atalho: 'ingredientes', acao: () => preencher.iniciar() };
    if (somenteLeitura) return [enq, pr];
    return [
        pr,
        { rotulo: 'Adicionar alimento aqui', itens: submenuAlimentos((id) => adicionarAlimento(id, encaixar(p.x), encaixar(p.z))) },
        { rotulo: 'Adicionar recipiente', itens: Object.entries(RECIPIENTES).map(([k, d]) => ({ rotulo: d.nome, acao: () => adicionarRecipiente(k, encaixar(p.x), encaixar(p.z)) })) },
        { rotulo: 'Colar', atalho: 'Ctrl+V', desativado: !copiado, acao: () => colar(encaixar(p.x), encaixar(p.z)) },
        { rotulo: 'Temperar o prato', itens: submenuTemperos(estado.temperosPrato, () => mudou({ lista: true })) },
        { rotulo: `${marca(estado.encaixe)}Encaixe na grade (10 cm)`, acao: () => { estado.encaixe = !estado.encaixe; renderFerramentas(); marcarAlterado(); } },
        '-',
        enq,
    ];
}

menuContexto(renderer.domElement, (ev) => {
    mirar(ev);
    const p = pontoNoPlano(0) || new THREE.Vector3();
    const i = itemSob();
    if (preencher?.ativo()) return [{ titulo: 'Modo preencher' }, { rotulo: 'Perguntar sobre este ingrediente', desativado: !i, acao: () => preencher.perguntarItem(i) },
        { rotulo: 'Enquadrar vista', atalho: 'F', acao: enquadrar }, '-', { rotulo: 'Sair do modo preencher', acao: () => preencher.sair() }];
    if (i) return menuItem(i, ev);
    const r = recSob();
    if (r) return menuRecipiente(r, ev, p);
    return menuVazio(ev, p);
});

// teclado
document.addEventListener('keydown', (ev) => {
    if (ev.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('.janela-fundo')) return;
    if (ev.key === 'Escape' && modoMover) { cancelarMovimento(modoMover); modoMover = null; renderer.domElement.style.cursor = ''; return; }
    if (ev.key.toLowerCase() === 'f' && !ev.ctrlKey) { enquadrar(); return; }
    if (somenteLeitura) return;
    const i = itemPorUid(selecionado);
    const ctrl = ev.ctrlKey || ev.metaKey;
    if (ctrl && ev.key.toLowerCase() === 'v') { colar(); ev.preventDefault(); return; }
    if (!i) return;
    const k = ev.key;
    if (k === 'Delete') excluirItem(i);
    else if (k === '+' || k === '=') redimensionarItem(i, 1.25);
    else if (k === '-' || k === '_') redimensionarItem(i, 0.8);
    else if (k.toLowerCase() === 'r' && !ctrl) girar(i, ev.shiftKey ? -45 : 45);
    else if (k.toLowerCase() === 'm' && !ctrl) entrarModoMover('item', i.uid);
    else if (ctrl && k.toLowerCase() === 'd') duplicar(i);
    else if (ctrl && k.toLowerCase() === 'c') { copiado = JSON.parse(JSON.stringify(i)); aviso('Copiado.'); }
    else if (k === 'F2') { pedirTexto({ titulo: 'Nome do ingrediente', valor: i.nome, max: 80 }).then((t) => { if (t) { i.nome = t; mudou({ lista: true, cena3d: false }); } }); }
    else if (k.startsWith('Arrow')) {
        const d = estado.encaixe ? 0.1 : 0.03;
        if (k === 'ArrowLeft') i.x -= d; if (k === 'ArrowRight') i.x += d;
        if (k === 'ArrowUp') i.z -= d; if (k === 'ArrowDown') i.z += d;
        i.y = 1000; mudou({ cena3d: true });
    } else return;
    ev.preventDefault();
});

/* ======================= painel ======================= */

function buscar(termo, cat = '') {
    const t = semAcento(termo.trim());
    const lista = ALIMENTOS.filter((a) => (!cat || a.cat === cat) && (!t || semAcento(a.nome).includes(t) || semAcento(CATEGORIAS[a.cat].nome).includes(t)));
    if (t) lista.sort((a, b) => semAcento(a.nome).indexOf(t) - semAcento(b.nome).indexOf(t));
    return lista;
}

let catBanco = '';
function renderBanco() {
    const termo = $('gas-busca').value;
    const lista = buscar(termo, catBanco);
    $('gas-banco-qtd').textContent = `${lista.length} de ${ALIMENTOS.length}`;
    $('gas-banco').innerHTML = lista.map((a) => `<li draggable="true" data-id="${a.id}" title="Arraste para a cena ou clique em +">
        <i style="background:${a.cor}"></i><span class="n">${esc(a.nome)}</span><span class="k">${fmt(a.kcal)} kcal</span>
        <button type="button" class="gas-mini" data-acao="info" title="Ficha e modo de preparo">ⓘ</button>
        <button type="button" class="gas-mais" data-acao="add" title="Adicionar à cena">+</button></li>`).join('') || '<li class="nota">Nada encontrado.</li>';
}

function renderCategorias() {
    $('gas-cats').innerHTML = [['', 'Todas'], ...Object.entries(CATEGORIAS).map(([k, c]) => [k, c.nome])]
        .map(([k, n]) => `<button type="button" class="lab-chip ${k === catBanco ? 'ativo' : ''}" data-cat="${k}">${esc(n)}</button>`).join('');
}

$('gas-cats').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    catBanco = b.dataset.cat;
    renderCategorias(); renderBanco();
});
$('gas-busca').addEventListener('input', renderBanco);
$('gas-busca').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const a = buscar(e.target.value, catBanco)[0]; if (a) { adicionarAlimento(a.id); e.target.value = ''; renderBanco(); } }
});
$('gas-banco').addEventListener('click', (e) => {
    const li = e.target.closest('li[data-id]');
    if (!li) return;
    const acao = e.target.closest('[data-acao]')?.dataset.acao;
    if (acao === 'add') adicionarAlimento(li.dataset.id);
    else fichaAlimento(POR_ID[li.dataset.id], e.clientX, e.clientY);
});
$('gas-banco').addEventListener('dragstart', (e) => {
    const li = e.target.closest('li[data-id]');
    if (!li) return;
    e.dataTransfer.setData('text/plain', 'alimento:' + li.dataset.id);
    e.dataTransfer.effectAllowed = 'copy';
});

$('gas-proprio').addEventListener('click', () => {
    const [x, z] = posicaoLivre();
    const novo = {
        uid: uid(), ref: null, nome: 'Ingrediente próprio', cat: 'hortalicas', forma: 'cubos', cor: '#c9b28a', metodo: 'cru', temperos: [],
        kcal: 0, prot: 0, carb: 0, lip: 0, sat: 0, fibra: 0, sodio: 0, preco: 10, fc: 1, coccao: 1, alerg: [],
        bruto: 100, visivel: true, x, y: 1000, z, rot: 0, det: null, aberto: true,
    };
    estado.itens.push(novo);
    selecionado = novo.uid;
    mudou({ lista: true });
    document.querySelector(`.gas-item[data-uid="${novo.uid}"] [data-k="nome"]`)?.select();
});

function selecionar(id, rolar = false) {
    selecionado = id;
    recSelecionado = null;
    document.querySelectorAll('.gas-item').forEach((el) => el.classList.toggle('ativo', el.dataset.uid === id));
    if (rolar) document.querySelector(`.gas-item[data-uid="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    destacar();
}
function selecionarRec(id) { recSelecionado = id; selecionado = null; document.querySelectorAll('.gas-item').forEach((el) => el.classList.remove('ativo')); destacar(); }

function campoNum(rotulo, valor, chave, passo = '1', min = '0') {
    return `<label>${rotulo}<input type="number" step="${passo}" min="${min}" value="${valor}" data-k="${chave}"></label>`;
}
const opcoes = (obj, atual, rot = (v) => v.nome) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === atual ? 'selected' : ''}>${esc(rot(v))}</option>`).join('');
const opcoesTempero = () => `<option value="">+ tempero…</option>${Object.entries(TEMPEROS).map(([k, t]) => `<option value="${k}">${esc(t.nome)}</option>`).join('')}`;
const chipsTempero = (lista) => lista.map((t, k) => `<span class="gas-tchip" data-t="${k}"><i style="background:${TEMPEROS[t.id].cor}"></i>${esc(TEMPEROS[t.id].nome)}
    <input type="number" min="0" step="0.5" value="${t.g}" data-tg="${k}" aria-label="gramas">g<button type="button" class="gas-x" data-tx="${k}" aria-label="Remover">×</button></span>`).join('');

function renderItens() {
    const box = $('gas-itens');
    if (!estado.itens.length) {
        box.innerHTML = '<p class="nota">Nenhum alimento ainda. Arraste do banco acima para a cena.</p>';
        return;
    }
    box.innerHTML = estado.itens.map((i) => `
        <div class="gas-item ${i.uid === selecionado ? 'ativo' : ''}" data-uid="${i.uid}">
            <div class="gas-item-cab">
                <input type="color" class="cor" value="${i.cor}" data-k="cor" title="Cor">
                <span class="nome" data-acao="abrir" title="Mostrar composição">${esc(i.nome)}</span>
                <span class="custo" data-custo></span>
                <button class="gas-mini" type="button" data-acao="ficha" title="Ficha e modo de preparo">ⓘ</button>
                <button class="gas-mini" type="button" data-acao="ver" title="${i.visivel ? 'Esconder da cena' : 'Mostrar na cena'}">${i.visivel ? '◉' : '○'}</button>
                <button class="gas-x" type="button" data-acao="remover" title="Remover">×</button>
            </div>
            <div class="gas-item-grade">
                ${campoNum('Bruto g', i.bruto, 'bruto', '1')}
                ${campoNum('FC', i.fc, 'fc', '0.01', '1')}
                ${campoNum('Cocção', i.coccao, 'coccao', '0.05', '0.05')}
                ${campoNum('R$/kg', i.preco, 'preco', '0.01')}
            </div>
            <div class="gas-item-sel">
                <label>Corte<select data-k="forma">${opcoes(CORTES, i.forma)}</select></label>
                <label>Método<select data-k="metodo">${opcoes(METODOS, i.metodo)}</select></label>
            </div>
            <div class="gas-temperos">${chipsTempero(i.temperos)}<select data-k="addtempero" aria-label="Adicionar tempero">${opcoesTempero()}</select></div>
            ${i.aberto ? `<div class="gas-comp">
                <label class="largo">Nome<input value="${esc(i.nome)}" data-k="nome" maxlength="80"></label>
                ${campoNum('kcal/100g', i.kcal, 'kcal', '1')}
                ${campoNum('Prot. g', i.prot, 'prot', '0.1')}
                ${campoNum('Carb. g', i.carb, 'carb', '0.1')}
                ${campoNum('Lip. g', i.lip, 'lip', '0.1')}
                ${campoNum('Sat. g', i.sat, 'sat', '0.1')}
                ${campoNum('Fibra g', i.fibra, 'fibra', '0.1')}
                ${campoNum('Sódio mg', i.sodio, 'sodio', '1')}
                <label>Categoria<select data-k="cat">${opcoes(CATEGORIAS, i.cat)}</select></label>
                <p class="nota largo" style="margin:0">${POR_ID[i.ref] ? 'Fonte: ' + POR_ID[i.ref].fonte + ' (por 100 g, cru). Preço é estimativa.' : 'Ingrediente próprio: preencha a composição por 100 g.'}</p>
            </div>` : ''}
        </div>`).join('');
    travarPainel();
}

$('gas-itens').addEventListener('input', (ev) => {
    const el = ev.target;
    const card = el.closest('.gas-item');
    if (!card) return;
    const i = itemPorUid(card.dataset.uid);
    if (el.dataset.tg != null) { i.temperos[+el.dataset.tg].g = Math.max(0, num(el.value)); mudou(); return; }
    const k = el.dataset.k;
    if (!k || ['forma', 'metodo', 'addtempero', 'cat'].includes(k)) return;
    if (k === 'nome') { i.nome = el.value || 'Ingrediente'; card.querySelector('.nome').textContent = i.nome; mudou({ cena3d: false }); return; }
    if (k === 'cor') { i.cor = el.value; mudou(); return; }
    let v = num(el.value);
    if (k === 'fc') v = Math.max(1, v);
    if (k === 'coccao') v = Math.max(0.05, v);
    i[k] = Math.max(0, v);
    mudou({ cena3d: ['bruto', 'fc', 'coccao'].includes(k) });
});

$('gas-itens').addEventListener('change', (ev) => {
    const el = ev.target;
    const card = el.closest('.gas-item');
    if (!card) return;
    const i = itemPorUid(card.dataset.uid);
    const k = el.dataset.k;
    if (k === 'forma' || k === 'cat') { i[k] = el.value; mudou({ lista: true }); }
    else if (k === 'metodo') trocarMetodo(i, el.value);
    else if (k === 'addtempero' && el.value) { aplicarTempero(i.temperos, el.value, TEMPEROS[el.value].g); mudou({ lista: true }); }
});

$('gas-itens').addEventListener('click', (ev) => {
    const card = ev.target.closest('.gas-item');
    if (!card) return;
    const i = itemPorUid(card.dataset.uid);
    if (ev.target.dataset.tx != null) { i.temperos.splice(+ev.target.dataset.tx, 1); mudou({ lista: true }); return; }
    const acao = ev.target.closest('[data-acao]')?.dataset.acao;
    if (acao === 'remover') excluirItem(i);
    else if (acao === 'abrir') { i.aberto = !i.aberto; renderItens(); renderNumeros(); selecionar(i.uid); }
    else if (acao === 'ver') { i.visivel = !i.visivel; mudou({ lista: true }); }
    else if (acao === 'ficha') { selecionar(i.uid); fichaItem(i, ev.clientX - 340, ev.clientY); }
    else if (!ev.target.closest('input, select, button')) selecionar(i.uid);
});

// temperos do prato
function renderTemperosPrato() {
    $('gas-tprato').innerHTML = chipsTempero(estado.temperosPrato) + `<select data-k="addtempero" aria-label="Temperar o prato">${opcoesTempero()}</select>`;
    travarPainel();
}
$('gas-tprato').addEventListener('input', (ev) => { if (ev.target.dataset.tg != null) { estado.temperosPrato[+ev.target.dataset.tg].g = Math.max(0, num(ev.target.value)); mudou(); } });
$('gas-tprato').addEventListener('change', (ev) => {
    if (ev.target.dataset.k === 'addtempero' && ev.target.value) { aplicarTempero(estado.temperosPrato, ev.target.value, TEMPEROS[ev.target.value].g); mudou({ lista: true }); }
});
$('gas-tprato').addEventListener('click', (ev) => { if (ev.target.dataset.tx != null) { estado.temperosPrato.splice(+ev.target.dataset.tx, 1); mudou({ lista: true }); } });

// cabeçalho
$('gas-nome').addEventListener('input', (e) => { estado.nome = e.target.value; mudou({ cena3d: false }); });
$('gas-categoria').addEventListener('change', (e) => { estado.categoria = e.target.value; mudou({ cena3d: false }); });
$('gas-porcoes').addEventListener('input', (e) => { estado.porcoes = Math.max(1, Math.round(num(e.target.value, 1))); mudou(); });
$('gas-cmv').addEventListener('input', (e) => { estado.cmv = Math.min(90, Math.max(5, num(e.target.value, 30))); mudou({ cena3d: false }); });

// barra do palco
function renderFerramentas() {
    $('gas-ferramentas').innerHTML = (somenteLeitura ? '' : `<button class="lab-chip" type="button" data-f="rec">+ Recipiente ▾</button>
        <button class="lab-chip ${estado.encaixe ? 'ativo' : ''}" type="button" data-f="encaixe" title="Encaixar na grade de 10 cm">Encaixe</button>`)
        + '<button class="lab-chip" type="button" data-f="enquadrar" title="Enquadrar (F)">Enquadrar</button>';
}
$('gas-ferramentas').addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]')?.dataset.f;
    if (f === 'enquadrar') enquadrar();
    if (f === 'encaixe') { estado.encaixe = !estado.encaixe; renderFerramentas(); marcarAlterado(); }
    if (f === 'rec') {
        const r = e.target.getBoundingClientRect();
        abrirMenu(Object.entries(RECIPIENTES).map(([k, d]) => ({ rotulo: d.nome, acao: () => adicionarRecipiente(k) })), r.left, r.bottom + 4);
    }
});

/* ---------- números, ficha técnica, linha do tempo ---------- */

function htmlRotulo(c) {
    const n = nutrientes(c);
    return `<table>
        <caption>INFORMAÇÃO NUTRICIONAL</caption>
        <tr><td colspan="4" style="text-align:left">Porções por receita: ${estado.porcoes} · Porção: ${fmt(c.porcao)} g</td></tr>
        <tr><th></th><th>100 g</th><th>${fmt(c.porcao)} g</th><th>%VD*</th></tr>
        ${n.map((x) => `<tr><td>${x.rotulo.startsWith('  ') ? '&nbsp;&nbsp;' + esc(x.rotulo.trim()) : esc(x.rotulo)}</td><td>${fmt(x.cem, x.d)}</td><td>${fmt(x.porcao, x.d)}</td><td>${x.vd == null ? '' : fmt(x.vd) + '%'}</td></tr>`).join('')}
    </table>
    <div class="rodape-vd">*Percentual de valores diários fornecidos pela porção (base 2.000 kcal; IN 75/2020). Cálculo aproximado (TACO 4ª ed. / USDA FoodData Central), modelo da RDC 429/2020.</div>`;
}

function renderNumeros() {
    const c = calcular();
    c.linhas.forEach(({ i, custo }) => {
        const el = document.querySelector(`.gas-item[data-uid="${i.uid}"] [data-custo]`);
        if (el) el.textContent = real(custo);
    });
    $('gas-custos').innerHTML = `
        <span>Peso bruto total</span><span>${fmt(c.t.bruto)} g</span>
        <span>Peso líquido total</span><span>${fmt(c.t.liquido)} g</span>
        <span>Rendimento (pronto)</span><span>${fmt(c.t.pronto)} g</span>
        <span>Porções × porção</span><span>${estado.porcoes} × ${fmt(c.porcao)} g</span>
        <span>Custo total</span><span>${real(c.t.custo)}</span>
        <span>Custo por porção</span><span>${real(c.custoPorcao)}</span>
        <span>Markup (1 ÷ CMV)</span><span>${fmt(c.markup, 2)}×</span>
        <span class="destaque">Preço de venda sugerido</span><span class="destaque">${real(c.precoVenda)}</span>`;
    $('gas-rotulo').innerHTML = htmlRotulo(c);
    const al = alergenos();
    $('gas-alertas').innerHTML = alertas(c).map(([t, txt]) => `<li class="${t}">${esc(txt)}</li>`).join('')
        + (al.length ? `<li class="alerg">ALÉRGICOS: CONTÉM ${esc(al.map((x) => ALERGENOS[x]).join(', ').toUpperCase())}.</li>` : '<li class="ok">Nenhum alergênico principal identificado (confira rótulos dos produtos).</li>');
    const kcalPorcao = c.t.kcal / estado.porcoes;
    $('gas-resumo').innerHTML = `<span class="mono pequeno">1 porção</span><b>${fmt(c.porcao)} g · ${fmt(kcalPorcao)} kcal</b><span>${real(c.custoPorcao)} · ${fmt(c.t.sodio / estado.porcoes)} mg de sódio</span>`;
    renderTempo();
}

function corTecnica(t, pcc) {
    if (pcc) return '#ff5d73';
    const h = (hash(t) % 70) + 90;
    return `hsl(${h} 55% 52%)`;
}

function renderTempo() {
    const g = gerarEtapas();
    $('gas-tempo-total').innerHTML = `<span>Tempo somando tudo</span><span>${minutos(g.sequencial)}</span>
        <span>Com cocções em paralelo</span><span>${minutos(g.paralelo)}</span>
        <span>Pontos críticos (PCC)</span><span>${g.etapas.filter((e) => e.pcc).length}</span>`;
    const total = g.sequencial || 1;
    $('gas-tempo').innerHTML = g.etapas.map((e, k) =>
        `<span style="width:${(num(e.min) / total) * 100}%;background:${corTecnica(e.tecnica, e.pcc)}" title="${k + 1}. ${esc(e.tecnica)} · ${fmt(num(e.min))} min"></span>`).join('');
    $('gas-passos').innerHTML = g.etapas.map((e) => `<li class="${e.pcc ? 'pcc' : ''}"><b>${esc(e.tecnica)}</b> <span class="mono">${fmt(num(e.min))} min${e.temp !== '' && e.temp != null ? ' · ' + esc(String(e.temp)).replace(/^(\d+)$/, '$1 °C') : ''}</span>
        ${e.manual ? '<em>(etapa extra)</em>' : ''}<br>${esc(e.descricao)}${e.pcc && e.controle ? `<br><span class="gas-pcc-txt">PCC: ${esc(e.controle)}</span>` : ''}</li>`).join('');
}

function renderEtapas() {
    const ol = $('gas-etapas');
    ol.innerHTML = estado.etapas.map((e, k) => `
        <li class="gas-etapa ${e.pcc ? 'pcc' : ''}" data-k="${k}">
            <div class="gas-etapa-cab"><span class="esp">${esc(e.tecnica)}</span>
                <button class="gas-mini" type="button" data-acao="subir" title="Subir">↑</button>
                <button class="gas-mini" type="button" data-acao="descer" title="Descer">↓</button>
                <button class="gas-x" type="button" data-acao="remover" title="Remover etapa">×</button>
            </div>
            <textarea data-c="descricao" placeholder="Descreva a etapa">${esc(e.descricao)}</textarea>
            <div class="gas-etapa-grade">
                <label>Técnica<select data-c="tecnica">${[...new Set([...TECNICAS, e.tecnica])].map((t) => `<option ${t === e.tecnica ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
                <label>Temp. °C<input type="number" step="1" data-c="temp" value="${e.temp}"></label>
                <label>Tempo min<input type="number" step="1" min="0" data-c="min" value="${e.min}"></label>
            </div>
            <label class="gas-pcc"><input type="checkbox" data-c="pcc" ${e.pcc ? 'checked' : ''}> Ponto crítico de controle (APPCC)</label>
            ${e.pcc ? `<label>Limite crítico / monitoramento<input data-c="controle" value="${esc(e.controle)}" placeholder="ex.: centro ≥ 74 °C"></label>` : ''}
        </li>`).join('');
    travarPainel();
}

$('gas-etapas').addEventListener('input', (ev) => {
    const li = ev.target.closest('.gas-etapa');
    const c = ev.target.dataset.c;
    if (!li || !c) return;
    const e = estado.etapas[+li.dataset.k];
    if (c === 'pcc') { e.pcc = ev.target.checked; renderEtapas(); }
    else if (c === 'min') e.min = Math.max(0, num(ev.target.value));
    else if (c === 'temp') e.temp = ev.target.value === '' ? '' : num(ev.target.value);
    else { e[c] = ev.target.value; if (c === 'tecnica') li.querySelector('.esp').textContent = e.tecnica; }
    marcarAlterado();
    renderTempo();
});
$('gas-etapas').addEventListener('click', (ev) => {
    const acao = ev.target.closest('[data-acao]')?.dataset.acao;
    const li = ev.target.closest('.gas-etapa');
    if (!acao || !li) return;
    const k = +li.dataset.k;
    const l = estado.etapas;
    if (acao === 'remover') l.splice(k, 1);
    if (acao === 'subir' && k > 0) [l[k - 1], l[k]] = [l[k], l[k - 1]];
    if (acao === 'descer' && k < l.length - 1) [l[k + 1], l[k]] = [l[k], l[k + 1]];
    renderEtapas(); marcarAlterado(); renderTempo();
});
$('gas-add-etapa').addEventListener('click', () => {
    estado.etapas.push({ descricao: '', tecnica: 'Pré-preparo', temp: '', min: 10, pcc: false, controle: '' });
    renderEtapas(); marcarAlterado(); renderTempo();
    const t = document.querySelectorAll('.gas-etapa textarea');
    t[t.length - 1]?.focus();
});

/* ---------- exportar ---------- */

function htmlFicha() {
    const c = calcular();
    const g = gerarEtapas();
    const titulo = estado.nome || nomeProjeto();
    const al = alergenos();
    const linhas = c.linhas.map(({ i, liquido, pronto, custo }) => `<tr><td>${esc(i.nome)}<br><small>${esc(CORTES[i.forma].nome)} · ${esc(METODOS[i.metodo].nome)}${i.temperos.length ? ' · ' + esc(temperoTexto(i.temperos)) : ''}</small></td><td>${fmt(i.bruto)}</td><td>${fmt(i.fc, 2)}</td><td>${fmt(liquido)}</td><td>${fmt(i.coccao, 2)}</td><td>${fmt(pronto)}</td><td>${fmt(i.preco, 2)}</td><td>${fmt(custo, 2)}</td></tr>`).join('')
        + estado.temperosPrato.map((t) => `<tr><td>${esc(TEMPEROS[t.id].nome)} <small>(finalização)</small></td><td>${fmt(t.g, 1)}</td><td>1,00</td><td>${fmt(t.g, 1)}</td><td></td><td></td><td>${fmt(POR_ID[TEMPEROS[t.id].ref]?.preco || 0, 2)}</td><td>${fmt(nutrTempero(t).custo, 2)}</td></tr>`).join('');
    const etapas = g.etapas.map((e) => `<li><strong>${esc(e.tecnica)}</strong> · ${fmt(num(e.min))} min${e.temp !== '' && e.temp != null ? ' · ' + esc(String(e.temp)) + (/^\d+$/.test(String(e.temp)) ? ' °C' : '') : ''}${e.pcc ? ` <span class="pcc">PCC${e.controle ? ': ' + esc(e.controle) : ''}</span>` : ''}<br>${esc(e.descricao)}</li>`).join('');
    const avisos = alertas(c).map(([, t]) => `<li>${esc(t)}</li>`).join('');
    return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ficha técnica · ${esc(titulo)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font: 11pt/1.45 Georgia, 'Times New Roman', serif; color: #111; background: #fff; margin: 0; }
  header { border-bottom: 2px solid #111; padding-bottom: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end; }
  h1 { font-size: 20pt; margin: 0; } h2 { font-size: 12pt; margin: 16px 0 6px; text-transform: uppercase; letter-spacing: .05em; }
  .meta { font: 9pt Arial, sans-serif; color: #444; }
  table { width: 100%; border-collapse: collapse; font: 9pt Arial, sans-serif; }
  th, td { border: 1px solid #999; padding: 3px 5px; text-align: right; vertical-align: top; }
  th:first-child, td:first-child { text-align: left; } th { background: #eee; } small { color: #555; }
  .grade { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  .rot { border: 2px solid #111; padding: 6px; font: 9pt Arial, sans-serif; }
  .rot table th, .rot table td { border: 0; border-bottom: 1px solid #111; }
  .rot caption { font-weight: 700; text-align: left; border-bottom: 3px solid #111; }
  .rodape-vd { font-size: 7.5pt; margin-top: 4px; }
  ol, ul { padding-left: 20px; font: 10pt Arial, sans-serif; } li { margin-bottom: 5px; }
  .pcc { color: #b00020; font-weight: 700; } .alerg { font: 700 10pt Arial, sans-serif; }
  footer { margin-top: 18px; font: 8pt Arial, sans-serif; color: #555; border-top: 1px solid #ccc; padding-top: 6px; }
</style></head><body>
<header><div><div class="meta">FICHA TÉCNICA DE PREPARAÇÃO</div><h1>${esc(titulo)}</h1></div>
<div class="meta">${esc(estado.categoria)} · ${estado.porcoes} porções de ${fmt(c.porcao)} g<br>Tempo: ${minutos(g.paralelo)} (${minutos(g.sequencial)} somando tudo)<br>Emitida em ${new Date().toLocaleDateString('pt-BR')}</div></header>
<h2>Ingredientes</h2>
<table><thead><tr><th>Ingrediente</th><th>PB (g)</th><th>FC</th><th>PL (g)</th><th>Cocção</th><th>Pronto (g)</th><th>R$/kg*</th><th>Custo (R$)</th></tr></thead>
<tbody>${linhas}</tbody>
<tfoot><tr><th>Total</th><th>${fmt(c.t.bruto)}</th><th></th><th>${fmt(c.t.liquido)}</th><th></th><th>${fmt(c.t.pronto)}</th><th></th><th>${fmt(c.t.custo, 2)}</th></tr></tfoot></table>
<p class="meta">*Preços médios estimados. Custo inclui temperos${c.t.oleo ? ` e ${fmt(c.t.oleo, 1)} g de óleo absorvido` : ''}.</p>
<div class="grade">
  <div><h2>Custos</h2><table>
    <tr><td>Rendimento</td><td>${fmt(c.t.pronto)} g</td></tr>
    <tr><td>Custo por porção</td><td>${real(c.custoPorcao)}</td></tr>
    <tr><td>CMV alvo</td><td>${fmt(estado.cmv)}%</td></tr>
    <tr><td>Markup</td><td>${fmt(c.markup, 2)}×</td></tr>
    <tr><td><strong>Preço de venda sugerido</strong></td><td><strong>${real(c.precoVenda)}</strong></td></tr></table>
    <h2>Avisos</h2><ul>${avisos || '<li>—</li>'}</ul>
    <p class="alerg">${al.length ? 'ALÉRGICOS: CONTÉM ' + esc(al.map((x) => ALERGENOS[x]).join(', ').toUpperCase()) + '.' : ''}</p></div>
  <div><h2>Rotulagem nutricional</h2><div class="rot">${htmlRotulo(c)}</div></div>
</div>
<h2>Modo de preparo</h2><ol>${etapas}</ol>
<footer>PB = peso bruto · FC = fator de correção · PL = peso líquido · PCC = ponto crítico de controle. Composição aproximada: Tabela Brasileira de Composição de Alimentos (TACO, 4ª ed., NEPA/Unicamp) e USDA FoodData Central. Referências de técnica: Ornellas, Técnica Dietética; Philippi, Nutrição e Técnica Dietética; McGee, Comida & Cozinha; RDC 216/2004 e RDC 429/2020 (ANVISA). Gerado no Artifice.</footer>
</body></html>`;
}

function nomeArquivo() {
    return (estado.nome || nomeProjeto()).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'ficha';
}

$('gas-imprimir').addEventListener('click', () => {
    const quadro = document.createElement('iframe');
    quadro.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(quadro);
    const doc = quadro.contentDocument;
    doc.open(); doc.write(htmlFicha()); doc.close();
    setTimeout(() => {
        quadro.contentWindow.focus();
        quadro.contentWindow.print();
        setTimeout(() => quadro.remove(), 1500);
    }, 250);
});

$('gas-csv').addEventListener('click', () => {
    const c = calcular();
    const n = (v, d = 1) => (Number.isFinite(v) ? v : 0).toFixed(d).replace('.', ',');
    const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const linhas = [['Ingrediente', 'Categoria', 'Corte', 'Método', 'Temperos', 'Peso bruto (g)', 'FC', 'Peso líquido (g)', 'Fator de cocção', 'Pronto (g)', 'R$/kg', 'Custo (R$)', 'kcal', 'Carboidratos (g)', 'Proteínas (g)', 'Gorduras (g)', 'Saturadas (g)', 'Fibras (g)', 'Sódio (mg)', 'Fonte'].map(q).join(';')];
    for (const { i, liquido, pronto, custo, n: nu } of c.linhas) {
        linhas.push([q(i.nome), q(CATEGORIAS[i.cat]?.nome || ''), q(CORTES[i.forma].nome), q(METODOS[i.metodo].nome), q(i.temperos.length ? temperoTexto(i.temperos) : ''),
            n(i.bruto, 0), n(i.fc, 2), n(liquido, 0), n(i.coccao, 2), n(pronto, 0), n(i.preco, 2), n(custo, 2),
            n(nu.kcal, 0), n(nu.carb), n(nu.prot), n(nu.lip), n(nu.sat), n(nu.fibra), n(nu.sodio, 0), q(POR_ID[i.ref]?.fonte || 'próprio')].join(';'));
    }
    for (const t of estado.temperosPrato) {
        const r = nutrTempero(t);
        linhas.push([q(TEMPEROS[t.id].nome + ' (finalização)'), q('Temperos'), '', '', '', n(t.g), '1,00', n(t.g), '1,00', n(t.g), n(POR_ID[TEMPEROS[t.id].ref]?.preco || 0, 2), n(r.custo, 2),
            n(r.n.kcal, 0), n(r.n.carb), n(r.n.prot), n(r.n.lip), n(r.n.sat), n(r.n.fibra), n(r.n.sodio, 0), q(POR_ID[TEMPEROS[t.id].ref]?.fonte || '')].join(';'));
    }
    linhas.push('');
    linhas.push([q('TOTAL'), '', '', '', '', n(c.t.bruto, 0), '', n(c.t.liquido, 0), '', n(c.t.pronto, 0), '', n(c.t.custo, 2), n(c.t.kcal, 0), n(c.t.carb), n(c.t.prot), n(c.t.lip), n(c.t.sat), n(c.t.fibra), n(c.t.sodio, 0)].join(';'));
    linhas.push('');
    linhas.push([q('Nutriente'), q('por 100 g'), q(`por porção (${n(c.porcao, 0)} g)`), q('%VD')].join(';'));
    for (const x of nutrientes(c)) linhas.push([q(x.rotulo.trim()), n(x.cem, x.d), n(x.porcao, x.d), x.vd == null ? '' : n(x.vd, 0)].join(';'));
    linhas.push('');
    linhas.push([q('Porções'), estado.porcoes, q('Custo por porção'), n(c.custoPorcao, 2), q('Preço sugerido'), n(c.precoVenda, 2)].join(';'));
    baixar(nomeArquivo() + '.csv', '﻿' + linhas.join('\r\n'), 'text/csv;charset=utf-8');
});

$('gas-json').addEventListener('click', () => baixar(nomeArquivo() + '.json', JSON.stringify(dados(), null, 2), 'application/json'));

/* ======================= ciclo ======================= */

function travarPainel() {
    if (!somenteLeitura) return;
    document.querySelectorAll('#painel input, #painel select, #painel textarea, #painel [data-acao="remover"], #painel #gas-add-etapa, #painel #gas-proprio, #painel [data-tx]')
        .forEach((el) => { el.disabled = true; });
}

function renderTudo() {
    $('gas-nome').value = estado.nome;
    $('gas-categoria').value = estado.categoria;
    $('gas-porcoes').value = estado.porcoes;
    $('gas-cmv').value = estado.cmv;
    renderFerramentas();
    renderItens();
    renderTemperosPrato();
    renderEtapas();
    renderNumeros();
    montarRecipientes();
    montarComidas();
    travarPainel();
}

if (somenteLeitura) document.body.classList.add('gas-leitura');
renderCategorias();
renderBanco();

/* modo preencher: nomear ingredientes, técnica e etapas (não altera o projeto) */
preencher = instalarPreencher({
    comidas, camera, controles, renderer, palco, fecharFicha,
    estado: () => estado,
    definirEstado: (e) => { estado = e; selecionado = null; recSelecionado = null; },
    exemplo: () => ({ ...estadoExemplo(), porcoes: estado.porcoes }),
    remontar: () => { montarRecipientes(); montarComidas(); },
    destacar: () => destacar(),
});
$('gas-preencher').addEventListener('click', () => preencher.iniciar());

iniciarLab({
    obterDados: () => dados(),
    aplicarDados: (d) => { preencher.sair(); estado = normalizar(d); selecionado = null; recSelecionado = null; fecharFicha(); renderTudo(); enquadrar(); },
    limpar: () => { preencher.sair(); estado = estadoVazio(); selecionado = null; recSelecionado = null; fecharFicha(); renderTudo(); },
});

renderTudo();
