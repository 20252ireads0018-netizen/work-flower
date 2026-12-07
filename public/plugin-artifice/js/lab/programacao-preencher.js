/*
 * Modo preencher do laboratório de programação: "complete os blocos" dos diagramas-modelo (fluxograma, UML e ER).
 * Cada item esconde o texto (ou uma linha) de um nó do modelo; a pessoa escreve o que falta e mais um dado
 * (tipo de bloco, visibilidade, tipo de relação, cardinalidade…). Respostas equivalentes ficam em `nome`/`aceitos`.
 * `ops: 'maior'|'menor'` = a resposta pode ter operadores (<, >=, ≠…), que viram palavras antes da correção ("i < n" = "i menor que n");
 * se a comparação vier no sentido contrário ao esperado, a resposta é marcada como sinal invertido (vale 0).
 */

const TERMINAL = ['início/fim', 'terminal', 'terminador', 'início ou fim', 'inicio fim', 'elipse'];
const ES = ['entrada/saída', 'entrada e saída', 'entrada ou saída', 'E/S', 'dados', 'paralelogramo'];
const ENTRADA = ['entrada', 'leitura', ...ES];
const SAIDA = ['saída', 'escrita', 'exibição', ...ES];
const DECISAO = ['decisão', 'condição', 'condicional', 'losango', 'se'];
const UM_N = ['1:N', '1 para N', 'um para muitos', '1-N', '1 para muitos', 'um para vários'];
const N_UM = ['N:1', 'N para 1', 'muitos para um', 'N-1', 'muitos para 1', 'vários para um'];

