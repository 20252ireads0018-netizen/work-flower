<?php

namespace App\Plugins\Cobrancas;

/**
 * Valores sempre em centavos (inteiros). Aqui ficam a leitura do que a pessoa digita e a formatação.
 */
class Dinheiro
{
    /**
     * Converte "1.234,56", "1234.56", "R$ 50" em centavos. Devolve null se não for um valor válido.
     */
    public static function paraCentavos(mixed $texto): ?int
    {
        $limpo = preg_replace('/[^\d,.]/', '', (string) $texto);
        if ($limpo === '' || $limpo === null) {
            return null;
        }
        if (str_contains($limpo, ',')) {
            $limpo = str_replace('.', '', $limpo);
            $limpo = str_replace(',', '.', $limpo);
        } elseif (substr_count($limpo, '.') > 1 || preg_match('/\.\d{3}$/', $limpo)) {
            $limpo = str_replace('.', '', $limpo);
        }
        if (! preg_match('/^\d{1,10}(\.\d{1,2})?$/', $limpo)) {
            return null;
        }
        [$inteiro, $fracao] = array_pad(explode('.', $limpo), 2, '0');

        return ((int) $inteiro) * 100 + (int) str_pad($fracao, 2, '0');
    }

    public static function formatar(?int $centavos): string
    {
        return 'R$ '.self::numero($centavos);
    }

    public static function numero(?int $centavos): string
    {
        return number_format(((int) $centavos) / 100, 2, ',', '.');
    }

    /**
     * Percentual em pontos-base (200) a partir do que a pessoa digita ("2", "2,5").
     */
    public static function paraPontosBase(mixed $texto): ?int
    {
        $centesimos = self::paraCentavos($texto);

        return $centesimos === null || $centesimos > 100000 ? null : $centesimos;
    }

    public static function percentual(int $pontosBase): string
    {
        return rtrim(rtrim(number_format($pontosBase / 100, 2, ',', ''), '0'), ',');
    }

    /**
     * Aplica um percentual em pontos-base com arredondamento ao centavo, sem ponto flutuante.
     */
    public static function porcentagem(int $centavos, int $pontosBase, int $numerador = 1, int $denominador = 1): int
    {
        return intdiv($centavos * $pontosBase * $numerador + intdiv(10000 * $denominador, 2), 10000 * $denominador);
    }
}
