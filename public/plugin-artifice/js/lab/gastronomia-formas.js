/*
 * Geometria procedural dos alimentos (uma forma 3D por corte) e partículas de tempero.
 * Tudo é montado com o centro da base em (0,0,0) e tamanho de referência ≈ 1 porção de ~90 g.
 */
import * as THREE from 'three';

export function hash(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(semente) {
    let a = semente || 1;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function mat(cor, opcoes = {}) { return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6, ...opcoes }); }

function instanciado(geo, material, n, posicionar, cor, variar = 0.12, r = Math.random) {
    const m = new THREE.InstancedMesh(geo, material, n);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (let k = 0; k < n; k++) {
        o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
        posicionar(o, k);
        o.updateMatrix();
        m.setMatrixAt(k, o.matrix);
        c.copy(cor).offsetHSL(0, 0, (r() - 0.5) * variar);
        m.setColorAt(k, c);
    }
    m.castShadow = true; m.receiveShadow = true;
    return m;
}

function discoIrregular(raio, altura, r, segs = 40) {
    const forma = new THREE.Shape();
    for (let k = 0; k <= segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const rr = raio * (0.82 + 0.18 * Math.sin(a * 3 + r() * 6) * r() + 0.1 * r());
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        k ? forma.lineTo(x, y) : forma.moveTo(x, y);
    }
    const geo = new THREE.ExtrudeGeometry(forma, { depth: altura, bevelEnabled: true, bevelThickness: altura * 0.6, bevelSize: Math.min(altura * 0.8, raio * 0.2), bevelSegments: 3, curveSegments: 8 });
    geo.rotateX(-Math.PI / 2);
    return geo;
}

/** espalha n peças num montinho de raio R e altura H */
function montinho(r, R, H) {
    return (o) => {
        const rr = R * Math.sqrt(r()), a = r() * Math.PI * 2;
        o.position.set(Math.cos(a) * rr, 0.01 + (1 - (rr / R) ** 2) * H * Math.sqrt(r()), Math.sin(a) * rr);
        o.rotation.set(r() * 6, r() * 6, r() * 6);
    };
}

/**
 * Constrói o grupo 3D de um ingrediente.
 * opcoes: { forma, cor (THREE.Color), cat, nome, metodo, visual (do método), semente }
 */
