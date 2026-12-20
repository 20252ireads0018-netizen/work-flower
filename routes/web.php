<?php

use App\Http\Controllers\AmbienteController;
use App\Http\Controllers\AppInstalavelController;
use App\Http\Controllers\AreaController;
use App\Http\Controllers\AreasContaController;
use App\Http\Controllers\AssinaturaController;
use App\Http\Controllers\AtalhoController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BibliotecaController;
use App\Http\Controllers\CalendarioController;
use App\Http\Controllers\CarteiraController;
use App\Http\Controllers\CartoesController;
use App\Http\Controllers\CompartilharController;
use App\Http\Controllers\CorpoController;
use App\Http\Controllers\DiversoController;
use App\Http\Controllers\DoisFatoresController;
use App\Http\Controllers\DownloadController;
use App\Http\Controllers\EditorPdfController;
use App\Http\Controllers\EquipeController;
use App\Http\Controllers\FundoController;
use App\Http\Controllers\InvestimentosController;
use App\Http\Controllers\LojaController;
use App\Http\Controllers\LojaPublicaController;
use App\Http\Controllers\MarketplaceController;
use App\Http\Controllers\MenteController;
use App\Http\Controllers\MidiaController;
use App\Http\Controllers\NegociosController;
use App\Http\Controllers\PainelController;
use App\Http\Controllers\PixAdminController;
use App\Http\Controllers\PreferenciasController;
use App\Http\Controllers\ProdutosController;
use App\Http\Controllers\PromocaoAdminController;
use App\Http\Controllers\ReclamacaoController;
use App\Http\Controllers\RedesController;
use App\Http\Controllers\SitesWebsightController;
use App\Http\Controllers\TarefaController;
use App\Http\Controllers\TemaController;
use App\Http\Controllers\WorkflowsProntosController;
use App\Http\Controllers\WorkflowTransferController;
use App\Http\Controllers\YoutubeController;
use App\Http\Controllers\ZapController;
use App\Http\Middleware\SoAdmin;
use App\Models\Tarefa;
use App\Models\User;
use App\Support\Ambiente;
use App\Support\Anuncios;
use App\Support\Ativacao;
use App\Support\MotivosPdf;
use App\Support\PedacosBanco;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Http\Request;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;

// Páginas públicas (abrem para qualquer pessoa, logada ou não).
// A raiz mostra a página inicial para visitantes e leva quem está logado ao painel.
// Quem chega pelos anúncios de estudos (utm_campaign wf-cadastros / wf-pos-enem) vê a abertura de estudos;
// /estudos mostra essa mesma versão sem depender da utm.
Route::get('/', function (Request $request) {
    if (auth()->check()) {
        return redirect()->route('painel');
    }
    $estudos = in_array($request->query('utm_campaign'), ['wf-cadastros', 'wf-pos-enem'], true);

    return view('publico.inicio', ['estudos' => $estudos]);
})->name('inicio');

Route::get('/estudos', function () {
    return auth()->check()
        ? redirect()->route('painel')
        : view('publico.inicio', ['estudos' => true]);
})->name('estudos');

// Resgate dos códigos vendidos fora do site (Shopee): plano vitalício na conta
Route::get('/ativar', [\App\Http\Controllers\AtivarController::class, 'index'])->name('ativar');
Route::post('/ativar', [\App\Http\Controllers\AtivarController::class, 'resgatar'])->middleware('throttle:10,1')->name('ativar.resgatar');

Route::view('/privacidade', 'publico.privacidade')->name('privacidade');
Route::view('/termos', 'publico.termos')->name('termos');

// descadastro dos e-mails de ativação (link assinado em cada e-mail, sem precisar entrar na conta)
Route::get('/emails/sair/{user}', function (User $user) {
    Ativacao::sair($user->id);

    return view('publico.descadastro');
})->middleware(['signed', 'throttle:20,1'])->name('emails.sair');
Route::view('/contato', 'publico.contato')->name('contato');

// Atalho para uma tela de plugin na área de trabalho / tela inicial (cada um vira um app próprio)
Route::middleware(['auth', 'throttle:60,1'])->controller(AtalhoController::class)->group(function () {
    Route::get('/atalho', 'pagina')->name('atalho');
    Route::get('/atalhos', 'lista')->name('atalhos');
    Route::get('/atalho/manifesto', 'manifesto')->name('atalho.manifesto');
    Route::get('/atalho/arquivo', 'arquivo')->name('atalho.arquivo');
    Route::delete('/atalhos/meus', 'esquecer')->name('atalhos.esquecer');
});

// Work Flower como app instalável (PWA): manifesto, service worker e página "sem conexão".
// Saem pelo Laravel para usar a base real do site (subpasta /work-flower em produção). Sem sessão nem cookies:
// o navegador pede o sw.js sozinho a cada visita e isso não deve abrir sessões.
Route::withoutMiddleware([
    StartSession::class,
    ShareErrorsFromSession::class,
    AddQueuedCookiesToResponse::class,
    PreventRequestForgery::class,
    ValidateCsrfToken::class,
    VerifyCsrfToken::class,
])->controller(AppInstalavelController::class)->group(function () {
    Route::get('/manifest.webmanifest', 'manifesto')->name('app.manifesto');
    Route::get('/sw.js', 'serviceWorker')->name('app.sw');
    Route::get('/offline', 'offline')->name('app.offline');
    // instalador leve para Windows (.cmd que cria os atalhos do app); botões "Baixar o app" (partials/instalar-app)
    Route::get('/app/instalar-windows', 'instaladorWindows')->middleware('throttle:20,1')->name('app.windows');
});
// instalador completo (app + agente com os textos rápidos no Windows inteiro): só logado, leva um código de uso único
Route::get('/app/instalar-windows-completo', [AppInstalavelController::class, 'instaladorWindowsCompleto'])
    ->middleware(['auth', 'throttle:6,1'])->name('app.windows.completo');
