/*
 * Laboratório de Música: instrumentos 3D tocáveis (teclado, violão, bateria, baixo, flauta doce, xilofone,
 * violino, trompete, saxofone, kalimba), escalas e acordes, campo harmônico, sequenciador de 16 passos
 * e editor de partitura com várias pautas, reprodução, mixer e exportação (WAV, MIDI, MusicXML).
 * Áudio todo sintetizado (Web Audio, sem amostras).
 *
 * Módulos: musica-teoria.js (teoria e catálogo de instrumentos), musica-sintese.js (síntese),
 * musica-partitura.js (editor SVG), musica-player.js (reprodução e exportação),
 * musica-instrumentos3d.js (modelos 3D novos).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { iniciarLab, aviso, baixar, marcarAlterado, menuContexto, mostrarFicha, fecharFicha, pedirCor, pedirDetalhes, zoomSuave, somenteLeitura, PALETA } from 'lab-comum';

const V = '?v=' + (document.getElementById('mus-cena')?.dataset.v || '1');
const [T, S, P, R, I3, PR] = await Promise.all([
    import('./musica-teoria.js' + V), import('./musica-sintese.js' + V), import('./musica-partitura.js' + V),
    import('./musica-player.js' + V), import('./musica-instrumentos3d.js' + V), import('./musica-preencher.js' + V),
]);
let preencher = null; // modo preencher (montado depois da cena)

/* ======================= teoria ======================= */
const LETRAS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETRA_PC = [0, 2, 4, 5, 7, 9, 11];
const SOLFEJO = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si'];
const ACID = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' };
const TONICAS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const TONICAS_AC = ['C', 'C♯', 'D♭', 'D', 'D♯', 'E♭', 'E', 'F', 'F♯', 'G♭', 'G', 'G♯', 'A♭', 'A', 'A♯', 'B♭', 'B'];

// cada grau: [semitons a partir da tônica, passo de letra]
const ESCALAS = {
    maior: { nome: 'Maior (jônio)', graus: [[0, 0], [2, 1], [4, 2], [5, 3], [7, 4], [9, 5], [11, 6]] },
    menor: { nome: 'Menor natural (eólio)', graus: [[0, 0], [2, 1], [3, 2], [5, 3], [7, 4], [8, 5], [10, 6]] },
    harmonica: { nome: 'Menor harmônica', graus: [[0, 0], [2, 1], [3, 2], [5, 3], [7, 4], [8, 5], [11, 6]] },
    melodica: { nome: 'Menor melódica', graus: [[0, 0], [2, 1], [3, 2], [5, 3], [7, 4], [9, 5], [11, 6]] },
    dorico: { nome: 'Dórico', graus: [[0, 0], [2, 1], [3, 2], [5, 3], [7, 4], [9, 5], [10, 6]] },
    frigio: { nome: 'Frígio', graus: [[0, 0], [1, 1], [3, 2], [5, 3], [7, 4], [8, 5], [10, 6]] },
    lidio: { nome: 'Lídio', graus: [[0, 0], [2, 1], [4, 2], [6, 3], [7, 4], [9, 5], [11, 6]] },
    mixolidio: { nome: 'Mixolídio', graus: [[0, 0], [2, 1], [4, 2], [5, 3], [7, 4], [9, 5], [10, 6]] },
    locrio: { nome: 'Lócrio', graus: [[0, 0], [1, 1], [3, 2], [5, 3], [6, 4], [8, 5], [10, 6]] },
    pentaMaior: { nome: 'Pentatônica maior', graus: [[0, 0], [2, 1], [4, 2], [7, 4], [9, 5]] },
    pentaMenor: { nome: 'Pentatônica menor', graus: [[0, 0], [3, 2], [5, 3], [7, 4], [10, 6]] },
    blues: { nome: 'Blues', graus: [[0, 0], [3, 2], [5, 3], [6, 4], [7, 4], [10, 6]] },
};

// tipos de acorde: [semitons, passo de letra]
const ACORDES = {
    maior: { nome: 'Maior', sufixo: '', i: [[0, 0], [4, 2], [7, 4]] },
    menor: { nome: 'Menor', sufixo: 'm', i: [[0, 0], [3, 2], [7, 4]] },
    dom7: { nome: 'Sétima (dominante)', sufixo: '7', i: [[0, 0], [4, 2], [7, 4], [10, 6]] },
    maj7: { nome: 'Sétima maior', sufixo: '7M', i: [[0, 0], [4, 2], [7, 4], [11, 6]] },
    m7: { nome: 'Menor com sétima', sufixo: 'm7', i: [[0, 0], [3, 2], [7, 4], [10, 6]] },
    dim: { nome: 'Diminuto', sufixo: 'º', i: [[0, 0], [3, 2], [6, 4]] },
    aug: { nome: 'Aumentado', sufixo: '+', i: [[0, 0], [4, 2], [8, 4]] },
    sus2: { nome: 'Suspenso 2', sufixo: 'sus2', i: [[0, 0], [2, 1], [7, 4]] },
    sus4: { nome: 'Suspenso 4', sufixo: 'sus4', i: [[0, 0], [5, 3], [7, 4]] },
    m7b5: { nome: 'Meio-diminuto', sufixo: 'm7(♭5)', i: [[0, 0], [3, 2], [6, 4], [10, 6]] },
    nona: { nome: 'Nona (dominante)', sufixo: '9', i: [[0, 0], [4, 2], [7, 4], [10, 6], [14, 1]] },
};
// nome do intervalo pela letra (número) e pelos semitons (qualidade): 8 semitons é 6m numa escala menor e 5A num acorde aumentado
function nomeIntervalo(semi, passo) {
    if (semi === 0 && passo === 0) return 'T';
    const num = semi >= 12 ? passo + 8 : passo + 1;
    const ref = [0, 2, 4, 5, 7, 9, 11][passo];
    const dif = (semi % 12) - ref;
    if ([0, 3, 4].includes(passo)) return num + ({ '-2': 'dd', '-1': 'd', '0': 'J', '1': 'A' }[dif] ?? '?');
    return num + ({ '-2': 'd', '-1': 'm', '0': 'M', '1': 'A' }[dif] ?? '?');
}
const CORES_GRAU = ['#a78bfa', '#4de2c5', '#ffb547', '#7bd88f', '#ff8fab', '#8fb3ff', '#f5c451', '#ff7a59'];
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

const parseNome = (n) => {
    const letra = LETRAS.indexOf(n[0]);
    let a = 0;
    for (const ch of n.slice(1)) a += ch === '♯' ? 1 : ch === '♭' ? -1 : 0;
    return { letra, acid: a, pc: ((LETRA_PC[letra] + a) % 12 + 12) % 12 };
};

const nomeDe = (letra, acid) => (estado.nomes === 'solfejo' ? SOLFEJO[letra] : LETRAS[letra]) + ACID[String(acid)];

/** Notas soletradas: [{pc, letra, acid, semi, nome}] */
function soletrar(tonica, graus) {
    const t = parseNome(tonica);
    return graus.map(([semi, passo]) => {
        const letra = (t.letra + passo) % 7;
        const alvo = (t.pc + semi) % 12;
        let acid = ((alvo - LETRA_PC[letra]) % 12 + 12) % 12;
        if (acid > 6) acid -= 12;
        return { pc: alvo, letra, acid, semi, nome: nomeDe(letra, acid), int: nomeIntervalo(semi, passo) };
    });
}

/* ======================= estado ======================= */
const IDS3D = ['piano', 'violao', 'bateria', 'baixo', 'flautaDoce', 'xilofone', 'violino', 'trompete', 'saxAlto', 'kalimba'];
const CENA_PADRAO = {
    piano: { x: 0, z: 10, escala: 1 }, violao: { x: -14, z: -21, escala: 1.1 }, bateria: { x: -24, z: 11, escala: 1 },
    baixo: { x: -14, z: -35, escala: 1 }, flautaDoce: { x: -26, z: -3, escala: 1 }, xilofone: { x: 21, z: 10, escala: 1 },
    violino: { x: 2, z: -3, escala: 1.3 }, trompete: { x: 21, z: -4, escala: 1 }, saxAlto: { x: 37, z: -5, escala: 1 }, kalimba: { x: 38, z: 11, escala: 1 },
};
const PADRAO = () => ({
    tonica: 'C', escala: 'maior', acorde: { tonica: 'C', tipo: 'maior' }, bpm: 100,
    grade: { melodia: Array.from({ length: 8 }, () => Array(16).fill(false)), bateria: Array.from({ length: 3 }, () => Array(16).fill(false)) },
    foco: 'todos', mostrar: 'escala', nomes: 'cifra', timbre: 'piano', vista: 'dividido',
    cena: JSON.parse(JSON.stringify(CENA_PADRAO)),
});
let estado = PADRAO();
let gravando = false; // compatibilidade: true enquanto a gravação de todos os instrumentos está ligada
let grav = null; // gravação: { t0, m0, eventos: [{ id, midi, peca, t, fim, leg }], abertas: Map(id -> [ev]) }
let vivo = null; // gravação ao vivo: { t0, bpm, p, m0, eventos, timer, proxBatida, batida }
let ultimoInst = 'piano';

/* ======================= áudio ======================= */
const volumeEl = document.getElementById('mus-volume');
volumeEl.addEventListener('input', () => S.definirVolume(volumeEl.value / 100));
S.definirVolume(volumeEl.value / 100);

/* Teclas do computador: a nota soa enquanto a tecla estiver apertada (até o decaimento natural do instrumento).
 * Instrumentos melódicos (uma nota por vez) cortam a nota anterior ao tocar a próxima. */
const MONOFONICOS = new Set(['flautaDoce', 'violino', 'trompete', 'saxAlto', 'baixo']);
const vozesTecla = new Map(); // tecla -> { id, voz }
function segurarPorTecla(id, tecla, midi) {
    const { c, mestre } = S.audio();
    if (MONOFONICOS.has(id)) for (const [k, v] of vozesTecla) if (v.id === id) { v.voz?.soltar(0.03); vozesTecla.delete(k); }
    vozesTecla.get(tecla)?.voz?.soltar(0.03);
    vozesTecla.set(tecla, { id, voz: S.segurarNota(c, mestre, T.INSTRUMENTOS[id].timbre, midi, 0.6) });
}
function soltarTecla(tecla) {
    const v = vozesTecla.get(tecla);
    if (!v) return;
    vozesTecla.delete(tecla);
    v.voz?.soltar();
}
window.addEventListener('blur', () => { for (const k of [...vozesTecla.keys()]) soltarTecla(k); });
const DUR3D = { piano: 0.9, violao: 1.4, baixo: 1.0, flautaDoce: 0.5, xilofone: 0.5, violino: 0.7, trompete: 0.5, saxAlto: 0.55, kalimba: 1.2 };

/* ======================= cena 3D ======================= */
const palco = document.getElementById('mus-cena');
const palcoRaiz = document.getElementById('palco');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio((window.artificeDPR || 1));
palco.appendChild(renderer.domElement);
const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500);
camera.position.set(6, 48, 58);
const controles = new OrbitControls(camera, renderer.domElement);
controles.enableDamping = true;
controles.target.set(6, 0, -2);
controles.maxPolarAngle = Math.PI * 0.49;
controles.mouseButtons.RIGHT = null;
zoomSuave(controles, camera, { min: 4, max: 130 });

cena.add(new THREE.HemisphereLight(0xc9c2ff, 0x0a0a12, 0.9));
const sol = new THREE.DirectionalLight(0xffffff, 1.4);
sol.position.set(10, 30, 18);
cena.add(sol);
const contra = new THREE.DirectionalLight(0xa78bfa, 0.6);
contra.position.set(-20, 10, -20);
cena.add(contra);
const chao = new THREE.Mesh(new THREE.CircleGeometry(80, 64), new THREE.MeshStandardMaterial({ color: 0x0b0d14, roughness: 1 }));
chao.rotation.x = -Math.PI / 2;
chao.position.y = -1.2;
cena.add(chao);
const grade = new THREE.GridHelper(160, 80, 0x2a2140, 0x161a26);
grade.position.y = -1.19;
cena.add(grade);

// texto em sprite (nomes das notas)
const cacheTextura = new Map();
function textura(texto, cor) {
    const k = texto + cor;
    if (cacheTextura.has(k)) return cacheTextura.get(k);
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 64;
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(7,8,12,.88)';
    g.strokeStyle = cor;
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(4, 6, 120, 52, 14);
    g.fill(); g.stroke();
    g.fillStyle = '#fff';
    g.font = '600 30px "IBM Plex Sans", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(texto, 64, 33);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    cacheTextura.set(k, t);
    return t;
}
function rotulo(pai, y) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
    s.scale.set(1.6, 0.8, 1);
    s.position.y = y;
    s.visible = false;
    s.renderOrder = 10;
    pai.add(s);
    return s;
}

/* ---- teclado: C3 (48) a E5 (76) ---- */
const PIANO_MIN = 48, PIANO_MAX = 76;
const teclado = new THREE.Group();
cena.add(teclado);
const teclas = new Map();
const preta = (m) => [1, 3, 6, 8, 10].includes(m % 12);
const pianoCorMats = [];
{
    let brancas = 0;
    for (let m = PIANO_MIN; m <= PIANO_MAX; m++) if (!preta(m)) brancas++;
    const larg = 1.05;
    const x0 = -(brancas * larg) / 2 + larg / 2;
    let iBranca = 0;
    const matBase = new THREE.MeshStandardMaterial({ color: 0x14121c, roughness: 0.5, metalness: 0.3 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(brancas * larg + 1.6, 1.2, 7.4), matBase);
    base.position.set(0, -0.75, -0.3);
    teclado.add(base);
    const matFriso = new THREE.MeshStandardMaterial({ color: 0x1c1828, roughness: 0.4, metalness: 0.4 });
    const friso = new THREE.Mesh(new THREE.BoxGeometry(brancas * larg + 1.6, 0.9, 1.4), matFriso);
    friso.position.set(0, 0.2, -3.6);
    teclado.add(friso);
    pianoCorMats.push(matBase, matFriso);
    for (let m = PIANO_MIN; m <= PIANO_MAX; m++) {
        let malha;
        if (!preta(m)) {
            const cor = 0xece9f4;
            malha = new THREE.Mesh(new THREE.BoxGeometry(larg - 0.08, 0.5, 6), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.35 }));
            malha.position.set(x0 + iBranca * larg, 0, 0);
            malha.userData = { tipo: 'tecla', inst: 'piano', midi: m, base: new THREE.Color(cor), y: 0 };
            iBranca++;
        } else {
            const cor = 0x18161f;
            malha = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 3.8), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.3, metalness: 0.2 }));
            malha.position.set(x0 + (iBranca - 0.5) * larg, 0.42, -1.1);
            malha.userData = { tipo: 'tecla', inst: 'piano', midi: m, base: new THREE.Color(cor), y: 0.42 };
        }
        malha.userData.rotulo = rotulo(malha, 1.1);
        malha.userData.rotulo.position.z = preta(m) ? -0.6 : 1.6;
        teclado.add(malha);
        teclas.set(m, malha);
    }
}

