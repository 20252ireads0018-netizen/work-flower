<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CodigoAtivacao extends Model
{
    protected $table = 'codigos_ativacao';

    protected $fillable = ['codigo', 'plano_slug', 'lote', 'nota', 'user_id', 'usado_em', 'entregue_em'];

    protected $casts = ['usado_em' => 'datetime', 'entregue_em' => 'datetime'];

    /** Sem letras e números que se confundem (0/O, 1/I/L). */
    public const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    /** WF-XXXX-XXXX-XXXX: 12 caracteres sorteados (31^12, sem como adivinhar). */
    public static function novoCodigo(): string
    {
        $c = '';
        for ($i = 0; $i < 12; $i++) {
            $c .= self::ALFABETO[random_int(0, strlen(self::ALFABETO) - 1)];
        }

        return 'WF-'.substr($c, 0, 4).'-'.substr($c, 4, 4).'-'.substr($c, 8, 4);
    }

    /** Aceita com ou sem traços, minúsculas e espaços; devolve no formato guardado (ou null se não tem cara de código). */
    public static function normalizar(?string $digitado): ?string
    {
        $s = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $digitado));
        if (str_starts_with($s, 'WF')) {
            $s = substr($s, 2);
        }
        if (strlen($s) !== 12) {
            return null;
        }

        return 'WF-'.substr($s, 0, 4).'-'.substr($s, 4, 4).'-'.substr($s, 8, 4);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