export const PREENCHER = {
    fluxo: {
        titulo: 'Complete o fluxograma',
        itens: [
            { id: 'i', ocultar: 'tudo', pergunta: 'O que está escrito no primeiro bloco?', nome: ['Início', 'inicio', 'começo', 'start', 'iniciar'],
              campos: [{ rotulo: 'Tipo de bloco', aceitos: TERMINAL }], explicacao: 'O terminal (retângulo arredondado) marca o início e o fim do algoritmo.' },
            { id: 'ler', ocultar: 'tudo', pergunta: 'Que comando falta aqui? (o cálculo seguinte usa nota1 e nota2)',
              nome: ['Ler nota1, nota2', 'ler nota1 e nota2', 'leia nota1 e nota2', 'leia nota1, nota2', 'ler as notas', 'ler notas', 'ler as duas notas', 'entrada nota1 nota2', 'receber nota1 e nota2'],
              campos: [{ rotulo: 'Tipo de bloco', aceitos: ENTRADA }], explicacao: 'O paralelogramo é entrada/saída: aqui o programa lê os dados do usuário.' },
            { id: 'calc', ocultar: 'tudo', pergunta: 'Que cálculo falta? (a próxima decisão compara a média)',
              nome: ['media ← (nota1 + nota2) / 2', 'media = (nota1 + nota2) / 2', 'media=(nota1+nota2)/2', 'media <- (nota1 + nota2) / 2', 'media recebe (nota1 + nota2) / 2', 'calcular a media', 'calcular media', 'media (nota1 + nota2) / 2'],
              campos: [{ rotulo: 'Tipo de bloco', aceitos: ['processo', 'processamento', 'atribuição', 'cálculo', 'retângulo'] }],
              explicacao: 'Processo (retângulo): uma atribuição. Média aritmética de duas notas = soma ÷ 2.' },
            { id: 'dec', ocultar: 'tudo', ops: 'maior', pergunta: 'Qual é a condição deste losango? (o "sim" escreve "Aprovado"; a regra está no comentário)',
              nome: ['media maior ou igual a 7', 'nota maior ou igual a 7', 'media maior que 6,9', 'media não menor que 7'],
              campos: [{ rotulo: 'Tipo de bloco', aceitos: DECISAO }], explicacao: 'Decisão: a condição é verdadeira (sim) ou falsa (não). ≥ 7 inclui o próprio 7.' },
            { id: 'ap', ocultar: 'tudo', pergunta: 'O que o algoritmo faz quando a primeira condição é verdadeira?',
              nome: ['Escrever "Aprovado"', 'escrever aprovado', 'escreva aprovado', 'imprimir aprovado', 'mostrar aprovado', 'exibir aprovado', 'aprovado'],
              campos: [{ rotulo: 'Tipo de bloco', aceitos: SAIDA }], explicacao: 'Saída de dados: mostra o resultado na tela.' },
            { id: 'rec', ocultar: 'tudo', ops: 'maior', pergunta: 'Qual é a segunda condição? (o "sim" leva à recuperação)',
              nome: ['media maior ou igual a 5', 'nota maior ou igual a 5', 'media maior que 4,9'],
              campos: [{ rotulo: 'Tipo de bloco', aceitos: DECISAO }], explicacao: 'Só chega aqui quem tem média < 7; se for ≥ 5, vai para a recuperação.' },
            { id: 're', ocultar: 'tudo', pergunta: 'O que é escrito quando a média fica entre 5 e 6,9?',
              nome: ['Escrever "Recuperação"', 'escrever recuperação', 'escreva recuperação', 'imprimir recuperação', 'mostrar recuperação', 'recuperação'],
              campos: [{ rotulo: 'Tipo de bloco', aceitos: SAIDA }], explicacao: 'Outra saída de dados.' },
            { id: 'rp', ocultar: 'tudo', pergunta: 'O que é escrito quando as duas condições são falsas?',
              nome: ['Escrever "Reprovado"', 'escrever reprovado', 'escreva reprovado', 'imprimir reprovado', 'mostrar reprovado', 'reprovado'],
              campos: [{ rotulo: 'Tipo de bloco', aceitos: SAIDA }], explicacao: 'Caminho do "não" das duas decisões: média < 5.' },
            { id: 'f', ocultar: 'tudo', pergunta: 'O que está escrito no último bloco?', nome: ['Fim', 'final', 'fim do algoritmo', 'end', 'terminar'],
              campos: [{ rotulo: 'Tipo de bloco', aceitos: TERMINAL }], explicacao: 'Todo caminho do fluxograma termina no terminal de fim.' },
        ],
    },
    uml: {
        titulo: 'Complete o diagrama de classes',
        cards: true,
        itens: [
            { id: 'usu', ocultar: { linha: 0, por: '?' }, pergunta: 'Qual é o nome desta classe? (Aluno e Professor herdam dela; tem id, nome e email)',
              nome: ['Usuario', 'usuário', 'Usuario {abstrata}', 'pessoa', 'leitor'],
              campos: [{ rotulo: 'Ela é concreta ou abstrata?', aceitos: ['abstrata', 'classe abstrata', 'abstract'] }],
              explicacao: 'Usuario é abstrata: só existem alunos e professores, que especializam a classe (herança).' },
            { id: 'alu', ocultar: { linha: 2, por: '- ?: String' }, pergunta: 'Qual atributo identifica o aluno na escola?',
              nome: ['matricula', 'matrícula', 'numero de matricula', 'ra', 'registro academico'],
              campos: [{ rotulo: 'Visibilidade do símbolo "-"', aceitos: ['privado', 'private', 'privada'] }],
              explicacao: '"-" é privado, "+" público, "#" protegido e "~" de pacote.' },
            { id: 'pro', ocultar: { linha: 0, por: '?' }, pergunta: 'Que classe é esta? (tem SIAPE e pode pegar até 8 livros)',
              nome: ['Professor', 'docente', 'professora'],
              campos: [{ rotulo: 'Relação com a classe de cima (seta com triângulo vazio)', aceitos: ['herança', 'generalização', 'especialização', 'extends', 'herda', 'é um'] }],
              explicacao: 'Seta com triângulo vazio = herança/generalização: Professor é um Usuario.' },
            { id: 'emp', ocultar: { linha: 0, por: '?' }, pergunta: 'Que classe é esta? (tem data de saída, data prevista e multa)',
              nome: ['Emprestimo', 'empréstimo', 'emprestimos'],
              campos: [{ rotulo: 'Quantos empréstimos um usuário pode ter? (multiplicidade)', aceitos: ['0..N', '0..*', '*', 'zero ou mais', 'vários', 'muitos', 'N', '0 a N', '0..n'] }],
              explicacao: 'Um usuário pode ter de zero a vários empréstimos (0..N, também escrito 0..*); cada empréstimo é feito por exatamente 1 usuário.' },
            { id: 'liv', ocultar: { linha: 0, por: '?' }, pergunta: 'Que classe é esta? (tem ISBN, título e autores)',
              nome: ['Livro', 'obra', 'titulo'],
              campos: [{ rotulo: 'Relação com Exemplar (losango cheio)', aceitos: ['composição', 'composicao', 'agregação forte', 'agregacao forte'] }],
              explicacao: 'Losango cheio = composição: os exemplares não existem sem o livro. Losango vazio seria agregação.' },
            { id: 'exe', ocultar: { linha: 0, por: '?' }, pergunta: 'Que classe é esta? (cada cópia física de um livro, com código e estado)',
              nome: ['Exemplar', 'cópia', 'copia do livro', 'exemplares'],
              campos: [{ rotulo: 'Quantos exemplares tem um livro? (multiplicidade)', aceitos: ['1..N', '1..*', 'um ou mais', 'pelo menos um', '1 ou mais', '1 a N', '1..n'] }],
              explicacao: 'Cada livro tem 1 ou mais exemplares (1..N); cada exemplar é de 1 livro.' },
            { id: 'est', ocultar: { linha: 0, por: '?' }, pergunta: 'Qual é o nome deste tipo? (valores DISPONIVEL, EMPRESTADO, EXTRAVIADO)',
              nome: ['EstadoExemplar', 'estado do exemplar', 'estado exemplar', 'estado', 'situacao do exemplar', 'status'],
              campos: [{ rotulo: 'Que tipo de elemento UML é?', aceitos: ['enumeração', 'enum', 'enumeracao', 'enumerado'] }],
              explicacao: 'Enumeração: tipo com um conjunto fixo de valores possíveis.' },
            { id: 'ie', ocultar: { linha: 0, por: '?' }, pergunta: 'Qual é o nome desta interface? (operações emprestar e devolver)',
              nome: ['Emprestavel', 'emprestável', 'Emprestaveis', 'IEmprestavel'],
              campos: [{ rotulo: 'Que classe a implementa (linha tracejada)?', aceitos: ['Exemplar'] }],
              explicacao: 'Linha tracejada com triângulo = realização: Exemplar implementa a interface Emprestavel.' },
        ],
    },
    er: {
        titulo: 'Complete o modelo ER',
        cards: true,
        itens: [
            { id: 'cli', ocultar: { linha: 0, por: '?' }, pergunta: 'Que entidade é esta? (tem nome, email, CPF e faz pedidos)',
              nome: ['Cliente', 'clientes', 'comprador', 'consumidor'],
              campos: [{ rotulo: 'Cliente × Cidade ("mora em"): cardinalidade', aceitos: N_UM }],
              explicacao: 'Muitos clientes moram em uma cidade (N:1); por isso a FK cidade_id fica em Cliente.' },
            { id: 'ped', ocultar: { linha: 2, por: 'FK ?' }, pergunta: 'Qual chave estrangeira liga o pedido a quem o fez?',
              nome: ['cliente_id', 'id_cliente', 'idcliente', 'clienteid', 'cliente id', 'FK cliente_id'],
              campos: [{ rotulo: 'Cliente × Pedido ("faz"): cardinalidade', aceitos: UM_N }],
              explicacao: 'Um cliente faz vários pedidos (1:N): a FK fica no lado N (Pedido).' },
            { id: 'item', ocultar: { linha: 0, por: '?' }, pergunta: 'Que entidade é esta? (liga pedido e produto, com quantidade e preço)',
              nome: ['ItemPedido', 'item pedido', 'item do pedido', 'itens do pedido', 'item de pedido', 'itenspedido'],
              campos: [{ rotulo: 'Que tipo de chave primária ela tem?', aceitos: ['composta', 'chave composta', 'PK composta', 'chave primária composta'] }],
              explicacao: 'A PK é composta (pedido_id + produto_id), e cada parte também é FK: é a tabela associativa do N:N entre Pedido e Produto.' },
            { id: 'pro', ocultar: { linha: 0, por: '?' }, pergunta: 'Que entidade é esta? (tem preço e estoque)',
              nome: ['Produto', 'produtos', 'mercadoria'],
              campos: [{ rotulo: 'Produto × Categoria ("pertence"): cardinalidade', aceitos: N_UM }],
              explicacao: 'Vários produtos pertencem a uma categoria (N:1): FK categoria_id em Produto.' },
            { id: 'cid', ocultar: { linha: 0, por: '?' }, pergunta: 'Que entidade é esta? (tem nome e UF)',
              nome: ['Cidade', 'cidades', 'municipio', 'município'],
              campos: [{ rotulo: 'Atributo chave primária', aceitos: ['id', 'PK id', 'codigo', 'id_cidade'] }],
              explicacao: 'PK id identifica cada cidade; Cliente guarda esse valor em cidade_id.' },
            { id: 'faz', ocultar: 'tudo', pergunta: 'Qual é o verbo do relacionamento entre Cliente e Pedido?',
              nome: ['faz', 'realiza', 'efetua', 'fazer', 'emite', 'cria'],
              campos: [{ rotulo: 'Cardinalidade (Cliente:Pedido)', aceitos: UM_N }],
              explicacao: 'Relacionamentos (losangos) têm nome de verbo; um cliente faz N pedidos.' },
            { id: 'cont', ocultar: 'tudo', pergunta: 'Qual é o verbo do relacionamento entre Pedido e ItemPedido?',
              nome: ['contém', 'contem', 'possui', 'tem', 'inclui', 'compõe'],
              campos: [{ rotulo: 'Cardinalidade (Pedido:ItemPedido)', aceitos: UM_N }],
              explicacao: 'Um pedido contém um ou mais itens (1:N).' },
            { id: 'mora', ocultar: 'tudo', pergunta: 'Qual é o relacionamento entre Cliente e Cidade?',
              nome: ['mora em', 'reside em', 'mora', 'reside', 'vive em', 'pertence a'],
              campos: [{ rotulo: 'Cardinalidade (Cliente:Cidade)', aceitos: N_UM }],
              explicacao: 'Vários clientes moram na mesma cidade (N:1).' },
            { id: 'per', ocultar: 'tudo', pergunta: 'Qual é o relacionamento entre Produto e Categoria?',
              nome: ['pertence', 'pertence a', 'faz parte de', 'é de', 'classificado em', 'está em'],
              campos: [{ rotulo: 'Cardinalidade (Produto:Categoria)', aceitos: N_UM }],
              explicacao: 'Cada produto pertence a uma categoria; uma categoria tem vários produtos.' },
        ],
    },
};

/** Texto do nó com a parte perguntada escondida. */
export function mascarar(texto, ocultar) {
    if (ocultar === 'tudo') return '?';
    const l = String(texto).split('\n');
    if (l[ocultar.linha] != null) l[ocultar.linha] = ocultar.por;
    return l.join('\n');
}

/** Troca operadores por palavras para comparar "i < n" com "i menor que n". */
export function operadoresEmPalavras(s) {
    return String(s)
        .replace(/>=|≥|=>/g, ' maior ou igual a ').replace(/<=|≤|=</g, ' menor ou igual a ')
        .replace(/!=|≠|<>/g, ' diferente de ').replace(/==/g, ' igual a ')
        .replace(/>/g, ' maior que ').replace(/</g, ' menor que ')
        .replace(/\s+/g, ' ').trim();
}

/** true quando a condição compara no sentido contrário ao esperado ("menor" quando a resposta é "maior ou igual"). */
export function sentidoTrocado(texto, esperado) {
    const t = String(texto).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const oposto = esperado === 'maior' ? 'menor' : 'maior';
    const palavras = t.split(/[^a-z]+/);
    return palavras.includes(oposto) && !palavras.some((p, i) => p === oposto && palavras[i - 1] === 'nao');
}