// só os textos rápidos no Windows inteiro (sem reinstalar o app): .cmd pequeno com código de uso único
Route::get('/textos-rapidos/instalar-windows', [AppInstalavelController::class, 'instaladorTextos'])
    ->middleware(['auth', 'throttle:10,1'])->name('textos.windows');

// Animação de apresentação (rolagem), aberta pela tela de login. Pública, para visitantes.
Route::view('/conheca', 'conheca')->name('demo');

// PDF com os motivos para usar o Work Flower, baixado pelos botões da apresentação.
Route::get('/conheca/motivos.pdf', fn () => response(MotivosPdf::gerar(), 200, [
    'Content-Type' => 'application/pdf',
    'Content-Disposition' => 'attachment; filename="por-que-usar-o-work-flower.pdf"',
    'Cache-Control' => 'public, max-age=3600',
]))->middleware('throttle:30,1')->name('demo.motivos');

// Mini lojas (Carteira › Loja): vitrine pública, pedido e Pix na chave do dono da loja. Abertas para qualquer pessoa.
Route::prefix('/loja/{slug}')->where(['slug' => '[a-z0-9-]{3,40}'])->name('loja.')->group(function () {
    Route::get('/', [LojaPublicaController::class, 'ver'])->middleware('throttle:120,1')->name('ver');
    Route::post('/pedido', [LojaPublicaController::class, 'pedir'])->middleware('throttle:10,1')->name('pedir');
    Route::get('/pedido/{codigo}', [LojaPublicaController::class, 'pedido'])
        ->where('codigo', 'LJ[A-Z0-9]{14}')->middleware('throttle:60,1')->name('pedido');
    Route::post('/pedido/{codigo}/paguei', [LojaPublicaController::class, 'paguei'])
        ->where('codigo', 'LJ[A-Z0-9]{14}')->middleware('throttle:20,1')->name('paguei');
    Route::get('/cupom', [LojaPublicaController::class, 'cupom'])->middleware('throttle:30,1')->name('cupom');
    Route::post('/pedido/{codigo}/cartao', [LojaPublicaController::class, 'pagarMp'])
        ->where('codigo', 'LJ[A-Z0-9]{14}')->middleware('throttle:20,1')->name('cartao');
    // aviso do Mercado Pago (vem do servidor deles, sem token de formulário; o pagamento é relido na API)
    Route::post('/mp/aviso', [LojaPublicaController::class, 'avisoMp'])
        ->withoutMiddleware([PreventRequestForgery::class, ValidateCsrfToken::class, VerifyCsrfToken::class])
        ->middleware('throttle:120,1')->name('mp.aviso');
    Route::get('/img/{arquivo}', [LojaPublicaController::class, 'imagem'])
        ->where('arquivo', '[A-Za-z0-9]{24}\.(jpg|png|webp)')->middleware('throttle:300,1')->name('img');
});

// ---- WhatsApp oficial (feature/redes): webhook da Cloud API da Meta, sem CSRF; a assinatura X-Hub-Signature-256 é conferida no ZapController
Route::get('/whatsapp/webhook', [ZapController::class, 'verificar'])->middleware('throttle:60,1')->name('zap.webhook');
Route::post('/whatsapp/webhook', [ZapController::class, 'receber'])
    ->withoutMiddleware([PreventRequestForgery::class, ValidateCsrfToken::class, VerifyCsrfToken::class])
    ->middleware('throttle:600,1')->name('zap.webhook.receber');
// ---- fim WhatsApp oficial (webhook)

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'formLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login']);
    // verificação em duas etapas: código do app autenticador depois da senha
    Route::get('/login/dois-fatores', [DoisFatoresController::class, 'formCodigo'])->name('login.dois-fatores');
    Route::post('/login/dois-fatores', [DoisFatoresController::class, 'conferirCodigo'])->middleware('throttle:20,1');
    Route::get('/registro', [AuthController::class, 'formRegistro'])->name('registro');
    Route::post('/registro', [AuthController::class, 'registro']);
});

