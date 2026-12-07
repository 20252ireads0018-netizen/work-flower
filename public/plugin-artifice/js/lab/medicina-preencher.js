/*
 * Modo preencher do atlas: respostas aceitas para cada estrutura (nome, sistema e um dado conforme o tipo).
 * Nomes: o nome da ficha, o nome latino e os sinônimos daqui. Dados: listas curtas de respostas equivalentes.
 * osso → região do corpo; músculo → ação principal; órgão → função principal; vaso → artéria/veia e ligação (origem ou destino).
 */

export const SISTEMA_ACEITOS = {
    tegumentar: ['tegumentar', 'pele'],
    esqueletico: ['esquelético', 'ósseo', 'locomotor', 'esqueleto'],
    articular: ['articular', 'esquelético', 'locomotor'],
    muscular: ['muscular', 'locomotor', 'musculoesquelético'],
    nervoso: ['nervoso', 'neurológico', 'sistema nervoso central'],
    circulatorio: ['circulatório', 'cardiovascular', 'cardiocirculatório', 'sanguíneo'],
    respiratorio: ['respiratório'],
    digestorio: ['digestório', 'digestivo', 'gastrintestinal', 'gastrointestinal'],
    urinario: ['urinário', 'excretor', 'renal'],
    endocrino: ['endócrino', 'hormonal'],
    linfatico: ['linfático', 'imune', 'imunológico', 'linfoide'],
};

const MS = 'membro superior', MI = 'membro inferior';
const PELVE = ['quadril', 'pelve', 'bacia', 'cintura pélvica'];

/* ossos: [sinônimos, região] */
export const OSSOS = {
    cranio: [['caixa craniana'], ['cabeça', 'crânio']],
    mandibula: [['maxilar inferior', 'queixo'], ['cabeça', 'face', 'rosto', 'boca']],
    coluna: [['coluna', 'espinha dorsal', 'raque'], ['tronco', 'dorso', 'costas', 'eixo do corpo']],
    atlas: [['primeira vértebra cervical', 'C1'], ['pescoço', 'cervical', 'coluna cervical']],
    axis: [['segunda vértebra cervical', 'axis', 'C2'], ['pescoço', 'cervical', 'coluna cervical']],
    'vert-cervicais': [['cervicais', 'vértebra cervical'], ['pescoço', 'cervical', 'coluna cervical']],
    'vert-toracicas': [['vértebras dorsais', 'torácicas', 'vértebra torácica'], ['tórax', 'dorso', 'costas', 'tronco', 'coluna torácica']],
    'vert-lombares': [['lombares', 'vértebra lombar'], ['lombar', 'região lombar', 'dorso', 'costas', 'tronco', 'coluna lombar']],
    sacro: [['osso sacro'], [...PELVE, 'coluna']],
    coccix: [['osso da cauda'], [...PELVE, 'fim da coluna', 'coluna']],
    discos: [['discos', 'disco intervertebral'], ['coluna', 'dorso', 'costas', 'tronco']],
    costelas: [['arcos costais', 'costela'], ['tórax', 'peito', 'caixa torácica', 'tronco']],
    esterno: [['osso esterno'], ['tórax', 'peito', 'caixa torácica', 'tronco']],
    clavicula: [[], ['ombro', 'cintura escapular', MS]],
    escapula: [['omoplata'], ['ombro', 'cintura escapular', 'costas', MS]],
    umero: [['osso do braço'], ['braço', MS]],
    'radio-ulna': [['ossos do antebraço'], ['antebraço', MS]],
    radio: [[], ['antebraço', MS]],
    ulna: [['cúbito'], ['antebraço', MS]],
    mao: [['mão', 'ossos da mao'], ['mão', MS]],
    carpo: [['ossos do carpo', 'punho', 'carpos'], ['punho', 'mão', MS]],
    metacarpos: [['metacarpo', 'metacarpais', 'metacarpianos'], ['mão', 'palma da mão', MS]],
    'falanges-mao': [['falanges', 'falange', 'dedos da mão'], ['dedos', 'dedos da mão', 'mão', MS]],
    pelve: [['ossos do quadril', 'osso do quadril', 'bacia', 'osso coxal', 'osso ilíaco'], PELVE],
    ilio: [['ilíaco', 'osso ilíaco'], PELVE],
    isquio: [[], PELVE],
    pubis: [['pube', 'osso púbico'], PELVE],
    femur: [['osso da coxa'], ['coxa', MI]],
    patela: [['rótula'], ['joelho', MI]],
    'tibia-fibula': [['ossos da perna'], ['perna', MI]],
    tibia: [['canela'], ['perna', 'canela', MI]],
    fibula: [['perônio', 'peroneo'], ['perna', MI]],
    pe: [['pé', 'ossos do pe'], ['pé', MI]],
    tarso: [['ossos do tarso', 'tarsos'], ['tornozelo', 'pé', MI]],
    metatarsos: [['metatarso', 'metatarsais', 'metatarsianos'], ['pé', 'peito do pé', MI]],
    'falanges-pe': [['dedos do pé', 'falanges'], ['dedos do pé', 'pé', MI]],
};

