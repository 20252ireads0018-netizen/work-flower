<?php

namespace App\Plugins\Memoria;

use App\Support\Plugins;
use Carbon\Carbon;
use Illuminate\Support\Collection;

/**
 * Dados do plugin Memória de uma conta do Work Flower, guardados em plugin_dados (plugin "memoria"):
 *   perfil      {pontos, sequencia, melhor_sequencia, ultimo_dia}
 *   revisoes    {trecho: {repeticoes, facilidade, intervalo_min, proxima_em, ultima_nota, ultima_em}}
 *   tentativas  últimas 400 tentativas [{exercicio, tipo, trecho, modo, nota, pontos, detalhes, created_at}]
 * Substitui as tabelas users/tentativas/revisoes do site antigo do Memória.
 */
class Estado
{
    private const P = 'memoria';
    private const MAX_TENTATIVAS = 400;

    public function __construct(public $user) {}

    public static function de($user): self
    {
        return new self($user);
    }

    public function perfil(): object
    {
        $p = (array) Plugins::ler($this->user, self::P, 'perfil', []);
        $p += ['pontos' => 0, 'sequencia' => 0, 'melhor_sequencia' => 0, 'ultimo_dia' => null];

        return new class($p, $this->user) {
            public int $pontos; public int $sequencia; public int $melhor_sequencia; public ?string $ultimo_dia;
            public function __construct(array $p, private $u)
            {
                $this->pontos = (int) $p['pontos']; $this->sequencia = (int) $p['sequencia'];
                $this->melhor_sequencia = (int) $p['melhor_sequencia']; $this->ultimo_dia = $p['ultimo_dia'];
            }
            public function exibicao(): string { return strtok((string) $this->u->name, ' ') ?: 'Você'; }
            public function nivel(): int { return Pontuacao::nivel($this->pontos); }
            public function sequenciaAtual(): int
            {
                if (! $this->ultimo_dia) return 0;
                return Carbon::parse($this->ultimo_dia)->startOfDay()->greaterThanOrEqualTo(now()->startOfDay()->subDay()) ? $this->sequencia : 0;
            }
        };
    }

    /** @return Collection<string, Revisao> */
    public function revisoes(): Collection
    {
        return collect((array) Plugins::ler($this->user, self::P, 'revisoes', []))
            ->map(fn ($r, $trecho) => new Revisao($trecho, (array) $r));
    }

    public function revisao(string $trecho): ?Revisao
    {
        return $this->revisoes()->get($trecho);
    }

    /** @return Collection<int, object> mais recentes primeiro */
    public function tentativas(): Collection
    {
        return collect((array) Plugins::ler($this->user, self::P, 'tentativas', []))->reverse()->values()
            ->map(function ($t) {
                $t = (object) $t;
                $t->created_at = Carbon::parse($t->created_at);
                $t->detalhes = (array) ($t->detalhes ?? []);

                return $t;
            });
    }

    /** Grava uma tentativa e soma pontos e sequência de dias. */
    public function registrar(array $t): void
    {
        $lista = (array) Plugins::ler($this->user, self::P, 'tentativas', []);
        $lista[] = $t + ['trecho' => null, 'modo' => null, 'detalhes' => [], 'created_at' => now()->toIso8601String()];
        Plugins::gravar($this->user, self::P, 'tentativas', array_slice($lista, -self::MAX_TENTATIVAS));

        $p = (array) Plugins::ler($this->user, self::P, 'perfil', []) + ['pontos' => 0, 'sequencia' => 0, 'melhor_sequencia' => 0, 'ultimo_dia' => null];
        $p['pontos'] = (int) $p['pontos'] + (int) $t['pontos'];
        $hoje = now()->startOfDay();
        $ultimo = $p['ultimo_dia'] ? Carbon::parse($p['ultimo_dia'])->startOfDay() : null;
        if (! $ultimo || ! $ultimo->equalTo($hoje)) {
            $p['sequencia'] = ($ultimo && $ultimo->equalTo($hoje->copy()->subDay())) ? (int) $p['sequencia'] + 1 : 1;
            $p['melhor_sequencia'] = max((int) $p['melhor_sequencia'], (int) $p['sequencia']);
            $p['ultimo_dia'] = $hoje->toDateString();
        }
        Plugins::gravar($this->user, self::P, 'perfil', $p);
    }

    /** Agenda a próxima revisão do trecho (SM-2 adaptado, App\Plugins\Memoria\Repeticao). */
    public function agendar(string $trecho, int $nota): Revisao
    {
        $todas = (array) Plugins::ler($this->user, self::P, 'revisoes', []);
        $r = (array) ($todas[$trecho] ?? []) + ['repeticoes' => 0, 'facilidade' => 2.5, 'intervalo_min' => 0];
        $p = Repeticao::proxima((int) $r['repeticoes'], (float) $r['facilidade'], (int) $r['intervalo_min'], $nota, now());
        $todas[$trecho] = [
            'repeticoes' => $p['repeticoes'], 'facilidade' => $p['facilidade'], 'intervalo_min' => $p['intervalo_min'],
            'proxima_em' => Carbon::parse($p['proxima_em'])->toIso8601String(), 'ultima_nota' => $nota, 'ultima_em' => now()->toIso8601String(),
        ];
        Plugins::gravar($this->user, self::P, 'revisoes', $todas);

        return new Revisao($trecho, $todas[$trecho]);
    }
}
