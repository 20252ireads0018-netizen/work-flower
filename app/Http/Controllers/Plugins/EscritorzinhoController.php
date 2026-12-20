<?php

namespace App\Http\Controllers\Plugins;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Plugins;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/**
 * Plugin Escritorzinho: o escritorzinho em pixel art dentro do Work Flower (escrever aqui, meta, dias seguidos,
 * histórico, aparência) e a versão para o computador (app do Windows), que se conecta à conta por um código e
 * manda a contagem de palavras de cada dia. Palavras do site e do computador são guardadas separadas e somadas.
 *
 * plugin_dados (plugin "escritorzinho"):
 *   cfg            {goal, look}
 *   stats.web      {dia: palavras}   (contadas aqui)
 *   stats.desktop  {dia: palavras}   (mandadas pelo app do computador; o maior valor do dia vale)
 *   textos         [{id, titulo, palavras, em}]   (lista; o conteúdo fica em texto.<id>)
 *   desktop        [{hash, nome, em, visto}]      (computadores conectados)
 */
class EscritorzinhoController extends Controller
{
    private const P = 'escritorzinho';
    private const MAX_TEXTOS = 200;
    private const MAX_TEXTO = 400000; // letras por texto
    private const LOOK_CORES = ['accent', 'beret', 'shirt', 'hair', 'skin', 'desk', 'bgColor'];
    private const LOOK_OPCOES = [
        'view' => ['side', 'other', 'front', 'back'], 'bg' => ['none', 'color', 'room', 'library', 'night'],
        'chapeu' => ['boina', 'nenhum', 'cartola', 'gorro'], 'cabelo' => ['curto', 'longo', 'coque', 'careca'],
        'roupa' => ['lisa', 'listrada', 'xadrez', 'suspensorio'],
    ];

    public function pagina(Request $request): View
    {
        return view('plugins.escritorzinho', ['inicial' => $this->estado($request->user())]);
    }

    public function dados(Request $request): JsonResponse
    {
        return response()->json($this->estado($request->user()));
    }

    private function estado(User $u): array
    {
        return [
            'cfg'     => $this->cfg($u),
            'web'     => (object) Plugins::ler($u, self::P, 'stats.web', []),
            'desktop' => (object) Plugins::ler($u, self::P, 'stats.desktop', []),
            'textos'  => Plugins::ler($u, self::P, 'textos', []),
            'computadores' => array_map(fn ($c) => ['nome' => $c['nome'], 'visto' => $c['visto'] ?? null], Plugins::ler($u, self::P, 'desktop', [])),
        ];
    }

    private function cfg(User $u): array
    {
        $c = Plugins::ler($u, self::P, 'cfg', []);

        return ['goal' => (int) ($c['goal'] ?? 500), 'look' => (object) ($c['look'] ?? [])];
    }

    /** Meta diária e aparência do escritorzinho. */
    public function salvarCfg(Request $request): JsonResponse
    {
        $d = $request->validate([
            'goal' => ['nullable', 'integer', 'min:50', 'max:20000'],
            'look' => ['nullable', 'array'],
        ]);
        $u = $request->user();
        $c = Plugins::ler($u, self::P, 'cfg', []);
        if (isset($d['goal'])) $c['goal'] = (int) $d['goal'];
        if (array_key_exists('look', $d)) $c['look'] = self::limparLook($d['look'] ?? []);
        Plugins::gravar($u, self::P, 'cfg', $c);

        return response()->json($this->cfg($u));
    }

    public static function limparLook(array $l): array
    {
        $r = [];
        foreach (self::LOOK_CORES as $k) {
            if (is_string($l[$k] ?? null) && preg_match('/^#[0-9a-f]{6}$/i', $l[$k])) $r[$k] = strtolower($l[$k]);
        }
        foreach (self::LOOK_OPCOES as $k => $ops) {
            if (in_array($l[$k] ?? null, $ops, true)) $r[$k] = $l[$k];
        }

        return $r;
    }

