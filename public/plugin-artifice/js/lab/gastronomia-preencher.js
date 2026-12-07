/*
 * Gastronomia — modo preencher: com o prato na cena, a pessoa escreve o nome do INGREDIENTE realçado
 * (sinônimos regionais valem), a TÉCNICA de preparo aplicada a ele e dados das ETAPAS (temperatura interna segura,
 * o que vem antes da cocção). Se o prato estiver vazio, monta um prato de exemplo temporário.
 * Nada é salvo: realce, câmera e prato voltam ao estado anterior ao sair.
 *
 * instalarPreencher(ctx) → { iniciar, ativo, clicar(ev), soltar(ev), salvoDuranteExemplo() }
 */
import * as THREE from 'three';
import { modoPreencher, aviso } from 'lab-comum';
import { METODOS } from './gastronomia-preparo.js';
import { CATEGORIAS } from './gastronomia-alimentos.js';

/* sinônimos regionais e nomes populares, pelo id do banco de alimentos */
const SINONIMOS = {
    mandioca: ['aipim', 'macaxeira', 'mandioca de mesa'],
    abobora: ['jerimum', 'abóbora japonesa', 'cabotiá', 'kabocha'],
    mandioquinha: ['batata-baroa', 'batata-salsa', 'mandioquinha'],
    charque: ['carne-seca', 'carne seca', 'jabá', 'charque'],
    inhame: ['cará'], cara: ['inhame'],
    'pao-frances': ['pão de sal', 'cacetinho', 'pão careca', 'carioquinha', 'pão francês'],
    salsa: ['salsinha', 'salsa', 'cheiro-verde'],
    cebolinha: ['cebolinha verde', 'cheiro-verde'],
    curcuma: ['açafrão', 'açafrão-da-terra', 'cúrcuma'],
    fradinho: ['feijão de corda', 'feijão macassar', 'feijão-fradinho'],
    polvilho: ['goma', 'fécula de mandioca', 'tapioca'],
    amido: ['maisena', 'amido de milho'],
    mussarela: ['muçarela', 'mozarela', 'mozzarella'],
    minas: ['queijo branco', 'queijo minas'],
    mirtilo: ['blueberry'],
    'castanha-para': ['castanha-do-brasil', 'castanha do pará'],
    caju: ['castanha de caju'],
    dende: ['dendê', 'azeite de dendê'],
    moida: ['carne moída', 'patinho moído'],
    peito: ['peito de frango', 'filé de frango', 'frango'],
    coxa: ['coxa de frango', 'frango'], sobrecoxa: ['sobrecoxa de frango', 'frango'], asa: ['asa de frango', 'frango'],
    'frango-inteiro': ['frango', 'galinha'],
    'feijao-carioca': ['feijão', 'feijão carioquinha'], 'feijao-preto': ['feijão', 'feijão preto'], 'feijao-branco': ['feijão'],
    arroz: ['arroz', 'arroz branco'], integral: ['arroz integral'], parboilizado: ['arroz parboilizado'],
    espaguete: ['macarrão', 'espaguete', 'massa'], 'massa-ovos': ['macarrão', 'massa'], 'integral-massa': ['macarrão integral'],
    alface: ['alface'], americana: ['alface'],
    'oleo-soja': ['óleo', 'óleo de soja'], canola: ['óleo', 'óleo de canola'],
    batata: ['batata', 'batata inglesa'], tomate: ['tomate'],
    maca: ['maçã'], banana: ['banana'], nanica: ['banana', 'banana-d’água'],
    camarao: ['camarão'], tilapia: ['tilápia', 'peixe'], merluza: ['merluza', 'peixe'], pescada: ['pescada', 'peixe'],
    acucar: ['açúcar'], condensado: ['leite condensado'], creme: ['creme de leite'], chantilly: ['creme de leite fresco', 'nata'],
    'pimentao-verde': ['pimentão'], 'pimentao-vermelho': ['pimentão'],
    'milho-lata': ['milho', 'milho verde'], 'ervilha-lata': ['ervilha'],
    'pimenta-reino': ['pimenta-do-reino', 'pimenta'], 'calabresa-flocos': ['pimenta calabresa'],
    toscana: ['linguiça', 'linguiça toscana'], bacon: ['toucinho defumado', 'bacon'],
};
const GENERICOS = ['carne', 'farinha', 'molho', 'óleo', 'oleo', 'leite', 'suco', 'pão', 'pao', 'doce', 'massa', 'peixe', 'queijo', 'porco', 'frango', 'água', 'agua', 'creme', 'caldo', 'vinho', 'sal'];
const PARENTESE_RUIM = /^(cru|crua|crus|fresc|dren|moíd|moid|sec|polpa|caixinha|em |folha|infus|\d|sêmola|semola|com |sem |congel|blueberry$)/i;

