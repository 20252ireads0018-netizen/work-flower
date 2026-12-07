<?php

namespace App\Plugins\Agenda\Models;

use App\Plugins\Agenda\Models\Concerns\DaEmpresa;
use Illuminate\Database\Eloquent\Model;

class Bloqueio extends Model
{
    use DaEmpresa;

    protected $table = 'ag_bloqueios';

    protected $fillable = ['profissional_id', 'inicio', 'fim', 'motivo'];

    protected function casts(): array
    {
        return ['inicio' => 'datetime', 'fim' => 'datetime'];
    }

    public function profissional() { return $this->belongsTo(Profissional::class); }
}
