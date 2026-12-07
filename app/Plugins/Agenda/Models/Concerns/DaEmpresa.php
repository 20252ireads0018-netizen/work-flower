<?php

namespace App\Plugins\Agenda\Models\Concerns;

use App\Plugins\Agenda\Models\Empresa;
use App\Plugins\Agenda\Contexto;
use Illuminate\Database\Eloquent\Builder;
use LogicException;

/**
 * Isolamento por empresa: filtro global em toda consulta e empresa_id preenchido (e conferido) ao gravar.
 */
trait DaEmpresa
{
    public static function bootDaEmpresa(): void
    {
        static::addGlobalScope('empresa', function (Builder $q) {
            if (Contexto::livre()) {
                return;
            }
            $id = Contexto::id();
            if ($id) {
                $q->where($q->getModel()->getTable() . '.empresa_id', $id);
            } else {
                $q->whereRaw('1 = 0');
            }
        });

        static::creating(function ($m) {
            $id = Contexto::id();
            if (! Contexto::livre()) {
                if (! $id || ($m->empresa_id && (int) $m->empresa_id !== $id)) {
                    throw new LogicException('Gravação fora da empresa atual.');
                }
                $m->empresa_id = $id;
            } elseif (! $m->empresa_id) {
                throw new LogicException('empresa_id obrigatório.');
            }
        });

        static::updating(function ($m) {
            if ($m->isDirty('empresa_id')) {
                throw new LogicException('Um registro não muda de empresa.');
            }
        });
    }

    public function empresa()
    {
        return $this->belongsTo(Empresa::class);
    }
}
