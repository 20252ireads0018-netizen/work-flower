<?php

// Plugin Artifice no Work Flower: áreas dos laboratórios (copiadas do config/artifice.php do Artifice).
// Cada uma tem a página public/plugins/artifice/js/lab/{área}.js e resources/views/plugins/artifice/laboratorio/{área}.blade.php.
return [
    "areas" => array (
  'medicina' => 
  array (
    'nome' => 'Medicina',
    'lema' => 'Anatomia, fisiologia, genética e saúde coletiva.',
    'cor' => '#ff5d73',
    'glifo' => '⚕',
    'ferramenta' => 'Atlas anatômico 3D',
    'lab_descricao' => 'Corpo humano em camadas (pele, músculos, esqueleto, órgãos e vasos), com ossos e órgãos detalhados, ficha de cada estrutura, trajeto do sangue, anotações e quiz.',
  ),
  'engenharia' => 
  array (
    'nome' => 'Engenharia mecânica',
    'lema' => 'Mecânica, resistência dos materiais, termodinâmica e máquinas.',
    'cor' => '#ffb547',
    'glifo' => '⚙',
    'ferramenta' => 'Bancada mecânica 3D',
    'lab_descricao' => 'Monte mecanismos com eixos, engrenagens, polias, molas, mancais e perfis; arraste peças, veja a vista explodida, rode o depurador e exporte em STL.',
  ),
  'eletrica' => 
  array (
    'nome' => 'Engenharia elétrica',
    'lema' => 'Circuitos, eletromagnetismo, eletrônica e sistemas de potência.',
    'cor' => '#facc15',
    'glifo' => 'Ω',
    'ferramenta' => 'Bancada de circuitos',
    'lab_descricao' => 'Monte circuitos com fontes, resistores, capacitores, indutores, LEDs, diodos, chaves e medidores; o simulador resolve tensões e correntes e o depurador aponta curtos e malhas abertas.',
  ),
  'quimica' => 
  array (
    'nome' => 'Engenharia química',
    'lema' => 'Estequiometria, soluções, reações, termoquímica e operações unitárias.',
    'cor' => '#38bdf8',
    'glifo' => '⚗',
    'ferramenta' => 'Bancada de química',
    'lab_descricao' => 'Monte mesas com reagentes e vidrarias, misture soluções e veja a equação balanceada, mols, massas, concentração, pH e solubilidade; moléculas em 3D.',
  ),
  'fisica' => 
  array (
    'nome' => 'Física',
    'lema' => 'Cinemática, dinâmica, energia, ondas, termologia e eletricidade.',
    'cor' => '#f472b6',
    'glifo' => '∿',
    'ferramenta' => 'Mesa de física 2D',
    'lab_descricao' => 'Crie corpos, rampas, molas e superfícies numa mesa 2D; lance, solte e colida, com as fórmulas e os valores (energia, velocidade, aceleração) aparecendo ao lado de cada objeto.',
  ),
  'programacao' => 
  array (
    'nome' => 'Programação',
    'lema' => 'Lógica, algoritmos, estruturas e matemática discreta.',
    'cor' => '#4de2c5',
    'glifo' => '⌘',
    'ferramenta' => 'Editor de diagramas',
    'lab_descricao' => 'Fluxogramas, diagramas de classes UML e entidade-relacionamento: arraste, ligue e exporte em SVG ou PNG.',
  ),
  'musica' => 
  array (
    'nome' => 'Música',
    'lema' => 'Teoria, percepção, história e linguagem musical.',
    'cor' => '#a78bfa',
    'glifo' => '♫',
    'ferramenta' => 'Instrumentos e harmonia 3D',
    'lab_descricao' => 'Editor de partituras com vários instrumentos tocando juntos, instrumentos 3D tocáveis (teclado, violão, bateria, sopros e mais), escalas, acordes e exportação em MIDI e WAV.',
  ),
  'gastronomia' => 
  array (
    'nome' => 'Gastronomia',
    'lema' => 'Química dos alimentos, nutrição, conservação e cultura alimentar.',
    'cor' => '#7bd88f',
    'glifo' => '♨',
    'ferramenta' => 'Cozinha e ficha técnica 3D',
    'lab_descricao' => 'Banco de alimentos para montar o prato em 3D: mova, corte, colora, tempere e escolha o preparo de cada ingrediente; a ficha técnica sai pronta (custo, rendimento, nutrição).',
  ),
  'matematica' => 
  array (
    'nome' => 'Matemática',
    'lema' => 'Funções, álgebra, geometria analítica, cálculo e estatística.',
    'cor' => '#60a5fa',
    'glifo' => '∑',
    'ferramenta' => 'Plano cartesiano e calculadora',
    'lab_descricao' => 'Desenhe funções no plano, mexa nos parâmetros com controles deslizantes, veja raízes, interseções, derivada e área sob a curva, e resolva contas na calculadora com passo a passo.',
  ),
  'arquitetura' => 
  array (
    'nome' => 'Arquitetura',
    'lema' => 'Planta baixa, esquemas e maquete 3D de casas e ambientes.',
    'cor' => '#f59e0b',
    'glifo' => '⌂',
    'ferramenta' => 'Planta e maquete 3D',
    'lab_descricao' => 'Desenhe paredes na planta baixa com cotas, coloque portas, janelas e móveis, veja a área de cada cômodo e gere a maquete 3D para girar e passear.',
  ),
  'escrita' => 
  array (
    'nome' => 'Escrita',
    'lema' => 'Área para escritores: textos com imagens, atalhos e uma mesa do seu jeito.',
    'cor' => '#e8c07d',
    'glifo' => '✒',
    'ferramenta' => 'Mesa de escrita',
    'lab_descricao' => 'Editor com imagens no meio do texto (o texto contorna, arraste e redimensione), expansor de atalhos, imagens de inspiração girando ao redor da folha, papel, fonte, meta de palavras, modo foco e som ambiente.',
  ),
),
];