/* ---- violão: 6 cordas, 12 trastes ---- */
const CORDAS = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4 (índice 0 = 6ª corda)
const ESCALA_COMP = 40; // comprimento de escala (unidades)
const xTraste = (n) => ESCALA_COMP * (1 - Math.pow(2, -n / 12));
const violaoG = new THREE.Group();
cena.add(violaoG);
const zCorda = (i) => 1.75 - i * 0.7;
const cordas = [];
const casas = new Map(); // "corda:traste" -> {marcador, rotulo}
const violaoCorMats = [];
const violaoPartes = []; // partes nomeáveis (modo preencher)
{
    const fim = xTraste(12) + 1.8;
    const braco = new THREE.Mesh(new THREE.BoxGeometry(fim + 0.6, 0.5, 4.6), new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.75 }));
    braco.position.set(fim / 2 - 0.3, -0.3, 0);
    violaoG.add(braco);
    const cabeca = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.45, 5.2), new THREE.MeshStandardMaterial({ color: 0x24160f, roughness: 0.6 }));
    cabeca.position.set(-2.8, -0.3, 0);
    violaoG.add(cabeca);
    const pestana = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 4.6), new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.4 }));
    pestana.position.set(0, 0.1, 0);
    violaoG.add(pestana);
    const matTraste = new THREE.MeshStandardMaterial({ color: 0xc9ccd6, metalness: 0.9, roughness: 0.25 });
    const trastes = [], marcas = [], tarraxas = [];
    for (let n = 1; n <= 12; n++) {
        const t = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 4.6), matTraste);
        t.position.set(xTraste(n), 0.02, 0);
        violaoG.add(t);
        trastes.push(t);
    }
    // tarraxas: 3 de cada lado da cabeça
    const matTarraxa = new THREE.MeshStandardMaterial({ color: 0xc9ccd6, metalness: 0.85, roughness: 0.3 });
    for (let k = 0; k < 6; k++) {
        const lado = k < 3 ? 1 : -1;
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.9, 12), matTarraxa);
        t.rotation.x = Math.PI / 2;
        t.position.set(-1.4 - (k % 3) * 1.15, -0.3, lado * 2.95);
        violaoG.add(t);
        tarraxas.push(t);
    }
    const matInlay = new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.5 });
    for (const n of [3, 5, 7, 9, 12]) {
        const xm = (xTraste(n - 1) + xTraste(n)) / 2;
        const zs = n === 12 ? [-1.05, 1.05] : [0];
        for (const z of zs) {
            const d = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 24), matInlay);
            d.position.set(xm, -0.03, z);
            violaoG.add(d);
            marcas.push(d);
        }
    }
    // corpo (só a borda próxima, para dar contexto)
    const matCorpo = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.6 });
    violaoCorMats.push(matCorpo);
    const corpo = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 1.2, 64, 1, false, -Math.PI / 2.6, Math.PI / 1.3), matCorpo);
    corpo.position.set(fim + 8.2, -0.6, 0);
    violaoG.add(corpo);
    const boca = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.18, 12, 48), new THREE.MeshStandardMaterial({ color: 0x1a0f08 }));
    boca.rotation.x = Math.PI / 2;
    boca.position.set(fim + 4.2, 0.02, 0);
    violaoG.add(boca);

    for (let i = 0; i < 6; i++) {
        const r = 0.07 - i * 0.008;
        const comp = fim + 4;
        const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, comp, 8),
            new THREE.MeshStandardMaterial({ color: i < 3 ? 0xd9b77a : 0xe6e8ee, metalness: 0.8, roughness: 0.3, emissive: 0x000000 }));
        c.rotation.z = Math.PI / 2;
        c.position.set(comp / 2 - 0.2, 0.22, zCorda(i));
        c.userData = { y: 0.22, amp: 0 };
        violaoG.add(c);
        cordas.push(c);
        if (i === 5) violaoPartes.push(
            { chave: 'tarraxas', nome: ['Tarraxas', 'tarraxa', 'mecânicas', 'cravelhas'], malhas: tarraxas, explicacao: 'Engrenagens que esticam ou afrouxam cada corda para afinar.' },
            { chave: 'cabeca', nome: ['Cabeça', 'mão', 'paleta'], malhas: [cabeca], explicacao: 'Ponta do braço onde ficam as tarraxas.' },
            { chave: 'pestana', nome: ['Pestana', 'nut'], malhas: [pestana], explicacao: 'Peça de osso com sulcos que guia as cordas; marca o fim da corda solta (casa 0).' },
            { chave: 'braco', nome: ['Braço', 'escala', 'espelho'], malhas: [braco], explicacao: 'Onde a mão esquerda aperta as cordas; a escala recebe os trastes.' },
            { chave: 'trastes', nome: ['Trastes', 'traste'], malhas: trastes, explicacao: 'Filetes de metal que dividem o braço em semitons; a casa 12 fica na metade da corda (oitava).' },
            { chave: 'marcas', nome: ['Marcações', 'marcadores', 'pontos', 'escudos', 'inlays'], malhas: marcas, explicacao: 'Pontos de referência nas casas 3, 5, 7, 9 e 12 (dois pontos na 12, a oitava).' },
            { chave: 'corpo', nome: ['Caixa de ressonância', 'corpo', 'caixa acústica', 'caixa harmônica', 'tampo', 'caixa'], malhas: [corpo], explicacao: 'Caixa de madeira que amplifica a vibração das cordas transmitida pelo cavalete.' },
            { chave: 'boca', nome: ['Boca', 'abertura', 'furo', 'roseta'], malhas: [boca], explicacao: 'Abertura do tampo: o ar da caixa ressoa e sai por ela (a roseta é o enfeite em volta).' },
            { chave: 'cordas', nome: ['Cordas', 'corda'], malhas: cordas, explicacao: 'Seis cordas em E2 A2 D3 G3 B3 E4 (da 6ª para a 1ª): quartas, com uma terça maior entre G e B.' },
        );

        for (let n = 0; n <= 12; n++) {
            const x = n === 0 ? -0.75 : (xTraste(n - 1) + xTraste(n)) / 2;
            const w = n === 0 ? 1.2 : xTraste(n) - xTraste(n - 1);
            const alvo = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, 0.66),
                new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
            alvo.position.set(x, 0.2, zCorda(i));
            alvo.userData = { tipo: 'casa', inst: 'violao', corda: i, traste: n, midi: CORDAS[i] + n };
            violaoG.add(alvo);
            const marcador = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14),
                new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, roughness: 0.3 }));
            marcador.position.set(x, 0.42, zCorda(i));
            marcador.visible = false;
            violaoG.add(marcador);
            const rot = rotulo(violaoG, 1.15);
            rot.position.x = x; rot.position.z = zCorda(i);
            rot.scale.set(1.05, 0.52, 1);
            casas.set(i + ':' + n, { marcador, rotulo: rot });
        }
    }
}

/* ---- registro de todos os instrumentos 3D ---- */
function pressionar(midi, tempo = 0.2) {
    const t = teclas.get(midi);
    if (!t) return;
    t.position.y = t.userData.y - 0.22;
    clearTimeout(t.userData.timer);
    t.userData.timer = setTimeout(() => { t.position.y = t.userData.y; }, tempo * 1000);
}
function vibrar(corda) {
    const c = cordas[corda];
    if (!c) return;
    c.userData.amp = 0.09;
    c.material.emissive.set(0xa78bfa);
}
function posicaoNoViolao(midi) {
    for (let i = 5; i >= 0; i--) { // prefere a corda mais aguda com casa baixa
        const n = midi - CORDAS[i];
        if (n >= 0 && n <= 12) return { corda: i, traste: n };
    }
    return null;
}
const novos = I3.criarInstrumentos3D();
const INST3D = {
    piano: {
        id: 'piano', grupo: teclado, corMats: pianoCorMats,
        partes: [
            { chave: 'pretas', nome: ['Teclas pretas', 'sustenidos', 'bemóis', 'acidentes'], malhas: [...teclas.values()].filter((t) => preta(t.userData.midi)), explicacao: 'As 5 teclas pretas de cada oitava são os sustenidos/bemóis (C♯ D♯ F♯ G♯ A♯).' },
            { chave: 'brancas', nome: ['Teclas brancas', 'naturais', 'notas naturais'], malhas: [...teclas.values()].filter((t) => !preta(t.userData.midi)), explicacao: 'As 7 teclas brancas de cada oitava são as notas naturais (C D E F G A B).' },
        ],
        acionar: (u, dur = 0.2) => pressionar(u.midi, dur), animar: () => {} },
    violao: {
        id: 'violao', grupo: violaoG, corMats: violaoCorMats, partes: violaoPartes,
        acionar: (u) => { const p = u.corda != null ? u : posicaoNoViolao(u.midi); if (p) vibrar(p.corda); },
        animar: (t) => {
            for (const c of cordas) if (c.userData.amp > 0.001) {
                c.position.y = c.userData.y + Math.sin(t * 90) * c.userData.amp;
                c.userData.amp *= 0.94;
                if (c.userData.amp < 0.004) { c.userData.amp = 0; c.position.y = c.userData.y; c.material.emissive.set(0x000000); }
            }
        },
    },
    ...novos,
};
for (const id of IDS3D) {
    const o = INST3D[id];
    o.grupo.userData.inst = id;
    o.grupo.traverse((m) => { if (m.isMesh && !m.userData.inst) m.userData = { ...m.userData, inst: id }; });
    if (!o.grupo.parent) cena.add(o.grupo);
    o.corMats.forEach((m) => { m.userData.orig = m.color.getHex(); });
    // nome flutuante (aparece na vista geral)
    const caixa = new THREE.Box3().setFromObject(o.grupo);
    const e = I3.etiqueta(T.INSTRUMENTOS[id].nome.replace(' soprano', '').replace(' em Mi♭', ''), { w: 320, fonte: 34, borda: '#8fb3ff' }, [6.4, 1.6]);
    e.position.set((caixa.min.x + caixa.max.x) / 2, caixa.max.y + 1.8, (caixa.min.z + caixa.max.z) / 2);
    o.grupo.add(e);
    o.nomeSprite = e;
}
// mapeia o instrumento da pauta para um modelo 3D (para animar durante a reprodução)
const MODELO_DA_PAUTA = { piano: 'piano', pianoEsq: 'piano', violao: 'violao', baixo: 'baixo', bateria: 'bateria', flautaDoce: 'flautaDoce', xilofone: 'xilofone', marimba: 'xilofone', violino: 'violino', trompete: 'trompete', saxAlto: 'saxAlto', saxTenor: 'saxAlto', kalimba: 'kalimba' };

function aplicarCena() {
    for (const id of IDS3D) {
        const c = estado.cena[id] || (estado.cena[id] = { ...CENA_PADRAO[id] });
        const g = INST3D[id].grupo;
        g.position.set(c.x, 0, c.z);
        g.scale.setScalar(c.escala || 1);
        g.visible = !c.oculto;
        INST3D[id].corMats.forEach((m) => m.color.setHex(c.cor ? new THREE.Color(c.cor).getHex() : m.userData.orig));
        INST3D[id].nomeSprite.visible = estado.foco === 'todos';
    }
}

/* ---- tocar ---- */
function tocar(midi, timbre = null, quando = 0, dur = undefined) {
    const { c, mestre } = S.audio();
    const t = c.currentTime + 0.01 + quando;
    const tb = timbre || (estado.foco === 'violao' ? 'violao' : 'piano');
    S.tocarNota(c, mestre, tb, midi, t, dur ?? (tb === 'violao' ? 1.6 : 0.9), 0.55);
    setTimeout(() => {
        pressionar(midi);
        const p = posicaoNoViolao(midi);
        if (p && (tb === 'violao' || estado.foco === 'todos')) vibrar(p.corda);
    }, quando * 1000);
}

/** Toca um instrumento 3D: som + animação + pauta do painel + gravação. */
const ultimaNota = {};
function tocarInstrumento(id, u, { gravar = true, semSom = false, tecla = null } = {}) {
    const { c, mestre } = S.audio();
    const I = T.INSTRUMENTOS[id];
    const t = c.currentTime + 0.01;
    if (semSom) { /* a voz deslizante já está soando */ } else if (u.peca) S.tocarPeca(c, mestre, u.peca, t, 0.75);
    else if (tecla) segurarPorTecla(id, tecla, u.midi);
    else S.tocarNota(c, mestre, I.timbre, u.midi, t, DUR3D[id] ?? 0.8, 0.6);
    INST3D[id].acionar?.(u);
    if (guia.ativo && u.midi != null) guiaTocou(id, u.midi);
    ultimoInst = id;
    ultimaNota[id] = u;
    mostrarHud(id, u);
    if (gravar && vivo && !somenteLeitura) registrarAoVivo(u);
    else if (gravar && grav && !somenteLeitura) abrirNotaGravada(id, u);
}

/* ---- painel da nota tocada (pauta + nome + Hz) ---- */
const hud = document.getElementById('mus-hud');
function mostrarHud(id, u) {
    if (preencher?.ativo()) return; // no modo preencher o nome da nota não aparece
    const I = T.INSTRUMENTOS[id];
    const r = P.svgNotaUnica(id, u);
    document.getElementById('mus-hud-pauta').innerHTML = r.svg;
    let nome, info;
    if (u.peca) { nome = T.PECAS[u.peca].nome; info = `${I.nome} · GM ${T.PECAS[u.peca].gm}`; }
    else {
        const som = T.soletrarMidi(u.midi, 0);
        nome = `${T.nomeAltura(som)} · ${T.nomeAltura(som, true)}`;
        info = `${T.hz(u.midi)}${I.transp ? ` · escrito ${T.nomeAltura(r.escrita)} (${I.nome})` : ' · ' + I.nome}`;
        const extra = INST3D[id].descricao?.() || INST3D[id].info;
        if (extra) info += ' · ' + extra;
    }
    document.getElementById('mus-hud-nome').textContent = nome;
    document.getElementById('mus-hud-info').textContent = info;
    hud.hidden = false;
}

/* ---- destaque nos instrumentos ---- */
function limparDestaques() {
    for (const t of teclas.values()) {
        t.material.color.copy(t.userData.base);
        t.material.emissive?.set(0x000000);
        t.userData.rotulo.visible = false;
    }
    for (const { marcador, rotulo: r } of casas.values()) { marcador.visible = false; r.visible = false; }
}

function destacar() {
    limparDestaques();
    if (estado.mostrar === 'nada') return;
    let porPc = new Map(); // pc -> {cor, nome}
    let digitacao = null;
    if (estado.mostrar === 'escala') {
        soletrar(estado.tonica, ESCALAS[estado.escala].graus).forEach((n, i) => {
            if (!porPc.has(n.pc)) porPc.set(n.pc, { cor: CORES_GRAU[i % CORES_GRAU.length], nome: n.nome, tonica: i === 0 });
        });
    } else {
        const notas = soletrar(estado.acorde.tonica, ACORDES[estado.acorde.tipo].i);
        notas.forEach((n, i) => porPc.set(n.pc, { cor: CORES_GRAU[i % CORES_GRAU.length], nome: n.nome, tonica: i === 0 }));
        digitacao = acordeAtual.digitacao;
    }
    for (const [m, t] of teclas) {
        const d = porPc.get(m % 12);
        if (!d) continue;
        const cor = new THREE.Color(d.cor);
        if (preta(m)) { t.material.color.copy(t.userData.base).lerp(cor, 0.55); t.material.emissive.copy(cor).multiplyScalar(0.25); }
        else t.material.color.copy(t.userData.base).lerp(cor, d.tonica ? 0.75 : 0.5);
        t.userData.rotulo.material.map = textura(d.nome, d.cor);
        t.userData.rotulo.material.needsUpdate = true;
        t.userData.rotulo.visible = true;
    }
    for (let i = 0; i < 6; i++) {
        for (let n = 0; n <= 12; n++) {
            const d = porPc.get((CORDAS[i] + n) % 12);
            if (!d) continue;
            if (digitacao && digitacao[i] !== n) continue;
            const { marcador, rotulo: r } = casas.get(i + ':' + n);
            marcador.material.color.set(d.cor);
            marcador.material.emissive.set(d.cor).multiplyScalar(0.35);
            marcador.scale.setScalar(d.tonica ? 1.3 : 1);
            marcador.visible = true;
            r.material.map = textura(d.nome, d.cor);
            r.material.needsUpdate = true;
            r.visible = !!digitacao || n <= 12;
        }
    }
    window.__ltRotular?.(); // Live Touch ligado: as teclas do instrumento mostram a tecla do computador configurada
}

