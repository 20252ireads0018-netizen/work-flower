<?php

namespace App\Plugins\Cobrancas\Models;

use App\Plugins\Cobrancas\Models\Concerns\PertenceAEmpresa;
use Database\Factories\ClienteFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Cliente extends Model
{
    protected $table = 'cb_clientes';

    /** @use HasFactory<ClienteFactory> */
    use HasFactory, PertenceAEmpresa;

    protected $fillable = ['nome', 'documento', 'email', 'telefone', 'ativo', 'extras', 'observacoes'];

    protected function casts(): array
    {
        return ['ativo' => 'boolean', 'extras' => 'array'];
    }

    public function assinaturas(): HasMany
    {
        return $this->hasMany(Assinatura::class);
    }

    public function cobrancas(): HasMany
    {
        return $this->hasMany(Cobranca::class);
    }
}
