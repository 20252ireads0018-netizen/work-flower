<?php

namespace App\Plugins\Agenda;

use App\Plugins\Agenda\Models\Agendamento;
use App\Plugins\Agenda\Models\Bloqueio;
use App\Plugins\Agenda\Models\Empresa;
use App\Plugins\Agenda\Models\Horario;
use App\Plugins\Agenda\Models\Profissional;
use App\Plugins\Agenda\Models\Servico;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Cálculo dos horários livres. Tudo em horário de Brasília (fuso da aplicação).
 */
class Disponibilidade
{
    /** Profissionais ativos que atendem o serviço. */
    public static function profissionaisDe(Servico $servico): Collection
    {
        return $servico->profissionais()->where('ativo', true)->orderBy('nome')->get();
    }

    /** Intervalos de trabalho do profissional no dia, em minutos desde 00:00: [[540, 720], [780, 1080]]. */
    public static function expediente(Profissional $p, Carbon $dia): array
    {
        $proprio = Horario::where('profissional_id', $p->id)->exists();
        $q = Horario::where('empresa_id', $p->empresa_id)->where('dia_semana', $dia->dayOfWeek);
        $proprio ? $q->where('profissional_id', $p->id) : $q->whereNull('profissional_id');

        return $q->orderBy('inicio')->get()
            ->map(fn ($h) => [self::min($h->inicio), self::min($h->fim)])
            ->filter(fn ($i) => $i[1] > $i[0])->values()->all();
    }

    /** Períodos ocupados do profissional no dia (atendimentos ativos e bloqueios), em minutos. */
    public static function ocupado(Profissional $p, Carbon $dia, ?int $ignorarAgendamento = null): array
    {
        $ini = $dia->copy()->startOfDay();
        $fim = $dia->copy()->endOfDay();
        $ocupado = [];

        $ags = Agendamento::where('profissional_id', $p->id)->where('status', '!=', 'cancelado')
            ->where('inicio', '<', $fim)->where('fim', '>', $ini)
            ->when($ignorarAgendamento, fn ($q) => $q->where('id', '!=', $ignorarAgendamento))
            ->get(['inicio', 'fim']);
        $bloqs = Bloqueio::where('empresa_id', $p->empresa_id)->where(fn ($q) => $q->whereNull('profissional_id')->orWhere('profissional_id', $p->id))
            ->where('inicio', '<', $fim)->where('fim', '>', $ini)->get(['inicio', 'fim']);

        foreach ($ags->concat($bloqs) as $o) {
            $a = $o->inicio->lt($ini) ? 0 : $o->inicio->hour * 60 + $o->inicio->minute;
            $b = $o->fim->gt($fim) ? 1440 : $o->fim->hour * 60 + $o->fim->minute;
            $ocupado[] = [$a, $b];
        }

        return $ocupado;
    }

    /**
     * Horários livres ("09:00", "09:30"...) de um profissional para um serviço num dia.
     * Respeita expediente, duração do serviço, atendimentos, bloqueios, antecedência mínima e janela de reserva.
     */
    public static function horarios(Empresa $empresa, Servico $servico, Profissional $p, Carbon $dia, ?int $ignorarAgendamento = null): array
    {
        $dia = $dia->copy()->startOfDay();
        $hoje = today();
        if ($dia->lt($hoje) || $dia->gt($hoje->copy()->addDays($empresa->janela_dias))) {
            return [];
        }
        if (! $p->ativo || ! $servico->ativo || ! $p->servicos()->whereKey($servico->id)->exists()) {
            return [];
        }

        $expediente = self::expediente($p, $dia);
        if (! $expediente) {
            return [];
        }
        $ocupado = self::ocupado($p, $dia, $ignorarAgendamento);
        $minimo = now()->addMinutes($empresa->antecedencia_min);
        $passo = max(5, (int) $empresa->intervalo_min);
        $dur = (int) $servico->duracao_min;

        $livres = [];
        foreach ($expediente as [$ini, $fim]) {
            for ($t = $ini; $t + $dur <= $fim; $t += $passo) {
                if ($dia->copy()->addMinutes($t)->lt($minimo)) {
                    continue;
                }
                foreach ($ocupado as [$a, $b]) {
                    if ($t < $b && $t + $dur > $a) {
                        continue 2;
                    }
                }
                $livres[] = sprintf('%02d:%02d', intdiv($t, 60), $t % 60);
            }
        }

        return array_values(array_unique($livres));
    }

    /** Horários livres somando todos os profissionais informados (opção "qualquer profissional"). */
    public static function horariosDeQualquer(Empresa $empresa, Servico $servico, iterable $profissionais, Carbon $dia, ?int $ignorarAgendamento = null): array
    {
        $todos = [];
        foreach ($profissionais as $p) {
            $todos = array_merge($todos, self::horarios($empresa, $servico, $p, $dia, $ignorarAgendamento));
        }
        $todos = array_values(array_unique($todos));
        sort($todos);

        return $todos;
    }

    public static function min(string $hhmm): int
    {
        [$h, $m] = array_map('intval', explode(':', $hhmm) + [0, 0]);

        return $h * 60 + $m;
    }
}
