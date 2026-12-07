/*
 * Projetos prontos do laboratório de Física (botão "Projetos prontos" da barra, ver lab-comum).
 * Cada modelo vira o formato de obterDados(): { versao, g, gSel, ar, opc, cam, corpos, vinculos }.
 * Reaproveita os cenários de fisica-dados.js e acrescenta variações.
 */
import { CENARIOS } from './fisica-dados.js';

const R = Math.PI / 180;
const GSEL = { 9.81: 'terra', 1.62: 'lua', 3.71: 'marte', 0: 'zero' };
const OPC = { vetores: true, rastro: true, grade: true, formulas: 'todas' };
const CHAO = (o = {}) => ({ id: 1, tipo: 'chao', x: 0, y: -0.5, ...o });

function deCenario(id) {
    const c = CENARIOS.find((x) => x.id === id);
    if (!c) return null;
    const d = c.construir ? c.construir() : { corpos: c.corpos, vinculos: c.vinculos };
    return cenario({ g: c.g, ar: c.ar, cam: c.cam, corpos: d.corpos, vinculos: d.vinculos });
}

function cenario({ g = 9.81, ar = false, cam = { x: 0, y: 5, s: 40 }, corpos = [], vinculos = [] }) {
    return {
        versao: 1, g, gSel: GSEL[g] || 'pers', ar, opc: { ...OPC },
        cam: { x: cam.x ?? 0, y: cam.y ?? 5, s: cam.s ?? 40 },
        corpos: JSON.parse(JSON.stringify(corpos)), vinculos: JSON.parse(JSON.stringify(vinculos || [])),
    };
}

/* plano inclinado sem atrito ao lado do com atrito (mesmo ângulo) */
function rampasComparadas() {
    const ang = 30, b = 6, h = b * Math.tan(ang * R), l = 0.5, f = 0.85;
    const rampa = (id, x0, mu) => ({ id, tipo: 'rampa', x: x0 + b / 3, y: h / 3, p: { b, ang, esp: true }, mu });
    const bloco = (id, x0, mu, nome, cor) => ({
        id, tipo: 'caixa', nome, m: 2, mu, cor, p: { l, h: l }, a: -ang * R,
        x: (x0 + b) - f * b + (l / 2) * Math.sin(ang * R), y: f * h + (l / 2) * Math.cos(ang * R),
    });
    return cenario({
        cam: { x: 3, y: 2.5, s: 42 },
        corpos: [CHAO({ mu: 0.3 }), rampa(2, -6, 0), bloco(3, -6, 0, 'Sem atrito (μ = 0)', '#4de2c5'), rampa(4, 3, 0.3), bloco(5, 3, 0.3, 'Com atrito (μ = 0,3)', '#ffb547')],
    });
}

/* lançamentos oblíquos com o mesmo v0 e ângulos complementares (mesmo alcance) */
function obliquosComplementares() {
    const v0 = 15, x0 = -12;
    const bola = (id, ang, nome, cor) => ({ id, tipo: 'bola', nome, cor, x: x0, y: 0.25, vx: v0 * Math.cos(ang * R), vy: v0 * Math.sin(ang * R), e: 0.3, mu: 0.8 });
    return cenario({
        cam: { x: 0, y: 6, s: 22 },
        corpos: [CHAO(), bola(2, 30, 'θ = 30°', '#8fb3ff'), bola(3, 60, 'θ = 60°', '#ffb547'), bola(4, 45, 'θ = 45° (alcance máximo)', '#4de2c5'),
            { id: 5, tipo: 'alvo', x: x0 + (v0 * v0) / 9.81, y: 0.7 }],
    });
}

export const MODELOS = [
    { id: 'plano-inclinado', grupo: 'Dinâmica', nome: 'Plano inclinado com atrito', texto: 'Bloco de 5 kg numa rampa de 30° com μ = 0,3: a = g(sen θ − μ cos θ) ≈ 2,4 m/s². Mude o atrito ou o ângulo e compare.', dados: () => deCenario('rampa') },
    { id: 'planos-comparados', grupo: 'Dinâmica', nome: 'Plano inclinado: com e sem atrito', texto: 'Duas rampas iguais de 30°: sem atrito a = g·sen θ ≈ 4,9 m/s²; com μ = 0,3 a ≈ 2,4 m/s². Veja qual bloco chega primeiro.', dados: rampasComparadas },
    { id: 'atwood', grupo: 'Dinâmica', nome: 'Máquina de Atwood', texto: 'Massas de 2 kg e 3 kg na roldana: a = (m₂ − m₁)g/(m₁ + m₂) ≈ 1,96 m/s² e T = 2m₁m₂g/(m₁ + m₂) ≈ 23,5 N.', dados: () => deCenario('atwood') },
    { id: 'pendulo', grupo: 'Oscilações', nome: 'Pêndulo simples', texto: 'Dois pêndulos de 4 m e 1 m soltos a 15°: T = 2π√(L/g) ≈ 4,0 s e 2,0 s. O período não depende da massa.', dados: () => deCenario('pendulo') },
    { id: 'massa-mola', grupo: 'Oscilações', nome: 'Sistema massa-mola (MHS)', texto: 'Massa de 1 kg em mola de k = 40 N/m: T = 2π√(m/k) ≈ 0,99 s. Mude k ou a massa e meça o novo período.', dados: () => deCenario('mola') },
    { id: 'colisao-elastica', grupo: 'Colisões', nome: 'Colisão elástica', texto: 'Carrinhos de 1 kg, e = 1: com massas iguais as velocidades se trocam. Momento e energia cinética se conservam.', dados: () => deCenario('elastica') },
    { id: 'colisao-inelastica', grupo: 'Colisões', nome: 'Colisão perfeitamente inelástica', texto: 'Carrinhos de 2 kg, e = 0: seguem juntos com v = m₁v₁/(m₁ + m₂) = 2 m/s. O momento se conserva, metade da energia cinética vira calor.', dados: () => deCenario('inelastica') },
    { id: 'berco', grupo: 'Colisões', nome: 'Pêndulo de Newton', texto: 'Cinco esferas iguais em colisões elásticas: a primeira transfere o momento pela fileira até a última.', dados: () => deCenario('berco') },
    { id: 'obliquo', grupo: 'Cinemática', nome: 'Lançamento oblíquo (45°)', texto: 'v₀ = 20 m/s a 45°: alcance A = v₀²·sen 2θ / g ≈ 40,8 m (o alvo está lá) e altura máxima ≈ 10,2 m.', dados: () => deCenario('obliquo') },
    { id: 'obliquos-complementares', grupo: 'Cinemática', nome: 'Lançamentos a 30°, 45° e 60°', texto: 'Mesmo v₀ = 15 m/s: 30° e 60° têm o mesmo alcance (ângulos complementares) e 45° vai mais longe, ≈ 22,9 m.', dados: obliquosComplementares },
].filter((m) => { try { return !!m.dados(); } catch (e) { return false; } });
