/*
 * Música — instrumentos 3D tocáveis além do teclado e do violão:
 * bateria, baixo elétrico, flauta doce (dedilhado), xilofone, violino (cordas soltas e 1ª posição),
 * trompete (3 pistões), saxofone alto (representação) e kalimba.
 *
 * criarInstrumentos3D() → { id: { id, grupo, alvos[], corMats[], acionar(userData), animar(t, dt) } }
 * Alvos clicáveis têm userData { inst, midi } (som real) ou { inst, peca }.
 */
import * as THREE from 'three';
const V = '?v=' + (document.getElementById('mus-cena')?.dataset.v || '1');
const T = await import('./musica-teoria.js' + V);

const mat = (cor, r = 0.5, m = 0.1, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: r, metalness: m, ...extra });
function malha(geo, material, pai, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    pai.add(m);
    return m;
}
const METAL = mat(0xc9ccd6, 0.25, 0.9);
const LATAO = mat(0xd8b25a, 0.28, 0.85);
const PRETO = mat(0x15141b, 0.5, 0.2);
const preta = (m) => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);

/* ---------- etiquetas ---------- */
const cacheTex = new Map();
function texTexto(texto, { cor = '#fff', fundo = 'rgba(7,8,12,.85)', borda = '#8fb3ff', w = 128, h = 64, fonte = 30 } = {}) {
    const k = [texto, cor, fundo, borda, w, h, fonte].join('|');
    if (cacheTex.has(k)) return cacheTex.get(k);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    if (fundo) { g.fillStyle = fundo; g.strokeStyle = borda; g.lineWidth = 4; g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 12); g.fill(); if (borda) g.stroke(); }
    g.fillStyle = cor;
    g.font = `600 ${fonte}px "IBM Plex Sans", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(texto, w / 2, h / 2 + 2);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    cacheTex.set(k, t);
    return t;
}
export function etiqueta(texto, opcoes = {}, escala = [1.6, 0.8]) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texTexto(texto, opcoes), depthTest: false, transparent: true }));
    s.scale.set(escala[0], escala[1], 1);
    s.renderOrder = 10;
    return s;
}
function plaquinha(texto, pai, x, y, z, w = 0.6) {
    // texto deitado sobre uma superfície
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), new THREE.MeshBasicMaterial({ map: texTexto(texto, { fundo: null, cor: '#1b1b22', fonte: 34 }), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.userData.dicaNota = true;
    pai.add(m);
    return m;
}
/** Parte nomeável do instrumento (modo preencher): nomes aceitos (o 1º é o oficial), malhas e uma explicação curta. */
const parte = (chave, nome, malhas, explicacao) => ({ chave, nome, malhas: malhas.filter(Boolean), explicacao });

/* ---------- fileira de "teclas de nota" para os sopros ---------- */
function filaDeNotas(obj, minEsc, maxEsc, transp, z, larg = 0.9) {
    const g = new THREE.Group();
    g.position.z = z;
    obj.grupo.add(g);
    let brancas = 0;
    for (let m = minEsc; m <= maxEsc; m++) if (!preta(m)) brancas++;
    const x0 = -(brancas * larg) / 2 + larg / 2;
    const base = malha(new THREE.BoxGeometry(brancas * larg + 0.6, 0.3, 2.8), mat(0x1c1828, 0.5, 0.3), g, 0, -0.35, -0.2);
    base.userData = { inst: obj.id };
    let i = 0;
    const pads = new Map();
    for (let m = minEsc; m <= maxEsc; m++) {
        let p;
        if (!preta(m)) {
            p = malha(new THREE.BoxGeometry(larg - 0.08, 0.25, 2.2), mat(0xe9e6f0, 0.4), g, x0 + i * larg, 0, 0.2);
            if (m % 12 === 0) plaquinha('C' + (Math.floor(m / 12) - 1), g, x0 + i * larg, 0.14, 0.9, 0.7);
            i++;
        } else {
            p = malha(new THREE.BoxGeometry(larg * 0.6, 0.3, 1.3), mat(0x1d1b25, 0.35), g, x0 + (i - 0.5) * larg, 0.2, -0.45);
        }
        p.userData = { inst: obj.id, midi: m + transp, escrito: m, y0: p.position.y };
        obj.alvos.push(p);
        pads.set(m + transp, p);
    }
    obj.pads = pads;
    return g;
}
function pressionarPad(obj, midi) {
    const p = obj.pads?.get(midi);
    if (!p) return;
    p.position.y = p.userData.y0 - 0.12;
    p.material.emissive?.setHex(0x3b4b8a);
    clearTimeout(p.userData.t);
    p.userData.t = setTimeout(() => { p.position.y = p.userData.y0; p.material.emissive?.setHex(0); }, 220);
}

/* ======================= bateria ======================= */
function bateria() {
    const obj = { id: 'bateria', grupo: new THREE.Group(), alvos: [], corMats: [], pecas: {} };
    const casco = mat(0x8a1f2d, 0.35, 0.35);
    obj.corMats.push(casco);
    const pele = mat(0xece7dc, 0.7, 0);
    const bronze = mat(0xc89b3c, 0.3, 0.85, { side: THREE.DoubleSide });
    const g = obj.grupo;
    const pedestal = (x, y, z) => { const h = y + 1.2; malha(new THREE.CylinderGeometry(0.06, 0.06, h, 8), METAL, g, x, -1.2 + h / 2, z); malha(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 3), METAL, g, x, -1.15, z); };
    const peca = (id, grupo) => { obj.pecas[id] = grupo; grupo.userData.pulso = 0; grupo.traverse((o) => { if (o.isMesh) { o.userData = { inst: 'bateria', peca: id }; obj.alvos.push(o); } }); g.add(grupo); return grupo; };
    const tambor = (id, r, h, x, y, z, incl = 0) => {
        const q = new THREE.Group();
        q.position.set(x, y, z);
        q.rotation.x = incl;
        malha(new THREE.CylinderGeometry(r, r, h, 40), casco, q);
        malha(new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.04, 40), pele, q, 0, h / 2 + 0.01, 0);
        const aro = malha(new THREE.TorusGeometry(r, 0.06, 8, 40), METAL, q, 0, h / 2, 0);
        aro.rotation.x = Math.PI / 2;
        return peca(id, q);
    };
    // bumbo (pele virada para o público)
    const bb = new THREE.Group();
    bb.position.set(0, 1.0, 0);
    const corpo = malha(new THREE.CylinderGeometry(2.2, 2.2, 1.8, 48), casco, bb);
    corpo.rotation.x = Math.PI / 2;
    const frente = malha(new THREE.CircleGeometry(2.15, 48), mat(0x1a1a22, 0.6), bb, 0, 0, 0.91);
    malha(new THREE.RingGeometry(0.6, 0.75, 40), mat(0xd8b25a, 0.4, 0.6), bb, 0, 0, 0.92);
    frente.renderOrder = 1;
    for (const zz of [-0.9, 0.9]) malha(new THREE.TorusGeometry(2.2, 0.08, 8, 48), METAL, bb, 0, 0, zz);
    peca('bumbo', bb);
    tambor('caixa', 1.1, 0.6, 2.4, 2.2, -1.4, -0.18);
    tambor('tom1', 0.85, 0.8, 0.95, 3.75, -0.3, -0.3);
    tambor('tom2', 1.0, 0.9, -1.05, 3.75, -0.3, -0.3);
    const sd = tambor('surdo', 1.3, 1.5, -2.9, 1.0, -1.7, 0);
    for (const [dx, dz] of [[1, 0.6], [-1, 0.6], [0, -1.2]]) malha(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), METAL, g, sd.position.x + dx, -0.4, sd.position.z + dz);
    pedestal(2.4, 1.6, -1.4);
    // chimbal
    const ch = new THREE.Group();
    ch.position.set(3.9, 3.0, -1.6);
    malha(new THREE.CylinderGeometry(0.12, 1.0, 0.12, 40, 1, true), bronze, ch, 0, 0.14, 0).rotation.x = Math.PI;
    malha(new THREE.CylinderGeometry(0.12, 1.0, 0.12, 40, 1, true), bronze, ch, 0, 0, 0);
    peca('chimbal', ch);
    pedestal(3.9, 2.9, -1.6);
    // pratos
    const prato = (id, r, x, y, z, incl) => {
        const q = new THREE.Group();
        q.position.set(x, y, z);
        q.rotation.set(incl, 0, incl * 0.5);
        malha(new THREE.CylinderGeometry(0.15, r, 0.2, 48, 1, true), bronze, q);
        peca(id, q);
        pedestal(x, y - 0.2, z);
        return q;
    };
    prato('prato', 1.5, 2.2, 5.3, -2.4, 0.3);
    prato('conducao', 1.8, -3.6, 4.5, -0.7, -0.25);
    // banco
    const banco = malha(new THREE.CylinderGeometry(0.9, 0.9, 0.35, 24), PRETO, g, 0, 0.6, -3.6);
    banco.userData = { inst: 'bateria' };
    const pernaBanco = malha(new THREE.CylinderGeometry(0.08, 0.08, 1.8, 8), METAL, g, 0, -0.3, -3.6);
    const P = obj.pecas;
    obj.partes = [
        parte('bumbo', ['Bumbo', 'bombo', 'bass drum', 'tambor grave'], [P.bumbo], 'Tambor maior, tocado com pedal: marca os tempos fortes.'),
        parte('caixa', ['Caixa', 'caixa clara', 'snare', 'tarol'], [P.caixa], 'Tem a esteira de arame sob a pele de baixo, que dá o som estalado; costuma marcar os tempos 2 e 4.'),
        parte('tons', ['Tons', 'tom', 'tom-tom', 'tons de ataque'], [P.tom1, P.tom2], 'Tambores médios presos sobre o bumbo, usados em viradas.'),
        parte('surdo', ['Surdo', 'surdo de chão', 'floor tom', 'tom de chão'], [P.surdo], 'O tambor mais grave depois do bumbo, apoiado no chão por pés.'),
        parte('chimbal', ['Chimbal', 'chimbau', 'hi-hat', 'contratempo'], [P.chimbal], 'Dois pratos que se fecham com o pedal: soa fechado (curto) ou aberto.'),
        parte('prato', ['Prato de ataque', 'crash', 'prato de choque'], [P.prato], 'Prato de ataque (crash): explosão de som para acentuar o início das frases.'),
        parte('conducao', ['Prato de condução', 'condução', 'ride'], [P.conducao], 'Prato de condução (ride): maior, mantém a levada com toques contínuos.'),
        parte('banco', ['Banco', 'banqueta', 'assento'], [banco, pernaBanco], 'Banco do baterista, na altura certa para usar os dois pedais.'),
    ];
    // etiquetas das peças
    obj.rotulos = {};
    for (const [id, q] of Object.entries(obj.pecas)) {
        const e = etiqueta(T.PECAS[id].nome.split(' ')[0] + ' · ' + T.PECAS[id].tecla.toUpperCase(), { fonte: 24, w: 200 }, [2.4, 0.6]);
        e.position.copy(q.position).add(new THREE.Vector3(0, id === 'bumbo' ? 2.8 : 1.0, 0));
        e.visible = false;
        g.add(e);
        obj.rotulos[id] = e;
    }
    obj.acionar = (u) => {
        const q = obj.pecas[u.peca === 'chimbalAberto' ? 'chimbal' : u.peca];
        if (!q) return;
        q.userData.pulso = 1;
        const e = obj.rotulos[u.peca === 'chimbalAberto' ? 'chimbal' : u.peca];
        if (obj.semRotulos) return; // modo preencher: o nome da peça não aparece
        e.visible = true;
        clearTimeout(e.userData.t);
        e.userData.t = setTimeout(() => { e.visible = false; }, 700);
    };
    const base = new Map();
    obj.animar = (t) => {
        for (const [id, q] of Object.entries(obj.pecas)) {
            if (!base.has(id)) base.set(id, q.rotation.clone());
            const p = q.userData.pulso;
            if (p > 0.001) {
                const r0 = base.get(id);
                if (['prato', 'conducao', 'chimbal'].includes(id)) q.rotation.z = r0.z + Math.sin(t * 28) * 0.14 * p;
                else q.scale.setScalar(1 + 0.05 * p * Math.sin(t * 60));
                q.userData.pulso *= 0.93;
            } else if (q.userData.pulso) { q.userData.pulso = 0; q.scale.setScalar(1); q.rotation.copy(base.get(id)); }
        }
    };
    return obj;
}

/* ======================= cordas com trastes (baixo) ======================= */
function baixo() {
    const obj = { id: 'baixo', grupo: new THREE.Group(), alvos: [], corMats: [] };
    const g = obj.grupo;
    const CORDAS = [28, 33, 38, 43];
    const L = 34;
    const xT = (n) => L * (1 - Math.pow(2, -n / 12));
    const fim = xT(12) + 2;
    const zC = (i) => 1.05 - i * 0.7;
    const braco = malha(new THREE.BoxGeometry(fim + 0.6, 0.5, 3.4), mat(0x2b1a12, 0.7), g, fim / 2 - 0.3, -0.3, 0);
    const cabeca = malha(new THREE.BoxGeometry(4.2, 0.4, 3.2), mat(0x1d130d, 0.6), g, -2.6, -0.3, 0);
    const tarraxas = [];
    for (let i = 0; i < 4; i++) { const k = malha(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 12), METAL, g, -1.4 - i * 0.9, 0.1, i % 2 ? -1.2 : 1.2); k.userData = { inst: 'baixo' }; tarraxas.push(k); }
    const pestana = malha(new THREE.BoxGeometry(0.3, 0.35, 3.4), mat(0xf1ead8, 0.4), g, 0, 0.1, 0);
    const trastes = [];
    for (let n = 1; n <= 12; n++) trastes.push(malha(new THREE.BoxGeometry(0.12, 0.18, 3.4), METAL, g, xT(n), 0.02, 0));
    for (const n of [3, 5, 7, 9, 12]) for (const z of n === 12 ? [-0.7, 0.7] : [0]) malha(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 20), mat(0xe8e2d0), g, (xT(n - 1) + xT(n)) / 2, -0.03, z);
    const corpoMat = mat(0x2a63b8, 0.35, 0.2);
    obj.corMats.push(corpoMat);
    const corpo = malha(new THREE.CylinderGeometry(6.2, 6.2, 1.4, 56), corpoMat, g, fim + 7.4, -0.75, 0);
    corpo.scale.set(1.25, 1, 0.82);
    corpo.userData = { inst: 'baixo' };
    const chifre = malha(new THREE.CylinderGeometry(2.0, 2.0, 1.4, 32), corpoMat, g, fim + 1.2, -0.75, -3.4);
    chifre.scale.set(1.8, 1, 1);
    chifre.userData = { inst: 'baixo' };
    const capt1 = malha(new THREE.BoxGeometry(1.4, 0.3, 3.0), PRETO, g, fim + 5.2, 0.05, 0);
    const capt2 = malha(new THREE.BoxGeometry(1.0, 0.3, 3.0), PRETO, g, fim + 8.2, 0.05, 0);
    const ponte = malha(new THREE.BoxGeometry(1.2, 0.35, 3.0), METAL, g, fim + 11.6, 0.0, 0);
    obj.cordas = [];
    for (let i = 0; i < 4; i++) {
        const r = 0.1 - i * 0.012;
        const comp = fim + 12;
        const c = malha(new THREE.CylinderGeometry(r, r, comp, 8), mat(0xc7c9d2, 0.3, 0.85, { emissive: 0x000000 }), g, comp / 2 - 0.2, 0.25, zC(i));
        c.rotation.z = Math.PI / 2;
        c.userData = { y: 0.25, amp: 0 };
        obj.cordas.push(c);
        for (let n = 0; n <= 12; n++) {
            const x = n === 0 ? -0.75 : (xT(n - 1) + xT(n)) / 2;
            const w = n === 0 ? 1.2 : xT(n) - xT(n - 1);
            const a = malha(new THREE.BoxGeometry(w, 0.6, 0.66), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), g, x, 0.2, zC(i));
            a.userData = { inst: 'baixo', midi: CORDAS[i] + n, corda: i, traste: n };
            obj.alvos.push(a);
        }
        const e = etiqueta(['E', 'A', 'D', 'G'][i] + (i < 2 ? '1' : '2'), { fonte: 26 }, [1.1, 0.55]);
        e.position.set(-0.9, 0.9, zC(i));
        g.add(e);
    }
    const marcador = malha(new THREE.SphereGeometry(0.3, 16, 12), mat(0xffd166, 0.3, 0, { emissive: 0x6b5200 }), g, 0, 0.5, 0);
    marcador.visible = false;
    obj.partes = [
        parte('tarraxas', ['Tarraxas', 'tarraxa', 'mecânicas', 'cravelhas'], tarraxas, 'Engrenagens que esticam ou afrouxam cada corda para afinar.'),
        parte('cabeca', ['Cabeça', 'mão', 'paleta', 'headstock'], [cabeca], 'Ponta do braço onde ficam as tarraxas.'),
        parte('pestana', ['Pestana', 'nut', 'capo-traste'], [pestana], 'Peça com sulcos que guia as cordas no início do braço; marca o fim da corda solta.'),
        parte('braco', ['Braço', 'escala', 'espelho'], [braco], 'Onde a mão esquerda aperta as cordas; a escala recebe os trastes.'),
        parte('trastes', ['Trastes', 'traste'], trastes, 'Filetes de metal que dividem o braço em semitons (posição: L·(1 − 2^(−n/12))).'),
        parte('corpo', ['Corpo'], [corpo, chifre], 'Corpo maciço: no baixo elétrico o som vem dos captadores, não de uma caixa acústica.'),
        parte('captadores', ['Captadores', 'captador', 'pickup', 'microfone'], [capt1, capt2], 'Ímãs com bobinas que transformam a vibração das cordas em sinal elétrico.'),
        parte('ponte', ['Ponte', 'cavalete', 'rastilho'], [ponte], 'Prende as cordas no corpo e ajusta altura e oitavamento.'),
        parte('cordas', ['Cordas', 'corda'], obj.cordas, 'Quatro cordas afinadas em E1 A1 D2 G2 (quartas).'),
    ];
    obj.acionar = (u) => {
        let { corda, traste } = u;
        if (corda == null) {
            for (let i = 3; i >= 0; i--) { const n = u.midi - CORDAS[i]; if (n >= 0 && n <= 12) { corda = i; traste = n; break; } }
            if (corda == null) return;
        }
        const c = obj.cordas[corda];
        c.userData.amp = 0.1;
        c.material.emissive.set(0x4de2c5);
        marcador.visible = traste > 0;
        marcador.position.set((xT(traste - 1) + xT(traste)) / 2, 0.5, zC(corda));
        clearTimeout(marcador.userData.t);
        marcador.userData.t = setTimeout(() => { marcador.visible = false; }, 600);
    };
    obj.animar = (t) => {
        for (const c of obj.cordas) if (c.userData.amp > 0.001) {
            c.position.y = c.userData.y + Math.sin(t * 70) * c.userData.amp;
            c.userData.amp *= 0.95;
            if (c.userData.amp < 0.004) { c.userData.amp = 0; c.position.y = c.userData.y; c.material.emissive.set(0); }
        }
    };
    return obj;
}

/* ======================= flauta doce ======================= */
// dedilhado barroco da flauta doce soprano, por nota ESCRITA: [polegar, 1..7]; 1 tampado, 0 aberto, 0.5 meio
const DED_FLAUTA = {
    60: [1, 1, 1, 1, 1, 1, 1, 1], 61: [1, 1, 1, 1, 1, 1, 1, 0.5], 62: [1, 1, 1, 1, 1, 1, 1, 0], 63: [1, 1, 1, 1, 1, 1, 0.5, 0],
    64: [1, 1, 1, 1, 1, 1, 0, 0], 65: [1, 1, 1, 1, 1, 0, 1, 1], 66: [1, 1, 1, 1, 0, 1, 1, 0], 67: [1, 1, 1, 1, 0, 0, 0, 0],
    68: [1, 1, 1, 0, 1, 1, 0, 0], 69: [1, 1, 1, 0, 0, 0, 0, 0], 70: [1, 1, 0, 1, 1, 0, 0, 0], 71: [1, 1, 0, 0, 0, 0, 0, 0],
    72: [1, 0, 1, 0, 0, 0, 0, 0], 73: [0, 1, 1, 0, 0, 0, 0, 0], 74: [0, 0, 1, 0, 0, 0, 0, 0], 75: [0, 0, 1, 1, 1, 1, 1, 0],
    76: [0.5, 1, 1, 1, 1, 1, 0, 0], 77: [0.5, 1, 1, 1, 1, 0, 1, 0], 78: [0.5, 1, 1, 1, 0, 1, 0, 0], 79: [0.5, 1, 1, 1, 0, 0, 0, 0],
    80: [0.5, 1, 1, 0, 1, 0, 0, 0], 81: [0.5, 1, 1, 0, 0, 0, 0, 0], 82: [0.5, 1, 1, 0, 1, 1, 1, 0], 83: [0.5, 1, 1, 0, 1, 1, 0, 0],
    84: [0.5, 1, 0, 0, 1, 1, 0, 0], 85: [0.5, 1, 0, 1, 1, 0, 1, 1], 86: [0.5, 1, 0, 1, 1, 0, 1, 0],
};
function flautaDoce() {
    const obj = { id: 'flautaDoce', grupo: new THREE.Group(), alvos: [], corMats: [] };
    const g = obj.grupo;
    const madeira = mat(0xd9b07a, 0.55, 0.05);
    obj.corMats.push(madeira);
    const tubo = new THREE.Group();
    tubo.position.y = 0.8;
    g.add(tubo);
    const corpo = malha(new THREE.CylinderGeometry(0.42, 0.5, 9.6, 32), madeira, tubo, 1.6, 0, 0);
    corpo.rotation.z = Math.PI / 2;
    const cabeca = malha(new THREE.CylinderGeometry(0.58, 0.5, 3.2, 32), madeira, tubo, -4.6, 0, 0);
    cabeca.rotation.z = Math.PI / 2;
    const bico = malha(new THREE.BoxGeometry(1.4, 0.5, 0.75), madeira, tubo, -6.6, -0.05, 0);
    bico.rotation.z = -0.12;
    const janela = malha(new THREE.BoxGeometry(0.5, 0.1, 0.4), PRETO, tubo, -4.4, 0.55, 0); // janela / bisel
    const pe = malha(new THREE.CylinderGeometry(0.55, 0.45, 1.2, 32), madeira, tubo, 6.6, 0, 0);
    pe.rotation.z = Math.PI / 2;
    [corpo, cabeca, bico, pe].forEach((m) => { m.userData = { inst: 'flautaDoce' }; });
    const XS = [-2.4, -1.4, -0.4, 0.6, 2.0, 3.0, 4.0, 5.0]; // polegar, 1..7
    obj.furos = XS.map((x, k) => {
        const furo = malha(new THREE.CylinderGeometry(k === 7 ? 0.13 : 0.16, k === 7 ? 0.13 : 0.16, 0.08, 16), PRETO, tubo, x, k === 0 ? 0 : 0.45, k === 0 ? 0.5 : 0);
        if (k === 0) furo.rotation.x = Math.PI / 2;
        const dedo = malha(new THREE.SphereGeometry(0.26, 18, 12), mat(0x8fb3ff, 0.4, 0, { emissive: 0x1f3b80 }), tubo, x, k === 0 ? 0 : 0.5, k === 0 ? 0.62 : 0);
        dedo.scale.y = 0.45;
        if (k === 0) { dedo.scale.set(1, 1, 0.45); }
        dedo.visible = false;
        const n = etiqueta(k === 0 ? 'pol.' : String(k), { fonte: 26 }, [0.7, 0.35]);
        n.position.set(x, k === 0 ? -0.75 : 1.2, k === 0 ? 0.7 : 0);
        tubo.add(n);
        return dedo;
    });
    filaDeNotas(obj, 60, 86, 12, 3.4, 0.82);
    const furos = tubo.children.filter((m) => m.isMesh && m.material === PRETO && m !== janela);
    obj.partes = [
        parte('bico', ['Bico', 'boquilha', 'bocal', 'embocadura'], [bico], 'Onde se sopra: um canal estreito leva o ar até o bisel.'),
        parte('janela', ['Janela', 'bisel', 'lábio', 'aresta'], [janela], 'Abertura com aresta (bisel) que corta o jato de ar e produz o som, como num apito.'),
        parte('cabeca', ['Cabeça', 'cabeça da flauta'], [cabeca], 'Parte de cima, com o bico e a janela.'),
        parte('corpo', ['Corpo', 'tubo'], [corpo], 'Tubo com os furos: tampar furos alonga a coluna de ar e abaixa a nota.'),
        parte('pe', ['Pé', 'pé da flauta'], [pe], 'Peça final, com o furo do dedo mínimo; gira para alcançá-lo.'),
        parte('furos', ['Furos', 'orifícios', 'buracos', 'furos digitais'], furos, 'Sete furos na frente e um atrás (polegar); meio polegar ajuda nos agudos.'),
    ];
    obj.acionar = (u) => {
        const esc = u.midi - 12;
        const d = DED_FLAUTA[esc];
        pressionarPad(obj, u.midi);
        if (!d) return;
        obj.furos.forEach((f, k) => {
            f.visible = d[k] > 0;
            f.scale.x = d[k] === 0.5 ? 0.5 : 1;
            f.material.color.set(d[k] === 0.5 ? 0xffb547 : 0x8fb3ff);
        });
        obj.dedilhado = d;
    };
    obj.animar = () => {};
    obj.descricao = () => obj.dedilhado ? 'Dedilhado: ' + obj.dedilhado.map((v, k) => (k === 0 ? 'Ø' : k) + (v === 1 ? '●' : v === 0.5 ? '◐' : '○')).join(' ') : '';
    return obj;
}

/* ======================= xilofone ======================= */
function xilofone() {
    const obj = { id: 'xilofone', grupo: new THREE.Group(), alvos: [], corMats: [] };
    const g = obj.grupo;
    const madeira = mat(0x8b4a2b, 0.45, 0.05);
    obj.corMats.push(madeira);
    const MIN = 72, MAX = 96;
    let brancas = 0;
    for (let m = MIN; m <= MAX; m++) if (!preta(m)) brancas++;
    const larg = 1.0;
    const x0 = -(brancas * larg) / 2 + larg / 2;
    obj.barras = new Map();
    const tubos = [];
    let i = 0;
    const compr = (m) => 5.4 * Math.sqrt(T.freq(MIN) / T.freq(m));
    for (let m = MIN; m <= MAX; m++) {
        const L = compr(m);
        let x, z, y;
        if (!preta(m)) { x = x0 + i * larg; z = 2.2; y = 1.2; i++; } else { x = x0 + (i - 0.5) * larg; z = -1.9; y = 1.55; }
        const b = malha(new THREE.BoxGeometry(larg * 0.84, 0.3, L), madeira.clone(), g, x, y, z);
        obj.corMats.push(b.material);
        b.userData = { inst: 'xilofone', midi: m, y0: y };
        obj.alvos.push(b);
        obj.barras.set(m, b);
        if (!preta(m)) plaquinha(T.LETRAS[[0, 2, 4, 5, 7, 9, 11].indexOf(m % 12)] + (m % 12 === 0 ? Math.floor(m / 12) - 1 : ''), g, x, y + 0.16, z + L / 2 - 0.5, 0.7);
        // ressonador
        const tubo = malha(new THREE.CylinderGeometry(0.3, 0.3, L * 0.55, 14), LATAO, g, x, y - 0.4 - L * 0.275, z);
        tubo.userData = { inst: 'xilofone' };
        tubos.push(tubo);
    }
    const largura = brancas * larg + 1.2;
    const estrutura = [];
    for (const [z, y] of [[2.2 - 2.9, 1.0], [2.2 + 2.7, 1.0], [-1.9 - 1.8, 1.35], [-1.9 + 1.8, 1.35]]) { const t = malha(new THREE.BoxGeometry(largura, 0.2, 0.25), mat(0x3a2418, 0.6), g, 0, y, z); t.userData = { inst: 'xilofone' }; estrutura.push(t); }
    for (const x of [-largura / 2 + 0.3, largura / 2 - 0.3]) for (const z of [-3.2, 4.4]) estrutura.push(malha(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8), METAL, g, x, -0.1, z));
    obj.partes = [
        parte('teclas', ['Teclas', 'lâminas', 'barras', 'placas'], [...obj.barras.values()], 'Barras de madeira: quanto mais curta, mais aguda.'),
        parte('ressonadores', ['Ressonadores', 'tubos ressonadores', 'tubos'], tubos, 'Tubos sob cada tecla, afinados com ela: reforçam o som e prolongam a ressonância.'),
        parte('estrutura', ['Estrutura', 'suporte', 'trilhos', 'armação'], estrutura, 'Trilhos e pés que sustentam as teclas pelos pontos nodais (onde a barra quase não vibra).'),
    ];
    // baquetas
    obj.baqueta = new THREE.Group();
    malha(new THREE.CylinderGeometry(0.05, 0.05, 4, 8), mat(0xe8d6b0, 0.6), obj.baqueta, 0, 2, 0);
    malha(new THREE.SphereGeometry(0.28, 16, 12), mat(0xff8a5b, 0.5), obj.baqueta, 0, 0, 0);
    obj.baqueta.rotation.x = -1.1;
    obj.baqueta.visible = false;
    g.add(obj.baqueta);
    obj.acionar = (u) => {
        const b = obj.barras.get(u.midi);
        if (!b) return;
        b.position.y = b.userData.y0 - 0.12;
        b.material.emissive.setHex(0x5a2a10);
        obj.baqueta.position.set(b.position.x, b.position.y + 0.3, b.position.z + 0.6);
        obj.baqueta.visible = true;
        clearTimeout(b.userData.t);
        b.userData.t = setTimeout(() => { b.position.y = b.userData.y0; b.material.emissive.setHex(0); obj.baqueta.visible = false; }, 200);
    };
    obj.animar = () => {};
    return obj;
}

/* ======================= violino ======================= */
function violino() {
    const obj = { id: 'violino', grupo: new THREE.Group(), alvos: [], corMats: [] };
    const g = obj.grupo;
    const verniz = mat(0xa4521f, 0.3, 0.15);
    obj.corMats.push(verniz);
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0, 1.0, 0.8, 1.75, 1.8, 1.7);
    s.bezierCurveTo(2.6, 1.65, 2.6, 1.05, 3.3, 1.05);
    s.bezierCurveTo(4.0, 1.05, 3.9, 2.15, 5.2, 2.15);
    s.bezierCurveTo(6.6, 2.15, 7.0, 1.0, 7.0, 0);
    s.bezierCurveTo(7.0, -1.0, 6.6, -2.15, 5.2, -2.15);
    s.bezierCurveTo(3.9, -2.15, 4.0, -1.05, 3.3, -1.05);
    s.bezierCurveTo(2.6, -1.05, 2.6, -1.65, 1.8, -1.7);
    s.bezierCurveTo(0.8, -1.75, 0, -1.0, 0, 0);
    const corpo = malha(new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12, bevelSegments: 3, curveSegments: 24 }), verniz, g, 0, 0, 0);
    corpo.rotation.x = -Math.PI / 2;
    corpo.userData = { inst: 'violino' };
    // efes
    const efes = [];
    for (const z of [-0.75, 0.75]) { const f = malha(new THREE.BoxGeometry(1.5, 0.05, 0.08), PRETO, g, 3.9, 0.97, z); f.rotation.y = z > 0 ? 0.15 : -0.15; efes.push(f); }
    // braço e espelho
    const braco = malha(new THREE.BoxGeometry(5.6, 0.5, 0.7), verniz, g, -2.6, 0.75, 0);
    braco.userData = { inst: 'violino' };
    const espelho = malha(new THREE.BoxGeometry(8.0, 0.22, 0.95), mat(0x111015, 0.35), g, -1.2, 1.12, 0);
    espelho.userData = { inst: 'violino' };
    const voluta = malha(new THREE.TorusGeometry(0.35, 0.16, 10, 24), verniz, g, -6.4, 0.95, 0);
    voluta.userData = { inst: 'violino' };
    const cravelheiro = malha(new THREE.BoxGeometry(1.4, 0.5, 0.6), verniz, g, -5.6, 0.85, 0);
    const cravelhas = [];
    for (let k = 0; k < 4; k++) { const c = malha(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 8), PRETO, g, -5.9 + (k % 2) * 0.55, 0.95, 0); c.rotation.x = Math.PI / 2; cravelhas.push(c); }
    // cavalete e estandarte
    const XN = -5.2, XB = 4.5;
    const cavalete = malha(new THREE.BoxGeometry(0.12, 0.8, 1.3), mat(0xe8d1a6, 0.6), g, XB, 1.3, 0);
    const estandarte = malha(new THREE.BoxGeometry(1.8, 0.2, 0.8), PRETO, g, 5.6, 1.05, 0);
    const CORDAS = [55, 62, 69, 76];
    const NOMES = ['G3', 'D4', 'A4', 'E5'];
    const zC = (i) => 0.33 - i * 0.22;
    const L = XB - XN;
    const xPos = (n) => XN + L * (1 - Math.pow(2, -n / 12));
    obj.cordas = [];
    for (let i = 0; i < 4; i++) {
        const c = malha(new THREE.CylinderGeometry(0.025, 0.025, L + 1.4, 6), mat(0xd8d2c0, 0.4, 0.6, { emissive: 0 }), g, (XN + XB) / 2 + 0.5, 1.5, zC(i));
        c.rotation.z = Math.PI / 2;
        c.userData = { y: 1.5, amp: 0 };
        obj.cordas.push(c);
        // corda solta: clicar entre o espelho e o cavalete
        const solta = malha(new THREE.BoxGeometry(1.4, 0.4, 0.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), g, 3.4, 1.5, zC(i));
        solta.userData = { inst: 'violino', midi: CORDAS[i], corda: i, pos: 0 };
        obj.alvos.push(solta);
        for (let n = 1; n <= 7; n++) {
            const a = malha(new THREE.BoxGeometry(xPos(n) - xPos(n - 1), 0.4, 0.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), g, (xPos(n) + xPos(n - 1)) / 2 + 0.2, 1.5, zC(i));
            a.userData = { inst: 'violino', midi: CORDAS[i] + n, corda: i, pos: n };
            obj.alvos.push(a);
        }
        const e = etiqueta(NOMES[i], { fonte: 26 }, [0.8, 0.4]);
        e.position.set(XN - 0.6, 1.9, zC(i) * 2.2);
        g.add(e);
    }
    const dedo = malha(new THREE.SphereGeometry(0.16, 14, 10), mat(0xffd166, 0.3, 0, { emissive: 0x6b5200 }), g, 0, 1.62, 0);
    dedo.visible = false;
    const rotDedo = etiqueta('1º dedo', { fonte: 24, w: 160 }, [1.6, 0.5]);
    rotDedo.visible = false;
    g.add(rotDedo);
    // arco
    obj.arco = new THREE.Group();
    malha(new THREE.CylinderGeometry(0.05, 0.05, 8.5, 8), mat(0x5a2d14, 0.4), obj.arco, 0, 0.22, 0);
    malha(new THREE.BoxGeometry(0.04, 0.02, 8.0), mat(0xf4f0e2, 0.8), obj.arco, 0, 0, 0).rotation.x = 0;
    obj.arco.children[0].rotation.x = Math.PI / 2;
    obj.arco.position.set(3.1, 1.62, 0);
    g.add(obj.arco);
    obj.arco.traverse((o) => { if (o.isMesh) o.userData = { inst: 'violino' }; });
    obj.arcoAmp = 0;
    obj.partes = [
        parte('corpo', ['Caixa de ressonância', 'corpo', 'caixa acústica', 'caixa harmônica', 'tampo', 'caixa'], [corpo], 'Tampo de abeto e fundo de bordo: a caixa amplifica a vibração que chega pelo cavalete.'),
        parte('efes', ['Efes', 'aberturas em f', 'furos em f', 'ouvidos'], efes, 'Aberturas em forma de f no tampo: deixam o ar da caixa vibrar e soltam o som.'),
        parte('braco', ['Braço'], [braco], 'Peça de madeira que liga o corpo à cabeça e sustenta o espelho.'),
        parte('espelho', ['Espelho', 'escala'], [espelho], 'Prancha de ébano sem trastes: o dedo define a nota direto na corda (afinação contínua).'),
        parte('voluta', ['Voluta', 'caracol'], [voluta], 'Ornamento em espiral na ponta da cabeça.'),
        parte('cravelhas', ['Cravelhas', 'cravelha', 'cravelheiro', 'tarraxas'], [cravelheiro, ...cravelhas], 'Pinos cônicos no cravelheiro que tensionam as cordas para afinar.'),
        parte('cavalete', ['Cavalete', 'ponte'], [cavalete], 'Peça de bordo que apoia as cordas e passa a vibração delas para o tampo.'),
        parte('estandarte', ['Estandarte', 'cordal', 'arremate'], [estandarte], 'Prende a outra ponta das cordas; costuma ter os microafinadores.'),
        parte('arco', ['Arco'], [obj.arco], 'Vara com crina de cavalo e breu: o atrito faz a corda vibrar continuamente.'),
        parte('cordas', ['Cordas', 'corda'], obj.cordas, 'Quatro cordas afinadas em quintas: G3 D4 A4 E5.'),
    ];
    // dedo usado na 1ª posição: 1 semitom/2 semitons → 1º dedo; 3/4 → 2º; 5 → 3º; 6/7 → 4º (7 = uníssono com a corda seguinte)
    const DEDO = [null, 1, 1, 2, 2, 3, 4, 4];
    obj.acionar = (u) => {
        let { corda, pos } = u;
        if (corda == null) {
            for (let i = 3; i >= 0; i--) { const n = u.midi - CORDAS[i]; if (n >= 0 && n <= 7) { corda = i; pos = n; break; } }
            if (corda == null) { corda = 3; pos = null; }
        }
        const c = obj.cordas[corda];
        c.userData.amp = 0.05;
        c.material.emissive.set(0xa78bfa);
        obj.arcoAmp = 1;
        obj.arco.position.z = zC(corda);
        if (pos) {
            dedo.visible = true;
            dedo.position.set(xPos(pos) - 0.15, 1.6, zC(corda));
            rotDedo.material.map = texTexto(DEDO[pos] + 'º dedo', { fonte: 24, w: 160 });
            rotDedo.position.set(xPos(pos), 2.3, zC(corda));
            rotDedo.visible = true;
        } else { dedo.visible = false; rotDedo.visible = pos === 0; if (pos === 0) { rotDedo.material.map = texTexto('corda solta', { fonte: 24, w: 160 }); rotDedo.position.set(3.4, 2.3, zC(corda)); } }
        clearTimeout(dedo.userData.t);
        dedo.userData.t = setTimeout(() => { dedo.visible = false; rotDedo.visible = false; }, 900);
        obj.info = pos == null ? 'Acima da 1ª posição: mude de posição (mão sobe no espelho).' : pos === 0 ? `Corda solta ${NOMES[corda]}` : `Corda ${NOMES[corda]}, ${DEDO[pos]}º dedo (1ª posição)`;
    };
    obj.animar = (t) => {
        for (const c of obj.cordas) if (c.userData.amp > 0.001) {
            c.position.y = c.userData.y + Math.sin(t * 90) * c.userData.amp;
            c.userData.amp *= 0.95;
            if (c.userData.amp < 0.003) { c.userData.amp = 0; c.position.y = c.userData.y; c.material.emissive.set(0); }
        }
        if (obj.arcoAmp > 0.01) { obj.arco.position.x = 3.1 + Math.sin(t * 6) * 1.6 * obj.arcoAmp; obj.arcoAmp *= 0.985; }
    };
    return obj;
}

/* ======================= trompete ======================= */
// pistões por nota ESCRITA (trompete em Si♭)
const PIST_TPT = {
    54: '123', 55: '13', 56: '23', 57: '12', 58: '1', 59: '2', 60: '', 61: '123', 62: '13', 63: '23', 64: '12', 65: '1', 66: '2', 67: '',
    68: '23', 69: '12', 70: '1', 71: '2', 72: '', 73: '12', 74: '1', 75: '2', 76: '', 77: '1', 78: '2', 79: '', 80: '23', 81: '12', 82: '1', 83: '2', 84: '',
};
const ABAIXA = { '': 0, 2: 1, 1: 2, 12: 3, 23: 3, 13: 5, 123: 6 };
const SERIE_C = { 48: 1, 60: 2, 67: 3, 72: 4, 76: 5, 79: 6, 82: 7, 84: 8 };
function trompete() {
    const obj = { id: 'trompete', grupo: new THREE.Group(), alvos: [], corMats: [] };
    const g = obj.grupo;
    const metal = mat(0xd9b04f, 0.25, 0.9);
    obj.corMats.push(metal);
    const corpo = new THREE.Group();
    corpo.position.y = 1.6;
    g.add(corpo);
    const tuboX = (x0, x1, y, r) => { const t = malha(new THREE.CylinderGeometry(r, r, x1 - x0, 16), metal, corpo, (x0 + x1) / 2, y, 0); t.rotation.z = Math.PI / 2; t.userData = { inst: 'trompete' }; return t; };
    const chumbo = tuboX(-5.2, -0.6, 1.0, 0.16);   // tubo de chumbo
    tuboX(-3.4, 1.8, -0.2, 0.2);    // tubo da campana
    tuboX(-3.6, -0.6, 0.4, 0.15);
    const bocal = malha(new THREE.CylinderGeometry(0.3, 0.12, 0.8, 16), METAL, corpo, -5.6, 1.0, 0);
    bocal.rotation.z = Math.PI / 2;
    const curvas = [];
    for (const [x, y, r] of [[-3.4, 0.4, 0.3], [2.2, 0.4, 0.6]]) {
        const curva = malha(new THREE.TorusGeometry(r, 0.15, 10, 24, Math.PI), metal, corpo, x, y - 0.3 + (r === 0.6 ? 0 : 0.0), 0);
        curva.rotation.z = r === 0.6 ? -Math.PI / 2 : Math.PI / 2;
        curva.userData = { inst: 'trompete' };
        curvas.push(curva);
    }
    // campana (perfil girado)
    const pts = [];
    for (let k = 0; k <= 20; k++) { const u = k / 20; pts.push(new THREE.Vector2(0.2 + Math.pow(u, 3.2) * 1.6, u * 4.6)); }
    const camp = malha(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ color: 0xd9b04f, roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide }), corpo, 1.8, -0.2, 0);
    camp.rotation.z = -Math.PI / 2;
    camp.userData = { inst: 'trompete' };
    obj.corMats.push(camp.material);
    // pistões
    obj.pistoes = [];
    [-0.3, 0.45, 1.2].forEach((x, k) => {
        malha(new THREE.CylinderGeometry(0.3, 0.3, 2.4, 20), metal, corpo, x, 0.3, 0).userData = { inst: 'trompete', pistao: k + 1 };
        const p = new THREE.Group();
        p.position.set(x, 1.65, 0);
        malha(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 8), METAL, p, 0, 0, 0);
        malha(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 20), mat(0xf4efe4, 0.3, 0.1, { emissive: 0 }), p, 0, 0.32, 0);
        p.traverse((o) => { if (o.isMesh) o.userData = { inst: 'trompete', pistao: k + 1 }; });
        corpo.add(p);
        const e = etiqueta(String(k + 1), { fonte: 26 }, [0.6, 0.3]);
        e.position.set(x, 2.5, 0);
        corpo.add(e);
        obj.pistoes.push(p);
    });
    filaDeNotas(obj, 60, 84, -2, 4.2, 0.85);
    const camisas = corpo.children.filter((m) => m.isMesh && m.userData.pistao);
    obj.partes = [
        parte('bocal', ['Bocal', 'boquilha'], [bocal], 'Onde os lábios vibram: no trompete o som nasce nos lábios, não numa palheta.'),
        parte('chumbo', ['Tubo de chumbo', 'leadpipe', 'tubo de entrada'], [chumbo], 'Primeiro trecho de tubo, que recebe o bocal.'),
        parte('pistoes', ['Pistões', 'pistão', 'válvulas', 'êmbolos'], [...camisas, ...obj.pistoes], 'Cada pistão desvia o ar por um tubo extra: o 2 abaixa ½ tom, o 1 abaixa 1 tom e o 3 abaixa 1½ tom.'),
        parte('bomba', ['Bomba de afinação', 'bomba', 'vara de afinação'], [curvas[1]], 'Curva móvel que se puxa para alongar o tubo e acertar a afinação geral.'),
        parte('campana', ['Campana', 'pavilhão', 'sino'], [camp], 'Boca cônica no fim do tubo: irradia o som e define o brilho do timbre.'),
    ];
    obj.acionar = (u) => {
        pressionarPad(obj, u.midi);
        const esc = u.midi + 2;
        const comb = PIST_TPT[esc];
        if (comb == null) { obj.info = 'Fora da digitação usual.'; return; }
        obj.pistoes.forEach((p, k) => {
            const desce = comb.includes(String(k + 1));
            p.position.y = desce ? 1.35 : 1.65;
            p.children[1].material.emissive.setHex(desce ? 0x2c4fb0 : 0);
        });
        clearTimeout(obj.t);
        obj.t = setTimeout(() => obj.pistoes.forEach((p) => { p.position.y = 1.65; p.children[1].material.emissive.setHex(0); }), 700);
        const harm = SERIE_C[esc + (ABAIXA[comb] || 0)];
        obj.info = `Pistões: ${comb ? comb.split('').join(' + ') : 'nenhum (aberto)'}${harm ? ` · ${harm}º harmônico da série` : ''}`;
    };
    obj.animar = () => {};
    return obj;
}

/* ======================= saxofone (representação) ======================= */
// chaves principais por nota ESCRITA (mão esquerda 1-3, direita 4-6) + chave de oitava
function chavesSax(esc) {
    const pc = ((esc % 12) + 12) % 12;
    const tab = { 2: '123456', 3: '123456', 4: '12345', 5: '1234', 6: '1235', 7: '123', 8: '123', 9: '12', 10: '1', 11: '1', 0: '2', 1: '' };
    let k = tab[pc] ?? '';
    if (esc <= 61) k = esc === 61 ? '123456' : esc <= 60 ? '123456' : k;
    const oitava = esc >= 74;
    return { k, oitava };
}
function saxofone() {
    const obj = { id: 'saxAlto', grupo: new THREE.Group(), alvos: [], corMats: [] };
    const g = obj.grupo;
    const latao = mat(0xd4a83e, 0.25, 0.9, { side: THREE.DoubleSide });
    obj.corMats.push(latao);
    const corpo = new THREE.Group();
    corpo.position.set(0, 0.2, 0);
    corpo.rotation.z = 0.12;
    g.add(corpo);
    const tubo = malha(new THREE.CylinderGeometry(0.32, 0.55, 6.2, 28), latao, corpo, 0, 3.1, 0);
    const curva = malha(new THREE.TorusGeometry(0.85, 0.55, 18, 30, Math.PI), latao, corpo, 0.85, 0, 0);
    curva.rotation.z = Math.PI;
    const pts = [];
    for (let k = 0; k <= 20; k++) { const u = k / 20; pts.push(new THREE.Vector2(0.55 + Math.pow(u, 2.6) * 1.0, u * 3.6)); }
    const campana = malha(new THREE.LatheGeometry(pts, 36), latao, corpo, 1.7, 0, 0);
    // tudel (pescoço) e boquilha
    const curvaT = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 6.1, 0), new THREE.Vector3(0, 6.8, 0), new THREE.Vector3(-0.5, 7.3, 0), new THREE.Vector3(-1.3, 7.4, 0)]);
    const tudel = malha(new THREE.TubeGeometry(curvaT, 24, 0.2, 12), latao, corpo);
    const boq = malha(new THREE.CylinderGeometry(0.12, 0.22, 0.9, 16), PRETO, corpo, -1.7, 7.42, 0);
    boq.rotation.z = Math.PI / 2;
    [tubo, curva, campana, tudel, boq].forEach((m) => { m.userData = { inst: 'saxAlto' }; });
    obj.chaves = [5.2, 4.6, 4.0, 2.6, 2.0, 1.4].map((y, k) => {
        const c = malha(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 18), mat(0xf5f0e6, 0.25, 0.1, { emissive: 0 }), corpo, 0.05, y, 0.5);
        c.rotation.x = Math.PI / 2;
        c.userData = { inst: 'saxAlto', chave: k + 1 };
        const e = etiqueta(String(k + 1), { fonte: 26 }, [0.5, 0.25]);
        e.position.set(-0.75, y, 0.4);
        corpo.add(e);
        return c;
    });
    obj.oitava = malha(new THREE.BoxGeometry(0.35, 0.12, 0.25), mat(0xf5f0e6, 0.25, 0.1, { emissive: 0 }), corpo, -0.3, 6.6, 0.3);
    obj.oitava.userData = { inst: 'saxAlto', chave: 'oitava' };
    const e8 = etiqueta('8ª', { fonte: 26 }, [0.5, 0.25]);
    e8.position.set(-0.9, 6.6, 0.3);
    corpo.add(e8);
    const fila = filaDeNotas(obj, 62, 84, -9, 4.0, 0.8);
    fila.position.x = 1;
    obj.partes = [
        parte('boquilha', ['Boquilha', 'bocal'], [boq], 'Recebe a palheta de cana presa pela abraçadeira: a palheta vibra contra ela.'),
        parte('tudel', ['Tudel', 'pescoço'], [tudel], 'Tubo curvo e removível entre a boquilha e o corpo; tem a chave de oitava.'),
        parte('corpo', ['Corpo', 'tubo'], [tubo], 'Tubo cônico de latão com as chaves; apesar do metal, o sax é da família das madeiras (palheta).'),
        parte('curva', ['Curva', 'culatra', 'cotovelo'], [curva], 'Curva em U na parte de baixo, que dobra o tubo.'),
        parte('campana', ['Campana', 'pavilhão', 'sino'], [campana], 'Saída alargada do tubo, virada para cima.'),
        parte('chaves', ['Chaves', 'chave', 'sapatilhas'], obj.chaves, 'Chaves com sapatilhas fecham os furos do tubo; as seis principais ficam sob os dedos.'),
        parte('oitava', ['Chave de oitava', 'chave de registro'], [obj.oitava], 'Abre um pequeno furo que faz o tubo soar uma oitava acima.'),
    ];
    obj.acionar = (u) => {
        pressionarPad(obj, u.midi);
        const esc = u.midi + 9;
        const { k, oitava } = chavesSax(esc);
        obj.chaves.forEach((c, i) => c.material.emissive.setHex(k.includes(String(i + 1)) ? 0x2c4fb0 : 0));
        obj.oitava.material.emissive.setHex(oitava ? 0x2c4fb0 : 0);
        clearTimeout(obj.t);
        obj.t = setTimeout(() => { obj.chaves.forEach((c) => c.material.emissive.setHex(0)); obj.oitava.material.emissive.setHex(0); }, 800);
        obj.info = `Escrito ${T.nomeAltura(T.soletrarMidi(esc, 0))} · chaves ${k ? k.split('').join(' ') : 'todas abertas'}${oitava ? ' + chave de oitava' : ''} (simplificado)`;
    };
    obj.animar = () => {};
    return obj;
}

/* ======================= kalimba ======================= */
const KALIMBA = [86, 83, 79, 76, 72, 69, 65, 62, 60, 64, 67, 71, 74, 77, 81, 84, 88];
function kalimba() {
    const obj = { id: 'kalimba', grupo: new THREE.Group(), alvos: [], corMats: [] };
    const g = obj.grupo;
    const madeira = mat(0xb27a46, 0.55, 0.05);
    obj.corMats.push(madeira);
    const caixaK = malha(new THREE.BoxGeometry(8.4, 1.0, 6.4), madeira, g, 0, 0, 0.6);
    caixaK.userData = { inst: 'kalimba' };
    const bocaK = malha(new THREE.CylinderGeometry(0.7, 0.7, 0.05, 28), PRETO, g, 0, 0.51, -1.6);
    const ponteK = [malha(new THREE.BoxGeometry(7.6, 0.25, 0.3), METAL, g, 0, 0.62, -0.6), malha(new THREE.BoxGeometry(7.6, 0.2, 0.25), METAL, g, 0, 0.62, -1.0)];
    obj.laminas = new Map();
    KALIMBA.forEach((m, i) => {
        const L = 4.4 * Math.sqrt(T.freq(60) / T.freq(m));
        const x = (i - 8) * 0.44;
        const piv = new THREE.Group();
        piv.position.set(x, 0.78, -0.6);
        g.add(piv);
        const l = malha(new THREE.BoxGeometry(0.28, 0.07, L), mat(0xd8dbe4, 0.2, 0.95, { emissive: 0 }), piv, 0, 0, L / 2);
        l.rotation.x = -0.04;
        l.userData = { inst: 'kalimba', midi: m };
        obj.alvos.push(l);
        obj.laminas.set(m, { piv, l, amp: 0 });
        const nome = T.LETRAS[[0, 2, 4, 5, 7, 9, 11].indexOf(m % 12)];
        plaquinha(nome, g, x, 0.52, -0.6 + L + 0.45, 0.5);
    });
    obj.partes = [
        parte('laminas', ['Lâminas', 'dentes', 'teclas', 'palhetas', 'lamelas', 'línguas'], [...obj.laminas.values()].map((k) => k.l), 'Lâminas de aço presas numa ponta: a parte livre mais curta vibra mais rápido (nota mais aguda).'),
        parte('caixa', ['Caixa de ressonância', 'caixa', 'corpo', 'tampo'], [caixaK], 'Caixa de madeira oca que amplifica a vibração das lâminas.'),
        parte('boca', ['Boca', 'furo', 'abertura', 'furo de som'], [bocaK], 'Furo da caixa: tampar e destampar com o dedo dá um efeito de vibrato.'),
        parte('ponte', ['Ponte', 'rastilho', 'cavalete', 'barra de pressão'], ponteK, 'Barras de metal que prendem as lâminas; o comprimento livre depois delas define a nota.'),
    ];
    obj.acionar = (u) => {
        const k = obj.laminas.get(u.midi);
        if (!k) return;
        k.amp = 1;
        k.l.material.emissive.setHex(0x4d6bd0);
    };
    obj.animar = (t) => {
        for (const k of obj.laminas.values()) if (k.amp > 0.01) {
            k.piv.rotation.x = Math.sin(t * 60) * 0.04 * k.amp;
            k.amp *= 0.95;
            if (k.amp < 0.02) { k.amp = 0; k.piv.rotation.x = 0; k.l.material.emissive.setHex(0); }
        }
    };
    return obj;
}

export function criarInstrumentos3D() {
    const lista = [bateria(), baixo(), flautaDoce(), xilofone(), violino(), trompete(), saxofone(), kalimba()];
    return Object.fromEntries(lista.map((o) => [o.id, o]));
}
export { texTexto };