/* ---- câmera: voo suave até o instrumento ---- */
let voo = null;
controles.addEventListener('start', () => { voo = null; });
function voarPara(alvo, pos) { voo = { alvo: alvo.clone(), pos: pos.clone() }; }
function focar(id) {
    if (id === 'todos') { voarPara(new THREE.Vector3(6, 0, -6), new THREE.Vector3(6, 50, 56)); return; }
    const g = INST3D[id].grupo;
    const sprite = INST3D[id].nomeSprite;
    sprite.visible = false;
    const caixa = new THREE.Box3().setFromObject(g);
    const centro = caixa.getCenter(new THREE.Vector3());
    const tam = caixa.getSize(new THREE.Vector3());
    const dist = Math.max(tam.x * 0.95, tam.z * 1.3, tam.y * 1.6) + 5;
    voarPara(centro, centro.clone().add(new THREE.Vector3(0, 0.72, 0.7).normalize().multiplyScalar(dist)));
}

/* ---- interação na cena ---- */
const ray = new THREE.Raycaster();
const ponteiro = new THREE.Vector2();
const planoChao = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let movendo = null; // { id, desloc }
function raio(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ponteiro, camera);
}
function acertar3D(e) {
    raio(e);
    const grupos = IDS3D.map((id) => INST3D[id].grupo).filter((g) => g.visible);
    // o raycast do three.js também acerta malhas escondidas (marcadores de dedo, baquetas, rótulos ocultos): ignora
    const hits = ray.intersectObjects(grupos, true).filter((h) => h.object.isMesh && visivel(h.object));
    let primeiro = null;
    for (const h of hits) {
        let o = h.object;
        while (o && !o.userData.inst) o = o.parent;
        if (!o) continue;
        const r = { id: o.userData.inst, u: h.object.userData.inst ? h.object.userData : o.userData, ponto: h.point, dist: h.distance };
        if (!primeiro) primeiro = r;
        if (r.u.midi != null || r.u.peca) {
            // de ângulos rasantes o corpo fica na frente das teclas/cordas: um alvo de nota logo atrás dele vale
            if (r === primeiro || (r.id === primeiro.id && r.dist - primeiro.dist < 0.9)) return r;
            break;
        }
    }
    return primeiro;
}
function visivel(o) {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
}
let clique = null;
/*
 * Nota segurada: soa enquanto o botão estiver apertado. Deslizando com o botão apertado:
 *  - nos alvos de nota (teclas, trastes, barras, botões de nota) a nota anda de alvo em alvo;
 *  - no corpo de um instrumento melódico, a altura acompanha a posição ao longo dele, sem degraus
 *    (sopros e cordas de arco deslizam de verdade; os outros reatacam a cada semitom).
 */
let deslize = null;
const caixas = new Map();
function notaPeloCorpo(id, ponto) {
    const I = T.INSTRUMENTOS[id];
    if (!I || I.perc || !ponto) return null;
    let cx = caixas.get(id);
    if (!cx) { cx = new THREE.Box3().setFromObject(INST3D[id].grupo); caixas.set(id, cx); }
    const tam = cx.getSize(new THREE.Vector3());
    const eixo = tam.x >= tam.z ? 'x' : 'z';
    const frac = Math.min(1, Math.max(0, (ponto[eixo] - cx.min[eixo]) / (tam[eixo] || 1)));
    const meio = Math.round((I.min + I.max) / 2);
    const lo = Math.max(I.min, meio - 12), hi = Math.min(I.max, lo + 24);
    return lo + frac * (hi - lo); // pode ser fracionária: o glissando contínuo usa o meio-termo
}
function comecarNota(id, nota, alturaReal) {
    const { c: ac, mestre } = S.audio();
    const timbre = T.INSTRUMENTOS[id]?.timbre || 'piano';
    const voz = S.segurarNota(ac, mestre, timbre, alturaReal ?? nota.midi, 0.6);
    tocarInstrumento(id, nota, { semSom: true });
    return voz;
}
function pararNota() {
    if (!deslize) return;
    if (grav) fecharNotasGravadas(deslize.id);
    deslize.voz?.soltar();
    deslize = null;
    controles.enabled = true;
}
renderer.domElement.addEventListener('pointerdown', (e) => {
    controles.mouseButtons.LEFT = e.shiftKey ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    if (e.button !== 0) return;
    fecharFicha();
    if (movendo) {
        movendo = null;
        marcarAlterado();
        aviso('Instrumento posicionado.');
        e.stopPropagation();
        return;
    }
    if (preencher?.clicar(e)) return; // modo preencher: o clique pergunta sobre a nota/parte (no soltar)
    if (e.shiftKey) return;
    caixas.clear(); // instrumentos podem ter sido movidos ou trocados de foco
    const h = acertar3D(e);
    clique = { x: e.clientX, y: e.clientY, h };
    if (!h) return;
    const u = h.u;
    let nota = null, altura = null, corpo = false;
    if (u.peca) nota = { ...u, peca: u.peca === 'chimbal' && e.altKey ? 'chimbalAberto' : u.peca };
    else if (u.midi != null) nota = u;
    else {
        altura = notaPeloCorpo(h.id, h.ponto);
        if (altura == null) return;
        nota = { inst: h.id, midi: Math.round(altura) };
        corpo = true;
    }
    pararNota();
    controles.enabled = false;
    if (nota.peca) { tocarInstrumento(h.id, nota); deslize = { id: h.id, ultima: nota, voz: null, corpo: false }; }
    else deslize = { id: h.id, ultima: nota, voz: comecarNota(h.id, nota, altura), corpo };
    try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ }
}, { capture: true });
renderer.domElement.addEventListener('pointermove', (e) => {
    if (deslize) {
        if (!e.buttons) { pararNota(); return; }
        const h = acertar3D(e);
        if (!h || h.id !== deslize.id) return;
        const u = h.u;
        let nova, altura = null;
        if (u.peca) nova = u;
        else if (u.midi != null) nova = u;
        else { altura = notaPeloCorpo(h.id, h.ponto); if (altura == null) return; nova = { inst: h.id, midi: Math.round(altura) }; }
        const mesma = (nova.peca || nova.midi) === (deslize.ultima.peca || deslize.ultima.midi);
        if (deslize.voz?.deslizar && nova.midi != null) {
            // contínuo: a altura segue o mouse (meio-termo no corpo; nota exata nos alvos)
            deslize.voz.deslizar(altura ?? nova.midi, altura != null ? 0.03 : 0.06);
            if (!mesma) tocarInstrumento(h.id, nova, { semSom: true });
        } else if (!mesma) {
            if (nova.peca) { deslize.voz?.soltar(); deslize.voz = null; tocarInstrumento(h.id, nova); }
            else { deslize.voz?.soltar(); deslize.voz = comecarNota(h.id, nova, nova.midi); }
        }
        deslize.ultima = nova;
        return;
    }
    if (!movendo) return;
    raio(e);
    const p = new THREE.Vector3();
    if (ray.ray.intersectPlane(planoChao, p)) {
        const g = INST3D[movendo.id].grupo;
        g.position.set(p.x - movendo.desloc.x, 0, p.z - movendo.desloc.z);
        estado.cena[movendo.id].x = Math.round(g.position.x * 10) / 10;
        estado.cena[movendo.id].z = Math.round(g.position.z * 10) / 10;
        caixas.delete(movendo.id);
    }
});
window.addEventListener('pointerup', (e) => {
    preencher?.soltar(e);
    pararNota();
    controles.enabled = true;
    if (!clique || e.button !== 0) return;
    const c = clique;
    clique = null;
    // a bateria tem partes sem som (banco, estantes): clicar nelas abre a ficha
    if (Math.hypot(e.clientX - c.x, e.clientY - c.y) > 5 || !c.h) return;
    const u = c.h.u;
    if (u.midi == null && !u.peca && notaPeloCorpo(c.h.id, c.h.ponto) == null) fichaInstrumento(c.h.id, e.clientX, e.clientY);
});
window.addEventListener('pointercancel', pararNota);
window.addEventListener('blur', pararNota);
renderer.domElement.addEventListener('dblclick', (e) => {
    if (preencher?.ativo()) return;
    const h = acertar3D(e);
    if (h) definirFoco(h.id);
});

function fichaInstrumento(id, x, y) {
    const I = T.INSTRUMENTOS[id];
    const c = estado.cena[id] || {};
    const det = c.det;
    const linhas = [['Família', I.familia], ['Tessitura', T.textoExtensao(I)], ['Afinação', I.afinacao], ['Transposição', T.textoTransposicao(I)], ['Clave', T.nomeClaveInstrumento(I)]];
    const u = ultimaNota[id];
    if (u) linhas.push(['Última nota', u.peca ? T.PECAS[u.peca].nome : `${T.nomeDuplo(T.soletrarMidi(u.midi, 0))} · ${T.hz(u.midi)}`]);
    const extra = INST3D[id].descricao?.() || INST3D[id].info;
    if (extra) linhas.push(['Posição', extra]);
    for (const k of det?.campos || []) linhas.push([k.chave, k.valor]);
    const acoes = [{ rotulo: 'Focar câmera', acao: () => { fecharFicha(); definirFoco(id); } }];
    if (!somenteLeitura) acoes.push({ rotulo: '+ Pauta deste instrumento', acao: () => { fecharFicha(); P.adicionarPauta(id); } });
    mostrarFicha(x, y, { titulo: det?.nome || I.nome, subtitulo: I.familia + (det?.subtitulo ? ' · ' + det.subtitulo : ''), linhas, texto: I.som + (det?.nota ? ' — ' + det.nota : ''), acoes });
}

menuContexto(renderer.domElement, (e) => {
    const h = acertar3D(e);
    if (!h) {
        const ocultos = IDS3D.filter((id) => estado.cena[id]?.oculto);
        const itens = [{ titulo: 'Cena' }, { rotulo: 'Vista geral', acao: () => definirFoco('todos') },
            { rotulo: 'Modo preencher', atalho: 'notas e partes', acao: () => preencher.iniciar() },
            { rotulo: 'Teclas do computador…', atalho: 'mapa de notas', acao: configurarTeclas }];
        if (!somenteLeitura) {
            itens.push({ rotulo: 'Adicionar à cena', desativado: !ocultos.length, itens: ocultos.map((id) => ({ rotulo: T.INSTRUMENTOS[id].nome, acao: () => { estado.cena[id].oculto = false; aplicarCena(); montarChips(); marcarAlterado(); } })) });
            itens.push({ rotulo: 'Restaurar posições', acao: () => { for (const id of IDS3D) Object.assign(estado.cena[id], { x: CENA_PADRAO[id].x, z: CENA_PADRAO[id].z, escala: CENA_PADRAO[id].escala }); aplicarCena(); marcarAlterado(); } });
            itens.push({ rotulo: gravando ? 'Parar de gravar' : 'Gravar (todos os instrumentos)', acao: alternarGravar });
        }
        return itens;
    }
    const id = h.id;
    const I = T.INSTRUMENTOS[id];
    const c = estado.cena[id];
    const itens = [{ titulo: I.nome }, { rotulo: 'Ver ficha', acao: () => fichaInstrumento(id, e.clientX, e.clientY) }, { rotulo: 'Focar câmera', acao: () => definirFoco(id) }];
    if (h.u.midi != null || h.u.peca) itens.push({ rotulo: 'Tocar esta nota', acao: () => tocarInstrumento(id, h.u) });
    if (somenteLeitura) return itens;
    const mudar = (f) => { f(); aplicarCena(); marcarAlterado(); };
    itens.push(
        { rotulo: 'Colorir', itens: [...PALETA.slice(1, 11).map((cor) => ({ rotulo: cor, cor, acao: () => mudar(() => { c.cor = cor; }) })),
            { rotulo: 'Outra cor…', acao: async () => { const cor = await pedirCor(c.cor || '#8fb3ff'); if (cor) mudar(() => { c.cor = cor; }); } },
            { rotulo: 'Cor original', acao: () => mudar(() => { delete c.cor; }) }] },
        { rotulo: 'Aumentar', atalho: '+15%', acao: () => mudar(() => { c.escala = Math.min(3, (c.escala || 1) * 1.15); }) },
        { rotulo: 'Reduzir', atalho: '−15%', acao: () => mudar(() => { c.escala = Math.max(0.3, (c.escala || 1) / 1.15); }) },
        { rotulo: 'Mover', acao: () => {
            const g = INST3D[id].grupo;
            movendo = { id, desloc: new THREE.Vector3(h.ponto.x - g.position.x, 0, h.ponto.z - g.position.z) };
            aviso('Mova o mouse e clique para soltar o instrumento.');
        } },
        { rotulo: 'Detalhar…', acao: async () => {
            const d = c.det || {};
            const r = await pedirDetalhes({ titulo: I.nome, nome: d.nome, subtitulo: d.subtitulo, nota: d.nota, campos: d.campos || [] });
            if (r) { c.det = r; marcarAlterado(); }
        } },
        { rotulo: '+ Pauta deste instrumento', acao: () => P.adicionarPauta(id) },
        '-',
        { rotulo: 'Remover da cena', perigo: true, acao: () => mudar(() => { c.oculto = true; if (estado.foco === id) estado.foco = 'todos'; montarChips(); }) },
    );
    return itens;
});

/* ---- teclado do computador ----
 * Mapa { tecla: semitons a partir do Dó da oitava atual }. Padrão: A W S E D F T G Y H U J K O L P Ç (Dó a Mi da oitava de cima).
 * Cada pessoa pode trocar (botão direito › "Teclas do computador…"): salvo na conta (users.teclas_musica) ou, sem conta, no navegador.
 */
const MAPA_PADRAO = Object.fromEntries(['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k', 'o', 'l', 'p', 'ç'].map((k, i) => [k, i]));
const cenaEl = document.getElementById('mus-cena');
const NOMES_SEMI = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
const nomeSemi = (s) => NOMES_SEMI[((s % 12) + 12) % 12] + (s < 0 ? ' (oitava de baixo)' : s >= 24 ? ' (+2 oitavas)' : s >= 12 ? ' (oitava de cima)' : '');
let mapaTeclas = (() => {
    try {
        const daConta = cenaEl?.dataset.teclas ? JSON.parse(cenaEl.dataset.teclas) : null;
        if (daConta && Object.keys(daConta).length) return daConta;
        const local = JSON.parse(localStorage.getItem('af-teclas-musica') || 'null');
        if (local && Object.keys(local).length) return local;
    } catch (e) { /* mapa inválido: padrão */ }
    return { ...MAPA_PADRAO };
})();
const teclaNormal = (k) => (k === ';' ? 'ç' : String(k || '').toLowerCase());

