/*
 * Projetos prontos do laboratório de Engenharia Elétrica (botão "Projetos prontos" da barra, ver lab-comum).
 * Cada modelo vira o mesmo formato que obterDados() salva: { versao, comps, fios, sim, osc }.
 * Os circuitos são montados com a mesma API dos modelos de eletrica-dados.js (b.c, b.t, b.f, b.osc).
 */
import { TIPOS, terminais } from './eletrica-pecas.js';
import { MODELOS as CIRCUITOS } from './eletrica-dados.js';

function montarDados(montar, sim = {}) {
    const comps = [], fios = [], canais = [];
    let n = 0;
    const b = {
        c(tipo, x, y, o = {}) {
            const t = TIPOS[tipo];
            if (!t) throw new Error('Componente desconhecido: ' + tipo);
            const p = {};
            for (const [k, def] of Object.entries(t.params || {})) p[k] = def.padrao;
            const c = { id: 'c' + (++n), tipo, x, y, rot: o.rot || 0, esp: !!o.esp, rotulo: o.rotulo || '', p: { ...p, ...(o.p || {}) } };
            comps.push(c);
            return c;
        },
        t: (c, k) => terminais(c)[k],
        f(a, d, dobra = 'h') {
            if (a[0] === d[0] && a[1] === d[1]) return null;
            const f = { id: 'f' + (++n), a: [a[0], a[1]], b: [d[0], d[1]], dobra };
            fios.push(f);
            return f;
        },
        osc: (c, g) => canais.push({ id: c.id, g }),
    };
    montar(b);
    return {
        versao: 1, comps, fios,
        sim: { vel: sim.vel ?? 'auto', dt: 'auto', metodo: 'be', janela: sim.janela ?? 'auto' },
        osc: { canais, visivel: canais.length > 0 },
    };
}

/** Circuito já existente na lista de modelos do laboratório (eletrica-dados.js), reaproveitado aqui. */
function doCatalogo(id, nome, texto) {
    const m = CIRCUITOS.find((x) => x.id === id);
    if (!m) return null;
    return { id, nome: nome || m.titulo, texto: texto || m.nota, grupo: 'Circuitos clássicos', dados: () => montarDados((b) => m.montar(b), m.sim) };
}

/* multivibrador astável com dois transistores: os LEDs piscam alternados */
function astavel(b) {
    const v = b.c('fonte_cc', 0, 0, { p: { V: 9 } });
    b.c('terra', 0, 40);
    const q1 = b.c('npn', 200, 100, { esp: true });   // B (240,100) C (180,60) E (180,140)
    const q2 = b.c('npn', 520, 100);                  // B (480,100) C (540,60) E (540,140)
    const rc1 = b.c('resistor', 180, -140, { rot: 1, p: { R: 470 } });
    const rc2 = b.c('resistor', 540, -140, { rot: 1, p: { R: 470 } });
    const l1 = b.c('led', 180, -20, { rot: 1, p: { cor: 'vermelho' } });
    const l2 = b.c('led', 540, -20, { rot: 1, p: { cor: 'verde' } });
    const rb1 = b.c('resistor', 300, -120, { rot: 1, p: { R: 47000 } });
    const rb2 = b.c('resistor', 420, -120, { rot: 1, p: { R: 47000 } });
    const c1 = b.c('capacitor', 360, 20, { p: { C: 10e-6, Vmax: 16 } });
    const c2 = b.c('capacitor', 360, 220, { rot: 2, p: { C: 22e-6, Vmax: 16 } });
    // alimentação (+9 V em cima, terra embaixo)
    b.f(b.t(v, 0), [0, -200]);
    b.f([0, -200], [180, -200]); b.f([180, -200], [300, -200]); b.f([300, -200], [420, -200]); b.f([420, -200], [540, -200]);
    b.f([180, -200], b.t(rc1, 0)); b.f([300, -200], b.t(rb1, 0)); b.f([420, -200], b.t(rb2, 0)); b.f([540, -200], b.t(rc2, 0));
    b.f(b.t(v, 1), [0, 300]); b.f([0, 300], [180, 300]); b.f([180, 300], [540, 300]);
    b.f(b.t(q1, 2), [180, 300]); b.f(b.t(q2, 2), [540, 300]);
    // coletores: resistor + LED
    b.f(b.t(rc1, 1), b.t(l1, 0)); b.f(b.t(l1, 1), b.t(q1, 1));
    b.f(b.t(rc2, 1), b.t(l2, 0)); b.f(b.t(l2, 1), b.t(q2, 1));
    // bases
    b.f(b.t(rb1, 1), b.t(q1, 0), 'v');
    b.f(b.t(rb2, 1), b.t(q2, 0), 'v');
    // acoplamento cruzado
    b.f(b.t(l1, 1), b.t(c1, 0)); b.f(b.t(c1, 1), [480, 20]); b.f([480, 20], b.t(q2, 0), 'v');
    b.f(b.t(l2, 1), [620, 20]); b.f([620, 20], [620, 220], 'v'); b.f([620, 220], b.t(c2, 0)); b.f(b.t(c2, 1), [240, 220]); b.f([240, 220], b.t(q1, 0), 'v');
    b.osc(l1, 'I'); b.osc(l2, 'I');
}