export function construirForma({ forma, cor, cat, nome, metodo, visual, semente }) {
    const g = new THREE.Group();
    const r = rng(semente);
    const rug = visual?.rugosidade ?? 0.55;
    const brilho = visual?.brilho ? 0.22 : rug;
    const add = (m) => { m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    const M = (c = cor, o = {}) => mat(c, { roughness: brilho, ...o });
    const n = nome || '';
    let plano = false; // forma plana (recebe marcas de grelha)

    switch (forma) {
        case 'graos': {
            const grande = /castanh|amêndoa|amendoa|nozes|avel|pistache|caju/i.test(n);
            const medio = /feij|lentil|ervilh|milho|bico|amendo|soja|quinoa/i.test(n);
            const raioGrao = grande ? 0.04 : medio ? 0.022 : 0.015;
            const alongado = /arroz/i.test(n) ? 2.3 : grande ? 1.4 : 1.2;
            const qtd = grande ? 26 : 320;
            const caldo = /feij/i.test(n) && visual && metodo !== 'cru';
            g.add(instanciado(new THREE.SphereGeometry(raioGrao, 7, 5), M(cor, { roughness: caldo ? 0.25 : rug }), qtd, (o) => {
                montinho(r, 0.3, caldo ? 0.07 : 0.15)(o);
                o.scale.set(alongado, 1, 1);
            }, cor, 0.12, r));
            if (caldo) add(new THREE.Mesh(discoIrregular(0.33, 0.02, r), M(cor.clone().offsetHSL(0, 0, -0.05), { roughness: 0.15 })));
            break;
        }
        case 'fios': {
            const material = M(cor, { roughness: 0.45 });
            for (let k = 0; k < 16; k++) {
                const pts = [];
                let x = (r() - 0.5) * 0.4, z = (r() - 0.5) * 0.4;
                for (let p = 0; p < 7; p++) {
                    x = THREE.MathUtils.clamp(x + (r() - 0.5) * 0.2, -0.3, 0.3);
                    z = THREE.MathUtils.clamp(z + (r() - 0.5) * 0.2, -0.3, 0.3);
                    pts.push(new THREE.Vector3(x, 0.02 + r() * 0.1 * (1 - Math.hypot(x, z) / 0.45), z));
                }
                add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.011, 6), material));
            }
            break;
        }
        case 'po': {
            const geo = new THREE.ConeGeometry(0.2, 0.11, 24, 3);
            const p = geo.attributes.position;
            for (let k = 0; k < p.count; k++) if (p.getY(k) < 0.05) p.setXYZ(k, p.getX(k) * (0.9 + r() * 0.2), p.getY(k), p.getZ(k) * (0.9 + r() * 0.2));
            geo.computeVertexNormals();
            add(new THREE.Mesh(geo, M(cor, { roughness: 0.95 }))).position.y = 0.055;
            break;
        }
        case 'molho':
            add(new THREE.Mesh(discoIrregular(0.26, 0.018, r), M(cor, { roughness: 0.15 })));
            break;
        case 'liquido':
            add(new THREE.Mesh(discoIrregular(0.3, 0.012, r), M(cor, { roughness: 0.05, transparent: true, opacity: 0.78 })));
            break;
        case 'pure': {
            const pts = [];
            for (let k = 0; k <= 14; k++) { const t = k / 14; pts.push(new THREE.Vector2(0.25 * Math.sin(t * Math.PI / 2) * (1 + 0.04 * Math.sin(t * 20)), 0.11 * Math.cos(t * Math.PI / 2))); }
            pts.reverse();
            const dome = add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), M(cor, { roughness: 0.35 })));
            dome.scale.set(1, 1, 0.92);
            // sulcos em espiral feitos com a colher
            for (let k = 1; k <= 3; k++) {
                const anel = add(new THREE.Mesh(new THREE.TorusGeometry(0.06 * k, 0.008, 6, 40), M(cor.clone().offsetHSL(0, 0, 0.04))));
                anel.rotation.x = Math.PI / 2; anel.position.y = 0.11 * Math.cos(Math.asin(Math.min(1, 0.06 * k / 0.25))) - 0.004;
            }
            break;
        }
        case 'folha': {
            const grande = !/manjeric|hortel|alecrim|tomilho|louro/i.test(n);
            const qtd = grande ? 11 : 16;
            for (let k = 0; k < qtd; k++) {
                const geo = grande ? new THREE.PlaneGeometry(0.24, 0.17, 8, 6) : new THREE.PlaneGeometry(0.07, 0.04, 4, 2);
                const p = geo.attributes.position;
                for (let v = 0; v < p.count; v++) {
                    const x = p.getX(v), y = p.getY(v);
                    p.setZ(v, Math.sin(x * 9 + k) * 0.015 + (x * x) * 1.2 + Math.cos(y * 25) * 0.006);
                }
                geo.computeVertexNormals();
                const m = add(new THREE.Mesh(geo, M(cor.clone().offsetHSL(0, 0, (r() - 0.5) * 0.15), { side: THREE.DoubleSide, roughness: 0.45 })));
                const a = r() * Math.PI * 2, rr = r() * (grande ? 0.14 : 0.12);
                m.position.set(Math.cos(a) * rr, 0.03 + r() * (grande ? 0.07 : 0.03), Math.sin(a) * rr);
                m.rotation.set(-Math.PI / 2 + (r() - 0.5) * 1.2, (r() - 0.5) * 0.8, r() * Math.PI * 2);
            }
            break;
        }
        case 'rodelas': {
            const n2 = 9;
            const fino = /cebolinha/i.test(n);
            const raio = fino ? 0.018 : 0.07;
            g.add(instanciado(new THREE.CylinderGeometry(raio, raio, 0.022, 28), M(cor, { roughness: 0.35 }), fino ? 40 : n2, fino ? montinho(r, 0.15, 0.04) : (o, k) => {
                const a = (k / n2) * Math.PI * 2;
                o.position.set(Math.cos(a) * 0.14, 0.02 + k * 0.004, Math.sin(a) * 0.14);
                o.rotation.set(0.25 * Math.sin(a), r(), 0.25 * Math.cos(a));
            }, cor, 0.08, r));
            if (!fino) {
                const miolo = cor.clone().offsetHSL(0, -0.1, 0.16);
                g.add(instanciado(new THREE.CylinderGeometry(0.042, 0.042, 0.024, 20), M(miolo, { roughness: 0.3 }), n2, (o, k) => {
                    const a = (k / n2) * Math.PI * 2;
                    o.position.set(Math.cos(a) * 0.14, 0.021 + k * 0.004, Math.sin(a) * 0.14);
                    o.rotation.set(0.25 * Math.sin(a), 0, 0.25 * Math.cos(a));
                }, miolo, 0.04, r));
            }
            plano = true;
            break;
        }
        case 'fatias': {
            const qtd = 6;
            for (let k = 0; k < qtd; k++) {
                const geo = new THREE.CylinderGeometry(0.1, 0.1, 0.016, 32);
                const m = add(new THREE.Mesh(geo, M(cor.clone().offsetHSL(0, 0, (r() - 0.5) * 0.06))));
                m.scale.set(1.35, 1, 0.75);
                m.position.set((k - (qtd - 1) / 2) * 0.06, 0.012 + k * 0.009, (r() - 0.5) * 0.02);
                m.rotation.set(0, 0.35, -0.18);
            }
            plano = true;
            break;
        }
        case 'cubos': case 'macedonia': case 'brunoise': {
            const lado = forma === 'cubos' ? 0.055 : forma === 'macedonia' ? 0.032 : 0.016;
            const qtd = forma === 'cubos' ? 26 : forma === 'macedonia' ? 70 : 300;
            g.add(instanciado(new THREE.BoxGeometry(lado, lado, lado), M(cor), qtd, (o) => {
                montinho(r, forma === 'cubos' ? 0.22 : 0.2, forma === 'cubos' ? 0.1 : 0.08)(o);
                o.position.y += lado / 2;
                const s = 0.85 + r() * 0.3; o.scale.set(s, s, s);
            }, cor, 0.12, r));
            break;
        }
        case 'julienne': {
            g.add(instanciado(new THREE.BoxGeometry(0.012, 0.012, 0.15), M(cor), 90, (o) => {
                const rr = 0.16 * Math.sqrt(r()), a = r() * Math.PI * 2;
                o.position.set(Math.cos(a) * rr, 0.01 + (1 - rr / 0.17) * 0.08 * r(), Math.sin(a) * rr);
                o.rotation.set((r() - 0.5) * 0.5, r() * Math.PI, (r() - 0.5) * 0.3);
            }, cor, 0.12, r));
            break;
        }
        case 'picado': {
            const geo = new THREE.DodecahedronGeometry(0.018, 0);
            g.add(instanciado(geo, M(cor), 140, (o) => {
                montinho(r, 0.19, 0.07)(o);
                o.scale.set(0.6 + r() * 0.9, 0.5 + r() * 0.5, 0.6 + r() * 0.9);
            }, cor, 0.16, r));
            break;
        }
        case 'ralado': {
            g.add(instanciado(new THREE.BoxGeometry(0.006, 0.005, 0.05), M(cor, { roughness: 0.7 }), 360, (o) => {
                montinho(r, 0.18, 0.1)(o);
            }, cor, 0.1, r));
            break;
        }
        case 'file': {
            const geo = discoIrregular(0.18, 0.035, r, 32);
            const m = add(new THREE.Mesh(geo, M(cor)));
            m.scale.set(1.35, 1, 0.85);
            if (cat === 'peixes') {
                // lascas típicas do peixe
                for (let k = -3; k <= 3; k++) {
                    const l = add(new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.2), M(cor.clone().offsetHSL(0, 0, 0.07))));
                    l.position.set(k * 0.045, 0.072, 0); l.rotation.y = 0.35;
                }
            } else if (cat === 'carnes' || cat === 'aves') {
                // veio de gordura
                const v = add(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 30, Math.PI * 0.8), M(new THREE.Color('#f2e6d0').lerp(cor, 0.3))));
                v.rotation.x = Math.PI / 2; v.position.y = 0.045; v.scale.set(1.3, 0.85, 1);
            }
            plano = true;
            break;
        }
        case 'inteiro':
        default:
            plano = inteiro(g, add, M, { cor, cat, nome: n, metodo, r, rug });
    }

    if (visual?.marcas && plano) {
        const caixa = new THREE.Box3().setFromObject(g);
        const marca = mat('#1e0f08', { roughness: 0.9 });
        const w = caixa.max.z - caixa.min.z;
        for (let k = -2; k <= 2; k++) {
            const l = add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, w * 0.85), marca));
            l.position.set(k * (caixa.max.x - caixa.min.x) / 6, caixa.max.y - 0.001, (caixa.min.z + caixa.max.z) / 2);
            l.rotation.y = 0.6;
        }
    }
    if (visual?.crosta) {
        // farelos da farinha de rosca
        const caixa = new THREE.Box3().setFromObject(g);
        espalharSobre(g, new THREE.DodecahedronGeometry(0.006, 0), mat('#d8a04a', { roughness: 0.95 }), 70, caixa, r);
    }
    return g;
}