async function configurarTeclas() {
    const fundo = document.createElement('div');
    fundo.className = 'janela-fundo';
    const opcoes = (sel) => Array.from({ length: 37 }, (_, i) => i - 12).map((s) => `<option value="${s}" ${s === sel ? 'selected' : ''}>${nomeSemi(s)}</option>`).join('');
    const linha = (k, s) => `<div class="mus-tecla-linha"><input class="mus-tecla-k mono" maxlength="1" value="${k === '"' ? '&quot;' : k.replace(/[<>&]/g, '')}" aria-label="Tecla" placeholder="?"><select aria-label="Nota">${opcoes(s)}</select><button type="button" class="botao botao-fantasma botao-pequeno" data-rem aria-label="Remover">×</button></div>`;
    const montar = (m) => Object.entries(m).sort((a, b) => a[1] - b[1]).map(([k, s]) => linha(k, s)).join('');
    fundo.innerHTML = `<form class="janela" style="max-width:440px">
        <h3>Teclas do computador</h3>
        <p class="pequeno">Cada tecla toca uma nota a partir do Dó da oitava atual do instrumento (Z e X continuam trocando a oitava). Clique no campo da tecla e aperte a tecla que quiser.</p>
        <div class="mus-teclas-lista">${montar(mapaTeclas)}</div>
        <div class="lab-linha"><button type="button" class="botao botao-fantasma botao-pequeno" data-mais>+ Tecla</button><button type="button" class="botao botao-fantasma botao-pequeno" data-padrao>Restaurar padrão</button></div>
        <p class="pequeno" data-msg>${cenaEl?.dataset.teclasSalvar ? 'Fica salvo na sua conta.' : 'Sem conta, fica salvo só neste navegador.'}</p>
        <div class="janela-acoes"><button type="button" class="botao botao-fantasma botao-pequeno" data-cancelar>Cancelar</button><button class="botao botao-pequeno">Salvar</button></div>
    </form>`;
    document.body.appendChild(fundo);
    const form = fundo.querySelector('form'), lista = form.querySelector('.mus-teclas-lista'), msg = form.querySelector('[data-msg]');
    const fechar = () => fundo.remove();
    fundo.addEventListener('pointerdown', (e) => { if (e.target === fundo) fechar(); });
    form.querySelector('[data-cancelar]').onclick = fechar;
    form.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); return fechar(); }
        const campo = e.target.closest('.mus-tecla-k');
        if (campo && e.key.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); campo.value = teclaNormal(e.key); campo.nextElementSibling.focus(); }
    });
    form.addEventListener('click', (e) => {
        if (e.target.closest('[data-rem]')) e.target.closest('.mus-tecla-linha').remove();
        if (e.target.closest('[data-mais]')) { lista.insertAdjacentHTML('beforeend', linha('', 0)); lista.lastElementChild.querySelector('input').focus(); }
        if (e.target.closest('[data-padrao]')) lista.innerHTML = montar(MAPA_PADRAO);
    });
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const novo = {};
        for (const l of lista.querySelectorAll('.mus-tecla-linha')) {
            const k = teclaNormal(l.querySelector('input').value.trim());
            if (!k) continue;
            if (k === 'z' || k === 'x') { msg.textContent = 'Z e X são das oitavas: escolha outra tecla.'; return; }
            if (k in novo) { msg.textContent = `A tecla "${k}" aparece duas vezes.`; return; }
            novo[k] = parseInt(l.querySelector('select').value, 10);
        }
        if (!Object.keys(novo).length) { msg.textContent = 'Coloque pelo menos uma tecla (ou restaure o padrão).'; return; }
        mapaTeclas = novo;
        try { localStorage.setItem('af-teclas-musica', JSON.stringify(novo)); } catch (err) { /* sem storage */ }
        if (cenaEl?.dataset.teclasSalvar) {
            try {
                const r = await fetch(cenaEl.dataset.teclasSalvar, { method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '' }, body: JSON.stringify({ teclas: novo }) });
                if (!r.ok) throw new Error(r.status);
                cenaEl.dataset.teclas = JSON.stringify(novo);
            } catch (err) { aviso('Mapa salvo neste navegador, mas não na conta (sem conexão?).', 'erro'); fechar(); return; }
        }
        aviso('Mapa de teclas salvo.');
        fechar();
    });
    setTimeout(() => lista.querySelector('input')?.focus(), 30);
}
const BASE_OITAVA = { piano: 60, violao: 48, baixo: 36, flautaDoce: 72, xilofone: 72, violino: 60, trompete: 60, saxAlto: 60, kalimba: 60 };
const oitavas = {};
const seguras = new Set();
const instAtivo = () => (estado.foco !== 'todos' ? estado.foco : ultimoInst);
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea, #mus-partitura, .janela')) return;
    if (live.ativo && liveKeydown(e)) return;
    const k = e.key.toLowerCase();
    if (k === 'escape' && movendo) { movendo = null; aplicarCena(); return; }
    const id = instAtivo();
    const I = T.INSTRUMENTOS[id];
    if (I.perc) {
        const peca = Object.entries(T.PECAS).find(([, p]) => p.tecla === k)?.[0];
        if (!peca || e.repeat) return;
        tocarInstrumento(id, { inst: id, peca });
        return;
    }
    const base = oitavas[id] ?? BASE_OITAVA[id] ?? 60;
    if (k === 'z' || k === 'x') {
        const nova = base + (k === 'z' ? -12 : 12);
        if (nova + 16 < I.min || nova > I.max) return;
        oitavas[id] = nova;
        aviso(`${I.nome}: oitava a partir de C${nova / 12 - 1}`);
        return;
    }
    const i = mapaTeclas[teclaNormal(k)];
    if (i == null || e.repeat || seguras.has(k)) return;
    seguras.add(k);
    const midi = base + i;
    if (midi < I.min || midi > I.max) return aviso(`Fora da extensão do ${I.nome}.`, 'erro');
    tocarInstrumento(id, { inst: id, midi }, { tecla: 'k:' + k });
    teclaNota.set(k, { id, midi });
});
const teclaNota = new Map(); // tecla segura -> nota (para a gravação saber quando ela foi solta)
document.addEventListener('keyup', (e) => {
    if (live.ativo && liveKeyup(e)) return;
    const k = e.key.toLowerCase();
    seguras.delete(k);
    soltarTecla('k:' + k);
    const n = teclaNota.get(k); teclaNota.delete(k);
    if (n && grav) fecharNotasGravadas(n.id, n.midi);
});


/* ---- Live Touch ----
 * O teclado físico inteiro (por e.code, vale para qualquer layout) vira o instrumento escolhido:
 * graves à esquerda e nas fileiras de baixo, agudos à direita e nas de cima.
 * Fileira Z = notas naturais e fileira A = sustenidos (no meio delas, como no piano); Q = naturais e números = sustenidos, uma região acima.
 * O piano começa no Dó3; os outros, na nota natural mais grave do instrumento.
 * ← → mudam a oitava; cada tecla pode ser trocada no painel (clique na nota e aperte a tecla nova). Salvo no navegador por instrumento.
 */
const LT_NAT_BAIXO = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', 'IntlRo'];
const LT_SUS_BAIXO = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Backslash'];
const LT_NAT_ALTO = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'];
const LT_SUS_ALTO = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const LT_BRANCAS = [0, 2, 4, 5, 7, 9, 11];
const live = { ativo: false, inst: 'piano', desloc: 0, seguras: new Map(), painel: null, esperando: null };
const rotuloCode = (c) => ({ Comma: ',', Period: '.', Slash: '/', Semicolon: 'Ç', Quote: '~', Backslash: ']', BracketLeft: '´', BracketRight: '[', Minus: '-', Equal: '=', IntlRo: '/', IntlBackslash: '\\' }[c] || c.replace(/^Key|^Digit/, ''));
const nomeMidi = (m) => NOMES_SEMI[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
function liveMapaPadrao(id) {
    const I = T.INSTRUMENTOS[id];
    const mapa = {};
    if (I.perc) return mapa;
    // como num piano, em qualquer instrumento: a fileira Q começa na tecla mais grave (Q = primeira tecla do piano),
    // números = sustenidos entre elas; a fileira Z continua subindo, com a fileira A nos sustenidos
    const max = id === 'piano' ? Math.min(I.max, PIANO_MAX) : I.max;
    const regiao = (nats, sus, inicio) => {
        let m = inicio;
        // sustenido logo antes da 1ª nota da fileira (ex.: Sol♯ antes do Lá do Z) vai na 1ª tecla de sustenido (A)
        if (![0, 5].includes(m % 12) && m - 1 >= I.min && !Object.values(mapa).includes(m - 1)) mapa[sus[0]] = m - 1;
        nats.forEach((c, i) => {
            if (m <= max) mapa[c] = m;
            const salto = [0, 2, 5, 7, 9].includes(m % 12) ? 2 : 1; // Mi→Fá e Si→Dó não têm sustenido entre elas
            if (salto === 2 && sus[i + 1] && m + 1 <= max) mapa[sus[i + 1]] = m + 1;
            m += salto;
        });
        return m;
    };
    let inicio = id === 'piano' ? 48 : I.min;
    while (!LT_BRANCAS.includes(inicio % 12)) inicio++;
    regiao(LT_NAT_BAIXO.slice(0, 10), LT_SUS_BAIXO, regiao(LT_NAT_ALTO, LT_SUS_ALTO, inicio));
    return mapa;
}
function liveMapa(id) {
    try { const m = JSON.parse(localStorage.getItem('af-livetouch4-' + id) || 'null'); if (m && Object.keys(m).length) return m; } catch (e) { /* padrão */ }
    return liveMapaPadrao(id);
}
function liveSalvar(id, m) { try { localStorage.setItem('af-livetouch4-' + id, JSON.stringify(m)); } catch (e) { /* sem storage */ } }
function liveKeydown(e) {
    const I = T.INSTRUMENTOS[live.inst];
    if (live.esperando) {
        e.preventDefault();
        if (e.code === 'Escape') { live.esperando = null; return liveDesenhar(), true; }
        const m = liveMapa(live.inst);
        const antiga = Object.keys(m).find((c) => m[c] === live.esperando.midi);
        const ocupante = m[e.code];
        if (antiga) delete m[antiga];
        if (ocupante != null && antiga) m[antiga] = ocupante; // troca as duas
        m[e.code] = live.esperando.midi;
        liveSalvar(live.inst, m);
        aviso(`${nomeMidi(live.esperando.midi)} agora na tecla ${rotuloCode(e.code)}.`);
        live.esperando = null; liveDesenhar();
        return true;
    }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        live.desloc += e.code === 'ArrowLeft' ? -12 : 12;
        aviso(`Live Touch: ${live.desloc >= 0 ? '+' : ''}${live.desloc / 12} oitava(s)`);
        liveDesenhar();
        return true;
    }
    if (e.code === 'Escape') { liveAlternar(false); return true; }
    if (I.perc) return false; // bateria segue o mapa de peças
    const base = liveMapa(live.inst)[e.code];
    if (base == null) return false;
    e.preventDefault();
    if (e.repeat || live.seguras.has(e.code)) return true;
    const midi = base + live.desloc;
    if (midi < I.min || midi > I.max) { aviso(`Fora da extensão do ${I.nome}.`, 'erro'); return true; }
    live.seguras.set(e.code, midi);
    tocarInstrumento(live.inst, { inst: live.inst, midi }, { tecla: 'c:' + e.code });
    live.painel?.querySelector(`[data-code="${e.code}"]`)?.classList.add('tocando');
    return true;
}
function liveKeyup(e) {
    const midi = live.seguras.get(e.code);
    if (midi == null) return false;
    live.seguras.delete(e.code);
    soltarTecla('c:' + e.code);
    live.painel?.querySelector(`[data-code="${e.code}"]`)?.classList.remove('tocando');
    if (grav) fecharNotasGravadas(live.inst, midi);
    return true;
}
function liveRotular() {
    if (!live.ativo) return;
    const m = liveMapa(live.inst), porMidi = new Map();
    for (const [c, n] of Object.entries(m)) if (!porMidi.has(n + live.desloc)) porMidi.set(n + live.desloc, rotuloCode(c));
    if (live.inst === 'piano') {
        for (const [midi, t] of teclas) {
            const r = t.userData.rotulo, txt = porMidi.get(midi);
            if (!txt) { r.visible = false; continue; }
            r.material.map = textura(txt, preta(midi) ? '#8fb3ff' : '#ffd166'); r.material.needsUpdate = true; r.visible = true;
        }
    } else if (live.inst === 'violao') {
        for (const { marcador, rotulo: r } of casas.values()) { marcador.visible = false; r.visible = false; }
        for (const [midi, txt] of porMidi) {
            const pos = posicaoNoViolao(midi); const c = pos && casas.get(pos.corda + ':' + pos.traste); if (!c) continue;
            c.marcador.material.color.set('#ffd166'); c.marcador.visible = true;
            c.rotulo.material.map = textura(txt, '#ffd166'); c.rotulo.material.needsUpdate = true; c.rotulo.visible = true;
        }
    }
}
window.__ltRotular = liveRotular;
function liveDesenhar() {
    destacar();
    if (!live.painel) return;
    const m = liveMapa(live.inst);
    const fileira = (codes, preta) => `<div class="lt-fileira ${preta ? 'lt-pretas' : ''}">${codes.map((c) => {
        const n = m[c];
        const ok = n != null;
        const esp = live.esperando && ok && live.esperando.midi === n;
        return `<button type="button" class="lt-tecla ${ok ? '' : 'lt-vazia'} ${ok && !LT_BRANCAS.includes(((n % 12) + 12) % 12) ? 'lt-sus' : ''} ${esp ? 'lt-esperando' : ''}" data-code="${c}" ${ok ? `data-midi="${n}"` : 'disabled'} title="${ok ? 'Clique e aperte outra tecla para trocar' : ''}"><b>${rotuloCode(c)}</b><span>${ok ? nomeMidi(n + live.desloc) : ''}</span></button>`;
    }).join('')}</div>`;
    const extras = Object.keys(m).filter((c) => ![...LT_NAT_BAIXO, ...LT_SUS_BAIXO, ...LT_NAT_ALTO, ...LT_SUS_ALTO].includes(c));
    const opts = IDS3D.filter((id) => !T.INSTRUMENTOS[id].perc).map((id) => `<option value="${id}" ${id === live.inst ? 'selected' : ''}>${T.INSTRUMENTOS[id].nome}</option>`).join('');
    live.painel.innerHTML = `<div class="lt-topo"><strong>🎹 Live Touch</strong>
        <label>Instrumento <select data-lt-inst>${opts}</select></label>
        <span class="pequeno">← → oitava · clique numa nota e aperte a tecla nova para trocar · Esc sai</span>
        <button type="button" class="botao botao-fantasma botao-pequeno" data-lt-ocultar>${live.painel.classList.contains('lt-mini') ? 'Mostrar teclas' : 'Ocultar teclas'}</button>
        <button type="button" class="botao botao-fantasma botao-pequeno" data-lt-padrao>Restaurar</button>
        <button type="button" class="botao botao-fantasma botao-pequeno" data-lt-sair>Sair</button></div>
        <div class="lt-teclado">${fileira(LT_SUS_ALTO, true)}${fileira(LT_NAT_ALTO)}${fileira(LT_SUS_BAIXO, true)}${fileira(LT_NAT_BAIXO)}
        ${extras.length ? `<div class="lt-fileira">${extras.map((c) => `<button type="button" class="lt-tecla" data-code="${c}" data-midi="${m[c]}"><b>${rotuloCode(c)}</b><span>${nomeMidi(m[c] + live.desloc)}</span></button>`).join('')}</div>` : ''}</div>`;
}
function liveAlternar(ligar = !live.ativo) {
    live.ativo = ligar;
    document.getElementById('mus-live')?.classList.toggle('ativo', ligar);
    if (!ligar) { live.painel?.remove(); live.painel = null; live.esperando = null; live.seguras.clear(); destacar(); return; }
    const foco = instAtivo();
    if (foco && !T.INSTRUMENTOS[foco]?.perc) live.inst = foco;
    live.desloc = 0;
    live.painel = document.createElement('div');
    live.painel.className = 'lt-painel';
    palco.appendChild(live.painel);
    live.painel.addEventListener('click', (e) => {
        if (e.target.closest('[data-lt-sair]')) return liveAlternar(false);
        if (e.target.closest('[data-lt-padrao]')) { localStorage.removeItem('af-livetouch4-' + live.inst); liveDesenhar(); return aviso('Mapa do Live Touch restaurado.'); }
        if (e.target.closest('[data-lt-ocultar]')) { live.painel.classList.toggle('lt-mini'); return liveDesenhar(); }
        const t = e.target.closest('.lt-tecla[data-midi]');
        if (t) { live.esperando = { midi: +t.dataset.midi }; liveDesenhar(); aviso(`Aperte a nova tecla para ${nomeMidi(+t.dataset.midi)} (Esc cancela).`); t.blur(); }
    });
    live.painel.addEventListener('change', (e) => {
        if (e.target.matches('[data-lt-inst]')) { live.inst = e.target.value; live.desloc = 0; definirFoco(live.inst); liveDesenhar(); e.target.blur(); }
    });
    definirFoco(live.inst);
    liveDesenhar();
    aviso('Live Touch ligado: o teclado inteiro toca o ' + T.INSTRUMENTOS[live.inst].nome + '.');
}
document.getElementById('mus-live')?.addEventListener('click', (e) => { liveAlternar(); e.currentTarget.blur(); });