/* amplificador emissor comum com divisor de base e capacitor de desvio no emissor */
function amplificador(b) {
    const v = b.c('fonte_cc', -280, 0, { p: { V: 12 } });
    b.c('terra', -280, 40);
    const s = b.c('fonte_ca', -160, 180, { rotulo: 'Vin', p: { Vp: 0.01, f: 1000 } });
    const q = b.c('npn', 300, 60);                    // B (260,60) C (320,20) E (320,100)
    const r1 = b.c('resistor', 200, -120, { rot: 1, p: { R: 47000 } });
    const r2 = b.c('resistor', 200, 180, { rot: 1, p: { R: 10000 } });
    const rc = b.c('resistor', 320, -120, { rot: 1, p: { R: 2200 } });
    const re = b.c('resistor', 320, 180, { rot: 1, p: { R: 470 } });
    const ce = b.c('capacitor', 400, 180, { rot: 1, p: { C: 47e-6, Vmax: 16 } });
    const cin = b.c('capacitor', 100, 60, { rot: 2, p: { C: 2.2e-6, Vmax: 16 } });
    const cout = b.c('capacitor', 420, -20, { p: { C: 2.2e-6, Vmax: 16 } });
    const rl = b.c('resistor', 520, 140, { rot: 1, rotulo: 'RL', p: { R: 10000 } });
    // +12 V
    b.f(b.t(v, 0), [-280, -200]); b.f([-280, -200], [200, -200]); b.f([200, -200], [320, -200]);
    b.f([200, -200], b.t(r1, 0)); b.f([320, -200], b.t(rc, 0));
    // terra
    b.f(b.t(v, 1), [-280, 300]); b.f([-280, 300], [-160, 300]); b.f([-160, 300], [200, 300]); b.f([200, 300], [320, 300]); b.f([320, 300], [400, 300]); b.f([400, 300], [520, 300]);
    b.f(b.t(s, 1), [-160, 300]); b.f(b.t(r2, 1), [200, 300]); b.f(b.t(re, 1), [320, 300]); b.f(b.t(ce, 1), [400, 300]); b.f(b.t(rl, 1), [520, 300]);
    // base: divisor R1/R2 e capacitor de entrada
    b.f(b.t(r1, 1), [200, 60]); b.f([200, 60], b.t(r2, 0)); b.f([200, 60], b.t(q, 0));
    b.f(b.t(cin, 0), [200, 60]); b.f(b.t(s, 0), b.t(cin, 1), 'v');
    // coletor e saída
    b.f(b.t(rc, 1), [320, -20]); b.f([320, -20], b.t(q, 1)); b.f([320, -20], b.t(cout, 0));
    b.f(b.t(cout, 1), [520, -20]); b.f([520, -20], b.t(rl, 0));
    // emissor
    b.f(b.t(q, 2), b.t(re, 0)); b.f(b.t(re, 0), b.t(ce, 0));
    b.osc(s, 'V'); b.osc(rl, 'V');
}

export const MODELOS = [
    doCatalogo('divisor', 'Divisor de tensão'),
    doCatalogo('wheatstone', 'Ponte de Wheatstone'),
    doCatalogo('rc', 'RC: carga e descarga do capacitor'),
    doCatalogo('ponte', 'Retificador em ponte com filtro capacitivo'),
    doCatalogo('transistor', 'Transistor como chave (LED)'),
    {
        id: 'amplificador', nome: 'Amplificador emissor comum', grupo: 'Circuitos clássicos',
        texto: 'NPN polarizado por divisor (47 k/10 k), RC = 2,2 kΩ, RE = 470 Ω com desvio de 47 µF. Ganho ≈ −(RC∥RL)/re ≈ −150: 10 mV de pico na entrada viram ~1,5 V invertidos na saída.',
        dados: () => montarDados(amplificador, { vel: 0.01, janela: 0.005 }),
    },
    {
        id: 'astavel', nome: 'Multivibrador astável (pisca-pisca)', grupo: 'Circuitos clássicos',
        texto: 'Dois NPN com acoplamento cruzado por capacitores: um conduz enquanto o outro corta. Cada meio período ≈ 0,693·RB·C (47 kΩ · 10 µF ≈ 0,33 s; 47 kΩ · 22 µF ≈ 0,72 s).',
        dados: () => montarDados(astavel, { vel: 1, janela: 3 }),
    },
].filter(Boolean);
