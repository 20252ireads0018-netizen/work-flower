<?php

namespace App\Plugins\Memoria;

use Illuminate\Support\Collection;

/** Trechos de livros em domínio público (resources/acervo/trechos.php). */
class Acervo
{
    private static ?Collection $cache = null;

    public const GENEROS = [
        'romance' => 'Romance', 'conto' => 'Conto', 'poesia' => 'Poesia', 'épica' => 'Épica',
        'teatro' => 'Teatro', 'filosofia' => 'Filosofia', 'ciência' => 'Ciência', 'ensaio' => 'Ensaio', 'discurso' => 'Discurso e sermão',
    ];

    /** Palavras curtas e de ligação que não servem para listas de memorização. */
    private const VAZIAS = ['aquela', 'aquele', 'aquilo', 'assim', 'ainda', 'antes', 'depois', 'entre', 'mesmo', 'mesmos', 'mesmas',
        'muito', 'muita', 'muitas', 'muitos', 'nossa', 'nosso', 'nossas', 'nossos', 'outra', 'outras', 'outro', 'outros', 'porque',
        'quando', 'qualquer', 'sobre', 'somente', 'tanto', 'tantos', 'todas', 'todos', 'havia', 'sejam', 'seria', 'estes', 'estas',
        'desta', 'deste', 'nesta', 'neste', 'aquelas', 'aqueles', 'senao', 'tinha', 'diferente', 'propriamente', 'entretanto',
        'enquanto', 'contra', 'consiste', 'fazem', 'pensa', 'acaba', 'acabou', 'naquela', 'daquela', 'disso', 'tudo', 'apenas', 'minha', 'mesma', 'primeiro', 'primeira', 'propria', 'proprio', 'varios', 'varias', 'ficaria', 'nossa', 'cada', 'nesse', 'nessa', 'daqui', 'desse', 'dessa'];

    public static function todos(): Collection
    {
        return self::$cache ??= collect(require resource_path('plugins/memoria/trechos.php'))
            ->map(function (array $t) {
                $t['palavras'] = count(Pontuacao::palavras($t['texto']));
                // tempo de leitura sugerido: ~2,2 palavras por segundo para ler e fixar, entre 12 s e 90 s
                $t['segundos'] = (int) min(90, max(12, round($t['palavras'] / 2.2)));
                $t['genero_nome'] = self::GENEROS[$t['genero']] ?? ucfirst($t['genero']);
                $t['ano_txt'] = $t['ano'] < 0 ? 'c. '.abs($t['ano']).' a.C.' : (string) $t['ano'];

                return $t;
            })
            ->keyBy('slug');
    }

    public static function achar(string $slug): ?array
    {
        return self::todos()->get($slug);
    }

    /** Banco de palavras dos próprios livros (substantivos e afins, 5 a 11 letras), com a obra de origem. */
    public static function palavras(): Collection
    {
        static $pal = null;

        return $pal ??= self::todos()->flatMap(function (array $t) {
            preg_match_all('/[\p{L}]+/u', $t['texto'], $m);

            return collect($m[0])
                ->filter(fn ($p) => mb_strlen($p) >= 5 && mb_strlen($p) <= 11 && mb_strtolower($p) === $p)
                ->reject(fn ($p) => in_array(Pontuacao::normalizar($p), self::VAZIAS, true)
                    || preg_match('/(mente|ndo|ram|vam|riam|ava|eis|iam|sse|ssem|eu|iu|am|ei|ou|ar|er|ir)$/u', $p))
                ->map(fn ($p) => ['p' => $p, 'obra' => $t['obra'], 'autor' => $t['autor']]);
        })->unique('p')->values();
    }
}
