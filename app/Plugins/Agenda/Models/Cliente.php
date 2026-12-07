<?php

namespace App\Plugins\Agenda\Models;

use App\Plugins\Agenda\Models\Concerns\DaEmpresa;
use App\Plugins\Agenda\Fmt;
use Illuminate\Database\Eloquent\Model;

class Cliente extends Model
{
    use DaEmpresa;

    protected $table = 'ag_clientes';

    protected $fillable = ['nome', 'telefone', 'email', 'observacoes'];

    public function agendamentos() { return $this->hasMany(Agendamento::class); }

    public function telefoneFormatado(): string
    {
        return Fmt::telefone($this->telefone);
    }
}