/** Nomes aceitos de um ingrediente: nome oficial (sem parênteses), partes do nome, sinônimos regionais. */
export function nomesIngrediente(i) {
    const nome = String(i.nome || '');
    const limpo = nome.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    const r = [limpo];
    for (const p of limpo.split(',').map((s) => s.trim())) if (p && p !== limpo) r.push(p);
    for (const m of nome.matchAll(/\(([^)]*)\)/g)) for (const p of m[1].split(',').map((s) => s.trim())) if (p && !PARENTESE_RUIM.test(p)) r.push(p);
    const primeira = limpo.split(/[ ,]/)[0];
    if (primeira.length >= 4 && !GENERICOS.includes(primeira.toLowerCase())) r.push(primeira);
    r.push(...(SINONIMOS[i.ref] || []));
    const vistos = new Set();
    return r.filter((s) => { const k = s && s.toLowerCase(); if (!k || vistos.has(k)) return false; vistos.add(k); return true; });
}

/* nomes aceitos de cada método de preparo */
const TECNICA = {
    cru: ['Cru', 'in natura', 'sem cocção', 'nenhuma'],
    cozido: ['Cozido em água', 'cozido', 'fervido', 'cozimento', 'cocção úmida', 'cozinhar'],
    vapor: ['A vapor', 'vapor', 'cozido no vapor', 'cozido a vapor'],
    branqueado: ['Branqueado', 'branqueamento', 'branquear'],
    refogado: ['Refogado', 'refogar'],
    salteado: ['Salteado', 'saltear', 'sauté', 'sautê'],
    grelhado: ['Grelhado', 'grelhar', 'na chapa', 'chapa', 'grelha'],
    assado: ['Assado no forno', 'assado', 'forno', 'assar'],
    frito: ['Frito por imersão', 'frito', 'fritura', 'fritar', 'fritura por imersão'],
    milanesa: ['À milanesa', 'milanesa', 'empanado', 'empanado e frito'],
    braseado: ['Braseado', 'brasear', 'braseamento'],
    sousvide: ['Sous-vide', 'sous vide', 'a vácuo', 'cocção a vácuo'],
    confitado: ['Confitado', 'confit', 'confitar'],
    defumado: ['Defumado', 'defumação', 'defumar'],
    marinado: ['Marinado', 'marinada', 'marinar'],
};
/* temperatura interna segura (°C) por categoria, no centro da peça (USDA FSIS / RDC 216) */
function tempSegura(i) {
    if (i.cat === 'aves') return { t: 74, txt: 'Aves: 74 °C na parte mais grossa (sem encostar no osso).' };
    if (i.cat === 'carnes') return /moíd/i.test(i.nome) || i.ref === 'moida' || i.forma === 'picado'
        ? { t: 71, txt: 'Carne moída: 71 °C no centro — a moagem leva a contaminação da superfície para dentro.' }
        : { t: 63, txt: 'Cortes inteiros bovinos e suínos: 63 °C no centro e 3 min de descanso.' };
    if (i.cat === 'peixes') return { t: 63, txt: 'Peixes: 63 °C no centro, quando a carne fica opaca e lasca.' };
    if (i.cat === 'ovos' && /ovo|gema|clara|codorna/i.test(i.nome)) return { t: 70, txt: 'Ovos: gema e clara firmes (≥ 70 °C) para grupos de risco.' };
    return null;
}
/* a etapa que vem ANTES da cocção, por categoria (pré-preparo) */
function etapaAntes(i) {
    const cat = i.cat;
    if (cat === 'hortalicas' || cat === 'frutas' || cat === 'ervas') return {
        nome: ['Higienização', 'higienizar', 'sanitização', 'desinfecção', 'lavar e desinfetar', 'molho em solução clorada', 'solução clorada'],
        pergunta: 'Antes de cortar ou consumir este ingrediente, que etapa do pré-preparo é obrigatória?',
        campos: [{ rotulo: 'Tempo de molho na solução clorada (≈200 ppm)', aceitos: [15], unidade: 'min', tolerancia: 0.34 }],
        explicacao: 'Higienização: lavar em água corrente, deixar 15 min (10–15) em solução clorada de ~200 ppm e enxaguar em água potável (RDC 216/2004).',
    };
    if (cat === 'leguminosas') return {
        nome: ['Remolho', 'demolho', 'deixar de molho', 'molho', 'hidratação', 'remolhar'],
        pergunta: 'Depois de catar e lavar, que etapa vem antes de cozinhar esta leguminosa?',
        campos: [{ rotulo: 'Tempo de molho', aceitos: [10], unidade: 'h', tolerancia: 0.25 }],
        explicacao: 'Remolho de 8–12 h em água fria (trocando a água): encurta a cocção e reduz parte dos oligossacarídeos que dão gases.',
    };
    if (cat === 'graos' && /arroz/i.test(i.nome)) return {
        nome: ['Lavar', 'lavagem', 'catar e lavar', 'catação', 'enxaguar'],
        pergunta: 'Que etapa de pré-preparo vem antes de cozinhar o arroz?',
        campos: [{ rotulo: 'Partes de água para 1 de arroz branco', aceitos: [2], tolerancia: 0.1 }],
        explicacao: 'Catar e lavar até a água sair quase limpa (tira o amido solto). Referência: 1 de arroz para 2 de água, ~18 min tampado.',
    };
    if (cat === 'carnes' || cat === 'aves' || cat === 'peixes') return {
        nome: ['Descongelar na geladeira', 'descongelamento', 'descongelar', 'descongelamento refrigerado'],
        pergunta: 'Se esta proteína estiver congelada, que etapa vem antes do pré-preparo e onde ela deve acontecer?',
        campos: [{ rotulo: 'Temperatura máxima da geladeira', aceitos: [5], unidade: '°C', tolerancia: 0.2 }],
        explicacao: 'Descongelar sob refrigeração (até 5 °C), nunca na bancada; depois aparar e secar a superfície antes de selar.',
    };
    if (cat === 'tuberculos') return {
        nome: ['Escovar e lavar', 'lavar', 'escovar', 'higienizar', 'descascar', 'lavagem'],
        pergunta: 'Que etapa de pré-preparo vem antes de cortar e cozinhar este tubérculo?',
        campos: [],
        explicacao: 'Escovar e lavar bem (cresce na terra), descascar e deixar em água fria até cozinhar para não escurecer.',
    };
    return null;
}

