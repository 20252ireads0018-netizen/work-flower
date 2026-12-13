<?php

use App\Http\Controllers\PluginController;
use App\Http\Controllers\Plugins\Agenda\AgendaController as AgAgenda;
use App\Http\Controllers\Plugins\Agenda\ClienteController as AgCliente;
use App\Http\Controllers\Plugins\Agenda\ConfigController as AgConfig;
use App\Http\Controllers\Plugins\Agenda\RelatorioController as AgRelatorio;
use App\Http\Controllers\Plugins\Agenda\ReservaPublicaController as AgPublica;
use App\Http\Controllers\Plugins\ArtificeController as Af;
use App\Http\Controllers\Plugins\Cobrancas as Cb;
use App\Http\Controllers\Plugins\DocumentosController as Docs;
use App\Http\Controllers\Plugins\EscritorzinhoController as Esc;
use App\Http\Controllers\Plugins\MemoriaController as Mem;
use App\Http\Controllers\Plugins\Worldbuilder\WorldbuilderApiController as WbApi;
use App\Http\Controllers\Plugins\Worldbuilder\WorldbuilderController as Wb;
use Illuminate\Support\Facades\Route;

// Plugins do Work Flower (App\Support\Plugins). Carregado pelo PluginServiceProvider dentro do grupo "web".
Route::get('/plugins', [PluginController::class, 'index'])->name('plugins.index');

