<?php

namespace App\Providers;

use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

/**
 * Plugins do Work Flower: rotas das páginas (grupo web) e a API do app do computador do Escritorzinho
 * (sem sessão nem CSRF; autentica pelo token do computador). Provider próprio para não mexer no routes/web.php.
 */
class PluginServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        if ($this->app->routesAreCached()) {
            return;
        }
        Route::middleware('web')->group(base_path('routes/plugins.php'));
        Route::prefix('api/escritorzinho')->name('api.escritorzinho.')
            ->middleware(['throttle:30,1', \Illuminate\Routing\Middleware\SubstituteBindings::class])
            ->group(function () {
                Route::post('/parear', [\App\Http\Controllers\Plugins\EscritorzinhoController::class, 'parear'])->name('parear');
                Route::post('/sincronizar', [\App\Http\Controllers\Plugins\EscritorzinhoController::class, 'sincronizar'])->name('sincronizar');
            });
    }
}
