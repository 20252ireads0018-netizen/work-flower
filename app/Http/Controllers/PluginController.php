<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Plugins\AbasController;
use App\Http\Controllers\Plugins\ArtificeController;
use App\Http\Controllers\Plugins\EmbutidoController;
use App\Http\Controllers\Plugins\EscritorzinhoController;
use App\Http\Controllers\Plugins\NavegadorController;
use App\Support\Plugins;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\DB;
use Illuminate\View\View;

/** Loja de plugins do Work Flower (/plugins): ver, baixar, tirar e abrir. Regras em App\Support\Plugins. */
class PluginController extends Controller
{
    /** Controlador de cada plugin pronto (método pagina). */
    private const PAGINAS = [
        'artifice' => ArtificeController::class,
        'pixel' => AbasController::class,
        'diagramas' => AbasController::class,
        'animacao' => AbasController::class,
        'telas' => AbasController::class,
        'worldbuilder' => AbasController::class,
        'cobrancas' => AbasController::class,
        'agenda' => AbasController::class,
        'memoria' => AbasController::class,
        'simulacoes' => AbasController::class,
        'mesa-escrita' => AbasController::class,
        'escritorzinho' => EscritorzinhoController::class,
        'navegador' => NavegadorController::class,
    ];

    /** Plugins que são outros sites da Web-Sight mostrados dentro da aba (Plugins\EmbutidoController). */
    private const EMBUTIDOS = [];

    public function index(Request $request): View
    {
        $u = $request->user();

        return view('plugins.index', [
            'catalogo' => collect(Plugins::CATALOGO)->map(fn ($p, $slug) => ['slug' => $slug] + $p),
            'instalados' => Plugins::instalados($u),
            'liberados' => Plugins::liberados($u),
            'ilimitado' => $u ? Plugins::ilimitado($u) : false,
            'peloApp' => Plugins::peloApp($request),
            'pronto' => Plugins::tabelasProntas(),
            // para o aviso de "Tirar plugin": quantos cartões de cada plugin saem do workflow
            'cartoesPorPlugin' => $u ? collect(Plugins::instalados($u))->mapWithKeys(fn ($p) => [$p => \App\Support\Recepcao::contarCartoes($u, $p)])->all() : [],
        ]);
    }

    public function instalar(Request $request, string $plugin): RedirectResponse
    {
        abort_unless(Plugins::existe($plugin), 404);
        $u = $request->user();
        $voltar = redirect()->route('plugins.index');
        $p = Plugins::CATALOGO[$plugin];

        if (! Plugins::tabelasProntas()) {
            return $voltar->with('erro', 'Os plugins ainda estão sendo preparados no servidor. Tente de novo em alguns minutos.');
        }
        if (empty($p['pronto'])) {
            return $voltar->with('erro', $p['nome'].' ainda não está pronto para baixar.');
        }
        if (! Plugins::peloApp($request)) {
            return $voltar->with('erro', 'Os plugins são baixados pelo app do Work Flower. Instale o app (botão "Baixar o app") e abra esta página por ele.');
        }
        $ja = Plugins::instalados($u);
        if (in_array($plugin, $ja, true)) {
            return redirect()->route('plugins.abrir', $plugin);
        }
        if (! Plugins::ilimitado($u) && count($ja) >= Plugins::LIMITE_GRATIS) {
            return $voltar->with('erro', 'No plano gratuito dá para ter até '.Plugins::LIMITE_GRATIS.' plugins. Tire um deles ou assine um plano para ter quantos quiser.');
        }

        DB::table('plugins_usuario')->insertOrIgnore(['user_id' => $u->id, 'plugin' => $plugin, 'instalado_em' => now()]);
        \App\Support\Plugins::esquecer($u->id);
        // guarda a marca do app pelo servidor também (sem criptografia; está na lista de exceções do bootstrap/app.php)
        Cookie::queue(cookie(Plugins::COOKIE_APP, '1', 60 * 24 * 365, '/', null, $request->secure(), false, false, 'lax'));

        return redirect()->route('plugins.abrir', $plugin)->with('ok', $p['nome'].' foi baixado e já aparece no menu.');
    }

    /**
     * Tira o plugin da conta e do workflow: os cartões dele (e as abas que só tinham cartões dele) saem do quadro.
     * Os dados de dentro do plugin ficam guardados: baixar de novo traz tudo de volta.
     */
    public function remover(Request $request, string $plugin): RedirectResponse
    {
        abort_unless(Plugins::existe($plugin), 404);
        $u = $request->user();
        if (Plugins::tabelasProntas()) {
            DB::table('plugins_usuario')->where('user_id', $u->id)->whereIn('plugin', $plugin === 'mesa-escrita' ? ['mesa-escrita', 'inspiracao'] : [$plugin])->delete();
            \App\Support\Plugins::esquecer($u->id);
        }
        $n = \App\Support\Recepcao::contarCartoes($u, $plugin);
        if ($valor = \App\Support\Recepcao::removerDoWorkflow($u, $plugin)) {
            \App\Support\Sincronia::avisarMudanca($request, 'diverso', $u->id, $valor);
        }

        return redirect()->route('plugins.index')->with('ok', Plugins::CATALOGO[$plugin]['nome'].' foi tirado'.($n ? ' e '.($n === 1 ? '1 cartão saiu' : $n.' cartões saíram').' do seu workflow' : '').'. O que você fez nele continua guardado se baixar de novo.');
    }

    public function abrir(Request $request, string $plugin)
    {
        if ($plugin === 'inspiracao') { // o Canto de Escrita saiu: o plugin Escrita ficou só com a Mesa
            return redirect()->route('plugins.abrir', 'mesa-escrita');
        }
        abort_unless(Plugins::existe($plugin), 404);
        $u = $request->user();
        if (! in_array($plugin, Plugins::instalados($u), true)) {
            return redirect()->route('plugins.index')->with('erro', 'Baixe o '.Plugins::CATALOGO[$plugin]['nome'].' primeiro.');
        }
        if (! in_array($plugin, Plugins::liberados($u), true)) {
            return redirect()->route('plugins.index')->with('erro', 'Seu plano gratuito abre '.Plugins::LIMITE_GRATIS.' plugins. Tire um dos outros ou assine um plano para usar este.');
        }

        if (in_array($plugin, self::EMBUTIDOS, true)) {
            return EmbutidoController::para($plugin)->pagina($request);
        }
        $classe = self::PAGINAS[$plugin] ?? null;
        abort_unless($classe, 404);

        return app($classe)->pagina($request);
    }
}
