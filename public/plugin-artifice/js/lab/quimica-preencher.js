/*
 * Engenharia química — modo preencher: a pessoa nomeia a VIDRARIA realçada e a SUBSTÂNCIA que está nela
 * (nome ou fórmula: "NaCl" ~ "cloreto de sódio"), com dados: massa molar (tolerância 1%) e pH da solução (± 0,2).
 * Os rótulos dos frascos somem durante a rodada; nada da mesa muda nem é salvo.
 *
 * instalarPreencher(ctx) → { iniciar, ativo, sair, clicar(e), soltar(e), perguntarRec(rec, tipo) }
 */
import * as THREE from 'three';
import { modoPreencher } from 'lab-comum';

const NOMES_VIDRARIA = {
    bequer: ['Béquer', 'bécher', 'becker', 'copo de béquer'],
    erlenmeyer: ['Erlenmeyer', 'frasco de Erlenmeyer', 'erlen'],
    balao: ['Balão volumétrico', 'balão de fundo chato volumétrico', 'balão aferido'],
    proveta: ['Proveta', 'cilindro graduado', 'proveta graduada'],
    tubo: ['Tubo de ensaio', 'tubo'],
    bureta: ['Bureta'],
    frasco: ['Frasco de reagente', 'frasco', 'frasco reagente'],
};
const USO = {
    bequer: 'Béquer: dissolver, aquecer e misturar; a graduação é só aproximada.',
    erlenmeyer: 'Erlenmeyer: titulações e misturas agitadas — o gargalo estreito evita respingos.',
    balao: 'Balão volumétrico: prepara soluções de volume exato (uma marca de aferição só).',
    proveta: 'Proveta: mede volumes com precisão moderada (melhor que o béquer, pior que a pipeta).',
    tubo: 'Tubo de ensaio: reações em pequena escala e testes qualitativos.',
    bureta: 'Bureta: libera volumes precisos e variáveis — a vidraria da titulação.',
    frasco: 'Frasco de reagente: guarda soluções e reagentes, com tampa e rótulo.',
};
/* nomes populares que também valem */
const POPULARES = {
    HCl: ['ácido clorídrico', 'ácido muriático'], NaOH: ['soda cáustica'], H2O: ['água', 'água destilada'],
    NaCl: ['sal de cozinha', 'sal'], NaHCO3: ['bicarbonato de sódio', 'bicarbonato'], 'Ca(OH)2': ['cal hidratada', 'água de cal'],
    CaCO3: ['calcário', 'mármore'], CH3COOH: ['ácido acético', 'ácido etanoico'], C2H5OH: ['álcool etílico', 'etanol', 'álcool'],
    H2SO4: ['ácido sulfúrico'], NH3: ['amônia', 'amoníaco'], 'CuSO4.5H2O': ['sulfato de cobre', 'CuSO4'], CuSO4: ['sulfato de cobre'],
    AgNO3: ['nitrato de prata'], Na2CO3: ['barrilha', 'carbonato de sódio'],
};