const FECHAR_BOCA = ['elevar a mandíbula', 'fechar a boca', 'mastigação', 'mastigar', 'morder', 'elevação da mandíbula'];
const EXT_JOELHO = ['extensão do joelho', 'estender o joelho', 'extensão da perna', 'estender a perna', 'esticar a perna'];
const FLEX_PLANTAR = ['flexão plantar', 'plantiflexão', 'ficar na ponta dos pés', 'ponta dos pés', 'extensão do tornozelo', 'impulsionar o passo'];
/* músculos: [sinônimos, ação principal] */
export const MUSCULOS = {
    temporal: [['músculo temporal'], [...FECHAR_BOCA, 'retrair a mandíbula']],
    masseter: [['músculo masseter'], FECHAR_BOCA],
    esternocleido: [['esternocleido', 'ECM'], ['girar a cabeça', 'rotação da cabeça', 'virar a cabeça', 'flexão do pescoço', 'flexionar o pescoço', 'inclinar a cabeça']],
    trapezio: [[], ['elevar o ombro', 'elevar a escápula', 'elevação da escápula', 'encolher os ombros', 'retrair a escápula', 'mover a escápula', 'estender a cabeça']],
    deltoide: [['deltóide'], ['abdução do braço', 'abduzir o braço', 'abdução do ombro', 'elevar o braço', 'levantar o braço']],
    peitoral: [['peitoral', 'peitoral maior'], ['adução do braço', 'aduzir o braço', 'rotação medial do braço', 'flexão do ombro', 'flexão do braço', 'empurrar', 'abraçar']],
    'grande-dorsal': [['grande dorsal', 'dorsal largo'], ['extensão do braço', 'estender o braço', 'adução do braço', 'aduzir o braço', 'puxar', 'rotação medial do braço', 'extensão do ombro']],
    biceps: [['bíceps'], ['flexão do cotovelo', 'flexionar o cotovelo', 'flexão do antebraço', 'flexionar o antebraço', 'dobrar o cotovelo', 'dobrar o braço', 'supinação', 'supinar o antebraço']],
    triceps: [['tríceps'], ['extensão do cotovelo', 'estender o cotovelo', 'extensão do antebraço', 'estender o antebraço', 'esticar o braço']],
    antebraco: [['antebraço'], ['mover o punho', 'mover a mão', 'mover os dedos', 'flexão e extensão do punho']],
    'flexores-antebraco': [['flexores', 'flexores do punho'], ['flexão do punho', 'flexionar o punho', 'flexão dos dedos', 'flexionar os dedos', 'fechar a mão', 'agarrar', 'preensão']],
    'extensores-antebraco': [['extensores', 'extensores do antebraço', 'braquiorradial', 'extensores do punho'], ['extensão do punho', 'estender o punho', 'extensão dos dedos', 'estender os dedos', 'abrir a mão']],
    'reto-abdominal': [['reto abdominal', 'abdominal', 'abdome', 'tanquinho'], ['flexão do tronco', 'flexionar o tronco', 'flexão da coluna', 'dobrar o tronco', 'comprimir o abdome']],
    obliquos: [['oblíquos', 'oblíquo externo', 'oblíquo interno', 'oblíquo'], ['rotação do tronco', 'girar o tronco', 'torcer o tronco', 'flexão lateral do tronco', 'inclinar o tronco', 'comprimir o abdome']],
    diafragma: [[], ['inspiração', 'inspirar', 'respiração', 'respirar']],
    gluteo: [['glúteo', 'glúteo maior', 'bumbum'], ['extensão do quadril', 'estender o quadril', 'extensão da coxa', 'estender a coxa', 'rotação lateral da coxa']],
    sartorio: [['costureiro'], ['flexão do quadril', 'flexionar o quadril', 'flexão do joelho', 'cruzar as pernas', 'rotação lateral da coxa']],
    adutores: [['adutores', 'adutor', 'adutor longo'], ['adução da coxa', 'aduzir a coxa', 'adução do quadril', 'aproximar as pernas', 'fechar as pernas', 'juntar as pernas']],
    quadriceps: [['quadríceps'], [...EXT_JOELHO, 'chutar']],
    'reto-femoral': [['reto da coxa'], [...EXT_JOELHO, 'flexão do quadril', 'flexionar o quadril']],
    'vasto-lateral': [[], EXT_JOELHO],
    'vasto-medial': [[], EXT_JOELHO],
    isquiotibiais: [['posteriores da coxa', 'posterior da coxa', 'jarrete', 'isquiossurais'], ['flexão do joelho', 'flexionar o joelho', 'dobrar o joelho', 'extensão do quadril', 'estender o quadril']],
    gastrocnemio: [['panturrilha', 'batata da perna', 'gastrocnêmio e sóleo'], FLEX_PLANTAR],
    'gastrocnemio-cabecas': [['gastrocnêmio', 'gêmeos', 'gastrocnemio'], [...FLEX_PLANTAR, 'flexão do joelho']],
    soleo: [[], FLEX_PLANTAR],
    'tibial-anterior': [['músculo tibial anterior'], ['dorsiflexão', 'flexão dorsal', 'levantar a ponta do pé', 'levantar o pé', 'inversão do pé']],
};

