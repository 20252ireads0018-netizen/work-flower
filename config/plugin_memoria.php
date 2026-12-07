<?php

return [
    // tipos de memória usados nas estatísticas
    'tipos' => [
        'curto' => ['nome' => 'Curto prazo', 'cor' => '#2f6f73'],
        'trabalho' => ['nome' => 'De trabalho', 'cor' => '#8a5a2b'],
        'longo' => ['nome' => 'Longo prazo', 'cor' => '#6b3e75'],
        'episodica' => ['nome' => 'Episódica', 'cor' => '#a23b3b'],
        'semantica' => ['nome' => 'Semântica', 'cor' => '#3e5c9a'],
        'espacial' => ['nome' => 'Espacial', 'cor' => '#4f7a3a'],
        'sequencial' => ['nome' => 'Sequencial', 'cor' => '#9a7a1e'],
    ],

    // modos do exercício de textos
    'modos' => [
        'curto' => ['nome' => 'Logo depois', 'tipo' => 'curto', 'desc' => 'Leia e escreva o que lembra assim que o trecho sumir.'],
        'distracao' => ['nome' => 'Com distração', 'tipo' => 'trabalho', 'desc' => 'Entre a leitura e a escrita, 20 segundos contando de trás para frente (Brown-Peterson).'],
        'revisao' => ['nome' => 'Revisão espaçada', 'tipo' => 'longo', 'desc' => 'O trecho volta horas ou dias depois, sem reler antes.'],
    ],

    // exercícios coringa: slug => dados (peso multiplica os pontos)
    'coringas' => [
        'span-digitos' => [
            'nome' => 'Span de dígitos', 'tipo' => 'curto', 'peso' => 1.0,
            'resumo' => 'Repita sequências de números cada vez maiores, na ordem ou ao contrário.',
            'base' => 'Miller (1956), "7 ± 2"; Cowan (2001), "4 ± 1"; subteste de dígitos das escalas Wechsler.',
        ],
        'dual-n-back' => [
            'nome' => 'Dual n-back', 'tipo' => 'trabalho', 'peso' => 1.5,
            'resumo' => 'Acompanhe ao mesmo tempo a posição de um quadrado e uma letra, comparando com n passos atrás.',
            'base' => 'Kirchner (1958); Jaeggi, Buschkuehl, Jonides e Perrig (2008).',
        ],
        'corsi' => [
            'nome' => 'Blocos de Corsi', 'tipo' => 'espacial', 'peso' => 1.0,
            'resumo' => 'Blocos acendem numa ordem; toque neles na mesma ordem.',
            'base' => 'Corsi (1972); Milner (1971).',
        ],
        'palacio' => [
            'nome' => 'Palácio da memória', 'tipo' => 'longo', 'peso' => 1.3,
            'resumo' => 'Guarde palavras dos livros nos cômodos de uma casa e recupere-as passeando por ela.',
            'base' => 'Método de loci (Simônides, segundo Cícero, De Oratore); Yates (1966); Maguire et al. (2003); Dresler et al. (2017).',
        ],
        'chunking' => [
            'nome' => 'Agrupamento (chunking)', 'tipo' => 'curto', 'peso' => 1.0,
            'resumo' => 'Uma fila de letras que parece longa demais vira poucas siglas quando você agrupa.',
            'base' => 'Miller (1956); Chase e Simon (1973); Ericsson, Chase e Faloon (1980).',
        ],
        'pares' => [
            'nome' => 'Pares associados', 'tipo' => 'episodica', 'peso' => 1.0,
            'resumo' => 'Estude pares de palavras; depois, vendo a primeira, escreva a segunda.',
            'base' => 'Calkins (1894); Tulving (1972), memória episódica; subteste de pares da Escala Wechsler de Memória.',
        ],
        'posicao-serial' => [
            'nome' => 'Posição serial', 'tipo' => 'sequencial', 'peso' => 1.0,
            'resumo' => 'Palavras passam uma a uma; escreva as que lembrar e veja sua curva de primazia e recência.',
            'base' => 'Ebbinghaus (1885); Murdock (1962); Glanzer e Cunitz (1966).',
        ],
        'reconhecimento' => [
            'nome' => 'Evocação × reconhecimento', 'tipo' => 'episodica', 'peso' => 1.0,
            'resumo' => 'Primeiro escreva as palavras que viu; depois escolha-as no meio de outras. Compare as duas notas.',
            'base' => 'Shepard (1967); Mandler (1980); Tulving e Thomson (1973).',
        ],
        'pratica-recuperacao' => [
            'nome' => 'Prática de recuperação', 'tipo' => 'semantica', 'peso' => 1.2,
            'resumo' => 'Complete as lacunas de um trecho que você já estudou: puxar da memória fixa mais do que reler.',
            'base' => 'Roediger e Karpicke (2006); Karpicke e Blunt (2011); Gates (1917).',
        ],
        'sequencia-simbolos' => [
            'nome' => 'Sequência de símbolos', 'tipo' => 'sequencial', 'peso' => 1.0,
            'resumo' => 'Veja uma sequência de símbolos e reconstrua a ordem.',
            'base' => 'Lashley (1951), ordem serial; Baddeley e Hitch (1974), esboço visuoespacial.',
        ],
        'lista-livros' => [
            'nome' => 'Lista dos livros', 'tipo' => 'semantica', 'peso' => 1.0,
            'resumo' => 'Memorize palavras tiradas de um trecho clássico e escreva todas que lembrar.',
            'base' => 'Evocação livre: Deese (1959); Craik e Lockhart (1972), níveis de processamento.',
        ],
    ],
];
