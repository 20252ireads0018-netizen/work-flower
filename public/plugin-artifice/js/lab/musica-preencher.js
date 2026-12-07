/*
 * Música — modo preencher: a pessoa escreve o nome da NOTA realçada (tecla, casa, barra, lâmina, botão de nota)
 * ou da PARTE do instrumento 3D realçada, com campos de dado (frequência em Hz, família do instrumento).
 * Nada do projeto muda: realce, rótulos escondidos e câmera voltam ao estado anterior ao sair.
 *
 * instalarPreencher(ctx) → { iniciar, ativo, clicar(e) → bool, soltar(e) }
 */
import * as THREE from 'three';
import { modoPreencher } from 'lab-comum';

const LETRAS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SOLFEJO = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'];
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const BASE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11, do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };
const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

/** Nome oficial da nota: "C4 · Dó" ou "C♯4/D♭4 · Dó♯/Ré♭". */
export function nomeDaNota(midi) {
    const pc = ((midi % 12) + 12) % 12, oit = Math.floor(midi / 12) - 1;
    const i = NATURAL.indexOf(pc);
    if (i >= 0) return `${LETRAS[i]}${oit} · ${SOLFEJO[i]}`;
    const s = NATURAL.indexOf(pc - 1), b = NATURAL.indexOf(pc + 1);
    return `${LETRAS[s]}♯${oit}/${LETRAS[b]}♭${oit} · ${SOLFEJO[s]}♯/${SOLFEJO[b]}♭`;
}

