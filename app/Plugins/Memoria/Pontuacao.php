<?php

namespace App\Plugins\Memoria;

use Illuminate\Support\Str;

/**
 * Cálculo das notas do exercício de textos.
 *
 * - literal: alinhamento LCS por palavra entre o trecho e o que a pessoa escreveu (acentos, maiúsculas e
 *   pontuação não contam; erros de digitação pequenos contam como acerto, por Levenshtein).
 * - ideias: cada trecho tem proposições; cada proposição tem grupos de palavras-chave com sinônimos
 *   ("trem|comboio"). A nota é a cobertura média das proposições.
 */
class Pontuacao
{
    public const MAX_RESPOSTA = 6000;

    public static function normalizar(string $texto): string
    {
        $t = Str::ascii(mb_strtolower($texto));
        $t = preg_replace('/[^a-z0-9]+/', ' ', $t);

        return trim(preg_replace('/\s+/', ' ', $t));
    }

    /** @return list<string> */
    public static function palavras(string $texto): array
    {
        $n = self::normalizar($texto);

        return $n === '' ? [] : explode(' ', $n);
    }

    /** Mesma palavra ou erro de digitação pequeno (só para palavras de 5 letras ou mais). */
    public static function parecidas(string $a, string $b): bool
    {
        if ($a === $b) {
            return true;
        }
        $m = max(strlen($a), strlen($b));
        if (min(strlen($a), strlen($b)) < 5) {
            return false;
        }

        return levenshtein($a, $b) <= ($m >= 9 ? 2 : 1);
    }

    /**
     * @return array{nota:int, recall:float, precisao:float, acertos:int, total:int, tokens:list<array{t:string,ok:bool}>}
     */
    public static function literal(string $original, string $resposta): array
    {
        $resposta = mb_substr($resposta, 0, self::MAX_RESPOSTA);

        // tokens de exibição (com pontuação) e o mapa palavra normalizada -> token
        $tokens = preg_split('/\s+/u', trim($original), -1, PREG_SPLIT_NO_EMPTY);
        $o = [];
        $dono = [];
        foreach ($tokens as $i => $tok) {
            foreach (self::palavras($tok) as $p) {
                $o[] = $p;
                $dono[] = $i;
            }
        }
        $r = self::palavras($resposta);
        $n = count($o);
        $m = count($r);

        $lcs = array_fill(0, $n + 1, array_fill(0, $m + 1, 0));
        for ($i = $n - 1; $i >= 0; $i--) {
            for ($j = $m - 1; $j >= 0; $j--) {
                $lcs[$i][$j] = self::parecidas($o[$i], $r[$j])
                    ? $lcs[$i + 1][$j + 1] + 1
                    : max($lcs[$i + 1][$j], $lcs[$i][$j + 1]);
            }
        }
        $hit = array_fill(0, $n, false);
        for ($i = 0, $j = 0; $i < $n && $j < $m;) {
            if (self::parecidas($o[$i], $r[$j]) && $lcs[$i][$j] === $lcs[$i + 1][$j + 1] + 1) {
                $hit[$i] = true;
                $i++;
                $j++;
            } elseif ($lcs[$i + 1][$j] >= $lcs[$i][$j + 1]) {
                $i++;
            } else {
                $j++;
            }
        }

        $acertos = $n ? $lcs[0][0] : 0;
        $recall = $n ? $acertos / $n : 0.0;
        $precisao = $m ? $acertos / $m : 0.0;
        // F-beta com beta 1,5: lembrar mais pesa mais que escrever pouco, mas encher de palavras soltas não compensa
        $b2 = 2.25;
        $f = ($recall + $precisao) > 0 ? (1 + $b2) * $precisao * $recall / ($b2 * $precisao + $recall) : 0.0;

        $porToken = array_fill(0, count($tokens), [0, 0]);
        foreach ($dono as $k => $i) {
            $porToken[$i][1]++;
            if ($hit[$k]) {
                $porToken[$i][0]++;
            }
        }
        $saida = [];
        foreach ($tokens as $i => $tok) {
            $saida[] = ['t' => $tok, 'ok' => $porToken[$i][1] > 0 && $porToken[$i][0] * 2 >= $porToken[$i][1]];
        }

        return [
            'nota' => (int) round($f * 100),
            'recall' => round($recall, 3),
            'precisao' => round($precisao, 3),
            'acertos' => $acertos,
            'total' => $n,
            'tokens' => $saida,
        ];
    }

