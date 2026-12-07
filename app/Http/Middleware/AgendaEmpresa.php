<?php

namespace App\Http\Middleware;

use App\Plugins\Agenda\Contexto;
use App\Plugins\Agenda\Models\Empresa;
use App\Plugins\Agenda\Models\Horario;
use App\Plugins\Agenda\Models\Profissional;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\View;

/**
 * Plugin Agenda: define a empresa "da vez" (isolamento do App\Plugins\Agenda\Contexto).
 *  - agenda:publica  página de reserva /agendar/{slug} (clientes sem conta)
 *  - agenda:painel   painel da conta logada; a empresa nasce na primeira visita, já pronta para receber reservas
 */
class AgendaEmpresa
{
    public function handle(Request $request, Closure $next, string $modo = 'painel')
    {
        \Carbon\Carbon::setLocale('pt_BR'); // datas por extenso dos plugins ("terça, 08 de dezembro")
        Contexto::fechar();
        try {
            if ($modo === 'publica') {
                $empresa = Contexto::semFiltro(fn () => Empresa::where('slug', (string) $request->route('slug'))->first());
                abort_if(! $empresa, 404);
            } else {
                $empresa = Contexto::semFiltro(fn () => Empresa::where('user_id', $request->user()->id)->first())
                    ?? $this->criar($request->user());
            }
            Contexto::definir($empresa->id);
            $request->attributes->set('empresa', $empresa);
            View::share('empresa', $empresa);

            return $next($request);
        } finally {
            Contexto::liberar();
        }
    }

    private function criar($user): Empresa
    {
        return DB::transaction(function () use ($user) {
            return Contexto::semFiltro(function () use ($user) {
                $nome = trim((string) $user->name) ?: 'Minha agenda';
                $empresa = Empresa::create([
                    'user_id' => $user->id, 'nome' => $nome, 'slug' => Empresa::slugLivre($nome),
                    'email' => $user->email, 'plano' => 'workflower',
                ]);
                // seg a sex 9h-18h, sábado 9h-13h, e a própria pessoa como primeira profissional
                foreach ([1, 2, 3, 4, 5] as $d) {
                    Horario::forceCreate(['empresa_id' => $empresa->id, 'dia_semana' => $d, 'inicio' => '09:00', 'fim' => '18:00']);
                }
                Horario::forceCreate(['empresa_id' => $empresa->id, 'dia_semana' => 6, 'inicio' => '09:00', 'fim' => '13:00']);
                Profissional::forceCreate(['empresa_id' => $empresa->id, 'nome' => $nome, 'email' => $user->email]);

                return $empresa;
            });
        });
    }
}
