<?php

namespace App\Plugins\Cobrancas\Models;

use App\Plugins\Cobrancas\Models\Concerns\PertenceAEmpresa;
use App\Plugins\Cobrancas\Dinheiro;
use App\Plugins\Cobrancas\PixCobranca as Pix;
use Database\Factories\CobrancaFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class Cobranca extends Model
{
    /** @use HasFactory<CobrancaFactory> */
    use HasFactory, PertenceAEmpresa;

    protected $table = 'cb_cobrancas';

    protected $fillable = [
        'cliente_id', 'assinatura_id', 'descricao', 'competencia', 'valor_centavos', 'vencimento', 'observacoes',
    ];

    protected function casts(): array
    {
        return [
            'vencimento' => 'date', 'pago_em' => 'date', 'avisou_pagamento_em' => 'datetime',
            'valor_centavos' => 'integer', 'multa_centavos' => 'integer', 'juros_centavos' => 'integer',
            'valor_pago_centavos' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Cobranca $cobranca): void {
            $cobranca->codigo ??= Str::lower(Str::random(32));
            $cobranca->txid ??= Pix::novoTxid();
        });
    }

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class);
    }

    public function assinatura(): BelongsTo
    {
        return $this->belongsTo(Assinatura::class);
    }

    public function lembretes(): HasMany
    {
        return $this->hasMany(Lembrete::class);
    }

    public function scopeAbertas(Builder $consulta): void
    {
        $consulta->where('status', 'aberta');
    }

    public function scopeAtrasadas(Builder $consulta): void
    {
        $consulta->where('status', 'aberta')->whereDate('vencimento', '<', today());
    }

    public function atrasada(?Carbon $em = null): bool
    {
        return $this->status === 'aberta' && $this->vencimento->lt(($em ?? today())->copy()->startOfDay());
    }

    public function diasDeAtraso(?Carbon $em = null): int
    {
        $data = ($em ?? today())->copy()->startOfDay();

        return $data->gt($this->vencimento) ? (int) $this->vencimento->diffInDays($data) : 0;
    }

    /**
     * Multa (percentual único) e juros (percentual ao mês, proporcional aos dias) para pagamento na data informada.
     *
     * @return array{multa: int, juros: int, dias: int}
     */
    public function encargos(?Carbon $em = null, ?Empresa $empresa = null): array
    {
        $dias = $this->diasDeAtraso($em);
        if ($dias === 0) {
            return ['multa' => 0, 'juros' => 0, 'dias' => 0];
        }
        $empresa ??= $this->empresa;

        return [
            'multa' => Dinheiro::porcentagem($this->valor_centavos, (int) $empresa->multa_bp),
            'juros' => Dinheiro::porcentagem($this->valor_centavos, (int) $empresa->juros_bp_mes, $dias, 30),
            'dias' => $dias,
        ];
    }

    public function totalAtualizado(?Carbon $em = null): int
    {
        if ($this->status === 'paga') {
            return (int) $this->valor_pago_centavos;
        }
        $encargos = $this->encargos($em);

        return $this->valor_centavos + $encargos['multa'] + $encargos['juros'];
    }

    /**
     * Pix copia e cola com o valor atualizado, na chave da empresa dona da cobrança. Null se a empresa não tem chave.
     */
    public function pixCopiaECola(): ?string
    {
        $empresa = $this->empresa;
        if (! $empresa->pixPronto() || $this->status !== 'aberta') {
            return null;
        }

        return Pix::copiaECola($this->totalAtualizado(), $this->txid, $empresa->recebedorPix());
    }

    public function urlPublica(): string
    {
        return route('cobranca.publica.cobranca', $this->codigo);
    }

    public function mensagemLembrete(string $tipo): string
    {
        $empresa = $this->empresa;

        return strtr($empresa->mensagem($tipo), [
            '{cliente}' => Str::before($this->cliente->nome, ' '),
            '{descricao}' => $this->descricao,
            '{valor}' => Dinheiro::formatar($this->totalAtualizado()),
            '{vencimento}' => $this->vencimento->format('d/m/Y'),
            '{link}' => $this->urlPublica(),
            '{empresa}' => $empresa->nome,
        ]);
    }

    /**
     * Tipo de lembrete que cabe hoje para esta cobrança, conforme a régua da empresa; null se nenhum.
     */
    public function lembreteDeHoje(Empresa $empresa): ?string
    {
        if ($this->status !== 'aberta') {
            return null;
        }
        $hoje = today();
        if ($this->vencimento->equalTo($hoje)) {
            return 'dia';
        }
        if ($this->vencimento->gt($hoje)) {
            return $hoje->diffInDays($this->vencimento) <= $empresa->lembrete_dias_antes ? 'antes' : null;
        }

        return $this->diasDeAtraso() >= $empresa->lembrete_dias_depois ? 'depois' : null;
    }
}