/* ---- Partituras: importar (.musicxml/.mid) e Guia ----
 * Guia: escolhe uma pauta e mostra nota por nota onde tocar: barras caem sobre o lugar da nota no instrumento 3D
 * (tecla do piano, casa do violão, lâmina/barra; nos sopros, uma faixa junto ao instrumento), a nota da vez fica realçada
 * e aparece no painel da nota (pauta + nome). Modo "Esperar": só avança quando você toca a nota certa; "No tempo": segue o BPM.
 * "Falar as notas": diz "dó, ré…" em voz alta em vez de precisar ler a partitura.
 */
const guia = { ativo: false, passos: [], i: 0, id: 'piano', modo: 'esperar', falar: false, tocados: new Set(), canvas: null, t0: 0, tickPorSeg: 1, acertos: 0, erros: 0 };
const PARA_3D = { piano: 'piano', pianoEsq: 'piano', harpa: 'piano', violao: 'violao', baixo: 'baixo', flautaDoce: 'flautaDoce', flauta: 'flautaDoce', xilofone: 'xilofone', violino: 'violino', viola: 'violino', cello: 'violino', trompete: 'trompete', trombone: 'trompete', saxAlto: 'saxAlto', saxTenor: 'saxAlto', clarinete: 'saxAlto', kalimba: 'kalimba', voz: 'piano' };
const NOMES_FALA = ['dó', 'dó sustenido', 'ré', 'ré sustenido', 'mi', 'fá', 'fá sustenido', 'sol', 'sol sustenido', 'lá', 'lá sustenido', 'si'];
function falar(txt) {
    if (!guia.falar || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(txt); u.lang = 'pt-BR'; u.rate = 1.15;
    speechSynthesis.speak(u);
}
function guiaPontoTela(id, midi) {
    const v = new THREE.Vector3();
    let obj = null;
    if (id === 'piano') obj = teclas.get(midi);
    else if (id === 'violao') { const p = posicaoNoViolao(midi); if (p) obj = casas.get(p.corda + ':' + p.traste)?.marcador; }
    else obj = INST3D[id].alvos?.find((a) => a.userData?.midi === midi) || null;
    if (obj) obj.getWorldPosition(v);
    else {
        new THREE.Box3().setFromObject(INST3D[id].grupo).getCenter(v);
        const I = T.INSTRUMENTOS[id];
        const k = (midi - (I.min + I.max) / 2) / Math.max(1, I.max - I.min);
        v.x += k * 1.2; // faixa ao lado do instrumento: grave à esquerda
    }
    v.project(camera);
    const r = renderer.domElement.getBoundingClientRect(), pr = palco.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * r.width + r.left - pr.left, y: (1 - v.y) / 2 * r.height + r.top - pr.top };
}
function guiaRealcar() {
    destacar();
    const passo = guia.passos[guia.i];
    if (!passo) return;
    for (const midi of passo.midis) {
        if (guia.id === 'piano') { const t = teclas.get(midi); if (t) { t.material.color.set('#ffb02e'); t.material.emissive?.set(0x553300); } }
        if (guia.id === 'violao') { const p = posicaoNoViolao(midi); const c = p && casas.get(p.corda + ':' + p.traste); if (c) { c.marcador.visible = true; c.rotulo.visible = true; } }
    }
    const u = { inst: guia.id, midi: passo.midis[0] };
    mostrarHud(guia.id, u);
    P.cursorReproducao(passo.tick);
    falar(passo.midis.map((m) => NOMES_FALA[m % 12]).join(', '));
    guiaInfo();
}
function guiaInfo() {
    const el = guia.canvas?.parentElement?.querySelector('.guia-info');
    if (!el) return;
    const passo = guia.passos[guia.i];
    el.innerHTML = passo ? `Nota ${guia.i + 1} de ${guia.passos.length}: <b>${passo.midis.map((m) => { const tr = T.INSTRUMENTOS[guia.inst]?.transp || 0; const esc = T.nomeAltura(T.soletrarMidi(m - tr, 0)) + ' · ' + T.nomeAltura(T.soletrarMidi(m - tr, 0), true); return tr ? esc + ' (escrito)' : esc; }).join(' + ')}</b>${guia.modo === 'esperar' ? ' · toque para avançar' : ''} · acertos ${guia.acertos}${guia.erros ? ' · erros ' + guia.erros : ''}` : `Fim! ${guia.acertos} acertos${guia.erros ? ', ' + guia.erros + ' erros' : ''}.`;
}
function guiaTocou(id, midi) {
    const passo = guia.passos[guia.i];
    if (!passo || guia.modo !== 'esperar') return;
    if (passo.midis.includes(midi)) { guia.tocados.add(midi); }
    else { guia.erros++; guiaInfo(); return; }
    if (passo.midis.every((m) => guia.tocados.has(m))) { guia.acertos++; guiaAvancar(); }
}
function guiaAvancar() {
    guia.i++; guia.tocados.clear();
    if (guia.i >= guia.passos.length) { guiaInfo(); falar('fim'); setTimeout(() => guia.ativo && guia.i >= guia.passos.length && guiaParar(false), 2500); return; }
    guiaRealcar();
}
function guiaDesenhar() {
    if (!guia.ativo || !guia.canvas) return;
    const cv = guia.canvas, ctx = cv.getContext('2d');
    const W = palco.clientWidth, H = palco.clientHeight;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    ctx.clearRect(0, 0, W, H);
    const pxPorTick = 0.12;
    let agora;
    if (guia.modo === 'tempo') {
        agora = (performance.now() - guia.t0) / 1000 * guia.tickPorSeg;
        while (guia.passos[guia.i] && guia.passos[guia.i].tick + Math.max(60, guia.passos[guia.i].dur * 0.5) <= agora) { guia.i++; if (guia.passos[guia.i]) guiaRealcar(); else { guiaInfo(); setTimeout(() => guiaParar(false), 2000); } }
    } else agora = guia.passos[guia.i]?.tick ?? 0;
    for (let k = Math.max(0, guia.i - 1); k < Math.min(guia.passos.length, guia.i + 14); k++) {
        const ps = guia.passos[k];
        for (const midi of ps.midis) {
            const p = guiaPontoTela(guia.id, midi);
            const base = p.y - 8;
            const y1 = base - (ps.tick - agora) * pxPorTick; // fundo da barra (chega na nota quando é a vez)
            const h = Math.max(14, ps.dur * pxPorTick - 4);
            if (y1 < -h || y1 - h > H) continue;
            const vez = k === guia.i;
            ctx.fillStyle = vez ? '#ffb02e' : k < guia.i ? '#ffffff33' : (preta(midi) ? '#5b7cfa' : '#8fb3ff');
            ctx.globalAlpha = vez ? 0.95 : 0.8;
            const w = 16;
            ctx.beginPath(); ctx.roundRect(p.x - w / 2, y1 - h, w, h, 5); ctx.fill();
            ctx.globalAlpha = 1;
            if (vez || k === guia.i + 1) { ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(nomeMidi(midi), p.x, y1 - h - 4); }
            if (vez) { ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 11 + Math.sin(performance.now() / 150) * 2, 0, Math.PI * 2); ctx.stroke(); }
        }
    }
    requestAnimationFrame(guiaDesenhar);
}
function guiaIniciar(pIndice, modo) {
    const comp = P.composicao();
    const pt = comp.pautas[pIndice];
    if (!pt) return aviso('Escolha uma pauta.', 'erro');
    if (T.INSTRUMENTOS[pt.inst]?.perc) return aviso('O guia é para instrumentos de altura definida (não bateria).', 'erro');
    const { notas } = R.eventos(comp);
    const grupos = new Map();
    for (const n of notas) if (n.p === pIndice && n.midi != null) {
        const g = grupos.get(n.tick) || { tick: n.tick, dur: n.dur, midis: [] };
        g.midis.push(n.midi); g.dur = Math.min(g.dur, n.dur); grupos.set(n.tick, g);
    }
    guia.passos = [...grupos.values()].sort((a, b) => a.tick - b.tick);
    if (!guia.passos.length) return aviso('Essa pauta não tem notas.', 'erro');
    if (live.ativo) liveAlternar(false);
    guia.inst = pt.inst;
    guia.id = PARA_3D[pt.inst] || 'piano';
    const cena = estado.cena[guia.id]; if (cena?.oculto) { cena.oculto = false; aplicarCena(); montarChips(); }
    guia.modo = modo; guia.i = 0; guia.acertos = 0; guia.erros = 0; guia.tocados.clear(); guia.ativo = true;
    guia.tickPorSeg = (comp.bpm || 100) * T.PPQ / 60;
    guia.t0 = performance.now() + 1500; // 1,5 s para se preparar
    guia.falar = document.getElementById('mus-guia-falar')?.checked;
    definirFoco(guia.id);
    const caixa = document.createElement('div');
    caixa.className = 'guia-camada';
    caixa.innerHTML = `<canvas></canvas><div class="guia-topo"><span class="guia-info"></span><button type="button" class="botao botao-fantasma botao-pequeno" data-guia-sair>Sair do guia</button></div>`;
    palco.appendChild(caixa);
    guia.canvas = caixa.querySelector('canvas');
    caixa.querySelector('[data-guia-sair]').onclick = () => guiaParar();
    document.getElementById('mus-guia-ir').textContent = '■ Parar guia';
    aviso(`Guia: ${pt.nome} no ${T.INSTRUMENTOS[guia.id].nome}${guia.id !== pt.inst ? ' (instrumento 3D mais próximo)' : ''}. ${modo === 'esperar' ? 'Toque cada nota realçada para avançar.' : 'Siga as barras no tempo.'}`);
    guiaRealcar();
    requestAnimationFrame(guiaDesenhar);
}
function guiaParar(avisar = true) {
    if (!guia.ativo) return;
    guia.ativo = false;
    guia.canvas?.parentElement?.remove(); guia.canvas = null;
    window.speechSynthesis?.cancel();
    destacar();
    const b = document.getElementById('mus-guia-ir'); if (b) b.textContent = '▶ Guia';
    if (avisar) aviso(`Guia encerrado: ${guia.acertos} acertos${guia.erros ? ', ' + guia.erros + ' erros' : ''}.`);
}
function guiaMontarPautas() {
    const sel = document.getElementById('mus-guia-pauta');
    if (!sel) return;
    const comp = P.composicao();
    const atual = sel.value;
    sel.innerHTML = comp.pautas.map((pt, i) => `<option value="${i}">${(pt.nome || T.INSTRUMENTOS[pt.inst]?.nome || 'Pauta ' + (i + 1)).replace(/[<>&]/g, '')}</option>`).join('');
    if (atual && +atual < comp.pautas.length) sel.value = atual;
}
document.getElementById('mus-guia-pauta')?.addEventListener('focus', guiaMontarPautas);
document.getElementById('mus-guia-ir')?.addEventListener('click', () => {
    if (guia.ativo) return guiaParar();
    guiaMontarPautas();
    guiaIniciar(+document.getElementById('mus-guia-pauta').value || 0, document.getElementById('mus-guia-modo').value);
});
document.getElementById('mus-guia-falar')?.addEventListener('change', (e) => { guia.falar = e.target.checked; if (guia.falar) falar('vou falar as notas'); });
document.getElementById('mus-imp-btn')?.addEventListener('click', () => document.getElementById('mus-imp-arq').click());
document.getElementById('mus-imp-arq')?.addEventListener('change', async (e) => {
    const arq = e.target.files[0]; e.target.value = '';
    if (!arq) return;
    try {
        const IMP = await import('./musica-importar.js' + V);
        const comp = await IMP.lerArquivo(arq, document.getElementById('mus-imp-inst').value);
        if (somenteLeitura) return aviso('Este laboratório está só para leitura.', 'erro');
        P.definir(comp);
        marcarAlterado();
        guiaMontarPautas();
        aviso(`"${comp.titulo}" importada: ${comp.pautas.length} pauta(s), ${comp.n} compassos. Use ▶ Guia para aprender nota por nota.`);
    } catch (err) { console.error(err); aviso('Não consegui importar: ' + err.message, 'erro'); }
});