Route::middleware('auth')->prefix('plugins')->name('plugins.')->group(function () {
    Route::post('/{plugin}/baixar', [PluginController::class, 'instalar'])->middleware('throttle:20,1')->name('instalar');
    Route::delete('/{plugin}', [PluginController::class, 'remover'])->middleware('throttle:20,1')->name('remover');

    // Escritorzinho (antes das rotas genéricas /{plugin})
    Route::prefix('escritorzinho')->name('escritorzinho.')->group(function () {
        Route::get('/dados', [Esc::class, 'dados'])->middleware('throttle:60,1')->name('dados');
        Route::put('/cfg', [Esc::class, 'salvarCfg'])->middleware('throttle:60,1')->name('cfg');
        Route::post('/palavras', [Esc::class, 'palavras'])->middleware('throttle:240,1')->name('palavras');
        Route::get('/textos/{id}', [Esc::class, 'texto'])->middleware('throttle:120,1')->name('texto');
        Route::put('/textos/{id}', [Esc::class, 'salvarTexto'])->middleware('throttle:120,1')->name('texto.salvar');
        Route::delete('/textos/{id}', [Esc::class, 'apagarTexto'])->middleware('throttle:60,1')->name('texto.apagar');
        Route::post('/computador/codigo', [Esc::class, 'codigoDesktop'])->middleware('throttle:10,1')->name('codigo');
        Route::delete('/computador', [Esc::class, 'desconectar'])->middleware('throttle:10,1')->name('desconectar');
    });

    // Artifice: laboratórios como abas e blocos internos
    Route::prefix('artifice')->name('artifice.')->middleware('plugin:artifice')->group(function () {
        Route::post('/teclas', [Af::class, 'teclas'])->middleware('throttle:30,1')->name('teclas');
        Route::get('/lab/{area}', [Af::class, 'lab'])->name('lab');
        Route::get('/blocos', [Af::class, 'blocos'])->name('blocos');
        Route::post('/blocos', [Af::class, 'salvarBlocos'])->middleware('throttle:120,1')->name('blocos.salvar');
        Route::post('/blocos/linguagem', [Af::class, 'linguagemBlocos'])->middleware('throttle:30,1')->name('blocos.ling');
        Route::get('/lab/{area}/projetos', [Af::class, 'listar'])->middleware('throttle:120,1')->name('listar');
        Route::post('/lab/{area}/projetos', [Af::class, 'salvar'])->middleware('throttle:60,1')->name('salvar');
        Route::get('/lab/{area}/projetos/{projeto}', [Af::class, 'abrir'])->whereNumber('projeto')->middleware('throttle:120,1')->name('abrir');
        Route::delete('/lab/{area}/projetos/{projeto}', [Af::class, 'excluir'])->whereNumber('projeto')->middleware('throttle:60,1')->name('excluir');
        Route::post('/lab/{area}/projetos/{projeto}/publico', [Af::class, 'publico'])->whereNumber('projeto')->name('publico');
        Route::post('/lab/{area}/preencher', [Af::class, 'preencher'])->middleware('throttle:60,1')->name('preencher');
    });

    // Mesa de Escrita: o mesmo motor (área escrita) com a pena-tinteiro; dados à parte
    Route::prefix('mesa-escrita')->name('mesa-escrita.')->middleware('plugin:mesa-escrita')->group(function () {
        Route::get('/lab/{area}', [Af::class, 'lab'])->defaults('wfPlugin', 'mesa-escrita')->name('lab');
        Route::get('/lab/{area}/projetos', [Af::class, 'listar'])->defaults('wfPlugin', 'mesa-escrita')->middleware('throttle:120,1')->name('listar');
        Route::post('/lab/{area}/projetos', [Af::class, 'salvar'])->defaults('wfPlugin', 'mesa-escrita')->middleware('throttle:60,1')->name('salvar');
        Route::get('/lab/{area}/projetos/{projeto}', [Af::class, 'abrir'])->defaults('wfPlugin', 'mesa-escrita')->whereNumber('projeto')->name('abrir');
        Route::delete('/lab/{area}/projetos/{projeto}', [Af::class, 'excluir'])->defaults('wfPlugin', 'mesa-escrita')->whereNumber('projeto')->name('excluir');
        Route::post('/lab/{area}/projetos/{projeto}/publico', [Af::class, 'publico'])->defaults('wfPlugin', 'mesa-escrita')->whereNumber('projeto')->name('publico');
        Route::post('/lab/{area}/preencher', [Af::class, 'preencher'])->defaults('wfPlugin', 'mesa-escrita')->name('preencher');
        // inspiração dinâmica: trechos do Worldbuilder, de outros textos, dos campos do quadro e do Google Drive
        Route::get('/inspiracao-dinamica', [\App\Http\Controllers\Plugins\InspiracaoDinamicaController::class, 'index'])->middleware('throttle:60,1')->name('inspiracao-dinamica');
        // Mesa ligada a um arquivo do Drive: abre o original e grava sempre numa cópia
        Route::get('/drive/abrir', [\App\Http\Controllers\Plugins\MesaDriveController::class, 'abrir'])->middleware('throttle:30,1')->name('drive.abrir');
        Route::post('/drive/salvar', [\App\Http\Controllers\Plugins\MesaDriveController::class, 'salvar'])->middleware('throttle:30,1')->name('drive.salvar');
    });

    // Memória: treino de memória (textos com revisão espaçada e exercícios)
    Route::prefix('memoria')->name('memoria.')->middleware('plugin:memoria')->group(function () {
        Route::get('/painel', [Mem::class, 'painel'])->name('painel');
        Route::get('/textos', [Mem::class, 'textos'])->name('textos');
        Route::get('/textos/{slug}', [Mem::class, 'texto'])->name('texto');
        Route::post('/textos/{slug}/responder', [Mem::class, 'responder'])->middleware('throttle:30,1')->name('texto.responder');
        Route::get('/exercicios', [Mem::class, 'coringas'])->name('coringas');
        Route::get('/exercicios/{slug}', [Mem::class, 'coringa'])->name('coringa');
        Route::post('/exercicios/{slug}/resultado', [Mem::class, 'resultado'])->middleware('throttle:30,1')->name('coringa.resultado');
        Route::get('/revisar', [Mem::class, 'revisar'])->name('revisar');
        Route::get('/ciencia', [Mem::class, 'ciencia'])->name('ciencia');
        Route::get('/fontes', [Mem::class, 'fontes'])->name('fontes');
    });

    // Agenda: agendamentos online do seu negócio (tabelas ag_*; empresa da conta criada na primeira visita)
    Route::prefix('agenda')->name('agenda.')->middleware(['plugin:agenda', 'agenda:painel'])->group(function () {
        Route::get('/painel', [AgAgenda::class, 'index'])->name('agenda');
        Route::get('/horarios-livres', [AgAgenda::class, 'horariosLivres'])->name('livres');
        Route::get('/agendamentos/novo', [AgAgenda::class, 'novo'])->name('ag.novo');
        Route::post('/agendamentos', [AgAgenda::class, 'criar'])->name('ag.criar');
        Route::get('/agendamentos/{agendamento}', [AgAgenda::class, 'ver'])->name('ag.ver');
        Route::put('/agendamentos/{agendamento}', [AgAgenda::class, 'mover'])->name('ag.mover');
        Route::post('/agendamentos/{agendamento}/status', [AgAgenda::class, 'status'])->name('ag.status');
        Route::post('/agendamentos/{agendamento}/pagamento', [AgAgenda::class, 'pagamento'])->name('ag.pagamento');
        Route::post('/agendamentos/{agendamento}/lembrete', [AgAgenda::class, 'lembrete'])->name('ag.lembrete');
        Route::get('/clientes', [AgCliente::class, 'index'])->name('clientes');
        Route::post('/clientes', [AgCliente::class, 'criar'])->name('clientes.criar');
        Route::get('/clientes/{cliente}', [AgCliente::class, 'ver'])->name('clientes.ver');
        Route::put('/clientes/{cliente}', [AgCliente::class, 'atualizar'])->name('clientes.atualizar');
        Route::get('/servicos', [AgConfig::class, 'servicos'])->name('servicos');
        Route::post('/servicos', [AgConfig::class, 'servicoSalvar'])->name('servicos.criar');
        Route::put('/servicos/{servico}', [AgConfig::class, 'servicoSalvar'])->name('servicos.atualizar');
        Route::get('/equipe', [AgConfig::class, 'equipe'])->name('equipe');
        Route::post('/equipe', [AgConfig::class, 'profissionalSalvar'])->name('equipe.criar');
        Route::put('/equipe/{profissional}', [AgConfig::class, 'profissionalSalvar'])->name('equipe.atualizar');
        Route::get('/horarios', [AgConfig::class, 'horarios'])->name('horarios');
        Route::put('/horarios', [AgConfig::class, 'horariosSalvar'])->name('horarios.salvar');
        Route::post('/bloqueios', [AgConfig::class, 'bloqueioCriar'])->name('bloqueios.criar');
        Route::delete('/bloqueios/{bloqueio}', [AgConfig::class, 'bloqueioApagar'])->name('bloqueios.apagar');
        Route::get('/empresa', [AgConfig::class, 'empresa'])->name('empresa');
        Route::put('/empresa', [AgConfig::class, 'empresaSalvar'])->name('empresa.salvar');
        Route::get('/relatorio', [AgRelatorio::class, 'index'])->name('relatorio');
    });

    // Cobranças: cobranças recorrentes com Pix (tabelas cb_*; empresa da conta criada na primeira visita)
    Route::prefix('cobrancas')->name('cobrancas.')->middleware(['plugin:cobrancas', 'cobrancas'])->group(function () {
        Route::get('/painel', Cb\PainelController::class)->name('painel');
        Route::get('/clientes/exportar', [Cb\ClienteController::class, 'exportar'])->name('clientes.exportar');
        Route::resource('clientes', Cb\ClienteController::class);
        Route::get('/planos', [Cb\PlanoController::class, 'index'])->name('planos.index');
        Route::post('/planos', [Cb\PlanoController::class, 'store'])->name('planos.store');
        Route::put('/planos/{plano}', [Cb\PlanoController::class, 'update'])->name('planos.update');
        Route::delete('/planos/{plano}', [Cb\PlanoController::class, 'destroy'])->name('planos.destroy');
        Route::post('/clientes/{cliente}/assinaturas', [Cb\AssinaturaController::class, 'store'])->name('assinaturas.store');
        Route::get('/assinaturas/{assinatura}/editar', [Cb\AssinaturaController::class, 'edit'])->name('assinaturas.edit');
        Route::put('/assinaturas/{assinatura}', [Cb\AssinaturaController::class, 'update'])->name('assinaturas.update');
        Route::patch('/assinaturas/{assinatura}/status', [Cb\AssinaturaController::class, 'status'])->name('assinaturas.status');
        Route::get('/lista/exportar', [Cb\CobrancaController::class, 'exportar'])->name('cobrancas.exportar');
        Route::post('/lista/gerar', [Cb\CobrancaController::class, 'gerar'])->name('cobrancas.gerar');
        Route::get('/lista', [Cb\CobrancaController::class, 'index'])->name('cobrancas.index');
        Route::get('/lista/nova', [Cb\CobrancaController::class, 'create'])->name('cobrancas.create');
        Route::post('/lista', [Cb\CobrancaController::class, 'store'])->name('cobrancas.store');
        Route::get('/lista/{cobranca}', [Cb\CobrancaController::class, 'show'])->name('cobrancas.show');
        Route::get('/lista/{cobranca}/recibo', [Cb\CobrancaController::class, 'recibo'])->name('cobrancas.recibo');
        Route::post('/lista/{cobranca}/baixa', [Cb\CobrancaController::class, 'baixa'])->name('cobrancas.baixa');
        Route::post('/lista/{cobranca}/estornar', [Cb\CobrancaController::class, 'estornar'])->name('cobrancas.estornar');
        Route::post('/lista/{cobranca}/cancelar', [Cb\CobrancaController::class, 'cancelar'])->name('cobrancas.cancelar');
        Route::post('/lista/{cobranca}/dispensar-aviso', [Cb\CobrancaController::class, 'dispensarAviso'])->name('cobrancas.dispensar');
        Route::get('/lembretes', [Cb\LembreteController::class, 'index'])->name('lembretes.index');
        Route::post('/lembretes/{cobranca}', [Cb\LembreteController::class, 'marcar'])->name('lembretes.marcar');
        Route::get('/relatorios/inadimplencia', [Cb\RelatorioController::class, 'inadimplencia'])->name('relatorios.inadimplencia');
        Route::get('/relatorios/receita', [Cb\RelatorioController::class, 'receita'])->name('relatorios.receita');
        Route::get('/configuracoes', [Cb\ConfiguracaoController::class, 'index'])->name('config.index');
        Route::put('/configuracoes/empresa', [Cb\ConfiguracaoController::class, 'salvarEmpresa'])->name('config.empresa');
        Route::put('/configuracoes/pix', [Cb\ConfiguracaoController::class, 'pix'])->name('config.pix');
        Route::put('/configuracoes/cobranca', [Cb\ConfiguracaoController::class, 'cobranca'])->name('config.cobranca');
        Route::put('/configuracoes/campos', [Cb\ConfiguracaoController::class, 'campos'])->name('config.campos');
    });

    // Worldbuilder: mapas 3D de mundos de fantasia (tabelas wb_*; jogadores são contas do Work Flower)
    Route::prefix('worldbuilder')->name('worldbuilder.')->middleware('plugin:worldbuilder')->group(function () {
        Route::get('/mundos', [Wb::class, 'index'])->name('index');
        Route::post('/mundos', [Wb::class, 'store'])->middleware('throttle:20,1')->name('store');
        Route::post('/mundos/exemplo', [Wb::class, 'exemplo'])->middleware('throttle:5,1')->name('exemplo');
        Route::post('/mundos/importar', [Wb::class, 'importar'])->middleware('throttle:10,1')->name('importar');
        Route::get('/mundos/{world}', [Wb::class, 'show'])->whereNumber('world')->name('show');
        Route::delete('/mundos/{world}', [Wb::class, 'destroy'])->whereNumber('world')->name('destroy');
        Route::get('/mundos/{world}/exportar', [Wb::class, 'exportar'])->whereNumber('world')->name('exportar');
        Route::post('/mundos/{world}/copiar', [Wb::class, 'copiar'])->whereNumber('world')->middleware('throttle:10,1')->name('copiar');
        Route::prefix('/api')->name('api.')->middleware('throttle:240,1')->group(function () {
            Route::put('/worlds/{world}', [WbApi::class, 'updateWorld'])->whereNumber('world')->name('worlds.update');
            Route::post('/worlds/{world}/cover', [WbApi::class, 'storeCover'])->whereNumber('world')->middleware('throttle:20,1')->name('worlds.cover');
            Route::post('/worlds/{world}/players', [WbApi::class, 'storePlayer'])->whereNumber('world')->middleware('throttle:20,1')->name('players.store');
            Route::put('/worlds/{world}/fog', [WbApi::class, 'updateFog'])->whereNumber('world')->name('worlds.fog');
            Route::put('/worlds/{world}/players/{user}', [WbApi::class, 'updatePlayer'])->whereNumber(['world', 'user'])->name('players.update');
            Route::post('/worlds/{world}/eras', [WbApi::class, 'storeEra'])->whereNumber('world')->middleware('throttle:30,1')->name('eras.store');
            Route::put('/eras/{era}', [WbApi::class, 'updateEra'])->whereNumber('era')->name('eras.update');
            Route::delete('/eras/{era}', [WbApi::class, 'destroyEra'])->whereNumber('era')->name('eras.destroy');
            Route::post('/worlds/{world}/features/restaurar', [WbApi::class, 'restoreFeature'])->whereNumber('world')->name('features.restore');
            Route::delete('/worlds/{world}/players/{user}', [WbApi::class, 'destroyPlayer'])->whereNumber(['world', 'user'])->name('players.destroy');
            Route::post('/worlds/{world}/features', [WbApi::class, 'storeFeature'])->whereNumber('world')->name('features.store');
            Route::put('/features/{feature}', [WbApi::class, 'updateFeature'])->whereNumber('feature')->name('features.update');
            Route::delete('/features/{feature}', [WbApi::class, 'destroyFeature'])->whereNumber('feature')->name('features.destroy');
            Route::post('/features/{feature}/submapa', [WbApi::class, 'storeSubmapa'])->whereNumber('feature')->middleware('throttle:20,1')->name('features.submapa');
            Route::post('/features/{feature}/npcs', [WbApi::class, 'storeNpc'])->whereNumber('feature')->name('npcs.store');
            Route::delete('/npcs/{npc}', [WbApi::class, 'destroyNpc'])->whereNumber('npc')->name('npcs.destroy');
            Route::post('/features/{feature}/shops', [WbApi::class, 'storeShop'])->whereNumber('feature')->name('shops.store');
            Route::delete('/shops/{shop}', [WbApi::class, 'destroyShop'])->whereNumber('shop')->name('shops.destroy');
            Route::post('/features/{feature}/items', [WbApi::class, 'storeItem'])->whereNumber('feature')->name('items.store');
            Route::delete('/items/{item}', [WbApi::class, 'destroyItem'])->whereNumber('item')->name('items.destroy');
        });
    });

    // Navegador: abas da web dentro dos blocos (cada bloco guarda as suas)
    Route::prefix('navegador')->name('navegador.')->middleware('plugin:navegador')->group(function () {
        Route::get('/app', [\App\Http\Controllers\Plugins\NavegadorController::class, 'app'])->name('app');
        Route::post('/estado', [\App\Http\Controllers\Plugins\NavegadorController::class, 'estado'])->middleware('throttle:60,1')->name('estado');
        Route::get('/conferir', [\App\Http\Controllers\Plugins\NavegadorController::class, 'conferir'])->middleware('throttle:60,1')->name('conferir');
    });

    // Canto de Escrita e Pixel: documentos guardados na conta (DocumentosController)
    foreach (['inspiracao', 'livro', 'pixel', 'diagramas', 'animacao', 'telas'] as $pl) {
        Route::prefix($pl)->name($pl.'.')->middleware('plugin:'.(in_array($pl, ['inspiracao', 'livro'], true) ? 'mesa-escrita' : $pl))->group(function () use ($pl) {
            Route::get('/app', [Docs::class, 'app'])->defaults('wfPlugin', $pl)->name('app');
            Route::get('/docs', [Docs::class, 'listar'])->defaults('wfPlugin', $pl)->middleware('throttle:120,1')->name('listar');
            Route::post('/docs', [Docs::class, 'salvar'])->defaults('wfPlugin', $pl)->middleware('throttle:60,1')->name('salvar');
            Route::get('/docs/{doc}', [Docs::class, 'abrir'])->whereNumber('doc')->defaults('wfPlugin', $pl)->middleware('throttle:120,1')->name('abrir');
            Route::delete('/docs/{doc}', [Docs::class, 'excluir'])->whereNumber('doc')->defaults('wfPlugin', $pl)->middleware('throttle:60,1')->name('excluir');
            Route::post('/docs/{doc}/mover', [Docs::class, 'mover'])->whereNumber('doc')->defaults('wfPlugin', $pl)->middleware('throttle:60,1')->name('mover');
            Route::get('/pastas', [Docs::class, 'pastas'])->defaults('wfPlugin', $pl)->middleware('throttle:120,1')->name('pastas');
            Route::post('/pastas', [Docs::class, 'salvarPastas'])->defaults('wfPlugin', $pl)->middleware('throttle:60,1')->name('pastas.salvar');
        });
    }

    Route::get('/{plugin}', [PluginController::class, 'abrir'])->name('abrir');
});

