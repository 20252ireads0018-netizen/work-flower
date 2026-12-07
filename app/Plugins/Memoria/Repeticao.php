<?php

namespace App\Plugins\Memoria;

use Carbon\CarbonInterface;

/**
 * Repetição espaçada no estilo SM-2 (Wozniak, 1987), com degraus curtos no começo para o trecho voltar
 * depois de horas e depois de dias (curva do esquecimento de Ebbinghaus, 1885).
 *
 * Degraus depois de acertos seguidos: 8 h, 1 dia, 6 dias e então intervalo anterior × facilidade.
 * Nota abaixo de 60 volta o trecho para o começo, com nova revisão em 4 h.
 */
class Repeticao
{
    public const FALHA_MIN = 240;

    public const DEGRAUS = [1 => 480, 2 => 1440, 3 => 8640];

    /** Nota 0–100 para a qualidade 0–5 do SM-2. */
    public static function qualidade(int $nota): int
    {
        return match (true) {
            $nota >= 90 => 5,
            $nota >= 75 => 4,
            $nota >= 60 => 3,
            $nota >= 40 => 2,
            $nota >= 20 => 1,
            default => 0,
        };
    }

    /**
     * @return array{repeticoes:int, facilidade:float, intervalo_min:int, proxima_em:CarbonInterface, caixa:int}
     */
    public static function proxima(int $repeticoes, float $facilidade, int $intervaloMin, int $nota, CarbonInterface $agora): array
    {
        $q = self::qualidade($nota);
        $facilidade = max(1.3, $facilidade + (0.1 - (5 - $q) * (0.08 + (5 - $q) * 0.02)));

        if ($q < 3) {
            $repeticoes = 0;
            $intervaloMin = self::FALHA_MIN;
        } else {
            $repeticoes++;
            $intervaloMin = self::DEGRAUS[$repeticoes] ?? (int) round($intervaloMin * $facilidade);
        }

        return [
            'repeticoes' => $repeticoes,
            'facilidade' => round($facilidade, 2),
            'intervalo_min' => $intervaloMin,
            'proxima_em' => $agora->copy()->addMinutes($intervaloMin),
            'caixa' => min(5, $repeticoes + 1),
        ];
    }

    public static function descreverIntervalo(int $min): string
    {
        if ($min < 60) {
            return $min.' min';
        }
        if ($min < 1440) {
            $h = (int) round($min / 60);

            return $h.' '.($h === 1 ? 'hora' : 'horas');
        }
        $d = (int) round($min / 1440);

        return $d.' '.($d === 1 ? 'dia' : 'dias');
    }
}
