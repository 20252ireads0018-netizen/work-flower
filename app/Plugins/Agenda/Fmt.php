<?php

namespace App\Plugins\Agenda;

use Illuminate\Support\Carbon;

class Fmt
{
    public static function brl(?int $centavos): string
    {
        return 'R$ ' . number_format(((int) $centavos) / 100, 2, ',', '.');
    }

    /** "1.234,50" ou "1234.5" -> 123450 */
    public static function centavos(?string $texto): int
    {
        $t = preg_replace('/[^\d,.]/', '', (string) $texto);
        if ($t === '') {
            return 0;
        }
        if (str_contains($t, ',')) {
            $t = str_replace(',', '.', str_replace('.', '', $t));
        }

        return (int) round(((float) $t) * 100);
    }

    public static function digitos(?string $s): string
    {
        return preg_replace('/\D/', '', (string) $s);
    }

    public static function telefone(?string $s): string
    {
        $d = self::digitos($s);
        if (strlen($d) === 11) {
            return sprintf('(%s) %s-%s', substr($d, 0, 2), substr($d, 2, 5), substr($d, 7));
        }
        if (strlen($d) === 10) {
            return sprintf('(%s) %s-%s', substr($d, 0, 2), substr($d, 2, 4), substr($d, 6));
        }

        return (string) $s;
    }

    public static function whatsapp(?string $telefone, string $mensagem = ''): string
    {
        $d = self::digitos($telefone);
        if (strlen($d) <= 11) {
            $d = '55' . $d;
        }

        return 'https://wa.me/' . $d . ($mensagem !== '' ? '?text=' . rawurlencode($mensagem) : '');
    }

    /** "terça, 12/11 às 14:30" */
    public static function diaHora(Carbon $d): string
    {
        return $d->translatedFormat('l, d/m') . ' às ' . $d->format('H:i');
    }

    public static function dia(Carbon $d): string
    {
        return $d->translatedFormat('l, d \d\e F');
    }
}