/* ---- laço de desenho ---- */
function redimensionar() {
    const w = palco.clientWidth, h = palco.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    // o painel inferior cobre a parte de baixo do palco: centraliza a cena na área livre
    const seq = document.getElementById('mus-seq');
    const coberto = seq ? Math.min(h * 0.6, seq.offsetHeight) : 0;
    camera.aspect = w / (h + coberto);
    camera.fov = Math.min(80, 42 * (h + coberto) / Math.max(1, h - coberto));
    if (coberto > 0) camera.setViewOffset(w, h + coberto, 0, coberto, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
}
new ResizeObserver(redimensionar).observe(palco);
new ResizeObserver(redimensionar).observe(document.getElementById('mus-seq'));
redimensionar();

const relogio = new THREE.Clock();
renderer.setAnimationLoop(() => {
    const dt = Math.min(0.5, relogio.getDelta());
    const t = relogio.elapsedTime;
    for (const id of IDS3D) if (INST3D[id].grupo.visible) INST3D[id].animar?.(t);
    if (voo) {
        const k = 1 - Math.exp(-dt * 4.5);
        camera.position.lerp(voo.pos, k);
        controles.target.lerp(voo.alvo, k);
        if (camera.position.distanceTo(voo.pos) < 0.05) voo = null;
    }
    controles.update();
    if (palcoRaiz.dataset.vista !== 'partitura') renderer.render(cena, camera);
});

/* ======================= painel ======================= */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const selTonica = $('mus-tonica'), selEscala = $('mus-escala'), selAcTon = $('mus-ac-tonica'), selAcTipo = $('mus-ac-tipo');
TONICAS.forEach((n) => selTonica.add(new Option(n, n)));
Object.entries(ESCALAS).forEach(([k, v]) => selEscala.add(new Option(v.nome, k)));
TONICAS_AC.forEach((n) => selAcTon.add(new Option(n, n)));
Object.entries(ACORDES).forEach(([k, v]) => selAcTipo.add(new Option(v.nome, k)));

function montarChips() {
    const box = $('mus-instrumento');
    box.innerHTML = '';
    for (const id of ['todos', ...IDS3D]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'lab-chip' + (estado.foco === id ? ' ativo' : '') + (id !== 'todos' && estado.cena[id]?.oculto ? ' fora' : '');
        b.textContent = id === 'todos' ? 'Todos' : T.INSTRUMENTOS[id].nome.replace(' soprano', '').replace(' em Mi♭', '');
        b.title = id === 'todos' ? 'Vista geral' : 'Focar a câmera (duplo clique no modelo também)';
        b.addEventListener('click', () => definirFoco(id));
        box.appendChild(b);
    }
    const id = estado.foco;
    $('mus-foco-info').textContent = id === 'todos'
        ? 'Clique num instrumento para tocar; clique no corpo para ver a ficha.'
        : `${T.INSTRUMENTOS[id].nome}: ${T.textoExtensao(T.INSTRUMENTOS[id])}. ${T.INSTRUMENTOS[id].perc ? 'Teclas A S D F G H J K L tocam as peças (Alt+clique no chimbal: aberto).' : 'Teclas A W S E D… tocam; Z/X mudam a oitava.'}`;
}
function definirFoco(id) {
    if (id !== 'todos' && estado.cena[id]?.oculto) { estado.cena[id].oculto = false; }
    estado.foco = id;
    if (id !== 'todos') { ultimoInst = id; S.preparar(T.INSTRUMENTOS[id]?.timbre); }
    marcarAlterado();
    aplicarCena();
    montarChips();
    focar(id);
}

function chipNota(n, cor, extra = '') {
    const s = document.createElement('span');
    s.className = 'mus-nota';
    s.style.setProperty('--c', cor);
    s.textContent = n;
    if (extra) { const sm = document.createElement('small'); sm.textContent = extra; s.appendChild(sm); }
    return s;
}

const formulaPasso = (d) => ({ 1: 'S', 2: 'T', 3: 'T½', 4: '2T' }[d] || d + 's');

function midisDaEscala(qtd) {
    const graus = ESCALAS[estado.escala].graus.map((g) => g[0]).filter((v, i, a) => a.indexOf(v) === i);
    const pc = parseNome(estado.tonica).pc;
    const base = 60 + pc - (pc > 6 ? 12 : 0);
    const out = [];
    for (let i = 0; out.length < qtd; i++) out.push(base + graus[i % graus.length] + 12 * Math.floor(i / graus.length));
    return out;
}

function atualizarEscala() {
    const esc2 = ESCALAS[estado.escala];
    const notas = soletrar(estado.tonica, esc2.graus);
    const box = $('mus-escala-notas');
    box.innerHTML = '';
    notas.forEach((n, i) => box.appendChild(chipNota(n.nome, CORES_GRAU[i % CORES_GRAU.length], n.int)));
    const semis = esc2.graus.map((g) => g[0]);
    const passos = semis.map((s, i) => ((i + 1 < semis.length ? semis[i + 1] : 12) - s)).filter((d) => d > 0);
    $('mus-formula').textContent = 'Fórmula: ' + passos.map(formulaPasso).join(' ');

    const campo = $('mus-campo');
    campo.innerHTML = '';
    const heptatonica = esc2.graus.length === 7;
    $('mus-campo-bloco').hidden = !heptatonica;
    if (heptatonica) {
        notas.forEach((n, i) => {
            const terca = notas[(i + 2) % 7], quinta = notas[(i + 4) % 7];
            const i3 = (terca.pc - n.pc + 12) % 12, i5 = (quinta.pc - n.pc + 12) % 12;
            let tipo = 'maior', suf = '', rom = ROMANOS[i];
            if (i3 === 3 && i5 === 7) { tipo = 'menor'; suf = 'm'; rom = rom.toLowerCase(); }
            else if (i3 === 3 && i5 === 6) { tipo = 'dim'; suf = 'º'; rom = rom.toLowerCase() + 'º'; }
            else if (i3 === 4 && i5 === 8) { tipo = 'aug'; suf = '+'; rom += '+'; }
            const b = document.createElement('button');
            b.type = 'button';
            b.innerHTML = '<span></span><small></small>';
            b.firstChild.textContent = n.nome + suf;
            b.lastChild.textContent = rom;
            b.title = 'Ver e ouvir ' + n.nome + suf;
            b.addEventListener('click', () => {
                const nomeCifra = LETRAS[n.letra] + ACID[String(n.acid)];
                estado.acorde = { tonica: equivalente(nomeCifra), tipo };
                estado.mostrar = 'acorde';
                marcarAlterado();
                sincronizarControles();
                atualizarAcorde();
                tocarAcorde(false);
            });
            campo.appendChild(b);
        });
    }
    reconstruirGrade();
    destacar();
}

function equivalente(nome) {
    if (TONICAS_AC.includes(nome)) return nome;
    const pc = parseNome(nome.replace('𝄪', '♯♯').replace('𝄫', '♭♭')).pc;
    return TONICAS_AC.find((n) => parseNome(n).pc === pc);
}

/* ---- acordes e digitação no violão ---- */
let acordeAtual = { notas: [], digitacao: null, midis: [] };

function procurarDigitacao(pcs, raiz, quintaOpcional) {
    let melhor = null;
    const obrig = new Set(pcs.filter((p, i) => !(quintaOpcional && i === quintaOpcional)));
    for (let p = 0; p <= 9; p++) {
        const opcoes = CORDAS.map((s) => {
            const o = [-1];
            if (p <= 2 && pcs.includes(s % 12)) o.push(0);
            for (let f = Math.max(1, p); f <= p + 3; f++) if (pcs.includes((s + f) % 12)) o.push(f);
            return o;
        });
        const atual = [];
        const busca = (i, tocou) => {
            if (i === 6) {
                const tocadas = atual.filter((f) => f >= 0);
                if (tocadas.length < Math.min(4, pcs.length + 1) && tocadas.length < 3) return;
                const presentes = new Set(atual.map((f, k) => (f >= 0 ? (CORDAS[k] + f) % 12 : null)).filter((x) => x !== null));
                for (const o of obrig) if (!presentes.has(o)) return;
                const presas = atual.filter((f) => f > 0);
                const minF = presas.length ? Math.min(...presas) : 0;
                const dedos = presas.filter((f) => f > minF).length + (presas.some((f) => f === minF) ? 1 : 0);
                if (dedos > 4) return;
                // pestana: se a nota mais grave está na casa mínima e há outras nessa casa, o dedo cobre as cordas de cima
                const iGrave = atual.findIndex((f) => f >= 0);
                if (atual[iGrave] > 0 && atual[iGrave] === minF && presas.filter((f) => f === minF).length > 1
                    && atual.some((f, k) => k > iGrave && f === 0)) return;
                const span = presas.length ? Math.max(...presas) - minF : 0;
                const faltaQuinta = presentes.size < pcs.length ? 2 : 0;
                const custo = p * 3 + span + (6 - tocadas.length) * 4 + faltaQuinta - atual.filter((f) => f === 0).length * 0.5;
                if (!melhor || custo < melhor.custo) melhor = { custo, frets: atual.slice() };
                return;
            }
            for (const f of opcoes[i]) {
                if (f === -1 && tocou) continue; // abafa só cordas graves antes da primeira tocada
                if (f >= 0 && !tocou && (CORDAS[i] + f) % 12 !== raiz) continue; // baixo = fundamental
                atual.push(f);
                busca(i + 1, tocou || f >= 0);
                atual.pop();
            }
        };
        busca(0, false);
    }
    return melhor ? melhor.frets : null;
}

function desenharDiagrama(frets) {
    const box = $('mus-diagrama');
    if (!frets) { box.innerHTML = ''; $('mus-digitacao').textContent = 'Sem digitação simples nas 12 primeiras casas.'; return; }
    const presas = frets.filter((f) => f > 0);
    const minF = presas.length ? Math.min(...presas) : 1;
    const inicio = Math.max(...frets) <= 4 ? 1 : minF;
    const W = 150, H = 170, x0 = 28, y0 = 34, dx = 20, dy = 26;
    let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagrama do acorde">`;
    for (let i = 0; i < 6; i++) s += `<line x1="${x0 + i * dx}" y1="${y0}" x2="${x0 + i * dx}" y2="${y0 + 5 * dy}" stroke="#8a90a6" stroke-width="${1.6 - i * 0.15}"/>`;
    for (let j = 0; j <= 5; j++) s += `<line x1="${x0}" y1="${y0 + j * dy}" x2="${x0 + 5 * dx}" y2="${y0 + j * dy}" stroke="#5b6177" stroke-width="${j === 0 && inicio === 1 ? 5 : 1.2}"/>`;
    if (inicio > 1) s += `<text x="${x0 - 8}" y="${y0 + dy / 2 + 4}" fill="#a3a9bc" font-size="11" text-anchor="end" font-family="monospace">${inicio}ª</text>`;
    frets.forEach((f, i) => {
        const x = x0 + i * dx;
        if (f === -1) s += `<text x="${x}" y="${y0 - 10}" fill="#ff5d73" font-size="13" text-anchor="middle" font-family="monospace">×</text>`;
        else if (f === 0) s += `<circle cx="${x}" cy="${y0 - 14}" r="5" fill="none" stroke="#e7e9f0" stroke-width="1.5"/>`;
        else {
            const pc = (CORDAS[i] + f) % 12;
            const idx = acordeAtual.notas.findIndex((n) => n.pc === pc);
            const cor = CORES_GRAU[Math.max(0, idx) % CORES_GRAU.length];
            s += `<circle cx="${x}" cy="${y0 + (f - inicio + 0.5) * dy}" r="8" fill="${cor}"/>`;
        }
    });
    box.innerHTML = s + '</svg>';
    $('mus-digitacao').textContent = 'Digitação (6ª → 1ª corda): ' + frets.map((f) => (f < 0 ? 'x' : f)).join(' ');
}

function atualizarAcorde() {
    const tipo = ACORDES[estado.acorde.tipo];
    const notas = soletrar(estado.acorde.tonica, tipo.i);
    acordeAtual.notas = notas;
    const raiz = notas[0];
    $('mus-ac-cifra').textContent = raiz.nome + tipo.sufixo;
    const box = $('mus-ac-notas');
    box.innerHTML = '';
    notas.forEach((n, i) => box.appendChild(chipNota(n.nome, CORES_GRAU[i % CORES_GRAU.length], n.int)));
    const pcs = notas.map((n) => n.pc);
    const iQuinta = tipo.i.findIndex(([s]) => s === 7);
    acordeAtual.digitacao = procurarDigitacao(pcs, raiz.pc, iQuinta > 0 ? iQuinta : null);
    const baseMidi = 48 + raiz.pc;
    acordeAtual.midis = tipo.i.map(([s]) => baseMidi + s);
    desenharDiagrama(acordeAtual.digitacao);
    destacar();
}

function tocarAcorde(arpejo) {
    const noViolao = estado.foco === 'violao' && acordeAtual.digitacao;
    const midis = noViolao
        ? acordeAtual.digitacao.map((f, i) => (f >= 0 ? CORDAS[i] + f : null)).filter((m) => m !== null)
        : acordeAtual.midis;
    midis.forEach((m, i) => tocar(m, noViolao ? 'violao' : 'piano', arpejo ? i * 0.18 : i * (noViolao ? 0.025 : 0), arpejo ? 0.6 : 1.4));
}

/* ---- sequenciador de 16 passos ---- */
const BATERIA = [['Bumbo', 'bumbo'], ['Caixa', 'caixa'], ['Chimbal', 'chimbal']];
const gradeEl = $('mus-grade');
let celulas = [];
function reconstruirGrade() {
    const midis = midisDaEscala(8);
    const graus = soletrar(estado.tonica, ESCALAS[estado.escala].graus);
    const unicos = graus.filter((g, i, a) => a.findIndex((x) => x.semi === g.semi) === i);
    gradeEl.innerHTML = '';
    celulas = [];
    const linha = (rotuloTxt, cor, arr, idx, tipo) => {
        const r = document.createElement('div');
        r.className = 'rot';
        r.textContent = rotuloTxt;
        gradeEl.appendChild(r);
        const fila = [];
        for (let s = 0; s < 16; s++) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'mus-cel' + (s % 4 === 0 ? ' tempo' : '') + (arr[s] ? ' on' : '');
            b.style.setProperty('--c', cor);
            b.setAttribute('aria-label', `${rotuloTxt}, passo ${s + 1}`);
            b.addEventListener('click', () => {
                arr[s] = !arr[s];
                b.classList.toggle('on', arr[s]);
                marcarAlterado();
                if (arr[s]) {
                    if (tipo === 'mel') tocar(midis[idx], estado.timbre, 0, 0.3);
                    else { const { c, mestre } = S.audio(); S.tocarPeca(c, mestre, BATERIA[idx][1], c.currentTime + 0.01); }
                }
            });
            gradeEl.appendChild(b);
            fila.push(b);
        }
        celulas.push(fila);
    };
    for (let i = 7; i >= 0; i--) {
        const g = unicos[i % unicos.length];
        const oit = Math.floor(midis[i] / 12) - 1;
        linha(g.nome + oit, CORES_GRAU[(i % unicos.length) % CORES_GRAU.length], estado.grade.melodia[i], i, 'mel');
    }
    const sep = document.createElement('div');
    sep.className = 'sep';
    gradeEl.appendChild(sep);
    BATERIA.forEach(([nome], i) => linha(nome, '#e7e9f0', estado.grade.bateria[i], i, 'bat'));
}

function vozSeq(c, destino, midi, t, d) {
    if (estado.timbre === 'violao') S.tocarNota(c, destino, 'violao', midi, t, d * 1.8, 0.55);
    else S.tocarNota(c, destino, 'piano', midi, t, d * 1.6, 0.42);
}
let seqTocando = false, passo = 0, proximoTempo = 0, intervalo = null;
const filaVisual = [];
function agendar() {
    const { c, mestre } = S.audio();
    const dPasso = 60 / estado.bpm / 4;
    const midis = midisDaEscala(8);
    while (proximoTempo < c.currentTime + 0.12) {
        for (let i = 0; i < 8; i++) {
            if (estado.grade.melodia[i][passo]) {
                vozSeq(c, mestre, midis[i], proximoTempo, dPasso);
                const atraso = Math.max(0, (proximoTempo - c.currentTime) * 1000);
                const m = midis[i];
                setTimeout(() => {
                    pressionar(m, dPasso * 0.9);
                    const p = posicaoNoViolao(m);
                    if (p && estado.timbre === 'violao') vibrar(p.corda);
                }, atraso);
            }
        }
        for (let i = 0; i < 3; i++) if (estado.grade.bateria[i][passo]) {
            S.tocarPeca(c, mestre, BATERIA[i][1], proximoTempo);
            const peca = BATERIA[i][1];
            setTimeout(() => INST3D.bateria.acionar({ peca }), Math.max(0, (proximoTempo - c.currentTime) * 1000));
        }
        filaVisual.push({ passo, t: proximoTempo });
        proximoTempo += dPasso;
        passo = (passo + 1) % 16;
    }
}
let passoVisto = -1;
function pintarPasso() {
    if (!seqTocando) return;
    const { c } = S.audio();
    while (filaVisual.length && filaVisual[0].t <= c.currentTime) {
        const p = filaVisual.shift().passo;
        celulas.forEach((fila) => { fila[passoVisto]?.classList.remove('agora'); fila[p].classList.add('agora'); });
        passoVisto = p;
    }
    requestAnimationFrame(pintarPasso);
}
function play() {
    const { c } = S.audio();
    seqTocando = true;
    passo = 0;
    proximoTempo = c.currentTime + 0.06;
    filaVisual.length = 0;
    agendar();
    intervalo = setInterval(agendar, 25);
    $('mus-play').textContent = '■ Parar';
    requestAnimationFrame(pintarPasso);
}
function stop() {
    seqTocando = false;
    clearInterval(intervalo);
    celulas.forEach((fila) => fila.forEach((b) => b.classList.remove('agora')));
    passoVisto = -1;
    $('mus-play').textContent = '▶ Tocar';
}

