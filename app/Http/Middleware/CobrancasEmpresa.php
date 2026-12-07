<?php

namespace App\Http\Middleware;

use App\Plugins\Cobrancas\Models\Empresa;
use App\Plugins\Cobrancas\Tenant;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\View;

/**
 * Plugin Cobranças: define a empresa "em uso" (App\Plugins\Cobrancas\Tenant) da conta logada.
 * A empresa nasce na primeira visita, com o nome e o e-mail da conta.
 */
class CobrancasEmpresa
{
    public function handle(Request $request, Closure $next)
    {
        \Carbon\Carbon::setLocale('pt_BR');
        Tenant::limpar();
        try {
            $u = $request->user();
            $empresa = Empresa::where('user_id', $u->id)->first()
                ?? Empresa::create(['user_id' => $u->id, 'nome' => trim((string) $u->name) ?: 'Minha empresa', 'email' => $u->email, 'plano' => 'workflower']);
            Tenant::definir($empresa);
            View::share('empresaAtual', $empresa);

            return $next($request);
        } finally {
            Tenant::limpar();
        }
    }
}