const TROCAS = ['trocas gasosas', 'hematose', 'respiração', 'oxigenar o sangue', 'oxigenação'];
const VALVA = ['impedir o refluxo', 'evitar o refluxo', 'impedir o retorno do sangue', 'direcionar o fluxo', 'sentido único do sangue', 'controlar a passagem do sangue'];
const COLO = ['absorver água', 'absorção de água', 'formar fezes', 'formação das fezes', 'conduzir fezes', 'armazenar fezes'];
const CONDUZIR_AR = ['conduzir o ar', 'passagem do ar', 'levar ar aos pulmões', 'levar o ar', 'respiração', 'condução do ar'];
/* órgãos e partes: [sinônimos, função principal] */
export const ORGAOS = {
    encefalo: [['cérebro'], ['controlar o corpo', 'controle do corpo', 'pensamento', 'processar informações', 'integração', 'raciocínio', 'comando do corpo', 'coordenar o corpo']],
    'lobo-frontal': [['frontal'], ['planejamento', 'decisão', 'tomar decisões', 'movimento voluntário', 'controle motor', 'raciocínio', 'personalidade', 'fala', 'motricidade']],
    'lobo-parietal': [['parietal'], ['sensibilidade', 'tato', 'sensibilidade do corpo', 'percepção espacial', 'somestesia', 'sensação']],
    'lobo-temporal': [[], ['audição', 'memória', 'linguagem', 'compreensão da linguagem']],
    'lobo-occipital': [['occipital'], ['visão', 'visual']],
    cerebelo: [[], ['equilíbrio', 'coordenação', 'coordenação motora', 'postura']],
    'tronco-encefalico': [['tronco cerebral', 'bulbo'], ['funções vitais', 'controle da respiração', 'respiração', 'batimentos cardíacos', 'consciência', 'reflexos']],
    medula: [['medula espinal', 'medula'], ['conduzir impulsos', 'condução nervosa', 'conduzir sinais', 'transmitir sinais', 'reflexos', 'reflexo']],
    traqueia: [['vias aéreas', 'traqueia', 'árvore respiratória'], CONDUZIR_AR],
    laringe: [[], ['fonação', 'voz', 'produzir a voz', 'fala', 'passagem do ar', 'proteger a via aérea']],
    'traqueia-tubo': [['traquéia'], CONDUZIR_AR],
    bronquios: [['brônquio'], [...CONDUZIR_AR, 'distribuir o ar']],
    'pulmao-d': [[], TROCAS],
    'pulmao-e': [[], TROCAS],
    coracao: [[], ['bombear sangue', 'bombear o sangue', 'bomba', 'circulação', 'impulsionar o sangue', 'circular o sangue']],
    'atrio-direito': [['aurícula direita'], ['receber sangue do corpo', 'receber o sangue venoso', 'receber sangue', 'receber sangue das cavas']],
    'atrio-esquerdo': [['aurícula esquerda'], ['receber sangue dos pulmões', 'receber sangue oxigenado', 'receber sangue', 'receber sangue das veias pulmonares']],
    'ventriculo-direito': [[], ['bombear sangue aos pulmões', 'bombear para os pulmões', 'bombear sangue', 'bombear']],
    'ventriculo-esquerdo': [[], ['bombear sangue para o corpo', 'bombear para a aorta', 'bombear sangue', 'bombear']],
    'valva-tricuspide': [['válvula tricúspide', 'tricúspide'], VALVA],
    'valva-pulmonar': [['válvula pulmonar'], VALVA],
    'valva-mitral': [['válvula mitral', 'mitral', 'bicúspide', 'valva bicúspide'], VALVA],
    'valva-aortica': [['válvula aórtica'], VALVA],
    esofago: [[], ['conduzir o alimento', 'levar o alimento ao estômago', 'passagem do alimento', 'transporte do alimento', 'deglutição', 'engolir', 'peristaltismo']],
    figado: [[], ['produzir bile', 'produção de bile', 'metabolismo', 'metabolizar', 'desintoxicação', 'desintoxicar', 'armazenar glicogênio', 'filtrar o sangue']],
    vesicula: [['vesícula', 'vesícula biliar'], ['armazenar bile', 'armazenamento da bile', 'guardar bile', 'concentrar bile']],
    estomago: [[], ['digestão', 'digerir', 'digestão de proteínas', 'armazenar alimento', 'produzir suco gástrico', 'misturar o alimento']],
    piloro: [['esfíncter pilórico'], ['controlar a saída do estômago', 'esvaziamento gástrico', 'controlar o esvaziamento', 'esfíncter', 'controlar a passagem']],
    baco: [[], ['filtrar o sangue', 'filtragem do sangue', 'imunidade', 'defesa', 'destruir hemácias velhas', 'remover hemácias', 'reciclar hemácias']],
    pancreas: [[], ['produzir insulina', 'insulina', 'enzimas digestivas', 'produzir enzimas', 'suco pancreático', 'digestão', 'controle da glicemia', 'glicemia']],
    rim: [['rim'], ['filtrar o sangue', 'filtração', 'filtrar', 'formar urina', 'produzir urina', 'produção de urina', 'excreção']],
    suprarrenal: [['suprarrenal', 'suprarrenais', 'adrenal', 'adrenais', 'glândula adrenal'], ['produzir adrenalina', 'adrenalina', 'cortisol', 'produzir hormônios', 'hormônios', 'resposta ao estresse']],
    tireoide: [['tiroide', 'tireóide', 'glândula tireoide'], ['metabolismo', 'regular o metabolismo', 'produzir hormônios', 'hormônios', 'hormônios tireoidianos', 'T3 e T4', 'tiroxina']],
    ureter: [['ureter'], ['conduzir a urina', 'levar a urina à bexiga', 'levar urina', 'transporte da urina', 'transportar urina']],
    bexiga: [['bexiga urinária'], ['armazenar urina', 'armazenamento da urina', 'guardar urina', 'reservatório de urina']],
    delgado: [['delgado'], ['absorção', 'absorver nutrientes', 'absorção de nutrientes', 'digestão']],
    duodeno: [[], ['digestão', 'neutralizar a acidez', 'receber bile', 'receber bile e suco pancreático', 'absorção']],
    jejuno: [[], ['absorção', 'absorver nutrientes', 'absorção de nutrientes']],
    ileo: [['ileo'], ['absorção', 'absorver vitamina B12', 'absorção de B12', 'absorver sais biliares', 'absorção de nutrientes']],
    grosso: [['cólon', 'colon', 'intestino grosso'], COLO],
    apendice: [['apêndice', 'apendice cecal'], ['defesa', 'imunidade', 'tecido linfoide', 'reservatório de microbiota', 'imunológica']],
    'colo-ascendente': [['cólon ascendente'], COLO],
    'colo-transverso': [['cólon transverso'], COLO],
    'colo-descendente': [['cólon descendente'], COLO],
    'colo-sigmoide': [['cólon sigmoide', 'sigmoide'], COLO],
    reto: [['reto', 'canal anal', 'ânus'], ['armazenar fezes', 'defecação', 'evacuação', 'eliminar fezes', 'controle da evacuação']],
};

