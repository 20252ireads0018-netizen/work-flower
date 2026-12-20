<?php

namespace App\Http\Controllers\Plugins;

use App\Http\Controllers\Controller;
use App\Support\Plugins;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\View\View;
use Throwable;

/**
 * Plugin "Navegador": abas da web dentro dos blocos do Work Flower, cada bloco com as suas abas guardadas na conta
 * (um vídeo do YouTube na aba de empreendedorismo, o Tinkercad na de estudos, o cPanel na área de trabalho…).
 *  GET  /plugins/navegador/app?bloco=ID     página (abas do bloco; sem bloco, as da aba do plugin)
 *  POST /plugins/navegador/estado           {bloco, abas:[{url,titulo}], ativa}
 *  GET  /plugins/navegador/conferir?url=    o site deixa ser mostrado dentro de outro? (X-Frame-Options / CSP)
 * Sites que não deixam (Google, cPanel, bancos…) aparecem como cartão com "Abrir em janela", e a aba continua guardada.
 */
class NavegadorController extends Controller
{
    private const MAX_ABAS = 30;

    public function pagina(Request $request): View
    {
        return $this->app($request);
    }

    public function app(Request $request): View
    {
        $bloco = self::bloco($request->query('bloco'));

        return view('plugins.navegador.app', [
            'estado' => Plugins::ler($request->user(), 'navegador', 'bloco.'.$bloco, ['abas' => [], 'ativa' => 0]),
            'bloco' => $bloco,
            'cartao' => $request->boolean('cartao'),
        ]);
    }

    public function estado(Request $request): JsonResponse
    {
        $v = $request->validate([
            'bloco' => ['nullable', 'string', 'max:60'],
            'abas' => ['present', 'array', 'max:'.self::MAX_ABAS],
            'abas.*.url' => ['required', 'string', 'max:2000', 'regex:~^https?://~i'],
            'abas.*.titulo' => ['nullable', 'string', 'max:120'],
            'ativa' => ['nullable', 'integer', 'min:0'],
        ]);
        $abas = array_map(fn ($a) => ['url' => $a['url'], 'titulo' => (string) ($a['titulo'] ?? '')], $v['abas']);
        Plugins::gravar($request->user(), 'navegador', 'bloco.'.self::bloco($v['bloco'] ?? ''), [
            'abas' => $abas,
            'ativa' => min((int) ($v['ativa'] ?? 0), max(0, count($abas) - 1)),
        ]);

        return response()->json(['ok' => true]);
    }

    public function conferir(Request $request): JsonResponse
    {
        $url = (string) $request->query('url', '');
        if (! preg_match('~^https?://~i', $url) || strlen($url) > 2000) {
            return response()->json(['ok' => false], 422);
        }
        $especial = self::especial($url);
        if ($especial) {
            return response()->json(['ok' => true, 'embutivel' => true, 'url' => $especial]);
        }
        $host = (string) parse_url($url, PHP_URL_HOST);
        if (! self::hostPublico($host)) {
            return response()->json(['ok' => true, 'embutivel' => false, 'url' => $url]);
        }
        $embutivel = Cache::remember('nav-embutivel:'.md5(strtolower($host)), 86400, function () use ($url) {
            try {
                // segue até 3 redirecionamentos à mão, conferindo cada destino (\App\Support\Rede: sem SSRF nem DNS rebinding)
                $r = null;
                for ($salto = 0; $salto < 4; $salto++) {
                    $op = \App\Support\Rede::opcoesSeguras($url);
                    if ($op === null) return false;
                    $r = Http::timeout(6)->withOptions($op)
                        ->withHeaders(['User-Agent' => 'Mozilla/5.0 (Work Flower Navegador)'])->get($url);
                    $destino = $r->redirect() ? (string) $r->header('Location') : '';
                    if ($destino === '') break;
                    $url = (string) \GuzzleHttp\Psr7\UriResolver::resolve(new \GuzzleHttp\Psr7\Uri($url), new \GuzzleHttp\Psr7\Uri($destino));
                }
                $xfo = strtolower((string) $r->header('X-Frame-Options'));
                $csp = strtolower(implode(';', (array) ($r->headers()['Content-Security-Policy'] ?? [])));
                if ($xfo !== '' && (str_contains($xfo, 'deny') || str_contains($xfo, 'sameorigin'))) {
                    return false;
                }
                if (preg_match('~frame-ancestors([^;]*)~', $csp, $m) && ! str_contains($m[1], '*')) {
                    return false;
                }

                return true;
            } catch (Throwable) {
                return true; // na dúvida tenta mostrar; o botão "Abrir em janela" fica sempre à mão
            }
        });

        return response()->json(['ok' => true, 'embutivel' => $embutivel, 'url' => $url]);
    }

    /** Endereços que têm versão própria para embutir (YouTube, Vimeo, Google Docs/Drive, Spotify, Figma). */
    public static function especial(string $url): ?string
    {
        if (preg_match('~(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|live/|embed/)|youtu\.be/)([A-Za-z0-9_-]{11})~', $url, $m)) {
            $t = preg_match('~[?&]t=(\d+)~', $url, $tm) ? '?start='.$tm[1] : '';

            return 'https://www.youtube-nocookie.com/embed/'.$m[1].$t;
        }
        if (preg_match('~youtube\.com/.*[?&]list=([A-Za-z0-9_-]+)~', $url, $m)) {
            return 'https://www.youtube-nocookie.com/embed/videoseries?list='.$m[1];
        }
        if (preg_match('~vimeo\.com/(\d+)~', $url, $m)) {
            return 'https://player.vimeo.com/video/'.$m[1];
        }
        if (preg_match('~docs\.google\.com/(document|spreadsheets|presentation)/d/([A-Za-z0-9_-]+)~', $url, $m)) {
            return 'https://docs.google.com/'.$m[1].'/d/'.$m[2].'/preview';
        }
        if (preg_match('~drive\.google\.com/file/d/([A-Za-z0-9_-]+)~', $url, $m)) {
            return 'https://drive.google.com/file/d/'.$m[1].'/preview';
        }
        if (preg_match('~open\.spotify\.com/(track|album|playlist|episode|show)/([A-Za-z0-9]+)~', $url, $m)) {
            return 'https://open.spotify.com/embed/'.$m[1].'/'.$m[2];
        }
        if (preg_match('~figma\.com/(file|design|proto)/~', $url)) {
            return 'https://www.figma.com/embed?embed_host=workflower&url='.rawurlencode($url);
        }

        return null;
    }

    /** Só consulta hosts da internet pública (nada de localhost ou rede interna do servidor). */
    private static function hostPublico(string $host): bool
    {
        return \App\Support\Rede::ipPublico($host) !== null;
    }

    private static function bloco($b): string
    {
        $b = preg_replace('/[^A-Za-z0-9_-]/', '', (string) $b);

        return $b !== '' ? substr($b, 0, 60) : 'aba';
    }
}