function inteiro(g, add, M, { cor, cat, nome, metodo, r, rug }) {
    const n = nome;
    if (cat === 'graos' && /pão|pao/i.test(n) && !/forma/i.test(n)) {
        const m = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 8, 16), M(cor, { roughness: 0.8 })));
        m.rotation.z = Math.PI / 2; m.scale.set(1, 1, 0.85); m.position.y = 0.09;
        for (let k = -1; k <= 1; k++) {
            const corte = add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.13), M(cor.clone().offsetHSL(0, 0, 0.12))));
            corte.position.set(k * 0.1, 0.185, 0); corte.rotation.y = 0.5;
        }
        return false;
    }
    if (cat === 'carnes') {
        const m = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.22, 8, 20), M(cor)));
        m.rotation.z = Math.PI / 2; m.scale.set(0.72, 1, 0.9); m.position.y = 0.1;
        if (/costel/i.test(n)) {
            for (let k = -1; k <= 1; k++) {
                const osso = add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), M(new THREE.Color('#efe6d6'))));
                osso.rotation.x = Math.PI / 2; osso.position.set(k * 0.1, 0.06, 0);
            }
        }
        return true;
    }
    if (cat === 'aves') {
        if (/coxa|asa/i.test(n)) {
            for (let k = 0; k < 2; k++) {
                const coxa = new THREE.Group();
                const carne = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), M(cor)); carne.scale.set(1.5, 0.85, 1);
                const osso = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.12, 10), M(new THREE.Color('#efe6d6')));
                osso.rotation.z = Math.PI / 2; osso.position.x = 0.15;
                coxa.add(carne, osso);
                coxa.traverse((o) => { o.castShadow = o.receiveShadow = true; });
                coxa.position.set(0, 0.06, (k - 0.5) * 0.17); coxa.rotation.y = (k - 0.5) * 0.6;
                g.add(coxa);
            }
            return false;
        }
        if (/cora/i.test(n)) {
            g.add(instanciado(new THREE.ConeGeometry(0.03, 0.06, 10), M(cor), 12, (o) => {
                montinho(r, 0.15, 0.04)(o); o.rotation.set(Math.PI / 2 + (r() - 0.5), r() * 6, 0);
            }, cor, 0.1, r));
            return false;
        }
        const corpo = add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 28, 18), M(cor)));
        corpo.scale.set(1.25, 0.8, 1); corpo.position.y = 0.13;
        for (const s of [-1, 1]) {
            const p = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.1, 6, 12), M(cor)));
            p.position.set(0.17, 0.12, s * 0.09); p.rotation.z = -1.1;
        }
        return false;
    }
    if (cat === 'peixes') {
        if (/camar/i.test(n)) {
            g.add(instanciado(new THREE.TorusGeometry(0.045, 0.018, 8, 20, Math.PI * 1.4), M(cor), 7, (o, k) => {
                const a = (k / 7) * Math.PI * 2;
                o.position.set(Math.cos(a) * 0.13, 0.03, Math.sin(a) * 0.13);
                o.rotation.set(Math.PI / 2, 0, a);
            }, cor, 0.06, r));
            return false;
        }
        if (/mexilh/i.test(n)) {
            g.add(instanciado(new THREE.SphereGeometry(0.06, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(new THREE.Color('#1d2233'), { roughness: 0.25 }), 7, (o, k) => {
                const a = (k / 7) * Math.PI * 2;
                o.position.set(Math.cos(a) * 0.14, 0.01, Math.sin(a) * 0.14); o.scale.set(1.6, 0.6, 0.9); o.rotation.y = a;
            }, new THREE.Color('#1d2233'), 0.05, r));
            g.add(instanciado(new THREE.SphereGeometry(0.045, 12, 8), M(cor), 7, (o, k) => {
                const a = (k / 7) * Math.PI * 2;
                o.position.set(Math.cos(a) * 0.14, 0.035, Math.sin(a) * 0.14); o.scale.set(1.5, 0.35, 0.8); o.rotation.y = a;
            }, cor, 0.05, r));
            return false;
        }
        if (/polvo/i.test(n)) {
            for (let k = 0; k < 8; k++) {
                const a = (k / 8) * Math.PI * 2, pts = [];
                for (let p = 0; p < 8; p++) {
                    const d = 0.03 + p * 0.035, curva = a + p * 0.18;
                    pts.push(new THREE.Vector3(Math.cos(curva) * d, 0.02 + Math.max(0, 0.04 - p * 0.006), Math.sin(curva) * d));
                }
                add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.016, 8), M(cor)));
            }
            return false;
        }
        const corpo = add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 16), M(cor, { roughness: 0.3 })));
        corpo.scale.set(2.2, 0.55, 0.7); corpo.position.y = 0.055;
        const cauda = add(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 4), M(cor)));
        cauda.rotation.z = Math.PI / 2; cauda.scale.set(1, 1, 0.25); cauda.position.set(-0.27, 0.055, 0);
        const olho = add(new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), M(new THREE.Color('#111'), { roughness: 0.1 })));
        olho.position.set(0.17, 0.075, 0.05);
        return true;
    }
    if (cat === 'ovos') {
        if (/leite|iogurte|creme/i.test(n)) { add(new THREE.Mesh(discoIrregular(0.28, 0.014, r), M(cor, { roughness: 0.1 }))); return false; }
        if (/queijo|ricota/i.test(n)) {
            const cunha = add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 32, 1, false, 0, Math.PI / 3), M(cor)));
            cunha.position.y = 0.06;
            return false;
        }
        const frito = ['frito', 'grelhado', 'salteado', 'refogado'].includes(metodo);
        if (frito) {
            add(new THREE.Mesh(discoIrregular(0.2, 0.012, r), M(new THREE.Color('#fbf8f1'), { roughness: 0.3 }))).position.y = 0.004;
            const gema = add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(cor, { roughness: 0.15 })));
            gema.scale.y = 0.75; gema.position.set(0.02, 0.02, 0.01);
            return false;
        }
        const pts = [];
        for (let k = 0; k <= 20; k++) { const t = k / 20 * Math.PI; pts.push(new THREE.Vector2(Math.sin(t) * 0.07 * (1 - 0.15 * Math.cos(t)), -Math.cos(t) * 0.095)); }
        const casca = /codorna/i.test(n) ? '#efe3c8' : '#e9d3b4';
        if (metodo === 'cozido') {
            for (const s of [-1, 1]) {
                // meia-esfera com a face cortada para cima
                const metade = add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(new THREE.Color('#fbf8f1'))));
                metade.rotation.x = Math.PI; metade.scale.set(1, 0.7, 1.3); metade.position.set(s * 0.085, 0.049, 0);
                const gema = add(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.006, 20), M(cor)));
                gema.position.set(s * 0.085, 0.052, 0);
            }
            return false;
        }
        for (let k = 0; k < (/codorna/i.test(n) ? 4 : 2); k++) {
            const ovo = add(new THREE.Mesh(new THREE.LatheGeometry(pts, 24), M(new THREE.Color(casca), { roughness: 0.5 })));
            const s = /codorna/i.test(n) ? 0.55 : 1;
            ovo.scale.setScalar(s); ovo.rotation.z = Math.PI / 2;
            ovo.position.set((k - 0.5) * 0.1 * s, 0.07 * s, (k % 2) * 0.12 * s - 0.05);
        }
        return false;
    }
    if (cat === 'gorduras' && /manteiga|margarina|banha/i.test(n)) {
        const b = add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.12), M(cor, { roughness: 0.35 })));
        b.position.y = 0.045;
        return false;
    }
    if (cat === 'bebidas' || cat === 'gorduras' || cat === 'molhos') {
        const copo = add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.28, 32, 1, true), mat('#dfe8ee', { transparent: true, opacity: 0.25, roughness: 0.05, side: THREE.DoubleSide })));
        copo.position.y = 0.14;
        const liq = add(new THREE.Mesh(new THREE.CylinderGeometry(0.093, 0.085, 0.2, 32), M(cor, { roughness: 0.1, transparent: true, opacity: 0.85 })));
        liq.position.y = 0.1;
        return false;
    }
    if (cat === 'doces') {
        const b = add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.12), M(cor, { roughness: 0.4 })));
        b.position.y = 0.025;
        for (let k = -1; k <= 2; k++) {
            const l = add(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.052, 0.122), M(cor.clone().offsetHSL(0, 0, -0.06))));
            l.position.set(k * 0.06 - 0.03, 0.026, 0);
        }
        return false;
    }
    if (cat === 'ervas') {
        const caule = add(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.32, 6), M(new THREE.Color('#5b6b3a'))));
        caule.rotation.z = Math.PI / 2; caule.position.y = 0.01;
        g.add(instanciado(new THREE.SphereGeometry(0.02, 8, 6), M(cor), 30, (o, k) => {
            o.position.set(-0.15 + k * 0.01, 0.015, (k % 2 ? 1 : -1) * 0.018); o.scale.set(0.5, 0.3, 1.4); o.rotation.y = (k % 2 ? 1 : -1) * 0.5;
        }, cor, 0.1, r));
        return false;
    }
    if (/br[oó]coli|couve-flor/i.test(n)) {
        for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            const talo = add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.08, 8), M(new THREE.Color('#a7c27a'))));
            talo.position.set(Math.cos(a) * 0.09, 0.04, Math.sin(a) * 0.09);
            const copa = add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), M(cor, { roughness: 0.8 })));
            copa.position.set(Math.cos(a) * 0.09, 0.095, Math.sin(a) * 0.09); copa.scale.y = 0.8;
        }
        return false;
    }
    if (/aspargo/i.test(n)) {
        for (let k = 0; k < 6; k++) {
            const lanca = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.32, 4, 8), M(cor)));
            lanca.rotation.z = Math.PI / 2; lanca.position.set(0, 0.016, (k - 2.5) * 0.034);
        }
        return true;
    }
    if (/uva|mirtilo/i.test(n)) {
        const raio = /uva/i.test(n) ? 0.035 : 0.022;
        g.add(instanciado(new THREE.SphereGeometry(raio, 16, 12), M(cor, { roughness: 0.25 }), 16, (o) => {
            montinho(r, 0.13, 0.08)(o); o.position.y += raio; o.scale.set(1, /uva/i.test(n) ? 1.2 : 1, 1);
        }, cor, 0.1, r));
        return false;
    }
    if (/mandioca|cenoura|batata-doce|inhame|cará|mandioquinha/i.test(n)) {
        const m = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.28, 8, 16), M(/mandioca|inhame|cará/i.test(n) ? new THREE.Color('#6b4428') : cor, { roughness: 0.85 })));
        m.rotation.z = Math.PI / 2; m.position.y = 0.06; m.scale.set(1, 1, 1);
        return false;
    }
    // hortaliças, frutas e tubérculos em geral: peça arredondada com cabinho
    const raio = cat === 'frutas' ? 0.11 : 0.1;
    const corpo = add(new THREE.Mesh(new THREE.SphereGeometry(raio, 28, 18), M(cor, { roughness: Math.min(rug, 0.4) })));
    const alongado = /pera|abobrinha|pepino|berinjela|banana|manga|mamão|mamao|chuchu|abacate|limão|limao/i.test(n);
    corpo.scale.set(alongado ? 1.6 : 1, 0.9, 1); corpo.position.y = raio * 0.9;
    const cabo = add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.04, 6), M(new THREE.Color('#5a6b2a'))));
    cabo.position.set(alongado ? raio * 1.5 : 0, alongado ? raio * 0.9 : raio * 1.8, 0);
    if (alongado) cabo.rotation.z = Math.PI / 2;
    return false;
}

