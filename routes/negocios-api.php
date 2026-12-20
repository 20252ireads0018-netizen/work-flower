<?php

use App\Http\Controllers\NegociosApiController;
use Illuminate\Support\Facades\Route;

// Negócios › "Conectar seu sistema": API pública autenticada pela chave da conta (Authorization: Bearer wfn_…).
// Fora do grupo "web" (sem sessão e sem CSRF), carregada pelo bootstrap/app.php. A tela fica em routes/web.php.
Route::prefix('api/negocios')->middleware('throttle:120,1')->group(function () {
    Route::get('/', [NegociosApiController::class, 'listar'])->name('negocios.api.listar');
    Route::post('/lancamentos', [NegociosApiController::class, 'lancar'])->name('negocios.api.lancar');
});
