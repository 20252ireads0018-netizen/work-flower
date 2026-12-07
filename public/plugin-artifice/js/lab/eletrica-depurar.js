/*
 * Bancada de circuitos — depurador: diz se o circuito funcionaria como esperado.
 * Junta análise topológica (nós, malhas, pontes do grafo) e uma simulação de verificação
 * (ponto de operação CC, ou alguns períodos em regime transiente quando há fonte CA).
 */
import { TIPOS, si, CORES_LED } from './eletrica-pecas.js';
import { montarRede, Simulador, paramDiodo } from './eletrica-sim.js';

const nome = (c) => (c.rotulo || c.id) + ' (' + TIPOS[c.tipo].nome.toLowerCase() + ')';
const lista = (cs) => cs.map((c) => c.rotulo || c.id).join(', ');
const FONTES_V = ['fonte_cc', 'bateria', 'fonte_ca'];
const RESISTIVOS = new Set(['resistor', 'potenciometro', 'lampada', 'motor', 'voltimetro', 'ohmimetro', 'saida']);

/** Pontes (arestas que não pertencem a nenhum ciclo) de um multigrafo. */
export function pontes(nV, E) {
    const adj = Array.from({ length: nV }, () => []);
    for (const e of E) { adj[e.a].push([e.b, e.id]); adj[e.b].push([e.a, e.id]); }
    const disc = new Int32Array(nV).fill(-1), low = new Int32Array(nV);
    const res = new Set();
    let t = 0;
    const dfs = (u, pe) => {
        disc[u] = low[u] = t++;
        for (const [v, id] of adj[u]) {
            if (id === pe) continue;
            if (disc[v] === -1) {
                dfs(v, id);
                low[u] = Math.min(low[u], low[v]);
                if (low[v] > disc[u]) res.add(id);
            } else low[u] = Math.min(low[u], disc[v]);
        }
    };
    for (let u = 0; u < nV; u++) if (disc[u] === -1) dfs(u, -1);
    return res;
}

/** Ligações elétricas de um componente no grafo de nós (pares de nós por onde pode circular corrente). */
function ligacoes(c, n) {
    const t = TIPOS[c.tipo];
    if (t.ligacoes) return t.ligacoes(n);
    if (c.tipo === 'terra') return [];
    if (c.tipo === 'potenciometro') return [[n[0], n[2]], [n[2], n[1]]];
    if (c.tipo === 'npn') return [[n[0], n[2]], [n[1], n[2]]];
    if (c.tipo === 'rele') return [[n[0], n[1]], [n[2], n[3]]];
    if (t.porta) return n.map((x) => [x, 0]);
    if (c.tipo === 'entrada' || c.tipo === 'saida') return [[n[0], 0]];
    return [[n[0], n[1]]];
}

