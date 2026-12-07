/*
 * Modo de aprendizado: um botão liga/desliga (fica salvo no navegador) que deixa o site mais amigável para iniciantes.
 *  - traduz termos técnicos (sublinhado pontilhado; passe o mouse para ver a explicação simples);
 *  - traduz fórmulas para palavras (no hover, e por extenso na teoria);
 *  - reduz a densidade de texto (classe .aprender no <html>, regras em app.css) e recolhe seções dos laboratórios;
 *  - mostra tutoriais visuais curtos ao passar o mouse em botões e áreas de trabalho.
 * Os laboratórios podem usar window.artificeAprender.ativo() e .simplificar({titulo, linhas}) (ex.: balões da física).
 */
(function () {
    'use strict';
    const html = document.documentElement;
    const CHAVE = 'af-aprender';
    const ativo = () => html.classList.contains('aprender');
    const area = () => document.body?.dataset.area || '';

    /* ---------- glossário: termo -> explicação simples ---------- */
    const G = {
        // o próprio site
        'XP': 'Pontos de experiência. Você ganha ao acertar questões e terminar lições.',
        'liga': 'Grupo do ranking da semana (Bronze, Prata, Ouro…). Quanto mais XP na semana, mais alta a liga.',
        'ligas': 'Grupos do ranking da semana (Bronze, Prata, Ouro…). Quanto mais XP na semana, mais alta a liga.',
        'sequência': 'Quantos dias seguidos você estudou. Estude um pouco todo dia para não perder.',
        'vidas': 'Cada erro gasta uma vida. Elas voltam sozinhas com o tempo ou fazendo uma prática.',
        'unidade': 'Um assunto da trilha, dividido em lições curtas.',
        'lição': 'Um bloco de 5 questões. Termine para abrir a próxima.',
        'prática': 'Revisão das questões que você errou. Devolve uma vida.',
        'trilha': 'O caminho de lições de uma matéria, do mais fácil ao mais difícil.',
        'laboratório': 'Ferramenta para experimentar e criar: montar, mexer e ver o resultado na hora.',
        'gabarito': 'A resposta oficial certa da prova.',
        'ENEM': 'Exame Nacional do Ensino Médio, a prova usada para entrar na faculdade.',
        'ENADE': 'Prova que o governo aplica a quem está terminando a faculdade.',
        'Revalida': 'Prova para médicos formados fora do Brasil poderem trabalhar aqui.',
        'ENARE': 'Prova de seleção para residência médica (especialização depois da faculdade).',
        'POSCOMP': 'Prova da Sociedade Brasileira de Computação usada para entrar no mestrado.',
        'INEP': 'Órgão do governo que faz o ENEM, o ENADE e o Revalida.',
        // física e engenharia
        'aceleração': 'Quanto a velocidade muda a cada segundo.',
        'velocidade': 'Quanto algo anda por segundo, e para que lado.',
        'energia cinética': 'A energia que algo tem por estar em movimento. Mais rápido = mais energia.',
        'energia potencial': 'Energia guardada, por exemplo por estar no alto ou numa mola esticada.',
        'gravidade': 'A força que puxa tudo para baixo. Na Terra, a velocidade de queda aumenta 9,81 m/s a cada segundo.',
        'atrito': 'A força que "segura" quando uma coisa raspa na outra.',
        'força normal': 'A força com que o chão empurra de volta o que está em cima dele.',
        'inércia': 'A tendência de continuar parado ou continuar andando do mesmo jeito.',
        'joule': 'A unidade de energia. Erguer 1 kg a 10 cm de altura gasta cerca de 1 joule.',
        'joules': 'A unidade de energia. Erguer 1 kg a 10 cm de altura gasta cerca de 1 joule.',
        'newton': 'A unidade de força. Segurar uma maçã de 100 g faz cerca de 1 newton.',
        'período': 'Quanto tempo leva uma ida e volta completa.',
        'frequência': 'Quantas vezes algo se repete por segundo (em hertz).',
        'quantidade de movimento': 'O "embalo" de algo: massa vezes velocidade.',
        'cinemática': 'A parte da física que descreve o movimento (posição, velocidade, tempo).',
        'dinâmica': 'A parte da física que explica por que as coisas se movem (forças).',
        'torque': 'A "força de girar", como a que você faz numa chave de roda.',
        'engrenagem': 'Roda dentada que passa o giro para outra roda.',
        'relação de transmissão': 'Quantas voltas a engrenagem de entrada dá para a de saída dar uma.',
        'mancal': 'Peça que segura um eixo e deixa ele girar.',
        'tensão elétrica': 'O "empurrão" que faz a corrente andar no fio (em volts).',
        'tensão': 'Em eletricidade, o "empurrão" que faz a corrente andar (em volts). Em materiais, a força por área dentro da peça.',
        'corrente': 'Quanta eletricidade passa pelo fio a cada segundo (em ampères).',
        'resistência dos materiais': 'O estudo de quanta força uma peça aguenta antes de entortar ou quebrar.',
        'termodinâmica': 'O estudo do calor e de como ele vira trabalho (como num motor).',
        'eletromagnetismo': 'O estudo de como eletricidade e ímãs se influenciam.',
        'resistência': 'Quanto um componente dificulta a passagem da corrente (em ohms).',
        'resistor': 'Componente que limita a corrente.',
        'capacitor': 'Componente que guarda carga elétrica por um tempo, como um pequeno tanque.',
        'indutor': 'Bobina de fio que resiste a mudanças rápidas de corrente.',
        'diodo': 'Componente que deixa a corrente passar só num sentido.',
        'transistor': 'Componente que funciona como um interruptor (ou amplificador) controlado por eletricidade.',
        'curto-circuito': 'Quando a corrente acha um caminho sem resistência: corrente enorme e perigo.',
        'potência': 'Quanta energia é usada ou entregue por segundo (em watts).',
        // química
        'mol': 'Um "pacote" com 6,02 × 10²³ partículas, como uma dúzia, só que gigante.',
        'massa molar': 'Quantos gramas pesa 1 mol de uma substância.',
        'soluto': 'O que se dissolve (o açúcar no café).',
        'solvente': 'O que dissolve (a água do café).',
        'solução': 'Mistura em que uma coisa se dissolveu completamente na outra.',
        'concentração': 'Quanto de soluto há em cada litro de solução.',
        'solubilidade': 'O máximo que dá para dissolver antes de começar a sobrar no fundo.',
        'precipitado': 'Sólido que aparece numa mistura e vai para o fundo.',
        'pH': 'Escala de 0 a 14: abaixo de 7 é ácido, 7 é neutro, acima de 7 é básico.',
        'ácido': 'Substância que solta H⁺ na água (pH abaixo de 7), como o limão.',
        'base': 'Substância que neutraliza ácidos (pH acima de 7), como o sabão.',
        'estequiometria': 'As contas de quanto de cada coisa reage e quanto se forma.',
        'reagente limitante': 'O ingrediente que acaba primeiro e para a reação.',
        'oxirredução': 'Reação em que uma substância perde elétrons e outra ganha.',
        'entalpia': 'O calor que uma reação solta ou absorve.',
        'molécula': 'Grupo de átomos ligados, a menor parte de uma substância.',
        'íon': 'Átomo com carga elétrica por ter ganhado ou perdido elétrons.',
        // medicina
        'artéria': 'Vaso que leva sangue do coração para o corpo.',
        'artérias': 'Vasos que levam sangue do coração para o corpo.',
        'veia': 'Vaso que traz o sangue de volta ao coração.',
        'veias': 'Vasos que trazem o sangue de volta ao coração.',
        'capilares': 'Vasos finíssimos onde o sangue troca oxigênio com as células.',
        'metacarpo': 'Os ossos da palma da mão.',
        'carpo': 'Os 8 ossinhos do punho.',
        'falanges': 'Os ossos dos dedos.',
        'vértebras': 'Os ossos empilhados que formam a coluna.',
        'piloro': 'A saída do estômago para o intestino.',
        'anatomia': 'O estudo das partes do corpo e de onde ficam.',
        'fisiologia': 'O estudo de como o corpo funciona.',
        // música
        'partitura': 'O papel (ou tela) onde a música é escrita em notas.',
        'compasso': 'Pedaço da música com um número fixo de tempos, separado por barras.',
        'clave': 'Símbolo no começo da pauta que diz qual nota fica em cada linha.',
        'pauta': 'As 5 linhas onde as notas são escritas.',
        'escala': 'Sequência de notas em ordem, como dó-ré-mi-fá-sol-lá-si.',
        'acorde': 'Três ou mais notas tocadas juntas.',
        'intervalo': 'A distância entre duas notas.',
        'tônica': 'A nota "casa" de uma música, onde ela parece terminar.',
        'semínima': 'Nota que dura um tempo.',
        'colcheia': 'Nota que dura meio tempo.',
        // gastronomia
        'fator de correção': 'Quanto do alimento comprado vira aproveitável depois de descascar e limpar.',
        'fator de cocção': 'Quanto o alimento muda de peso ao cozinhar.',
        'reação de Maillard': 'O dourado e o cheiro bom que aparecem quando a comida é assada ou grelhada.',
        'ficha técnica': 'A "receita profissional": ingredientes, pesos, custo, rendimento e nutrição.',
        'rendimento': 'Quantas porções a receita faz.',
        // programação
        'algoritmo': 'Uma receita de passos para resolver um problema.',
        'fluxograma': 'Desenho de um algoritmo com caixas e setas.',
        'UML': 'Um jeito padronizado de desenhar sistemas (classes, ligações).',
        'variável': 'Um nome que guarda um valor.',
        'função': 'Um bloco de passos com nome, que pode ser usado várias vezes.',
    };

    /* ---------- símbolos das fórmulas ---------- */
    const S = {
        'v₀': 'velocidade inicial', 'vₓ': 'velocidade para o lado', 'vᵧ': 'velocidade para cima/baixo', 'v': 'velocidade',
        'hₘₐₓ': 'altura máxima', 'h₀': 'altura inicial', 'h': 'altura', 'Δh': 'quanto caiu', 'Δx': 'andou para o lado', 'Δy': 'subiu/desceu',
        'A': 'alcance (onde cai)', 'E': 'energia', 'Ec': 'energia do movimento', 'Ep': 'energia guardada na altura', 'Epel': 'energia guardada na mola',
        'Em': 'energia total', 'a': 'aceleração', 'g': 'gravidade', 't': 'tempo', 't_sub': 'tempo de subida', 'tₛᵤᵦ': 'tempo de subida', 'tᵥₒₒ': 'tempo no ar',
        'F': 'força', 'ΣF': 'força total', 'Fr': 'força resultante', 'P': 'peso', 'P∥': 'parte do peso que puxa rampa abaixo', 'P⊥': 'parte do peso que aperta a rampa',
        'N': 'força do chão (normal)', 'Fat': 'atrito', 'μ': 'aspereza do piso (coef. de atrito)', 'p': 'embalo (quantidade de movimento)',
        'T': 'tempo de uma ida e volta (período)', 'k': 'dureza da mola', 'x': 'quanto esticou', 'L': 'comprimento', 'm': 'massa', 'e': 'elasticidade da batida',
        'θ': 'ângulo', 'd': 'distância', 'v_impacto': 'velocidade na batida', 'vᵢₘₚ': 'velocidade na batida', 'W': 'trabalho (energia transferida)',
        'V': 'tensão (volts)', 'I': 'corrente (ampères)', 'R': 'resistência (ohms)', 'Req': 'resistência equivalente', 'τ': 'tempo característico (τ)', 'C': 'capacitância', 'Q': 'carga',
        'n': 'quantidade em mol', 'M': 'massa molar', 'c': 'concentração', 'ρ': 'densidade', 'ΔH': 'calor da reação', 'ΔT': 'variação de temperatura', 'q': 'calor',
        'f': 'frequência', 'λ': 'comprimento de onda', 'ω': 'velocidade de giro', 'i': 'relação de transmissão', 'z': 'número de dentes', 'σ': 'tensão no material', 'FS': 'fator de segurança',
    };
    const S_AREA = {
        quimica: { 'T': 'temperatura', 'P': 'pressão', 'V': 'volume', 'R': 'constante dos gases', 'c': 'calor específico' },
        engenharia: { 'T': 'torque', 'n': 'rotação (rpm)', 'τ': 'tensão de cisalhamento' },
        eletrica: { 'P': 'potência (watts)', 'T': 'período', 'f': 'frequência' },
        musica: { 'f': 'frequência (Hz)' },
    };
    Object.assign(S, { 'x': 'posição (ou quanto esticou)', 'x₀': 'posição inicial', 'Δt': 'quanto tempo passou', 'Δv': 'quanto a velocidade mudou', 'v_m': 'velocidade média', 'vₘ': 'velocidade média', 'a_m': 'aceleração média', 'Ec₀': 'energia do movimento no início' });
    const SUB = { '₀': '0', '₁': '1', '₂': '2', 'ₘ': 'm', 'ₓ': 'x', 'ᵧ': 'y' };
    function simbolo(s) {
        const tab = S_AREA[area()] || {};
        if (tab[s] || S[s]) return tab[s] || S[s];
        if (s.startsWith('Δ') && s.length > 1) { const r = simbolo(s.slice(1)); return r ? 'variação de ' + r.replace(/ \(.*\)$/, '') : null; }
        // índice (v_m, F₁, v_A): usa o símbolo base
        const base = s.replace(/[_₀-₉ₐ-ₜᵢ-ᵪ].*$/, '');
        if (base && base !== s) { const r = tab[base] || S[base]; if (r) return r + ' (' + s.slice(base.length).replace(/^_/, '').replace(/./g, (c) => SUB[c] || c) + ')'; }
        return null;
    }

    /** "Em palavras" de uma fórmula: lista o significado dos símbolos que aparecem nela. */
    function traduzirFormula(texto) {
        const vistos = [];
        const tokens = String(texto).match(/Σ?[A-Za-zΔτρμθλωσΣ][A-Za-z₀-₉ₐ-ₜᵢ-ᵪ∥⊥_]*/g) || [];
        for (const tk of tokens) {
            const nome = simbolo(tk);
            if (nome && !vistos.some((v) => v[0] === tk)) vistos.push([tk, nome]);
        }
        return vistos.length ? vistos.map(([s, n]) => `${s} = ${n}`).join(' · ') : '';
    }

    /* ---------- balões de fórmula dos laboratórios: versão simples ---------- */
    const TITULOS = [
        [/^Lançamento oblíquo/, 'Arremesso inclinado', 'Vai para o lado sempre igual; a gravidade puxa para baixo.'],
        [/^Lançamento vertical — subindo/, 'Subindo', 'A gravidade freia o objeto até ele parar no alto.'],
        [/^Lançamento vertical/, 'Jogado para cima', 'Sobe, para no alto e volta a cair.'],
        [/^Queda livre|^Caindo|^Em queda/, 'Caindo', 'A cada segundo cai mais rápido, por causa da gravidade.'],
        [/^Energia para o lançamento/, 'Energia para jogar', 'Quanto mais rápido você joga, mais energia gasta.'],
        [/^Impacto/, 'Batida', 'Bateu: parte da energia vira som, calor e deformação.'],
        [/^Colisão/, 'Batida', 'Na batida o embalo total se conserva.'],
        [/^Em repouso/, 'Parado', 'As forças se equilibram, então nada se mexe.'],
        [/^2ª lei de Newton/, 'Força faz acelerar', 'Quanto mais força, mais acelera; quanto mais pesado, menos.'],
        [/^Mola/, 'Mola balançando', 'A mola puxa de volta mais forte quanto mais esticada.'],
        [/^Pêndulo/, 'Pêndulo (balanço)', 'O tempo de cada ida e volta só depende do comprimento da corda.'],
        [/^Plano inclinado|^Rampa/, 'Na rampa', 'Parte do peso puxa rampa abaixo; o atrito segura.'],
        [/^Atrito no plano|^Sem atrito/, 'Deslizando', 'O atrito vai freando até parar.'],
        [/^Rolando/, 'Rolando', 'Rolar gasta parte da energia girando.'],
        [/^Máquina de Atwood/, 'Roldana com dois pesos', 'O lado mais pesado desce e puxa o outro.'],
        [/^Sem gravidade: MRU/, 'Sem gravidade', 'Sem forças, segue reto na mesma velocidade para sempre.'],
        [/^Sem gravidade/, 'Sem gravidade', 'Só a força aplicada muda o movimento.'],
        [/^Corda/, 'Corda', 'A corda só puxa, nunca empurra.'],
        [/^Alvo atingido/, 'Acertou o alvo!', ''],
    ];

    function simplificarParte(parte) {
        let p = parte.trim();
        let prefixo = '';
        const m0 = p.match(/^(agora|antes|depois|previsto|medido)\s*:\s*/i);
        if (m0) { prefixo = m0[1].toLowerCase() + ' — '; p = p.slice(m0[0].length); }
        if (!p.includes('=')) return prefixo + p.replace(/\(constante\)/g, '(não muda)');
        const lados = p.split('=');
        const lhs = lados[0].trim().replace(/[()]/g, '').split(/\s+/).pop();
        let valor = lados[lados.length - 1].trim().replace(/\(constante\)/g, '(não muda)');
        const nome = simbolo(lhs);
        if (!nome) return null; // conta sem nome conhecido: some no modo simples
        return prefixo + nome + ': ' + valor;
    }

    /** {titulo, linhas} com fórmulas -> versão em palavras, curta (até 4 linhas). Linhas com ! e ~ mantêm o destaque. */
    function simplificar(info) {
        if (!info) return info;
        let titulo = info.titulo, frase = '';
        for (const [re, novo, f] of TITULOS) {
            if (re.test(titulo)) {
                const ang = titulo.match(/θ\s*=\s*([−\-\d,\.]+°)/);
                titulo = novo + (ang ? ` (ângulo ${ang[1]})` : '');
                frase = f;
                break;
            }
        }
        const linhas = [];
        if (frase) linhas.push('~' + frase);
        for (const l of info.linhas) {
            const marca = /^[!~]/.test(l) ? l[0] : '';
            const partes = l.replace(/^[!~]/, '').split(' · ').map(simplificarParte).filter(Boolean);
            if (partes.length) linhas.push(marca + partes.join(' · '));
            if (linhas.length >= 5) break;
        }
        return { ...info, titulo, linhas };
    }

    /* ---------- dica flutuante (glossário e tutoriais) ---------- */
    let dica = null, timer = null, alvoDica = null;
    function mostrarDica(el, conteudo) {
        if (!dica) {
            dica = document.createElement('div');
            dica.className = 'dica-aprender';
            dica.setAttribute('role', 'tooltip');
            document.body.appendChild(dica);
        }
        dica.innerHTML = conteudo;
        dica.hidden = false;
        const r = el.getBoundingClientRect();
        const w = dica.offsetWidth, h = dica.offsetHeight;
        let x = r.left + r.width / 2 - w / 2, y = r.bottom + 10;
        if (y + h > innerHeight - 8) y = r.top - h - 10;
        if (r.height > innerHeight * 0.5) y = Math.min(innerHeight - h - 12, Math.max(12, r.top + 16)); // áreas grandes: no topo
        dica.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px';
        dica.style.top = Math.max(8, y) + 'px';
        alvoDica = el;
    }
    function esconderDica() { clearTimeout(timer); if (dica) dica.hidden = true; alvoDica = null; }
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    /* mini animações dos tutoriais (SVG + CSS em app.css) */
    const ANIM = {
        clique: '<svg viewBox="0 0 80 44" class="anim anim-clique"><rect x="14" y="10" width="40" height="20" rx="5" class="a-alvo"/><path class="a-cursor" d="M44 22l0 16 4-4 3 7 3-1-3-7 6 0z"/><circle class="a-onda" cx="44" cy="22" r="4"/></svg>',
        arrastar: '<svg viewBox="0 0 80 44" class="anim anim-arrastar"><g class="a-mover"><rect x="8" y="12" width="18" height="18" rx="4" class="a-alvo"/><path class="a-cursor" d="M20 22l0 16 4-4 3 7 3-1-3-7 6 0z"/></g><path d="M30 22h34" class="a-trilha"/></svg>',
        roda: '<svg viewBox="0 0 80 44" class="anim anim-roda"><rect x="30" y="4" width="20" height="34" rx="10" class="a-mouse"/><rect x="38" y="9" width="4" height="9" rx="2" class="a-rodinha"/><path d="M14 14l6-6 6 6M14 30l6 6 6-6" class="a-trilha"/></svg>',
        direito: '<svg viewBox="0 0 80 44" class="anim anim-direito"><rect x="6" y="6" width="18" height="30" rx="9" class="a-mouse"/><path d="M15 6v12h9" class="a-botao"/><g class="a-menu"><rect x="32" y="6" width="42" height="32" rx="4"/><path d="M37 15h30M37 22h24M37 29h28"/></g></svg>',
        tecla: '<svg viewBox="0 0 80 44" class="anim anim-tecla"><rect x="26" y="8" width="28" height="26" rx="5" class="a-tecla"/></svg>',
    };
    function cartaoTutorial(t) {
        return `${t.anim && ANIM[t.anim] ? ANIM[t.anim] : ''}<strong>${esc(t.t)}</strong><span>${esc(t.d)}</span>`;
    }

    /* tutoriais por seletor (o primeiro que casar vale) */
    const TUTORIAIS = [
        ['.botao-aprender', { t: 'Modo de aprendizado', d: 'Explica termos e fórmulas, esconde o texto que não é essencial e mostra dicas como esta. Clique de novo para desligar.', anim: 'clique' }],
        ['.nav-area', { t: 'Matéria', d: 'Abre a trilha de lições desta matéria.', anim: 'clique' }],
        ['.interruptor', { t: 'Ativar ou pausar', d: 'No plano grátis você estuda até 2 matérias ao mesmo tempo. Ligue as que quer estudar agora.', anim: 'clique' }],
        ['.cartao-area', { t: 'Matéria', d: 'Clique para entrar na trilha. A barra mostra quanto falta para o próximo nível.', anim: 'clique' }],
        ['.pilula', { t: 'Seu placar', d: 'A chama conta os dias seguidos estudando. O coração são as vidas: cada erro gasta uma.', anim: null }],
        ['.bolha', { t: 'Lição', d: 'Cada bolinha é uma lição de 5 questões. Termine uma para destrancar a próxima.', anim: 'clique' }],
        ['.unidade-cab .botao', { t: 'Praticar', d: 'Refaz as questões que você errou e devolve 1 vida.', anim: 'clique' }],
        ['.alt', { t: 'Alternativa', d: 'Clique na resposta que acha certa e depois em Verificar. Também dá para usar as teclas A a E.', anim: 'clique' }],
        ['.fonte', { t: 'De onde veio', d: 'A prova oficial de onde esta questão foi tirada, sem alteração.', anim: null }],
        ['#lab-salvar', { t: 'Salvar', d: 'Guarda este laboratório na sua conta. Atalho: Ctrl+S.', anim: 'clique' }],
        ['#lab-novo', { t: 'Novo', d: 'Começa um laboratório vazio.', anim: 'clique' }],
        ['#lab-lista', { t: 'Seus laboratórios', d: 'Troque entre os laboratórios que você salvou.', anim: 'clique' }],
        ['#lab-mais', { t: 'Mais opções', d: 'Baixar o arquivo, abrir o arquivo de alguém ou compartilhar com um link.', anim: 'clique' }],
        ['[data-ferramenta="mover"]', { t: 'Mover', d: 'Arraste um objeto e solte: a física continua, então ele cai.', anim: 'arrastar' }],
        ['[data-ferramenta="lancar"]', { t: 'Lançar', d: 'Puxe o objeto para trás, como um estilingue, e solte. A linha pontilhada mostra por onde ele vai.', anim: 'arrastar' }],
        ['[data-ferramenta="empurrar"]', { t: 'Empurrar', d: 'Segure e arraste para empurrar o objeto com uma força.', anim: 'arrastar' }],
        ['#fis-play', { t: 'Pausar / continuar', d: 'Congela ou solta o tempo. Atalho: barra de espaço.', anim: 'tecla' }],
        ['.lab-secao > h3', { t: 'Seção', d: 'Clique no título para abrir ou fechar esta parte.', anim: 'clique' }],
        ['.lab-chip', { t: 'Elemento', d: 'Clique para escolher. Em vários laboratórios dá para arrastar direto para a área de trabalho.', anim: 'arrastar' }],
        ['#palco', { t: 'Área de trabalho', d: 'Arraste para mexer, use a roda do mouse para aproximar e o botão direito para ver o que dá para fazer.', anim: 'direito' }],
        ['.abas a', { t: 'Filtro', d: 'Mostra só os itens deste grupo.', anim: 'clique' }],
        ['.indice-teoria a', { t: 'Assunto', d: 'Pula para este assunto da teoria.', anim: 'clique' }],
        ['.cartao-lab, .lab-novo', { t: 'Laboratório', d: 'Clique para abrir.', anim: 'clique' }],
        ['.botao, button', { t: null, d: null, anim: 'clique' }], // usa o texto/título do próprio botão
    ];
    const vistosPalco = { n: 0 };

    function tutorialDe(el) {
        for (const [sel, t] of TUTORIAIS) {
            const alvo = el.closest(sel);
            if (!alvo) continue;
            if (sel === '#palco') {
                if (vistosPalco.n >= 2) return null; // não insiste na área de trabalho
                vistosPalco.n++;
            }
            if (!t.t) {
                const titulo = alvo.dataset.tituloAprender || alvo.getAttribute('aria-label');
                if (!titulo) return null;
                return [alvo, { t: alvo.textContent.trim().slice(0, 40) || titulo, d: titulo, anim: t.anim }];
            }
            return [alvo, t];
        }
        const comTitulo = el.closest('[data-titulo-aprender]');
        if (comTitulo) return [comTitulo, { t: comTitulo.textContent.trim().slice(0, 40) || 'Dica', d: comTitulo.dataset.tituloAprender, anim: null }];
        return null;
    }

    document.addEventListener('pointerover', (e) => {
        if (!ativo() || e.pointerType === 'touch' || e.buttons) return;
        const termo = e.target.closest('.termo');
        if (termo) {
            clearTimeout(timer);
            timer = setTimeout(() => mostrarDica(termo, `<strong>${esc(termo.dataset.termo)}</strong><span>${esc(G[termo.dataset.termo] || '')}</span>`), 120);
            return;
        }
        const form = e.target.closest('[data-traducao]');
        if (form) {
            clearTimeout(timer);
            timer = setTimeout(() => mostrarDica(form, `<strong>Em palavras</strong><span>${esc(form.dataset.traducao)}</span>`), 150);
            return;
        }
        const tut = tutorialDe(e.target);
        if (tut && tut[0] !== alvoDica) {
            clearTimeout(timer);
            const [alvo, t] = tut;
            timer = setTimeout(() => mostrarDica(alvo, cartaoTutorial(t)), 450);
        } else if (!tut) esconderDica();
    });
    document.addEventListener('pointerout', (e) => {
        if (alvoDica && !alvoDica.contains(e.relatedTarget)) esconderDica();
        else if (!alvoDica) clearTimeout(timer);
    });
    // celular (sem hover): tocar num termo ou numa fórmula mostra a explicação
    document.addEventListener('click', (e) => {
        if (!ativo()) return;
        const termo = e.target.closest('.termo');
        const form = !termo && e.target.closest('[data-traducao]');
        if (termo) mostrarDica(termo, `<strong>${esc(termo.dataset.termo)}</strong><span>${esc(G[termo.dataset.termo] || '')}</span>`);
        else if (form) mostrarDica(form, `<strong>Em palavras</strong><span>${esc(form.dataset.traducao)}</span>`);
    });
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.termo, [data-traducao], .botao-aprender')) esconderDica(); }, true);
    window.addEventListener('scroll', esconderDica, true);

    /* ---------- marcar termos e fórmulas na página ---------- */
    const termos = Object.keys(G).sort((a, b) => b.length - a.length);
    const reTermos = new RegExp('(?<![\\p{L}\\d])(' + termos.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}\\d])', 'giu');
    const chaveMin = Object.fromEntries(termos.map((t) => [t.toLocaleLowerCase('pt-BR'), t]));
    const PULAR = 'script, style, svg, canvas, input, textarea, select, code, pre, .termo, .dica-aprender, .menu-ctx, .janela, [contenteditable], .alt .letra, .marca, .nav, .lab-barra';
    let usados = new Map();

    function marcarTermos(raiz) {
        const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
            acceptNode: (n) => (n.nodeValue.trim().length < 3 || n.parentElement?.closest(PULAR)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
        });
        const nos = [];
        while (andar.nextNode()) nos.push(andar.currentNode);
        for (const n of nos) {
            const txt = n.nodeValue;
            reTermos.lastIndex = 0;
            let m, ultimo = 0, frag = null, trocas = 0;
            while ((m = reTermos.exec(txt)) && trocas < 3) {
                const chave = chaveMin[m[1].toLocaleLowerCase('pt-BR')];
                if (!chave) continue;
                // ENEM, XP, pH, UML: só com a grafia exata (evita "mol" dentro de outras palavras e siglas em minúscula)
                if (/[A-Z]{2}|pH/.test(chave) && m[1] !== chave) continue;
                const n0 = usados.get(chave) || 0;
                if (n0 >= 2) continue; // no máximo 2 marcas do mesmo termo por página
                usados.set(chave, n0 + 1);
                frag = frag || document.createDocumentFragment();
                frag.appendChild(document.createTextNode(txt.slice(ultimo, m.index)));
                const s = document.createElement('span');
                s.className = 'termo';
                s.dataset.termo = chave;
                s.textContent = m[1];
                frag.appendChild(s);
                ultimo = m.index + m[1].length;
                trocas++;
            }
            if (frag) { frag.appendChild(document.createTextNode(txt.slice(ultimo))); n.replaceWith(frag); }
        }
    }

    function marcarFormulas(raiz) {
        raiz.querySelectorAll('.formulas dd.mono, .fis-formulas li, .ficha-balao dd, .lab-painel .mono, [data-formula]').forEach((el) => {
            if (el.dataset.traducao !== undefined) return;
            const t = el.textContent;
            if (!t.includes('=') || t.length > 120) return;
            const tr = traduzirFormula(t);
            if (!tr) return;
            el.dataset.traducao = tr;
            // na teoria a tradução aparece por extenso, logo abaixo da fórmula
            if (el.matches('.formulas dd.mono') && !el.nextElementSibling?.classList.contains('traducao')) {
                const d = document.createElement('dd');
                d.className = 'traducao';
                d.textContent = 'Em palavras: ' + tr;
                el.after(d);
            }
        });
    }

    function desmarcar() {
        document.querySelectorAll('.termo').forEach((s) => s.replaceWith(document.createTextNode(s.textContent)));
        document.querySelectorAll('.traducao').forEach((d) => d.remove());
        document.querySelectorAll('[data-traducao]').forEach((el) => { delete el.dataset.traducao; });
        document.querySelectorAll('[data-titulo-aprender]').forEach((el) => { el.title = el.dataset.tituloAprender; delete el.dataset.tituloAprender; });
        document.body.normalize();
        usados = new Map();
        esconderDica();
    }

    /* tira o title nativo (que duplicaria a dica) enquanto o modo está ligado */
    function tirarTitles(raiz) {
        raiz.querySelectorAll('[title]').forEach((el) => { el.dataset.tituloAprender = el.title; el.removeAttribute('title'); });
    }

    function aplicar() {
        const raiz = document.querySelector('main');
        if (!raiz) return;
        const ehLab = document.body.classList.contains('modo-lab');
        tirarTitles(document.body);
        if (ehLab) {
            document.querySelectorAll('.lab-painel').forEach((p) => { marcarFormulas(p); marcarTermos(p); });
        } else {
            marcarFormulas(raiz);
            marcarTermos(raiz);
        }
    }

    // conteúdo que os laboratórios criam depois (fichas, painéis): marca com atraso, sem brigar com a animação
    let pendente = null;
    const obs = new MutationObserver((muts) => {
        if (!ativo()) return;
        if (muts.every((m) => [...m.addedNodes].every((n) => n.nodeType !== 1 || n.classList?.contains('termo') || n.classList?.contains('dica-aprender') || n.classList?.contains('traducao')))) return;
        clearTimeout(pendente);
        pendente = setTimeout(() => {
            obs.disconnect();
            document.querySelectorAll('.ficha-balao, .lab-painel').forEach((el) => { marcarFormulas(el); marcarTermos(el); });
            tirarTitles(document.body);
            observar();
        }, 500);
    });
    const observar = () => document.querySelectorAll('main, body').forEach((el) => obs.observe(el, { childList: true, subtree: el.tagName === 'MAIN' }));

    /* seções dos laboratórios: recolhíveis no modo de aprendizado (abre clicando no título) */
    document.addEventListener('click', (e) => {
        if (!ativo()) return;
        const h = e.target.closest('.lab-secao > h3');
        if (h) h.parentElement.classList.toggle('aberta');
    });

    function alternar(ligar = !ativo()) {
        html.classList.toggle('aprender', ligar);
        try { localStorage.setItem(CHAVE, ligar ? '1' : '0'); } catch (e) { /* sem storage */ }
        document.querySelectorAll('.botao-aprender').forEach((b) => b.setAttribute('aria-pressed', String(ligar)));
        if (ligar) { aplicar(); observar(); } else { obs.disconnect(); desmarcar(); }
        window.dispatchEvent(new CustomEvent('artifice:aprender', { detail: { ativo: ligar } }));
    }

    document.addEventListener('click', (e) => {
        const b = e.target.closest('.botao-aprender');
        if (b) { e.preventDefault(); alternar(); if (ativo()) mostrarDica(b, cartaoTutorial(TUTORIAIS[0][1])); }
    });

    window.artificeAprender = { ativo, alternar, simplificar, traduzirFormula, glossario: G };

    const iniciar = () => {
        document.querySelectorAll('.botao-aprender').forEach((b) => b.setAttribute('aria-pressed', String(ativo())));
        if (ativo()) { aplicar(); observar(); }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
    else iniciar();
})();
