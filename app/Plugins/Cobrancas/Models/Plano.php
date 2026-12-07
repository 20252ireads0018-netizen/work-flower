<?php

namespace App\Plugins\Cobrancas\Models;

use App\Plugins\Cobrancas\Models\Concerns\PertenceAEmpresa;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Plano extends Model
{
    protected $table = 'cb_planos';

    use PertenceAEmpresa;

    protected $fillable = ['nome', 'valor_centavos', 'periodicidade', 'ativo'];

    protected function casts(): array
    {
        return ['ativo' => 'boolean', 'valor_centavos' => 'integer', 'periodicidade' => 'integer'];
    }

    public function assinaturas(): HasMany
    {
        return $this->hasMany(Assinatura::class);
    }
}
