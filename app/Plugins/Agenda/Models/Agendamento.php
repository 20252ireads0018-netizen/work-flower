<?php

namespace App\Plugins\Agenda\Models;

use App\Plugins\Agenda\Models\Concerns\DaEmpresa;
use App\Plugins\Agenda\Fmt;
use Illuminate\Database\Eloquent\Model;

class Agendamento extends Model
{
    use DaEmpresa;

    protected $table = 'ag_agendamentos';

    protected $guarded = ['id', 'empresa_id', 'codigo'];

    public const STATUS = [
        'marcado' => 'Marcado',
        'compareceu' => 'Compareceu',
        'faltou' => 'Faltou',
        'cancelado' => 'Cancelado',
    ];

    protected function casts(): array
    {
        return [
            'inicio' => 'datetime', 'fim' => 'datetime', 'pago_em' => 'datetime', 'lembrete_em' => 'datetime',
            'pago' => 'boolean', 'preco_centavos' => 'integer', 'valor_pago_centavos' => 'integer',
        ];
    }

    public function profissional() { return $this->belongsTo(Profissional::class); }
    public function servico() { return $this->belongsTo(Servico::class); }
    public function cliente() { return $this->belongsTo(Cliente::class); }

    public function statusTexto(): string
    {
        return self::STATUS[$this->status] ?? $this->status;
    }

    public function urlPublica(): string
    {
        return route('e.reserva', [$this->empresa->slug, $this->codigo]);
    }

    /** O cliente ainda pode remarcar ou cancelar pelo link (respeita a antecedência mínima da empresa). */
    public function clientePodeAlterar(): bool
    {
        return $this->status === 'marcado'
            && now()->addMinutes($this->empresa->antecedencia_min)->lte($this->inicio);
    }

    /** Texto do lembrete e link wa.me pronto para abrir a conversa com o cliente. */
    public function mensagemLembrete(): string
    {
        return 'Olá, ' . explode(' ', trim($this->cliente->nome))[0] . '! Lembrete do seu horário em ' . $this->empresa->nome . ': '
            . $this->servico->nome . ' com ' . $this->profissional->nome . ', ' . Fmt::diaHora($this->inicio) . '. '
            . 'Para remarcar ou cancelar: ' . $this->urlPublica();
    }

    public function linkWhatsapp(): string
    {
        return Fmt::whatsapp($this->cliente->telefone, $this->mensagemLembrete());
    }
}
