<?php

namespace App\Support\Monitor;

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use ZipArchive;

/**
 * Versões do Work Flower publicadas a partir do GitHub (a hospedagem não tem git nem terminal).
 *
 * publicar($commit): baixa o zip do commit, guarda uma cópia do código atual (storage/app/deploy/copias),
 * copia app/, config/, database/, resources/, routes/, bootstrap/app.php e o public/ por cima, roda as
 * migrações e limpa caches. Voltar a uma versão antiga ("rollback") é publicar um commit anterior ou
 * restaurar uma cópia. Não mexe em .env, storage/, vendor/ nem apaga arquivos que sobrarem.
 * O mesmo código roda no staging, que publica nele mesmo (cada instalação tem o seu .env e banco).
 */
class Versoes
{
    private const PASTAS = ['app', 'config', 'database', 'resources', 'routes', 'lang'];
    private const ARQUIVOS = ['bootstrap/app.php', 'bootstrap/providers.php', 'composer.json', 'composer.lock'];
    /** Cópias de segurança guardadas no servidor. Versões mais antigas continuam publicáveis pelo GitHub. */
    private const COPIAS = 5;
    /** Restos de edição (arquivo.php.bak-…, arquivo.php.antigo-…) que não entram na cópia. */
    private const RESTO = '/\.(bak|antigo|old|orig)([-.\w]*)$/i';
    private const PUBLIC_FORA = ['index.php', '.htaccess']; // o index.php do servidor aponta para as pastas da hospedagem

    public static function repo(): string
    {
        return (string) config('monitor.repo');
    }

    public static function dir(string $sub = ''): string
    {
        return storage_path('app/deploy'.($sub !== '' ? '/'.$sub : ''));
    }

    /** Versão publicada agora (null se nunca publicada por aqui). */
    public static function atual(): ?array
    {
        $f = self::dir('atual.json');

        return is_file($f) ? json_decode((string) file_get_contents($f), true) : null;
    }

    public static function historico(): array
    {
        $f = self::dir('historico.json');

        return is_file($f) ? (json_decode((string) file_get_contents($f), true) ?: []) : [];
    }

    /** Últimos commits do GitHub (5 min de cache). */
    public static function commits(int $n = 25): array
    {
        return Cache::remember('monitor:commits:'.self::repo(), 300, function () use ($n) {
            $r = Http::timeout(15)->withHeaders(['Accept' => 'application/vnd.github+json', 'User-Agent' => 'work-flower-monitor'])
                ->get('https://api.github.com/repos/'.self::repo().'/commits', ['per_page' => $n, 'sha' => config('monitor.branch')]);
            if (! $r->successful()) {
                return [];
            }

            return array_map(fn ($c) => [
                'sha' => $c['sha'],
                'curto' => substr($c['sha'], 0, 7),
                'titulo' => strtok((string) $c['commit']['message'], "\n"),
                'em' => $c['commit']['author']['date'] ?? null,
            ], $r->json() ?: []);
        });
    }

    public static function copias(): array
    {
        return collect(File::glob(self::dir('copias').'/*.zip'))->sortDesc()->map(fn ($f) => [
            'nome' => basename($f), 'bytes' => filesize($f), 'em' => date('c', filemtime($f)),
        ])->values()->all();
    }