// instalador de um clique do Escritorzinho para Windows (.cmd que baixa o app e já conecta à conta)
Route::get('/plugins-escritorzinho/windows', [Esc::class, 'instaladorWindows'])
    ->middleware(['auth', 'throttle:10,1'])->name('escritorzinho.desktop');

// Agenda: página pública de reserva de cada empresa (clientes sem conta no Work Flower)
Route::prefix('agendar/{slug}')->name('agendar.')->middleware('agenda:publica')->group(function () {
    Route::get('/', [AgPublica::class, 'inicio'])->name('inicio');
    Route::middleware('throttle:90,1')->group(function () {
        Route::get('/dias', [AgPublica::class, 'dias'])->name('dias');
        Route::get('/horarios', [AgPublica::class, 'horarios'])->name('horarios');
    });
    Route::post('/reservar', [AgPublica::class, 'reservar'])->middleware('throttle:6,1')->name('reservar');
    Route::middleware('throttle:40,1')->group(function () {
        Route::get('/r/{codigo}', [AgPublica::class, 'reserva'])->name('reserva');
        Route::get('/r/{codigo}/remarcar', [AgPublica::class, 'remarcarForm'])->name('remarcar');
        Route::post('/r/{codigo}/remarcar', [AgPublica::class, 'remarcar'])->middleware('throttle:6,1');
        Route::post('/r/{codigo}/cancelar', [AgPublica::class, 'cancelar'])->name('cancelar');
    });
});

// Cobranças: página pública de cada cobrança (o cliente paga pelo Pix de quem cobra)
Route::prefix('pagar/{codigo}')->name('cobranca.publica.')->group(function () {
    Route::get('/', [Cb\PublicoController::class, 'cobranca'])->name('cobranca');
    Route::get('/recibo', [Cb\PublicoController::class, 'recibo'])->name('recibo');
    Route::post('/paguei', [Cb\PublicoController::class, 'paguei'])->middleware('throttle:6,1')->name('paguei');
});

// Worldbuilder: ver um mundo (público, compartilhado ou de jogador), explorar e a capa — sem exigir o plugin
Route::prefix('plugins/worldbuilder')->name('plugins.worldbuilder.')->group(function () {
    Route::get('/explorar', [Wb::class, 'explorar'])->name('explorar');
    Route::get('/mundos/{world}/ver', [Wb::class, 'ver'])->whereNumber('world')->name('ver');
    Route::get('/mundos/{world}/capa', [Wb::class, 'capa'])->whereNumber('world')->name('capa');
    Route::get('/api/worlds/{world}/data', [WbApi::class, 'data'])->whereNumber('world')->middleware('throttle:120,1')->name('api.worlds.data');
});
