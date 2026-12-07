<?php

namespace App\Plugins\Cobrancas\Models;

use App\Plugins\Cobrancas\Models\Concerns\PertenceAEmpresa;
use Database\Factories\AssinaturaFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class Assinatura extends Model
{
    protected $table = 'cb_assinaturas';

    /** @use HasFactory<AssinaturaFactory> */
    use HasFactory, PertenceAEmpresa;

    protected $fillable = [
        'cliente_id', 'plano_id', 'descricao', 'valor_centavos', 'periodicidade', 'dia_vencimento',
        'inicio', 'fim', 'status', 'reajuste_bp', 'proximo_reajuste',
    ];

    protected function casts(): array
    {
        return [
            'inicio' => 'date', 'fim' => 'date', 'proximo_reajuste' => 'date',
            'valor_centavos' => 'integer', 'periodicidade' => 'integer', 'dia_vencimento' => 'integer',
            'reajuste_bp' => 'integer',
        ];
    }

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class);
    }

    public function plano(): BelongsTo
    {
        return $this->belongsTo(Plano::class);
    }

    public function cobrancas(): HasMany
    {
        return $this->hasMany(Cobranca::class);
    }

    /**
     * Vencimentos das parcelas desde o início até a data limite (respeita a data de fim).
     * O dia de vencimento é ajustado ao último dia em meses mais curtos.
     *
     * @return list<Carbon>
     */
    public function vencimentosAte(Carbon $limite): array
    {
        $inicio = $this->inicio->copy()->startOfDay();
        $mes = $inicio->copy()->startOfMonth();
        if ($this->vencimentoNoMes($mes)->lt($inicio)) {
            $mes->addMonth();
        }

        $vencimentos = [];
        for ($parcela = 0; $parcela < 600; $parcela++) {
            $vencimento = $this->vencimentoNoMes($mes->copy()->addMonths($parcela * max(1, $this->periodicidade)));
            if ($vencimento->gt($limite) || ($this->fim && $vencimento->gt($this->fim))) {
                break;
            }
            $vencimentos[] = $vencimento;
        }

        return $vencimentos;
    }

    private function vencimentoNoMes(Carbon $mes): Carbon
    {
        return $mes->copy()->startOfMonth()->day(min($this->dia_vencimento, $mes->daysInMonth));
    }
}
