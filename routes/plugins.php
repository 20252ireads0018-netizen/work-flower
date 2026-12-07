<?php

use App\Http\Controllers\PluginController;
use App\Http\Controllers\Plugins\EscritorzinhoController as Esc;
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

    Route::get('/{plugin}', [PluginController::class, 'abrir'])->name('abrir');
});

// instalador do Escritorzinho para Windows (config services.escritorzinho.desktop; .env ESCRITORZINHO_DESKTOP_URL)
Route::get('/plugins-escritorzinho/windows', function () {
    return redirect()->away(config('services.escritorzinho.desktop') ?: 'https://websight.com.br/little-writer/');
})->middleware('throttle:30,1')->name('escritorzinho.desktop');