Route::middleware('auth')->group(function () {
    Route::view('/planos', 'planos')->name('planos');

    // Pagamento dos planos: Pix direto na chave da administração, confirmado à mão em /admin/pix
    Route::get('/assinar/{slug}', [AssinaturaController::class, 'assinar'])
        ->where('slug', '[a-z0-9-]+')->middleware('throttle:20,1')->name('assinar');
    // "Pague uma vez, receba para sempre": Pix da oferta vitalícia valendo agora (Promocao com vitalicio)
    Route::get('/assinar-vitalicio/{promocao}', [AssinaturaController::class, 'vitalicio'])
        ->whereNumber('promocao')->middleware('throttle:20,1')->name('assinar.vitalicio');
    Route::get('/pagamento/pix/{pix}', [AssinaturaController::class, 'ver'])->whereNumber('pix')->name('pix.ver');
    Route::post('/pagamento/pix/{pix}/paguei', [AssinaturaController::class, 'paguei'])
        ->whereNumber('pix')->middleware('throttle:20,1')->name('pix.paguei');
    Route::post('/pagamento/pix/{pix}/cancelar', [AssinaturaController::class, 'cancelar'])
        ->whereNumber('pix')->middleware('throttle:20,1')->name('pix.cancelar');
    Route::middleware(SoAdmin::class)->group(function () {
        Route::post('/admin/novos-usuarios/visto', [PainelController::class, 'novosVistos'])->middleware('throttle:30,1')->name('admin.novos.visto');
        Route::get('/admin/pix', [PixAdminController::class, 'index'])->name('pix.admin');
        // monitoramento: métricas, erros, versões (rollback) e staging
        Route::get('/admin/monitor', [\App\Http\Controllers\MonitorController::class, 'index'])->name('admin.monitor');
        Route::post('/admin/monitor/publicar', [\App\Http\Controllers\MonitorController::class, 'publicar'])->middleware('throttle:6,1')->name('admin.monitor.publicar');
        Route::post('/admin/monitor/restaurar', [\App\Http\Controllers\MonitorController::class, 'restaurar'])->middleware('throttle:6,1')->name('admin.monitor.restaurar');
        // quem do Work Flower também se cadastrou nos outros sites da Websight (config/websight.php)
        Route::get('/admin/sites-websight', [SitesWebsightController::class, 'index'])
            ->middleware('throttle:30,1')->name('admin.sites');
        Route::post('/admin/pix/config', [PixAdminController::class, 'config'])->name('pix.admin.config');
        Route::post('/admin/pix/{pix}/confirmar', [PixAdminController::class, 'confirmar'])
            ->whereNumber('pix')->name('pix.admin.confirmar');
        Route::post('/admin/pix/{pix}/recusar', [PixAdminController::class, 'recusar'])
            ->whereNumber('pix')->name('pix.admin.recusar');
        // Pix dos pedidos das mini lojas (chave da plataforma) e resgates do saldo dos donos
        Route::post('/admin/pix/lojas/{pedido}/confirmar', [PixAdminController::class, 'confirmarPedidoLoja'])
            ->whereNumber('pedido')->name('pix.admin.loja.confirmar');
        Route::post('/admin/pix/lojas/{pedido}/recusar', [PixAdminController::class, 'recusarPedidoLoja'])
            ->whereNumber('pedido')->name('pix.admin.loja.recusar');
        Route::post('/admin/pix/resgates/{resgate}/pagar', [PixAdminController::class, 'pagarResgate'])
            ->whereNumber('resgate')->name('pix.admin.resgate.pagar');
        Route::post('/admin/pix/resgates/{resgate}/recusar', [PixAdminController::class, 'recusarResgate'])
            ->whereNumber('resgate')->name('pix.admin.resgate.recusar');
        // curso da página de vagas (R$ 19,90 por Pix nesta chave)
        Route::post('/admin/pix/cursos/{candidatura}/confirmar', [PixAdminController::class, 'confirmarCurso'])
            ->whereNumber('candidatura')->name('pix.admin.curso.confirmar');
        Route::post('/admin/pix/cursos/{candidatura}/recusar', [PixAdminController::class, 'recusarCurso'])
            ->whereNumber('candidatura')->name('pix.admin.curso.recusar');
        // Promoções relâmpago dos planos
        Route::get('/admin/codigos', [\App\Http\Controllers\AtivarController::class, 'admin'])->name('ativar.admin');
        Route::post('/admin/codigos', [\App\Http\Controllers\AtivarController::class, 'gerar'])->middleware('throttle:20,1')->name('ativar.admin.gerar');
        Route::get('/admin/codigos/csv', [\App\Http\Controllers\AtivarController::class, 'csv'])->name('ativar.admin.csv');
        Route::post('/admin/codigos/{codigo}/entregar', [\App\Http\Controllers\AtivarController::class, 'entregar'])
            ->whereNumber('codigo')->middleware('throttle:60,1')->name('ativar.admin.entregar');
        Route::get('/admin/promocoes', [PromocaoAdminController::class, 'index'])->name('promocoes.admin');
        Route::post('/admin/promocoes', [PromocaoAdminController::class, 'criar'])
            ->middleware('throttle:30,1')->name('promocoes.admin.criar');
        Route::post('/admin/promocoes/{promocao}/encerrar', [PromocaoAdminController::class, 'encerrar'])
            ->whereNumber('promocao')->middleware('throttle:30,1')->name('promocoes.admin.encerrar');
        Route::post('/admin/promocoes/{promocao}/editar', [PromocaoAdminController::class, 'editar'])
            ->whereNumber('promocao')->middleware('throttle:30,1')->name('promocoes.admin.editar');
        Route::post('/admin/promocoes/{promocao}/alternar', [PromocaoAdminController::class, 'alternar'])
            ->whereNumber('promocao')->middleware('throttle:30,1')->name('promocoes.admin.alternar');
    });
    Route::post('/sair', [AuthController::class, 'logout'])->name('logout');

    // Configurações › Segurança: verificação em duas etapas (app autenticador + códigos de recuperação)
    Route::prefix('/seguranca')->name('seguranca')->controller(DoisFatoresController::class)->group(function () {
        Route::get('/', 'pagina')->name('');
        Route::post('/dois-fatores/iniciar', 'iniciar')->middleware('throttle:10,1')->name('.iniciar');
        Route::post('/dois-fatores/confirmar', 'confirmar')->middleware('throttle:10,1')->name('.confirmar');
        Route::post('/dois-fatores/desativar', 'desativar')->middleware('throttle:10,1')->name('.desativar');
        Route::post('/dois-fatores/codigos', 'novosCodigosRecuperacao')->middleware('throttle:10,1')->name('.codigos');
    });

    Route::get('/painel', [PainelController::class, 'index'])->name('painel');
    // conector do Claude (MCP): página para gerar o endereço
    Route::get('/conectar-claude', [\App\Http\Controllers\ClaudeMcpController::class, 'pagina'])->name('claude.conectar');
    Route::post('/conectar-claude', [\App\Http\Controllers\ClaudeMcpController::class, 'gerar'])->middleware('throttle:10,1')->name('claude.conectar.gerar');
    Route::post('/conectar-claude/desligar', [\App\Http\Controllers\ClaudeMcpController::class, 'desligar'])->middleware('throttle:10,1')->name('claude.conectar.desligar');
    // recepção "Você veio pelo quê?" (logo depois de criar a conta; dá para refazer)
    Route::get('/boas-vindas', [\App\Http\Controllers\RecepcaoController::class, 'index'])->name('recepcao');
    Route::post('/boas-vindas', [\App\Http\Controllers\RecepcaoController::class, 'escolher'])->middleware('throttle:10,1')->name('recepcao.escolher');

    // Calendário do painel (eventos com repetição e lembretes no navegador e por e-mail)
    Route::prefix('/calendario')->name('calendario.')->group(function () {
        Route::get('/', [CalendarioController::class, 'lista'])->middleware('throttle:120,1')->name('lista');
        Route::get('/lembretes', [CalendarioController::class, 'lembretes'])->middleware('throttle:30,1')->name('lembretes');
        Route::post('/eventos', [CalendarioController::class, 'criar'])->middleware('throttle:60,1')->name('criar');
        Route::put('/eventos/{evento}', [CalendarioController::class, 'atualizar'])
            ->whereNumber('evento')->middleware('throttle:gravar')->name('atualizar');
        Route::delete('/eventos/{evento}', [CalendarioController::class, 'apagar'])
            ->whereNumber('evento')->middleware('throttle:gravar')->name('apagar');
    });

    // Animações curtas (9:16) para anúncios, com download em MP4: só as contas em Anuncios::CONTAS; as outras recebem 404
    Route::get('/admin/anuncios', function () {
        abort_unless(Anuncios::podeVer(auth()->user()), 404);

        return view('anuncios.index');
    })->middleware(SoAdmin::class)->name('anuncios.index');
    Route::get('/admin/anuncios/{slug}', function (string $slug) {
        abort_unless(Anuncios::podeVer(auth()->user()) && isset(Anuncios::LISTA[$slug]), 404);

        return view('anuncios.'.$slug);
    })->where('slug', '[a-z-]+')->middleware(SoAdmin::class)->name('anuncios.ver');
    Route::put('/tema', [TemaController::class, 'update'])->middleware('throttle:30,1')->name('tema.update');

    // Contador de downloads do botão de baixar dos cartões (limite do plano gratuito)
    Route::post('/downloads/registrar', [DownloadController::class, 'registrar'])
        ->middleware('throttle:60,1')->name('downloads.registrar');

    // Cartão "Editor de PDF": o PDF original fica em disco (storage/app/editorpdf), enviado em partes de até 3 MB
    Route::prefix('editor-pdf/{area}/{arquivo}')->where(['area' => '[a-z]{3,12}', 'arquivo' => '[A-Za-z0-9_-]{1,80}'])
        ->name('editorpdf.')->group(function () {
            Route::post('/parte', [EditorPdfController::class, 'parte'])->middleware('throttle:gravar')->name('parte');
            Route::post('/concluir', [EditorPdfController::class, 'concluir'])->middleware('throttle:gravar')->name('concluir');
            Route::get('/', [EditorPdfController::class, 'ver'])->name('ver');
            Route::delete('/', [EditorPdfController::class, 'remover'])->middleware('throttle:gravar')->name('remover');
        });

    // Carteira: precisa vir ANTES da rota genérica /areas/{area}
    Route::get('/areas/carteira', [CarteiraController::class, 'show'])->name('areas.carteira');
    Route::get('/carteira/cotacao', [CarteiraController::class, 'cotacao'])->middleware('throttle:30,1')->name('carteira.cotacao');
    // Carteira › Investimentos: mercado (brapi, com cache), screener e simulador
    Route::get('/carteira/mercado/ativos', [InvestimentosController::class, 'ativos'])->middleware('throttle:30,1')->name('carteira.mercado.ativos');
    Route::get('/carteira/mercado/lista', [InvestimentosController::class, 'lista'])->middleware('throttle:30,1')->name('carteira.mercado.lista');
    Route::post('/carteira/mercado/simular', [InvestimentosController::class, 'simular'])->middleware('throttle:60,1')->name('carteira.mercado.simular');
    Route::put('/carteira/dados/{chave}', [CarteiraController::class, 'salvar'])
        ->where('chave', '[A-Za-z0-9._-]{1,60}')->middleware('throttle:gravar')->name('carteira.dados.salvar');
    Route::delete('/carteira/dados/{chave}', [CarteiraController::class, 'remover'])
        ->where('chave', '[A-Za-z0-9._-]{1,60}')->middleware('throttle:gravar')->name('carteira.dados.remover');
    // linhas do cartão Banco de dados levado do Diverso (sqlz.*; App\Support\PedacosBanco)
    Route::get('/carteira/dados/{chave}', [CarteiraController::class, 'ler'])
        ->where('chave', PedacosBanco::ROTA)->middleware('throttle:600,1')->name('carteira.dados.ler');

    // Negócios: vendas, clientes, documentos, loja, marketplaces e equipe. Precisa vir ANTES de /areas/{area}
    Route::get('/areas/negocios', [NegociosController::class, 'show'])->name('areas.negocios');
    Route::put('/negocios/dados/{chave}', [NegociosController::class, 'salvar'])
        ->where('chave', '[A-Za-z0-9._-]{1,60}')->middleware('throttle:gravar')->name('negocios.dados.salvar');
    Route::delete('/negocios/dados/{chave}', [NegociosController::class, 'remover'])
        ->where('chave', '[A-Za-z0-9._-]{1,60}')->middleware('throttle:gravar')->name('negocios.dados.remover');
    Route::get('/negocios/dados/{chave}', [NegociosController::class, 'ler'])
        ->where('chave', PedacosBanco::ROTA)->middleware('throttle:600,1')->name('negocios.dados.ler');
    // "Conectar seu sistema" (aba Negócios): chave da API de lançamentos (routes/negocios-api.php)
    Route::get('/negocios/api', [\App\Http\Controllers\NegociosApiController::class, 'status'])->middleware('throttle:60,1')->name('negocios.api');
    Route::post('/negocios/api/chave', [\App\Http\Controllers\NegociosApiController::class, 'gerar'])->middleware('throttle:10,1')->name('negocios.api.gerar');
    Route::delete('/negocios/api/chave', [\App\Http\Controllers\NegociosApiController::class, 'desligar'])->middleware('throttle:10,1')->name('negocios.api.desligar');
    Route::get('/negocios/clientes-da-loja', [NegociosController::class, 'clientesDaLoja'])
        ->middleware('throttle:30,1')->name('negocios.clientes.loja');
    // Negócios › Produtos: catálogo da conta (o mesmo da mini loja), venda com preço e baixa de estoque, pedidos da loja como vendas
    Route::prefix('/negocios/produtos')->name('negocios.produtos')->controller(ProdutosController::class)->group(function () {
        Route::get('/', 'lista')->middleware('throttle:60,1')->name('');
        Route::post('/', 'salvar')->middleware('throttle:60,1')->name('.criar');
        Route::post('/{produto}', 'salvar')->whereNumber('produto')->middleware('throttle:60,1')->name('.salvar');
        Route::delete('/{produto}', 'remover')->whereNumber('produto')->middleware('throttle:60,1')->name('.remover');
        Route::post('/{produto}/venda', 'venda')->whereNumber('produto')->middleware('throttle:120,1')->name('.venda');
        Route::post('/{produto}/estorno', 'estorno')->whereNumber('produto')->middleware('throttle:120,1')->name('.estorno');
        Route::get('/{produto}/foto/{arquivo}', 'foto')->whereNumber('produto')->middleware('throttle:240,1')->name('.foto');
    });
    Route::get('/negocios/vendas-da-loja', [ProdutosController::class, 'vendasDaLoja'])
        ->middleware('throttle:30,1')->name('negocios.vendas.loja');

    // ---- WhatsApp oficial em Negócios › Clientes e Instagram/TikTok no cartão Criador (feature/redes)
    Route::prefix('/negocios/whatsapp')->name('zap.')->controller(ZapController::class)->group(function () {
        Route::get('/', 'estado')->middleware('throttle:120,1')->name('estado');
        Route::post('/config', 'salvarConfig')->middleware('throttle:10,1')->name('config');
        Route::delete('/config', 'removerConfig')->middleware('throttle:10,1')->name('config.remover');
        Route::get('/conversa', 'conversa')->middleware('throttle:120,1')->name('conversa');
        Route::get('/modelos', 'modelos')->middleware('throttle:30,1')->name('modelos');
        Route::post('/enviar', 'enviar')->middleware('throttle:60,1')->name('enviar');
    });
    Route::prefix('/redes/{rede}')->whereIn('rede', ['instagram', 'tiktok'])->name('redes.')->controller(RedesController::class)->group(function () {
        Route::get('/conectar', 'conectar')->middleware('throttle:20,1')->name('conectar');
        Route::get('/retorno', 'retorno')->middleware('throttle:20,1')->name('retorno');
        Route::get('/metricas', 'metricas')->middleware('throttle:30,1')->name('metricas');
        Route::post('/importar', 'importar')->middleware('throttle:20,1')->name('importar');
        Route::delete('/importar', 'apagarImportacao')->middleware('throttle:20,1')->name('importar.apagar');
        Route::delete('/', 'sair')->middleware('throttle:20,1')->name('sair');
    });
    // ---- fim feature/redes

    // Equipe (aba da área Negócios): pessoas dos meus workflows, permissões, bloqueio e histórico
    Route::get('/equipe', [EquipeController::class, 'index'])->middleware('throttle:60,1')->name('equipe');
    Route::patch('/equipe/{membro}/{area}', [EquipeController::class, 'alterar'])
        ->whereNumber('membro')->where('area', '[a-z]+')->middleware('throttle:60,1')->name('equipe.alterar');

    // Negócios › Integrações (Discord) e Negócios › Calls
    require __DIR__.'/integracoes.php';

    // Carteira › Loja: mini loja da conta (aparência, Pix, produtos e pedidos). Página pública em /loja/{slug}.
    Route::prefix('/carteira/loja')->name('carteira.loja')->group(function () {
        Route::get('/', [LojaController::class, 'show'])->name('');
        Route::post('/', [LojaController::class, 'salvar'])->middleware('throttle:30,1')->name('.salvar');
        Route::post('/pix', [LojaController::class, 'pix'])->middleware('throttle:20,1')->name('.pix');
        Route::post('/produtos', [LojaController::class, 'salvarProduto'])->middleware('throttle:60,1')->name('.produtos.criar');
        Route::post('/produtos/{produto}', [LojaController::class, 'salvarProduto'])
            ->whereNumber('produto')->middleware('throttle:60,1')->name('.produtos.salvar');
        Route::delete('/produtos/{produto}', [LojaController::class, 'removerProduto'])
            ->whereNumber('produto')->middleware('throttle:60,1')->name('.produtos.remover');
        Route::post('/pedidos/{pedido}/status', [LojaController::class, 'statusPedido'])
            ->whereNumber('pedido')->middleware('throttle:60,1')->name('.pedidos.status');
        Route::post('/cupons', [LojaController::class, 'salvarCupom'])->middleware('throttle:60,1')->name('.cupons.criar');
        Route::post('/cupons/{cupom}', [LojaController::class, 'salvarCupom'])
            ->whereNumber('cupom')->middleware('throttle:60,1')->name('.cupons.salvar');
        Route::delete('/cupons/{cupom}', [LojaController::class, 'removerCupom'])
            ->whereNumber('cupom')->middleware('throttle:60,1')->name('.cupons.remover');
        Route::post('/entrega', [LojaController::class, 'entrega'])->middleware('throttle:30,1')->name('.entrega');
        Route::post('/mercadopago', [LojaController::class, 'mercadoPago'])->middleware('throttle:10,1')->name('.mp');
        Route::delete('/mercadopago', [LojaController::class, 'desconectarMp'])->middleware('throttle:10,1')->name('.mp.sair');
        Route::delete('/', [LojaController::class, 'excluir'])->middleware('throttle:10,1')->name('.excluir');
        Route::post('/resgates', [LojaController::class, 'resgatar'])->middleware('throttle:10,1')->name('.resgatar');
    });

    // Carteira › Marketplaces (Mercado Livre, Shopee, Amazon). Limite de contas vem do plano do dono.
    Route::prefix('/carteira/marketplaces')->name('carteira.mkt')->group(function () {
        Route::get('/', [MarketplaceController::class, 'show'])->name('');
        Route::get('/dados', [MarketplaceController::class, 'dados'])->name('.dados');
        Route::get('/conectar/{canal}', [MarketplaceController::class, 'conectar'])
            ->whereIn('canal', ['mercadolivre', 'shopee', 'amazon'])->middleware('throttle:20,1')->name('.conectar');
        Route::get('/retorno/{canal}', [MarketplaceController::class, 'retorno'])
            ->whereIn('canal', ['mercadolivre', 'shopee', 'amazon'])->middleware('throttle:20,1')->name('.retorno');
        Route::post('/contas/demo', [MarketplaceController::class, 'demo'])->middleware('throttle:20,1')->name('.demo');
        Route::post('/importar', [MarketplaceController::class, 'importar'])->middleware('throttle:20,1')->name('.importar');
        Route::patch('/contas', [MarketplaceController::class, 'editarContas'])->middleware('throttle:60,1')->name('.contas.editar');
        Route::delete('/contas', [MarketplaceController::class, 'removerContas'])->middleware('throttle:60,1')->name('.contas.remover');
        Route::post('/sincronizar', [MarketplaceController::class, 'sincronizar'])->middleware('throttle:30,1')->name('.sincronizar');
        Route::put('/produtos', [MarketplaceController::class, 'salvarProdutos'])->middleware('throttle:60,1')->name('.produtos.salvar');
        Route::delete('/produtos', [MarketplaceController::class, 'removerProdutos'])->middleware('throttle:60,1')->name('.produtos.remover');
        Route::post('/anuncios/acao', [MarketplaceController::class, 'acaoAnuncios'])->middleware('throttle:60,1')->name('.anuncios.acao');
        Route::patch('/anuncios', [MarketplaceController::class, 'editarAnuncios'])->middleware('throttle:60,1')->name('.anuncios.editar');
    });

    // Diverso: precisa vir ANTES da rota genérica /areas/{area}
    Route::get('/areas/diverso', [DiversoController::class, 'show'])->name('areas.diverso');
    // Área criada pela conta (App\Support\AreasConta): a página do Diverso só com as abas dela
    Route::get('/areas/extra/{id}', [DiversoController::class, 'extra'])->where('id', 'x[a-z0-9]{8}')->name('areas.extra');

    // Workflows prontos (painel): área temática com abas, cartões e ambiente em um clique
    Route::post('/workflows-prontos/{tema}', [WorkflowsProntosController::class, 'criar'])
        ->where('tema', '[a-z]+')->middleware('throttle:10,1')->name('workflows.prontos.criar');
    // gerador por tema (App\Support\GeradorWorkflow): abas e cartões por palavra-chave e imagens de bancos livres
    Route::post('/workflows-gerar', [WorkflowsProntosController::class, 'gerar'])
        ->middleware('throttle:6,1')->name('workflows.gerar');

    // Áreas da conta: esconder, renomear, reordenar, criar/excluir e mover cartões entre áreas
    Route::prefix('/areas-config')->name('areas.config.')->controller(AreasContaController::class)->group(function () {
        Route::get('/', 'index')->name('index');
        Route::put('/', 'salvar')->middleware('throttle:30,1')->name('salvar');
        Route::post('/extras', 'criar')->middleware('throttle:20,1')->name('criar');
        Route::delete('/extras/{id}', 'excluir')->where('id', 'x[a-z0-9]{8}')->middleware('throttle:20,1')->name('excluir');
        Route::get('/destinos', 'destinos')->name('destinos');
        Route::post('/mover', 'mover')->middleware('throttle:30,1')->name('mover');
        Route::post('/mover-tudo', 'moverTudo')->middleware('throttle:10,1')->name('mover-tudo');
    });

    // corpo | mente | carteira | negocios | diverso
    Route::get('/areas/{area}', [AreaController::class, 'show'])
        ->whereIn('area', array_keys(Tarefa::AREAS))->name('areas.show');
    Route::post('/areas/{area}/tarefas', [AreaController::class, 'store'])
        ->whereIn('area', array_keys(Tarefa::AREAS))->middleware('throttle:60,1')->name('areas.tarefas.store');

    Route::put('/tarefas/{tarefa}', [TarefaController::class, 'update'])->middleware('throttle:gravar')->name('tarefas.update');
    Route::delete('/tarefas/{tarefa}', [TarefaController::class, 'destroy'])->middleware('throttle:gravar')->name('tarefas.destroy');

    // Dados da área Corpo (treinos, dieta, água, calorias, blocos livres, layout, imagens)
    Route::put('/corpo/dados/{chave}', [CorpoController::class, 'salvar'])
        ->where('chave', '[A-Za-z0-9._-]{1,60}')->middleware('throttle:gravar')->name('corpo.dados.salvar');
    Route::delete('/corpo/dados/{chave}', [CorpoController::class, 'remover'])
        ->where('chave', '[A-Za-z0-9._-]{1,60}')->middleware('throttle:gravar')->name('corpo.dados.remover');
    // linhas do cartão Banco de dados levado do Diverso (sqlz.*; App\Support\PedacosBanco)
    Route::get('/corpo/dados/{chave}', [CorpoController::class, 'ler'])
        ->where('chave', PedacosBanco::ROTA)->middleware('throttle:600,1')->name('corpo.dados.ler');

    Route::put('/fundo', [FundoController::class, 'salvar'])->middleware('throttle:30,1')->name('fundo.salvar');
    // imagem ou GIF de um link (arrastado de outro site ou colado), para o fundo geral e o de cada workflow/aba
    Route::post('/fundo/baixar', [FundoController::class, 'baixar'])->middleware('throttle:20,1')->name('fundo.baixar');
    // imagens e GIFs grandes (até 25 MB) em pedaços de ~4 MB, para os fundos da área, das abas e de cada cartão
    Route::post('/midia', [MidiaController::class, 'iniciar'])->middleware('throttle:30,1')->name('midia.iniciar');
    Route::put('/midia/{token}/{n}', [MidiaController::class, 'pedaco'])
        ->where(['token' => '[A-Za-z0-9]{32}', 'n' => '[0-9]{1,3}'])->middleware('throttle:120,1')->name('midia.pedaco');
    Route::post('/midia/{token}/fim', [MidiaController::class, 'concluir'])->where('token', '[A-Za-z0-9]{32}')->middleware('throttle:30,1')->name('midia.concluir');
    Route::get('/midia/{token}', [MidiaController::class, 'ver'])->where('token', '[A-Za-z0-9]{32}')->name('midia.ver');
    Route::delete('/midia/{token}', [MidiaController::class, 'apagar'])->where('token', '[A-Za-z0-9]{32}')->middleware('throttle:60,1')->name('midia.apagar');

    // Preferências da conta: teclas de atalho, organização automática dos cartões, tutorial visto
    // métricas públicas de um canal do YouTube (cartão Criador de conteúdo)
    Route::get('/youtube/canal', [YoutubeController::class, 'canal'])->middleware('throttle:30,1')->name('youtube.canal');
    // banco de questões abertas (cartão Questões) e tarefas da área (cartões Hábitos e RH)
    Route::prefix('/cartoes')->name('cartoes.')->group(function () {
        Route::get('/questoes/filtros', [CartoesController::class, 'bancoFiltros'])->middleware('throttle:60,1')->name('questoes.filtros');
        Route::get('/questoes', [CartoesController::class, 'banco'])->middleware('throttle:120,1')->name('questoes');
        Route::get('/questoes/simulado', [CartoesController::class, 'simulado'])->middleware('throttle:60,1')->name('questoes.simulado');
        Route::get('/tarefas/{area}', [CartoesController::class, 'tarefas'])
            ->whereIn('area', array_keys(Tarefa::AREAS))->middleware('throttle:60,1')->name('tarefas');
        Route::post('/tarefas/{area}', [CartoesController::class, 'criarTarefas'])
            ->whereIn('area', array_keys(Tarefa::AREAS))->middleware('throttle:30,1')->name('tarefas.criar');
    });
    Route::put('/preferencias', [PreferenciasController::class, 'salvar'])
        ->middleware('throttle:60,1')->name('preferencias.salvar');
    Route::get('/fundo/imagem', [FundoController::class, 'imagem'])->name('fundo.imagem');

    // Reclame aqui: cada pessoa vê só as próprias mensagens; a administração (SoAdmin) responde em /admin/reclamacoes
    Route::get('/reclame-aqui', [ReclamacaoController::class, 'index'])->name('reclame.index');
    Route::post('/reclame-aqui', [ReclamacaoController::class, 'enviar'])->middleware('throttle:20,1')->name('reclame.enviar');
    Route::get('/admin/reclamacoes', [ReclamacaoController::class, 'admin'])
        ->middleware(SoAdmin::class)->name('reclame.admin');
    Route::post('/admin/reclamacoes/{reclamacao}', [ReclamacaoController::class, 'responder'])
        ->whereNumber('reclamacao')->middleware(SoAdmin::class)->name('reclame.responder');

    // Ambiente de cada workflow e de cada aba dele (?setor=): fundo próprio e música (arquivo ou YouTube). Só o dono muda.
    Route::prefix('/ambiente/{area}')->whereIn('area', Ambiente::AREAS)->name('ambiente.')->group(function () {
        Route::put('/', [AmbienteController::class, 'salvar'])->middleware('throttle:30,1')->name('salvar');
        Route::get('/imagem', [AmbienteController::class, 'imagem'])->name('imagem');
        Route::get('/audio', [AmbienteController::class, 'audio'])->name('audio');
        Route::post('/audio', [AmbienteController::class, 'enviarAudio'])->middleware('throttle:10,1')->name('audio.enviar');
        Route::delete('/audio', [AmbienteController::class, 'removerAudio'])->middleware('throttle:30,1')->name('audio.remover');
    });

    // Workflows compartilhados: convidar pessoas para uma área (limite de pessoas vem do plano do dono)
    Route::get('/compartilhar/{area}', [CompartilharController::class, 'index'])->name('compartilhar.index');
    Route::post('/compartilhar/{area}', [CompartilharController::class, 'adicionar'])
        ->middleware('throttle:20,1')->name('compartilhar.adicionar');
    Route::delete('/compartilhar/{area}/sair/{dono}', [CompartilharController::class, 'sair'])
        ->whereNumber('dono')->middleware('throttle:20,1')->name('compartilhar.sair');
    Route::delete('/compartilhar/{area}/{membro}', [CompartilharController::class, 'remover'])
        ->whereNumber('membro')->middleware('throttle:20,1')->name('compartilhar.remover');
    // o que as outras pessoas do workflow mudaram (o navegador confere a cada poucos segundos)
    Route::get('/sincronia/{area}', [CompartilharController::class, 'sincronia'])
        ->middleware('throttle:120,1')->name('sincronia');
    // mudanças das outras pessoas em qualquer workflow compartilhado (aviso discreto em outras páginas)
    Route::get('/sincronia', [CompartilharController::class, 'novidades'])
        ->middleware('throttle:30,1')->name('sincronia.novidades');

    // Biblioteca de blocos (vale para todas as páginas)
    Route::get('/biblioteca', [BibliotecaController::class, 'index'])->name('biblioteca.index');
    Route::put('/biblioteca', [BibliotecaController::class, 'salvar'])->middleware('throttle:60,1')->name('biblioteca.salvar');

    // Importar e exportar workflows (arquivo .workflower.json, serve para levar para outra conta)
    Route::prefix('workflows')->name('workflows.')->group(function () {
        Route::get('/lista', [WorkflowTransferController::class, 'lista'])->name('lista');
        Route::get('/exportar', [WorkflowTransferController::class, 'exportar'])->name('exportar');
        Route::post('/importar', [WorkflowTransferController::class, 'importar'])
            ->middleware('throttle:20,1')->name('importar');
    });
});