    /** Publica um commit do GitHub nesta instalação. Devolve um resumo do que foi feito. */
    public static function publicar(string $sha, string $quem): array
    {
        if (! preg_match('/^[0-9a-f]{7,40}$/', $sha)) {
            throw new RuntimeException('Versão inválida.');
        }
        @set_time_limit(300);
        File::ensureDirectoryExists(self::dir('tmp'));
        $zip = self::dir('tmp/'.$sha.'.zip');
        $r = Http::timeout(180)->withHeaders(['User-Agent' => 'work-flower-monitor'])
            ->get('https://codeload.github.com/'.self::repo().'/zip/'.$sha);
        if ($r->successful()) {
            file_put_contents($zip, $r->body());
        }
        if (! $r->successful() || ! is_file($zip) || filesize($zip) < 100) {
            @unlink($zip);
            throw new RuntimeException('Não deu para baixar essa versão do GitHub.');
        }
        $pasta = self::dir('tmp/'.$sha);
        File::deleteDirectory($pasta);
        $z = new ZipArchive;
        if ($z->open($zip) !== true) {
            throw new RuntimeException('O arquivo baixado do GitHub está corrompido.');
        }
        $z->extractTo($pasta);
        $z->close();
        @unlink($zip);
        $raiz = collect(File::directories($pasta))->first(); // o GitHub põe tudo numa pasta "repo-sha"
        if (! $raiz || ! is_dir($raiz.'/app')) {
            File::deleteDirectory($pasta);
            throw new RuntimeException('Essa versão não parece ser do Work Flower.');
        }

        $copia = self::copiar('antes-de-'.substr($sha, 0, 7));
        $avisos = [];
        if (is_file(base_path('composer.lock')) && is_file($raiz.'/composer.lock') && md5_file(base_path('composer.lock')) !== md5_file($raiz.'/composer.lock')) {
            $avisos[] = 'As dependências (composer.lock) mudaram: a pasta vendor/ do servidor não é atualizada por aqui.';
        }
        $n = self::aplicar($raiz);
        File::deleteDirectory($pasta);
        $avisos = array_merge($avisos, self::depois());
        self::registrar(['sha' => $sha, 'curto' => substr($sha, 0, 7), 'tipo' => 'commit', 'arquivos' => $n, 'copia' => $copia, 'por' => $quem, 'em' => now()->toIso8601String()]);

        return ['arquivos' => $n, 'copia' => $copia, 'avisos' => $avisos];
    }

    /** Volta o código para uma cópia guardada antes de uma publicação. */
    public static function restaurar(string $nome, string $quem): array
    {
        $f = self::dir('copias/'.basename($nome));
        if (! preg_match('/^[\w.-]+\.zip$/', basename($nome)) || ! is_file($f)) {
            throw new RuntimeException('Cópia não encontrada.');
        }
        @set_time_limit(300);
        $pasta = self::dir('tmp/restaurar');
        File::deleteDirectory($pasta);
        $z = new ZipArchive;
        if ($z->open($f) !== true) {
            throw new RuntimeException('A cópia está corrompida.');
        }
        $z->extractTo($pasta);
        $z->close();
        $copia = self::copiar('antes-de-restaurar');
        $n = self::aplicar($pasta);
        File::deleteDirectory($pasta);
        $avisos = self::depois();
        self::registrar(['sha' => null, 'curto' => 'cópia', 'tipo' => 'copia', 'nome' => basename($nome), 'arquivos' => $n, 'copia' => $copia, 'por' => $quem, 'em' => now()->toIso8601String()]);

        return ['arquivos' => $n, 'copia' => $copia, 'avisos' => $avisos];
    }

    /** Copia o código de $origem (pasta no formato do repositório) por cima desta instalação. */
    private static function aplicar(string $origem): int
    {
        $n = 0;
        foreach (self::PASTAS as $p) {
            if (is_dir($origem.'/'.$p)) {
                foreach (File::allFiles($origem.'/'.$p, true) as $f) {
                    $n += self::por($f->getPathname(), base_path($p.'/'.$f->getRelativePathname()));
                }
            }
        }
        foreach (self::ARQUIVOS as $a) {
            if (is_file($origem.'/'.$a)) {
                $n += self::por($origem.'/'.$a, base_path($a));
            }
        }
        if (is_dir($origem.'/public')) {
            foreach (File::allFiles($origem.'/public', true) as $f) {
                if (! in_array($f->getRelativePathname(), self::PUBLIC_FORA, true)) {
                    $n += self::por($f->getPathname(), self::publico($f->getRelativePathname()));
                }
            }
        }

        return $n;
    }

