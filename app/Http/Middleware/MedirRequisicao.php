<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Mede cada requisição para o painel de monitoramento (/admin/monitor): tempo, rota e erros, somados por hora,
 * e um visitante único por dia (hash sem IP legível). Grava depois da resposta e nunca derruba a página.
 */
class MedirRequisicao
{
    private static ?bool $pronto = null;

    public function handle(Request $request, Closure $next): Response
    {
        $inicio = defined('LARAVEL_START') ? LARAVEL_START : microtime(true);
        $resposta = $next($request);
        $ms = (int) round((microtime(true) - $inicio) * 1000);
        app()->terminating(fn () => $this->gravar($request, $resposta->getStatusCode(), $ms));

        return $resposta;
    }

    private function gravar(Request $request, int $status, int $ms): void
    {
        try {
            self::$pronto ??= Schema::hasTable('metricas_requisicoes');
            if (! self::$pronto || $request->is('up') || str_starts_with($request->path(), 'admin/monitor/dados')) {
                return;
            }
            $rota = $request->route()?->getName() ?: $request->method().' /'.preg_replace('#/\d+#', '/{n}', trim($request->path(), '/'));
            $rota = mb_substr($rota, 0, 120);
            $hora = now()->startOfHour()->toDateTimeString();
            $erro = $status >= 500 ? 1 : 0;
            DB::statement(
                'INSERT INTO metricas_requisicoes (hora, rota, total, erros, soma_ms, max_ms) VALUES (?, ?, 1, ?, ?, ?)
                 ON '.(DB::getDriverName() === 'sqlite' ? 'CONFLICT(hora, rota) DO UPDATE SET total = total + 1, erros = erros + excluded.erros, soma_ms = soma_ms + excluded.soma_ms, max_ms = MAX(max_ms, excluded.max_ms)'
                    : 'DUPLICATE KEY UPDATE total = total + 1, erros = erros + VALUES(erros), soma_ms = soma_ms + VALUES(soma_ms), max_ms = GREATEST(max_ms, VALUES(max_ms))'),
                [$hora, $rota, $erro, $ms, $ms]
            );
            if ($request->isMethod('GET') && ! $request->expectsJson()) {
                $dia = now(config('monitor.fuso'))->toDateString();
                DB::table('metricas_visitas')->insertOrIgnore([
                    'dia' => $dia,
                    'visitante' => sha1($dia.'|'.$request->ip().'|'.$request->userAgent().'|'.config('app.key')),
                    'logado' => (bool) $request->user(),
                ]);
            }
        } catch (Throwable) {
            // medir nunca pode quebrar o site
        }
    }
}
