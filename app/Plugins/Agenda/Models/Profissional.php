<?php

namespace App\Plugins\Agenda\Models;

use App\Plugins\Agenda\Models\Concerns\DaEmpresa;
use Illuminate\Database\Eloquent\Model;

class Profissional extends Model
{
    use DaEmpresa;

    protected $table = 'ag_profissionais';

    protected $fillable = ['nome', 'telefone', 'email', 'cor', 'ativo'];

    protected $attributes = ['ativo' => true, 'cor' => '#0f766e'];

    protected $hidden = ['convite_token', 'trava'];

    protected function casts(): array
    {
        return ['ativo' => 'boolean'];
    }

    public function servicos() { return $this->belongsToMany(Servico::class, 'ag_profissional_servico'); }
    public function horarios() { return $this->hasMany(Horario::class); }
    public function agendamentos() { return $this->hasMany(Agendamento::class); }
}
