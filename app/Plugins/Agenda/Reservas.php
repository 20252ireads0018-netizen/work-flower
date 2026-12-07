<?php

namespace App\Plugins\Agenda;

use App\Plugins\Agenda\Mail\AvisoLimite;
use App\Plugins\Agenda\Models\Agendamento;
use App\Plugins\Agenda\Models\Cliente;
use App\Plugins\Agenda\Models\Empresa;
use App\Plugins\Agenda\Models\Profissional;
use App\Plugins\Agenda\Models\Servico;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/**
 * Único lugar que cria ou move atendimentos. Sem horário duplicado:
 *  1. tudo roda numa transação que começa com uma escrita (contador "trava" da empresa e do profissional):
 *     no SQLite isso pega a trava de escrita do banco, em outros bancos trava as linhas;
 *  2. com a trava na mão, confere de novo se o horário está livre e só então grava;
 *  3. o banco ainda tem um índice único (profissional, início) para atendimentos ativos.
 */
class Reservas
{
    /**
     * @param  Profissional[]  $candidatos  profissionais aceitos, em ordem de preferência (um só, ou vários em "qualquer profissional")
     * @param  array{nome:string,telefone:string,email?:?string}  $cliente
     * @param  bool  $conferirGrade  true na reserva pública (expediente, antecedência, janela); false no painel (só conflito)
     */
    public static function criar(Empresa $empresa, Servico $servico, array $candidatos, Carbon $inicio, array $cliente,
        string $origem = 'online', bool $conferirGrade = true, ?string $observacoes = null): Agendamento
    {
        $inicio = $inicio->copy()->seconds(0);

        try {
            return DB::transaction(function () use ($empresa, $servico, $candidatos, $inicio, $cliente, $origem, $conferirGrade, $observacoes) {
                self::travarEmpresa($empresa->id);
                $empresa = Empresa::whereKey($empresa->id)->firstOrFail();
                if ($motivo = $empresa->motivoBloqueio($inicio)) {
                    throw new ReservaRecusada($motivo, "limite");
                }

                $p = null;
                foreach ($candidatos as $candidato) {
                    self::travar($candidato);
                    if (self::livre($empresa, $servico, $candidato, $inicio, $conferirGrade)) {
                        $p = $candidato;
                        break;
                    }
                }
                if (! $p) {
                    throw new ReservaRecusada('Esse horário acabou de ser ocupado. Escolha outro horário.');
                }

                $fone = Fmt::digitos($cliente['telefone']);
                $c = Cliente::where('empresa_id', $empresa->id)->where('telefone', $fone)->first();
                if (! $c) {
                    $c = new Cliente(['nome' => $cliente['nome'], 'telefone' => $fone]);
                    $c->empresa_id = $empresa->id;
                }
                if (! empty($cliente['email'])) {
                    $c->email = $cliente['email'];
                }
                $c->save();

                $a = new Agendamento([
                    'profissional_id' => $p->id,
                    'servico_id' => $servico->id,
                    'cliente_id' => $c->id,
                    'inicio' => $inicio,
                    'fim' => $inicio->copy()->addMinutes($servico->duracao_min),
                    'status' => 'marcado',
                    'preco_centavos' => $servico->preco_centavos,
                    'origem' => $origem,
                    'observacoes' => $observacoes,
                ]);
                $a->empresa_id = $empresa->id;
                $a->codigo = Str::random(32);
                $a->save();

                return $a;
            });
        } catch (UniqueConstraintViolationException) {
            throw new ReservaRecusada('Esse horário acabou de ser ocupado. Escolha outro horário.');
        } catch (ReservaRecusada $e) {
            if ($e->motivo === 'limite') {
                self::avisarDono($empresa->fresh(), $e->getMessage());
            }
            throw $e;
        }
    }

    /** Move um atendimento (remarcação pelo cliente ou pelo painel), com a mesma trava. */
    public static function mover(Agendamento $a, Profissional $p, Carbon $inicio, bool $conferirGrade = true, ?Servico $servico = null): Agendamento
    {
        $inicio = $inicio->copy()->seconds(0);
        $servico ??= $a->servico;

        try {
            return DB::transaction(function () use ($a, $p, $inicio, $conferirGrade, $servico) {
                self::travarEmpresa($a->empresa_id);
                self::travar($p);
                $a->refresh();
                if ($a->status === 'cancelado') {
                    throw new ReservaRecusada('Este atendimento foi cancelado.', 'cancelado');
                }
                if (! self::livre($a->empresa, $servico, $p, $inicio, $conferirGrade, $a->id)) {
                    throw new ReservaRecusada('Esse horário não está livre. Escolha outro horário.');
                }
                $a->fill([
                    'profissional_id' => $p->id,
                    'servico_id' => $servico->id,
                    'preco_centavos' => $servico->id === $a->servico_id ? $a->preco_centavos : $servico->preco_centavos,
                    'inicio' => $inicio,
                    'fim' => $inicio->copy()->addMinutes($servico->duracao_min),
                    'lembrete_em' => null,
                ])->save();

                return $a;
            });
        } catch (UniqueConstraintViolationException) {
            throw new ReservaRecusada('Esse horário não está livre. Escolha outro horário.');
        }
    }

    /**
     * Primeiro comando da transação, e é uma escrita: no SQLite isso pega a trava de escrita do banco já de saída
     * (quem chegar depois espera o busy_timeout em vez de ler dados velhos); em MySQL/PostgreSQL trava a linha da empresa.
     */
    private static function travarEmpresa(int $id): void
    {
        DB::table('ag_empresas')->where('id', $id)->increment('trava');
    }

    private static function travar(Profissional $p): void
    {
        DB::table('ag_profissionais')->where('id', $p->id)->increment('trava');
    }

    private static function livre(Empresa $empresa, Servico $servico, Profissional $p, Carbon $inicio, bool $conferirGrade, ?int $ignorar = null): bool
    {
        if ($conferirGrade) {
            return in_array($inicio->format('H:i'), Disponibilidade::horarios($empresa, $servico, $p, $inicio, $ignorar), true);
        }
        $fim = $inicio->copy()->addMinutes($servico->duracao_min);

        return ! Agendamento::where('profissional_id', $p->id)->where('status', '!=', 'cancelado')
            ->where('inicio', '<', $fim)->where('fim', '>', $inicio)
            ->when($ignorar, fn ($q) => $q->where('id', '!=', $ignorar))->exists();
    }

    /** Avisa o dono por e-mail (uma vez por mês) quando uma reserva é recusada por limite ou plano vencido. */
    private static function avisarDono(Empresa $empresa, string $motivo): void
    {
        $mes = now()->format('Y-m');
        if ($empresa->aviso_limite_mes === $mes) {
            return;
        }
        Empresa::whereKey($empresa->id)->update(['aviso_limite_mes' => $mes]);

        if (! Correio::configurado()) {
            return;
        }
        $donos = array_filter([\App\Models\User::whereKey($empresa->user_id)->value('email')]);
        try {
            Mail::to($donos)->send(new AvisoLimite($empresa, $motivo));
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
