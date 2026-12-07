<?php

namespace App\Http\Middleware;

use App\Support\Plugins;
use Closure;
use Illuminate\Http\Request;

/** Rotas internas de um plugin: só para quem baixou o plugin e tem ele liberado no plano (plugin:slug). */
class PluginLiberado
{
    public function handle(Request $request, Closure $next, string $plugin)
    {
        $u = $request->user();
        if (! $u || ! in_array($plugin, Plugins::liberados($u), true)) {
            if ($request->expectsJson() || $request->isMethod('post') || $request->isMethod('delete')) {
                return response()->json(['message' => 'Baixe o plugin na loja de plugins para usar isto.'], 403);
            }

            return redirect()->route('plugins.index')->with('erro', 'Baixe o plugin ' . (Plugins::CATALOGO[$plugin]['nome'] ?? $plugin) . ' primeiro.');
        }

        \Carbon\Carbon::setLocale('pt_BR'); // datas por extenso dos plugins ("terça, 08 de dezembro")
        return $next($request);
    }
}
