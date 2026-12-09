<?php

namespace App\Providers;

use App\Models\Tarefa;
use App\Services\Payments\AsaasGateway;
use App\Services\Payments\PaymentGateway;
use App\Support\AreasConta;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\View;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(PaymentGateway::class, AsaasGateway::class);

        // Na hospedagem a pasta pública real é public_html/...; sem isso public_path() aponta para a cópia velha
        // e o ?v={{ filemtime }} dos scripts fica vazio (navegador segura a versão antiga em cache).
        $publica = env('MONITOR_PUBLIC');
        if ($publica && is_dir($publica)) {
            $this->app->usePublicPath($publica);
        }

        $pastaPublicaHospedagem = dirname(base_path(), 2).'/public_html/work-flower';
        if (is_dir($pastaPublicaHospedagem.'/js')) {
            $this->app->usePublicPath($pastaPublicaHospedagem);
        }
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Gravação automática dos quadros (estado, imagens, tarefas): folgado para quem usa de verdade
        // (o navegador junta as mudanças antes de gravar), mas segura um script enchendo o banco.
        RateLimiter::for('gravar', fn (Request $request) => Limit::perMinute(300)->by($request->user()?->id ?: $request->ip()));

        // Área renomeada pela conta (engrenagem › Áreas, App\Support\AreasConta): o título da página usa o nome dela
        View::composer(
            ['areas.corpo.index', 'areas.mente.index', 'areas.carteira.index', 'areas.diverso.index', 'areas.show'],
            function ($view) {
                $d = $view->getData();
                $slug = $d['slug'] ?? null;
                $padrao = is_string($slug) ? (Tarefa::AREAS[$slug]['nome'] ?? null) : null;
                if (! $padrao || ! auth()->check() || ! is_array($d['area'] ?? null) || ($d['area']['nome'] ?? null) !== $padrao) {
                    return;
                }
                $nome = AreasConta::nome(auth()->user(), $slug);
                if ($nome !== $padrao) {
                    $view->with('area', ['nome' => $nome] + $d['area']);
                }
            }
        );
    }
}
