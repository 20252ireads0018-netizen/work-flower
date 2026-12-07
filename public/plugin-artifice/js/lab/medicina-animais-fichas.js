/*
 * Fichas da anatomia comparada (cão, gato, cavalo e bovino). Textos próprios, resumidos a partir dos livros-texto citados em cada ficha;
 * números (fórmulas dentária e vertebral, costelas, dígitos, compartimentos do estômago) conferidos em Dyce, Sack e Wensing;
 * König e Liebich; Getty (Sisson e Grossman); Evans e de Lahunta (Miller's Anatomy of the Dog); Frandson; Reece (Dukes).
 * Ids: "<espécie>-<peça>", com a mesma peça gerada em medicina-animais.js. Campo "especie" separa as estruturas no atlas.
 */

const REF = {
    geral: 'Dyce, Sack e Wensing, Tratado de Anatomia Veterinária; König e Liebich, Anatomia dos Animais Domésticos; Getty, Sisson e Grossman: Anatomia dos Animais Domésticos.',
    cao: 'Evans e de Lahunta, Miller\'s Anatomy of the Dog; Dyce, Sack e Wensing, Tratado de Anatomia Veterinária; König e Liebich, Anatomia dos Animais Domésticos.',
    gato: 'Dyce, Sack e Wensing, Tratado de Anatomia Veterinária; König e Liebich, Anatomia dos Animais Domésticos; Hudson e Hamilton, Atlas of Feline Anatomy for Veterinarians.',
    cavalo: 'Dyce, Sack e Wensing, Tratado de Anatomia Veterinária; Getty, Sisson e Grossman: Anatomia dos Animais Domésticos; König e Liebich; Budras, Sack e Röck, Anatomy of the Horse.',
    bovino: 'Dyce, Sack e Wensing, Tratado de Anatomia Veterinária; Budras e Habel, Bovine Anatomy; Frandson, Wilke e Fails, Anatomia e Fisiologia dos Animais de Fazenda; Reece, Dukes: Fisiologia dos Animais Domésticos.',
};

export const ESPECIES = {
    humano: { nome: 'Humano', latim: 'Homo sapiens', resumo: 'Bípede e plantígrado (apoia a planta do pé inteira). 32 dentes, coluna C7 T12 L5 S5 Co4, 12 pares de costelas, clavícula bem desenvolvida e 5 dedos em cada membro.' },
    cao: { nome: 'Cão', latim: 'Canis lupus familiaris', resumo: 'Carnívoro digitígrado (apoia os dedos). Fórmula dentária 2 × (I 3/3, C 1/1, P 4/4, M 2/3) = 42 dentes. Coluna C7 T13 L7 S3 Cd 20–23; 13 pares de costelas; clavícula vestigial; 5 dedos no membro torácico e 4 no pélvico. Estômago simples, ceco curto. Modelo: cão de porte médio (~58 cm na cernelha).' },
    gato: { nome: 'Gato', latim: 'Felis catus', resumo: 'Carnívoro estrito e digitígrado, com garras retráteis. 2 × (I 3/3, C 1/1, P 3/2, M 1/1) = 30 dentes. Coluna C7 T13 L7 S3 Cd ~20–23; 13 pares de costelas; clavícula pequena, solta no músculo. Estômago simples e intestino curto. Modelo: gato doméstico (~25 cm na cernelha).' },
    cavalo: { nome: 'Cavalo', latim: 'Equus caballus', resumo: 'Herbívoro não ruminante, fermentador do intestino grosso (ceco e cólon enormes); ungulígrado com um único dígito (III) em cada membro. Dentes: 2 × (I 3/3, C 1/1 ou 0/0, P 3–4/3, M 3/3) = 36 a 44. Coluna C7 T18 L6 S5 Cd 15–21; 18 pares de costelas; sem clavícula e sem vesícula biliar. Modelo: cavalo de sela (~1,60 m na cernelha).' },
    bovino: { nome: 'Bovino', latim: 'Bos taurus', resumo: 'Ruminante: estômago com quatro compartimentos (rúmen, retículo, omaso e abomaso). Ungulígrado com dois dígitos de apoio (III e IV). 2 × (I 0/3, C 0/1, P 3/3, M 3/3) = 32 dentes, sem incisivos superiores (pulvino dentário). Coluna C7 T13 L6 S5 Cd 18–20; 13 pares de costelas; sem clavícula. Modelo: vaca leiteira (~1,40 m na cernelha).' },
};

