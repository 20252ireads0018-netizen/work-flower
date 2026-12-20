<?php

namespace App\Support;

use Illuminate\Support\Facades\Schema;

/**
 * Schema::hasTable/hasColumn com memória em arquivo. No MySQL da hospedagem cada pergunta ao information_schema
 * custa dezenas de ms e várias telas perguntavam a cada requisição. Só o "sim" é guardado (tabela/coluna não
 * some depois de criada); o "não" volta a ser conferido. O arquivo é apagado a cada publicação (Versoes::depois).
 */
class Esquema
{
    private static ?array $memoria = null;

    /** Só o teste do próprio Esquema liga a memória nos testes. */
    public static bool $nosTestes = false;

    public static function arquivo(): string
    {
        return storage_path('framework/cache/esquema.php');
    }

    public static function temTabela(string $tabela): bool
    {
        return self::conferir('t:'.$tabela, fn () => Schema::hasTable($tabela));
    }

    public static function temColuna(string $tabela, string $coluna): bool
    {
        return self::conferir('c:'.$tabela.'.'.$coluna, fn () => Schema::hasColumn($tabela, $coluna));
    }

    public static function esquecer(): void
    {
        self::$memoria = [];
        @unlink(self::arquivo());
    }

    private static function conferir(string $chave, callable $perguntar): bool
    {
        if (app()->runningUnitTests() && ! self::$nosTestes) {
            return (bool) $perguntar(); // os testes apagam tabelas de propósito
        }
        if (self::$memoria === null) {
            $lido = is_file(self::arquivo()) ? @include self::arquivo() : null;
            self::$memoria = is_array($lido) ? $lido : [];
        }
        if (! empty(self::$memoria[$chave])) {
            return true;
        }
        if (! $perguntar()) {
            return false;
        }
        self::$memoria[$chave] = true;
        $tmp = self::arquivo().'.'.getmypid();
        if (@file_put_contents($tmp, '<?php return '.var_export(self::$memoria, true).';') !== false) {
            @rename($tmp, self::arquivo());
        }

        return true;
    }
}