    private static function por(string $de, string $para): int
    {
        if (is_file($para) && filesize($para) === filesize($de) && md5_file($para) === md5_file($de)) {
            return 0;
        }
        File::ensureDirectoryExists(dirname($para));
        File::copy($de, $para);

        return 1;
    }

    private static function publico(string $rel): string
    {
        return rtrim((string) config('monitor.public'), '/').'/'.$rel;
    }

    /** Zip com o código atual (sem public/ binário pesado: só .js, .css, .json, .html, .webmanifest). */
    private static function copiar(string $motivo): string
    {
        File::ensureDirectoryExists(self::dir('copias'));
        $nome = now()->format('Y-m-d_His').'_'.$motivo.'.zip';
        $z = new ZipArchive;
        $z->open(self::dir('copias/'.$nome), ZipArchive::CREATE | ZipArchive::OVERWRITE);
        foreach (self::PASTAS as $p) {
            if (is_dir(base_path($p))) {
                foreach (File::allFiles(base_path($p), true) as $f) {
                    if (preg_match(self::RESTO, $f->getFilename())) {
                        continue;
                    }
                    $z->addFile($f->getPathname(), $p.'/'.$f->getRelativePathname());
                }
            }
        }
        foreach (self::ARQUIVOS as $a) {
            if (is_file(base_path($a))) {
                $z->addFile(base_path($a), $a);
            }
        }
        $pub = rtrim((string) config('monitor.public'), '/');
        if (is_dir($pub)) {
            foreach (File::allFiles($pub, true) as $f) {
                if (preg_match('/\.(js|css|json|html|webmanifest|svg|txt)$/', $f->getFilename()) && ! in_array($f->getRelativePathname(), self::PUBLIC_FORA, true)) {
                    $z->addFile($f->getPathname(), 'public/'.$f->getRelativePathname());
                }
            }
        }
        $z->close();
        // guarda só as cópias mais novas
        collect(File::glob(self::dir('copias').'/*.zip'))->sortDesc()->slice(self::COPIAS)->each(fn ($f) => @unlink($f));

        return $nome;
    }

    /** Migrações e limpeza de caches depois de trocar o código. */
    private static function depois(): array
    {
        $avisos = [];
        try {
            Artisan::call('migrate', ['--force' => true]);
            $saida = trim(Artisan::output());
            if ($saida !== '' && ! str_contains($saida, 'Nothing to migrate')) {
                $avisos[] = 'Migrações: '.mb_substr($saida, 0, 400);
            }
        } catch (\Throwable $e) {
            $avisos[] = 'As migrações falharam: '.$e->getMessage();
        }
        foreach (['view:clear', 'config:clear', 'route:clear', 'event:clear', 'cache:clear'] as $c) {
            try {
                Artisan::call($c);
            } catch (\Throwable) {
            }
        }
        \App\Support\Esquema::esquecer();
        // Eventos e telas já compilados. Rotas ficam sem cache: com o site numa subpasta, o route:cache fazia a página
        // inicial (/work-flower/) responder 405. A configuração também fica sem cache, para o .env valer na hora.
        foreach (app()->runningUnitTests() ? [] : ['event:cache', 'view:cache'] as $c) {
            try {
                Artisan::call($c);
            } catch (\Throwable $e) {
                Artisan::call(str_replace(':cache', ':clear', $c));
                $avisos[] = $c.' falhou: '.mb_substr($e->getMessage(), 0, 200);
            }
        }
        if (function_exists('opcache_reset')) {
            @opcache_reset();
        }

        return $avisos;
    }

    private static function registrar(array $v): void
    {
        File::ensureDirectoryExists(self::dir());
        file_put_contents(self::dir('atual.json'), json_encode($v, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        $h = self::historico();
        array_unshift($h, $v);
        file_put_contents(self::dir('historico.json'), json_encode(array_slice($h, 0, 50), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
    }
}
