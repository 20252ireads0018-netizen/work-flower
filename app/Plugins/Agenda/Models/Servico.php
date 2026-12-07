<?php

namespace App\Plugins\Agenda\Models;

use App\Plugins\Agenda\Models\Concerns\DaEmpresa;
use Illuminate\Database\Eloquent\Model;

class Servico extends Model
{
    use DaEmpresa;

    protected $table = 'ag_servicos';

    protected $fillable = ['nome', 'descricao', 'duracao_min', 'preco_centavos', 'ativo'];

    protected $attributes = ['ativo' => true, 'preco_centavos' => 0];

    protected function casts(): array
    {
        return ['ativo' => 'boolean', 'duracao_min' => 'integer', 'preco_centavos' => 'integer'];
    }

    public function profissionais() { return $this->belongsToMany(Profissional::class, 'ag_profissional_servico'); }

    public function duracaoTexto(): string
    {
        $h = intdiv($this->duracao_min, 60);
        $m = $this->duracao_min % 60;

        return trim(($h ? $h . ' h ' : '') . ($m ? $m . ' min' : ''));
    }
}