const DO_CORACAO_E = ['ventrículo esquerdo', 'coração'];
/* vasos: [sinônimos, origem ou destino (qualquer um vale)] — o tipo (artéria/veia) vem da ficha */
export const VASOS_PRE = {
    aorta: [['artéria aorta'], [...DO_CORACAO_E, 'ilíacas comuns', 'artérias ilíacas']],
    'a-aorta-ascendente': [[], [...DO_CORACAO_E, 'arco da aorta']],
    'a-arco-aorta': [['arco aórtico', 'croça da aorta'], ['aorta ascendente', 'aorta descendente', 'aorta torácica', 'aorta']],
    'a-aorta-toracica': [['aorta descendente', 'aorta torácica descendente'], ['arco da aorta', 'arco aórtico', 'aorta abdominal', 'aorta']],
    'a-aorta-abdominal': [[], ['aorta torácica', 'aorta', 'ilíacas comuns', 'artérias ilíacas']],
    'a-tronco-braquiocefalico': [['artéria braquiocefálica', 'artéria inominada'], ['arco da aorta', 'arco aórtico', 'aorta', 'subclávia direita', 'carótida comum direita']],
    'a-carotida-comum': [['artéria carótida comum', 'carótida comum', 'carótidas comuns', 'carótida'], ['arco da aorta', 'aorta', 'tronco braquiocefálico', 'cabeça', 'pescoço']],
    'a-carotida-interna': [['artéria carótida interna'], ['carótida comum', 'encéfalo', 'cérebro', 'polígono de Willis']],
    'a-carotida-externa': [['artéria carótida externa'], ['carótida comum', 'face', 'rosto']],
    'a-subclavia': [['artéria subclávia', 'artérias subclávias'], ['arco da aorta', 'aorta', 'tronco braquiocefálico', 'axilar', 'braço']],
    'a-axilar': [[], ['subclávia', 'artéria subclávia', 'braquial', 'ombro']],
    'a-braquial': [[], ['axilar', 'artéria axilar', 'radial', 'ulnar', 'braço']],
    'a-radial': [[], ['braquial', 'artéria braquial', 'mão', 'punho', 'arco palmar']],
    'a-ulnar': [[], ['braquial', 'artéria braquial', 'mão', 'arco palmar']],
    'a-tronco-celiaco': [['artéria celíaca', 'tronco celiaco'], ['aorta abdominal', 'aorta', 'estômago', 'fígado', 'baço']],
    'a-mesenterica-superior': [['mesentérica superior'], ['aorta abdominal', 'aorta', 'intestino delgado', 'intestino']],
    'a-renal': [['artéria renal'], ['aorta abdominal', 'aorta', 'rim', 'rins']],
    'a-iliaca-comum': [['artérias ilíacas comuns'], ['aorta abdominal', 'aorta', 'bifurcação da aorta', 'pelve', 'perna']],
    'a-iliaca-interna': [[], ['ilíaca comum', 'pelve', 'bexiga']],
    'a-iliaca-externa': [[], ['ilíaca comum', 'femoral', 'artéria femoral']],
    'a-femoral': [[], ['ilíaca externa', 'artéria ilíaca externa', 'poplítea', 'coxa']],
    'a-poplitea': [[], ['femoral', 'artéria femoral', 'tibiais', 'joelho']],
    'a-tibial-anterior': [[], ['poplítea', 'artéria poplítea', 'dorsal do pé', 'pé']],
    'a-tibial-posterior': [[], ['poplítea', 'artéria poplítea', 'planta do pé', 'pé']],
    'a-coronarias': [['coronárias', 'artéria coronária'], ['aorta', 'raiz da aorta', 'seios da aorta', 'coração', 'miocárdio']],
    'a-coronaria-direita': [['artéria coronária direita'], ['aorta', 'raiz da aorta', 'seio aórtico', 'coração']],
    'a-coronaria-esquerda': [['artéria coronária esquerda', 'tronco da coronária esquerda'], ['aorta', 'raiz da aorta', 'seio aórtico', 'coração']],
    'a-interventricular-anterior': [['descendente anterior', 'artéria descendente anterior'], ['coronária esquerda', 'ápice do coração', 'coração']],
    'a-circunflexa': [['circunflexa'], ['coronária esquerda', 'coração']],
    'a-tronco-pulmonar': [['artéria pulmonar'], ['ventrículo direito', 'coração', 'pulmões', 'artérias pulmonares']],
    'a-pulmonares': [['artéria pulmonar'], ['tronco pulmonar', 'ventrículo direito', 'pulmões', 'pulmão']],
    'veia-cava': [['veia cava', 'cavas'], ['átrio direito', 'coração']],
    'v-cava-superior': [['cava superior'], ['átrio direito', 'coração', 'veias braquiocefálicas', 'braquiocefálicas']],
    'v-cava-inferior': [['cava inferior'], ['átrio direito', 'coração', 'veias ilíacas', 'ilíacas comuns']],
    'v-braquiocefalica': [['veia braquiocefálica', 'veia inominada'], ['veia cava superior', 'cava superior', 'jugular interna', 'subclávia']],
    'v-jugular-interna': [['jugular interna'], ['braquiocefálica', 'veia braquiocefálica', 'cabeça', 'encéfalo', 'crânio']],
    'v-jugular-externa': [['jugular externa'], ['subclávia', 'veia subclávia', 'face', 'cabeça']],
    'v-subclavia': [['veias subclávias'], ['braquiocefálica', 'veia braquiocefálica', 'axilar', 'braço', MS]],
    'v-axilar': [[], ['subclávia', 'veia subclávia', 'braço', MS, 'basílica']],
    'v-cefalica': [['cefálica'], ['axilar', 'veia axilar', 'mão', 'braço']],
    'v-basilica': [['basílica'], ['axilar', 'veia axilar', 'mão', 'braço']],
    'v-hepaticas': [['veia hepática'], ['veia cava inferior', 'cava inferior', 'fígado']],
    'v-renal': [['veia renal'], ['veia cava inferior', 'cava inferior', 'rim', 'rins']],
    'v-porta': [['veia porta', 'porta hepática', 'sistema porta'], ['fígado', 'intestino', 'intestinos', 'mesentérica superior', 'esplênica', 'baço']],
    'v-iliaca': [['veia ilíaca', 'veia ilíaca comum'], ['veia cava inferior', 'cava inferior', 'femoral', 'perna', MI]],
    'v-femoral': [[], ['ilíaca externa', 'veia ilíaca', 'poplítea', 'coxa']],
    'v-poplitea': [[], ['femoral', 'veia femoral', 'perna', 'tibiais']],
    'v-safena-magna': [['safena magna', 'safena', 'veia safena'], ['femoral', 'veia femoral', 'pé']],
    'v-cardiacas': [['seio coronário', 'veias cardíacas', 'veia cardíaca magna'], ['átrio direito', 'coração', 'miocárdio']],
    'v-pulmonares': [['veia pulmonar'], ['átrio esquerdo', 'pulmões', 'pulmão']],
};

/** Variações do nome da ficha: sem o parêntese, o conteúdo do parêntese e cada parte do nome latino. */
export function variacoesNome(e) {
    const v = [e.nome];
    const semPar = e.nome.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    if (semPar !== e.nome) v.push(semPar);
    for (const m of e.nome.matchAll(/\(([^)]+)\)/g)) if (m[1].length >= 3 && !/[–-]/.test(m[1]) && m[1] !== 'tronco') v.push(m[1]);
    for (const l of String(e.latim || '').split(/[;,()]/)) { const t = l.trim(); if (t.length >= 4) v.push(t); }
    return v;
}