export function instalarPreencher(ctx) {
    const { cena, camera, renderer, palco, objetos, VIDRARIAS, analisar, especie, compor, IONS, massaMolar } = ctx;
    const anelMat = new THREE.MeshBasicMaterial({ color: 0x4de2c5, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false });
    const marca = document.createElement('div');
    marca.className = 'qmc-pr-marca';
    marca.textContent = '?';
    marca.hidden = true;
    palco.appendChild(marca);
    let anel = null, alvoRec = null, ligado = false, extras = [], pendente = null, atual = null;
    const vtmp = new THREE.Vector3();

    const recs = () => ctx.recs();

    /** Substância principal do recipiente: cátion + ânion dominantes viram o composto; senão a espécie molecular mais abundante. */
    function substanciaDe(rec) {
        const an = rec._an || analisar(rec.itens, rec.T);
        const esp = an.especies.filter((e) => e.n > 1e-9 && especie(e.k).tipo !== 'indicador');
        if (!esp.length) return null;
        const cat = esp.filter((e) => IONS[e.k]?.z > 0).sort((a, b) => b.n - a.n);
        const ani = esp.filter((e) => IONS[e.k]?.z < 0).sort((a, b) => b.n - a.n);
        const c = cat.find((e) => e.k !== 'H^+') || cat[0];
        const a = ani.find((e) => e.k !== 'OH^-') || ani[0];
        let id = null;
        const molec = esp.filter((e) => !IONS[e.k] && e.k !== 'H2O').sort((x, y) => y.n - x.n)[0];
        const nIons = (c?.n || 0) + (a?.n || 0);
        if (c && a && (!molec || nIons >= molec.n)) id = compor(c.k, a.k);
        else if (molec) id = molec.k;
        else if (esp.some((e) => e.k === 'H2O')) id = 'H2O';
        if (!id) return null;
        const s = especie(id);
        const f = s.f || id;
        const nomes = [s.nome];
        for (const m of String(s.nome).matchAll(/\(([^)]*)\)/g)) nomes.push(m[1].replace(/ em água$/, ''));
        nomes.push(String(s.nome).replace(/\s*\(.*?\)\s*/g, ' ').trim());
        if (s.iupac) nomes.push(s.iupac.replace(/\s*\(.*?\)\s*/g, ' ').trim());
        nomes.push(f, id, ...(POPULARES[id] || []));
        const vistos = new Set();
        return {
            id, f, nome: s.nome, pH: an.pH ? an.pH.pH : null, M: massaMolar(f),
            nomes: nomes.filter((n) => { const k = String(n || '').toLowerCase(); if (!k || vistos.has(k)) return false; vistos.add(k); return true; }),
        };
    }

    function alvoVidraria(rec) {
        return {
            id: 'v:' + rec.id, rec, tipo: 'vidraria',
            nome: NOMES_VIDRARIA[rec.tipo] || [VIDRARIAS[rec.tipo].nome],
            pergunta: 'Que vidraria é esta?',
            campos: [],
            explicacao: USO[rec.tipo] || '',
        };
    }
    function alvoSubstancia(rec) {
        const s = substanciaDe(rec);
        if (!s) return null;
        const campos = [];
        if (s.M > 0) campos.push({ rotulo: 'Massa molar', aceitos: [Math.round(s.M * 100) / 100], unidade: 'g/mol', tolerancia: 0.01 });
        if (s.pH != null) campos.push({ rotulo: 'pH da solução', aceitos: [Math.round(s.pH * 100) / 100], tolerancia: 0.2 / (Math.abs(s.pH) || 1) });
        return {
            id: 's:' + rec.id, rec, tipo: 'substancia',
            nome: s.nomes,
            pergunta: 'Que substância está neste recipiente? (nome ou fórmula)',
            dica: s.pH != null ? 'pH com tolerância de ±0,2' : '',
            campos,
            explicacao: `${s.nome} (${s.f}): M = ${String(Math.round(s.M * 100) / 100).replace('.', ',')} g/mol${s.pH != null ? `; pH ${s.pH.toFixed(2).replace('.', ',')} (pH = −log[H₃O⁺])` : ''}.`,
        };
    }
    function banco() {
        const r = [];
        for (const rec of recs()) {
            r.push(alvoVidraria(rec));
            const s = alvoSubstancia(rec);
            if (s) r.push(s);
        }
        return r;
    }

    function tirarRealce() {
        if (anel) { anel.parent?.remove(anel); anel.geometry.dispose(); anel = null; }
        alvoRec = null;
        marca.hidden = true;
    }
    function realcar(rec) {
        tirarRealce();
        const o = objetos.get(rec.id);
        if (!o) return;
        const raio = Math.max(2.4, VIDRARIAS[rec.tipo].perfil[0][0] * rec.escala + 1.2);
        anel = new THREE.Mesh(new THREE.RingGeometry(raio, raio + 1, 48), anelMat);
        anel.rotation.x = -Math.PI / 2;
        anel.position.set(rec.x, 0.15, rec.z);
        anel.renderOrder = 20;
        cena.add(anel);
        alvoRec = rec;
    }
    (function seguir() {
        requestAnimationFrame(seguir);
        if (!alvoRec || !ligado) { marca.hidden = true; return; }
        const o = objetos.get(alvoRec.id);
        if (!o) { marca.hidden = true; return; }
        vtmp.set(alvoRec.x, (alvoRec.chama ? 12.4 : 0) + o.alturaTopo + 3, alvoRec.z).project(camera);
        const w = palco.clientWidth, h = palco.clientHeight;
        marca.hidden = !(vtmp.z < 1);
        marca.style.transform = `translate(${((vtmp.x + 1) / 2) * w}px, ${((1 - vtmp.y) / 2) * h}px) translate(-50%, -100%)`;
    })();

    function entrar() {
        if (ligado) return;
        ligado = true;
        ctx.selecionar(null);
        palco.classList.add('qmc-preenchendo');
    }
    function sair() {
        tirarRealce();
        atual = null;
        extras = [];
        if (!ligado) return;
        ligado = false;
        palco.classList.remove('qmc-preenchendo');
    }

    const pr = modoPreencher({
        titulo: 'Preencher · química',
        quantas: 10,
        alvos: () => [...banco().filter((a) => !extras.some((x) => x.id === a.id)), ...extras],
        destacar: (a) => { entrar(); atual = a; realcar(a.rec); },
        limpar: sair,
    });

    // fórmulas digitadas com subscritos (H₂O, SO₄²⁻) e pH/massa molar com vírgula já são lidos pelo comum (normalizarResposta)

    function perguntarRec(rec, tipo) {
        if (!pr.ativo() || !rec) return;
        const a = (tipo === 'vidraria' ? null : alvoSubstancia(rec)) || alvoVidraria(rec);
        extras = extras.filter((x) => x.id !== a.id);
        extras.push(a);
        pr.perguntar(a.id);
    }

    return {
        iniciar: () => pr.iniciar(), ativo: () => pr.ativo(), sair: () => pr.sair(), perguntarRec,
        clicar(e) {
            if (!pr.ativo() || e.button !== 0 || e.shiftKey) return false;
            pendente = { x: e.clientX, y: e.clientY };
            return true;
        },
        /** clique parado num recipiente: pergunta a substância (ou a vidraria, se a substância acabou de ser perguntada) */
        soltar(e) {
            const p = pendente;
            pendente = null;
            if (!p) return false;
            if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) return true;
            const rec = ctx.recSob(e);
            if (rec) perguntarRec(rec, atual?.rec?.id === rec.id && atual.tipo === 'substancia' ? 'vidraria' : 'substancia');
            return true;
        },
    };
}