Route::middleware('auth')->prefix('mente')->name('mente.')->group(function () {
    // Estado geral e imagens (chave: "estado" ou "img.{id}")
    Route::put('/dados/{chave}', [MenteController::class, 'salvar'])
        ->where('chave', '[A-Za-z0-9._-]{1,90}')
        ->middleware('throttle:gravar')
        ->name('salvar');

    Route::delete('/dados/{chave}', [MenteController::class, 'apagar'])
        ->where('chave', '[A-Za-z0-9._-]{1,90}')
        ->middleware('throttle:gravar')
        ->name('apagar');

    // linhas do cartão Banco de dados levado do Diverso (sqlz.*; App\Support\PedacosBanco)
    Route::get('/dados/{chave}', [MenteController::class, 'ler'])
        ->where('chave', PedacosBanco::ROTA)
        ->middleware('throttle:600,1')
        ->name('ler');

    // PDFs dos livros
    Route::post('/pdf/{id}', [MenteController::class, 'enviarPdf'])
        ->where('id', '[A-Za-z0-9_-]{1,80}')
        ->middleware('throttle:20,1')
        ->name('pdf.enviar');

    Route::get('/pdf/{id}', [MenteController::class, 'pdf'])
        ->where('id', '[A-Za-z0-9_-]{1,80}')
        ->name('pdf.ver');

    Route::delete('/pdf/{id}', [MenteController::class, 'removerPdf'])
        ->where('id', '[A-Za-z0-9_-]{1,80}')
        ->middleware('throttle:60,1')
        ->name('pdf.remover');
});

