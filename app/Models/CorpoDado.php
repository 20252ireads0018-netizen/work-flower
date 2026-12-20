<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CorpoDado extends Model
{
    protected $table = 'corpo_dados';

    protected $fillable = ['user_id', 'chave', 'valor'];

    protected static function booted(): void
    {
        // PreferenciasController::de guarda a leitura na requisição; gravar ou apagar as preferências a esquece
        $esquecer = function (self $d) {
            if ($d->chave === \App\Http\Controllers\PreferenciasController::CHAVE) {
                request()->attributes->remove('wf.prefs.'.$d->user_id);
            }
        };
        static::saved($esquecer);
        static::deleted($esquecer);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}