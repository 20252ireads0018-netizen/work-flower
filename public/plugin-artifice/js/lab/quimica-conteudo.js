/*
 * Painel "Conteúdo" (explicações próprias, com referência bibliográfica) e calculadoras.
 */
import { massaMolar, fmtFormula, num, sig, lerNumero, NA, R_ATM, R_SI, SIMB, analisarFormula, KW } from './quimica-dados.js';
import { balancear, fmtEquacao } from './quimica-motor.js';

const ATKINS = 'ATKINS, P.; JONES, L. Princípios de Química: questionando a vida moderna e o meio ambiente. Porto Alegre: Bookman';
const BROWN = 'BROWN, T. L.; LEMAY, H. E.; BURSTEN, B. E. Química: a ciência central. São Paulo: Pearson';
const RUSSELL = 'RUSSELL, J. B. Química Geral. São Paulo: Makron Books (2 v.)';
const FELDER = 'FELDER, R. M.; ROUSSEAU, R. W. Princípios Elementares dos Processos Químicos. Rio de Janeiro: LTC';

export const TOPICOS = [
    {
        id: 'solucoes', titulo: 'Soluções e solubilidade',
        texto: `<p>Uma <b>solução</b> é uma mistura homogênea: o componente em maior quantidade costuma ser o <b>solvente</b> e o que se dissolve é o <b>soluto</b>. A <b>solubilidade</b> (ou coeficiente de solubilidade) é a quantidade máxima de soluto que se dissolve numa certa quantidade de solvente a uma dada temperatura — aqui em g por 100 g de água.</p>
        <p>Abaixo desse limite a solução é <b>insaturada</b>; no limite, <b>saturada</b>; o que passar disso fica como <b>corpo de fundo</b>. Resfriar com cuidado uma solução saturada a quente pode deixá-la <b>supersaturada</b> (instável): um cristal-semente faz o excesso cristalizar. Para a maioria dos sólidos a solubilidade cresce com a temperatura (o KNO₃ vai de ~32 g a 20 °C para ~110 g a 60 °C); para gases ela diminui.</p>
        <p>Para sais pouco solúveis usa-se o <b>produto de solubilidade</b>: se o quociente iônico Q passa de Kps, precipita; se Q &lt; Kps, mais sólido dissolve. No laboratório, a precipitação é calculada exatamente assim.</p>`,
        formulas: ['C (mol/L) = n_soluto / V_solução (L)', 'C (g/L) = m_soluto / V_solução (L)', 'Título: τ = m_soluto / m_solução', 'AₐBᵦ(s) ⇌ a Aᵇ⁺ + b Bᵃ⁻   Kps = [A]ᵃ·[B]ᵇ', 'Q > Kps → precipita · Q < Kps → dissolve'],
        ref: `${BROWN}, cap. 13 (propriedades das soluções) e cap. 17 (Kps). ${ATKINS}, tópicos sobre soluções e equilíbrios de solubilidade.`,
    },
    {
        id: 'polaridade', titulo: 'Solventes polares e apolares',
        texto: `<p>Uma ligação é polar quando há diferença de <b>eletronegatividade</b> (Δχ) entre os átomos. A molécula, porém, só é polar se os dipolos das ligações <b>não se cancelam</b> pela geometria: o CO₂ tem ligações polares, mas é linear e apolar; a água é angular (104,5°) e polar (μ = 1,85 D).</p>
        <p>Regra prática: <b>semelhante dissolve semelhante</b>. Solventes polares (água, metanol) dissolvem compostos iônicos e moléculas polares, principalmente as que fazem ligação de hidrogênio (açúcares, álcoois curtos). Solventes apolares (hexano, benzeno, óleo) dissolvem substâncias apolares (iodo, gorduras). Água e óleo não se misturam: formam duas <b>fases</b>, e a menos densa (óleo, 0,92 g/mL) fica por cima.</p>
        <p>Etanol e acetona têm uma parte polar e outra apolar, por isso se misturam com a água e também dissolvem muitas substâncias orgânicas. A <b>extração líquido-líquido</b> usa essa diferença: o I₂ passa da água para o hexano, que fica violeta.</p>`,
        formulas: ['Δχ = |χ_A − χ_B| (Pauling)', 'μ = q·d (momento de dipolo, em debye)', 'Δχ ≳ 1,7–2,0 → caráter predominantemente iônico'],
        ref: `${BROWN}, cap. 8–9 (ligação e geometria molecular) e cap. 11 (forças intermoleculares). ${RUSSELL}, v. 1, capítulos de ligação química e soluções.`,
    },
    {
        id: 'mol', titulo: 'Mol e estequiometria',
        texto: `<p>O <b>mol</b> é a unidade de quantidade de matéria do SI: 1 mol contém exatamente N_A = 6,02214076×10²³ entidades. A <b>massa molar</b> M (g/mol) é a soma das massas atômicas da fórmula — o laboratório a calcula a partir da tabela periódica.</p>
        <p>Os <b>coeficientes</b> de uma equação balanceada dão a proporção em mols. O <b>reagente limitante</b> é o que acaba primeiro (menor n/ν); os outros sobram em <b>excesso</b>. O <b>rendimento teórico</b> é a quantidade de produto prevista pelo limitante; o real costuma ser menor.</p>`,
        formulas: ['n = m / M', 'N = n · N_A', 'ξ = n_i / ν_i (o menor define o limitante)', 'n_produto = ν_produto · ξ', 'Rendimento (%) = m_real / m_teórica × 100', 'V_m ≈ 24,47 L/mol (25 °C, 1 atm) · 22,4 L/mol (0 °C, 1 atm)'],
        ref: `${BROWN}, cap. 3 (estequiometria). ${ATKINS}, fundamentos (mol, massa molar, estequiometria das reações).`,
    },
    {
        id: 'balanceamento', titulo: 'Balanceamento de equações',
        texto: `<p>Uma equação balanceada respeita a <b>conservação dos átomos</b> (Lavoisier) e, em equações iônicas, a <b>conservação da carga</b>. O método por tentativas funciona para casos simples; o <b>método algébrico</b> funciona sempre: cada espécie recebe um coeficiente desconhecido, cada elemento gera uma equação linear, e procura-se a solução inteira positiva do sistema homogêneo A·x = 0 (o núcleo da matriz de átomos).</p>
        <p>Em reações de oxirredução, divide-se em <b>semirreações</b>, balanceia-se os elétrons (mesmo número cedido e recebido) e, em meio ácido, completa-se com H⁺ e H₂O. O laboratório balanceia todas as equações pela matriz e mostra o escalonamento na calculadora.</p>`,
        formulas: ['Σ (átomos de cada elemento) reagentes = produtos', 'Σ cargas reagentes = Σ cargas produtos', 'A·x = 0, x inteiro positivo'],
        ref: `${BROWN}, cap. 3 e cap. 20 (balanceamento de oxirredução). ${RUSSELL}, v. 1, estequiometria.`,
    },
    {
        id: 'acidos', titulo: 'Ácidos e bases',
        texto: `<p><b>Arrhenius</b>: ácido libera H⁺ (H₃O⁺) em água; base libera OH⁻. <b>Brønsted–Lowry</b>: ácido doa próton, base recebe próton — toda reação ácido-base gera um par conjugado (CH₃COOH/CH₃COO⁻, NH₄⁺/NH₃). <b>Lewis</b>: ácido aceita par de elétrons.</p>
        <p>Ácidos <b>fortes</b> (HCl, HNO₃, H₂SO₄ na 1ª ionização) ionizam praticamente 100%; os <b>fracos</b> têm Ka pequeno (ácido acético: Ka = 1,75×10⁻⁵). Bases fortes: hidróxidos de metais alcalinos; a amônia é base fraca (Kb = 1,8×10⁻⁵). Para um par conjugado, Ka·Kb = Kw. Sais também podem deixar a solução ácida ou básica (hidrólise): NH₄Cl é ácido, CH₃COONa e Na₂CO₃ são básicos, FeCl₃ é bem ácido.</p>`,
        formulas: ['HA + H₂O ⇌ H₃O⁺ + A⁻   Ka = [H₃O⁺][A⁻]/[HA]', 'B + H₂O ⇌ BH⁺ + OH⁻   Kb = [BH⁺][OH⁻]/[B]', 'Ka · Kb = Kw = 1,0×10⁻¹⁴ (25 °C)', 'pKa = −log Ka'],
        ref: `${BROWN}, cap. 16 (equilíbrio ácido-base). ${ATKINS}, tópicos de ácidos e bases.`,
    },
    {
        id: 'ph', titulo: 'pH, tampões e titulação',
        texto: `<p>pH = −log[H₃O⁺]. A 25 °C, água pura tem pH 7 e pH + pOH = 14. Ácido forte: [H₃O⁺] = C. Ácido fraco: resolve-se o equilíbrio (aprox. [H₃O⁺] ≈ √(Ka·C)). O laboratório resolve o <b>balanço de carga</b> completo, com todos os pares ácido-base presentes, então vale também para misturas.</p>
        <p>Um <b>tampão</b> (ácido fraco + base conjugada em quantidades parecidas) resiste a mudanças de pH: pH = pKa + log([A⁻]/[HA]). Na <b>titulação</b>, o ponto de equivalência é quando n(ácido) = n(base) pela estequiometria; para ácido forte + base forte, pH = 7. Escolhe-se um <b>indicador</b> cuja faixa de viragem contenha o salto de pH: fenolftaleína (8,2–10,0), azul de bromotimol (6,0–7,6), alaranjado de metila (3,1–4,4).</p>`,
        formulas: ['pH = −log[H₃O⁺]   pOH = −log[OH⁻]', 'pH + pOH = pKw = 14,00 (25 °C)', 'Henderson–Hasselbalch: pH = pKa + log([A⁻]/[HA])', 'Equivalência: C_a·V_a·(H⁺ por fórmula) = C_b·V_b·(OH⁻ por fórmula)'],
        ref: `${BROWN}, cap. 16 e 17 (tampões e titulações). ${ATKINS}, tópicos de equilíbrios em solução aquosa.`,
    },
    {
        id: 'equilibrio', titulo: 'Equilíbrio químico',
        texto: `<p>Em sistemas fechados, reações reversíveis chegam a um estado em que as velocidades direta e inversa se igualam e as concentrações param de variar. A <b>constante de equilíbrio</b> relaciona as atividades (≈ concentrações) dos produtos e reagentes elevadas aos coeficientes; sólidos e líquidos puros não entram. Comparando o quociente Q com K sabe-se o sentido da reação.</p>
        <p><b>Le Chatelier</b>: uma perturbação (concentração, pressão, temperatura) desloca o equilíbrio no sentido que a atenua. K só muda com a temperatura (van ’t Hoff).</p>`,
        formulas: ['aA + bB ⇌ cC + dD   Kc = [C]ᶜ[D]ᵈ / ([A]ᵃ[B]ᵇ)', 'Kp = Kc·(RT)^Δn', 'Q < K → direta · Q > K → inversa', 'ΔG° = −RT ln K'],
        ref: `${BROWN}, cap. 15 (equilíbrio químico). ${RUSSELL}, v. 2, equilíbrio químico.`,
    },
    {
        id: 'termo', titulo: 'Termoquímica',
        texto: `<p>A variação de entalpia ΔH é o calor trocado a pressão constante: ΔH &lt; 0 é <b>exotérmico</b> (neutralização, dissolução do NaOH, combustões) e ΔH &gt; 0 <b>endotérmico</b> (dissolução do NH₄NO₃, da compressa fria). Pela <b>lei de Hess</b>, ΔH não depende do caminho, então pode ser calculado com entalpias-padrão de formação tabeladas.</p>
        <p>Em calorimetria, o calor liberado pela reação aquece a solução: q = m·c·ΔT (c da água ≈ 4,18 J/g·K). O laboratório faz exatamente esse cálculo, sem perdas de calor para o ambiente, para estimar a temperatura final.</p>`,
        formulas: ['ΔH°r = Σ ν·ΔH°f(produtos) − Σ ν·ΔH°f(reagentes)', 'q = m·c·ΔT', 'q_reação = −q_solução', 'H⁺(aq) + OH⁻(aq) → H₂O(l)   ΔH° = −55,8 kJ/mol'],
        ref: `${BROWN}, cap. 5 (termoquímica). ${ATKINS}, tópicos de termodinâmica (primeira lei).`,
    },
    {
        id: 'cinetica', titulo: 'Cinética química',
        texto: `<p>Velocidade de reação é a variação da concentração por unidade de tempo. A <b>lei de velocidade</b> (v = k[A]ᵐ[B]ⁿ) é determinada experimentalmente; as ordens não precisam ser os coeficientes. Aumentar temperatura, concentração e superfície de contato acelera reações; um <b>catalisador</b> oferece um caminho com menor energia de ativação e não é consumido — como o MnO₂ ou o I⁻ na decomposição da água oxigenada.</p>`,
        formulas: ['v = k·[A]ᵐ·[B]ⁿ', 'Arrhenius: k = A·e^(−Ea/RT)', '1ª ordem: ln[A] = ln[A]₀ − k·t   t½ = 0,693/k'],
        ref: `${BROWN}, cap. 14 (cinética química). ${RUSSELL}, v. 1, cinética.`,
    },
    {
        id: 'eletro', titulo: 'Eletroquímica',
        texto: `<p>Oxidação é perda de elétrons; redução, ganho. O <b>potencial-padrão de redução</b> E° ordena a tendência de cada espécie a receber elétrons: a de maior E° é reduzida pela de menor E°. Por isso Zn (−0,76 V) reduz Cu²⁺ (+0,34 V): o zinco se cobre de cobre e a solução azul descora. Metais com E° &lt; 0 liberam H₂ com ácidos não oxidantes; o cobre não, mas reage com HNO₃ (o NO₃⁻ é o oxidante).</p>
        <p>Numa <b>pilha</b>, ΔE° = E°(cátodo) − E°(ânodo) &gt; 0. A equação de Nernst corrige para concentrações; na eletrólise, a carga elétrica define a massa depositada (Faraday).</p>`,
        formulas: ['ΔE° = E°(redução) − E°(oxidação)', 'ΔG° = −n·F·ΔE°   F = 96 485 C/mol', 'Nernst: E = E° − (0,0592/n)·log Q (25 °C)', 'm = (Q·M)/(n·F)'],
        ref: `${BROWN}, cap. 20 (eletroquímica). ${ATKINS}, tópicos de eletroquímica.`,
    },
    {
        id: 'gases', titulo: 'Gases ideais',
        texto: `<p>Para gases a baixa pressão vale a equação de Clapeyron PV = nRT, com T sempre em kelvin. Em misturas, cada gás contribui com sua pressão parcial (Dalton). O gás liberado nas reações do laboratório tem seu volume calculado a 25 °C e 1 atm.</p>`,
        formulas: ['P·V = n·R·T', 'R = 0,082 atm·L/(mol·K) = 8,314 J/(mol·K)', 'P_total = Σ p_i   p_i = x_i·P_total', 'T(K) = θ(°C) + 273,15'],
        ref: `${BROWN}, cap. 10 (gases). ${RUSSELL}, v. 1, gases.`,
    },
    {
        id: 'operacoes', titulo: 'Operações unitárias',
        texto: `<p>A engenharia química decompõe um processo em <b>operações unitárias</b> baseadas em princípios físicos comuns. <b>Filtração</b> separa sólido de líquido (o precipitado fica no papel). <b>Decantação</b> e funil de separação separam líquidos imiscíveis pela densidade (água e óleo). <b>Evaporação</b> e <b>cristalização</b> recuperam o soluto. <b>Destilação</b> separa líquidos por diferença de volatilidade: na simples, um componente bem mais volátil sai primeiro; na fracionada, a coluna faz várias vaporizações-condensações sucessivas (etanol 78 °C × água 100 °C). A <b>extração</b> usa um solvente em que o soluto é mais solúvel.</p>
        <p>Neste laboratório, aquecer com a chama evapora primeiro o líquido de menor ponto de ebulição — uma destilação simplificada — e, sem solvente, os sais cristalizam.</p>`,
        formulas: ['Lei de Raoult: p_i = x_i · p_i*', 'Volatilidade relativa: α = (y₁/x₁)/(y₂/x₂)', 'Calor para evaporar: Q = m·ΔH_vap (água: 2257 J/g)'],
        ref: `${FELDER}, cap. 6 (sistemas multifásicos: equilíbrio líquido-vapor, destilação, cristalização) e cap. 4.`,
    },
    {
        id: 'balanco', titulo: 'Balanço de massa',
        texto: `<p>A base de todo projeto de processo é a <b>conservação da massa</b>. Para um sistema: entrada + geração − saída − consumo = acúmulo. Em regime permanente o acúmulo é zero; sem reação, a massa de cada componente que entra sai. Com reação, faz-se o balanço por <b>espécie atômica</b> ou usa-se o grau de avanço ξ.</p>
        <p>Exemplo: misturar 100 g/min de solução 10% de NaCl com 50 g/min de água dá 150 g/min de saída; o NaCl se conserva (10 g/min), então a fração mássica de saída é 10/150 = 6,7%. Ao verter um recipiente em outro aqui, os mols de cada espécie se somam exatamente assim.</p>`,
        formulas: ['Entrada + Geração − Saída − Consumo = Acúmulo', 'Regime permanente: Σ ṁ_entrada = Σ ṁ_saída', 'Por componente: Σ ṁ_ent·w_i = Σ ṁ_sai·w_i (sem reação)', 'Com reação: n_i,saída = n_i,entrada + ν_i·ξ'],
        ref: `${FELDER}, cap. 4 (fundamentos dos balanços de materiais) e cap. 5.`,
    },
];