// Dados da área Diverso (estado das abas e imagens; chave: "estado" ou "img.{id}")
Route::middleware('auth')->prefix('diverso')->name('diverso.')->group(function () {
    Route::put('/dados/{chave}', [DiversoController::class, 'salvar'])
        ->where('chave', '[A-Za-z0-9._-]{1,60}')
        ->middleware('throttle:gravar')
        ->name('salvar');

    Route::get('/dados/{chave}', [DiversoController::class, 'ler'])
        ->where('chave', 'sqlz\.[A-Za-z0-9._-]{1,55}')
        ->middleware('throttle:600,1')
        ->name('ler');

    Route::delete('/dados/{chave}', [DiversoController::class, 'apagar'])
        ->where('chave', '[A-Za-z0-9._-]{1,60}')
        ->middleware('throttle:gravar')
        ->name('apagar');
});

// Tabletop ao vivo (salas com código). O arquivo é carregado aqui para herdar o grupo "web" (sessão + CSRF).
require __DIR__.'/tabletop-vivo.php';

// Negócios › E-mails (caixas conectadas por IMAP/Gmail). Mesmo motivo: herda o grupo "web".
require __DIR__.'/emails.php';
// Configurações › Armazenamento (destinos próprios, backups e arquivos fora do banco)
require __DIR__.'/armazenamento.php';
// Cartões Google Drive, YouTube e Lembretes por e-mail do quadro
require __DIR__.'/integracoes-cartoes.php';
// "Publicar no Instagram" do cartão Criador (foto ou carrossel; imagem por link assinado)
require __DIR__.'/instagram-publicar.php';
// Meu Flower: mapa mental com todo o workflow da conta
require __DIR__.'/flower.php';
// Negócios › Portfólio: editor em /negocios/portfolio e página pública em /p/{slug}
require __DIR__.'/portfolio.php';

// Página de vagas. Protegido: se o arquivo faltar ou tiver erro, só /vagas deixa de funcionar.
if (is_file(__DIR__.'/vagas.php')) {
    try {
        require __DIR__.'/vagas.php';
    } catch (Throwable $e) {
        report($e);
    }
}

// versão publicada (o painel de produção lê a do staging); fechada sem MONITOR_CHAVE
Route::get('/monitor/versao', [\App\Http\Controllers\MonitorController::class, 'versao'])->middleware('throttle:30,1')->name('monitor.versao');

// conector do Claude (MCP por HTTP): o token secreto no endereço identifica a conta; sem sessão nem CSRF
Route::match(['get', 'post'], '/mcp/{token}', [\App\Http\Controllers\ClaudeMcpController::class, 'mcp'])
    ->where('token', '[A-Za-z0-9]{40,80}')
    ->middleware('throttle:120,1')->name('claude.mcp');
