<?php

namespace App\Plugins\Cobrancas\Models\Concerns;

use App\Plugins\Cobrancas\Models\Empresa;
use App\Plugins\Cobrancas\Tenant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/**
 * Filtro central por empresa. Com uma empresa em uso (Tenant), toda consulta do modelo
 * recebe "empresa_id = X" e todo registro novo nasce com o empresa_id dela.
 * Sem empresa em uso, gravar exige empresa_id explícito (comandos e seeders).
 */
trait PertenceAEmpresa
{
    public static function bootPertenceAEmpresa(): void
    {
        static::addGlobalScope('empresa', function (Builder $consulta): void {
            if (Tenant::id() !== null) {
                $consulta->where($consulta->getModel()->getTable().'.empresa_id', Tenant::id());
            }
        });

        static::creating(function ($modelo): void {
            if (Tenant::id() !== null) {
                $modelo->empresa_id = Tenant::id();
            }
            if (empty($modelo->empresa_id)) {
                throw new LogicException('Registro sem empresa: defina a empresa em uso antes de gravar.');
            }
        });

        static::updating(function ($modelo): void {
            if ($modelo->isDirty('empresa_id')) {
                throw new LogicException('Um registro não pode mudar de empresa.');
            }
        });
    }

    public function empresa(): BelongsTo
    {
        return $this->belongsTo(Empresa::class);
    }
}