    /** Palavras escritas aqui: soma n ao dia (o dia vem do navegador, mas só hoje ou ontem, pelo fuso da pessoa). */
    public function palavras(Request $request): JsonResponse
    {
        $d = $request->validate([
            'dia' => ['required', 'date_format:Y-m-d'],
            'n'   => ['required', 'integer', 'min:1', 'max:3000'],
        ]);
        $dia = Carbon::createFromFormat('Y-m-d', $d['dia'])->startOfDay();
        abort_if($dia->gt(now()->addDay()) || $dia->lt(now()->subDays(2)), 422, 'Dia fora do intervalo.');
        $u = $request->user();
        $s = Plugins::ler($u, self::P, 'stats.web', []);
        $s[$d['dia']] = (int) ($s[$d['dia']] ?? 0) + (int) $d['n'];
        Plugins::gravar($u, self::P, 'stats.web', $s);

        return response()->json(['dia' => $d['dia'], 'web' => $s[$d['dia']]]);
    }

    /* ---------------- textos ---------------- */

    public function texto(Request $request, string $id): JsonResponse
    {
        abort_unless(self::idOk($id), 404);
        $u = $request->user();
        $t = Plugins::ler($u, self::P, 'texto.' . $id);
        abort_if($t === null, 404);

        return response()->json(['id' => $id, 'titulo' => $t['titulo'] ?? '', 'texto' => $t['texto'] ?? '']);
    }

    public function salvarTexto(Request $request, string $id): JsonResponse
    {
        abort_unless(self::idOk($id), 404);
        $d = $request->validate([
            'titulo' => ['nullable', 'string', 'max:120'],
            'texto'  => ['nullable', 'string', 'max:' . self::MAX_TEXTO],
        ]);
        $u = $request->user();
        $lista = Plugins::ler($u, self::P, 'textos', []);
        $i = collect($lista)->search(fn ($x) => ($x['id'] ?? null) === $id);
        if ($i === false && count($lista) >= self::MAX_TEXTOS) {
            return response()->json(['message' => 'Limite de ' . self::MAX_TEXTOS . ' textos. Apague algum antigo.'], 422);
        }
        $titulo = trim((string) ($d['titulo'] ?? '')) ?: 'Sem título';
        $texto = (string) ($d['texto'] ?? '');
        Plugins::gravar($u, self::P, 'texto.' . $id, ['titulo' => $titulo, 'texto' => $texto]);
        $meta = ['id' => $id, 'titulo' => $titulo, 'palavras' => self::contar($texto), 'em' => now()->toIso8601String()];
        if ($i === false) array_unshift($lista, $meta); else { array_splice($lista, $i, 1); array_unshift($lista, $meta); }
        Plugins::gravar($u, self::P, 'textos', $lista);

        return response()->json($meta);
    }

    public function apagarTexto(Request $request, string $id): JsonResponse
    {
        abort_unless(self::idOk($id), 404);
        $u = $request->user();
        Plugins::apagar($u, self::P, 'texto.' . $id);
        Plugins::gravar($u, self::P, 'textos', array_values(array_filter(Plugins::ler($u, self::P, 'textos', []), fn ($x) => ($x['id'] ?? null) !== $id)));

        return response()->json(['ok' => true]);
    }

    private static function idOk(string $id): bool
    {
        return (bool) preg_match('/^[a-z0-9]{6,24}$/', $id);
    }

    public static function contar(string $t): int
    {
        return preg_match_all("/[\\p{L}\\p{N}][\\p{L}\\p{N}'’-]*/u", $t);
    }

    /* ---------------- app do computador ---------------- */

    /** Código de 8 letras (15 min) para conectar o app do computador a esta conta. */
    public function codigoDesktop(Request $request): JsonResponse
    {
        $codigo = strtoupper(Str::random(8));
        $codigo = strtr($codigo, ['0' => 'X', 'O' => 'Y', '1' => 'Z', 'I' => 'W', 'L' => 'K']);
        Cache::put('escritorzinho:codigo:' . $codigo, $request->user()->id, now()->addMinutes(15));

        return response()->json(['codigo' => $codigo, 'expira_em' => now()->addMinutes(15)->toIso8601String()]);
    }