/** Escreve o padrão de 16 passos no compasso selecionado da partitura (bateria e melodia). */
function construirEventos(notasDoPasso, sustenta) {
    const evs = [];
    let s = 0;
    while (s < 16) {
        const notas = notasDoPasso(s);
        let k = s + 1;
        while (k < 16 && !notasDoPasso(k).length) k++;
        if (!notas.length) { evs.push(...T.decompor((k - s) * 120).map((f) => ({ d: f.d, ...(f.p ? { p: 1 } : {}), r: 1 }))); s = k; continue; }
        const figs = T.decompor((k - s) * 120);
        figs.forEach((f, j) => {
            const ev = { d: f.d };
            if (f.p) ev.p = 1;
            if (j === 0 || sustenta) { ev.n = notas.map((n) => ({ ...n })); if (sustenta && j < figs.length - 1) ev.lig = 1; } else ev.r = 1;
            evs.push(ev);
        });
        s = k;
    }
    return evs;
}
function seqParaPartitura() {
    if (somenteLeitura) return;
    const comp = P.composicao();
    if (T.capacidade(comp.num, comp.den) !== 1920) return aviso('O sequenciador tem 16 semicolcheias: use a fórmula 4/4 (ou 2/2) na partitura.', 'erro');
    const m = P.selecao().c;
    const algumBat = estado.grade.bateria.some((r) => r.some(Boolean));
    const algumMel = estado.grade.melodia.some((r) => r.some(Boolean));
    if (!algumBat && !algumMel) return aviso('O sequenciador está vazio.', 'erro');
    if (algumBat) {
        const pb = P.indicePauta((I) => I.perc, 'bateria');
        P.escreverCompasso(pb, m, construirEventos((s) => BATERIA.filter((_, i) => estado.grade.bateria[i][s]).map(([, id]) => ({ s: T.PECAS[id].s, a: 0 })), false));
    }
    if (algumMel) {
        const pm = P.indicePauta((I) => !I.perc, 'piano');
        const inst = T.INSTRUMENTOS[P.composicao().pautas[pm].inst];
        const midis = midisDaEscala(8);
        P.escreverCompasso(pm, m, construirEventos((s) => midis.filter((_, i) => estado.grade.melodia[i][s]).map((mi) => T.soletrarMidi(mi - inst.transp, P.composicao().fifths)).sort((a, b) => a.s - b.s), true));
    }
    aviso(`Padrão escrito no compasso ${m + 1}.`);
}

/* ---- exportar .wav do sequenciador ---- */
async function exportarWav() {
    await S.preparar(estado.timbre === 'violao' ? 'violao' : 'piano'); // amostras prontas antes de agendar as notas
    const dPasso = 60 / estado.bpm / 4;
    const voltas = 2;
    const sr = 44100;
    const dur = dPasso * 16 * voltas + 2.5;
    const off = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
    const destino = off.createGain();
    destino.gain.value = 0.8;
    const comp = off.createDynamicsCompressor();
    destino.connect(comp).connect(off.destination);
    const midis = midisDaEscala(8);
    let algum = false;
    for (let v = 0; v < voltas; v++) {
        for (let s = 0; s < 16; s++) {
            const t = 0.05 + (v * 16 + s) * dPasso;
            for (let i = 0; i < 8; i++) if (estado.grade.melodia[i][s]) { algum = true; vozSeq(off, destino, midis[i], t, dPasso); }
            for (let i = 0; i < 3; i++) if (estado.grade.bateria[i][s]) { algum = true; S.tocarPeca(off, destino, BATERIA[i][1], t); }
        }
    }
    if (!algum) { aviso('A sequência está vazia.', 'erro'); return; }
    aviso('Renderizando o áudio…');
    const buf = await off.startRendering();
    baixar(nomeArquivo() + '.wav', S.paraWav(buf), 'audio/wav');
}

const nomeArquivo = () => (document.getElementById('lab-nome').value.trim() || P.composicao()?.titulo || 'artifice-musica')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').toLowerCase();

/* ======================= partitura, reprodução e mixer ======================= */
let esperandoAmostras = false;
async function tocarDe(m = 0) {
    const comp = P.composicao();
    // espera as amostras da partitura (no máx. 4 s; o que não chegar sai sintetizado)
    const pend = R.timbresDe(comp).some((tb) => !S.amostraPronta(tb));
    if (pend) {
        if (esperandoAmostras) return;
        esperandoAmostras = true;
        $('mus-comp-play').textContent = '… Carregando sons';
        await Promise.race([R.prepararAmostras(comp), new Promise((r) => setTimeout(r, 4000))]);
        esperandoAmostras = false;
    }
    const loop = $('mus-loop').checked ? [Math.max(0, (+$('mus-loop-a').value || 1) - 1), Math.min(comp.n - 1, (+$('mus-loop-b').value || 1) - 1)] : null;
    R.tocar(comp, {
        de: m, loop,
        metronomo: () => $('mus-metro').checked,
        aoCursor: (tk) => P.cursorReproducao(tk),
        aoNota: (n, atraso, durSeg) => {
            const id = MODELO_DA_PAUTA[comp.pautas[n.p].inst];
            if (!id || !INST3D[id].grupo.visible) return;
            setTimeout(() => INST3D[id].acionar?.(n.peca ? { peca: n.peca } : { midi: n.midi }, Math.min(0.8, durSeg)), atraso * 1000);
        },
        aoFim: () => { P.cursorReproducao(null); $('mus-comp-play').textContent = '▶ Tocar'; },
    });
    $('mus-comp-play').textContent = '■ Parar';
}
function alternarReproducao() {
    if (R.tocando()) R.parar(); else tocarDe($('mus-loop').checked ? 0 : 0);
}
function definirLoop(a, b) {
    $('mus-loop').checked = true;
    $('mus-loop-a').value = a + 1;
    $('mus-loop-b').value = b + 1;
    tocarDe(a);
}
/* ---- gravação ao vivo: conta um compasso, grava o ritmo tocado e escreve na partitura ao parar ---- */
const VIVO_MAX_COMPASSOS = 32;
function registrarAoVivo(u) {
    const { c } = S.audio();
    const batidas = (c.currentTime - vivo.t0) * vivo.bpm / 60;
    if (batidas < -0.25) return; // ainda na contagem
    vivo.eventos.push({ b: Math.max(0, batidas), midi: u.midi ?? null, peca: u.peca ?? null });
}
function agendarMetronomo() {
    const { c, mestre } = S.audio();
    const comp = P.composicao(), seg = 60 / vivo.bpm;
    while (vivo.proxBatida < c.currentTime + 0.15) {
        S.clique(c, mestre, vivo.proxBatida, vivo.batida % comp.num === 0);
        vivo.proxBatida += seg; vivo.batida++;
    }
    const batidas = (c.currentTime - vivo.t0) * vivo.bpm / 60;
    $('mus-gravar-vivo').textContent = batidas < 0 ? `● ${Math.ceil(-batidas)}…` : `■ Parar (c. ${Math.floor(batidas / comp.num) + 1})`;
    if (batidas >= VIVO_MAX_COMPASSOS * comp.num) pararAoVivo();
}
function alternarAoVivo() {
    if (somenteLeitura) return;
    if (vivo) return pararAoVivo();
    if (gravando) alternarGravar();
    const { c } = S.audio();
    if (c.state === 'suspended') c.resume();
    const comp = P.composicao(), sel = P.selecao();
    const bpm = comp.bpm, conta = comp.num * 60 / bpm;
    vivo = { t0: c.currentTime + 0.1 + conta, bpm, p: sel.p, m0: sel.c, eventos: [], proxBatida: c.currentTime + 0.1, batida: 0 };
    vivo.timer = setInterval(agendarMetronomo, 25);
    agendarMetronomo();
    $('mus-gravar-vivo').classList.add('ativo');
    aviso(`Gravação ao vivo na pauta "${comp.pautas[sel.p].nome}", a partir do compasso ${sel.c + 1}, a ${bpm} BPM. Conta 1 compasso e começa; clique de novo para parar.`);
}
function pararAoVivo() {
    const v = vivo; vivo = null;
    clearInterval(v.timer);
    const bt = $('mus-gravar-vivo');
    bt.classList.remove('ativo'); bt.textContent = '● Ao vivo';
    const { c } = S.audio();
    const grade = 120; // semicolcheia
    const q = (b) => Math.round(b * 480 / grade) * grade;
    const fimBatidas = (c.currentTime - v.t0) * v.bpm / 60;
    const eventos = v.eventos.map((e) => ({ t: q(e.b), midi: e.midi, peca: e.peca }));
    if (!eventos.length) return aviso('Nada foi tocado: nada gravado.');
    const fim = Math.max(Math.ceil(fimBatidas) * 480, eventos[eventos.length - 1].t + 120);
    const n = P.escreverGravacao(v.p, v.m0, eventos, fim);
    if (!n) return aviso('As notas tocadas não combinam com a pauta ativa (bateria × instrumento de altura). Escolha outra pauta.', 'erro');
    aviso(`${eventos.length} notas gravadas em ${n} compasso(s), alinhadas à semicolcheia. Ctrl+Z desfaz.`);
}
/* ---- Gravar: capta todos os instrumentos tocados, cada um na sua pauta (cria se faltar), com o tempo de cada
   nota (do apertar ao soltar), pausas, ligaduras entre compassos e ligadura de expressão quando uma nota emenda
   na outra sem soltar (deslizar no instrumento ou apertar a próxima antes de soltar a anterior). ---- */
const ACORDE_MS = 60;
function mostrarPartitura() {
    const bt = document.querySelector('.mus-abas button[data-aba="partitura"]');
    if (bt && (!bt.classList.contains('ativo') || palcoRaiz.dataset.vista === 'cena')) bt.click();
    if (palcoRaiz.dataset.vista === 'cena') definirVista('dividido');
}
function abrirNotaGravada(id, u) {
    const agora = performance.now();
    if (grav.t0 == null) grav.t0 = agora; // o tempo conta a partir da primeira nota
    const t = agora - grav.t0;
    const perc = !!T.INSTRUMENTOS[id]?.perc || u.peca;
    const abertas = grav.abertas.get(id) || [];
    let leg = false;
    if (!perc && abertas.length) {
        const recentes = abertas.filter((e) => t - e.t < ACORDE_MS);
        if (recentes.length < abertas.length) leg = true; // emendou numa nota que ainda soava: legato
        for (const e of abertas) if (!recentes.includes(e)) e.fim = t;
        grav.abertas.set(id, recentes);
        if (recentes.length) leg = recentes[0].leg; // nota de acorde herda o legato do acorde
    }
    const ev = { id, midi: u.midi ?? null, peca: u.peca ?? null, t, fim: null, leg };
    grav.eventos.push(ev);
    if (!perc) grav.abertas.set(id, [...(grav.abertas.get(id) || []), ev]);
}
function fecharNotasGravadas(id, midi = null) {
    const abertas = grav.abertas.get(id);
    if (!abertas?.length) return;
    const t = performance.now() - (grav.t0 ?? performance.now());
    const resto = [];
    for (const e of abertas) { if (midi == null || e.midi === midi) e.fim = t; else resto.push(e); }
    grav.abertas.set(id, resto);
}
function alternarGravar() {
    if (somenteLeitura) return;
    if (grav) return pararGravacao();
    if (vivo) pararAoVivo();
    mostrarPartitura();
    const { c } = S.audio();
    if (c.state === 'suspended') c.resume();
    grav = { t0: null, m0: P.selecao().c, eventos: [], abertas: new Map() };
    gravando = true;
    $('mus-gravar').classList.add('ativo');
    $('mus-gravar').textContent = '■ Parar';
    aviso('Gravando todos os instrumentos. Toque à vontade: cada instrumento vai para a sua pauta, com a duração de cada nota. Clique em Parar para escrever.');
}
function pararGravacao() {
    const g = grav; grav = null; gravando = false;
    const bt = $('mus-gravar'); bt.classList.remove('ativo'); bt.textContent = '● Gravar';
    if (!g.eventos.length) return aviso('Nada foi tocado: nada gravado.');
    const agora = performance.now() - g.t0;
    for (const e of g.eventos) if (e.fim == null && e.midi != null) e.fim = agora;
    const comp = P.composicao(), bpm = comp.bpm;
    const q = (ms) => Math.round(ms / 1000 * bpm / 60 * 480 / 120) * 120;
    const fimTotal = Math.max(q(agora), q(g.eventos[g.eventos.length - 1].t) + 120);
    const porInst = new Map();
    for (const e of g.eventos) { if (!porInst.has(e.id)) porInst.set(e.id, []); porInst.get(e.id).push(e); }
    const escritos = [];
    let ultimaPauta = null;
    for (const [id, evs] of porInst) {
        const p = P.indicePauta((I, pt) => pt.inst === id, id);
        if (p < 0) continue;
        const eventos = evs.map((e) => ({ t: q(e.t), fim: e.fim != null ? q(e.fim) : null, midi: e.midi, peca: e.peca, leg: e.leg }));
        if (P.escreverGravacao(p, g.m0, eventos, fimTotal)) { escritos.push(T.INSTRUMENTOS[id]?.nome || id); ultimaPauta = p; }
    }
    if (ultimaPauta != null) P.selecionarPauta(ultimaPauta);
    mostrarPartitura();
    if (!escritos.length) return aviso('Não consegui escrever o que foi tocado.', 'erro');
    aviso(`${g.eventos.length} notas gravadas (${escritos.join(', ')}), com duração, pausas e ligaduras. Ctrl+Z desfaz.`);
}