function espalharSobre(g, geo, material, n, caixa, r, corBase = null) {
    const raio = new THREE.Raycaster();
    const alvos = [];
    g.updateMatrixWorld(true);
    g.traverse((o) => { if (o.isMesh) alvos.push(o); });
    const m = new THREE.InstancedMesh(geo, material, n);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    const cx = (caixa.min.x + caixa.max.x) / 2, cz = (caixa.min.z + caixa.max.z) / 2;
    const rx = (caixa.max.x - caixa.min.x) / 2, rz = (caixa.max.z - caixa.min.z) / 2;
    let k = 0, tent = 0;
    while (k < n && tent < n * 4) {
        tent++;
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.92;
        const x = cx + Math.cos(a) * rx * d, z = cz + Math.sin(a) * rz * d;
        raio.set(new THREE.Vector3(x, caixa.max.y + 1, z), new THREE.Vector3(0, -1, 0));
        const hit = raio.intersectObjects(alvos, false)[0];
        if (!hit) continue;
        o.position.set(x, hit.point.y + 0.003, z);
        o.rotation.set((r() - 0.5) * 0.8, r() * 6, (r() - 0.5) * 0.8);
        o.scale.setScalar(0.7 + r() * 0.6);
        o.updateMatrix();
        m.setMatrixAt(k, o.matrix);
        if (corBase) { c.copy(corBase).offsetHSL(0, 0, (r() - 0.5) * 0.12); m.setColorAt(k, c); }
        k++;
    }
    m.count = k;
    m.castShadow = false; m.receiveShadow = true;
    m.userData.particula = true;
    g.add(m);
    return m;
}