    /** A palavra escrita casa com a chave? Aceita flexões (mesmo radical) e erros pequenos. */
    public static function casaChave(string $palavra, string $chave): bool
    {
        if ($palavra === $chave) {
            return true;
        }
        $lc = strlen($chave);
        if ($lc <= 4) {
            return false;
        }
        $k = max(4, $lc - 3);
        if (strlen($palavra) >= $k && strncmp($palavra, $chave, $k) === 0) {
            return true;
        }

        return self::parecidas($palavra, $chave);
    }

    /**
     * @param  list<array{texto:string, chaves:list<string>, peso?:float}>  $ideias
     * @return array{nota:int, ideias:list<array{texto:string, cobertura:float, faltou:list<string>}>}
     */
    public static function ideias(array $ideias, string $resposta): array
    {
        $resposta = mb_substr($resposta, 0, self::MAX_RESPOSTA);
        $frase = ' '.self::normalizar($resposta).' ';
        $pal = array_values(array_unique(self::palavras($resposta)));

        $soma = 0.0;
        $pesos = 0.0;
        $saida = [];
        foreach ($ideias as $ideia) {
            $grupos = $ideia['chaves'];
            $ok = 0;
            $faltou = [];
            foreach ($grupos as $grupo) {
                $achou = false;
                foreach (explode('|', $grupo) as $alt) {
                    $alt = self::normalizar($alt);
                    if ($alt === '') {
                        continue;
                    }
                    if (str_contains($alt, ' ')) {
                        $achou = str_contains($frase, ' '.$alt.' ');
                    } else {
                        foreach ($pal as $p) {
                            if (self::casaChave($p, $alt)) {
                                $achou = true;
                                break;
                            }
                        }
                    }
                    if ($achou) {
                        break;
                    }
                }
                if ($achou) {
                    $ok++;
                } else {
                    $faltou[] = explode('|', $grupo)[0];
                }
            }
            $cob = $grupos ? $ok / count($grupos) : 0.0;
            $peso = (float) ($ideia['peso'] ?? 1);
            $soma += $peso * $cob;
            $pesos += $peso;
            $saida[] = ['texto' => $ideia['texto'], 'cobertura' => round($cob, 2), 'faltou' => $faltou];
        }

        return ['nota' => $pesos > 0 ? (int) round(100 * $soma / $pesos) : 0, 'ideias' => $saida];
    }

    /** Pontos de uma tentativa de texto: nota, modo (curto, distração, revisão) e tamanho do trecho. */
    public static function pontosTexto(int $nota, string $modo, int $palavras): int
    {
        $mult = ['curto' => 1.0, 'distracao' => 1.5, 'revisao' => 2.0][$modo] ?? 1.0;
        $tam = min(2.5, max(0.5, $palavras / 40));

        return (int) round($nota / 10 * $mult * $tam);
    }

    public static function pontosCoringa(int $nota, float $peso = 1.0): int
    {
        return (int) round(max(0, min(100, $nota)) / 10 * $peso);
    }

    public static function nivel(int $pontos): int
    {
        return (int) floor(sqrt(max(0, $pontos) / 40)) + 1;
    }

    /** Pontos que faltam para o próximo nível e o progresso (0–1) dentro do nível atual. */
    public static function progressoNivel(int $pontos): array
    {
        $n = self::nivel($pontos);
        $ini = 40 * ($n - 1) ** 2;
        $fim = 40 * $n ** 2;

        return ['nivel' => $n, 'faltam' => $fim - $pontos, 'fracao' => ($pontos - $ini) / max(1, $fim - $ini)];
    }
}