let assinaturaMix = '';
function montarMixer(forcar = false) {
    const comp = P.composicao();
    const selP = P.selecao().p;
    const ass = JSON.stringify([selP, comp.pautas.map((pt) => [pt.id, pt.nome, pt.mudo, pt.solo])]);
    if (!forcar && ass === assinaturaMix) return;
    assinaturaMix = ass;
    $('mus-mix').innerHTML = comp.pautas.map((pt, p) => `<div class="mus-mix-linha${p === selP ? ' ativa' : ''}" data-p="${p}">
        <span class="nome" title="Selecionar esta pauta (gravar e inserir nela)">${esc(pt.nome)}</span>
        <button type="button" class="mus-ms${pt.mudo ? ' ativo' : ''}" data-k="mudo" title="Mudo">M</button>
        <button type="button" class="mus-ms${pt.solo ? ' ativo' : ''}" data-k="solo" title="Solo">S</button>
        <div class="rng">vol<input type="range" data-k="vol" min="0" max="100" value="${Math.round(pt.vol * 100)}" aria-label="Volume de ${esc(pt.nome)}">pan<input type="range" data-k="pan" min="-100" max="100" value="${Math.round(pt.pan * 100)}" aria-label="Pan de ${esc(pt.nome)}"></div>
    </div>`).join('');
}
$('mus-mix').addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    const p = +e.target.closest('[data-p]').dataset.p;
    if (k === 'vol') P.alterarPauta(p, { vol: e.target.value / 100, semHistorico: true }, false);
    if (k === 'pan') P.alterarPauta(p, { pan: e.target.value / 100, semHistorico: true }, false);
});
$('mus-mix').addEventListener('click', (e) => {
    const linha = e.target.closest('[data-p]');
    if (!linha) return;
    const p = +linha.dataset.p;
    const pt = P.composicao().pautas[p];
    const k = e.target.dataset.k;
    if (k === 'mudo' || k === 'solo') P.alterarPauta(p, { [k]: !pt[k], semHistorico: true });
    else if (e.target.classList.contains('nome')) { P.selecionarPauta(p); montarMixer(true); }
});

function sincronizarComposicao() {
    const c = P.composicao();
    const ativo = document.activeElement;
    if (ativo !== $('mus-titulo')) $('mus-titulo').value = c.titulo;
    if (ativo !== $('mus-c-bpm')) $('mus-c-bpm').value = c.bpm;
    const f = `${c.num}/${c.den}`;
    const sel = $('mus-c-formula');
    if (![...sel.options].some((o) => o.value === f)) sel.add(new Option(f, f));
    sel.value = f;
    $('mus-c-armadura').value = String(c.fifths);
    $('mus-c-modo').value = c.modo;
    const loopB = $('mus-loop-b');
    loopB.max = c.n; $('mus-loop-a').max = c.n;
    const total = c.n * T.capacidade(c.num, c.den) / 480 * 60 / c.bpm;
    $('mus-c-info').textContent = `${c.pautas.length} pauta(s) · ${c.n} compasso(s) · ${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, '0')} de música · ${T.nomeTonalidade(c.fifths, c.modo)}`;
}
for (let f = -7; f <= 7; f++) $('mus-c-armadura').add(new Option(`${f > 0 ? f + '♯' : f < 0 ? -f + '♭' : 'sem acidentes'} — ${T.nomeTonalidade(f, 'maior').split(' (')[0]} / ${T.nomeTonalidade(f, 'menor').split(' (')[0]}`, String(f)));
for (const [id, I] of Object.entries(T.INSTRUMENTOS)) $('mus-c-inst').add(new Option(I.nome, id));
if (somenteLeitura) ['mus-titulo', 'mus-c-bpm', 'mus-c-formula', 'mus-c-armadura', 'mus-c-modo'].forEach((id) => { $(id).disabled = true; });
$('mus-titulo').addEventListener('change', (e) => P.alterarGeral({ titulo: e.target.value.trim().slice(0, 120) }));
$('mus-c-bpm').addEventListener('change', (e) => P.alterarGeral({ bpm: Math.max(30, Math.min(260, parseInt(e.target.value, 10) || 100)) }));
$('mus-c-formula').addEventListener('change', (e) => { const [num, den] = e.target.value.split('/').map(Number); P.alterarGeral({ num, den }); });
$('mus-c-armadura').addEventListener('change', (e) => P.alterarGeral({ fifths: +e.target.value }));
$('mus-c-modo').addEventListener('change', (e) => P.alterarGeral({ modo: e.target.value }));
$('mus-c-add').addEventListener('click', () => P.adicionarPauta($('mus-c-inst').value));
$('mus-c-transp-menos').addEventListener('click', () => P.transporComposicao(-1));
$('mus-c-transp-mais').addEventListener('click', () => P.transporComposicao(1));
$('mus-c-comp').addEventListener('click', () => P.adicionarCompasso());

P.iniciarPartitura({
    elemento: $('mus-partitura'),
    paleta: $('mus-paleta'),
    somenteLeitura,
    aoMudar: () => { marcarAlterado(); montarMixer(); sincronizarComposicao(); if (R.tocando()) R.atualizarMixer(P.composicao()); },
    aoSelecionarPauta: () => montarMixer(),
    tocarAltura: (midi, p, durSeg) => {
        const comp = P.composicao();
        const I = T.INSTRUMENTOS[comp.pautas[p].inst];
        const { c } = S.audio();
        S.tocarNota(c, R.saidaPauta(comp, p), I.timbre, midi, c.currentTime + 0.01, Math.max(0.25, durSeg), 0.6);
        const id = MODELO_DA_PAUTA[comp.pautas[p].inst];
        if (id && INST3D[id].grupo.visible) INST3D[id].acionar?.({ midi });
    },
    tocarPeca: (peca, p) => {
        const { c } = S.audio();
        S.tocarPeca(c, R.saidaPauta(P.composicao(), p), peca, c.currentTime + 0.01);
        if (INST3D.bateria.grupo.visible) INST3D.bateria.acionar({ peca });
    },
    tocarDe,
    definirLoop,
    alternarReproducao,
});

/* ---- barra do painel inferior ---- */
document.querySelectorAll('.mus-abas button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.mus-abas button').forEach((x) => x.classList.toggle('ativo', x === b));
    document.querySelectorAll('.mus-aba').forEach((a) => { a.hidden = a.dataset.aba !== b.dataset.aba; });
    if (palcoRaiz.dataset.vista === 'cena') definirVista('dividido');
    if (b.dataset.aba === 'partitura') P.desenhar();
}));
function definirVista(v) {
    estado.vista = v;
    palcoRaiz.dataset.vista = v;
    document.querySelectorAll('.mus-vistas button').forEach((b) => b.classList.toggle('ativo', b.dataset.vista === v));
    redimensionar();
}
document.querySelectorAll('.mus-vistas button').forEach((b) => b.addEventListener('click', () => { definirVista(b.dataset.vista); marcarAlterado(); }));
$('mus-comp-play').addEventListener('click', alternarReproducao);
$('mus-comp-inicio').addEventListener('click', () => { R.parar(false); tocarDe(0); });
$('mus-gravar').addEventListener('click', alternarGravar);
$('mus-gravar-vivo').addEventListener('click', alternarAoVivo);

/* ---- exportações da composição ---- */
$('mus-exp-midi').addEventListener('click', () => {
    try { baixar(nomeArquivo() + '.mid', R.gerarMidi(P.composicao()), 'audio/midi'); aviso('MIDI exportado (formato 1, uma faixa por instrumento).'); }
    catch (e) { aviso('Não foi possível gerar o MIDI: ' + e.message, 'erro'); }
});
$('mus-exp-xml').addEventListener('click', () => baixar(nomeArquivo() + '.musicxml', R.gerarMusicXml(P.composicao()), 'application/vnd.recordare.musicxml+xml'));
$('mus-exp-cwav').addEventListener('click', async () => {
    aviso('Renderizando a composição…');
    try { baixar(nomeArquivo() + '.wav', await R.renderizarWav(P.composicao(), { metronomo: $('mus-metro').checked }), 'audio/wav'); }
    catch (e) { aviso('Não foi possível gerar o áudio: ' + e.message, 'erro'); }
});

/* ---- instrumento visível / controles ---- */
function sincronizarControles() {
    selTonica.value = estado.tonica;
    selEscala.value = estado.escala;
    selAcTon.value = estado.acorde.tonica;
    selAcTipo.value = estado.acorde.tipo;
    $('mus-bpm').value = estado.bpm;
    $('mus-timbre').value = estado.timbre;
    $('mus-mostrar').value = estado.mostrar;
    $('mus-nomes').value = estado.nomes;
}

function tudo() {
    sincronizarControles();
    aplicarCena();
    montarChips();
    focar(estado.foco);
    definirVista(estado.vista);
    atualizarAcorde();
    atualizarEscala();
    montarMixer(true);
    sincronizarComposicao();
}

/* ---- eventos do painel ---- */
selTonica.addEventListener('change', () => { estado.tonica = selTonica.value; estado.mostrar = 'escala'; $('mus-mostrar').value = 'escala'; marcarAlterado(); atualizarEscala(); });
selEscala.addEventListener('change', () => { estado.escala = selEscala.value; estado.mostrar = 'escala'; $('mus-mostrar').value = 'escala'; marcarAlterado(); atualizarEscala(); });
selAcTon.addEventListener('change', () => { estado.acorde.tonica = selAcTon.value; estado.mostrar = 'acorde'; $('mus-mostrar').value = 'acorde'; marcarAlterado(); atualizarAcorde(); });
selAcTipo.addEventListener('change', () => { estado.acorde.tipo = selAcTipo.value; estado.mostrar = 'acorde'; $('mus-mostrar').value = 'acorde'; marcarAlterado(); atualizarAcorde(); });
$('mus-mostrar').addEventListener('change', (e) => { estado.mostrar = e.target.value; marcarAlterado(); destacar(); });
$('mus-nomes').addEventListener('change', (e) => { estado.nomes = e.target.value; marcarAlterado(); atualizarAcorde(); atualizarEscala(); });
$('mus-tocar-escala').addEventListener('click', () => {
    const graus = ESCALAS[estado.escala].graus.map((g) => g[0]).filter((v, i, a) => a.indexOf(v) === i);
    const midis = midisDaEscala(graus.length + 1);
    const tb = estado.foco === 'violao' ? 'violao' : 'piano';
    midis.forEach((m, i) => tocar(m, tb, i * 0.28, 0.4));
});
$('mus-ac-bloco').addEventListener('click', () => tocarAcorde(false));
$('mus-ac-arpejo').addEventListener('click', () => tocarAcorde(true));
$('mus-bpm').addEventListener('change', (e) => {
    estado.bpm = Math.max(40, Math.min(240, parseInt(e.target.value, 10) || 100));
    e.target.value = estado.bpm;
    marcarAlterado();
});
$('mus-timbre').addEventListener('change', (e) => { estado.timbre = e.target.value; marcarAlterado(); });
$('mus-play').addEventListener('click', () => (seqTocando ? stop() : play()));
$('mus-limpar').addEventListener('click', () => {
    estado.grade = PADRAO().grade;
    marcarAlterado();
    reconstruirGrade();
});
$('mus-seq-partitura').addEventListener('click', seqParaPartitura);
$('mus-exp-json').addEventListener('click', () => baixar(nomeArquivo() + '.json', JSON.stringify(obterDados(), null, 2), 'application/json'));
$('mus-exp-wav').addEventListener('click', () => exportarWav().catch((e) => aviso('Não foi possível gerar o áudio: ' + e.message, 'erro')));

/* ---- projetos ---- */
function obterDados() {
    return JSON.parse(JSON.stringify({
        tonica: estado.tonica, escala: estado.escala, acorde: estado.acorde, bpm: estado.bpm, grade: estado.grade,
        foco: estado.foco, mostrar: estado.mostrar, nomes: estado.nomes, timbre: estado.timbre, vista: estado.vista,
        cena: estado.cena, comp: P.obter(),
    }));
}

function normalizarGrade(g, linhas) {
    return Array.from({ length: linhas }, (_, i) => Array.from({ length: 16 }, (_, s) => !!(g && g[i] && g[i][s])));
}

function aplicarDados(d) {
    const p = PADRAO();
    // projetos antigos guardavam "instrumento": ambos | teclado | violao
    const focoAntigo = { ambos: 'todos', teclado: 'piano', violao: 'violao' }[d.instrumento];
    const cena = {};
    for (const id of IDS3D) {
        const c = d.cena?.[id] || {};
        cena[id] = {
            x: Number.isFinite(+c.x) ? +c.x : CENA_PADRAO[id].x, z: Number.isFinite(+c.z) ? +c.z : CENA_PADRAO[id].z,
            escala: Math.max(0.3, Math.min(3, +c.escala || CENA_PADRAO[id].escala)),
        };
        if (c.oculto) cena[id].oculto = true;
        if (typeof c.cor === 'string' && /^#[0-9a-f]{6}$/i.test(c.cor)) cena[id].cor = c.cor;
        if (c.det && typeof c.det === 'object') cena[id].det = c.det;
    }
    if (focoAntigo === 'piano' && !d.cena) for (const id of IDS3D) if (id !== 'piano') cena[id].oculto = true;
    if (focoAntigo === 'violao' && !d.cena) for (const id of IDS3D) if (id !== 'violao') cena[id].oculto = true;
    if (focoAntigo === 'todos' && !d.cena) for (const id of IDS3D) if (id !== 'violao' && id !== 'piano') cena[id].oculto = true;
    estado = {
        tonica: TONICAS.includes(d.tonica) ? d.tonica : p.tonica,
        escala: ESCALAS[d.escala] ? d.escala : p.escala,
        acorde: {
            tonica: TONICAS_AC.includes(d.acorde?.tonica) ? d.acorde.tonica : p.acorde.tonica,
            tipo: ACORDES[d.acorde?.tipo] ? d.acorde.tipo : p.acorde.tipo,
        },
        bpm: Math.max(40, Math.min(240, parseInt(d.bpm, 10) || p.bpm)),
        grade: { melodia: normalizarGrade(d.grade?.melodia, 8), bateria: normalizarGrade(d.grade?.bateria, 3) },
        foco: IDS3D.includes(d.foco) || d.foco === 'todos' ? d.foco : (focoAntigo || p.foco),
        mostrar: ['escala', 'acorde', 'nada'].includes(d.mostrar) ? d.mostrar : p.mostrar,
        nomes: d.nomes === 'solfejo' ? 'solfejo' : 'cifra',
        timbre: d.timbre === 'violao' ? 'violao' : 'piano',
        vista: ['cena', 'dividido', 'partitura'].includes(d.vista) ? d.vista : p.vista,
        cena,
    };
    P.definir(d.comp);
    tudo();
}

function limpar() {
    stop();
    R.parar();
    estado = PADRAO();
    P.definir(null);
    tudo();
}

/* ---- modo preencher: nomear notas e partes dos instrumentos (não altera o projeto) ---- */
preencher = PR.instalarPreencher({
    T, INST3D, IDS3D, cena, camera, controles, renderer, etiqueta: I3.etiqueta,
    foco: () => estado.foco,
    focar, voarPara,
    tocar: (id, u) => tocarInstrumento(id, u, { gravar: false }),
    vista: () => palcoRaiz.dataset.vista,
    // muda só a tela (estado.vista, que é salvo, fica como estava)
    definirVista: (v) => {
        palcoRaiz.dataset.vista = v;
        document.querySelectorAll('.mus-vistas button').forEach((b) => b.classList.toggle('ativo', b.dataset.vista === v));
        redimensionar();
    },
    esconderDicas: (sim) => {
        for (const id of IDS3D) INST3D[id].grupo.traverse((o) => { if (o.userData.dicaNota) o.visible = !sim; });
        if (sim) { limparDestaques(); hud.hidden = true; } else { destacar(); aplicarCena(); }
    },
});
$('mus-preencher').addEventListener('click', () => preencher.iniciar());

iniciarLab({ obterDados, aplicarDados, limpar });
tudo();
// amostra do piano (timbre padrão) em segundo plano, sem atrasar a abertura; os outros carregam sob demanda
setTimeout(() => S.preparar('piano'), 1500);