/* ================= calculadoras ================= */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function montarCalculadoras(raiz) {
    raiz.innerHTML = `
    <div class="qmc-calcs">
      <section class="qmc-calc" data-c="mol"><h4>Mol ↔ massa ↔ partículas</h4>
        <label class="lab-campo">Fórmula <input name="f" value="H2O" spellcheck="false"></label>
        <div class="qmc-grade3"><label class="lab-campo">massa (g)<input name="m" value="18"></label><label class="lab-campo">n (mol)<input name="n"></label><label class="lab-campo">partículas<input name="N"></label></div>
        <p class="qmc-res mono"></p></section>
      <section class="qmc-calc" data-c="gas"><h4>Gases ideais · PV = nRT</h4>
        <div class="qmc-grade4"><label class="lab-campo">P (atm)<input name="P" value="1"></label><label class="lab-campo">V (L)<input name="V"></label><label class="lab-campo">n (mol)<input name="n" value="1"></label><label class="lab-campo">T (K)<input name="T" value="298,15"></label></div>
        <p class="pequeno">Deixe em branco o que quer calcular.</p><button type="button" class="botao botao-pequeno" data-ok>Calcular</button><p class="qmc-res mono"></p></section>
      <section class="qmc-calc" data-c="conc"><h4>Concentração de solução</h4>
        <div class="qmc-grade3"><label class="lab-campo">Soluto<input name="f" value="NaCl"></label><label class="lab-campo">massa (g)<input name="m" value="5,85"></label><label class="lab-campo">V solução (mL)<input name="V" value="100"></label></div>
        <p class="qmc-res mono"></p></section>
      <section class="qmc-calc" data-c="dil"><h4>Diluição · C₁V₁ = C₂V₂</h4>
        <div class="qmc-grade4"><label class="lab-campo">C₁<input name="C1" value="1"></label><label class="lab-campo">V₁<input name="V1" value="10"></label><label class="lab-campo">C₂<input name="C2" value="0,1"></label><label class="lab-campo">V₂<input name="V2"></label></div>
        <button type="button" class="botao botao-pequeno" data-ok>Calcular</button><p class="qmc-res mono"></p></section>
      <section class="qmc-calc" data-c="rend"><h4>Rendimento</h4>
        <div class="qmc-grade3"><label class="lab-campo">massa teórica (g)<input name="t" value="2,87"></label><label class="lab-campo">massa obtida (g)<input name="r" value="2,5"></label></div>
        <p class="qmc-res mono"></p></section>
      <section class="qmc-calc" data-c="min"><h4>Fórmula mínima (composição centesimal)</h4>
        <label class="lab-campo">% em massa (ex.: C 40,0; H 6,7; O 53,3)<input name="p" value="C 40,0; H 6,7; O 53,3"></label>
        <label class="lab-campo">Massa molar (opcional, g/mol)<input name="M" value="180"></label>
        <p class="qmc-res mono"></p></section>
      <section class="qmc-calc" data-c="bal"><h4>Balancear equação (método algébrico)</h4>
        <label class="lab-campo">Equação (use -> ; carga com ^, ex.: MnO4^-)<input name="e" value="C3H8 + O2 -> CO2 + H2O" spellcheck="false"></label>
        <div class="qmc-res"></div></section>
      <section class="qmc-calc" data-c="ph"><h4>pH de solução simples</h4>
        <div class="qmc-grade3"><label class="lab-campo">Tipo<select name="t"><option value="af">ácido forte</option><option value="bf">base forte</option><option value="afr">ácido fraco</option><option value="bfr">base fraca</option></select></label>
        <label class="lab-campo">C (mol/L)<input name="C" value="0,1"></label><label class="lab-campo">Ka ou Kb<input name="K" value="1,75e-5"></label></div>
        <p class="qmc-res mono"></p></section>
    </div>`;
    const calc = {
        mol(s, origem) {
            const f = s.f.value;
            let M;
            try { M = massaMolar(f); } catch (e) { return `Fórmula: ${e.message}`; }
            let n = null;
            if (origem === 'm' || (!origem && s.m.value)) n = lerNumero(s.m.value) / M;
            else if (origem === 'n') n = lerNumero(s.n.value);
            else if (origem === 'N') n = lerNumero(s.N.value) / NA;
            if (n === null || Number.isNaN(n)) return `M(${fmtFormula(f)}) = ${num(M, 3)} g/mol`;
            if (origem !== 'm') s.m.value = sig(n * M, 5);
            if (origem !== 'n') s.n.value = sig(n, 5);
            if (origem !== 'N') s.N.value = (n * NA).toExponential(4).replace('.', ',');
            return `M(${fmtFormula(f)}) = ${num(M, 3)} g/mol · n = m/M · N = n·Nₐ (Nₐ = 6,022×10²³ mol⁻¹)`;
        },
        gas(s) {
            const v = { P: lerNumero(s.P.value), V: lerNumero(s.V.value), n: lerNumero(s.n.value), T: lerNumero(s.T.value) };
            let falta = Object.keys(v).filter((k) => Number.isNaN(v[k]));
            if (!falta.length && s._alvo) falta = [s._alvo];
            if (falta.length !== 1) return 'Deixe exatamente um campo em branco.';
            const k = falta[0];
            if (k === 'P') v.P = (v.n * R_ATM * v.T) / v.V;
            if (k === 'V') v.V = (v.n * R_ATM * v.T) / v.P;
            if (k === 'n') v.n = (v.P * v.V) / (R_ATM * v.T);
            if (k === 'T') v.T = (v.P * v.V) / (v.n * R_ATM);
            s[k].value = sig(v[k], 5);
            s._alvo = k;
            return `${k} = ${sig(v[k], 5)} · com R = 0,082 atm·L/(mol·K). Em SI: P = ${sig(v.P * 101325, 5)} Pa, V = ${sig(v.V / 1000, 4)} m³, n·R·T = ${sig(v.n * R_SI * v.T, 5)} J`;
        },
        conc(s) {
            let M;
            try { M = massaMolar(s.f.value); } catch (e) { return e.message; }
            const m = lerNumero(s.m.value), V = lerNumero(s.V.value) / 1000;
            const n = m / M;
            return `n = ${sig(n, 4)} mol · C = ${sig(n / V, 4)} mol/L · ${sig(m / V, 4)} g/L · ${sig((100 * m) / (V * 1000), 3)}% (m/V)`;
        },
        dil(s) {
            const v = { C1: lerNumero(s.C1.value), V1: lerNumero(s.V1.value), C2: lerNumero(s.C2.value), V2: lerNumero(s.V2.value) };
            let falta = Object.keys(v).filter((k) => Number.isNaN(v[k]));
            if (!falta.length && s._alvo) falta = [s._alvo];
            if (falta.length !== 1) return 'Deixe exatamente um campo em branco.';
            const k = falta[0];
            if (k === 'C1') v.C1 = (v.C2 * v.V2) / v.V1;
            if (k === 'V1') v.V1 = (v.C2 * v.V2) / v.C1;
            if (k === 'C2') v.C2 = (v.C1 * v.V1) / v.V2;
            if (k === 'V2') v.V2 = (v.C1 * v.V1) / v.C2;
            s[k].value = sig(v[k], 5);
            s._alvo = k;
            return `${k} = ${sig(v[k], 5)} (mesmas unidades). Solvente a acrescentar: ${sig(v.V2 - v.V1, 4)}`;
        },
        rend(s) {
            const t = lerNumero(s.t.value), r = lerNumero(s.r.value);
            return `Rendimento = ${sig(r, 4)} / ${sig(t, 4)} × 100 = ${sig((100 * r) / t, 4)}%`;
        },
        min(s) {
            const partes = s.p.value.split(/[;\n]+/).map((x) => x.trim()).filter(Boolean).map((x) => { const m = x.match(/^([A-Z][a-z]?)\s*[:=]?\s*([\d.,]+)/); return m ? [m[1], lerNumero(m[2])] : null; });
            if (partes.some((p) => !p || !SIMB[p[0]])) return 'Use o formato "C 40,0; H 6,7; O 53,3".';
            const mols = partes.map(([e, p]) => [e, p / SIMB[e].massa]);
            const menor = Math.min(...mols.map((m) => m[1]));
            const razoes = mols.map(([e, n]) => [e, n / menor]);
            let k = 1;
            for (; k <= 8; k++) if (razoes.every(([, r]) => Math.abs(r * k - Math.round(r * k)) < 0.1)) break;
            if (k > 8) k = 1;
            const minima = razoes.map(([e, r]) => e + (Math.round(r * k) > 1 ? Math.round(r * k) : '')).join('');
            const Mmin = massaMolar(minima);
            let txt = `mol/100 g: ${mols.map(([e, n]) => `${e} ${sig(n, 4)}`).join(' · ')} → ÷ menor → ${razoes.map(([e, r]) => `${e} ${sig(r, 3)}`).join(' · ')}${k > 1 ? ` (×${k})` : ''}\nFórmula mínima: ${fmtFormula(minima)} (${num(Mmin, 2)} g/mol)`;
            const M = lerNumero(s.M.value);
            if (M > 0) {
                const f = Math.round(M / Mmin);
                const molec = razoes.map(([e, r]) => e + (Math.round(r * k) * f > 1 ? Math.round(r * k) * f : '')).join('');
                txt += `\nFórmula molecular: (${fmtFormula(minima)})×${f} = ${fmtFormula(molec)}`;
            }
            return txt;
        },
        bal(s, _o, res) {
            const [esq, dir] = s.e.value.split(/->|→|=/);
            if (!dir) { res.textContent = 'Separe reagentes e produtos com ->'; return null; }
            const lado = (t) => t.split(/\s\+\s|\s\+(?=\s*[A-Z(\[])/).map((x) => x.trim().replace(/^\d+\s*/, '')).filter(Boolean);
            const R = lado(esq), P = lado(dir);
            const b = balancear(R, P);
            const nomes = [...R, ...P];
            const tabela = b.matriz ? `<table class="tabela-lab qmc-matriz"><tr><th></th>${nomes.map((n) => `<th>${esc(fmtFormula(n))}</th>`).join('')}</tr>${b.linhas.map((l, i) => `<tr><th>${esc(l)}</th>${b.matriz[i].map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')}</table>` : '';
            const fazer = (v) => esc(v);
            res.innerHTML = b.erro
                ? `<p class="qmc-erro">${fazer(b.erro)}</p>${tabela}`
                : `<p class="qmc-eq">${fazer(fmtEquacao(R.map((k, i) => [b.coefs[i], k, '']), P.map((k, i) => [b.coefs[R.length + i], k, ''])))}</p>
                   <p class="pequeno">Matriz A (linhas: elementos${b.linhas.includes('carga') ? ' e carga' : ''}; produtos com sinal −). Solução de A·x = 0: x = (${b.coefs.join(', ')}).</p>${tabela}`;
            return null;
        },
        ph(s) {
            const t = s.t.value, C = lerNumero(s.C.value), K = lerNumero(s.K.value);
            let h;
            if (t === 'af') h = (C + Math.sqrt(C * C + 4 * KW)) / 2;
            else if (t === 'bf') h = KW / ((C + Math.sqrt(C * C + 4 * KW)) / 2);
            else if (t === 'afr') h = (-K + Math.sqrt(K * K + 4 * K * C)) / 2;
            else { const oh = (-K + Math.sqrt(K * K + 4 * K * C)) / 2; h = KW / oh; }
            const pH = -Math.log10(h);
            const como = { af: '[H₃O⁺] = C', bf: '[OH⁻] = C', afr: '[H₃O⁺] = (−Ka + √(Ka² + 4·Ka·C))/2', bfr: '[OH⁻] = (−Kb + √(Kb² + 4·Kb·C))/2' }[t];
            return `${como} → pH = ${sig(pH, 4)} · pOH = ${sig(14 - pH, 4)}${t.endsWith('fr') ? ` · grau de ionização α = ${sig(100 * (t === 'afr' ? h : KW / h) / C, 3)}%` : ''}`;
        },
    };
    raiz.querySelectorAll('.qmc-calc').forEach((sec) => {
        const c = sec.dataset.c;
        const res = sec.querySelector('.qmc-res');
        const campos = {};
        sec.querySelectorAll('input, select').forEach((i) => { campos[i.name] = i; });
        const rodar = (origem) => {
            try {
                const t = calc[c](campos, origem, res);
                if (t !== null && t !== undefined) res.textContent = t;
            } catch (e) { res.textContent = 'Confira os valores: ' + e.message; }
        };
        if (sec.querySelector('[data-ok]')) sec.querySelector('[data-ok]').addEventListener('click', () => rodar());
        else sec.addEventListener('input', (e) => rodar(e.target.name));
        rodar(c === 'mol' ? 'm' : undefined);
    });
}
