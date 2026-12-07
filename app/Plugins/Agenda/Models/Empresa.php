<?php

namespace App\Plugins\Agenda\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class Empresa extends Model
{
    protected $table = 'ag_empresas';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['teste_ate' => 'date', 'plano_ate' => 'datetime', 'bloqueada' => 'boolean'];
    }

    public function dono() { return $this->belongsTo(\App\Models\User::class, 'user_id'); }
    public function profissionais() { return $this->hasMany(Profissional::class); }
    public function servicos() { return $this->hasMany(Servico::class); }
    public function agendamentos() { return $this->hasMany(Agendamento::class); }

    public static function slugLivre(string $nome): string
    {
        $base = Str::slug($nome) ?: 'empresa';
        $base = substr($base, 0, 60);
        $slug = $base;
        for ($i = 2; static::where('slug', $slug)->exists(); $i++) {
            $slug = "$base-$i";
        }

        return $slug;
    }

    /* ================= Plano =================
       No Work Flower a Agenda é um plugin: sem plano próprio nem limites (o plano do Work Flower decide se o plugin abre). */

    public function situacao(): string
    {
        return 'ativo';
    }

    public function planoInfo(): array
    {
        return ['nome' => 'Work Flower', 'profissionais' => null, 'agendamentos' => null];
    }

    public function venceEm(): ?Carbon
    {
        return null;
    }

    public function limiteProfissionais(): ?int
    {
        return null;
    }

    public function limiteAgendamentos(): ?int
    {
        return null;
    }

    /** Atendimentos não cancelados com data dentro do mês informado. */
    public function agendamentosNoMes(Carbon $mes): int
    {
        return Agendamento::withoutGlobalScope('empresa')->where('empresa_id', $this->id)
            ->where('status', '!=', 'cancelado')
            ->whereBetween('inicio', [$mes->copy()->startOfMonth(), $mes->copy()->endOfMonth()])
            ->count();
    }

    public function profissionaisAtivos(): int
    {
        return Profissional::withoutGlobalScope('empresa')->where('empresa_id', $this->id)->where('ativo', true)->count();
    }

    public function podeAdicionarProfissional(): bool
    {
        $lim = $this->limiteProfissionais();

        return $lim === null || $this->profissionaisAtivos() < $lim;
    }

    /** Motivo (para o dono) de a empresa não poder receber uma reserva naquele mês; null se pode. */
    public function motivoBloqueio(Carbon $quando): ?string
    {
        if ($this->bloqueada) {
            return 'A conta desta empresa está suspensa. Fale com o suporte.';
        }
        if ($this->situacao() === 'expirado') {
            return $this->plano === 'teste'
                ? 'O teste grátis terminou. Escolha um plano para voltar a receber agendamentos.'
                : 'O plano venceu. Renove para voltar a receber agendamentos.';
        }
        $lim = $this->limiteAgendamentos();
        if ($lim !== null && $this->agendamentosNoMes($quando) >= $lim) {
            return 'O limite de ' . $lim . ' agendamentos em ' . $quando->translatedFormat('F') . ' do plano ' . $this->planoInfo()['nome'] . ' foi atingido.';
        }

        return null;
    }

    public function urlPublica(): string
    {
        return route('agendar.inicio', $this->slug);
    }
}