/** Lê "Dó", "do#", "C♯4", "Réb", "mi bemol 3", "Si sustenido"… → { pc, midi|null } (aceita a/b separados por "/" ou "ou"). */
export function lerNota(txt) {
    const s0 = String(txt ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/♯/g, '#').replace(/♭/g, 'b').replace(/𝄪/g, '##').replace(/𝄫/g, 'bb')
        .replace(/\bdobrado sust\w*/g, '##').replace(/\bdobrado bem\w*/g, 'bb')
        .replace(/\bsust\w*/g, '#').replace(/\bbem\w*/g, 'b').replace(/\bnota\b/g, ' ').replace(/[·.,;:()]/g, ' ');
    const res = [];
    for (const parte of s0.split(/\/|\bou\b/)) {
        const s = parte.replace(/\s+/g, '');
        const m = s.match(/^(do|re|mi|fa|sol|la|si|[a-g])(##|bb|#|b|x)?(-?\d)?$/);
        if (!m) continue;
        const acid = { '#': 1, '##': 2, x: 2, b: -1, bb: -2 }[m[2]] || 0;
        const semi = BASE[m[1]] + acid;
        res.push({ pc: ((semi % 12) + 12) % 12, midi: m[3] != null ? (parseInt(m[3], 10) + 1) * 12 + semi : null });
    }
    return res;
}

const FAMILIAS = {
    piano: ['Teclas', 'cordas percutidas', 'teclado'],
    violao: ['Cordas dedilhadas', 'cordas', 'cordofone', 'cordas pinçadas'],
    baixo: ['Cordas dedilhadas', 'cordas', 'cordofone', 'cordas elétricas'],
    violino: ['Cordas friccionadas', 'cordas', 'cordas de arco', 'cordofone'],
    bateria: ['Percussão', 'percussão de altura indefinida', 'membranofone'],
    xilofone: ['Percussão de altura definida', 'percussão', 'idiofone'],
    kalimba: ['Idiofone', 'lamelofone', 'percussão', 'idiofone dedilhado'],
    flautaDoce: ['Madeiras', 'sopros', 'sopro', 'aerofone', 'sopros madeiras'],
    trompete: ['Metais', 'sopros', 'sopro', 'aerofone', 'sopros metais'],
    saxAlto: ['Madeiras', 'sopros', 'sopro', 'aerofone', 'sopros madeiras', 'palheta'],
};
// instrumentos que soam como estão escritos (os sopros transpositores ficam só no clique)
const SEM_TRANSPOSICAO = ['piano', 'violao', 'baixo', 'violino', 'xilofone', 'kalimba'];

export function instalarPreencher(ctx) {
    const { T, INST3D, IDS3D, cena, camera, controles, renderer, etiqueta } = ctx;
    const ray = new THREE.Raycaster(), ponteiro = new THREE.Vector2();
    const matRealce = new THREE.MeshBasicMaterial({ color: 0x4de2c5, transparent: true, opacity: 0.7, depthTest: false, depthWrite: false });
    let realces = [], marcaSprite = null, ligado = false, guardado = null, atual = null, extras = [], pendente = null;

    const visiveis = () => IDS3D.filter((id) => INST3D[id].grupo.visible);
    const CURTO = { piano: 'piano', violao: 'violão', baixo: 'baixo', violino: 'violino', bateria: 'bateria', xilofone: 'xilofone', kalimba: 'kalimba', flautaDoce: 'flauta doce', trompete: 'trompete', saxAlto: 'sax alto' };
    const FEM = ['bateria', 'kalimba', 'flautaDoce'];
    /** "do violão", "da kalimba" (prep = 'd') ou "no violão", "na kalimba" (prep = 'n') */
    const nomeInst = (id, prep) => prep + (FEM.includes(id) ? 'a ' : 'o ') + (CURTO[id] || T.INSTRUMENTOS[id].nome.toLowerCase());
    const malhasDe = (objs) => { const r = []; for (const o of objs) o.traverse((m) => { if (m.isMesh && !m.userData.realce) r.push(m); }); return r; };

    function alvoParte(id, p, comFamilia) {
        return {
            id: `p:${id}:${p.chave}`, tipo: 'parte', inst: id, parte: p,
            nome: p.nome, pergunta: `Que parte ${nomeInst(id, 'd')} está realçada?`,
            campos: comFamilia ? [{ rotulo: 'Família do instrumento', aceitos: FAMILIAS[id] || [T.INSTRUMENTOS[id].familia] }] : [],
            explicacao: p.explicacao,
        };
    }
    function alvoNota(id, malha, comHz) {
        const u = malha.userData;
        const midi = u.midi;
        const transp = !SEM_TRANSPOSICAO.includes(id);
        return {
            id: `n:${id}:${malha.uuid}`, tipo: 'nota', inst: id, malha, midi,
            nome: [nomeDaNota(midi)],
            // a nota escrita de qualquer jeito (Dó, C, do#, Ré♭, mi bemol 4…): vale a classe da nota e, se vier, a oitava certa
            corrigirNome: (v) => {
                const pc = ((midi % 12) + 12) % 12;
                return lerNota(v).some((l) => l.pc === pc && (l.midi == null || l.midi === midi)) ? 1 : 0;
            },
            pergunta: `Que nota soa ${nomeInst(id, 'n')}? (vale C, Dó ou do; oitava opcional, C4 = dó central)`,
            dica: transp ? 'som real, não a nota escrita' : '',
            campos: comHz ? [{ rotulo: 'Frequência (f = 440·2^((n−69)/12), A4 = 440)', aceitos: [Math.round(freq(midi) * 100) / 100], unidade: 'Hz', tolerancia: 0.01 }] : [],
            explicacao: `${nomeDaNota(midi)} = ${T.hz(midi)}${u.corda != null && u.traste != null ? ` · ${(id === 'violao' ? 6 : 4) - u.corda}ª corda, ${u.traste === 0 ? 'solta' : 'casa ' + u.traste}` : ''}.`
                + (transp ? ` ${T.INSTRUMENTOS[id].nome} é transpositor: a nota escrita é outra.` : ' Sustenido e bemol de mesmo som valem igual (enarmonia).'),
        };
    }
    const notasDe = (id) => malhasDe([INST3D[id].grupo]).filter((m) => m.userData.midi != null);

    /** Banco sorteado: notas dos instrumentos que soam como escritos + partes; foca no instrumento em foco, se houver. */
    function banco() {
        const foco = ctx.foco();
        const ids = foco !== 'todos' && INST3D[foco]?.grupo.visible ? [foco] : visiveis();
        const partes = [], notas = [];
        for (const id of ids) {
            (INST3D[id].partes || []).forEach((p) => partes.push([id, p]));
            if (SEM_TRANSPOSICAO.includes(id) || ids.length === 1) notas.push(...notasDe(id).map((m) => [id, m]));
        }
        const sorteia = (a) => a.sort(() => Math.random() - 0.5);
        const vistos = new Set();
        const n = sorteia(notas).filter(([, m]) => { const k = m.userData.midi; if (vistos.has(k)) return false; vistos.add(k); return true; })
            .slice(0, partes.length ? 5 : 10).map(([id, m], i) => alvoNota(id, m, i % 2 === 0));
        const comFam = new Set();
        const p = sorteia(partes).slice(0, n.length ? 6 : 10).map(([id, pt]) => {
            const f = !comFam.has(id) && Math.random() < 0.6;
            if (f) comFam.add(id);
            return alvoParte(id, pt, f);
        });
        return [...n, ...p];
    }

    function tirarRealce() {
        realces.forEach((o) => o.parent?.remove(o));
        realces = [];
        if (marcaSprite) { marcaSprite.parent?.remove(marcaSprite); marcaSprite = null; }
    }
    function realcar(malhas) {
        tirarRealce();
        const caixa = new THREE.Box3();
        for (const m of malhas) {
            const o = new THREE.Mesh(m.geometry, matRealce);
            o.userData.realce = true;
            o.renderOrder = 20;
            o.raycast = () => {};
            m.add(o);
            realces.push(o);
            caixa.expandByObject(m);
        }
        if (!caixa.isEmpty()) {
            marcaSprite = etiqueta('?', { fonte: 40, w: 64, h: 64, borda: '#ffd166' }, [1.1, 1.1]);
            marcaSprite.position.set((caixa.min.x + caixa.max.x) / 2, caixa.max.y + 1.0, (caixa.min.z + caixa.max.z) / 2);
            cena.add(marcaSprite);
        }
    }

    function entrar() {
        if (ligado) return;
        ligado = true;
        guardado = { pos: camera.position.clone(), alvo: controles.target.clone(), vista: ctx.vista() };
        if (guardado.vista !== 'cena') ctx.definirVista('cena'); // a cena ocupa o palco todo durante a rodada
        ctx.esconderDicas(true);
        INST3D.bateria.semRotulos = true;
        Object.values(INST3D.bateria.rotulos || {}).forEach((e) => { e.visible = false; });
    }
    function sair() {
        tirarRealce();
        atual = null;
        extras = [];
        if (!ligado) return;
        ligado = false;
        INST3D.bateria.semRotulos = false;
        ctx.esconderDicas(false);
        if (guardado) {
            if (ctx.vista() !== guardado.vista) ctx.definirVista(guardado.vista);
            ctx.voarPara(guardado.alvo, guardado.pos);
        }
        guardado = null;
    }

    const pr = modoPreencher({
        titulo: 'Preencher · música',
        quantas: 10,
        alvos: () => [...banco(), ...extras],
        destacar: (a) => {
            entrar();
            atual = a;
            if (a.tipo === 'nota') {
                realcar([a.malha]);
                ctx.focar(a.inst);
                ctx.tocar(a.inst, a.malha.userData);
            } else {
                realcar(malhasDe(a.parte.malhas));
                ctx.focar(a.inst);
            }
        },
        limpar: sair,
    });


    function acertar(e) {
        const r = renderer.domElement.getBoundingClientRect();
        ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ponteiro, camera);
        const grupos = visiveis().map((id) => INST3D[id].grupo);
        const vis = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
        const hit = ray.intersectObjects(grupos, true).find((h) => h.object.isMesh && !h.object.userData.realce && !h.object.userData.dicaNota && vis(h.object));
        if (!hit) return null;
        const m = hit.object;
        let id = null;
        for (let o = m; o; o = o.parent) if (o.userData.inst) { id = o.userData.inst; break; }
        if (!id) return null;
        if (m.userData.midi != null) return alvoNota(id, m, true);
        for (const p of INST3D[id].partes || []) {
            if (malhasDe(p.malhas).includes(m)) return alvoParte(id, p, false);
        }
        return null;
    }

    return {
        iniciar: () => pr.iniciar(),
        ativo: () => pr.ativo(),
        /** pointerdown na cena durante o modo: guarda o clique (true = o laboratório não deve tocar/arrastar nada) */
        clicar(e) {
            if (!pr.ativo() || e.button !== 0 || e.shiftKey) return false;
            pendente = { x: e.clientX, y: e.clientY };
            return true;
        },
        /** pointerup: se foi um clique parado, pergunta sobre o que está sob o ponteiro */
        soltar(e) {
            const p = pendente;
            pendente = null;
            if (!p || !pr.ativo() || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) return;
            const a = acertar(e);
            if (!a) return;
            if (!extras.some((x) => x.id === a.id)) extras.push(a);
            pr.perguntar(a.id);
        },
    };
}
