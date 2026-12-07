<?php

/*
 * Acervo de trechos. Só obras em domínio público (autor morto há mais de 70 anos).
 * Traduções marcadas como "tradução do site" foram feitas para este site a partir do original em domínio público.
 *
 * ideias: proposições do trecho. Cada item de "chaves" é um grupo de alternativas separadas por "|";
 * o grupo conta se qualquer alternativa aparece no que a pessoa escreveu (flexões e erros pequenos valem).
 */

return [
    // ─── Romance e conto ───────────────────────────────────────────────────────────
    [
        'slug' => 'dom-casmurro-trem',
        'autor' => 'Machado de Assis', 'obra' => 'Dom Casmurro', 'ano' => 1899, 'genero' => 'romance',
        'fonte' => 'Edição original (Garnier, 1899); texto integral no portal Domínio Público (MEC) e no Wikisource.',
        'texto' => 'Uma noite destas, vindo da cidade para o Engenho Novo, encontrei no trem da Central um rapaz aqui do bairro, que eu conheço de vista e de chapéu. Cumprimentou-me, sentou-se ao pé de mim, falou da lua e dos ministros, e acabou recitando-me versos.',
        'ideias' => [
            ['texto' => 'Numa noite, voltando da cidade para o Engenho Novo', 'chaves' => ['noite', 'cidade|engenho novo|engenho']],
            ['texto' => 'Encontrou no trem um rapaz do bairro', 'chaves' => ['trem|comboio|vagao', 'rapaz|moco|jovem|vizinho']],
            ['texto' => 'Que conhecia só de vista (e de chapéu)', 'chaves' => ['vista|chapeu|conheco|conhecia']],
            ['texto' => 'O rapaz falou da lua e dos ministros', 'chaves' => ['lua', 'ministros|politica']],
            ['texto' => 'E acabou recitando versos', 'chaves' => ['versos|poesia|poema', 'recitando|recitou|declamou|leu']],
        ],
    ],
    [
        'slug' => 'bras-cubas-defunto-autor',
        'autor' => 'Machado de Assis', 'obra' => 'Memórias Póstumas de Brás Cubas', 'ano' => 1881, 'genero' => 'romance',
        'fonte' => 'Edição em livro (Tipografia Nacional, 1881); texto integral no portal Domínio Público (MEC).',
        'texto' => 'Algum tempo hesitei se devia abrir estas memórias pelo princípio ou pelo fim, isto é, se poria em primeiro lugar o meu nascimento ou a minha morte. Suposto o uso vulgar seja começar pelo nascimento, duas considerações me levaram a adotar diferente método: a primeira é que eu não sou propriamente um autor defunto, mas um defunto autor, para quem a campa foi outro berço; a segunda é que o escrito ficaria assim mais galante e mais novo.',
        'ideias' => [
            ['texto' => 'Hesitou entre começar pelo princípio ou pelo fim', 'chaves' => ['hesitei|hesitou|duvida|indeciso', 'principio|inicio|comeco', 'fim|final']],
            ['texto' => 'Ou seja, pelo nascimento ou pela morte', 'chaves' => ['nascimento|nasceu', 'morte|morreu']],
            ['texto' => 'O costume é começar pelo nascimento', 'chaves' => ['uso|costume|habito|comum|vulgar']],
            ['texto' => 'Não é um autor defunto, e sim um defunto autor', 'chaves' => ['defunto|morto', 'autor|escritor'], 'peso' => 2],
            ['texto' => 'Para ele a cova foi outro berço', 'chaves' => ['campa|cova|tumulo|sepultura', 'berco']],
            ['texto' => 'Assim o escrito fica mais galante e mais novo', 'chaves' => ['galante|elegante|interessante|original', 'novo|novidade']],
        ],
    ],
    [
        'slug' => 'a-cartomante',
        'autor' => 'Machado de Assis', 'obra' => 'A Cartomante (Várias Histórias)', 'ano' => 1884, 'genero' => 'conto',
        'fonte' => 'Publicado na Gazeta de Notícias (1884) e em Várias Histórias (1896); Wikisource.',
        'texto' => 'Hamlet observa a Horácio que há mais cousas no céu e na terra do que sonha a nossa filosofia. Era a mesma explicação que dava a bela Rita ao moço Camilo, numa sexta-feira de novembro de 1869, quando este ria dela, por ter ido na véspera consultar uma cartomante.',
        'ideias' => [
            ['texto' => 'Hamlet diz a Horácio que há mais coisas no céu e na terra do que sonha a filosofia', 'chaves' => ['hamlet|horacio', 'ceu|terra', 'filosofia'], 'peso' => 2],
            ['texto' => 'Rita dava a mesma explicação a Camilo', 'chaves' => ['rita', 'camilo']],
            ['texto' => 'Numa sexta-feira de novembro de 1869', 'chaves' => ['sexta|novembro|1869']],
            ['texto' => 'Camilo ria dela', 'chaves' => ['ria|riu|zombava|caçoava|debochava']],
            ['texto' => 'Porque ela tinha ido consultar uma cartomante na véspera', 'chaves' => ['cartomante|vidente|cartas']],
        ],
    ],
    [
        'slug' => 'o-cortico-amanhecer',
        'autor' => 'Aluísio Azevedo', 'obra' => 'O Cortiço', 'ano' => 1890, 'genero' => 'romance',
        'fonte' => 'Edição original (Garnier, 1890); texto integral no portal Domínio Público (MEC).',
        'texto' => 'Eram cinco horas da manhã e o cortiço acordava, abrindo, não os olhos, mas a sua infinidade de portas e janelas alinhadas.',
        'ideias' => [
            ['texto' => 'Eram cinco horas da manhã', 'chaves' => ['cinco|5|madrugada|manha']],
            ['texto' => 'O cortiço acordava', 'chaves' => ['cortico', 'acordava|despertava|acordou']],
            ['texto' => 'Abria não os olhos, mas portas e janelas', 'chaves' => ['portas|janelas', 'olhos']],
            ['texto' => 'Uma infinidade de portas e janelas alinhadas', 'chaves' => ['infinidade|muitas|inumeras|alinhadas']],
        ],
    ],
    [
        'slug' => 'iracema-labios-de-mel',
        'autor' => 'José de Alencar', 'obra' => 'Iracema', 'ano' => 1865, 'genero' => 'romance',
        'fonte' => 'Edição original (1865); texto integral no portal Domínio Público (MEC).',
        'texto' => 'Além, muito além daquela serra, que ainda azula no horizonte, nasceu Iracema. Iracema, a virgem dos lábios de mel, que tinha os cabelos mais negros que a asa da graúna e mais longos que seu talhe de palmeira. O favo da jati não era doce como seu sorriso; nem a baunilha recendia no bosque como seu hálito perfumado.',
        'ideias' => [
            ['texto' => 'Iracema nasceu além da serra azulada no horizonte', 'chaves' => ['serra|montanha', 'horizonte|azula|azul|longe|alem']],
            ['texto' => 'A virgem dos lábios de mel', 'chaves' => ['labios', 'mel'], 'peso' => 2],
            ['texto' => 'Cabelos mais negros que a asa da graúna', 'chaves' => ['cabelos', 'negros|pretos|escuros', 'grauna|asa|passaro']],
            ['texto' => 'E mais longos que seu talhe de palmeira', 'chaves' => ['longos|compridos', 'palmeira']],
            ['texto' => 'O favo da jati não era tão doce quanto seu sorriso', 'chaves' => ['favo|jati|abelha', 'sorriso']],
            ['texto' => 'Nem a baunilha cheirava como seu hálito', 'chaves' => ['baunilha', 'halito|perfume|cheiro|perfumado']],
        ],
    ],
    [
        'slug' => 'policarpo-quaresma-habito',
        'autor' => 'Lima Barreto', 'obra' => 'Triste Fim de Policarpo Quaresma', 'ano' => 1915, 'genero' => 'romance',
        'fonte' => 'Publicado em folhetim no Jornal do Commercio (1911) e em livro (1915); portal Domínio Público (MEC).',
        'texto' => 'Como de hábito, Policarpo Quaresma, mais conhecido por Major Quaresma, bateu em casa às quatro e quinze da tarde. Havia mais de vinte anos que isso acontecia.',
        'ideias' => [
            ['texto' => 'Policarpo Quaresma, conhecido como Major Quaresma', 'chaves' => ['policarpo|quaresma', 'major']],
            ['texto' => 'Chegou em casa às quatro e quinze da tarde', 'chaves' => ['casa|chegou', 'quatro|quinze|4']],
            ['texto' => 'Como de hábito, havia mais de vinte anos', 'chaves' => ['habito|costume|rotina|sempre', 'vinte|20']],
        ],
    ],
    [
        'slug' => 'os-maias-ramalhete',
        'autor' => 'Eça de Queirós', 'obra' => 'Os Maias', 'ano' => 1888, 'genero' => 'romance',
        'fonte' => 'Edição original (Lello & Irmão, 1888); Projeto Gutenberg e Wikisource.',
        'texto' => 'A casa que os Maias vieram habitar em Lisboa, no outono de 1875, era conhecida na vizinhança da Rua de S. Francisco de Paula, e em todo o bairro das Janelas Verdes, pela casa do Ramalhete ou simplesmente o Ramalhete.',
        'ideias' => [
            ['texto' => 'Os Maias vieram morar numa casa em Lisboa', 'chaves' => ['maias|familia', 'lisboa']],
            ['texto' => 'No outono de 1875', 'chaves' => ['outono|1875']],
            ['texto' => 'Perto da Rua de São Francisco de Paula, no bairro das Janelas Verdes', 'chaves' => ['francisco|paula|janelas verdes|janelas|bairro|vizinhanca']],
            ['texto' => 'A casa era conhecida como o Ramalhete', 'chaves' => ['ramalhete'], 'peso' => 2],
        ],
    ],
    [
        'slug' => 'o-ateneu-porta',
        'autor' => 'Raul Pompeia', 'obra' => 'O Ateneu', 'ano' => 1888, 'genero' => 'romance',
        'fonte' => 'Publicado na Gazeta de Notícias (1888); portal Domínio Público (MEC).',
        'texto' => '"Vais encontrar o mundo", disse-me meu pai, à porta do Ateneu. "Coragem para a luta." Bastante experimentei depois a verdade deste aviso, que me despia, num gesto, das ilusões de criança educada exoticamente na estufa de carinho que é o regime do amor doméstico.',
        'ideias' => [
            ['texto' => 'O pai disse "vais encontrar o mundo" à porta do Ateneu', 'chaves' => ['pai', 'mundo', 'ateneu|escola|colegio|porta']],
            ['texto' => '"Coragem para a luta"', 'chaves' => ['coragem', 'luta']],
            ['texto' => 'Depois comprovou a verdade do aviso', 'chaves' => ['verdade|aviso|conselho|experimentei']],
            ['texto' => 'O aviso o despia das ilusões de criança', 'chaves' => ['ilusoes|ilusao', 'crianca|infancia']],
            ['texto' => 'Criado na estufa de carinho do amor doméstico', 'chaves' => ['estufa|carinho|amor|domestico|lar']],
        ],
    ],
    [
        'slug' => 'os-sertoes-um-forte',
        'autor' => 'Euclides da Cunha', 'obra' => 'Os Sertões', 'ano' => 1902, 'genero' => 'ensaio',
        'fonte' => 'Edição original (Laemmert, 1902); portal Domínio Público (MEC).',
        'texto' => 'O sertanejo é, antes de tudo, um forte. Não tem o raquitismo exaustivo dos mestiços neurastênicos do litoral. A sua aparência, entretanto, ao primeiro lance de vista, revela o contrário. Falta-lhe a plástica impecável, o desempeno, a estrutura corretíssima das organizações atléticas.',
        'ideias' => [
            ['texto' => 'O sertanejo é, antes de tudo, um forte', 'chaves' => ['sertanejo', 'forte'], 'peso' => 2],
            ['texto' => 'Não tem o raquitismo dos mestiços do litoral', 'chaves' => ['raquitismo|fraqueza|fraco', 'litoral|costa']],
            ['texto' => 'À primeira vista, a aparência sugere o contrário', 'chaves' => ['aparencia|parece|vista', 'contrario|oposto']],
            ['texto' => 'Falta-lhe a plástica e a estrutura dos atletas', 'chaves' => ['plastica|desempeno|estrutura|corpo', 'atleticas|atletas|atletico']],
        ],
    ],
    [
        'slug' => 'sargento-de-milicias',
        'autor' => 'Manuel Antônio de Almeida', 'obra' => 'Memórias de um Sargento de Milícias', 'ano' => 1854, 'genero' => 'romance',
        'fonte' => 'Folhetim no Correio Mercantil (1852–1853), livro em 1854; portal Domínio Público (MEC).',
        'texto' => 'Era no tempo do rei. Uma das quatro esquinas que formam as ruas do Ouvidor e da Quitanda, cortando-se mutuamente, chamava-se nesse tempo — O canto dos meirinhos —; e bem lhe assentava o nome, porque era aí o lugar de encontro favorito de todos os indivíduos dessa classe.',
        'ideias' => [
            ['texto' => 'Era no tempo do rei', 'chaves' => ['tempo', 'rei'], 'peso' => 2],
            ['texto' => 'Uma esquina das ruas do Ouvidor e da Quitanda', 'chaves' => ['esquina|cruzamento', 'ouvidor|quitanda']],
            ['texto' => 'Chamava-se o canto dos meirinhos', 'chaves' => ['canto|esquina', 'meirinhos|oficiais']],
            ['texto' => 'Porque era o ponto de encontro favorito dos meirinhos', 'chaves' => ['encontro|reuniam|lugar', 'favorito|preferido|classe']],
        ],
    ],

    // ─── Poesia ────────────────────────────────────────────────────────────────────
    [
        'slug' => 'lusiadas-canto-1',
        'autor' => 'Luís Vaz de Camões', 'obra' => 'Os Lusíadas, Canto I, estrofe 1', 'ano' => 1572, 'genero' => 'poesia',
        'fonte' => 'Edição princeps (Lisboa, 1572); Wikisource e Projeto Gutenberg.',
        'texto' => "As armas e os barões assinalados\nQue da Ocidental praia Lusitana\nPor mares nunca de antes navegados\nPassaram ainda além da Taprobana,\nEm perigos e guerras esforçados\nMais do que prometia a força humana,\nE entre gente remota edificaram\nNovo Reino, que tanto sublimaram;",
        'ideias' => [
            ['texto' => 'As armas e os barões assinalados', 'chaves' => ['armas', 'baroes|herois|homens']],
            ['texto' => 'Saíram da praia ocidental lusitana (Portugal)', 'chaves' => ['ocidental|lusitana|portugal|praia']],
            ['texto' => 'Por mares nunca antes navegados', 'chaves' => ['mares|mar', 'navegados|navegar'], 'peso' => 2],
            ['texto' => 'Passaram além da Taprobana', 'chaves' => ['taprobana|ceilao|alem']],
            ['texto' => 'Em perigos e guerras, além da força humana', 'chaves' => ['perigos|guerras', 'forca humana|humana']],
            ['texto' => 'Entre gente remota edificaram um novo reino', 'chaves' => ['reino|imperio', 'remota|distante|edificaram|construiram']],
        ],
    ],
    [
        'slug' => 'amor-e-fogo',
        'autor' => 'Luís Vaz de Camões', 'obra' => 'Rimas, soneto "Amor é fogo que arde sem se ver"', 'ano' => 1595, 'genero' => 'poesia',
        'fonte' => 'Rimas (edição póstuma, 1595); Wikisource.',
        'texto' => "Amor é fogo que arde sem se ver,\né ferida que dói, e não se sente;\né um contentamento descontente,\né dor que desatina sem doer.",
        'ideias' => [
            ['texto' => 'Amor é fogo que arde sem se ver', 'chaves' => ['amor', 'fogo|arde']],
            ['texto' => 'É ferida que dói e não se sente', 'chaves' => ['ferida', 'doi|dor|sente']],
            ['texto' => 'É um contentamento descontente', 'chaves' => ['contentamento|contente', 'descontente']],
            ['texto' => 'É dor que desatina sem doer', 'chaves' => ['desatina|enlouquece', 'doer|dor']],
        ],
    ],
    [
        'slug' => 'cancao-do-exilio',
        'autor' => 'Gonçalves Dias', 'obra' => 'Canção do Exílio (Primeiros Cantos)', 'ano' => 1846, 'genero' => 'poesia',
        'fonte' => 'Primeiros Cantos (1846); portal Domínio Público (MEC).',
        'texto' => "Minha terra tem palmeiras,\nOnde canta o Sabiá;\nAs aves, que aqui gorjeiam,\nNão gorjeiam como lá.\n\nNosso céu tem mais estrelas,\nNossas várzeas têm mais flores,\nNossos bosques têm mais vida,\nNossa vida mais amores.",
        'ideias' => [
            ['texto' => 'Minha terra tem palmeiras onde canta o sabiá', 'chaves' => ['palmeiras', 'sabia']],
            ['texto' => 'As aves daqui não cantam como as de lá', 'chaves' => ['aves|passaros', 'gorjeiam|cantam']],
            ['texto' => 'Nosso céu tem mais estrelas', 'chaves' => ['ceu', 'estrelas']],
            ['texto' => 'Nossas várzeas têm mais flores', 'chaves' => ['varzeas|campos', 'flores']],
            ['texto' => 'Nossos bosques têm mais vida, nossa vida mais amores', 'chaves' => ['bosques|matas|florestas', 'amores|amor']],
        ],
    ],
    [
        'slug' => 'ouvir-estrelas',
        'autor' => 'Olavo Bilac', 'obra' => 'Via Láctea, soneto XIII (Poesias)', 'ano' => 1888, 'genero' => 'poesia',
        'fonte' => 'Poesias (1888); portal Domínio Público (MEC).',
        'texto' => "\"Ora (direis) ouvir estrelas! Certo\nPerdeste o senso!\" E eu vos direi, no entanto,\nQue, para ouvi-las, muita vez desperto\nE abro as janelas, pálido de espanto...",
        'ideias' => [
            ['texto' => 'Dirão: ouvir estrelas? Perdeste o senso!', 'chaves' => ['ouvir', 'estrelas'], 'peso' => 2],
            ['texto' => 'Acham que ele perdeu o juízo', 'chaves' => ['senso|juizo|louco|razao']],
            ['texto' => 'Para ouvi-las, muitas vezes desperta', 'chaves' => ['desperto|acordo|desperta|acordar']],
            ['texto' => 'E abre as janelas, pálido de espanto', 'chaves' => ['janelas', 'palido|espanto']],
        ],
    ],
    [
        'slug' => 'navio-negreiro',
        'autor' => 'Castro Alves', 'obra' => 'O Navio Negreiro (Os Escravos)', 'ano' => 1869, 'genero' => 'poesia',
        'fonte' => 'Escrito em 1869, publicado em Os Escravos (1883); portal Domínio Público (MEC).',
        'texto' => "'Stamos em pleno mar... Doudo no espaço\nBrinca o luar — dourada borboleta;\nE as vagas após ele correm... cansam\nComo turba de infantes inquieta.",
        'ideias' => [
            ['texto' => 'Estamos em pleno mar', 'chaves' => ['mar|oceano']],
            ['texto' => 'O luar brinca louco no espaço, como borboleta dourada', 'chaves' => ['luar|lua', 'borboleta|dourada']],
            ['texto' => 'As ondas correm atrás dele e cansam', 'chaves' => ['vagas|ondas', 'correm|cansam']],
            ['texto' => 'Como uma multidão de crianças inquietas', 'chaves' => ['infantes|criancas|meninos', 'turba|multidao|inquieta']],
        ],
    ],
    [
        'slug' => 'versos-intimos',
        'autor' => 'Augusto dos Anjos', 'obra' => 'Versos Íntimos (Eu)', 'ano' => 1912, 'genero' => 'poesia',
        'fonte' => 'Eu (1912); portal Domínio Público (MEC).',
        'texto' => "Vês! Ninguém assistiu ao formidável\nEnterro de tua última quimera.\nSomente a Ingratidão — esta pantera —\nFoi tua companheira inseparável!",
        'ideias' => [
            ['texto' => 'Ninguém assistiu ao enterro', 'chaves' => ['ninguem', 'enterro|funeral']],
            ['texto' => 'Da tua última quimera', 'chaves' => ['quimera|sonho|ilusao']],
            ['texto' => 'Só a Ingratidão, essa pantera', 'chaves' => ['ingratidao', 'pantera']],
            ['texto' => 'Foi tua companheira inseparável', 'chaves' => ['companheira|amiga', 'inseparavel']],
        ],
    ],
    [
        'slug' => 'autopsicografia',
        'autor' => 'Fernando Pessoa', 'obra' => 'Autopsicografia (revista Presença)', 'ano' => 1932, 'genero' => 'poesia',
        'fonte' => 'Presença n.º 36 (Coimbra, 1932). Pessoa morreu em 1935: domínio público desde 2006.',
        'texto' => "O poeta é um fingidor.\nFinge tão completamente\nQue chega a fingir que é dor\nA dor que deveras sente.",
        'ideias' => [
            ['texto' => 'O poeta é um fingidor', 'chaves' => ['poeta', 'fingidor|finge|fingir'], 'peso' => 2],
            ['texto' => 'Finge tão completamente', 'chaves' => ['completamente|totalmente|tanto']],
            ['texto' => 'Que finge que é dor a dor que realmente sente', 'chaves' => ['dor', 'deveras|realmente|sente|verdade']],
        ],
    ],

    // ─── Teatro e épica (traduções do site) ────────────────────────────────────────
    [
        'slug' => 'odisseia-proemio',
        'autor' => 'Homero', 'obra' => 'Odisseia, Canto I, versos 1–5', 'ano' => -700, 'genero' => 'épica',
        'fonte' => 'Tradução do site a partir do texto grego (domínio público); original no Perseus Digital Library.',
        'texto' => 'Canta-me, Musa, o homem de muitos ardis, que muito vagou depois de saquear a cidadela sagrada de Troia; viu as cidades de muitos homens e conheceu seu modo de pensar, e no mar padeceu muitas dores em seu coração, lutando pela própria vida e pelo regresso dos companheiros.',
        'ideias' => [
            ['texto' => 'Pede à Musa que cante', 'chaves' => ['musa', 'canta|cantar|conta']],
            ['texto' => 'O homem de muitos ardis (Ulisses)', 'chaves' => ['ardis|astuto|astucia|esperto|ulisses|odisseu']],
            ['texto' => 'Que vagou muito depois de saquear Troia', 'chaves' => ['vagou|vagar|viajou|errou', 'troia']],
            ['texto' => 'Viu cidades e conheceu o pensamento de muitos homens', 'chaves' => ['cidades', 'pensar|pensamento|mente|costumes']],
            ['texto' => 'Sofreu no mar, lutando pela vida e pelo regresso dos companheiros', 'chaves' => ['mar', 'regresso|volta|retorno', 'companheiros|amigos']],
        ],
    ],
    [
        'slug' => 'hamlet-ser-ou-nao-ser',
        'autor' => 'William Shakespeare', 'obra' => 'Hamlet, ato III, cena 1', 'ano' => 1603, 'genero' => 'teatro',
        'fonte' => 'Tradução do site a partir do First Folio (1623, domínio público); texto inglês no Projeto Gutenberg.',
        'texto' => 'Ser ou não ser, eis a questão: será mais nobre suportar na mente as pedradas e flechadas da fortuna ultrajante, ou pegar em armas contra um mar de aflições e, enfrentando-as, dar-lhes fim? Morrer, dormir; nada mais.',
        'ideias' => [
            ['texto' => 'Ser ou não ser, eis a questão', 'chaves' => ['ser', 'questao|pergunta'], 'peso' => 2],
            ['texto' => 'Será mais nobre suportar na mente os golpes da fortuna', 'chaves' => ['nobre', 'suportar|aguentar|sofrer', 'fortuna|sorte|destino']],
            ['texto' => 'As pedradas e flechadas', 'chaves' => ['pedradas|flechadas|flechas|pedras']],
            ['texto' => 'Ou pegar em armas contra um mar de aflições e dar-lhes fim', 'chaves' => ['armas|lutar', 'aflicoes|problemas|sofrimentos|mar']],
            ['texto' => 'Morrer, dormir, nada mais', 'chaves' => ['morrer|morte', 'dormir|sono']],
        ],
    ],

    // ─── Filosofia ─────────────────────────────────────────────────────────────────
    [
        'slug' => 'platao-caverna',
        'autor' => 'Platão', 'obra' => 'A República, livro VII (alegoria da caverna)', 'ano' => -375, 'genero' => 'filosofia',
        'fonte' => 'Tradução do site a partir do texto grego (514a, domínio público); original no Perseus Digital Library.',
        'texto' => 'Imagina homens numa morada subterrânea em forma de caverna, com uma entrada aberta para a luz ao longo de toda a caverna. Estão ali desde a infância, com as pernas e o pescoço acorrentados, de modo que permanecem no mesmo lugar e só veem o que está à frente, incapazes de virar a cabeça por causa das correntes.',
        'ideias' => [
            ['texto' => 'Homens numa morada subterrânea, uma caverna', 'chaves' => ['caverna|gruta|subterranea'], 'peso' => 2],
            ['texto' => 'Com uma entrada aberta para a luz', 'chaves' => ['entrada|abertura', 'luz']],
            ['texto' => 'Estão ali desde a infância', 'chaves' => ['infancia|criancas|nascimento|sempre']],
            ['texto' => 'Acorrentados pelas pernas e pelo pescoço', 'chaves' => ['acorrentados|correntes|presos', 'pernas|pescoco']],
            ['texto' => 'Só veem o que está à frente, sem poder virar a cabeça', 'chaves' => ['frente|adiante', 'cabeca|virar']],
        ],
    ],
    [
        'slug' => 'aristoteles-desejam-saber',
        'autor' => 'Aristóteles', 'obra' => 'Metafísica, livro I (980a)', 'ano' => -340, 'genero' => 'filosofia',
        'fonte' => 'Tradução do site a partir do texto grego (domínio público); original no Perseus Digital Library.',
        'texto' => 'Todos os homens, por natureza, desejam saber. Sinal disso é o prazer que nos dão as sensações: mesmo fora de sua utilidade, elas nos agradam por si mesmas, e mais que todas as outras, as da visão.',
        'ideias' => [
            ['texto' => 'Todos os homens desejam saber por natureza', 'chaves' => ['natureza', 'desejam|querem|vontade', 'saber|conhecer|conhecimento'], 'peso' => 2],
            ['texto' => 'Sinal disso é o prazer das sensações', 'chaves' => ['prazer|gosto|agradam', 'sensacoes|sentidos']],
            ['texto' => 'Elas agradam por si mesmas, além da utilidade', 'chaves' => ['utilidade|uteis|si mesmas']],
            ['texto' => 'Sobretudo as da visão', 'chaves' => ['visao|ver|olhos|visuais']],
        ],
    ],
    [
        'slug' => 'marco-aurelio-amanhecer',
        'autor' => 'Marco Aurélio', 'obra' => 'Meditações, livro II, 1', 'ano' => 175, 'genero' => 'filosofia',
        'fonte' => 'Tradução do site a partir do texto grego (domínio público); Projeto Gutenberg.',
        'texto' => 'Ao amanhecer, diz a ti mesmo: hoje vou encontrar o intrometido, o ingrato, o insolente, o traiçoeiro, o invejoso, o egoísta. Tudo isso lhes acontece por ignorarem o que é bom e o que é mau.',
        'ideias' => [
            ['texto' => 'Ao amanhecer, diga a si mesmo', 'chaves' => ['amanhecer|manha|acordar|cedo']],
            ['texto' => 'Hoje vou encontrar pessoas difíceis', 'chaves' => ['encontrar|vou ver|lidar']],
            ['texto' => 'Intrometido, ingrato, insolente, traiçoeiro, invejoso, egoísta', 'chaves' => ['intrometido|ingrato|insolente|traicoeiro|invejoso|egoista', 'ingrato|invejoso|egoista|traicoeiro']],
            ['texto' => 'Agem assim por ignorar o que é bom e o que é mau', 'chaves' => ['ignorarem|ignorancia|nao sabem|desconhecem', 'bom|bem', 'mau|mal']],
        ],
    ],
    [
        'slug' => 'seneca-brevidade',
        'autor' => 'Sêneca', 'obra' => 'Sobre a Brevidade da Vida, I', 'ano' => 49, 'genero' => 'filosofia',
        'fonte' => 'Tradução do site a partir do texto latino (domínio público); The Latin Library.',
        'texto' => 'Não temos pouco tempo; é que perdemos muito. A vida é longa o bastante e nos foi dada com generosidade para realizarmos grandes coisas, se for toda bem empregada.',
        'ideias' => [
            ['texto' => 'Não temos pouco tempo', 'chaves' => ['pouco', 'tempo']],
            ['texto' => 'É que perdemos muito', 'chaves' => ['perdemos|desperdicamos|jogamos fora|perder']],
            ['texto' => 'A vida é longa o bastante, dada com generosidade', 'chaves' => ['vida', 'longa|suficiente|bastante|generosidade']],
            ['texto' => 'Para grandes coisas, se bem empregada', 'chaves' => ['grandes|realizar', 'empregada|usada|aproveitada|bem']],
        ],
    ],
    [
        'slug' => 'descartes-bom-senso',
        'autor' => 'René Descartes', 'obra' => 'Discurso do Método, primeira parte', 'ano' => 1637, 'genero' => 'filosofia',
        'fonte' => 'Tradução do site a partir do original francês (Leiden, 1637, domínio público); Projeto Gutenberg.',
        'texto' => 'O bom senso é a coisa do mundo mais bem repartida, pois cada um pensa estar tão bem provido dele que mesmo os mais difíceis de contentar em qualquer outra coisa não costumam desejar mais do que o que têm.',
        'ideias' => [
            ['texto' => 'O bom senso é a coisa mais bem repartida do mundo', 'chaves' => ['bom senso|senso|razao', 'repartida|distribuida|dividida|partilhada'], 'peso' => 2],
            ['texto' => 'Cada um acha que tem o bastante', 'chaves' => ['provido|tem|possui|suficiente']],
            ['texto' => 'Mesmo os difíceis de contentar não querem mais', 'chaves' => ['contentar|satisfazer|exigentes', 'mais|desejar']],
        ],
    ],

    // ─── Ciência clássica ──────────────────────────────────────────────────────────
    [
        'slug' => 'darwin-grandeza',
        'autor' => 'Charles Darwin', 'obra' => 'A Origem das Espécies, parágrafo final', 'ano' => 1859, 'genero' => 'ciência',
        'fonte' => 'Tradução do site a partir da 1.ª edição inglesa (John Murray, 1859, domínio público); Darwin Online.',
        'texto' => 'Há grandeza nesta visão da vida, com seus vários poderes, soprada originalmente em umas poucas formas ou em uma só; e, enquanto este planeta segue girando de acordo com a lei fixa da gravidade, de um começo tão simples evoluíram, e continuam evoluindo, formas sem fim, as mais belas e as mais maravilhosas.',
        'ideias' => [
            ['texto' => 'Há grandeza nesta visão da vida', 'chaves' => ['grandeza|grandioso|beleza', 'vida']],
            ['texto' => 'A vida começou em poucas formas, ou em uma só', 'chaves' => ['poucas|uma so|unica', 'formas|origem|soprada']],
            ['texto' => 'Enquanto o planeta gira segundo a lei da gravidade', 'chaves' => ['planeta|terra', 'gravidade|gira|girando']],
            ['texto' => 'De um começo simples', 'chaves' => ['simples|comeco simples']],
            ['texto' => 'Evoluíram e evoluem formas sem fim, belas e maravilhosas', 'chaves' => ['evoluiram|evolucao|evoluindo', 'belas|maravilhosas|infinitas|sem fim']],
        ],
    ],
    [
        'slug' => 'euclides-definicoes',
        'autor' => 'Euclides', 'obra' => 'Elementos, livro I, definições 1–4', 'ano' => -300, 'genero' => 'ciência',
        'fonte' => 'Tradução do site a partir do texto grego de Heiberg (domínio público).',
        'texto' => 'Ponto é aquilo que não tem partes. Linha é comprimento sem largura. As extremidades de uma linha são pontos. Linha reta é aquela que jaz igualmente em relação aos pontos sobre ela.',
        'ideias' => [
            ['texto' => 'Ponto é o que não tem partes', 'chaves' => ['ponto', 'partes|dimensao|divisao']],
            ['texto' => 'Linha é comprimento sem largura', 'chaves' => ['comprimento', 'largura']],
            ['texto' => 'As extremidades da linha são pontos', 'chaves' => ['extremidades|pontas|fim', 'pontos']],
            ['texto' => 'Reta é a linha que jaz igualmente com seus pontos', 'chaves' => ['reta', 'igualmente|igual|alinhad']],
        ],
    ],
    [
        'slug' => 'newton-primeira-lei',
        'autor' => 'Isaac Newton', 'obra' => 'Princípios Matemáticos da Filosofia Natural, Leis do Movimento', 'ano' => 1687, 'genero' => 'ciência',
        'fonte' => 'Tradução do site a partir do original latino (1687, domínio público); Projeto Gutenberg (tradução inglesa de Motte, 1729).',
        'texto' => 'Lei I. Todo corpo persevera em seu estado de repouso ou de movimento uniforme em linha reta, a não ser que seja obrigado a mudar esse estado por forças nele aplicadas. Lei II. A mudança do movimento é proporcional à força motriz aplicada e se faz na direção da linha reta em que essa força é aplicada.',
        'ideias' => [
            ['texto' => 'Todo corpo permanece em repouso ou movimento uniforme', 'chaves' => ['corpo', 'repouso|parado', 'movimento uniforme|uniforme|inercia']],
            ['texto' => 'Em linha reta', 'chaves' => ['linha reta|reta']],
            ['texto' => 'A não ser que forças o obriguem a mudar', 'chaves' => ['forcas|forca', 'mudar|alterar|obrigado']],
            ['texto' => 'A mudança do movimento é proporcional à força', 'chaves' => ['proporcional', 'forca motriz|forca']],
            ['texto' => 'Na direção em que a força é aplicada', 'chaves' => ['direcao|sentido']],
        ],
    ],

    // ─── Discursos e sermões ───────────────────────────────────────────────────────
    [
        'slug' => 'vieira-sal-da-terra',
        'autor' => 'Padre Antônio Vieira', 'obra' => 'Sermão de Santo Antônio aos Peixes', 'ano' => 1654, 'genero' => 'discurso',
        'fonte' => 'Pregado em São Luís do Maranhão (1654), impresso nos Sermões (1682); portal Domínio Público (MEC).',
        'texto' => 'Vós, diz Cristo, Senhor nosso, falando com os pregadores, sois o sal da terra: e chama-lhes sal da terra, porque quer que façam na terra o que faz o sal. O efeito do sal é impedir a corrupção; mas quando a terra se vê tão corrupta como está a nossa, havendo tantos nela que têm ofício de sal, qual será, ou qual pode ser a causa desta corrupção? Ou é porque o sal não salga, ou porque a terra se não deixa salgar.',
        'ideias' => [
            ['texto' => 'Cristo chamou os pregadores de sal da terra', 'chaves' => ['cristo|jesus', 'pregadores|padres', 'sal']],
            ['texto' => 'O efeito do sal é impedir a corrupção', 'chaves' => ['impedir|evitar|conservar', 'corrupcao|apodrecer']],
            ['texto' => 'Mas a terra está corrupta, mesmo com tantos que têm ofício de sal', 'chaves' => ['corrupta|corrompida', 'oficio|tantos|muitos']],
            ['texto' => 'Ou o sal não salga, ou a terra não se deixa salgar', 'chaves' => ['salga|salgar'], 'peso' => 2],
        ],
    ],
    [
        'slug' => 'rui-barbosa-igualdade',
        'autor' => 'Rui Barbosa', 'obra' => 'Oração aos Moços', 'ano' => 1921, 'genero' => 'discurso',
        'fonte' => 'Discurso de paraninfo na Faculdade de Direito de São Paulo (1921). Rui Barbosa morreu em 1923; portal Domínio Público (MEC).',
        'texto' => 'A regra da igualdade não consiste senão em quinhoar desigualmente aos desiguais, na medida em que se desigualam. Nesta desigualdade social, proporcionada à desigualdade natural, é que se acha a verdadeira lei da igualdade. Tratar com desigualdade a iguais, ou a desiguais com igualdade, seria desigualdade flagrante, e não igualdade real.',
        'ideias' => [
            ['texto' => 'Igualdade é tratar desigualmente os desiguais, na medida da desigualdade', 'chaves' => ['igualdade', 'desiguais|desigualmente'], 'peso' => 2],
            ['texto' => 'A desigualdade social proporcional à natural é a verdadeira lei da igualdade', 'chaves' => ['natural|natureza', 'proporcional|proporcionada|verdadeira']],
            ['texto' => 'Tratar iguais com desigualdade, ou desiguais com igualdade, é desigualdade flagrante', 'chaves' => ['flagrante|injustica|errado', 'iguais']],
        ],
    ],
    [
        'slug' => 'lincoln-gettysburg',
        'autor' => 'Abraham Lincoln', 'obra' => 'Discurso de Gettysburg', 'ano' => 1863, 'genero' => 'discurso',
        'fonte' => 'Tradução do site a partir da cópia Bliss (1864, domínio público); Biblioteca do Congresso dos EUA.',
        'texto' => 'Há oitenta e sete anos, nossos pais fizeram nascer neste continente uma nova nação, concebida na liberdade e dedicada à proposição de que todos os homens são criados iguais. Agora estamos empenhados numa grande guerra civil, que põe à prova se esta nação, ou qualquer nação assim concebida e assim dedicada, pode perdurar por muito tempo.',
        'ideias' => [
            ['texto' => 'Há oitenta e sete anos os pais fundaram uma nova nação', 'chaves' => ['oitenta|87|anos', 'nacao|pais', 'nova|nascer|fundaram|criaram']],
            ['texto' => 'Concebida na liberdade', 'chaves' => ['liberdade|livre']],
            ['texto' => 'Dedicada à ideia de que todos os homens são criados iguais', 'chaves' => ['iguais|igualdade', 'homens|pessoas|todos']],
            ['texto' => 'Agora travam uma grande guerra civil', 'chaves' => ['guerra']],
            ['texto' => 'Que testa se uma nação assim pode perdurar', 'chaves' => ['perdurar|durar|sobreviver|resistir|prova|testa']],
        ],
    ],
];