const GEO_PARTICULA = {
    po: () => new THREE.SphereGeometry(0.005, 5, 4),
    flocos: () => new THREE.BoxGeometry(0.013, 0.004, 0.009),
    folha: () => { const p = new THREE.PlaneGeometry(0.02, 0.011); p.rotateX(-Math.PI / 2); return p; },
    gota: () => { const s = new THREE.SphereGeometry(0.012, 10, 6); s.scale(1, 0.3, 1); return s; },
};
const DENSIDADE = { po: 45, flocos: 7, folha: 14, gota: 4 };

/** Espalha partículas de cada tempero sobre o grupo (antes de posicionar/escalar o grupo). */
export function aplicarParticulas(g, temperos, catalogo, semente, fator = 1) {
    if (!temperos?.length) return;
    const caixa = new THREE.Box3().setFromObject(g);
    if (caixa.isEmpty()) return;
    const r = rng(semente);
    for (const t of temperos) {
        const def = catalogo[t.id];
        if (!def) continue;
        const qtd = Math.round(THREE.MathUtils.clamp(t.g * DENSIDADE[def.particula] * fator, 3, 90));
        const cor = new THREE.Color(def.cor);
        const material = def.particula === 'gota'
            ? mat('#ffffff', { roughness: 0.05, transparent: true, opacity: 0.55 })
            : mat('#ffffff', { roughness: 0.8, side: THREE.DoubleSide });
        espalharSobre(g, GEO_PARTICULA[def.particula](), material, qtd, caixa, r, cor);
    }
}

export function descartar(obj) {
    obj.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map?.dispose(); m.dispose(); });
    });
}