export function depurar(circ) {
    const itens = [];
    const add = (nivel, titulo, texto, formula = '', cs = []) => itens.push({ nivel, titulo, texto, formula, ids: cs.map((c) => c.id || c) });
    const comps = circ.comps;
    if (!comps.length) {
        return { itens: [{ nivel: 'aviso', titulo: 'Circuito vazio', texto: 'Adicione componentes ou carregue um modelo pronto.', formula: '', ids: [] }], veredito: { nivel: 'aviso', texto: 'Nada para verificar.' } };
    }
    const rede = montarRede(circ);
    const nV = rede.N + 1;
    const porTipo = (...ts) => comps.filter((c) => ts.includes(c.tipo));
    const fontes = comps.filter((c) => [...FONTES_V, 'fonte_i'].includes(c.tipo));
    const temCA = porTipo('fonte_ca').length > 0;
    const temLogica = comps.some((c) => TIPOS[c.tipo].porta || c.tipo === 'entrada');

    /* --- 1. ligações soltas --- */
    const soltos = [], parcial = [];
    const marcados = new Set();
    for (const c of comps) {
        const pts = rede.ptsDe.get(c.id);
        const nos = rede.nosDe.get(c.id);
        const sozinho = pts.map((p, k) => rede.grau[p] <= 1 || (nos[k] !== 0 && rede.termNo[nos[k]] <= 1));
        if (c.tipo === 'terra' && temLogica) continue;
        if (TIPOS[c.tipo].pinosOpcionais) { if (sozinho.every(Boolean)) { soltos.push(c); marcados.add(c.id); } continue; }
        if (sozinho.every(Boolean)) { soltos.push(c); marcados.add(c.id); } else if (sozinho.some(Boolean)) {
            parcial.push([c, TIPOS[c.tipo].terms.filter((_, k) => sozinho[k]).map((t) => t[2])]);
            marcados.add(c.id);
        }
    }
    if (soltos.length) add('erro', 'Componentes desconectados', `${lista(soltos)} não ${soltos.length > 1 ? 'estão ligados' : 'está ligado'} a nada. Ligue os terminais com fios (arraste a partir de um terminal).`, '', soltos);
    if (parcial.length) add('aviso', 'Terminais soltos', parcial.map(([c, t]) => `${c.rotulo || c.id}: terminal ${t.join(', ')}`).join('; ') + '. Um terminal solto não leva corrente: o componente fica fora do circuito.', '', parcial.map((p) => p[0]));
    if (rede.pontasSoltas.length) {
        const fios = circ.fios.filter((f) => rede.pontasSoltas.some((p) => {
            const [x, y] = rede.pontos[p];
            return (f.a[0] === x && f.a[1] === y) || (f.b[0] === x && f.b[1] === y);
        }));
        add('aviso', 'Fios com ponta solta', `${fios.length} fio(s) terminam no vazio. Leve a ponta até um terminal ou até outro fio.`, '', fios);
    }
    if (!soltos.length && !parcial.length) add('ok', 'Todos os terminais estão ligados', 'Nenhum componente ou terminal solto.');

    /* --- 2. referência e fontes --- */
    if (!rede.temTerra) {
        if (temLogica && !fontes.length) add('ok', 'Referência implícita', 'Circuito só lógico: entradas, portas e sondas compartilham o 0 V da alimentação implícita de 5 V.');
        else if (temLogica) add('erro', 'Falta a referência (terra)', 'Portas e entradas lógicas trabalham com níveis em relação a 0 V. Ligue um símbolo de terra ao negativo da fonte.', 'nível lógico = V(nó) − V(terra)');
        else add('aviso', 'Sem referência de terra', 'Sem terra, toda tensão é relativa. O simulador usou o negativo da primeira fonte como 0 V. Coloque um terra para fixar a referência.', 'V(terra) = 0 V');
    } else add('ok', 'Referência de terra presente', 'As tensões dos nós são medidas em relação ao terra (0 V).');
    if (!fontes.length && !porTipo('entrada').length && !comps.some((c) => TIPOS[c.tipo].fonte)) add('aviso', 'Sem fonte de energia', 'Nenhuma fonte de tensão ou corrente: nada vai circular. Adicione uma fonte CC, bateria ou fonte CA.');

    /* --- 3. curtos topológicos (terminais no mesmo nó) --- */
    for (const c of comps) {
        const n = rede.nosDe.get(c.id);
        if (n.length !== 2 || c.tipo === 'terra') continue;
        if (n[0] === n[1] && !marcados.has(c.id)) {
            if (FONTES_V.includes(c.tipo)) add('erro', `Curto-circuito na fonte ${c.rotulo}`, 'Os dois terminais da fonte estão no mesmo nó (ligados direto por fio). A corrente só é limitada pela resistência interna: a fonte queima ou desarma.', 'I = V / r_interna → ∞', [c]);
            else if (c.tipo === 'amperimetro' || c.tipo === 'voltimetro') add('aviso', `${c.rotulo} com os terminais em curto`, 'O medidor está com os dois terminais no mesmo nó e vai indicar zero.', '', [c]);
            else if (!['chave', 'botao'].includes(c.tipo)) add('aviso', `${c.rotulo} em curto`, `Os dois terminais de ${nome(c)} estão no mesmo nó: a tensão nele é zero e ele não funciona.`, 'V = V(nó) − V(nó) = 0', [c]);
            marcados.add(c.id);
        }
    }

    /* --- 4. malhas: grafo dos nós, sem voltímetros --- */
    const arestas = [];
    const donos = new Map();
    let id = 0;
    const montar = (filtro) => {
        const E = [];
        for (const c of comps) {
            if (!filtro(c)) continue;
            ligacoes(c, rede.nosDe.get(c.id)).forEach(([a, b], k) => {
                if (a === b) return;
                const e = { a, b, id: id++, c, k };
                donos.set(e.id, c);
                E.push(e);
            });
        }
        return E;
    };
    const semVolt = montar((c) => c.tipo !== 'voltimetro');
    arestas.push(...semVolt);
    const p1 = pontes(nV, semVolt);
    const semRetorno = [];
    const porComp = new Map();
    for (const e of semVolt) { if (!porComp.has(e.c)) porComp.set(e.c, []); porComp.get(e.c).push(p1.has(e.id)); }
    for (const [c, ps] of porComp) {
        if (marcados.has(c.id) || ['terra', 'saida', 'ohmimetro'].includes(c.tipo) || TIPOS[c.tipo].porta || TIPOS[c.tipo].pinosOpcionais) continue;
        if (ps.length && ps.every(Boolean)) semRetorno.push(c);
    }
    if (semRetorno.length) add('erro', 'Malha aberta (sem caminho de retorno)', `${lista(semRetorno)} não ${semRetorno.length > 1 ? 'fazem' : 'faz'} parte de nenhum caminho fechado. Pela Lei de Kirchhoff das correntes, a corrente que entra num ramo precisa voltar à fonte: sem malha fechada, I = 0.`, 'LKC: Σ I (entrando no nó) = 0', semRetorno);
    else if (comps.length > 1) add('ok', 'Malhas fechadas', 'Todo componente participa de pelo menos um caminho fechado.');

    // voltímetro em série: algum componente só fecha malha através do voltímetro
    for (const vm of porTipo('voltimetro')) {
        if (marcados.has(vm.id)) continue;
        const E = [...semVolt, ...montar((c) => c === vm)];
        const p2 = pontes(nV, E);
        const fechados = semVolt.filter((e) => p1.has(e.id) && !p2.has(e.id) && e.c.tipo !== 'voltimetro').map((e) => e.c);
        const unicos = [...new Set(fechados)].filter((c) => !['terra'].includes(c.tipo));
        if (unicos.length) add('erro', `Voltímetro ${vm.rotulo} ligado em série`, `A malha de ${lista(unicos)} só se fecha pelo voltímetro. O voltímetro tem resistência altíssima (aqui 10 MΩ) e praticamente interrompe a corrente. Ligue-o em paralelo com o componente a medir.`, 'I ≈ V / 10 MΩ ≈ 0', [vm, ...unicos]);
    }
    // amperímetro em paralelo
    for (const am of porTipo('amperimetro')) {
        const [a, b] = rede.nosDe.get(am.id);
        if (a === b) continue;
        const outros = comps.filter((c) => c !== am && c.tipo !== 'voltimetro' && ligacoes(c, rede.nosDe.get(c.id)).some(([x, y]) => (x === a && y === b) || (x === b && y === a)));
        if (outros.length) add('erro', `Amperímetro ${am.rotulo} em paralelo`, `O amperímetro está nos mesmos dois nós de ${lista(outros)}. Ele tem resistência quase nula e desvia toda a corrente (curto). Abra o circuito e ligue-o em série.`, 'R_amperímetro ≈ 0 → I = V / R → muito alta', [am, ...outros]);
    }
    // fontes ideais em paralelo
    const pares = new Map();
    for (const f of porTipo('fonte_cc', 'bateria')) {
        const [a, b] = rede.nosDe.get(f.id);
        if (a === b) continue;
        const chave = Math.min(a, b) + '-' + Math.max(a, b);
        const V = a < b ? f.p.V : -f.p.V;
        if (!pares.has(chave)) pares.set(chave, []);
        pares.get(chave).push([f, V]);
    }
    for (const grupo of pares.values()) {
        if (grupo.length < 2) continue;
        const difer = grupo.some(([, V]) => Math.abs(V - grupo[0][1]) > 1e-6);
        const fs = grupo.map((g) => g[0]);
        if (difer) add('erro', 'Fontes em paralelo com tensões diferentes', `${lista(fs)} estão em paralelo com tensões (ou polaridades) diferentes. Duas fontes ideais não podem impor tensões distintas ao mesmo par de nós: circula uma corrente enorme entre elas.`, 'I = (V1 − V2) / (r1 + r2)', fs);
        else add('aviso', 'Fontes em paralelo', `${lista(fs)} têm a mesma tensão e estão em paralelo. Funciona, mas a divisão de corrente depende só das resistências internas.`, 'I_k ∝ 1 / r_k', fs);
    }
    if (porTipo('ohmimetro').length && fontes.length) add('aviso', 'Ohmímetro em circuito energizado', 'O ohmímetro injeta uma corrente de teste (1 mA) e calcula R = V/I. Com outras fontes ligadas a leitura fica errada (e um multímetro real pode estragar). Meça com o circuito desligado.', 'R = V / I_teste', porTipo('ohmimetro'));
    for (const g of comps.filter((c) => TIPOS[c.tipo].porta)) {
        const n = rede.nosDe.get(g.id);
        const flut = n.slice(0, -1).filter((x) => x !== 0 && rede.termNo[x] <= 1);
        if (flut.length) add('aviso', `Entrada flutuante em ${g.rotulo}`, 'Uma entrada de porta lógica sem nada ligado fica indefinida (aqui é lida como 0 por um resistor interno de 1 MΩ). Em CI reais, ligue entradas não usadas a 0 ou a 1.', '', [g]);
    }

    /* --- 5. simulação de verificação --- */
    const sim = new Simulador(circ, rede);
    const st = new Map(sim.inst.map((it) => [it.c.id, { Imax: 0, Imin: 0, Vmax: -Infinity, Vmin: Infinity, Psoma: 0, n: 0, Ibmax: 0 }]));
    const coletar = () => {
        for (const it of sim.inst) {
            const m = sim.medir(it), s = st.get(it.c.id);
            s.Imax = Math.max(s.Imax, m.I); s.Imin = Math.min(s.Imin, m.I);
            s.Vmax = Math.max(s.Vmax, m.V); s.Vmin = Math.min(s.Vmin, m.V);
            s.Psoma += m.P; s.n++;
            if (m.Ib !== undefined) s.Ibmax = Math.max(s.Ibmax, Math.abs(m.Ib));
        }
    };
    let ok;
    if (!temCA) { ok = sim.resolverDC(); if (ok) coletar(); } else {
        let fmin = Infinity, fmax = 0;
        for (const c of porTipo('fonte_ca')) { fmin = Math.min(fmin, Math.max(c.p.f, 0.1)); fmax = Math.max(fmax, c.p.f); }
        const T = Math.min(Math.max(5 / fmin, 0.05), 20);
        const dt = Math.max(Math.min(1 / (Math.max(fmax, 0.1) * 200), T / 2000), T / 8000);
        ok = true;
        for (let t = 0; t < T && ok; t += dt) { ok = sim.passo(dt, 'be'); if (t > T * 0.5 && ok) coletar(); }
    }
    if (!ok) add('erro', 'O circuito não tem solução', 'O sistema de equações nodais ficou singular: normalmente fontes ideais conflitantes ou um laço só de fontes.', 'G·v = i (MNA)');
    if (sim.naoConvergiu) add('aviso', 'Convergência difícil', 'O método de Newton-Raphson não convergiu totalmente num dos pontos; os valores podem estar aproximados.');
    const S = (c) => st.get(c.id);
    const Pm = (c) => { const s = S(c); return s.n ? s.Psoma / s.n : 0; };
    const Iabs = (c) => Math.max(Math.abs(S(c).Imax), Math.abs(S(c).Imin));
    const Vabs = (c) => Math.max(Math.abs(S(c).Vmax), Math.abs(S(c).Vmin));
    const vFonte = Math.max(0, ...porTipo('fonte_cc', 'bateria').map((c) => Math.abs(c.p.V)), ...porTipo('fonte_ca').map((c) => Math.abs(c.p.Vp) + Math.abs(c.p.off)), (porTipo('entrada').length || comps.some((c) => TIPOS[c.tipo].fonte)) ? 5 : 0);

    if (ok) {
        for (const f of porTipo(...FONTES_V)) {
            if (marcados.has(f.id)) continue;
            const I = Iabs(f);
            if (I > 5) add('erro', `Corrente excessiva em ${f.rotulo}`, `A fonte fornece ${si(I, 'A')}: isso é praticamente um curto-circuito. A resistência vista pela fonte é de só ${si(Vabs(f) / I, 'Ω')}.`, `R_vista = V / I = ${si(Vabs(f), 'V')} / ${si(I, 'A')}`, [f]);
            else if (I > 1) add('aviso', `Corrente alta em ${f.rotulo}`, `A fonte fornece ${si(I, 'A')}. Confira se a fonte e os fios aguentam.`, 'P = V · I = ' + si(Vabs(f) * I, 'W'), [f]);
        }
        const rOk = [];
        for (const r of porTipo('resistor', 'potenciometro')) {
            if (marcados.has(r.id)) continue;
            const P = Pm(r), lim = r.p.Pmax;
            if (P > lim) add('erro', `${r.rotulo} acima da potência nominal`, `${r.rotulo} dissipa ${si(P, 'W')}, mas é de ${si(lim, 'W')}: esquenta demais e queima. Use um resistor de pelo menos ${si(potComercial(P * 2), 'W')} (margem de 2×) ou aumente a resistência.`, `P = R · I² = V² / R = ${si(P, 'W')}`, [r]);
            else if (P > 0.7 * lim) add('aviso', `${r.rotulo} perto do limite de potência`, `${si(P, 'W')} de ${si(lim, 'W')} (${Math.round(P / lim * 100)}%). O recomendável é trabalhar abaixo de 50–70% da nominal.`, 'P = R · I²', [r]);
            else rOk.push(r);
        }
        if (rOk.length) add('ok', 'Resistores dentro da potência', `${lista(rOk)}: ${rOk.map((r) => si(Pm(r), 'W')).join(', ')}.`, 'P = R · I²');

        // LEDs: limitador, corrente, polaridade
        const semLimite = pontes(nV, semVolt.filter((e) => !RESISTIVOS.has(e.c.tipo) && !(e.c.tipo === 'rele' && e.k === 0) && !(TIPOS[e.c.tipo].porta && e.k < rede.nosDe.get(e.c.id).length - 1)));
        for (const L of porTipo('led')) {
            if (marcados.has(L.id)) continue;
            const s = S(L), d = paramDiodo(L);
            const I = s.Imax, Rrec = (vFonte - d.vf) / L.p.In;
            const eLed = semVolt.find((e) => e.c === L);
            const direto = eLed && !semLimite.has(eLed.id);
            const rTxt = vFonte > d.vf ? ` Resistor recomendado para ${si(vFonte, 'V')}: R = (${si(vFonte, 'V')} − ${si(d.vf, 'V')}) / ${si(L.p.In, 'A')} ≈ ${si(Rrec, 'Ω')} (valor comercial ${si(e12(Rrec), 'Ω')}).` : '';
            const formula = `R = (V − Vf) / I = (${si(vFonte, 'V')} − ${si(d.vf, 'V')}) / ${si(L.p.In, 'A')}`;
            if (I > L.p.Imax) add('erro', `${L.rotulo}: corrente acima do máximo`, `Passam ${si(I, 'A')} pelo LED (máximo ${si(L.p.Imax, 'A')}). Ele queimaria.${direto ? ' Não há resistor limitador em série.' : ''}${rTxt}`, formula, [L]);
            else if (direto && vFonte > 0) add('aviso', `${L.rotulo} sem resistor limitador`, `O LED está ligado sem resistor em série: a corrente depende só da tensão exata da fonte e varia muito com a temperatura.${rTxt}`, formula, [L]);
            else if (I > L.p.In * 1.05) add('aviso', `${L.rotulo} acima da corrente nominal`, `${si(I, 'A')} (nominal ${si(L.p.In, 'A')}). Funciona, mas reduz a vida útil.${rTxt}`, formula, [L]);
            else if (I < 5e-4) {
                if (s.Vmin < -5) add('erro', `${L.rotulo}: tensão reversa excessiva`, `O LED recebe ${si(s.Vmin, 'V')} em polarização reversa; LEDs suportam cerca de 5 V reversos.`, 'V_R,máx ≈ 5 V', [L]);
                else if (!temCA && s.Vmin < -0.3) add('aviso', `${L.rotulo} com polaridade invertida`, 'O LED está reversamente polarizado (anodo mais negativo que o catodo) e não acende. Gire o LED 180° (tecla R duas vezes) ou espelhe.', 'conduz só se V_A − V_K ≥ Vf', [L]);
                else if (vFonte > 0) add('aviso', `${L.rotulo} apagado`, `Quase não passa corrente (${si(I, 'A')}). Verifique a malha, a polaridade e se a tensão disponível supera Vf ≈ ${si(d.vf, 'V')}.`, 'I ≈ 0 se V < Vf', [L]);
            } else add('ok', `${L.rotulo} aceso`, `${si(I, 'A')} com ${si(s.Vmax, 'V')} sobre o LED (nominal ${si(L.p.In, 'A')}).`, 'I = (V − Vf) / R');
        }
        for (const D of porTipo('diodo', 'zener')) {
            if (marcados.has(D.id)) continue;
            const s = S(D);
            if (D.tipo === 'diodo' && Iabs(D) > D.p.Imax) add('erro', `${D.rotulo}: corrente acima do máximo`, `${si(Iabs(D), 'A')} (máx. ${si(D.p.Imax, 'A')}).`, '', [D]);
            if (D.tipo === 'zener' && Math.abs(Pm(D)) > D.p.Pmax) add('erro', `${D.rotulo}: potência acima do máximo`, `O Zener dissipa ${si(Pm(D), 'W')} (máx. ${si(D.p.Pmax, 'W')}). Aumente o resistor série.`, 'P = Vz · Iz', [D]);
            if (D.tipo === 'diodo' && !temCA && s.Vmax < 0.3 && s.Vmin < -0.3) add('aviso', `${D.rotulo} reversamente polarizado`, 'O diodo está com o catodo mais positivo que o anodo e bloqueia a corrente. Se a intenção era conduzir, inverta-o.', 'conduz se V_A − V_K ≈ 0,7 V', [D]);
            if (D.tipo === 'zener' && s.Vmin < -D.p.Vz * 0.95) add('ok', `${D.rotulo} regulando`, `Zener em ruptura, segurando ≈ ${si(-s.Vmin, 'V')}.`, 'V_saída ≈ Vz');
        }
        for (const C of porTipo('capacitor')) {
            if (marcados.has(C.id)) continue;
            const s = S(C), V = Vabs(C);
            if (V > C.p.Vmax) add('erro', `${C.rotulo} acima da tensão nominal`, `O capacitor recebe ${si(V, 'V')}, mas é de ${si(C.p.Vmax, 'V')}: o dielétrico pode romper${C.p.polar ? ' (eletrolíticos estufam ou estouram)' : ''}. Use um de pelo menos ${si(V * 1.5, 'V')}.`, 'V_nominal ≥ 1,5 × V_aplicada', [C]);
            else if (V > 0.8 * C.p.Vmax) add('aviso', `${C.rotulo} perto da tensão nominal`, `${si(V, 'V')} de ${si(C.p.Vmax, 'V')}.`, '', [C]);
            if (C.p.polar && s.Vmin < -0.5) add('erro', `${C.rotulo}: eletrolítico com polaridade invertida`, `O terminal + está ${si(-s.Vmin, 'V')} abaixo do −. Eletrolíticos só aceitam tensão no sentido marcado.`, 'V(+) − V(−) ≥ 0', [C]);
        }
        for (const H of porTipo('lampada')) {
            if (marcados.has(H.id)) continue;
            const P = Pm(H);
            if (P > 1.3 * H.p.Pn) add('erro', `${H.rotulo} sobrecarregada`, `${si(P, 'W')} numa lâmpada de ${si(H.p.Pn, 'W')}: o filamento rompe.`, 'P = V² / R', [H]);
            else if (P < 0.1 * H.p.Pn && fontes.length) add('aviso', `${H.rotulo} com brilho fraco`, `Só ${si(P, 'W')} de ${si(H.p.Pn, 'W')} nominais. A tensão nela é de ${si(Vabs(H), 'V')} (nominal ${si(H.p.Vn, 'V')}).`, 'P = V² / R', [H]);
        }
        for (const F of porTipo('fusivel')) if (Iabs(F) > F.p.In) add('aviso', `${F.rotulo} vai abrir`, `Passam ${si(Iabs(F), 'A')} por um fusível de ${si(F.p.In, 'A')}: ele funde e abre o circuito (é a proteção funcionando).`, 'I > I_nominal', [F]);
        for (const Q of porTipo('npn')) {
            if (marcados.has(Q.id)) continue;
            const m = sim.medir(Q.id);
            if (S(Q).Ibmax > 0.02) add('erro', `${Q.rotulo}: corrente de base excessiva`, `Ib = ${si(S(Q).Ibmax, 'A')}. A junção base-emissor é um diodo: ligue a base através de um resistor (ex.: 1 kΩ a 10 kΩ).`, 'Ib = (V_controle − 0,7 V) / R_B', [Q]);
            else if (Math.abs(m.Ic) > Q.p.Icmax) add('erro', `${Q.rotulo}: corrente de coletor excessiva`, `Ic = ${si(m.Ic, 'A')} (máx. ${si(Q.p.Icmax, 'A')}).`, '', [Q]);
            else {
                const reg = m.Ib < 1e-6 ? 'em corte (chave aberta)' : m.Vce < 0.3 ? 'saturado (chave fechada)' : 'na região ativa (amplificando)';
                add('ok', `${Q.rotulo} ${reg}`, `Ib = ${si(m.Ib, 'A')}, Ic = ${si(m.Ic, 'A')}, Vce = ${si(m.Vce, 'V')}.`, m.Vce < 0.3 ? 'saturação: β·Ib > Ic' : 'Ic = β · Ib');
            }
        }
        for (const A of porTipo('amperimetro')) if (Iabs(A) > 3) add('erro', `${A.rotulo}: corrente alta demais`, `${si(Iabs(A), 'A')} pelo amperímetro: provavelmente está em paralelo com uma fonte.`, '', [A]);
    }

    const erros = itens.filter((i) => i.nivel === 'erro').length, avisos = itens.filter((i) => i.nivel === 'aviso').length;
    const veredito = erros
        ? { nivel: 'erro', texto: `Não funcionaria como esperado: ${erros} problema${erros > 1 ? 's' : ''} grave${erros > 1 ? 's' : ''}${avisos ? ` e ${avisos} aviso${avisos > 1 ? 's' : ''}` : ''}.` }
        : avisos ? { nivel: 'aviso', texto: `Funcionaria, mas com ${avisos} ressalva${avisos > 1 ? 's' : ''}.` } : { nivel: 'ok', texto: 'Deve funcionar como esperado.' };
    const ordem = { erro: 0, aviso: 1, ok: 2 };
    itens.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
    return { itens, veredito, sim, st };
}

const SERIE_E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
/** Próximo valor comercial E12 acima. */
export function e12(R) {
    if (!(R > 0)) return R;
    const dec = 10 ** Math.floor(Math.log10(R));
    for (const v of SERIE_E12) if (v * dec >= R * 0.999) return v * dec;
    return 10 * dec;
}
function potComercial(P) {
    for (const v of [0.125, 0.25, 0.5, 1, 2, 3, 5, 10, 25, 50]) if (v >= P) return v;
    return Math.ceil(P);
}
export { CORES_LED };