/* ---------------- dados por espécie ---------------- */
const D = {
    cao: {
        cranio: ['Crânio do cão', 'O formato varia muito entre raças: dolicocéfalos (focinho longo, ex.: galgo), mesaticéfalos (ex.: labrador) e braquicéfalos (focinho curto, ex.: buldogue). A órbita é aberta atrás (completada por um ligamento) e a crista sagital externa marca a origem do músculo temporal, forte nos carnívoros.',
            'Braquicéfalos sofrem da síndrome obstrutiva das vias aéreas (narinas estenóticas, palato mole longo): roncos, intolerância ao calor e ao exercício.'],
        mandibula: ['A articulação temporomandibular é uma dobradiça justa (o côndilo transversal encaixa numa fossa funda), que só abre e fecha, típica de quem corta carne. A sínfise mandibular permanece fibrosa.', 'Fraturas de mandíbula são comuns em atropelamentos; a sínfise pode se separar em quedas.'],
        dentes: ['Fórmula permanente 2 × (I 3/3, C 1/1, P 4/4, M 2/3) = 42; decídua 2 × (I 3/3, C 1/1, P 3/3) = 28. Dentes braquiodontes (coroa baixa, não crescem). O 4º pré-molar superior e o 1º molar inferior são os dentes carniceiros, que cortam como tesoura.',
            'A doença periodontal é a doença mais comum em cães adultos; o abscesso do carniceiro superior pode drenar abaixo do olho.'],
        coluna: 'C7 T13 L7 S3 Cd 20–23', costelas: '13 pares: 9 esternais (verdadeiras) e 4 asternais; a 13ª costuma ser flutuante.',
        clinicaColuna: 'A doença do disco intervertebral (hérnia) é comum em raças condrodistróficas como o dachshund, principalmente na transição toracolombar.',
        clinicaMembroT: 'Displasia do cotovelo (processo coronoide medial fragmentado, não união do processo ancôneo) em raças grandes.',
        clinicaMembroP: 'Ruptura do ligamento cruzado cranial do joelho e displasia coxofemoral são problemas ortopédicos muito frequentes; luxação de patela em raças pequenas.',
        mao: 'Carpo com 7 ossos, 5 metacarpos e 5 dedos; o dedo I ("ergô" ou esporão) não toca o chão. O cão é digitígrado: apoia as falanges e os coxins, com o carpo elevado.',
        pe: 'Tarso com 7 ossos; em geral 4 dedos de apoio (II a V); o dedo I costuma faltar ou ser um esporão. O calcâneo forma a ponta do jarrete.',
        estomago: ['Estômago simples, glandular, em forma de J, à esquerda e atrás do fígado. Muito distensível: um cão médio comporta alguns litros.', 'Dilatação-vólvulo gástrica (torção) em raças grandes de tórax profundo: emergência, o estômago gira e se enche de gás.'],
        ceco: ['Ceco curto e em saca-rolhas, ligado ao cólon ascendente; pouca fermentação, típico de carnívoros.', 'Raramente tem importância clínica; pode participar de intussuscepções ileocólicas em filhotes.'],
        colon: ['Cólon simples, em forma de ponto de interrogação: ascendente (curto, à direita), transverso e descendente (longo, à esquerda), até o reto.', 'Colite causa fezes com muco e sangue e esforço para defecar.'],
        delgado: 'Intestino delgado de cerca de 3,5 vezes o comprimento do corpo (bem mais curto que o dos herbívoros).',
        figado: 'Fígado grande, com lobos bem separados (lateral e medial esquerdos e direitos, quadrado e caudado); tem vesícula biliar.',
        pulmoes: 'Pulmões com fissuras profundas: esquerdo com lobo cranial (partes cranial e caudal) e caudal; direito com lobos cranial, médio, caudal e acessório.',
        coracao: 'Coração entre a 3ª e a 6ª costela, mais ou menos globoso; o ápice toca o esterno perto da 6ª cartilagem costal.',
        rins: 'Rins em forma de feijão, lisos e unipiramidais (uma só papila em crista); o direito é mais cranial, encostado no fígado.',
        baco: 'Baço alongado, em forma de língua, junto à curvatura maior do estômago; armazena hemácias e pode aumentar muito.',
        clinicaBaco: 'O hemangiossarcoma esplênico, comum em cães idosos de raças grandes, pode romper e causar hemorragia abdominal.',
        encefalo: 'Encéfalo girencéfalo com bulbos olfatórios grandes (o olfato do cão é muito mais sensível que o humano).',
    },
    gato: {
        cranio: ['Crânio do gato', 'Crânio arredondado, focinho curto e órbitas enormes, voltadas para a frente (visão binocular para caçar). A órbita é aberta atrás, completada por um ligamento.',
            'Gatos braquicéfalos (persa) têm mais problemas de ducto nasolacrimal e respiratórios.'],
        mandibula: ['Mandíbula curta, com grande processo coronoide para o músculo temporal; a ATM só permite abrir e fechar. A sínfise é fibrosa.', 'Separação da sínfise mandibular é lesão típica de gatos que caem de lugares altos ("síndrome do gato paraquedista").'],
        dentes: ['Fórmula permanente 2 × (I 3/3, C 1/1, P 3/2, M 1/1) = 30; decídua 26. Os carniceiros são o último pré-molar superior (P4) e o único molar inferior (M1). Dentes cortantes, sem superfícies de trituração: carnívoro estrito.',
            'Reabsorção dentária felina (lesões odontoclásticas) e gengivoestomatite são comuns e muito dolorosas.'],
        coluna: 'C7 T13 L7 S3 Cd ~20–23', costelas: '13 pares: 9 esternais e 4 asternais.',
        clinicaColuna: 'Coluna muito flexível (permite o reflexo de endireitamento na queda); lesões da cauda por tração podem afetar a bexiga e o reto.',
        clinicaMembroT: 'A clavícula pequena, solta no músculo, não se articula: pode aparecer em radiografias e ser confundida com corpo estranho.',
        clinicaMembroP: 'Tromboembolismo aórtico (em gatos com cardiomiopatia) paralisa os membros pélvicos de repente, com patas frias e dor.',
        mao: 'Carpo, 5 metacarpos e 5 dedos; garras retráteis (a falange distal se recolhe por ligamentos elásticos). Digitígrado.',
        pe: '4 dedos de apoio com garras retráteis; o dedo I falta. Digitígrado, com coxins.',
        estomago: ['Estômago simples, pequeno, adaptado a várias refeições pequenas ao longo do dia.', 'Tricobezoares (bolas de pelo) se formam pela lambedura e podem causar vômito.'],
        ceco: ['Ceco muito curto, em forma de vírgula: o gato quase não fermenta fibras.', 'Pouco relevante clinicamente.'],
        colon: ['Cólon curto e simples.', 'Megacólon idiopático causa constipação crônica grave, sobretudo em gatos de meia-idade.'],
        delgado: 'Intestino curto (cerca de 4 vezes o comprimento do corpo), de carnívoro estrito.',
        figado: 'Fígado com lobos bem separados e vesícula biliar; o gato depende de proteína e não sintetiza taurina e arginina em quantidade suficiente.',
        pulmoes: 'Pulmões lobados como os do cão (esquerdo: cranial e caudal; direito: cranial, médio, caudal e acessório).',
        coracao: 'Coração pequeno, entre a 3ª e a 6ª costela.',
        rins: 'Rins lisos, unipiramidais, relativamente grandes; veias subcapsulares visíveis na superfície (típico do gato).',
        baco: 'Baço estreito, junto à curvatura maior do estômago.',
        clinicaBaco: 'A doença renal crônica (rins) e a lipidose hepática (fígado) são as doenças viscerais mais típicas de gatos idosos e obesos.',
        encefalo: 'Encéfalo girencéfalo; cerebelo bem desenvolvido (equilíbrio e coordenação finos).',
    },
    cavalo: {
        cranio: ['Crânio do cavalo', 'Face muito longa (cerca de 2/3 do crânio) para abrigar os dentes da bochecha, grandes e de coroa alta. A órbita é fechada por uma barra óssea (processo zigomático do frontal); a crista facial marca a origem do masseter. Seios paranasais amplos.',
            'Sinusite secundária a infecção das raízes dos dentes da bochecha superiores dá secreção nasal de um lado só.'],
        mandibula: ['Mandíbula longa, com ramo alto e ângulo grande (masseter potente para triturar); sínfise fundida no adulto. O espaço entre incisivos e dentes da bochecha (diastema, ou "barras") é onde fica a embocadura.', 'Pontas de esmalte nos molares ferem a bochecha e a língua: o "groseamento" (lixar os dentes) é rotina.'],
        dentes: ['2 × (I 3/3, C 1/1, P 3–4/3, M 3/3) = 40 a 44 no macho; as éguas geralmente não têm caninos (36 a 40). O P1 é o "dente de lobo", pequeno e inconstante. Dentes hipsodontes: coroa de reserva enorme que erupciona aos poucos ao longo da vida, compensando o desgaste.',
            'A idade é estimada pelos incisivos: troca dos decíduos, desaparecimento dos "copos" (infundíbulos), forma da superfície e o sulco de Galvayne no canino superior.'],
        coluna: 'C7 T18 L6 S5 Cd 15–21', costelas: '18 pares: 8 esternais e 10 asternais (formam o arco costal).',
        clinicaColuna: 'A cernelha alta é formada pelos processos espinhosos de T3 a T8; a "síndrome do beijo" (processos espinhosos que se tocam) causa dor nas costas em cavalos de sela.',
        clinicaMembroT: 'O membro torácico suporta cerca de 60% do peso. Sem clavícula: o membro se prende ao tronco só por músculos (sinsarcose).',
        clinicaMembroP: 'Aparato de sustentação: a patela "trava" no fêmur para o cavalo dormir em pé; a fixação dorsal da patela é um distúrbio desse mecanismo.',
        mao: 'Carpo ("joelho" do cavalo), metacarpo III (canela) com II e IV reduzidos ("ossos rudimentares", splints) e um único dígito (III): falanges proximal, média e distal, dentro do casco. Ungulígrado: apoia só a ponta do dígito.',
        pe: 'Tarso ("jarrete"), metatarso III e dígito único como no membro torácico. O calcâneo forma a ponta do jarrete.',
        estomago: ['Estômago simples e pequeno para o tamanho do animal (cerca de 8–15 L), com uma região aglandular separada da glandular pela margem pregueada. O cárdia é muito forte: o cavalo praticamente não vomita.', 'Úlceras gástricas na região aglandular são muito comuns em cavalos de corrida e estabulados.'],
        ceco: ['Ceco enorme, em forma de vírgula (cerca de 1 m e 25–35 L), do flanco direito até o assoalho do abdome: câmara de fermentação de fibras por micro-organismos, após o intestino delgado.', 'Compactação e timpanismo do ceco são causas de cólica.'],
        colon: ['Cólon maior (ascendente) em ferradura dupla, com flexuras esternal, diafragmática e pélvica, e grande capacidade; depois vêm o transverso curto e o cólon menor (descendente), que forma as bolotas de fezes.', 'A flexura pélvica, onde o cólon se estreita, é o ponto mais comum de compactação; o deslocamento ou torção do cólon maior é cólica cirúrgica.'],
        delgado: 'Intestino delgado de cerca de 20–25 m, suspenso por um mesentério longo (o que permite torções).',
        figado: 'Fígado sem vesícula biliar (a bile é liberada continuamente no duodeno), coerente com a alimentação contínua do herbívoro.',
        pulmoes: 'Pulmões longos e pouco lobados, que se estendem para trás até a 16ª–17ª costela pelo dorso, porque o diafragma é muito oblíquo.',
        coracao: 'Coração grande (cerca de 0,7–1% do peso corporal), entre a 3ª e a 6ª costela.',
        rins: 'Rim direito em forma de coração e esquerdo em forma de feijão, lisos; o direito fica sob as últimas costelas.',
        baco: 'Baço grande, em foice, no lado esquerdo do abdome; reservatório de hemácias liberadas no exercício.',
        clinicaBaco: 'No encarceramento nefroesplênico o cólon maior fica preso no ligamento entre o baço e o rim esquerdo (cólica).',
        encefalo: 'Encéfalo girencéfalo, pequeno para o tamanho do corpo; bulbos olfatórios grandes.',
    },
    bovino: {
        cranio: ['Crânio do bovino', 'O osso frontal é enorme e forma toda a fronte e a nuca (a nuca é a crista entre os chifres). Os processos cornuais do frontal são o núcleo ósseo dos chifres, ocos por dentro (continuação do seio frontal). Órbita fechada por barra óssea.',
            'Na descorna do adulto o seio frontal fica aberto e pode infeccionar (sinusite); por isso se prefere a mochação no bezerro, antes de o broto do chifre se fixar ao crânio.'],
        mandibula: ['Mandíbula longa e estreita na frente; a ATM é plana e permite grandes movimentos laterais da mastigação e da ruminação. A sínfise mandibular continua fibrosa no adulto (os incisivos ficam um pouco móveis).', 'A actinomicose ("mandíbula grossa") é uma osteomielite crônica da mandíbula.'],
        dentes: ['2 × (I 0/3, C 0/1, P 3/3, M 3/3) = 32. Não há incisivos nem caninos superiores: no lugar, o pulvino dentário (almofada cornificada) contra o qual os incisivos inferiores pressionam o capim. O canino inferior tem forma de incisivo (4 "pinças" de cada lado). Dentes da bochecha selenodontes (cristas em meia-lua) e hipsodontes.',
            'A idade é estimada pela erupção dos incisivos permanentes: pinças por volta de 2 anos, primeiros médios ~2,5, segundos médios ~3, cantos ~3,5–4 anos.'],
        coluna: 'C7 T13 L6 S5 Cd 18–20', costelas: '13 pares: 8 esternais e 5 asternais; costelas largas e chatas.',
        clinicaColuna: 'Os processos transversos das vértebras lombares são longos e horizontais, palpáveis no flanco: referência para anestesia paravertebral na cirurgia do flanco.',
        clinicaMembroT: 'Sem clavícula: o membro torácico se prende ao tronco por músculos. O peso fica distribuído entre os dois dígitos.',
        clinicaMembroP: 'Doenças digitais (dermatite digital, úlcera de sola) causam a maior parte das claudicações em vacas leiteiras, geralmente no dígito lateral do membro pélvico.',
        mao: 'Carpo com 6 ossos; metacarpo III e IV fundidos (osso do canhão), com um sulco que marca a fusão; dois dígitos de apoio (III e IV), cada um com três falanges dentro da sua úngula, e dois dígitos acessórios (II e V) reduzidos, sem contato com os ossos.',
        pe: 'Tarso, metatarso III+IV fundido e dois dígitos de apoio como no membro torácico; o calcâneo forma a ponta do jarrete.',
        delgado: 'Intestino delgado de cerca de 40 m, quase todo no lado direito do abdome, empurrado pelo rúmen.',
        ceco: ['Ceco cilíndrico, de ponta cega voltada para a pelve, no lado direito; fermentação secundária (a principal já ocorreu no rúmen).', 'Dilatação e torção do ceco aparecem em vacas leiteiras de alta produção.'],
        colon: ['Cólon ascendente enrolado num disco (alça espiral), com voltas centrípetas até o centro e centrífugas de volta, no mesentério do lado direito; depois transverso e descendente.', 'A espiral do cólon é característica dos ruminantes (e do porco, em forma de cone).'],
        figado: 'Fígado todo no lado direito (deslocado pelo rúmen), com vesícula biliar e lobação pouco marcada.',
        pulmoes: 'Pulmões bem lobados e com lóbulos separados por septos (lobulação visível na superfície). O lobo cranial direito recebe um brônquio próprio, o brônquio traqueal, que sai direto da traqueia.',
        coracao: 'Coração entre a 3ª e a 6ª costela, logo à frente do retículo (separados apenas pelo diafragma); tem dois pequenos ossos no esqueleto cardíaco (ossos do coração).',
        rins: 'Rins lobulados externamente (cerca de 20 lobos), sem pelve renal: os cálices desembocam direto no ureter. O esquerdo fica pendurado e é empurrado para a direita pelo rúmen.',
        baco: 'Baço oval e achatado, preso à face esquerda do rúmen.',
        clinicaBaco: 'Pode ser atingido por abscessos que se estendem do retículo (reticuloperitonite traumática).',
        encefalo: 'Encéfalo girencéfalo; o forame magno e os côndilos ficam abaixo da nuca larga, formada pelo frontal.',
    },
};

