<?php

use App\Http\Controllers\PluginController;
use App\Http\Controllers\Plugins\EscritorzinhoController as Esc;
use App\Http\Controllers\Plugins\ArtificeController as Af;
use App\Http\Controllers\Plugins\MemoriaController as Mem;
use App\Http\Controllers\Plugins\Agenda\AgendaController as AgAgenda;
use App\Http\Controllers\Plugins\Agenda\ClienteController as AgCliente;
use App\Http\Controllers\Plugins\Agenda\ConfigController as AgConfig;
use App\Http\Controllers\Plugins\Agenda\RelatorioController as AgRelatorio;
use App\Http\Controllers\Plugins\Agenda\ReservaPublicaController as AgPublica;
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
