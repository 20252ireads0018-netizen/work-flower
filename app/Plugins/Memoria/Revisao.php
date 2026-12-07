<?php

namespace App\Plugins\Memoria;

use Carbon\Carbon;

/** Revisão espaçada de um trecho (mesmos campos do model Revisao do site antigo). */
class Revisao
{
    public string $trecho;
    public int $repeticoes;
    public float $facilidade;
    public int $intervalo_min;
    public Carbon $proxima_em;
    public int $ultima_nota;
    public ?Carbon $ultima_em;

    public function __construct(string $trecho, array $d)
    {
        $this->trecho = $trecho;
        $this->repeticoes = (int) ($d['repeticoes'] ?? 0);
        $this->facilidade = (float) ($d['facilidade'] ?? 2.5);
        $this->intervalo_min = (int) ($d['intervalo_min'] ?? 0);
        $this->proxima_em = Carbon::parse($d['proxima_em'] ?? now());
        $this->ultima_nota = (int) ($d['ultima_nota'] ?? 0);
        $this->ultima_em = isset($d['ultima_em']) ? Carbon::parse($d['ultima_em']) : null;
    }

    public function vencida(): bool
    {
        return $this->proxima_em->lessThanOrEqualTo(now());
    }

    public function caixa(): int
    {
        return min(5, $this->repeticoes + 1);
    }
}