    /** Endereço do .zip do app para Windows (config services.escritorzinho.zip; .env ESCRITORZINHO_ZIP_URL). SHA-256 da 2.0.0: 96a7d2a781d44532a5c737c595a4a45c9db61da71c461948aa2da638cc32c3f8 */
    public static function urlZip(): string
    {
        return (string) (config('services.escritorzinho.zip')
            // em public/downloads (fora do git; .pacote porque o .htaccess do servidor recusa endereços .zip)
            ?: asset('downloads/escritorzinho-2.0.0-win.pacote'));
    }

    /**
     * Instalador de um clique para Windows ("Instalar Escritorzinho.cmd", sem administrador): baixa o app (.zip),
     * põe em %LOCALAPPDATA%\Programs\Escritorzinho, cria os atalhos (Área de Trabalho e Menu Iniciar), deixa um código
     * de uso único (30 min) para o app se conectar sozinho a esta conta e abre o app.
     */
    public function instaladorWindows(Request $request): \Illuminate\Http\Response
    {
        $codigo = strtr(strtoupper(Str::random(8)), ['0' => 'X', 'O' => 'Y', '1' => 'Z', 'I' => 'W', 'L' => 'K']);
        Cache::put('escritorzinho:codigo:' . $codigo, $request->user()->id, now()->addMinutes(30));
        $zip = str_replace("'", "''", self::urlZip());
        $ps = <<<PS
\$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
\$destino = Join-Path \$env:LOCALAPPDATA 'Programs\Escritorzinho'
\$tmp = Join-Path \$env:TEMP ('escritorzinho-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path \$tmp | Out-Null
Write-Host '  Baixando o Escritorzinho (cerca de 110 MB)...'
\$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -UseBasicParsing -Uri '$zip' -OutFile (Join-Path \$tmp 'app.zip')
Get-Process -Name 'Escritorzinho' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 800
if (Test-Path -LiteralPath \$destino) { Remove-Item -LiteralPath \$destino -Recurse -Force }
Write-Host '  Instalando...'
Expand-Archive -LiteralPath (Join-Path \$tmp 'app.zip') -DestinationPath \$destino -Force
Remove-Item -LiteralPath \$tmp -Recurse -Force -ErrorAction SilentlyContinue
\$exe = Join-Path \$destino 'Escritorzinho.exe'
\$ico = Join-Path \$destino 'resources\icon.ico'
# a pasta de dados que o app usa (a antiga do Little Writer, se já tiver meta e histórico)
\$base = \$env:APPDATA
\$dados = Join-Path \$base 'Escritorzinho'
foreach (\$n in @('Escritorzinho', 'Little Writer', 'little-writer')) {
  \$p = Join-Path \$base \$n
  if ((Test-Path (Join-Path \$p 'stats.json')) -or (Test-Path (Join-Path \$p 'config.json'))) { \$dados = \$p; break }
}
New-Item -ItemType Directory -Force -Path \$dados | Out-Null
[IO.File]::WriteAllText((Join-Path \$dados 'wf-codigo.txt'), '$codigo')
\$sh = New-Object -ComObject WScript.Shell
foreach (\$pasta in @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('Programs')) ''))) {
  \$l = \$sh.CreateShortcut((Join-Path \$pasta 'Escritorzinho.lnk'))
  \$l.TargetPath = \$exe; \$l.WorkingDirectory = \$destino; \$l.IconLocation = \$ico; \$l.Description = 'Escritorzinho (Work Flower)'
  \$l.Save()
}
Start-Process -FilePath \$exe
Write-Host '  Pronto! O Escritorzinho abriu no canto da tela e ja esta conectado a sua conta.'
Start-Sleep -Seconds 3
PS;

        return app(\App\Http\Controllers\AppInstalavelController::class)->cmd($ps, 'Instalar o Escritorzinho', 'Instalando o Escritorzinho (Work Flower) neste computador...', 'Instalar Escritorzinho.cmd');
    }

    /** O app troca o código (uso único) por um token do computador. Sem sessão. */
    public function parear(Request $request): JsonResponse
    {
        abort_unless(Plugins::tabelasProntas(), 503, 'O Work Flower está sendo atualizado. Tente de novo em alguns minutos.');
        $d = $request->validate(['codigo' => ['required', 'string', 'max:20'], 'nome' => ['nullable', 'string', 'max:60']]);
        $uid = Cache::pull('escritorzinho:codigo:' . strtoupper(trim($d['codigo'])));
        $u = $uid ? User::find($uid) : null;
        if (! $u) {
            return response()->json(['message' => 'Código inválido ou vencido. Gere outro no Work Flower (Escritorzinho › Computador).'], 422);
        }
        $token = Str::random(48);
        $lista = Plugins::ler($u, self::P, 'desktop', []);
        $lista[] = ['hash' => hash('sha256', $token), 'nome' => trim((string) ($d['nome'] ?? '')) ?: 'Computador', 'em' => now()->toIso8601String(), 'visto' => now()->toIso8601String()];
        Plugins::gravar($u, self::P, 'desktop', array_slice($lista, -10));
        if (Plugins::tabelasProntas()) {
            // conectar o app conta como ter o plugin (ele aparece no menu)
            \Illuminate\Support\Facades\DB::table('plugins_usuario')->insertOrIgnore(['user_id' => $u->id, 'plugin' => self::P, 'instalado_em' => now()]);
            \App\Support\Plugins::esquecer($u->id);
        }

        return response()->json(['token' => $token, 'nome' => $u->name, 'email' => $u->email]);
    }

    /**
     * Sincronia do app do computador (Authorization: Bearer <token>): manda {dias: {AAAA-MM-DD: palavras contadas
     * no computador}} e recebe a meta, a aparência e as palavras do site, para mostrar o total da conta.
     */
    public function sincronizar(Request $request): JsonResponse
    {
        [$u, $lista, $i] = $this->doToken($request);
        $d = $request->validate(['dias' => ['nullable', 'array', 'max:400'], 'look' => ['nullable', 'array'], 'goal' => ['nullable', 'integer', 'min:50', 'max:20000']]);

        $s = Plugins::ler($u, self::P, 'stats.desktop', []);
        foreach ((array) ($d['dias'] ?? []) as $dia => $n) {
            if (is_string($dia) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $dia) && is_numeric($n) && $n >= 0 && $n < 1000000) {
                $s[$dia] = max((int) ($s[$dia] ?? 0), (int) $n);
            }
        }
        Plugins::gravar($u, self::P, 'stats.desktop', $s);
        // o app pode mandar a aparência e a meta que a pessoa mudou nele (vale a última mudança)
        if (isset($d['look']) || isset($d['goal'])) {
            $c = Plugins::ler($u, self::P, 'cfg', []);
            if (isset($d['look'])) $c['look'] = self::limparLook($d['look']);
            if (isset($d['goal'])) $c['goal'] = (int) $d['goal'];
            Plugins::gravar($u, self::P, 'cfg', $c);
        }
        $lista[$i]['visto'] = now()->toIso8601String();
        Plugins::gravar($u, self::P, 'desktop', $lista);

        return response()->json(['cfg' => $this->cfg($u), 'web' => (object) Plugins::ler($u, self::P, 'stats.web', []), 'nome' => $u->name]);
    }

    /** Desconecta todos os computadores desta conta. */
    public function desconectar(Request $request): JsonResponse
    {
        Plugins::gravar($request->user(), self::P, 'desktop', []);

        return response()->json(['ok' => true]);
    }

    private function doToken(Request $request): array
    {
        abort_unless(Plugins::tabelasProntas(), 503, 'O Work Flower está sendo atualizado. Tente de novo em alguns minutos.');
        $tok = (string) $request->bearerToken();
        abort_if(strlen($tok) < 40, 401, 'Conecte o app de novo.');
        $hash = hash('sha256', $tok);
        foreach (\Illuminate\Support\Facades\DB::table('plugin_dados')->where('plugin', self::P)->where('chave', 'desktop')->get(['user_id', 'valor']) as $row) {
            $lista = json_decode((string) $row->valor, true) ?: [];
            foreach ($lista as $i => $c) {
                if (hash_equals((string) ($c['hash'] ?? ''), $hash)) {
                    return [User::findOrFail($row->user_id), $lista, $i];
                }
            }
        }
        abort(401, 'Este computador foi desconectado. Conecte de novo com um código novo.');
    }
}