export function instalarPreencher(ctx) {
    const { comidas, camera, controles, renderer, palco } = ctx;
    const ray = new THREE.Raycaster(), ponteiro = new THREE.Vector2();
    const marca = document.createElement('div');
    marca.className = 'lab-rotulo3d gas-pr-marca';
    marca.textContent = '?';
    marca.hidden = true;
    palco.appendChild(marca);
    let ligado = false, guardado = null, exemplo = null, extras = [], pendente = null, realcado = null;

    const visiveis = () => ctx.estado().itens.filter((i) => i.visivel);
    const nomeCurto = (i) => nomesIngrediente(i)[0];

    function alvoIngrediente(i) {
        const campos = [{ rotulo: 'Técnica de preparo aplicada', aceitos: TECNICA[i.metodo] || [METODOS[i.metodo]?.nome || 'cru'] }];
        const ts = i.metodo !== 'cru' ? tempSegura(i) : null;
        if (ts) campos.push({ rotulo: 'Temperatura interna segura no centro', aceitos: [ts.t], unidade: '°C', tolerancia: 0.03 });
        const m = METODOS[i.metodo] || METODOS.cru;
        return {
            id: 'i:' + i.uid, tipo: 'ingrediente', uid: i.uid,
            nome: nomesIngrediente(i), pergunta: 'Que ingrediente é este? Escreva também a técnica aplicada a ele.',
            campos,
            explicacao: `${m.nome} (${m.temp}): ${m.efeito.split('. ')[0]}.${ts ? ' ' + ts.txt : ''}`,
        };
    }
    function alvoEtapa(i) {
        const e = etapaAntes(i);
        if (!e) return null;
        return { id: 'e:' + i.uid, tipo: 'etapa', uid: i.uid, nome: e.nome, pergunta: `${e.pergunta} (${nomeCurto(i)})`, campos: e.campos, explicacao: e.explicacao };
    }

    function banco() {
        const r = [];
        for (const i of visiveis()) {
            r.push(alvoIngrediente(i));
            const e = alvoEtapa(i);
            if (e && Math.random() < 0.6) r.push(e);
        }
        return r;
    }

    function grupoDe(uid) { return comidas.children.find((g) => g.userData.uid === uid); }
    function tirarRealce() {
        if (realcado) { ctx.destacar(); realcado = null; }
        marca.hidden = true;
    }
    function posicionarMarca() {
        const g = realcado && grupoDe(realcado);
        if (!g) { marca.hidden = true; return; }
        const box = new THREE.Box3().setFromObject(g);
        const topo = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2).project(camera);
        const r = renderer.domElement.getBoundingClientRect();
        marca.style.left = ((topo.x + 1) / 2) * r.width + 'px';
        marca.style.top = ((1 - topo.y) / 2) * r.height + 'px';
        marca.hidden = false;
    }
    function realcar(uid) {
        tirarRealce();
        const g = grupoDe(uid);
        if (!g) return;
        realcado = uid;
        g.traverse((o) => {
            if (o.material && 'emissive' in o.material) { o.material.emissive.set('#4de2c5'); o.material.emissiveIntensity = 0.55; }
        });
        posicionarMarca(); // a câmera fica onde está (o prato inteiro à vista); a marca "?" aponta o alimento
    }

    function entrar() {
        if (ligado) return;
        ligado = true;
        guardado = { pos: camera.position.clone(), alvo: controles.target.clone() };
        ctx.fecharFicha();
    }
    function sair() {
        tirarRealce();
        extras = [];
        if (!ligado) return;
        ligado = false;
        if (exemplo) { ctx.definirEstado(exemplo); exemplo = null; ctx.remontar(); }
        if (guardado) { camera.position.copy(guardado.pos); controles.target.copy(guardado.alvo); controles.update(); }
        guardado = null;
    }

    const pr = modoPreencher({
        titulo: 'Preencher · gastronomia',
        quantas: 10,
        alvos: () => [...banco(), ...extras],
        destacar: (a) => { entrar(); realcar(a.uid); },
        limpar: sair,
    });

    function iniciar() {
        if (!pr.ativo() && !visiveis().length) {
            // prato vazio: um prato de exemplo só durante a rodada
            exemplo = ctx.estado();
            ctx.definirEstado(ctx.exemplo());
            ctx.remontar();
            aviso('O prato está vazio: montei um prato de exemplo só para esta rodada.');
        }
        pr.iniciar();
        if (!pr.ativo() && exemplo) { ctx.definirEstado(exemplo); exemplo = null; ctx.remontar(); }
    }

    // a marca "?" acompanha a câmera
    (function seguir() { if (realcado) posicionarMarca(); requestAnimationFrame(seguir); })();

    return {
        iniciar,
        ativo: () => pr.ativo(),
        sair: () => pr.sair(),
        /** botão direito num ingrediente durante a rodada */
        perguntarItem(i) {
            if (!pr.ativo() || !i) return;
            const a = alvoIngrediente(i);
            if (!extras.some((x) => x.id === a.id)) extras.push(a);
            pr.perguntar(a.id);
        },
        /** o projeto verdadeiro enquanto o prato de exemplo temporário está na cena (para salvar sem ele) */
        projetoReal: () => exemplo,
        clicar(ev) {
            if (!pr.ativo() || ev.button !== 0 || ev.shiftKey) return false;
            pendente = { x: ev.clientX, y: ev.clientY };
            return false; // deixa a câmera girar; a pergunta sai no soltar
        },
        soltar(ev) {
            const p = pendente;
            pendente = null;
            if (!p || !pr.ativo() || Math.hypot(ev.clientX - p.x, ev.clientY - p.y) > 6) return pr.ativo();
            const r = renderer.domElement.getBoundingClientRect();
            ponteiro.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
            ray.setFromCamera(ponteiro, camera);
            const hit = ray.intersectObjects(comidas.children, true)[0];
            const i = hit && visiveis().find((x) => x.uid === hit.object.userData.uid);
            if (!i) return true;
            const a = alvoIngrediente(i);
            if (!extras.some((x) => x.id === a.id)) extras.push(a);
            pr.perguntar(a.id);
            return true;
        },
    };
}
