<?php

namespace App\Http\Controllers\Plugins;

use App\Http\Controllers\Controller;
use App\Support\Planos;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\View\View;

/**
 * Plugins que são outros sites da Web-Sight no mesmo domínio (Artifice, …): a aba do Work Flower mostra o site num
 * quadro, já com a pessoa dentro. A entrada é um token de 2 min, uso único, assinado com o segredo comum
 * (services.<plugin>.sso_secret): base64url(JSON {e, n, pro, exp, id, app}) + "." + base64url(HMAC-SHA256).
 * O outro site acha (ou cria) a conta com o mesmo e-mail e entra; quem paga o Work Flower leva o plano pago de lá junto.
 */
class EmbutidoController extends Controller
{
    public function __construct(private string $plugin = 'artifice') {}

    public static function para(string $plugin): self
    {
        return new self($plugin);
    }

    public function pagina(Request $request): View
    {
        $cfg = (array) config('services.' . $this->plugin, []);
        $url = rtrim((string) ($cfg['url'] ?? ''), '/');
        $ir = (string) $request->query('ir', '');
        if (! str_starts_with($ir, '/') || str_starts_with($ir, '//') || str_contains($ir, '\\')) $ir = '';

        $src = null;
        if ($url !== '' && ! empty($cfg['sso_secret'])) {
            $src = $url . '/sso/workflower?' . http_build_query(['t' => self::token($request->user(), $this->plugin, (string) $cfg['sso_secret']), 'para' => $ir ?: '/painel']);
        } elseif ($url !== '') {
            $src = $url . ($ir ?: '/');
        }

        return view('plugins.embutido', [
            'plugin' => \App\Support\Plugins::dados($this->plugin),
            'src'    => $src,
            'fora'   => $url . ($ir ?: '/'),
        ]);
    }

    public static function token($usuario, string $app, string $segredo): string
    {
        $corpo = self::b64(json_encode([
            'e' => $usuario->email, 'n' => $usuario->name, 'pro' => Planos::slugDe($usuario) !== Planos::PADRAO,
            'exp' => time() + 120, 'id' => Str::random(24), 'app' => $app,
        ]));

        return $corpo . '.' . self::b64(hash_hmac('sha256', $corpo, $segredo, true));
    }

    private static function b64(string $s): string
    {
        return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
    }
}
