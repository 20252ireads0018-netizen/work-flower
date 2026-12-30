/* Work Flower · áreas Carteira e Negócios (a mesma página, areas/carteira/index, com cfg.modo)
   Carteira: carteira individual, investimentos, tarefas e quadro livre (com o cartão Projetos de quem usava a antiga aba Trabalho).
   Negócios: negócios (vendas e caixa), clientes, documentos, loja e marketplaces, equipe, tarefas e quadro livre.
   Depende de quadro.js e documentos.js (carregue antes). A lógica de documentos fica em documentos.js. */
(function () {
    'use strict';

    const Q = window.WFQuadro;
    const D = window.WFDocs;
    const { iso, hoje, uid, r1, num, norm, dataBR } = Q.util;
    const PALETA = Q.PALETA;

    const brl = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const mesIni = () => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth(), 1)); };
    const somaDias = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
    const filtroVazio = () => ({ dia: '', mes: '', canal: '', min: '', max: '' });
    const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    const FORMATOS = [
        { id: 'marketplace', nome: 'Marketplace', canais: ['Mercado Livre', 'Shopee', 'Amazon', 'Magalu'] },
        { id: 'presencial', nome: 'Venda presencial', canais: ['Balcão', 'Delivery', 'Encomenda'] },
        { id: 'online', nome: 'Loja própria online', canais: ['Site', 'Instagram', 'WhatsApp'] },
        { id: 'servico', nome: 'Serviços', canais: ['Contrato', 'Avulso'] },
    ];
    const CATS_CUSTO = ['Fixo', 'Variável', 'Tráfego', 'Impostos e taxas'];
    const TIPOS_INVEST = ['Ação', 'FII', 'Fiagro', 'FI-Infra', 'ETF', 'BDR', 'Renda fixa', 'Cripto', 'Outro'];
    /* Tipos com ticker na B3 (cotação, dividendos e indicadores pela brapi). */
    const TIPOS_BOLSA = ['Ação', 'FII', 'Fiagro', 'FI-Infra', 'ETF', 'BDR'];
    /* Tipo do mercado (App\Support\Mercado::TIPOS) → tipo da carteira. */
    const TIPO_MERCADO = { fii: 'FII', fiagro: 'Fiagro', fiinfra: 'FI-Infra', etf: 'ETF', acao: 'Ação', bdr: 'BDR' };
    const NOMES_MERCADO = { todos: 'Todos', fii: 'FIIs', fiagro: 'Fiagro', fiinfra: 'FI-Infra', acao: 'Ações', etf: 'ETFs', bdr: 'BDRs' };
    const CORES_SIM = ['#60a5fa', '#f59e0b', '#4ade80', '#f472b6'];

    /* O que cada tipo de ativo faz e as suposições padrão da projeção automática (% ao ano, todas editáveis por ativo).
       Usadas só quando não há dado de mercado (DY dos últimos 12 meses) nem valor informado pela pessoa. */
    const PERFIL_INVEST = {
        'FII': { dy: 10, val: 1, txt: 'Fundo imobiliário: paga rendimentos todo mês (aluguéis ou juros de recebíveis), isentos de IR para pessoa física. Reinvestindo, a renda cresce como bola de neve.' },
        'Fiagro': { dy: 12, val: 0, txt: 'Fundo do agronegócio: rendimentos mensais de terras, CRAs e recebíveis do agro, em geral isentos de IR para pessoa física.' },
        'FI-Infra': { dy: 11, val: 0, txt: 'Fundo de infraestrutura: investe em debêntures incentivadas e distribui juros periódicos, isentos de IR para pessoa física.' },
        'Ação': { dy: 6, val: 6, txt: 'Ação: você vira sócio da empresa. Ganha com a valorização e com dividendos e JCP quando ela distribui lucro.' },
        'ETF': { dy: 0, val: 8, txt: 'ETF: uma cesta que segue um índice (ex.: Ibovespa, S&P 500). O ganho vem da valorização; quase todos reinvestem os proventos sozinhos.' },
        'BDR': { dy: 1, val: 8, txt: 'BDR: recibo de uma ação estrangeira negociado na B3. Acompanha a ação lá fora e o dólar, com poucos dividendos.' },
        'Renda fixa': { dy: 0, val: 10.5, taxa: true, txt: 'Renda fixa: rende juros compostos pela taxa contratada (prefixada, % do CDI ou IPCA+). A taxa ao ano é aplicada mês a mês.' },
        'Cripto': { dy: 0, val: 0, txt: 'Cripto: não paga renda; o resultado vem só da variação do preço, que é muito volátil. Informe a valorização que quer testar.' },
        'Outro': { dy: 0, val: 0, txt: 'Informe o rendimento (DY) e a valorização ao ano que quer testar.' },
    };
    const TIPOS_RENDA = ['FII', 'Fiagro', 'FI-Infra'];
    const HORIZONTES = [1, 5, 10, 20];

    /** Projeção mês a mês (a mesma conta de App\Support\SimuladorInvest): valorização composta, dividendos pelo DY
     *  (reinvestidos ou não) e aporte mensal. p = { inicial, mensal, meses, dy, val, reinvestir, alvo } (dy e val em % a.a.). */
    function projetar(p) {
        const meses = Math.max(1, Math.min(600, Math.round(Number(p.meses) || 1)));
        const dm = Math.max(0, Number(p.dy) || 0) / 100 / 12;
        const g = Math.pow(1 + Math.max(-90, Number(p.val) || 0) / 100, 1 / 12) - 1;
        const mensal = Math.max(0, Number(p.mensal) || 0), alvo = Math.max(0, Number(p.alvo) || 0);
        let pat = Math.max(0, Number(p.inicial) || 0), aportado = pat, recebido = 0, renda = 0, mesAlvo = null;
        const serie = [];
        for (let m = 1; m <= meses; m++) {
            pat *= 1 + g;
            renda = pat * dm;
            recebido += renda;
            if (p.reinvestir) pat += renda;
            pat += mensal; aportado += mensal;
            if (mesAlvo === null && alvo > 0 && renda >= alvo) mesAlvo = m;
            serie.push({ mes: m, patrimonio: pat, renda, aportado });
        }
        const passo = Math.ceil(meses / 120);
        const r2 = n => Math.round(n * 100) / 100;
        return {
            dy: r2(Number(p.dy) || 0), valorizacao: r2(Number(p.val) || 0),
            patrimonioFinal: r2(pat), aportado: r2(aportado), dividendosRecebidos: r2(recebido), rendaMensalFinal: r2(renda),
            // o que veio só dos juros compostos (valorização + dividendos), além do que foi aportado
            ganho: r2(pat + (p.reinvestir ? 0 : recebido) - aportado),
            mesesAteAlvo: mesAlvo, patrimonioParaAlvo: alvo > 0 && dm > 0 ? r2(alvo / dm) : null,
            serie: serie.filter(s => s.mes % passo === 0 || s.mes === meses)
                .map(s => ({ mes: s.mes, patrimonio: r2(s.patrimonio), renda: r2(s.renda), aportado: r2(s.aportado) })),
        };
    }
    const CACHE_PROJ = new Map(); // projeções já calculadas (fora do estado reativo do Alpine)
    const vazio = v => v === null || v === undefined || String(v).trim() === '';

    /* Posição inicial dos itens (área de 1088 px de largura). O usuário muda tudo. */
    const PADRAO = {
        carteira: {
            'cart-resumo': { x: 0, y: 0, w: 1088, h: 150 },
            'cart-contas': { x: 0, y: 166, w: 340, h: 460 },
            'cart-novo': { x: 356, y: 166, w: 340, h: 460 },
            'cart-cats': { x: 712, y: 166, w: 376, h: 460 },
            'cart-relatorio': { x: 0, y: 642, w: 1088, h: 560 },
            'cart-portfolio': { x: 0, y: 1218, w: 540, h: 230 },
        },
        invest: {
            'inv-resumo': { x: 0, y: 0, w: 1088, h: 230 },
            'inv-novo': { x: 0, y: 246, w: 340, h: 640 },
            'inv-lista': { x: 356, y: 246, w: 732, h: 640 },
            'inv-radar': { x: 0, y: 902, w: 1088, h: 380 },
            'inv-renda': { x: 0, y: 1298, w: 1088, h: 560 },
            'inv-filtro': { x: 0, y: 1874, w: 1088, h: 620 },
            'inv-simulador': { x: 0, y: 2510, w: 1088, h: 700 },
        },
        negocios: {
            'neg-negocios': { x: 0, y: 0, w: 340, h: 490 },
            'neg-resumo': { x: 356, y: 0, w: 732, h: 190 },
            'neg-lanc': { x: 356, y: 206, w: 732, h: 284 },
            'neg-caixa': { x: 0, y: 506, w: 540, h: 520 },
            'neg-dash': { x: 556, y: 506, w: 532, h: 520 },
            'neg-conexoes': { x: 0, y: 1042, w: 1088, h: 380 },
            'neg-api': { x: 0, y: 1438, w: 1088, h: 560 },
        },
        tarefas: {
            'tarefa-form': { x: 0, y: 0, w: 340, h: 440 },
            'tarefa-lista': { x: 356, y: 0, w: 732, h: 520 },
        },
        docs: {
            'doc-lista': { x: 0, y: 0, w: 232, h: 520 },
            'doc-editor': { x: 248, y: 0, w: 400, h: 860 },
            'doc-previa': { x: 664, y: 0, w: 424, h: 860 },
        },
        clientes: {
            'cli-lista': { x: 0, y: 0, w: 1088, h: 520 },
        },
        livre: {},
    };
    /* Cartão "Projetos" da antiga aba Trabalho: aparece no Quadro livre só para quem tinha projetos (ver carregar). */
    const PROJETOS_NO_LIVRE = { x: 0, y: 0, w: 1088, h: 440 };

    /* Abas de cada modo (as de Negócios saíram da Carteira em 04/11/2026; os dados antigos continuam guardados lá).
       As abas "Trabalho" e "Mapa mental" saíram em 09/11/2026: os cartões delas foram para o Quadro livre
       (App\Support\AbasRetiradas, no servidor, ao abrir a página). */
    const ABAS_DO_MODO = {
        carteira: ['tarefas', 'carteira', 'invest', 'livre'],
        negocios: ['negocios', 'produtos', 'clientes', 'docs', 'loja', 'equipe', 'calls', 'integracoes', 'tarefas', 'livre'],
    };

    /* Abas de Negócios com página comum (sem quadro de cartões soltos): sem "Reorganizar" e "+ Bloco". */
    const ABAS_SEM_QUADRO = ['loja', 'equipe', 'produtos', 'calls', 'integracoes'];

    const csrf = () => document.querySelector('meta[name="csrf-token"]')?.content || '';
    /* Pedido JSON ao servidor (catálogo de produtos). O catálogo é sempre da conta logada: X-WF-Dono vazio. */
    async function pedirJson(url, metodo = 'GET', corpo = null) {
        const h = { Accept: 'application/json', 'X-WF-Dono': '', 'X-CSRF-TOKEN': csrf() };
        if (corpo && !(corpo instanceof FormData)) { h['Content-Type'] = 'application/json'; corpo = JSON.stringify(corpo); }
        const r = await fetch(url, { method: metodo, credentials: 'same-origin', headers: h, body: corpo });
        let j = {};
        try { j = await r.json(); } catch { /* resposta sem JSON */ }
        if (!r.ok) {
            const erros = j.errors ? Object.values(j.errors).flat() : [];
            throw new Error(j.erro || erros[0] || j.message || 'Não deu certo agora. Tente de novo.');
        }
        return j;
    }
    const produtoVazio = () => ({ id: null, nome: '', sku: '', tipo: 'produto', categoria: '', preco: '', custo: '', estoque: '', descricao: '', na_loja: true, foto: null, tirar_foto: false });

    /* ================= estado inicial ================= */
    function completar(e) {
        e.layout ??= {}; e.blocos ??= [];
        e.contas ??= [{ id: uid(), nome: 'Carteira', banco: 'Dinheiro', inicial: 0, cor: PALETA[1] }];
        e.cats ??= ['Moradia', 'Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Educação', 'Salário', 'Outros'];
        e.lanc ??= []; e.invest ??= []; e.radar ??= [];
        e.negocios ??= []; e.negAtivo ??= null;
        e.projetos ??= []; e.docs ??= []; e.docAtivo ??= null;
        e.clientes ??= [];
        // mensagens prontas para WhatsApp: {nome}, {primeiro_nome} e {loja} são trocados pelo cliente na hora
        e.msgModelos ??= [
            { id: 'm1', nome: 'Boas-vindas', texto: 'Olá, {primeiro_nome}! Obrigado por comprar com a gente. Qualquer dúvida, é só chamar por aqui.' },
            { id: 'm2', nome: 'Pedido pronto', texto: 'Oi, {primeiro_nome}! Seu pedido está pronto. Quando fica bom para você receber ou retirar?' },
            { id: 'm3', nome: 'Lembrete de pagamento', texto: 'Olá, {primeiro_nome}, tudo bem? Passando para lembrar do pagamento do seu pedido. Se já pagou, pode desconsiderar.' },
            { id: 'm4', nome: 'Novidade', texto: 'Oi, {primeiro_nome}! Chegaram novidades na {loja}. Quer que eu te mande as fotos?' },
        ];
        e.docs.forEach(d => D.migrar(d));   // documentos antigos ganham os novos campos sem perder nada
        // conta nova não ganha mais o mapa mental inicial (a aba saiu); o mapa mental continua no "+ Bloco"
        e.mapaSemeado = true;
        return e;
    }

    function lerCfg() {
        try {
            const c = JSON.parse(document.getElementById('carteira-cfg').textContent);
            c.dados = Array.isArray(c.dados) ? {} : (c.dados || {});
            return c;
        } catch { return { url: '', cotacao: '', dados: {}, tarefas: [] }; }
    }

    function carregar(cfg) {
        let e = null;
        try { if (cfg.dados.estado) e = JSON.parse(cfg.dados.estado); } catch { /* usa o padrão */ }
        return completar(e || {});
    }

    /* ================= componente da página ================= */
    window.carteiraAbas = function () {
        const cfg = lerCfg();
        const MODO = cfg.modo === 'negocios' ? 'negocios' : 'carteira';
        const estado = carregar(cfg);
        // projetos da antiga aba Trabalho: o cartão fica no Quadro livre (só na Carteira e só para quem tem projetos)
        const projetosNoLivre = MODO === 'carteira' && estado.projetos.length > 0;
        if (projetosNoLivre) PADRAO.livre.projetos = { ...PROJETOS_NO_LIVRE };
        const imagens = {};
        Object.keys(cfg.dados).filter(k => k.startsWith('img.')).forEach(k => {
            try { imagens[k.slice(4)] = JSON.parse(cfg.dados[k]); } catch { /* ignora */ }
        });

        return {
            ...Q.estadoUI(),
            ...Q.metodos(PADRAO),
            ...D.estadoUI(),
            ...D.metodos(),
            cfg, estado, imagens, tarefas: cfg.tarefas || [], projetosNoLivre,
            paleta: PALETA, formatos: FORMATOS, tiposInvest: TIPOS_INVEST,
            fontes: D.FONTES_LISTA,
            colunas: [{ id: 'fazer', nome: 'A fazer' }, { id: 'andando', nome: 'Em andamento' }, { id: 'feito', nome: 'Concluído' }],
            modo: MODO,
            aba: MODO === 'negocios' ? 'negocios' : 'carteira',
            abas: [
                { id: 'tarefas', nome: 'Tarefas', icone: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>' },
                { id: 'carteira', nome: 'Carteira', icone: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>' },
                { id: 'invest', nome: 'Investimentos', icone: '<path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/>' },
                { id: 'negocios', nome: 'Negócios', icone: '<path d="M4 9l1-5h14l1 5M4 9h16v11H4zM9 20v-6h6v6"/>' },
                { id: 'docs', nome: 'Documentos', icone: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>' },
                { id: 'livre', nome: 'Quadro livre', icone: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="4" rx="1.5"/><rect x="13" y="10" width="7" height="10" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/>' },
                { id: 'produtos', nome: 'Produtos', icone: '<path d="M3.5 7.5L12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5L12 12l8.5-4.5M12 12v9"/>' },
                { id: 'clientes', nome: 'Clientes', icone: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.7 3.1 2.5 3.5 5.2"/>' },
                { id: 'loja', nome: 'Loja e marketplaces', icone: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>' },
                { id: 'equipe', nome: 'Equipe', icone: '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="10" r="2.2"/><circle cx="19" cy="10" r="2.2"/><path d="M6.5 20c.6-3.4 2.8-5.5 5.5-5.5s4.9 2.1 5.5 5.5M1.5 19c.3-2 1.5-3.4 3.5-3.6M22.5 19c-.3-2-1.5-3.4-3.5-3.6"/>' },
                { id: 'calls', nome: 'Calls', icone: '<rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="M15.5 10.5l6-3.5v10l-6-3.5"/>' },
                { id: 'integracoes', nome: 'Integrações', icone: '<path d="M9 7V3M15 7V3M7 7h10v4a5 5 0 0 1-10 0z"/><path d="M12 16v5"/>' },
            ].filter(a => ABAS_DO_MODO[MODO].includes(a.id)).sort((a, b) => ABAS_DO_MODO[MODO].indexOf(a.id) - ABAS_DO_MODO[MODO].indexOf(b.id)),
            tiposBloco: [
                { id: 'texto', nome: 'Campo de texto' }, { id: 'tabela', nome: 'Tabela' },
                { id: 'lista', nome: 'Lista de itens' }, { id: 'imagem', nome: 'Imagem' },
                { id: 'mapa', nome: 'Mapa mental' },
            ],

            // formulários
            fl: { per: 'mes', tipo: 'todos', cat: '', conta: '' },
            ln: { tipo: 'gasto', valor: '', cat: '', conta: '', d: hoje(), desc: '' }, lnErro: '', novaCat: '',
            cc: { nome: '', banco: '', inicial: '' }, ccErro: '',
            iv: { nome: '', tipo: 'Ação', qtd: '', pm: '', atual: '', dy: '', val: '', aporte: '', reinv: true }, ivErro: '',
            projAberto: {}, projAnos: 10,
            rd: { ticker: '', tese: '', alvo: '' },
            // Investimentos › mercado (brapi, com cache no servidor): dados dos ativos da carteira, filtro e simulador
            mk: { dados: {}, carregando: false, token: null, erro: '', iniciado: false },
            scr: { f: { tipo: 'fii', setor: '', busca: '', liq_min: '', dy_min: '', dy_max: '', pvp_min: '', pvp_max: '', ordem: 'liquidez' },
                   itens: [], total: 0, semDados: 0, pendentes: 0, setores: [], carregando: false, erro: '', aberto: null, voltas: 0, feito: false },
            sim: { inicial: '1000', mensal: '500', anos: '10', reinvestir: true, alvo: '1000',
                   ativos: [{ ticker: '', dy: '', valorizacao: '' }], res: [], erros: [], carregando: false, erro: '' },
            tiposMercado: NOMES_MERCADO, coresSim: CORES_SIM,
            nv: { nome: '', formato: 'marketplace' }, nvErro: '',
            mv: { modo: 'venda', d: hoje(), item: '', valor: '', canal: '', cat: 'Variável', produto: '', qtd: 1 }, mvErro: '', mvEnviando: false,
            // cadastro aberto dentro do cartão "Lançar venda ou custo": '' (lançamento), 'produtos', 'canais' ou 'cats'
            cad: { aberto: '', nome: '', editando: null, texto: '', erro: '', busca: '' },
            // catálogo de produtos (Negócios › Produtos), carregado do servidor; lojaVendas = pedidos pagos da loja
            prod: { lista: [], cats: [], carregado: false, erro: '', busca: '', cat: '', form: produtoVazio(), salvando: false, temLoja: false, aberto: false },
            lojaVendas: [], lojaNome: null,
            semQuadro: ABAS_SEM_QUADRO,
            cn: { tipo: 'marketplace', nome: '', gasto: '', nota: '' },
            novoProj: '',
            cl: { nome: '', contato: '', tags: '' }, clErro: '', clBusca: '',
            zap: { aberto: false, cli: null, modelo: '', texto: '', fila: [], editar: false },
            zo: { carregado: false, configurado: false, falta: [], eDono: false, config: null, webhook: '', conversas: [], painel: false,
                  form: { phone_number_id: '', waba_id: '', access_token: '', app_secret: '', verify_token: '' }, salvando: false, erroCfg: '', okCfg: '',
                  conversa: null, msgs: [], erro: '', enviando: false, modelos: null, erroModelos: '', modelo: '', params: [] },

            // filtros de Negócios (dia ou mês, canal e valor): valem no resumo, no fluxo de caixa e no dashboard
            fn: filtroVazio(),

            // "Conectar seu sistema" (NegociosApiController): a chave só aparece logo depois de gerada
            api: { carregado: false, ligado: false, chave: '', base: '', ling: 'curl', ocupado: false, erro: '', ok: '' },

            init() {
                const guardada = sessionStorage.getItem(MODO + '.aba');
                this.aba = this.abas.some(a => a.id === guardada) ? guardada : this.aba;
                this.$watch('aba', v => { sessionStorage.setItem(MODO + '.aba', v); this.menuBloco = false; });
                // avisa o ambiente (partials/ambiente) de qual setor está aberto: cada aba pode ter fundo e música próprios
                const avisarSetor = () => { const a = (this.abas).find(x => x.id === this.aba); window.wfSetorAtual = { id: this.aba || '', nome: a ? a.nome : '' }; window.dispatchEvent(new CustomEvent('wf-setor', { detail: window.wfSetorAtual })); };
                this.$watch('aba', avisarSetor); avisarSetor();
                this.$watch('aba', v => { if (v === 'invest') this.iniciarInvest(); });
                // o simulador refaz a conta sozinho enquanto a pessoa digita; o "Novo ativo" busca o DY do ticker digitado
                this.$watch('simChave()', () => { clearTimeout(this._simT); this._simT = setTimeout(() => this.simular(true), 450); });
                this.$watch('iv.nome', () => { clearTimeout(this._ivT); this._ivT = setTimeout(() => this.dadosDoTicker(), 600); });
                if (this.aba === 'invest') this.$nextTick(() => this.iniciarInvest());
                this.zTop = this.maiorZ();
                this.ln.conta = this.estado.contas[0]?.id || '';
                this.$watch('estado', () => this.agendar());
                this.$watch('estado.negAtivo', () => { this.fn.canal = ''; this.limparCad(); this.ajustarCat(); }); // canais e categorias são de cada negócio
                this.initQuadro();
                this.zapIniciar();

                const urgente = () => { if (this.salvo === 'pendente') this.gravarEstado(); };
                document.addEventListener('visibilitychange', () => { if (document.hidden) urgente(); });
                window.addEventListener('pagehide', urgente);
                if (!this.cfg.dados.estado) this.agendar();
                if (MODO === 'negocios' && this.cfg.produtos) { this.carregarProdutos(); this.carregarVendasLoja(); }
            },

            hoje, uid, brl, num,
            /* Páginas comuns (Produtos, Loja, Equipe) ficam na mesma coluna do título: a área do quadro ocupa a janela
               inteira (quadro.js, ox = onde a coluna começa), então elas voltam para dentro dela e não esticam. */
            estiloPagina() {
                const ox = this.empilhado && this.empilhado() ? 0 : Math.max(0, this.ox || 0);
                return { marginLeft: ox + 'px', maxWidth: ox ? `min(76rem, calc(100vw - ${ox * 2}px))` : '76rem' };
            },
            pc(n) { return String(r1(n)).replace('.', ',') + '%'; },
            pct(v, m) { return m > 0 ? Math.min(Math.max(v / m * 100, 0), 100) : 0; },
            dataBR,
            cor(v) { return v > 0 ? '#4ade80' : v < 0 ? '#f87171' : 'inherit'; },

            /* ================= carteira individual ================= */
            contaNome(id) { return this.estado.contas.find(c => c.id === id)?.nome || 'Sem conta'; },
            saldoConta(c) {
                return num(c.inicial) + this.estado.lanc.filter(l => l.conta === c.id)
                    .reduce((s, l) => s + (l.tipo === 'ganho' ? 1 : -1) * num(l.valor), 0);
            },
            saldoTotal() { return this.estado.contas.reduce((s, c) => s + this.saldoConta(c), 0); },
            addConta() {
                const f = this.cc;
                if (!f.nome.trim()) { this.ccErro = 'Dê um nome à conta.'; return; }
                const c = { id: uid(), nome: f.nome.trim(), banco: f.banco.trim(), inicial: num(f.inicial), cor: PALETA[this.estado.contas.length % PALETA.length] };
                this.estado.contas.push(c);
                if (!this.ln.conta) this.ln.conta = c.id;
                this.cc = { nome: '', banco: '', inicial: '' }; this.ccErro = '';
            },
            remConta(c) {
                if (!confirm(`Excluir a conta "${c.nome}"? Os lançamentos ficam sem conta.`)) return;
                const i = this.estado.contas.findIndex(x => x.id === c.id);
                if (i >= 0) this.estado.contas.splice(i, 1);
                if (this.ln.conta === c.id) this.ln.conta = this.estado.contas[0]?.id || '';
            },
            addCat() {
                const t = this.novaCat.trim();
                if (t && !this.estado.cats.includes(t)) this.estado.cats.push(t);
                this.novaCat = '';
            },
            registrar() {
                const f = this.ln;
                if (num(f.valor) <= 0) { this.lnErro = 'Informe um valor maior que zero.'; return; }
                this.estado.lanc.push({
                    id: uid(), d: f.d || hoje(), tipo: f.tipo, valor: r1(num(f.valor) * 100) / 100 === 0 ? num(f.valor) : Math.round(num(f.valor) * 100) / 100,
                    cat: f.cat || 'Outros', conta: f.conta, desc: f.desc.trim(),
                });
                this.ln.valor = ''; this.ln.desc = ''; this.lnErro = '';
                this.aviso(f.tipo === 'ganho' ? 'Ganho registrado.' : 'Gasto registrado.');
            },
            remLanc(id) { const i = this.estado.lanc.findIndex(x => x.id === id); if (i >= 0) this.estado.lanc.splice(i, 1); },
            mesTotais() { return this.totais(this.estado.lanc.filter(l => l.d >= mesIni())); },
            totais(lista) {
                const t = { ganhos: 0, gastos: 0 };
                lista.forEach(l => { if (l.tipo === 'ganho') t.ganhos += num(l.valor); else t.gastos += num(l.valor); });
                return { ...t, saldo: t.ganhos - t.gastos };
            },
            filtrados() {
                const f = this.fl;
                const ini = { mes: mesIni(), '30d': somaDias(-30), ano: `${new Date().getFullYear()}-01-01`, tudo: '' }[f.per];
                return this.estado.lanc
                    .filter(l => (!ini || l.d >= ini) && (f.tipo === 'todos' || l.tipo === f.tipo) && (!f.cat || l.cat === f.cat) && (!f.conta || l.conta === f.conta))
                    .sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id));
            },
            porCategoria() {
                const m = {};
                this.filtrados().filter(l => l.tipo === 'gasto').forEach(l => { m[l.cat] = (m[l.cat] || 0) + num(l.valor); });
                const arr = Object.entries(m).map(([c, v]) => ({ c, v })).sort((a, b) => b.v - a.v);
                const max = arr[0]?.v || 1;
                return arr.map(x => ({ ...x, pct: Math.round(x.v / max * 100) }));
            },

            /* ================= investimentos ================= */
            addInvest() {
                const f = this.iv;
                if (!f.nome.trim()) { this.ivErro = 'Informe o ativo (ex.: PETR4, Tesouro Selic).'; return; }
                if (num(f.qtd) <= 0 || num(f.pm) <= 0) { this.ivErro = 'Quantidade e preço médio precisam ser maiores que zero.'; return; }
                const atual = num(f.atual) > 0 ? num(f.atual) : num(f.pm);
                const a = { id: uid(), nome: f.nome.trim(), tipo: f.tipo, qtd: num(f.qtd), pm: num(f.pm), atual, hist: [{ d: hoje(), v: atual }],
                            dy: vazio(f.dy) ? '' : num(f.dy), val: vazio(f.val) ? '' : num(f.val), aporte: vazio(f.aporte) ? '' : num(f.aporte), reinv: f.reinv !== false };
                this.estado.invest.push(a);
                this.projAberto = { ...this.projAberto, [a.id]: true };
                this.iv = { nome: '', tipo: f.tipo, qtd: '', pm: '', atual: '', dy: '', val: '', aporte: '', reinv: true }; this.ivErro = '';
                this.aviso(`${a.nome} entrou na carteira com a projeção automática em "Meus ativos".`);
                this.carregarMercado();
            },
            setQtd(a, v) { v = num(v); if (v > 0) a.qtd = v; },
            setPm(a, v) { v = num(v); if (v > 0) a.pm = v; },
            setParam(a, campo, v) { a[campo] = vazio(v) ? '' : num(v); },
            alternarProj(a) { this.projAberto = { ...this.projAberto, [a.id]: !this.projAberto[a.id] }; },

            /* ---- projeção automática de cada ativo (juros compostos, dividendos, aportes) ---- */
            perfil(tipo) { return PERFIL_INVEST[tipo] || PERFIL_INVEST.Outro; },
            ehRenda(tipo) { return TIPOS_RENDA.includes(tipo); },
            /** DY automático (% a.a.): o do mercado (12 meses), senão o da renda por cota informada, senão a suposição do tipo. */
            dyAuto(a) {
                const p = this.perfil(a.tipo);
                if (p.taxa) return { v: 0, fonte: 'taxa' };
                const mk = this.mkDe(a);
                if (mk && mk.dy != null) return { v: Number(mk.dy), fonte: 'mercado' };
                const rc = num(a.rendaCota) > 0 ? num(a.rendaCota) : 0, preco = num(a.atual) || num(a.pm);
                if (rc > 0 && preco > 0) return { v: rc * 12 / preco * 100, fonte: 'renda informada' };
                return { v: p.dy, fonte: 'suposição do tipo' };
            },
            dyDe(a) { return vazio(a.dy) ? this.dyAuto(a).v : num(a.dy); },
            fonteDy(a) { return vazio(a.dy) ? this.dyAuto(a).fonte : 'informado por você'; },
            valDe(a) { return vazio(a.val) ? this.perfil(a.tipo).val : num(a.val); },
            /** Projeção de um ativo em N anos (com cache: o template chama várias vezes por linha). */
            projAtivo(a, anos) {
                const p = { inicial: this.valorAtivo(a), mensal: num(a.aporte), meses: anos * 12, dy: this.dyDe(a), val: this.valDe(a), reinvestir: a.reinv !== false, alvo: 0 };
                const k = JSON.stringify(p);
                if (!CACHE_PROJ.has(k)) { if (CACHE_PROJ.size > 400) CACHE_PROJ.clear(); CACHE_PROJ.set(k, projetar(p)); }
                return CACHE_PROJ.get(k);
            },
            horizontes() { return HORIZONTES; },
            rendaHoje(a) { const r = this.rendaAtivo(a); return r > 0 ? r : this.valorAtivo(a) * this.dyDe(a) / 100 / 12; },
            /** FIIs e afins: cotas para que a renda do mês compre uma cota nova sozinha ("número mágico"). */
            numeroMagico(a) {
                if (!this.ehRenda(a.tipo)) return null;
                const rc = this.rendaCota(a) || (num(a.atual) * this.dyDe(a) / 100 / 12);
                return rc > 0 && num(a.atual) > 0 ? Math.ceil(num(a.atual) / rc) : null;
            },
            explicaAtivo(a) {
                const dy = this.dyDe(a), val = this.valDe(a), p = this.perfil(a.tipo);
                const partes = [p.taxa ? `rende ${this.pc(val)} ao ano em juros compostos` : `DY de ${this.pc(dy)} ao ano (${this.fonteDy(a)})`];
                if (!p.taxa) partes.push(`valorização suposta de ${this.pc(val)} ao ano`);
                if (num(a.aporte) > 0) partes.push(`aporte de ${brl(num(a.aporte))} por mês`);
                partes.push(a.reinv !== false ? 'dividendos reinvestidos' : 'dividendos no bolso');
                return partes.join(' · ');
            },
            pontosProj(a) {
                const r = this.projAtivo(a, this.projAnos), s = r.serie;
                if (s.length < 2) return { pat: '', apo: '' };
                const max = Math.max(1, ...s.map(x => x.patrimonio));
                const f = campo => s.map(x => `${(x.mes / s[s.length - 1].mes * 100).toFixed(1)},${(38 - x[campo] / max * 34).toFixed(1)}`).join(' ');
                return { pat: f('patrimonio'), apo: f('aportado') };
            },
            /** Carteira inteira projetada (soma das projeções de cada ativo). */
            projCarteira(anos) {
                return this.estado.invest.reduce((t, a) => {
                    const r = this.projAtivo(a, anos);
                    t.patrimonio += r.patrimonioFinal; t.renda += r.rendaMensalFinal; t.ganho += r.ganho; t.aportado += r.aportado;
                    return t;
                }, { patrimonio: 0, renda: 0, ganho: 0, aportado: 0 });
            },
            /** Leva o ativo para o simulador com os mesmos números (valor de hoje, aporte, DY e valorização). */
            simularAtivo(a) {
                const linha = { ticker: a.nome, dy: this.perfil(a.tipo).taxa ? '0' : String(r1(this.dyDe(a))), valorizacao: String(r1(this.valDe(a))) };
                this.sim.inicial = String(Math.round(this.valorAtivo(a) * 100) / 100);
                if (num(a.aporte) > 0) this.sim.mensal = String(num(a.aporte));
                this.sim.reinvestir = a.reinv !== false;
                const i = this.sim.ativos.findIndex(x => String(x.ticker).trim().toUpperCase() === String(a.nome).trim().toUpperCase());
                const vaga = this.sim.ativos.findIndex(x => !String(x.ticker).trim() && String(x.dy).trim() === '');
                if (i >= 0) this.sim.ativos.splice(i, 1, linha);
                else if (vaga >= 0) this.sim.ativos.splice(vaga, 1, linha);
                else if (this.sim.ativos.length < 4) this.sim.ativos.push(linha);
                else this.sim.ativos.splice(3, 1, linha);
                this.$nextTick(() => document.querySelector('[data-bid="inv-simulador"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
                this.aviso(`${a.nome} está no simulador.`);
            },
            /** Prévia ao vivo do "Novo ativo": o que a pessoa digitou já vira projeção. */
            previaNovo() {
                const f = this.iv, qtd = num(f.qtd), preco = num(f.atual) > 0 ? num(f.atual) : num(f.pm);
                if (!String(f.nome).trim() || qtd <= 0 || preco <= 0) return null;
                const tmp = { nome: f.nome, tipo: f.tipo, qtd, pm: num(f.pm) || preco, atual: preco, dy: f.dy, val: f.val, aporte: f.aporte, reinv: f.reinv !== false };
                return { a: tmp, hoje: this.rendaHoje(tmp), r1: this.projAtivo(tmp, 1), r10: this.projAtivo(tmp, 10), dy: this.dyDe(tmp), fonte: this.fonteDy(tmp), val: this.valDe(tmp) };
            },
            /** Ticker digitado no "Novo ativo": busca preço, tipo e DY (cache do servidor) para a prévia. */
            async dadosDoTicker() {
                const t = this.tickerDe(this.iv);
                if (!t || !this.cfg.mercado) return;
                let x = this.mk.dados[t];
                if (x === undefined) {
                    try { const j = await pedirJson(`${this.cfg.mercado.ativos}?tickers=${t}`); x = (j.ativos || {})[t] ?? null; this.mk.dados = { ...this.mk.dados, [t]: x }; this.mk.token = !!j.token; }
                    catch { return; }
                }
                if (!x || this.tickerDe(this.iv) !== t) return;
                if (TIPO_MERCADO[x.tipo] && !['Renda fixa', 'Cripto'].includes(this.iv.tipo)) this.iv.tipo = TIPO_MERCADO[x.tipo];
                if (num(this.iv.atual) <= 0 && x.preco > 0) this.iv.atual = String(x.preco);
                if (num(this.iv.pm) <= 0 && x.preco > 0) this.iv.pm = String(x.preco);
            },
            remInvest(a) {
                if (!confirm(`Remover "${a.nome}" da carteira?`)) return;
                const i = this.estado.invest.findIndex(x => x.id === a.id);
                if (i >= 0) this.estado.invest.splice(i, 1);
            },
            investido(a) { return a.qtd * a.pm; },
            valorAtivo(a) { return a.qtd * a.atual; },
            resAtivo(a) { return this.valorAtivo(a) - this.investido(a); },
            resPct(a) { return this.investido(a) > 0 ? this.resAtivo(a) / this.investido(a) * 100 : 0; },
            setAtual(a, v) {
                v = num(v);
                if (v <= 0 || v === a.atual) return;
                a.atual = v;
                const ult = a.hist[a.hist.length - 1];
                if (ult && ult.d === hoje()) ult.v = v; else a.hist.push({ d: hoje(), v });
                if (a.hist.length > 120) a.hist.splice(0, a.hist.length - 120);
            },
            totalInvest() {
                const investido = this.estado.invest.reduce((s, a) => s + this.investido(a), 0);
                const valor = this.estado.invest.reduce((s, a) => s + this.valorAtivo(a), 0);
                return { investido, valor, res: valor - investido, pct: investido > 0 ? (valor - investido) / investido * 100 : 0 };
            },
            ganhosPerdas() {
                const l = this.estado.invest.map(a => this.resAtivo(a));
                return { ganhos: l.filter(x => x > 0).reduce((s, x) => s + x, 0), perdas: l.filter(x => x < 0).reduce((s, x) => s + x, 0) };
            },
            alocacao() {
                const total = this.totalInvest().valor || 1, m = {};
                this.estado.invest.forEach(a => { m[a.tipo] = (m[a.tipo] || 0) + this.valorAtivo(a); });
                return Object.entries(m).map(([t, v]) => ({ t, v, pct: r1(v / total * 100) })).sort((a, b) => b.v - a.v);
            },
            pontosAtivo(a) {
                const h = a.hist.slice(-14);
                if (h.length < 2) return '';
                const v = h.map(x => x.v), mn = Math.min(...v), span = (Math.max(...v) - mn) || 1;
                return h.map((x, i) => `${(i / (h.length - 1) * 100).toFixed(1)},${(26 - ((x.v - mn) / span) * 22).toFixed(1)}`).join(' ');
            },
            addRadar() {
                const f = this.rd;
                if (!f.ticker.trim()) return;
                this.estado.radar.push({ id: uid(), ticker: f.ticker.trim().toUpperCase(), tese: f.tese.trim(), alvo: num(f.alvo), preco: 0 });
                this.rd = { ticker: '', tese: '', alvo: '' };
            },
            remRadar(id) { const i = this.estado.radar.findIndex(x => x.id === id); if (i >= 0) this.estado.radar.splice(i, 1); },
            radarTxt(x) {
                if (!x.preco) return 'sem cotação';
                if (x.alvo > 0) return x.preco <= x.alvo ? 'abaixo do alvo' : 'acima do alvo';
                return brl(x.preco);
            },
            async atualizarCotacoes() {
                const tk = [...new Set([
                    ...this.estado.invest.filter(a => TIPOS_BOLSA.includes(a.tipo)).map(a => a.nome),
                    ...this.estado.radar.map(r => r.ticker),
                ].map(t => String(t).trim().toUpperCase()).filter(t => /^[A-Z0-9]{3,10}$/.test(t)))];
                if (!tk.length) { this.aviso('Nenhum ticker para atualizar.'); return; }
                try {
                    const r = await fetch(`${this.cfg.cotacao}?tickers=${tk.join(',')}`, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
                    if (!r.ok) throw new Error(String(r.status));
                    const q = await r.json();
                    let n = 0;
                    this.estado.invest.forEach(a => { const p = num(q[String(a.nome).trim().toUpperCase()]); if (p > 0) { this.setAtual(a, p); n++; } });
                    this.estado.radar.forEach(x => { const p = num(q[String(x.ticker).trim().toUpperCase()]); if (p > 0) { x.preco = p; n++; } });
                    this.aviso(n ? `${n} cotações atualizadas.` : 'Sem cotações disponíveis agora.');
                } catch { this.aviso('Não consegui buscar cotações.'); }
                this.carregarMercado();
            },

            /* ================= investimentos › mercado (brapi, cache no servidor) =================
               Dados com atraso e hipóteses simples: nada aqui é recomendação de investimento. */
            iniciarInvest() {
                if (this.mk.iniciado || !this.cfg.mercado) return;
                this.mk.iniciado = true;
                this.carregarMercado();
                this.buscarFiltro();
            },
            tickerDe(a) { const t = String(a.nome || a.ticker || '').trim().toUpperCase(); return /^[A-Z0-9]{4,10}$/.test(t) ? t : ''; },
            async carregarMercado() {
                if (!this.cfg.mercado) return;
                const tk = [...new Set([
                    ...this.estado.invest.filter(a => TIPOS_BOLSA.includes(a.tipo)).map(a => this.tickerDe(a)),
                    ...this.estado.radar.map(r => this.tickerDe(r)),
                ].filter(Boolean))].slice(0, 30);
                if (!tk.length) return;
                this.mk.carregando = true; this.mk.erro = '';
                try {
                    const j = await pedirJson(`${this.cfg.mercado.ativos}?tickers=${tk.join(',')}`);
                    this.mk.dados = { ...this.mk.dados, ...(j.ativos || {}) };
                    this.mk.token = !!j.token;
                } catch (e) { this.mk.erro = e.message; }
                this.mk.carregando = false;
            },
            mkDe(a) { return this.mk.dados[this.tickerDe(a)] || null; },
            /* renda por cota ao mês: a informada à mão vence a média dos últimos 12 meses */
            rendaCota(a) { return num(a.rendaCota) > 0 ? num(a.rendaCota) : (this.mkDe(a)?.rendaMensalCota || 0); },
            setRendaCota(a, v) { a.rendaCota = num(v) > 0 ? num(v) : ''; },
            rendaAtivo(a) { return a.qtd * this.rendaCota(a); },
            rendaTotal() { return this.estado.invest.reduce((s, a) => s + this.rendaAtivo(a), 0); },
            yocAtivo(a) { const inv = this.investido(a); return inv > 0 ? this.rendaAtivo(a) * 12 / inv * 100 : 0; },
            yocTotal() { const inv = this.totalInvest().investido; return inv > 0 ? this.rendaTotal() * 12 / inv * 100 : 0; },
            /** Proventos por mês de pagamento: últimos 12 meses e os 3 próximos já anunciados, com a quantidade de hoje. */
            proventosPorMes() {
                const d0 = new Date(), meses = [];
                for (let i = -11; i <= 3; i++) {
                    const d = new Date(d0.getFullYear(), d0.getMonth() + i, 1);
                    meses.push({ k: iso(d).slice(0, 7), nome: MESES[d.getMonth()], ano: d.getFullYear(), futuro: i > 0, v: 0 });
                }
                const idx = Object.fromEntries(meses.map((m, i) => [m.k, i]));
                this.estado.invest.forEach(a => (this.mkDe(a)?.dividendos || []).forEach(dv => {
                    const i = idx[String(dv.pag).slice(0, 7)];
                    if (i !== undefined) meses[i].v += a.qtd * dv.valor;
                }));
                const max = Math.max(...meses.map(m => m.v)) || 1;
                return meses.map(m => ({ ...m, pct: Math.round(m.v / max * 100) }));
            },
            proventos12m() { return this.proventosPorMes().filter(m => !m.futuro).reduce((s, m) => s + m.v, 0); },
            alocacaoPor(campo) {
                const total = this.totalInvest().valor || 1, m = {};
                this.estado.invest.forEach(a => {
                    const k = campo === 'ativo' ? a.nome : (this.mkDe(a)?.setor || a.tipo);
                    m[k] = (m[k] || 0) + this.valorAtivo(a);
                });
                return Object.entries(m).map(([t, v]) => ({ t, v, pct: r1(v / total * 100) })).sort((a, b) => b.v - a.v).slice(0, 10);
            },
            fmtN(n, casas = 2) { return n === null || n === undefined || n === '' ? '—' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }); },
            fmtLiq(n) {
                n = Number(n) || 0;
                if (n >= 1e9) return 'R$ ' + this.fmtN(n / 1e9, 1) + ' bi';
                if (n >= 1e6) return 'R$ ' + this.fmtN(n / 1e6, 1) + ' mi';
                if (n >= 1e3) return 'R$ ' + this.fmtN(n / 1e3, 0) + ' mil';
                return brl(n);
            },

            /* ---- filtro (screener) ---- */
            async buscarFiltro(continuar = false) {
                if (!this.cfg.mercado) return;
                if (!continuar) { this.scr.voltas = 0; clearTimeout(this._scrT); }
                this.scr.carregando = true; this.scr.erro = '';
                const q = new URLSearchParams();
                Object.entries(this.scr.f).forEach(([k, v]) => { v = String(v ?? '').trim(); if (v !== '') q.set(k, /_m(in|ax)$/.test(k) ? v.replace(',', '.') : v); });
                try {
                    const j = await pedirJson(`${this.cfg.mercado.lista}?${q}`);
                    Object.assign(this.scr, { itens: j.itens || [], total: j.total || 0, semDados: j.sem_dados || 0, pendentes: j.pendentes || 0, setores: j.setores || [], feito: true });
                    this.mk.token = !!j.token;
                    // os indicadores chegam aos poucos (10 ativos por pedido): continua sozinho mais algumas vezes
                    if (this.scr.pendentes > 0 && this.scr.voltas < 4) { this.scr.voltas++; this._scrT = setTimeout(() => this.buscarFiltro(true), 400); }
                } catch (e) { this.scr.erro = e.message; }
                this.scr.carregando = false;
            },
            trocarTipoFiltro(t) { this.scr.f.tipo = t; this.scr.f.setor = ''; this.buscarFiltro(); },
            limparFiltro() {
                this.scr.f = { tipo: this.scr.f.tipo, setor: '', busca: '', liq_min: '', dy_min: '', dy_max: '', pvp_min: '', pvp_max: '', ordem: 'liquidez' };
                this.buscarFiltro();
            },
            temIndicadorFiltro() { const f = this.scr.f; return [f.dy_min, f.dy_max, f.pvp_min, f.pvp_max].some(v => String(v).trim() !== '') || ['dy', 'pvp'].includes(f.ordem); },
            /** "+ Carteira" do filtro: o ativo entra direto em "Meus ativos" (1 cota ao preço de hoje) com a projeção aberta. */
            paraCarteira(x) {
                this.mk.dados = { ...this.mk.dados, [x.ticker]: x };
                const ja = this.estado.invest.find(a => this.tickerDe(a) === x.ticker);
                if (ja) {
                    this.projAberto = { ...this.projAberto, [ja.id]: true };
                    this.aviso(`${x.ticker} já está na carteira: ajuste a quantidade em "Meus ativos".`);
                    return;
                }
                const preco = num(x.preco) > 0 ? num(x.preco) : 0;
                const a = { id: uid(), nome: x.ticker, tipo: TIPO_MERCADO[x.tipo] || 'Outro', qtd: 1, pm: preco, atual: preco,
                            hist: preco > 0 ? [{ d: hoje(), v: preco }] : [], dy: '', val: '', aporte: '', reinv: true };
                this.estado.invest.push(a);
                this.projAberto = { ...this.projAberto, [a.id]: true };
                this.aviso(`${x.ticker} entrou na carteira com 1 cota e a projeção pronta em "Meus ativos". Ajuste a quantidade e o preço médio lá.`);
            },
            paraRadar(x) {
                if (this.estado.radar.some(r => r.ticker === x.ticker)) { this.aviso(`${x.ticker} já está no radar.`); return; }
                this.estado.radar.push({ id: uid(), ticker: x.ticker, tese: '', alvo: 0, preco: x.preco });
                this.aviso(`${x.ticker} entrou no radar.`);
            },
            paraSimulador(x) {
                const linha = { ticker: x.ticker, dy: x.dy ?? '', valorizacao: '' };
                const vazia = this.sim.ativos.findIndex(a => !String(a.ticker).trim() && String(a.dy).trim() === '');
                if (vazia >= 0) this.sim.ativos.splice(vazia, 1, linha);
                else if (this.sim.ativos.length < 4) this.sim.ativos.push(linha);
                else { this.aviso('O simulador compara até 4 ativos por vez.'); return; }
                this.aviso(`${x.ticker} está no simulador.`);
            },

            /* ---- simulador ---- */
            addSimAtivo() { if (this.sim.ativos.length < 4) this.sim.ativos.push({ ticker: '', dy: '', valorizacao: '' }); },
            remSimAtivo(i) { this.sim.ativos.splice(i, 1); if (!this.sim.ativos.length) this.addSimAtivo(); },
            /** O que muda o resultado do simulador (o $watch refaz a conta quando isto muda). */
            simChave() { const s = this.sim; return JSON.stringify([s.inicial, s.mensal, s.anos, s.reinvestir, s.alvo, s.ativos]); },
            /** Simulação feita no navegador, na hora (mesma conta do servidor). Ticker sem DY usa o DY dos últimos
             *  12 meses (buscado uma vez, com cache no servidor). auto = disparada enquanto a pessoa digita. */
            async simular(auto = false) {
                const linhas = this.sim.ativos
                    .filter(a => String(a.ticker).trim() || String(a.dy).trim() !== '')
                    .map((a, i) => {
                        const txt = String(a.ticker).trim();
                        return { ticker: /^[A-Za-z0-9]{4,10}$/.test(txt) ? txt.toUpperCase() : null, nome: txt.slice(0, 60) || `Cenário ${i + 1}`,
                                 dy: vazio(a.dy) ? null : num(a.dy), valorizacao: num(a.valorizacao) };
                    });
                if (!linhas.length) { this.sim.res = []; this.sim.erros = []; this.sim.erro = auto ? '' : 'Informe ao menos um ativo (ticker) ou um DY.'; return; }
                const faltam = linhas.filter(l => l.dy === null && l.ticker && this.mk.dados[l.ticker] === undefined).map(l => l.ticker);
                if (faltam.length && this.cfg.mercado) {
                    this.sim.carregando = true;
                    try {
                        const j = await pedirJson(`${this.cfg.mercado.ativos}?tickers=${[...new Set(faltam)].join(',')}`);
                        const novos = {}; faltam.forEach(t => { novos[t] = (j.ativos || {})[t] ?? null; });
                        this.mk.dados = { ...this.mk.dados, ...novos }; this.mk.token = !!j.token;
                    } catch (e) { if (!auto) this.sim.erro = e.message; }
                    this.sim.carregando = false;
                }
                const meses = Math.max(1, Math.min(600, Math.round(num(this.sim.anos) * 12) || 12));
                const res = [], erros = [];
                linhas.forEach(l => {
                    const dy = l.dy !== null ? l.dy : (l.ticker ? this.mk.dados[l.ticker]?.dy ?? null : null);
                    if (dy === null) { erros.push(l.ticker ? `Sem DY para ${l.ticker} agora: informe o DY manualmente.` : `Informe o DY de "${l.nome}".`); return; }
                    res.push({ nome: l.ticker || l.nome, ...projetar({ inicial: num(this.sim.inicial), mensal: num(this.sim.mensal), meses, dy, val: l.valorizacao, reinvestir: !!this.sim.reinvestir, alvo: num(this.sim.alvo) }) });
                });
                this.sim.res = res; this.sim.erros = erros; this.sim.erro = '';
            },
            /** Linhas do gráfico (patrimônio de cada cenário e o total aportado), em coordenadas 0–100. */
            simGrafico() {
                const res = this.sim.res;
                if (!res.length) return { max: 0, linhas: [], aportado: '' };
                const max = Math.max(1, ...res.flatMap(r => r.serie.map(s => s.patrimonio)));
                const pts = (serie, campo) => {
                    const fim = serie[serie.length - 1].mes || 1;
                    return serie.map(s => `${(s.mes / fim * 100).toFixed(2)},${(100 - s[campo] / max * 96).toFixed(2)}`).join(' ');
                };
                return { max, linhas: res.map((r, i) => ({ nome: r.nome, cor: CORES_SIM[i % CORES_SIM.length], pts: pts(r.serie, 'patrimonio') })), aportado: pts(res[0].serie, 'aportado') };
            },
            tempo(meses) {
                if (meses === null || meses === undefined) return 'não chega no período';
                const a = Math.floor(meses / 12), m = meses % 12;
                return [a ? `${a} ano${a > 1 ? 's' : ''}` : '', m ? `${m} ${m > 1 ? 'meses' : 'mês'}` : ''].filter(Boolean).join(' e ');
            },

            /* ================= negócios ================= */
            neg() { return this.estado.negocios.find(n => n.id === this.estado.negAtivo) || null; },
            formatoNome(id) { return FORMATOS.find(f => f.id === id)?.nome || ''; },
            canais() { return this.listaCad('canais').map(c => c.nome); },
            catsCusto() { return this.listaCad('cats').map(c => c.nome); },
            /* ---------- cadastro de canais e categorias de custo (cartão "Lançar venda ou custo") ----------
               Ficam no próprio negócio: n.canais e n.catsCusto = [{ id, nome }]. Enquanto a pessoa não mexe, nada é gravado:
               vale a lista padrão mais o que já foi usado nos lançamentos. A venda e o custo guardam só o nome (como na API),
               então tirar um item da lista não muda o que já foi lançado. */
            listaCad(tipo) {
                const n = this.neg();
                if (!n) return [];
                const guardada = tipo === 'canais' ? n.canais : n.catsCusto;
                if (Array.isArray(guardada)) return guardada;
                const nomes = tipo === 'canais'
                    ? [...(FORMATOS.find(f => f.id === n.formato)?.canais || []), ...n.vendas.map(v => v.canal)]
                    : [...CATS_CUSTO, ...n.custos.map(c => c.cat)];
                const m = new Map();
                nomes.forEach(x => { const nome = String(x || '').trim(), k = norm(nome); if (nome && !m.has(k)) m.set(k, { id: 'p-' + k, nome }); });
                return [...m.values()];
            },
            /** A lista gravada no negócio (na primeira mudança, a padrão vira dele). */
            guardarCad(tipo) {
                const n = this.neg(), campo = tipo === 'canais' ? 'canais' : 'catsCusto';
                if (!Array.isArray(n[campo])) n[campo] = this.listaCad(tipo).map(c => ({ ...c }));
                return n[campo];
            },
            limparCad() { Object.assign(this.cad, { nome: '', editando: null, texto: '', erro: '', busca: '' }); },
            abrirCad(tipo) { this.limparCad(); this.cad.aberto = this.cad.aberto === tipo ? '' : tipo; },
            nomeCadOk(tipo, nome, id = null) {
                if (!nome) { this.cad.erro = 'Digite um nome.'; return false; }
                if (this.listaCad(tipo).some(c => c.id !== id && norm(c.nome).trim() === norm(nome))) { this.cad.erro = `"${nome}" já está na lista.`; return false; }
                this.cad.erro = '';
                return true;
            },
            addCad(tipo) {
                const nome = this.cad.nome.trim();
                if (!this.neg() || !this.nomeCadOk(tipo, nome)) return;
                this.guardarCad(tipo).push({ id: uid(), nome });
                this.cad.nome = '';
            },
            editarCad(c) { this.cad.editando = c.id; this.cad.texto = c.nome; this.cad.erro = ''; },
            /** Lançamentos do negócio que usam este canal ou categoria. */
            usosCad(tipo, nome) {
                const n = this.neg(), k = norm(nome).trim();
                if (!n) return [];
                return tipo === 'canais' ? n.vendas.filter(v => norm(v.canal || '').trim() === k) : n.custos.filter(c => norm(c.cat || '').trim() === k);
            },
            renomearCad(tipo, c) {
                const nome = this.cad.texto.trim(), antes = c.nome;
                if (nome === antes) { this.cad.editando = null; this.cad.erro = ''; return; }
                if (!this.nomeCadOk(tipo, nome, c.id)) return;
                const campo = tipo === 'canais' ? 'canal' : 'cat', usos = this.usosCad(tipo, antes);
                // o que já foi lançado só muda se a pessoa quiser
                const mudarAntigos = usos.length > 0 && confirm(`Trocar "${antes}" por "${nome}" também em ${usos.length} lançamento(s) já feito(s)?\n\nOK: troca neles também.\nCancelar: muda só a lista.`);
                const item = this.guardarCad(tipo).find(x => x.id === c.id);
                if (!item) return;
                item.nome = nome;
                if (mudarAntigos) usos.forEach(x => { x[campo] = nome; });
                if (this.mv[campo] === antes) this.mv[campo] = nome;
                if (tipo === 'canais') this.fn.canal = '';
                this.cad.editando = null;
            },
            remCad(tipo, c) {
                if (tipo === 'cats' && this.listaCad(tipo).length < 2) { this.cad.erro = 'Deixe pelo menos uma categoria.'; return; }
                const usos = this.usosCad(tipo, c.nome).length;
                if (!confirm(`Tirar "${c.nome}" da lista?${usos ? ` O que já foi lançado com esse nome (${usos}) continua como está.` : ''}`)) return;
                const lista = this.guardarCad(tipo), i = lista.findIndex(x => x.id === c.id);
                if (i >= 0) lista.splice(i, 1);
                if (tipo === 'canais' && this.mv.canal === c.nome) this.mv.canal = '';
                this.cad.editando = null; this.cad.erro = '';
                this.ajustarCat();
            },
            /** A categoria escolhida no lançamento precisa existir neste negócio. */
            ajustarCat() {
                const cats = this.catsCusto();
                if (cats.length && !cats.includes(this.mv.cat)) this.mv.cat = cats.includes('Variável') ? 'Variável' : cats[0];
            },
            /* Produtos no mesmo cartão: usa o catálogo e o formulário de Negócios › Produtos (salvarProduto, remProduto). */
            produtosCad() {
                const b = norm(this.cad.busca.trim());
                return b ? this.prod.lista.filter(p => norm(p.nome + ' ' + (p.sku || '') + ' ' + (p.categoria || '')).includes(b)) : this.prod.lista;
            },
            async salvarProdutoCad(form) {
                const id = this.prod.form.id;
                await this.salvarProduto(form);
                // preço mudou com o produto já escolhido no lançamento: o valor acompanha
                if (id && !this.prod.erro && this.mv.produto === String(id)) this.escolherProduto();
            },
            async remProdutoCad(p) {
                await this.remProduto(p);
                if (this.mv.produto === String(p.id) && !this.produtoPorId(p.id)) this.mv.produto = '';
            },
            addNegocio() {
                const f = this.nv;
                if (!f.nome.trim()) { this.nvErro = 'Dê um nome ao negócio.'; return; }
                const n = {
                    id: uid(), nome: f.nome.trim(), formato: f.formato, vendas: [], custos: [], conexoes: [],
                    graficos: [
                        { id: uid(), titulo: 'Vendas · 7 dias', metrica: 'vendas', janela: '7d', estilo: 'barras' },
                        { id: uid(), titulo: 'Lucro · 6 meses', metrica: 'lucro', janela: '6m', estilo: 'linha' },
                    ],
                };
                this.estado.negocios.push(n);
                this.estado.negAtivo = n.id;
                this.nv = { nome: '', formato: f.formato }; this.nvErro = '';
                this.aviso('Negócio criado.');
            },
            remNegocio(n) {
                if (!confirm(`Excluir o negócio "${n.nome}" com todas as vendas e custos?`)) return;
                const i = this.estado.negocios.findIndex(x => x.id === n.id);
                if (i >= 0) this.estado.negocios.splice(i, 1);
                if (this.estado.negAtivo === n.id) this.estado.negAtivo = this.estado.negocios[0]?.id || null;
            },
            /* Escolheu um produto do catálogo na venda: preço × quantidade, nome e canal vêm preenchidos. */
            escolherProduto() {
                const p = this.produtoPorId(this.mv.produto);
                this.mvErro = '';
                if (!p) return;
                const q = Math.max(1, Math.floor(num(this.mv.qtd)) || 1);
                this.mv.qtd = q;
                this.mv.item = p.nome + (q > 1 ? ' × ' + q : '');
                this.mv.valor = (Math.round(p.preco * q * 100) / 100).toFixed(2);
            },
            produtoPorId(id) { return id ? this.prod.lista.find(p => String(p.id) === String(id)) || null : null; },
            /* Prévia de custo e margem da venda com produto (o servidor confere de novo ao lançar). */
            previaVenda() {
                const p = this.produtoPorId(this.mv.produto);
                if (!p) return null;
                const q = Math.max(1, Math.floor(num(this.mv.qtd)) || 1), valor = num(this.mv.valor);
                const custo = p.custo === null ? null : p.custo * q;
                return { custo, lucro: custo === null ? null : valor - custo, margem: custo === null || valor <= 0 ? null : (valor - custo) / valor * 100,
                    estoque: p.estoque, falta: p.estoque !== null && p.estoque < q };
            },
            async registrarMov() {
                const n = this.neg(), f = this.mv;
                if (!n || this.mvEnviando) return;
                if (num(f.valor) <= 0) { this.mvErro = 'Informe um valor maior que zero.'; return; }
                if (!f.item.trim()) { this.mvErro = f.modo === 'venda' ? 'Descreva o item vendido ou escolha um produto.' : 'Descreva o custo.'; return; }
                const valor = Math.round(num(f.valor) * 100) / 100;
                if (f.modo === 'venda') {
                    const venda = { id: uid(), d: f.d || hoje(), item: f.item.trim(), valor, canal: f.canal.trim() };
                    const p = this.produtoPorId(f.produto);
                    if (p) {
                        // baixa o estoque no servidor e traz o custo do produto (para a margem)
                        this.mvEnviando = true;
                        try {
                            const j = await pedirJson(`${this.cfg.produtos}/${p.id}/venda`, 'POST', { qtd: Math.max(1, Math.floor(num(f.qtd)) || 1) });
                            Object.assign(venda, { produto: p.id, qtd: j.qtd, custo: j.custo_total });
                            p.estoque = j.estoque;
                        } catch (e) { this.mvErro = e.message; return; } finally { this.mvEnviando = false; }
                    }
                    n.vendas.push(venda);
                } else n.custos.push({ id: uid(), d: f.d || hoje(), nome: f.item.trim(), valor, cat: this.catsCusto().includes(f.cat) ? f.cat : (this.catsCusto()[0] || 'Variável') });
                this.mv.item = ''; this.mv.valor = ''; this.mv.produto = ''; this.mv.qtd = 1; this.mvErro = '';
            },
            async remMov(n, m) {
                if (m.loja) return; // pedido da loja: muda na página da loja
                const lista = m.tipo === 'venda' ? n.vendas : n.custos;
                const i = lista.findIndex(x => x.id === m.id);
                if (i < 0) return;
                const v = lista[i];
                if (m.tipo === 'venda' && v.produto && v.qtd) {
                    const p = this.produtoPorId(v.produto);
                    if (!confirm(`Apagar esta venda? ${p && p.estoque !== null ? v.qtd + ' unidade(s) voltam para o estoque de "' + p.nome + '".' : ''}`)) return;
                    try {
                        const j = await pedirJson(`${this.cfg.produtos}/${v.produto}/estorno`, 'POST', { qtd: v.qtd });
                        if (p) p.estoque = j.estoque;
                    } catch { /* produto apagado do catálogo: só tira a venda */ }
                }
                const k = lista.findIndex(x => x.id === m.id);
                if (k >= 0) lista.splice(k, 1);
            },
            /* Vendas do negócio + pedidos pagos da loja (quando o negócio soma a loja). */
            vendasDe(n) { return n ? (n.comLoja ? [...n.vendas, ...this.lojaVendas] : n.vendas) : []; },
            /* ---------- filtros ---------- */
            /** Canais que aparecem nas vendas do negócio (maiúsculas e acentos não separam o mesmo canal). */
            canaisUsados(n) {
                const m = new Map();
                this.vendasDe(n).forEach(v => { const c = (v.canal || '').trim(); if (c && !m.has(norm(c))) m.set(norm(c), c); });
                return [...m.entries()].map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome));
            },
            temFiltro() { const f = this.fn; return !!(f.dia || f.mes || f.canal || f.min !== '' || f.max !== ''); },
            limparFiltro() { this.fn = filtroVazio(); },
            filtroTexto(n) {
                const f = this.fn, p = [];
                if (f.dia) p.push(f.dia.split('-').reverse().join('/'));
                if (f.mes) p.push(MESES[+f.mes.slice(5, 7) - 1] + '/' + f.mes.slice(0, 4));
                if (f.canal) p.push(f.canal === '-' ? 'Sem canal' : (this.canaisUsados(n).find(c => c.id === f.canal)?.nome || ''));
                if (f.min !== '' && f.max !== '') p.push(brl(num(f.min)) + ' a ' + brl(num(f.max)));
                else if (f.min !== '') p.push('a partir de ' + brl(num(f.min)));
                else if (f.max !== '') p.push('até ' + brl(num(f.max)));
                return p.filter(Boolean).join(' · ');
            },
            passaData(x) { const f = this.fn; return f.dia ? x.d === f.dia : f.mes ? String(x.d).startsWith(f.mes) : true; },
            passaValor(x) { const f = this.fn, v = num(x.valor); return (f.min === '' || v >= num(f.min)) && (f.max === '' || v <= num(f.max)); },
            /** Vendas e custos que passam no filtro. Custo não tem canal: com um canal escolhido, só as vendas entram. */
            movsFiltrados(n) {
                if (!n) return { vendas: [], custos: [] };
                const c = this.fn.canal;
                return {
                    vendas: this.vendasDe(n).filter(x => this.passaData(x) && this.passaValor(x) && (!c || norm(x.canal || '').trim() === (c === '-' ? '' : c))),
                    custos: c ? [] : n.custos.filter(x => this.passaData(x) && this.passaValor(x)),
                };
            },
            kpisNeg(n) {
                if (!n) return { vendas: 0, custos: 0, cmv: 0, lucro: 0, margem: 0, ticket: 0, qtd: 0 };
                const m = this.movsFiltrados(n), ini = this.fn.dia || this.fn.mes ? '' : mesIni(); // sem dia nem mês: o mês atual
                const v = m.vendas.filter(x => x.d >= ini), c = m.custos.filter(x => x.d >= ini);
                const vendas = v.reduce((s, x) => s + num(x.valor), 0);
                const cmv = v.reduce((s, x) => s + num(x.custo), 0); // custo dos produtos vendidos (do catálogo)
                const custos = c.reduce((s, x) => s + num(x.valor), 0) + cmv;
                return { vendas, custos, cmv, lucro: vendas - custos, margem: vendas > 0 ? (vendas - custos) / vendas * 100 : 0, ticket: v.length ? vendas / v.length : 0, qtd: v.length };
            },
            /** Fluxo de caixa: o saldo é sempre o real (de tudo); o filtro escolhe quais lançamentos aparecem e soma só eles. */
            caixaNeg(n) {
                if (!n) return { itens: [], saldo: 0, entradas: 0, saidas: 0 };
                const m = this.movsFiltrados(n), passa = new Set([...m.vendas, ...m.custos].map(x => x.id));
                const l = [
                    ...this.vendasDe(n).map(v => ({ id: v.id, d: v.d, desc: v.item + (v.canal ? ' · ' + v.canal : ''), v: num(v.valor), tipo: 'venda', loja: String(v.id).startsWith('lj') })),
                    ...n.custos.map(c => ({ id: c.id, d: c.d, desc: c.nome + (c.cat ? ' · ' + c.cat : ''), v: -num(c.valor), tipo: 'custo' })),
                ].sort((a, b) => a.d.localeCompare(b.d) || a.id.localeCompare(b.id));
                let s = 0;
                l.forEach(x => { s += x.v; x.saldo = s; });
                const itens = l.reverse().filter(x => passa.has(x.id));
                return { itens, saldo: s, entradas: itens.reduce((t, x) => t + Math.max(x.v, 0), 0), saidas: itens.reduce((t, x) => t - Math.min(x.v, 0), 0) };
            },
            /** Colunas do gráfico quando há dia ou mês no filtro: o próprio dia, ou cada dia do mês. */
            baldesFiltro() {
                const f = this.fn;
                if (f.dia) return [{ a: f.dia, b: f.dia, l: dataBR(f.dia) }];
                const [a, m] = f.mes.split('-').map(Number), n = new Date(a, m, 0).getDate();
                return Array.from({ length: n }, (_, i) => { const d = f.mes + '-' + String(i + 1).padStart(2, '0'); return { a: d, b: d, l: i === 0 || (i + 1) % 5 === 0 ? String(i + 1) : '' }; });
            },
            baldes(j) {
                const out = [], h = new Date();
                if (j === '7d') {
                    for (let i = 6; i >= 0; i--) { const d = new Date(h); d.setDate(d.getDate() - i); out.push({ a: iso(d), b: iso(d), l: LETRAS[d.getDay()] }); }
                } else if (j === '4s') {
                    for (let i = 3; i >= 0; i--) {
                        const fim = new Date(h); fim.setDate(fim.getDate() - i * 7);
                        const ini = new Date(fim); ini.setDate(ini.getDate() - 6);
                        out.push({ a: iso(ini), b: iso(fim), l: dataBR(iso(fim)) });
                    }
                } else {
                    for (let i = 5; i >= 0; i--) {
                        const d = new Date(h.getFullYear(), h.getMonth() - i, 1);
                        out.push({ a: iso(d), b: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)), l: MESES[d.getMonth()] });
                    }
                }
                return out;
            },
            serieGrafico(n, g) {
                if (!n) return { itens: [], pontos: '', total: 0 };
                const soma = (arr, a, b, campo = 'valor') => arr.filter(x => x.d >= a && x.d <= b).reduce((s, x) => s + num(x[campo]), 0);
                const { vendas, custos: gastos } = this.movsFiltrados(n);
                const itens = (this.fn.dia || this.fn.mes ? this.baldesFiltro() : this.baldes(g.janela)).map(k => {
                    const custos = soma(gastos, k.a, k.b) + soma(vendas, k.a, k.b, 'custo');
                    const v = g.metrica === 'vendas' ? soma(vendas, k.a, k.b)
                        : g.metrica === 'custos' ? custos
                        : soma(vendas, k.a, k.b) - custos;
                    return { l: k.l, v };
                });
                const max = Math.max(...itens.map(i => Math.abs(i.v)), 1);
                itens.forEach(i => { i.h = Math.round(Math.abs(i.v) / max * 100); i.neg = i.v < 0; });
                const vs = itens.map(i => i.v), mn = Math.min(...vs), span = (Math.max(...vs) - mn) || 1;
                const pontos = (itens.length > 1 ? itens : [...itens, ...itens]).map((i, k, l) => `${(k / (l.length - 1) * 100).toFixed(1)},${(36 - ((i.v - mn) / span) * 32).toFixed(1)}`).join(' ');
                return { itens, pontos, total: vs.reduce((a, b) => a + b, 0) };
            },
            addGrafico() {
                const n = this.neg();
                if (n) n.graficos.push({ id: uid(), titulo: 'Novo gráfico', metrica: 'vendas', janela: '4s', estilo: 'barras' });
            },
            remGrafico(n, id) { const i = n.graficos.findIndex(x => x.id === id); if (i >= 0) n.graficos.splice(i, 1); },
            addConexao() {
                const n = this.neg(), f = this.cn;
                if (!n || !f.nome.trim()) return;
                n.conexoes.push({ id: uid(), tipo: f.tipo, nome: f.nome.trim(), gasto: num(f.gasto), nota: f.nota.trim(), ativa: true });
                this.cn = { tipo: f.tipo, nome: '', gasto: '', nota: '' };
            },
            remConexao(n, id) { const i = n.conexoes.findIndex(x => x.id === id); if (i >= 0) n.conexoes.splice(i, 1); },

            /* ================= conectar seu sistema (lógica própria → vendas e custos do negócio) ================= */
            async apiCarregar() {
                if (this.api.carregado || !this.cfg.api) return;
                try { const j = await pedirJson(this.cfg.api); this.api.ligado = j.ligado; this.api.base = j.base; } catch (e) { this.api.erro = e.message; }
                this.api.carregado = true;
            },
            async apiGerar() {
                if (this.api.ligado && !confirm('Gerar uma chave nova? A chave atual para de funcionar na hora (troque no seu sistema).')) return;
                this.api.ocupado = true; this.api.erro = ''; this.api.ok = '';
                try { const j = await pedirJson(this.cfg.api + '/chave', 'POST'); Object.assign(this.api, { ligado: true, chave: j.chave, base: j.base }); this.api.ok = 'Chave criada. Copie agora: por segurança ela não aparece de novo.'; }
                catch (e) { this.api.erro = e.message; } finally { this.api.ocupado = false; }
            },
            async apiDesligar() {
                if (!confirm('Desligar a conexão? O seu sistema não consegue mais lançar nem ler os negócios.')) return;
                this.api.ocupado = true; this.api.erro = '';
                try { await pedirJson(this.cfg.api + '/chave', 'DELETE'); Object.assign(this.api, { ligado: false, chave: '', ok: 'Conexão desligada.' }); }
                catch (e) { this.api.erro = e.message; } finally { this.api.ocupado = false; }
            },
            async apiTestar() {
                if (!this.api.chave) return;
                this.api.ocupado = true; this.api.erro = ''; this.api.ok = '';
                try {
                    const r = await fetch(this.api.base, { headers: { Accept: 'application/json', Authorization: 'Bearer ' + this.api.chave } });
                    const j = await r.json().catch(() => ({}));
                    if (!r.ok) throw new Error(j.message || 'Não respondeu (' + r.status + ').');
                    this.api.ok = 'Funcionando: a chave enxerga ' + j.negocios.length + (j.negocios.length === 1 ? ' negócio.' : ' negócios.');
                } catch (e) { this.api.erro = e.message; } finally { this.api.ocupado = false; }
            },
            apiCopiar(t) { navigator.clipboard?.writeText(t).then(() => this.aviso('Copiado.'), () => this.aviso('Não deu para copiar; selecione e copie.')); },
            /** Exemplo pronto para colar, com a chave (se acabou de ser gerada) e o negócio aberto. */
            apiExemplo() {
                const k = this.api.chave || 'SUA_CHAVE', url = (this.api.base || '/api/negocios') + '/lancamentos';
                const n = this.neg()?.nome || 'Minha loja';
                const corpo = { negocio: n, tipo: 'venda', valor: 59.9, descricao: 'Camiseta preta M', canal: 'Site', id_externo: 'pedido-1042' };
                const js = JSON.stringify(corpo, null, 2);
                if (this.api.ling === 'js') return `await fetch('${url}', {\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ${k}' },\n  body: JSON.stringify(${js.replace(/\n/g, '\n  ')}),\n});`;
                if (this.api.ling === 'py') return `import requests\n\nrequests.post(\n    '${url}',\n    headers={'Authorization': 'Bearer ${k}'},\n    json=${js.replace(/\n/g, '\n    ').replace(/: 59.9/, ': 59.90')},\n)`;
                if (this.api.ling === 'sheets') return `// Google Planilhas › Extensões › Apps Script\nfunction lancarVenda(descricao, valor) {\n  UrlFetchApp.fetch('${url}', {\n    method: 'post', contentType: 'application/json',\n    headers: { Authorization: 'Bearer ${k}' },\n    payload: JSON.stringify({ negocio: '${n.replace(/'/g, "\\'")}', tipo: 'venda', valor: valor, descricao: descricao }),\n  });\n}`;
                return `curl -X POST '${url}' \\\n  -H 'Authorization: Bearer ${k}' \\\n  -H 'Content-Type: application/json' \\\n  -d '${JSON.stringify(corpo).replace(/'/g, "'\\''")}'`;
            },

            /* ================= produtos (área Negócios, o mesmo catálogo da loja) ================= */
            async carregarProdutos() {
                try {
                    const j = await pedirJson(this.cfg.produtos);
                    this.prod.lista = j.produtos || []; this.prod.cats = j.categorias || []; this.prod.temLoja = !!j.loja;
                    this.prod.erro = '';
                } catch (e) { this.prod.erro = 'Não consegui carregar o catálogo: ' + e.message; }
                this.prod.carregado = true;
            },
            async carregarVendasLoja() {
                if (!this.cfg.vendasLoja) return;
                try {
                    const j = await pedirJson(this.cfg.vendasLoja);
                    this.lojaVendas = (j.vendas || []).map(v => ({ ...v, loja: true }));
                    this.lojaNome = j.loja;
                } catch { this.lojaVendas = []; }
            },
            produtosFiltrados() {
                const b = norm(this.prod.busca.trim()), c = this.prod.cat;
                return this.prod.lista.filter(p => (!c || p.categoria === c)
                    && (!b || norm(p.nome + ' ' + (p.sku || '') + ' ' + (p.categoria || '')).includes(b)));
            },
            novoProduto() { this.prod.form = produtoVazio(); this.prod.form.na_loja = this.prod.temLoja; this.prod.aberto = true; this.prod.erro = ''; this.$nextTick(() => this.$refs.prodNome?.focus()); },
            editarProduto(p) {
                this.prod.form = { ...produtoVazio(), ...p, preco: p.preco, custo: p.custo ?? '', estoque: p.estoque ?? '', sku: p.sku || '', categoria: p.categoria || '', descricao: p.descricao || '' };
                this.prod.aberto = true; this.prod.erro = '';
                this.$nextTick(() => { this.$refs.prodForm?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); this.$refs.prodNome?.focus(); });
            },
            margemForm() {
                const f = this.prod.form, pr = num(f.preco), cu = f.custo === '' || f.custo === null ? null : num(f.custo);
                return cu === null || pr <= 0 ? null : (pr - cu) / pr * 100;
            },
            margemTexto(m) { return m === null || m === undefined ? '—' : this.pc(m); },
            async salvarProduto(form) {
                const f = this.prod.form;
                if (!String(f.nome).trim()) { this.prod.erro = 'Dê um nome ao produto ou serviço.'; return; }
                if (num(f.preco) <= 0) { this.prod.erro = 'Informe o preço de venda.'; return; }
                const fd = new FormData();
                ['nome', 'sku', 'tipo', 'categoria', 'descricao', 'preco', 'custo', 'estoque'].forEach(k => fd.append(k, f[k] === null || f[k] === undefined ? '' : String(f[k]).trim()));
                fd.append('na_loja', f.na_loja ? '1' : '0');
                if (f.tirar_foto) fd.append('tirar_foto', '1');
                const arq = form.querySelector('input[type=file]')?.files?.[0];
                if (arq) fd.append('foto', arq);
                this.prod.salvando = true; this.prod.erro = '';
                try {
                    const j = await pedirJson(f.id ? `${this.cfg.produtos}/${f.id}` : this.cfg.produtos, 'POST', fd);
                    const i = this.prod.lista.findIndex(p => p.id === j.produto.id);
                    if (i >= 0) this.prod.lista.splice(i, 1, j.produto); else this.prod.lista.push(j.produto);
                    this.prod.lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
                    if (j.produto.categoria && !this.prod.cats.includes(j.produto.categoria)) this.prod.cats.push(j.produto.categoria);
                    this.aviso(f.id ? 'Produto salvo.' : 'Produto cadastrado.');
                    this.prod.form = produtoVazio(); this.prod.aberto = false;
                    form.reset();
                } catch (e) { this.prod.erro = e.message; } finally { this.prod.salvando = false; }
            },
            async remProduto(p) {
                if (!confirm(`Apagar "${p.nome}" do catálogo?${p.na_loja ? ' Ele também sai da loja.' : ''} As vendas e pedidos antigos continuam com o nome e o preço.`)) return;
                try {
                    await pedirJson(`${this.cfg.produtos}/${p.id}`, 'DELETE');
                    const i = this.prod.lista.findIndex(x => x.id === p.id);
                    if (i >= 0) this.prod.lista.splice(i, 1);
                    if (this.prod.form.id === p.id) { this.prod.form = produtoVazio(); this.prod.aberto = false; }
                    this.aviso('Produto apagado.');
                } catch (e) { this.aviso(e.message); }
            },
            /* Atalho "Vender" da lista: abre a aba Negócios com o produto escolhido no lançamento. */
            venderProduto(p) {
                this.ir('negocios');
                if (!this.neg()) { this.aviso('Crie ou escolha um negócio para lançar a venda.'); return; }
                this.cad.aberto = ''; this.mv.modo = 'venda'; this.mv.produto = String(p.id); this.mv.qtd = 1; this.escolherProduto();
            },
            estoqueTexto(p) { return p.estoque === null || p.estoque === undefined ? (p.tipo === 'servico' ? 'serviço' : 'sem controle') : p.estoque + (p.estoque === 1 ? ' unid.' : ' unid.'); },

            /* ================= clientes (área Negócios) ================= */
            addCliente() {
                const f = this.cl;
                if (!f.nome.trim()) { this.clErro = 'Digite o nome do cliente.'; return; }
                this.estado.clientes.push({ id: uid(), nome: f.nome.trim().slice(0, 120), contato: f.contato.trim().slice(0, 120), tags: f.tags.trim().slice(0, 120), nota: '', pedidos: 0, total: 0 });
                this.cl = { nome: '', contato: '', tags: '' }; this.clErro = '';
            },
            remCliente(c) {
                if (!confirm(`Remover "${c.nome}" dos clientes?`)) return;
                const i = this.estado.clientes.findIndex(x => x.id === c.id);
                if (i >= 0) this.estado.clientes.splice(i, 1);
            },
            clientesFiltrados() {
                const q = norm(this.clBusca || '');
                const l = [...this.estado.clientes].sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
                return q ? l.filter(c => norm(`${c.nome} ${c.contato} ${c.tags}`).includes(q)) : l;
            },
            /** WhatsApp (só números, com DDD) ou e-mail; nada de link para o que não for nenhum dos dois. */
            linkContato(c) {
                const t = String(c.contato || '').trim();
                if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t)) return 'mailto:' + t;
                const d = t.replace(/\D/g, '');
                return d.length >= 10 ? 'https://wa.me/' + (d.length <= 11 ? '55' + d : d) : '';
            },
            /* ---------- mensagens prontas (WhatsApp) ---------- */
            zapNumero(c) { const d = String(c?.contato || '').replace(/\D/g, ''); return !String(c?.contato || '').includes('@') && d.length >= 10 ? (d.length <= 11 ? '55' + d : d) : ''; },
            zapPreencher(texto, c) {
                const nome = String(c?.nome || '').trim(), loja = this.cfg.nomeLoja || 'nossa loja';
                return String(texto || '').replace(/\{primeiro_nome\}/g, nome.split(/\s+/)[0] || nome).replace(/\{nome\}/g, nome).replace(/\{loja\}/g, loja);
            },
            /** Abre o painel para um cliente (ou para a fila dos filtrados, quando c é null). */
            zapAbrir(c) {
                const m = this.estado.msgModelos[0];
                const fila = c ? [] : this.clientesFiltrados().filter(x => this.zapNumero(x)).map(x => x.id);
                if (!c && !fila.length) { this.aviso('Nenhum cliente da busca tem WhatsApp com DDD.'); return; }
                this.zap = { aberto: true, cli: c ? c.id : null, modelo: m ? m.id : '', texto: m ? m.texto : '', fila, feitos: [], editar: false };
                if (c && this.zo.configurado) { this.zo.modelo = ''; this.zapCarregarConversa(); }
            },
            zapCliente() { return this.estado.clientes.find(c => c.id === this.zap.cli) || null; },
            zapEscolher(id) { const m = this.estado.msgModelos.find(x => x.id === id); this.zap.modelo = id; if (m) this.zap.texto = m.texto; },
            zapLink(c) { const n = this.zapNumero(c); return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(this.zapPreencher(this.zap.texto, c)) : ''; },
            /** Registra o envio no histórico do cliente (o WhatsApp abre em outra aba, já com o texto). */
            zapEnviou(c) {
                c.msgs ??= [];
                const m = this.estado.msgModelos.find(x => x.id === this.zap.modelo);
                c.msgs.unshift({ em: new Date().toISOString(), modelo: m ? m.nome : 'Mensagem', texto: this.zapPreencher(this.zap.texto, c).slice(0, 1000) });
                c.msgs.splice(20);
                if (!this.zap.cli) this.zap.feitos = [...(this.zap.feitos || []), c.id];
            },
            zapUltima(c) { const m = (c.msgs || [])[0]; return m ? m.modelo + ' · ' + new Date(m.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : ''; },
            zapNovoModelo() {
                if (this.estado.msgModelos.length >= 30) { this.aviso('Limite de 30 mensagens prontas.'); return; }
                const m = { id: uid(), nome: 'Nova mensagem', texto: this.zap.texto || 'Olá, {primeiro_nome}!' };
                this.estado.msgModelos.push(m);
                this.zap.modelo = m.id;
                this.zap.editar = true;
            },
            zapSalvarModelo() { const m = this.estado.msgModelos.find(x => x.id === this.zap.modelo); if (m) { m.texto = this.zap.texto.slice(0, 1500); this.aviso('Mensagem pronta atualizada.'); } },
            zapTirarModelo() {
                const i = this.estado.msgModelos.findIndex(x => x.id === this.zap.modelo);
                if (i < 0 || !confirm('Apagar esta mensagem pronta?')) return;
                this.estado.msgModelos.splice(i, 1);
                this.zapEscolher(this.estado.msgModelos[0]?.id || '');
            },
            /* ---------- WhatsApp oficial (Cloud API; servidor em ZapController) ----------
               zo guarda a configuração, as conversas e a conversa aberta. Sem configuração, vale o wa.me acima. */
            async zapApi(caminho, op = {}) {
                // corpo em base64: o mod_security da hospedagem recusa (406) textos que parecem SQL ou código
                if (op.dados) {
                    const bytes = new TextEncoder().encode(JSON.stringify(op.dados));
                    let bin = ''; bytes.forEach(x => { bin += String.fromCharCode(x); });
                    op = Object.assign({}, op, { body: JSON.stringify({ b64: btoa(bin) }) });
                    delete op.dados;
                }
                const r = await fetch(this.cfg.zapApi + caminho, Object.assign({ credentials: 'same-origin' }, op, { headers: Object.assign({
                    Accept: 'application/json', 'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '',
                }, op.headers || {}) }));
                const j = await r.json().catch(() => ({}));
                return { ok: r.ok && j.ok !== false, status: r.status, j };
            },
            async zapEstado() {
                if (!this.cfg.zapApi) return;
                try {
                    const { ok, j } = await this.zapApi('');
                    if (!ok) return;
                    Object.assign(this.zo, { carregado: true, configurado: j.configurado, falta: j.falta || [], eDono: j.eDono, config: j.config, webhook: j.webhook, conversas: j.conversas || [] });
                    if (j.config && !this.zo.form.phone_number_id) Object.assign(this.zo.form, { phone_number_id: j.config.phone_number_id || '', waba_id: j.config.waba_id || '', verify_token: j.config.verify_token || '' });
                } catch (e) { /* sem rede: tenta de novo no próximo ciclo */ }
            },
            zapIniciar() {
                if (!this.cfg.zapApi) return;
                this.zapEstado();
                // conversa aberta: confere a cada 8 s; lista e contadores: a cada 45 s (só com a aba visível)
                let n = 0;
                setInterval(() => {
                    if (document.hidden) return;
                    n++;
                    if (this.zap.aberto && this.zapCliente() && this.zo.configurado) this.zapCarregarConversa(true);
                    if (n % 6 === 0 || (this.zo.painel && n % 2 === 0)) this.zapEstado();
                }, 8000);
            },
            zapChave(t) {
                let d = String(t || '').replace(/\D/g, '');
                if (d.length >= 10 && d.length <= 11) d = '55' + d;
                return d.startsWith('55') && (d.length === 12 || d.length === 13) ? d.slice(2, 4) + d.slice(-8) : d.slice(-20);
            },
            /** Conversa do WhatsApp oficial com o cliente (pelo telefone; o WhatsApp às vezes tira o 9). */
            zapConversaDe(c) { const k = this.zapNumero(c) ? this.zapChave(this.zapNumero(c)) : ''; return k ? this.zo.conversas.find(x => x.chave === k) || null : null; },
            zapNaoLidas(c) { return this.zapConversaDe(c)?.nao_lidas || 0; },
            zapTotalNaoLidas() { return this.zo.conversas.reduce((s, c) => s + (c.nao_lidas || 0), 0); },
            async zapCarregarConversa(quieto) {
                const c = this.zapCliente();
                if (!c || !this.zo.configurado || !this.zapNumero(c)) return;
                if (!quieto) { this.zo.msgs = []; this.zo.conversa = null; this.zo.erro = ''; this.zo.modelos = null; }
                try {
                    const { ok, j } = await this.zapApi('/conversa?tel=' + encodeURIComponent(this.zapNumero(c)));
                    if (!ok || this.zapCliente()?.id !== c.id) return;
                    const novas = (j.mensagens || []).length !== this.zo.msgs.length;
                    this.zo.msgs = j.mensagens || []; this.zo.conversa = j.conversa;
                    const k = this.zo.conversas.find(x => x.id === j.conversa?.id); if (k) k.nao_lidas = 0;
                    if (novas) this.$nextTick(() => { const el = document.getElementById('zap-fio'); if (el) el.scrollTop = el.scrollHeight; });
                    if (j.conversa && !j.conversa.janela && this.zo.modelos === null) this.zapCarregarModelos();
                } catch (e) { /* tenta no próximo ciclo */ }
            },
            /** Abre a conversa de um número que escreveu (mesmo sem ser cliente: vira cliente novo). */
            zapAbrirConversa(cv) {
                let c = this.estado.clientes.find(x => x.id === cv.cliente_id) || this.estado.clientes.find(x => this.zapNumero(x) && this.zapChave(this.zapNumero(x)) === cv.chave);
                if (!c) {
                    if (!confirm(`${cv.nome || '+' + cv.telefone} ainda não está nos clientes. Adicionar agora?`)) return;
                    c = { id: uid(), nome: cv.nome || '+' + cv.telefone, contato: '+' + cv.telefone, tags: 'whatsapp', nota: '' };
                    this.estado.clientes.unshift(c);
                }
                this.zo.painel = false;
                this.zapAbrir(c);
            },
            zapJanela() { return !!this.zo.conversa?.janela; },
            zapJanelaAte() { const t = this.zo.conversa?.janela_ate; return t ? new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : ''; },
            async zapCarregarModelos() {
                this.zo.modelos = [];
                const { ok, j } = await this.zapApi('/modelos');
                if (!ok) { this.zo.erroModelos = j.erro || 'Não deu para ler os modelos aprovados.'; return; }
                this.zo.erroModelos = '';
                this.zo.modelos = j.modelos || [];
                if (this.zo.modelos[0] && !this.zo.modelo) this.zapEscolherModeloOficial(this.zo.modelos[0].nome);
            },
            zapEscolherModeloOficial(nome) {
                const m = (this.zo.modelos || []).find(x => x.nome === nome);
                this.zo.modelo = nome;
                this.zo.params = m ? Array.from({ length: m.params }, (_, i) => (i === 0 ? String(this.zapCliente()?.nome || '').split(/\s+/)[0] : '')) : [];
            },
            zapModeloOficial() { return (this.zo.modelos || []).find(x => x.nome === this.zo.modelo) || null; },
            /** Envia pela API: texto livre na janela de 24 h; fora dela, o modelo aprovado escolhido. */
            async zapResponder(comModelo) {
                const c = this.zapCliente();
                if (!c || this.zo.enviando) return;
                const texto = comModelo ? '' : this.zapPreencher(this.zap.texto, c).trim();
                if (!comModelo && !texto) { this.zo.erro = 'Escreva a mensagem.'; return; }
                const m = comModelo ? this.zapModeloOficial() : null;
                if (comModelo && !m) { this.zo.erro = 'Escolha um modelo aprovado.'; return; }
                this.zo.enviando = true; this.zo.erro = '';
                try {
                    const corpo = { tel: this.zapNumero(c), nome: c.nome, cliente_id: c.id };
                    if (m) Object.assign(corpo, { modelo: m.nome, idioma: m.idioma, params: this.zo.params });
                    else corpo.texto = texto;
                    const { ok, j } = await this.zapApi('/enviar', { method: 'POST', dados: corpo });
                    if (!ok) {
                        this.zo.erro = j.erro || (j.message ?? 'Não deu para enviar.');
                        if (j.janela === false) { if (this.zo.conversa) this.zo.conversa.janela = false; else this.zo.conversa = { janela: false }; if (this.zo.modelos === null) this.zapCarregarModelos(); }
                    } else {
                        this.zapEnviou(c);
                        if (!comModelo) this.zap.texto = '';
                        await this.zapCarregarConversa(true);
                        this.zapEstado();
                    }
                } catch (e) { this.zo.erro = 'Sem conexão com o servidor.'; }
                this.zo.enviando = false;
            },
            zapStatus(m) { return { sent: '✓', delivered: '✓✓', read: '✓✓ lida', failed: '⚠ falhou', recebida: '' }[m.status] || ''; },
            async zapSalvarConfig() {
                this.zo.salvando = true; this.zo.erroCfg = ''; this.zo.okCfg = '';
                try {
                    const { ok, j } = await this.zapApi('/config', { method: 'POST', dados: this.zo.form });
                    if (!ok) this.zo.erroCfg = j.erro || (j.errors ? Object.values(j.errors).flat()[0] : (j.message || 'Não deu para salvar.'));
                    else { this.zo.okCfg = j.aviso || 'WhatsApp oficial salvo.'; this.zo.form.access_token = ''; this.zo.form.app_secret = ''; this.zo.form.verify_token = ''; await this.zapEstado(); }
                } catch (e) { this.zo.erroCfg = 'Sem conexão com o servidor.'; }
                this.zo.salvando = false;
            },
            async zapRemoverConfig() {
                if (!confirm('Desligar o WhatsApp oficial? O token sai do site; as conversas continuam guardadas.')) return;
                await this.zapApi('/config', { method: 'DELETE' });
                this.zo.form = { phone_number_id: '', waba_id: '', access_token: '', app_secret: '', verify_token: '' };
                await this.zapEstado();
            },
            zapCopiar(t) { navigator.clipboard?.writeText(t).then(() => this.aviso('Copiado.'), () => this.aviso('Selecione e copie com Ctrl+C.')); },
            async importarClientesLoja() {
                if (!this.cfg.clientesLoja) return;
                try {
                    const r = await fetch(this.cfg.clientesLoja, { credentials: 'same-origin', headers: { Accept: 'application/json', 'X-WF-Dono': '' } });
                    if (!r.ok) throw new Error(String(r.status));
                    const j = await r.json();
                    const chave = t => String(t || '').toLowerCase().replace(/\s+/g, '');
                    let novos = 0, atualizados = 0;
                    (j.clientes || []).forEach(n => {
                        const ja = this.estado.clientes.find(c => chave(c.contato) && chave(c.contato) === chave(n.contato));
                        if (ja) { ja.pedidos = n.pedidos; ja.total = n.total; atualizados++; }
                        else { this.estado.clientes.push({ id: uid(), nome: n.nome, contato: n.contato, tags: 'loja', nota: '', pedidos: n.pedidos, total: n.total }); novos++; }
                    });
                    this.aviso(novos || atualizados ? `${novos} clientes novos e ${atualizados} atualizados com os pedidos da loja.` : 'Ninguém comprou na sua loja ainda.');
                } catch { this.aviso('Não consegui buscar os pedidos da loja.'); }
            },

            /* ================= trabalho: projetos ================= */
            addProjeto() {
                const t = this.novoProj.trim();
                if (!t) return;
                this.estado.projetos.push({ id: uid(), nome: t, status: 'fazer', nota: '', doc: '', anexos: [] });
                this.novoProj = '';
            },
            projDe(st) { return this.estado.projetos.filter(p => p.status === st); },
            moverProj(p, dir) {
                const ids = this.colunas.map(c => c.id), i = ids.indexOf(p.status) + dir;
                if (i >= 0 && i < ids.length) p.status = ids[i];
            },
            remProj(id) { const i = this.estado.projetos.findIndex(x => x.id === id); if (i >= 0) this.estado.projetos.splice(i, 1); },

            /* ---- anexos externos dos projetos (PDF, Word, texto e links) ---- */
            anexarArquivo(p, file) {
                if (!file) return;
                if (!/\.(pdf|docx?|odt|rtf|txt)$/i.test(file.name)) { this.aviso('Use PDF, Word ou texto.'); return; }
                if (file.size > 3 * 1024 * 1024) { this.aviso('O arquivo passa de 3 MB.'); return; }
                const r = new FileReader();
                r.onload = () => {
                    (p.anexos ??= []).push({ id: uid(), tipo: 'arquivo', nome: file.name, mime: file.type, data: r.result });
                    this.aviso('Arquivo anexado.');
                };
                r.readAsDataURL(file);
            },
            anexarLink(p, url) {
                url = String(url || '').trim();
                if (!url) return;
                if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
                let nome;
                try { nome = new URL(url).hostname.replace(/^www\./, ''); } catch { this.aviso('Link inválido.'); return; }
                (p.anexos ??= []).push({ id: uid(), tipo: 'link', nome, url });
            },
            remAnexo(p, id) {
                const i = (p.anexos || []).findIndex(x => x.id === id);
                if (i >= 0) p.anexos.splice(i, 1);
            },
            async abrirAnexo(a) {
                if (a.tipo === 'link') {
                    // só http(s): um anexo vindo de outra pessoa ou de arquivo importado não pode ser javascript:
                    if (/^https?:\/\//i.test(String(a.url || ''))) window.open(a.url, '_blank', 'noopener');
                    return;
                }
                if (!/^data:/i.test(String(a.data || ''))) return;
                const bruto = await (await fetch(a.data)).blob();
                // abre na aba só o que é PDF de verdade; o resto é baixado (um data:text/html aberto rodaria script no site)
                const pdf = a.mime === 'application/pdf' && /^data:application\/pdf[;,]/i.test(a.data);
                const blob = new Blob([await bruto.arrayBuffer()], { type: pdf ? 'application/pdf' : 'application/octet-stream' });
                const url = URL.createObjectURL(blob);
                if (pdf) window.open(url, '_blank');
                else { const l = document.createElement('a'); l.href = url; l.download = a.nome; l.click(); }
                setTimeout(() => URL.revokeObjectURL(url), 60000);
            },

            /* ================= documentos =================
               Toda a lógica (modelos, elementos, formatação, prévia, impressão) está em documentos.js. */

            /* ================= vínculos dos blocos ================= */
            rotuloLink(l) {
                if (l.t === 'negocio') return this.estado.negocios.find(n => n.id === l.id)?.nome || 'negócio removido';
                if (l.t === 'doc') return this.estado.docs.find(d => d.id === l.id)?.titulo || 'documento removido';
                return this.tarefas.find(t => String(t.id) === String(l.id))?.titulo || 'tarefa removida';
            },
            abrirLink(l) {
                if (l.t === 'negocio') { this.estado.negAtivo = l.id; this.ir('negocios'); }
                else if (l.t === 'doc') {
                    // os documentos moram na área Negócios; na Carteira o vínculo antigo leva para lá
                    if (MODO !== 'negocios') { location.href = this.cfg.negocios || '/areas/negocios'; return; }
                    this.estado.docAtivo = l.id; this.ir('docs');
                }
                else this.ir('tarefas');
            },

            /* Ajusta a altura do bloco à proporção da imagem (só quando a imagem muda). */
            ajustarImagem(b, img) {
                if (!img.naturalWidth) return;
                const ratio = img.naturalHeight / img.naturalWidth;
                if (b.dados.ratio === ratio) return;          // não sobrescreve redimensionamento manual
                b.dados.ratio = ratio;
                const L = this.estado.layout?.[b.secao]?.[b.id];
                if (!L) return;
                const cabecalho = 46, padding = 32;           // topo do bloco + padding do corpo
                L.h = Math.max(Math.round((L.w - padding) * ratio) + cabecalho + padding, 80);
            },
        };
    };
})();
