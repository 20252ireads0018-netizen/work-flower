<?php

namespace App\Plugins\Cobrancas\Models;

use App\Plugins\Cobrancas\Models\Concerns\PertenceAEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Lembrete extends Model
{
    protected $table = 'cb_lembretes';

    use PertenceAEmpresa;

    protected $fillable = ['cobranca_id', 'tipo', 'canal'];

    public function cobranca(): BelongsTo
    {
        return $this->belongsTo(Cobranca::class);
    }
}