const COR_OSSO = '#e9e4d4';
const COR = { encefalo: '#e9a3b5', coracao: '#bf3340', pulmoes: '#f4a7b6', figado: '#8e3b2e', rins: '#a8475a', baco: '#7a2e4a', 'intestino-delgado': '#e6b08a', ceco: '#b98a63', colon: '#c49468',
    estomago: '#d89276', rumen: '#c98a63', reticulo: '#e0a487', omaso: '#b4704f', abomaso: '#d68a78', dentes: '#f6f1e4', pele: '#e8b49a' };

const E = [];
const REG_OSSO = (lista) => ({ rotulo: 'Região do corpo', aceitos: lista });
const FUNC = (lista) => ({ rotulo: 'Função principal', aceitos: lista });
for (const [sp, info] of Object.entries(ESPECIES)) {
    if (sp === 'humano') continue;
    const d = D[sp], ref = REF[sp], N = info.nome.toLowerCase();
    const de = { cao: 'do cão', gato: 'do gato', cavalo: 'do cavalo', bovino: 'do bovino' }[sp];
    const add = (id, o) => E.push({ especie: sp, ref, ...o, id: `${sp}-${id}`, pai: o.pai ? `${sp}-${o.pai}` : undefined,
        pre: o.pre ? { pergunta: `Que estrutura ${de} é esta?`, ...o.pre, sin: [...(o.pre.sin || []), `${o.nome.split(' (')[0].replace(' ' + de, '')}`] } : undefined });
    const osso = { sistema: 'esqueletico', camada: 'esqueleto', cor: COR_OSSO };
    const org = (s) => ({ sistema: s, camada: 'orgaos' });

    add('pele', { sistema: 'tegumentar', camada: 'pele', nome: `Pele e silhueta ${de}`, latim: 'Integumentum commune',
        local: 'Reveste o corpo; aqui aparece translúcida para mostrar a forma do animal.',
        funcao: sp === 'cavalo' || sp === 'bovino' ? 'Proteção, termorregulação (o cavalo sua muito; o bovino sua menos e perde calor pela respiração) e, nos dígitos, o casco/úngula: tegumento queratinizado que suporta o peso.' : 'Proteção, termorregulação e pelagem. Cães e gatos quase não suam pela pele: perdem calor ofegando (cão) e pelas glândulas dos coxins.',
        relacoes: sp === 'cavalo' ? 'O casco cobre a falange distal e é preso a ela pelas lâminas dérmicas e epidérmicas.' : sp === 'bovino' ? 'Cada dígito de apoio tem sua úngula; os dígitos acessórios têm pequenas úngulas (as "unhas" atrás do boleto).' : 'Os coxins (digitais, metacarpiano/metatarsiano e cárpico) são pele espessa com gordura, que amortece o apoio.',
        clinica: sp === 'cavalo' ? 'Laminite: inflamação das lâminas do casco; a falange distal pode rodar e afundar dentro do casco.' : sp === 'bovino' ? 'Doenças das úngulas (dermatite digital, úlcera de sola) são a principal causa de claudicação em gado leiteiro.' : 'A dermatite atópica e as otites são queixas dermatológicas muito frequentes.' });

    // cabeça
    add('cranio', { ...osso, nome: d.cranio[0], latim: 'Cranium', local: 'Cabeça: neurocrânio (caixa do encéfalo) e face (focinho).', funcao: d.cranio[1],
        relacoes: 'Articula-se com o atlas pelos côndilos occipitais e com a mandíbula pela articulação temporomandibular. Comparação: no humano a face é pequena e fica sob a caixa craniana; nos quadrúpedes a face se projeta para a frente e o forame magno fica atrás, não embaixo.',
        clinica: d.cranio[2], pre: { sin: ['crânio', 'cabeça óssea', 'caveira'], campos: [REG_OSSO(['cabeça', 'crânio', 'face'])] } });
    add('mandibula', { ...osso, nome: `Mandíbula ${de}`, latim: 'Mandibula', local: 'Parte inferior da face; dois ramos unidos à frente pela sínfise.', funcao: d.mandibula[0],
        relacoes: 'Recebe os músculos masseter, temporal e pterigóideos; sustenta os dentes inferiores.', clinica: d.mandibula[1], pre: { sin: ['mandíbula', 'maxilar inferior', 'queixada'], campos: [REG_OSSO(['cabeça', 'face', 'boca'])] } });
    add('dentes', { sistema: 'digestorio', camada: 'esqueleto', cor: COR.dentes, par: true, nome: `Dentes ${de}`, latim: 'Dentes', local: 'Arcadas superior e inferior.', funcao: d.dentes[0],
        relacoes: 'Comparação com o humano: 2 × (I 2/2, C 1/1, P 2/2, M 3/3) = 32, dentes braquiodontes e bunodontes (cúspides arredondadas), de onívoro. Representação simplificada: o número e a posição dos dentes seguem a fórmula da espécie; as formas são esquemáticas.',
        clinica: d.dentes[1], pre: { sin: ['dentes', 'dentição', 'arcada dentária'], campos: [{ rotulo: 'Fórmula dentária: quantos dentes no total?', aceitos: [String({ cao: 42, gato: 30, cavalo: '40', bovino: 32 }[sp]), ...(sp === 'cavalo' ? ['36', '38', '42', '44', '40 a 44', '36 a 44'] : [])] }] } });
    add('encefalo', { ...org('nervoso'), cor: COR.encefalo, nome: `Encéfalo ${de}`, latim: 'Encephalon', local: 'Cavidade craniana.', funcao: d.encefalo,
        relacoes: 'Comparação: nos quadrúpedes o eixo do encéfalo continua o da medula (horizontal); no humano bípede há uma flexão de quase 90° entre tronco encefálico e cérebro.',
        clinica: 'Lesões do cerebelo causam ataxia e tremores de intenção; nos filhotes de gato, o vírus da panleucopenia na gestação pode causar hipoplasia cerebelar.', pre: { sin: ['encéfalo', 'cérebro'], campos: [FUNC(['controle', 'controlar o corpo', 'sistema nervoso central', 'comando', 'coordenação', 'integração'])] } });

    // coluna e tórax
    add('coluna', { ...osso, nome: `Coluna vertebral ${de}`, latim: 'Columna vertebralis', local: 'Eixo do corpo, do crânio à ponta da cauda, quase horizontal.',
        funcao: `Fórmula vertebral: ${d.coluna}. Nos quadrúpedes a coluna funciona como uma ponte entre os membros torácicos e pélvicos, sustentando as vísceras penduradas embaixo.`,
        relacoes: 'Todos os mamíferos (inclusive a girafa) têm 7 vértebras cervicais; o que varia entre as espécies são as torácicas (que acompanham o número de costelas), as lombares, as sacrais fundidas e as caudais.',
        clinica: d.clinicaColuna });
    for (const [id, nome, lat, reg, txt] of [
        ['vert-cervicais', 'Vértebras cervicais', 'Vertebrae cervicales', ['pescoço', 'cervical'], 'Sete, como em quase todo mamífero; o atlas (C1) tem asas largas palpáveis atrás da mandíbula e o áxis (C2) um processo espinhoso alto em forma de crista.'],
        ['vert-toracicas', 'Vértebras torácicas', 'Vertebrae thoracicae', ['tórax', 'dorso', 'costas', 'torácica'], `${d.coluna.split(' ')[1].slice(1)} vértebras, uma para cada par de costelas. Os processos espinhosos das primeiras formam a cernelha (ponto mais alto do dorso, onde se mede a altura do animal).`],
        ['vert-lombares', 'Vértebras lombares', 'Vertebrae lumbales', ['lombo', 'lombar', 'região lombar'], `${d.coluna.split(' ')[2].slice(1)} vértebras com processos transversos longos, que sustentam a musculatura do lombo.`],
        ['sacro', 'Sacro', 'Os sacrum', ['garupa', 'pelve', 'sacral', 'quadril'], `${d.coluna.split(' ')[3].slice(1)} vértebras fundidas, articuladas com o ílio (articulação sacroilíaca), que transmitem o impulso dos membros pélvicos ao tronco.`],
        ['vert-caudais', 'Vértebras caudais (cauda)', 'Vertebrae caudales', ['cauda', 'rabo', 'caudal'], `${d.coluna.split(' ').slice(4).join(' ').slice(2)} vértebras, cada vez mais simples (só o corpo nas últimas). No humano a cauda se reduz ao cóccix (3–5 peças).`],
    ]) add(id, { ...osso, pai: 'coluna', nome: `${nome} ${de}`, latim: lat, local: 'Coluna vertebral.', funcao: txt, relacoes: 'Discos intervertebrais entre os corpos; canal vertebral com a medula espinhal.', clinica: d.clinicaColuna,
        pre: { sin: [nome.toLowerCase(), nome.split(' (')[0].toLowerCase()], campos: [REG_OSSO(reg)] } });
    add('costelas', { ...osso, par: true, nome: `Costelas ${de}`, latim: 'Costae', local: 'Parede do tórax, do dorso ao esterno.', funcao: d.costelas,
        relacoes: 'Comparação: o humano tem 12 pares e um tórax achatado de frente para trás; nos quadrúpedes o tórax é achatado dos lados (mais alto que largo), com o esterno embaixo.',
        clinica: 'As cartilagens das costelas asternais formam o arco costal, referência para palpar o fígado e o estômago e para fazer toracocentese.', pre: { sin: ['costelas', 'costela', 'gradil costal'], campos: [REG_OSSO(['tórax', 'peito', 'caixa torácica', 'costado'])] } });
    add('esterno', { ...osso, nome: `Esterno ${de}`, latim: 'Sternum', local: 'Assoalho do tórax, entre os membros torácicos.', funcao: `Formado por esternébras unidas por cartilagem${sp === 'cavalo' || sp === 'bovino' ? '' : ' (8 no cão e no gato)'}; recebe as cartilagens das costelas esternais e termina na cartilagem xifoide.`,
        relacoes: sp === 'cavalo' ? 'No cavalo o esterno tem uma quilha (cartilagem) ventral, como uma proa.' : 'Fica entre os cotovelos quando o animal está de pé.', clinica: 'A medula óssea do esterno pode ser puncionada para exame em animais grandes.',
        pre: { sin: ['esterno', 'esternébras'], campos: [REG_OSSO(['tórax', 'peito'])] } });

    // membros
    add('membro-toracico', { ...osso, par: true, nome: `Membro torácico ${de}`, latim: 'Membrum thoracicum', local: 'Membro anterior.', funcao: `Sustenta a parte da frente do corpo e amortece o impacto. ${d.clinicaMembroT}`,
        relacoes: 'Equivalências com o humano: escápula, úmero, rádio e ulna, carpo (o "joelho" do cavalo é o punho), metacarpo e falanges (o casco e as unhas correspondem às unhas humanas).', clinica: d.clinicaMembroT });
    add('escapula', { ...osso, par: true, pai: 'membro-toracico', nome: `Escápula ${de}`, latim: 'Scapula', local: 'Na parede lateral do tórax, inclinada para a frente.', funcao: 'Liga o membro ao tronco só por músculos (não há articulação óssea com o tronco); a espinha da escápula divide as fossas supra e infraespinhal.',
        relacoes: sp === 'gato' ? 'O gato tem clavícula pequena, solta nos músculos.' : 'Não há clavícula (ou ela é vestigial): isso alonga a passada.', clinica: 'Fraturas de escápula são raras, pela proteção muscular.', pre: { sin: ['escápula', 'omoplata', 'paleta'], campos: [REG_OSSO(['membro torácico', 'ombro', 'membro anterior', 'paleta'])] } });
    add('umero', { ...osso, par: true, pai: 'membro-toracico', nome: `Úmero ${de}`, latim: 'Humerus', local: 'Braço: do ombro ao cotovelo, inclinado para trás.', funcao: 'Osso do braço; o tubérculo maior é palpável no ponto do ombro.', relacoes: 'Articula-se com a escápula (ombro) e com rádio e ulna (cotovelo).',
        clinica: sp === 'cao' ? 'Fraturas de côndilo umeral em cães jovens, especialmente spaniels.' : 'Fraturas de úmero lesam com frequência o nervo radial (o animal não consegue estender o cotovelo).', pre: { sin: ['úmero', 'umero'], campos: [REG_OSSO(['membro torácico', 'braço', 'membro anterior'])] } });
    add('radio-ulna', { ...osso, par: true, pai: 'membro-toracico', nome: `Rádio e ulna ${de}`, latim: 'Radius et ulna', local: 'Antebraço, do cotovelo ao carpo.',
        funcao: sp === 'cavalo' || sp === 'bovino' ? 'O rádio suporta o peso; a ulna é reduzida e fundida ao rádio, restando o olécrano (ponta do cotovelo). Sem rotação do antebraço.' : 'Rádio e ulna separados, com pouca rotação (supinação limitada, maior no gato, que usa as patas para manipular presas).',
        relacoes: 'O olécrano é a alavanca do tríceps (extensão do cotovelo).', clinica: sp === 'cao' ? 'Fraturas distais de rádio e ulna são comuns em raças miniatura (pulos do colo).' : 'O olécrano é ponto de apoio de fraturas por coice ou queda.',
        pre: { sin: ['rádio e ulna', 'rádio', 'ulna', 'antebraço'], campos: [REG_OSSO(['membro torácico', 'antebraço', 'membro anterior'])] } });
    add('mao', { ...osso, par: true, pai: 'membro-toracico', nome: `Mão (carpo, metacarpo e dedos) ${de}`, latim: 'Manus (carpus, metacarpus, digiti)', local: 'Extremidade do membro torácico.', funcao: d.mao,
        relacoes: 'Comparação: o humano é plantígrado e tem 5 dedos com polegar oponível; cão e gato são digitígrados; cavalo e bovino são ungulígrados (apoiam só a ponta do dígito, dentro do casco/úngula).', clinica: d.clinicaMembroT,
        pre: { sin: ['mão', 'pata', 'carpo', 'metacarpo', 'dedos', 'autopódio', 'pata dianteira'], campos: [REG_OSSO(['membro torácico', 'pata', 'membro anterior', 'extremidade'])] } });
    add('membro-pelvico', { ...osso, par: true, nome: `Membro pélvico ${de}`, latim: 'Membrum pelvinum', local: 'Membro posterior.', funcao: 'Principal propulsor da locomoção; preso ao tronco pela articulação sacroilíaca (ligação óssea, ao contrário do membro torácico).',
        relacoes: 'Equivalências: pelve, fêmur, patela, tíbia e fíbula, tarso (o jarrete é o tornozelo; a ponta do jarrete é o calcanhar), metatarso e falanges.', clinica: d.clinicaMembroP });
    add('pelve', { ...osso, par: true, pai: 'membro-pelvico', nome: `Pelve (osso coxal) ${de}`, latim: 'Os coxae (ilium, ischium, pubis)', local: 'Garupa: ílio, ísquio e púbis, fundidos no acetábulo.', funcao: 'Liga o membro pélvico ao sacro e envolve o canal pélvico (passagem do feto no parto).',
        relacoes: sp === 'bovino' ? 'A tuberosidade coxal ("ponta da anca") e o túber isquiático ("ponta do ísquio") são bem salientes na vaca.' : 'Túber coxal e túber isquiático são referências palpáveis.', clinica: sp === 'bovino' ? 'Distocia por desproporção feto-pélvica é comum em novilhas; a pelve bovina é estreita e alta.' : d.clinicaMembroP,
        pre: { sin: ['pelve', 'bacia', 'osso coxal', 'quadril', 'ílio', 'ísquio'], campos: [REG_OSSO(['membro pélvico', 'garupa', 'quadril', 'pelve', 'bacia'])] } });
    add('femur', { ...osso, par: true, pai: 'membro-pelvico', nome: `Fêmur e patela ${de}`, latim: 'Femur; patella', local: 'Coxa: do quadril ao joelho, inclinado para a frente.', funcao: 'Osso da coxa; o trocanter maior recebe os glúteos. A patela desliza na tróclea do fêmur.',
        relacoes: sp === 'cavalo' ? 'A tróclea medial alta permite o travamento da patela (aparato de sustentação).' : 'O joelho (articulação femorotibial e femoropatelar) tem ligamentos cruzados e meniscos como no humano.', clinica: d.clinicaMembroP,
        pre: { sin: ['fêmur', 'femur', 'patela', 'rótula'], campos: [REG_OSSO(['membro pélvico', 'coxa', 'membro posterior'])] } });
    add('tibia-fibula', { ...osso, par: true, pai: 'membro-pelvico', nome: `Tíbia e fíbula ${de}`, latim: 'Tibia et fibula', local: 'Perna: do joelho ao jarrete.',
        funcao: sp === 'cavalo' || sp === 'bovino' ? 'A tíbia suporta o peso; a fíbula é muito reduzida (no bovino resta só a cabeça e o maléolo lateral).' : 'Tíbia forte e fíbula fina, completa, ao lado.',
        relacoes: 'Articula-se com o fêmur (joelho) e com o tarso (jarrete).', clinica: 'A crista da tíbia recebe o ligamento patelar; cirurgias de ruptura de ligamento cruzado em cães (TPLO, TTA) cortam e reposicionam a tíbia.',
        pre: { sin: ['tíbia', 'tibia', 'fíbula', 'perna'], campos: [REG_OSSO(['membro pélvico', 'perna', 'membro posterior'])] } });
    add('pe', { ...osso, par: true, pai: 'membro-pelvico', nome: `Pé (tarso, metatarso e dedos) ${de}`, latim: 'Pes (tarsus, metatarsus, digiti)', local: 'Extremidade do membro pélvico; o jarrete é o tarso.', funcao: d.pe,
        relacoes: 'O tendão calcâneo comum (equivalente ao tendão de Aquiles) se prende na ponta do calcâneo.', clinica: sp === 'cavalo' ? 'Esparavão: artrose das articulações distais do tarso, causa frequente de claudicação.' : d.clinicaMembroP,
        pre: { sin: ['pé', 'pata traseira', 'tarso', 'jarrete', 'metatarso', 'dedos', 'autopódio'], campos: [REG_OSSO(['membro pélvico', 'pata', 'membro posterior', 'jarrete'])] } });

    // vísceras
    add('coracao', { ...org('circulatorio'), cor: COR.coracao, nome: `Coração ${de}`, latim: 'Cor', local: 'Mediastino, no terço ventral do tórax, entre os cotovelos.', funcao: d.coracao,
        relacoes: 'Comparação: no humano o coração se apoia no diafragma e aponta para a esquerda; nos quadrúpedes fica "pendurado" com o ápice voltado para o esterno. As quatro câmaras e as valvas são as mesmas.',
        clinica: sp === 'gato' ? 'A cardiomiopatia hipertrófica é a doença cardíaca mais comum em gatos.' : sp === 'cao' ? 'Doença degenerativa da valva mitral em raças pequenas e cardiomiopatia dilatada em raças grandes.' : sp === 'bovino' ? 'Na reticuloperitonite traumática o arame engolido pode atravessar o diafragma e causar pericardite traumática.' : 'Sopros e arritmias (fibrilação atrial) reduzem o desempenho de cavalos atletas.',
        pre: { sin: ['coração'], campos: [FUNC(['bombear o sangue', 'bombear sangue', 'circulação', 'bombear', 'bomba'])] } });
    add('pulmoes', { ...org('respiratorio'), cor: COR.pulmoes, par: true, nome: `Pulmões ${de}`, latim: 'Pulmones', local: 'Cavidade torácica, dos dois lados do mediastino, até o diafragma.', funcao: d.pulmoes,
        relacoes: 'O diafragma dos quadrúpedes é muito oblíquo: sobe para a frente e deixa os pulmões avançarem pelo dorso até as últimas costelas.',
        clinica: sp === 'cavalo' ? 'Asma equina (obstrução recorrente das vias aéreas) por poeira do feno; hemorragia pulmonar induzida por exercício em corredores.' : sp === 'bovino' ? 'Pneumonias (doença respiratória bovina) atingem primeiro os lobos craniais ventrais; a lobulação limita a ventilação colateral.' : 'Edema pulmonar cardiogênico e pneumonias; a ausculta compara os campos pulmonares dos dois lados.',
        pre: { sin: ['pulmões', 'pulmão'], campos: [FUNC(['trocas gasosas', 'respiração', 'hematose', 'oxigenar o sangue', 'respirar'])] } });
    add('figado', { ...org('digestorio'), cor: COR.figado, nome: `Fígado ${de}`, latim: 'Hepar', local: 'Logo atrás do diafragma, na parte cranial do abdome.', funcao: d.figado,
        relacoes: 'Recebe o sangue da veia porta (vindo do estômago, intestinos e baço) e produz a bile, que vai ao duodeno.', clinica: sp === 'gato' ? 'Lipidose hepática em gatos obesos que param de comer.' : sp === 'bovino' ? 'Abscessos hepáticos em bovinos confinados (acidose ruminal) e fasciolose (verme do fígado).' : sp === 'cavalo' ? 'Plantas tóxicas (ex.: Senecio) causam insuficiência hepática crônica.' : 'Desvio portossistêmico congênito em raças pequenas: o sangue do intestino não passa pelo fígado.',
        pre: { sin: ['fígado'], campos: [FUNC(['produzir bile', 'metabolismo', 'desintoxicação', 'bile', 'metabolizar', 'armazenar glicogênio'])] } });
    add('rins', { ...org('urinario'), cor: COR.rins, par: true, nome: `Rins ${de}`, latim: 'Renes', local: 'Teto do abdome, ventrais às primeiras vértebras lombares (retroperitoneais).', funcao: d.rins,
        relacoes: 'Comparação: os rins humanos são multipiramidais (8–18 pirâmides) mas lisos por fora; o bovino tem rins lobulados por fora; cão, gato e cavalo têm rins de papila única (crista renal).',
        clinica: sp === 'gato' ? 'Doença renal crônica: muito comum em gatos idosos (sede e urina abundante, perda de peso).' : sp === 'bovino' ? 'A palpação retal alcança o rim esquerdo pendente.' : 'Insuficiência renal aguda por anti-inflamatórios e plantas tóxicas (lírios para gatos, uvas para cães).',
        pre: { sin: ['rins', 'rim'], campos: [FUNC(['filtrar o sangue', 'produzir urina', 'formar urina', 'filtração', 'excreção'])] } });
    add('baco', { ...org('linfatico'), cor: COR.baco, nome: `Baço ${de}`, latim: 'Lien (splen)', local: 'Lado esquerdo do abdome, junto ao estômago (no bovino, preso ao rúmen).', funcao: d.baco,
        relacoes: 'Recebe a artéria esplênica e drena para a veia porta.', clinica: d.clinicaBaco, pre: { sin: ['baço'], campos: [FUNC(['filtrar o sangue', 'defesa', 'imunidade', 'reservatório de sangue', 'destruir hemácias velhas'])] } });

    add('intestinos', { ...org('digestorio'), nome: `Intestinos ${de}`, latim: 'Intestinum', local: 'Cavidade abdominal.', funcao: d.delgado,
        relacoes: 'Regra geral: quanto mais fibra na dieta, mais longo o intestino e maior a câmara de fermentação (rúmen nos ruminantes, ceco e cólon no cavalo).', clinica: 'Corpos estranhos (brinquedos, linhas, sacos plásticos) causam obstrução intestinal, principalmente em cães e gatos jovens.' });
    add('intestino-delgado', { ...org('digestorio'), cor: COR['intestino-delgado'], pai: 'intestinos', nome: `Intestino delgado ${de}`, latim: 'Intestinum tenue (duodenum, jejunum, ileum)', local: 'Massa de alças no abdome, presa pelo mesentério.', funcao: `${d.delgado} Digestão química e absorção de nutrientes.`,
        relacoes: 'Duodeno (recebe bile e suco pancreático), jejuno (a maior parte) e íleo, que desemboca no ceco/cólon.', clinica: sp === 'cavalo' ? 'Torções e encarceramentos do jejuno são cólicas de tratamento cirúrgico.' : sp === 'gato' ? 'Corpos estranhos lineares (linhas, fitas) franzem o intestino como um acordeão.' : 'Obstrução e intussuscepção causam vômitos e dor abdominal.',
        pre: { sin: ['intestino delgado', 'delgado', 'jejuno', 'alças intestinais'], campos: [FUNC(['absorção de nutrientes', 'absorver nutrientes', 'digestão', 'absorção'])] } });
    add('ceco', { ...org('digestorio'), cor: COR.ceco, pai: 'intestinos', nome: `Ceco ${de}`, latim: 'Caecum', local: 'Início do intestino grosso, no lado direito do abdome.', funcao: d.ceco[0],
        relacoes: 'O íleo desemboca na junção com o cólon (no cavalo, no próprio ceco).', clinica: d.ceco[1], pre: { sin: ['ceco', 'cécum'], campos: [FUNC(['fermentação', 'fermentar fibras', 'digestão de fibras', 'absorção de água'])] } });
    add('colon', { ...org('digestorio'), cor: COR.colon, pai: 'intestinos', nome: `Cólon ${de}`, latim: 'Colon', local: 'Intestino grosso, entre o ceco e o reto.', funcao: d.colon[0],
        relacoes: 'Absorve água e eletrólitos e forma as fezes; nos herbívoros também fermenta fibras.', clinica: d.colon[1], pre: { sin: ['cólon', 'colon', 'intestino grosso'], campos: [FUNC(['absorver água', 'absorção de água', 'formar fezes', 'fermentação'])] } });

    if (sp === 'bovino') {
        add('estomago', { ...org('digestorio'), nome: 'Estômago dos ruminantes (4 compartimentos)', latim: 'Gaster ruminantium', local: 'Ocupa quase toda a metade esquerda do abdome e parte da direita.',
            funcao: 'Três pré-estômagos aglandulares (rúmen, retículo e omaso), onde micro-organismos fermentam a celulose e produzem ácidos graxos voláteis (a principal fonte de energia da vaca), e o abomaso, o estômago glandular verdadeiro. No bezerro lactente, a goteira esofágica leva o leite direto ao abomaso.',
            relacoes: 'Ruminação: o alimento fermentado volta à boca para ser mastigado de novo (cerca de 8 h por dia). Comparação: humano, cão, gato e cavalo têm estômago simples.',
            clinica: 'Timpanismo (gás preso no rúmen), acidose ruminal por excesso de grãos e deslocamento do abomaso são doenças típicas do gado leiteiro.' });
        add('rumen', { ...org('digestorio'), cor: COR.rumen, pai: 'estomago', nome: 'Rúmen (pança)', latim: 'Rumen', local: 'Metade esquerda do abdome, do diafragma à pelve; sacos dorsal e ventral separados por pilares.',
            funcao: 'Grande câmara de fermentação (cerca de 100–150 L numa vaca adulta, perto de 80% do volume do estômago). Bactérias, protozoários e fungos digerem a celulose; papilas na mucosa absorvem os ácidos graxos voláteis.',
            relacoes: 'Encosta na parede esquerda do abdome; comunica-se amplamente com o retículo (retículo-rúmen).', clinica: 'No flanco esquerdo se ausculta o movimento do rúmen (1–2 contrações por minuto) e se faz a punção (trocarte) no timpanismo grave.',
            pre: { sin: ['rúmen', 'rumen', 'pança', 'bandulho'], campos: [FUNC(['fermentação', 'fermentar', 'digestão da celulose', 'fermentar fibras', 'fermentação microbiana'])] } });
        add('reticulo', { ...org('digestorio'), cor: COR.reticulo, pai: 'estomago', nome: 'Retículo (barrete)', latim: 'Reticulum', local: 'Parte mais cranial do estômago, encostado no diafragma, logo atrás do coração.',
            funcao: 'Mucosa em favos de mel; separa partículas pequenas (que seguem para o omaso) das grandes (que voltam para a boca na ruminação).',
            relacoes: 'Separado do coração apenas pelo diafragma, à altura da 6ª–8ª costela.', clinica: 'Reticuloperitonite traumática ("doença do arame"): objetos metálicos engolidos se acumulam no retículo e o perfuram, podendo atingir o pericárdio. Prevenção com ímã no retículo.',
            pre: { sin: ['retículo', 'reticulo', 'barrete', 'favo de mel'], campos: [FUNC(['separar partículas', 'fermentação', 'ruminação', 'selecionar partículas'])] } });
        add('omaso', { ...org('digestorio'), cor: COR.omaso, pai: 'estomago', nome: 'Omaso (folhoso)', latim: 'Omasum', local: 'Lado direito, entre o retículo e o abomaso, por dentro das costelas 7–11.',
            funcao: 'Cheio de lâminas (as "folhas") que espremem o conteúdo e absorvem água, ácidos graxos voláteis e minerais antes de o alimento chegar ao abomaso.',
            relacoes: 'Liga-se ao retículo pelo orifício retículo-omasal e ao abomaso pelo omaso-abomasal.', clinica: 'Compactação do omaso pode ocorrer com alimento muito fibroso e pouca água.',
            pre: { sin: ['omaso', 'folhoso', 'livro', 'folho'], campos: [FUNC(['absorver água', 'absorção de água', 'filtrar', 'espremer o alimento'])] } });
        add('abomaso', { ...org('digestorio'), cor: COR.abomaso, pai: 'estomago', nome: 'Abomaso (coagulador)', latim: 'Abomasum', local: 'Assoalho do abdome, à direita da linha média, do retículo até o piloro.',
            funcao: 'Estômago glandular verdadeiro, como o humano: produz ácido clorídrico e pepsina (no bezerro, também quimosina, que coalha o leite). Digere as proteínas, inclusive as dos próprios micróbios do rúmen.',
            relacoes: 'Continua no duodeno pelo piloro, no lado direito.', clinica: 'Deslocamento de abomaso à esquerda: comum logo após o parto em vacas de alta produção; diagnosticado pelo som de "ping" na percussão do flanco esquerdo.',
            pre: { sin: ['abomaso', 'coagulador', 'coalheira', 'estômago verdadeiro'], campos: [FUNC(['digestão química', 'digestão de proteínas', 'produzir ácido', 'digestão enzimática', 'digestão'])] } });
    } else {
        add('estomago', { ...org('digestorio'), cor: COR.estomago, nome: `Estômago ${de}`, latim: 'Gaster (ventriculus)', local: 'Abdome cranial, à esquerda, atrás do fígado.', funcao: d.estomago[0],
            relacoes: 'Comparação: estômago simples (unicavitário) como o humano, ao contrário dos quatro compartimentos dos ruminantes. Recebe o esôfago pelo cárdia e continua no duodeno pelo piloro.', clinica: d.estomago[1],
            pre: { sin: ['estômago'], campos: [FUNC(['digestão', 'digerir', 'digestão química', 'armazenar alimento', 'digestão de proteínas'])] } });
    }
}
export const ESTRUTURAS_ANIMAIS = E;