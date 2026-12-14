<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;
use Illuminate\View\View;

/**
 * Atalho para uma tela de plugin (um desenho, um laboratório, um texto) na área de trabalho ou na tela inicial do celular.
 * Cada atalho é um "app" próprio: página /atalho com um manifesto cujo start_url é a tela pedida (instalar pelo navegador
 * no Chrome/Edge/Android, "Adicionar à Tela de Início" no iPhone) e, no Windows, também um arquivo .url para baixar.
 */
class AtalhoController extends Controller
{
    /** Só caminhos deste site (nada de endereços de fora). */
    public static function destino(?string $u): string
    {
        $u = (string) $u;
        $base = rtrim(parse_url(url('/'), PHP_URL_PATH) ?: '', '/');
        if ($u === '' || ! str_starts_with($u, '/') || str_starts_with($u, '//') || str_contains($u, '\\') || ($base !== '' && ! str_starts_with($u, $base.'/'))) {
            abort(422, 'Endereço de atalho inválido.');
        }

        return url(substr($u, strlen($base)) ?: '/');
    }

    private static function nome(?string $n): string
    {
        $n = trim(preg_replace('/[\x00-\x1F<>:"\/\\\\|?*]+/u', ' ', (string) $n));

        return Str::limit($n !== '' ? $n : 'Work Flower', 40, '');
    }

    /** Guarda o atalho criado em "Meus atalhos" (preferências da conta, chave atalhosTela): os últimos 12, sem repetir. */
    public static function lembrar(Request $request): void
    {
        $u = $request->user();
        $caminho = (string) $request->query('u');
        if (! $u || $caminho === '') return;
        $prefs = PreferenciasController::de($u->id);
        $lista = array_values(array_filter((array) ($prefs['atalhosTela'] ?? []), fn ($a) => is_array($a) && ($a['u'] ?? '') !== $caminho));
        array_unshift($lista, ['u' => $caminho, 'n' => self::nome($request->query('n'))]);
        $prefs['atalhosTela'] = array_slice($lista, 0, 12);
        \App\Models\CorpoDado::updateOrCreate(['user_id' => $u->id, 'chave' => PreferenciasController::CHAVE], ['valor' => json_encode($prefs, JSON_UNESCAPED_UNICODE)]);
    }

    /** Tira um atalho de "Meus atalhos" (o ícone já criado no aparelho continua funcionando). */
    public function esquecer(Request $request): \Illuminate\Http\RedirectResponse
    {
        $u = $request->user();
        $caminho = (string) $request->input('u');
        $prefs = PreferenciasController::de($u->id);
        $prefs['atalhosTela'] = array_values(array_filter((array) ($prefs['atalhosTela'] ?? []), fn ($a) => is_array($a) && ($a['u'] ?? '') !== $caminho));
        \App\Models\CorpoDado::updateOrCreate(['user_id' => $u->id, 'chave' => PreferenciasController::CHAVE], ['valor' => json_encode($prefs, JSON_UNESCAPED_UNICODE)]);

        return redirect()->route('atalhos');
    }

    /** Página "Atalhos na tela": todas as áreas e telas principais, um clique para criar o atalho de cada uma. */
    public function lista(Request $request): View
    {
        $u = $request->user();
        $itens = [['nome' => 'Painel', 'url' => route('painel'), 'icone' => '🏠']];
        foreach (\App\Support\AreasConta::lista($u, true) as $a) {
            $itens[] = ['nome' => $a['nome'], 'url' => $a['url'], 'icone' => '🗂'];
        }
        foreach ([['flower', 'Meu Flower', '🌸'], ['plugins.index', 'Plugins', '🧩'], ['biblioteca.index', 'Biblioteca', '📚']] as [$r, $n, $i]) {
            if (\Illuminate\Support\Facades\Route::has($r)) $itens[] = ['nome' => $n, 'url' => route($r), 'icone' => $i];
        }
        $base = rtrim(parse_url(url('/'), PHP_URL_PATH) ?: '', '/');
        foreach ($itens as &$it) {
            $caminho = (parse_url($it['url'], PHP_URL_PATH) ?: '/').(($q = parse_url($it['url'], PHP_URL_QUERY)) ? '?'.$q : '');
            $it['atalho'] = route('atalho', ['u' => $caminho, 'n' => $it['nome']]);
        }

        $meus = [];
        foreach ((array) (PreferenciasController::de($u->id)['atalhosTela'] ?? []) as $a) {
            $c = (string) ($a['u'] ?? '');
            if ($c === '' || ! str_starts_with($c, '/') || str_starts_with($c, '//')) continue;
            $meus[] = ['nome' => self::nome($a['n'] ?? ''), 'caminho' => $c, 'url' => url(substr($c, strlen($base)) ?: '/'),
                'atalho' => route('atalho', ['u' => $c, 'n' => $a['n'] ?? ''])];
        }

        return view('atalhos', ['itens' => $itens, 'meus' => $meus]);
    }

    public function pagina(Request $request): View
    {
        $alvo = self::destino($request->query('u'));
        $nome = self::nome($request->query('n'));
        self::lembrar($request);

        return view('atalho', [
            'alvo' => $alvo,
            'nome' => $nome,
            'manifesto' => route('atalho.manifesto', ['u' => $request->query('u'), 'n' => $nome]),
            'arquivo' => route('atalho.arquivo', ['u' => $request->query('u'), 'n' => $nome]),
        ]);
    }

    public function manifesto(Request $request): Response
    {
        $alvo = self::destino($request->query('u'));
        $nome = self::nome($request->query('n'));
        $icone = fn (string $arq, int $lado, string $uso) => ['src' => asset('icons/'.$arq), 'sizes' => "{$lado}x{$lado}", 'type' => 'image/png', 'purpose' => $uso];
        $m = [
            'id' => route('atalho').'?u='.rawurlencode((string) $request->query('u')), // cada atalho é um app separado
            'name' => $nome,
            'short_name' => Str::limit($nome, 12, ''),
            'start_url' => $alvo,
            'scope' => url('/').'/',
            'display' => 'standalone',
            'background_color' => '#0b0f14',
            'theme_color' => User::COR_CABECALHO_PADRAO,
            'icons' => [$icone('icone-192.png', 192, 'any'), $icone('icone-512.png', 512, 'any'), $icone('icone-maskable-512.png', 512, 'maskable')],
        ];

        return response(json_encode($m, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 200, ['Content-Type' => 'application/manifest+json; charset=utf-8']);
    }

    /** Atalho de internet do Windows (.url): vai para a área de trabalho e abre a tela no navegador. */
    public function arquivo(Request $request): Response
    {
        $alvo = self::destino($request->query('u'));
        $nome = self::nome($request->query('n'));
        self::lembrar($request);
        $txt = "[InternetShortcut]\r\nURL={$alvo}\r\nIconFile=".asset('icons/work-flower.ico')."\r\nIconIndex=0\r\n";

        return response($txt, 200, [
            'Content-Type' => 'application/internet-shortcut',
            'Content-Disposition' => 'attachment; filename="'.Str::ascii($nome).'.url"; filename*=UTF-8\'\''.rawurlencode($nome.'.url'),
        ]);
    }
}
