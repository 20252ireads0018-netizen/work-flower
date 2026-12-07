<?php

namespace App\Plugins\Agenda\Models;

use App\Plugins\Agenda\Models\Concerns\DaEmpresa;
use Illuminate\Database\Eloquent\Model;

class Horario extends Model
{
    use DaEmpresa;

    protected $table = 'ag_horarios';

    public $timestamps = false;

    protected $fillable = ['profissional_id', 'dia_semana', 'inicio', 'fim'];

    public const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
}
