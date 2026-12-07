<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Promoção de um plano (admin em /admin/promocoes), de dois jeitos:
 * - mensal (vitalicio = false): preço menor até uma data; vale para o Pix gerado durante a promoção e a
 *   renovação depois do prazo volta ao preço normal;
 * - vitalícia (vitalicio = true, "Pague uma vez, receba para sempre"): o plano é comprado uma vez, pelo preço
 *   promocional, e não expira. preco_cheio é o preço "de" mostrado riscado. Só dá para comprar durante o prazo.
 * Cada pessoa vê o aviso da promoção uma vez, na primeira página que abre depois que ela começou (promocao_vistas).
 * Prazo por pessoa (janela_horas, ex.: 24): a oferta vale para cada pessoa até X horas depois da primeira vez que ela a
 * viu (promocao_vistas.vista_em) e aí some de verdade para ela; o contador mostra esse prazo real, não um prazo inventado.
 * so_novos: só contas criadas depois do início da promoção.
 */
class Promocao extends Model
{
    protected $table = 'promocoes';

    protected $fillable = ['plano_slug', 'preco', 'titulo', 'comeca_em', 'termina_em', 'vitalicio', 'preco_cheio', 'descricao', 'janela_horas', 'so_novos'];

    protected $casts = [
        'preco'        => 'decimal:2',
        'preco_cheio'  => 'decimal:2',
        'vitalicio'    => 'boolean',
        'so_novos'     => 'boolean',
        'janela_horas' => 'integer',
        'comeca_em'    => 'datetime',
        'termina_em'   => 'datetime',
        'encerrada_em' => 'datetime',
    ];

    public function vigente(): bool
    {
        return ! $this->encerrada_em && $this->comeca_em?->isPast() && $this->termina_em?->isFuture();
    }

    /** Situação para a tela do admin. */
    public function situacao(): string
    {
        return match (true) {
            (bool) $this->encerrada_em        => $this->termina_em?->isFuture() ? 'Desativada' : 'Encerrada',
            (bool) $this->termina_em?->isPast() => 'Terminou',
            (bool) $this->comeca_em?->isFuture() => 'Agendada',
            default                             => 'Valendo agora',
        };
    }

    /** O banco já tem o prazo por pessoa (janela_horas / so_novos)? */
    public static function temJanela(): bool
    {
        static $tem = null;

        return $tem ??= (function () {
            try {
                return Schema::hasColumn('promocoes', 'janela_horas');
            } catch (\Throwable $e) {
                return false;
            }
        })();
    }

    /** Quando esta pessoa viu a oferta pela primeira vez (null = ainda não viu). */
    public function vistaEm($usuario): ?\Illuminate\Support\Carbon
    {
        if (! $usuario) {
            return null;
        }
        $v = DB::table('promocao_vistas')->where('promocao_id', $this->id)->where('user_id', $usuario->id)->value('vista_em');

        return $v ? \Illuminate\Support\Carbon::parse($v) : null;
    }

    /** Registra que a pessoa viu a oferta agora (se ainda não tinha visto): é daí que conta o prazo dela. */
    public function marcarVista($usuario): void
    {
        if ($usuario) {
            DB::table('promocao_vistas')->insertOrIgnore(['promocao_id' => $this->id, 'user_id' => $usuario->id, 'vista_em' => now()]);
        }
    }

    /** A conta pode receber esta oferta? (so_novos: só contas criadas depois do início da promoção) */
    public function aceitaConta($usuario): bool
    {
        return ! $this->so_novos || ! $usuario || ($usuario->created_at && $this->comeca_em && $usuario->created_at->gte($this->comeca_em));
    }

    /**
     * Até quando a oferta vale para esta pessoa: com janela_horas, X horas depois da primeira vez que ela viu
     * (sem passar do fim da promoção); sem janela, o fim da promoção. null = ainda não viu (o prazo não começou).
     */
    public function prazoPara($usuario): ?\Illuminate\Support\Carbon
    {
        if (! $this->janela_horas) {
            return $this->termina_em;
        }
        $vista = $this->vistaEm($usuario);
        if (! $vista) {
            return null;
        }
        $fim = $vista->copy()->addHours($this->janela_horas);

        return $this->termina_em && $this->termina_em->lt($fim) ? $this->termina_em : $fim;
    }

    /** A pessoa ainda pode comprar por esta oferta agora? */
    public function valePara($usuario): bool
    {
        if (! $this->vigente() || ! $this->aceitaConta($usuario)) {
            return false;
        }
        if (! $this->janela_horas) {
            return true;
        }
        $prazo = $this->prazoPara($usuario);

        return $prazo !== null && $prazo->isFuture();
    }

    /**
     * Oferta vitalícia para esta pessoa (null se não há, se a conta não entra ou se o prazo dela acabou).
     * Logada: mostrar já conta como "vista" (o prazo de janela_horas começa aqui).
     */
    public static function vitalicioPara($usuario): ?self
    {
        $p = static::vitalicioVigente();
        if (! $p || ! $p->aceitaConta($usuario)) {
            return null;
        }
        if ($usuario && $p->janela_horas) {
            $p->marcarVista($usuario);
        }

        return ! $usuario || $p->valePara($usuario) ? $p : null;
    }

    /** Preço "de" do vitalício (o cheio definido pelo admin), ou null. */
    public function precoCheio(): ?float
    {
        return $this->preco_cheio !== null && (float) $this->preco_cheio > (float) $this->preco ? (float) $this->preco_cheio : null;
    }

    /** O banco já tem as colunas do vitalício? (deploy sem a migração nova não quebra as promoções antigas) */
    public static function temVitalicio(): bool
    {
        static $tem = null;

        return $tem ??= (function () {
            try {
                return Schema::hasColumn('promocoes', 'vitalicio');
            } catch (\Throwable $e) {
                return false;
            }
        })();
    }

    private static function valendoAgora()
    {
        return static::whereNull('encerrada_em')->where('comeca_em', '<=', now())->where('termina_em', '>', now());
    }

    /** Promoções MENSAIS valendo agora, uma por plano (a de menor preço, se houver mais de uma). */
    public static function vigentes(): Collection
    {
        // uma consulta por requisição (a tela de planos pergunta uma vez por plano)
        $req = request();
        if ($req->attributes->has('wf.promocoes')) {
            return $req->attributes->get('wf.promocoes');
        }
        try {
            $lista = static::valendoAgora()
                ->when(static::temVitalicio(), fn ($q) => $q->where('vitalicio', false))
                ->orderBy('preco')
                ->get()
                ->unique('plano_slug')
                ->keyBy('plano_slug');
        } catch (\Throwable $e) {
            report($e);
            $lista = collect();
        }
        $req->attributes->set('wf.promocoes', $lista);

        return $lista;
    }

    /** Oferta vitalícia valendo agora (a de menor preço), ou null. */
    public static function vitalicioVigente(): ?self
    {
        if (! static::temVitalicio()) {
            return null;
        }
        try {
            return static::valendoAgora()->where('vitalicio', true)->orderBy('preco')->first();
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }

    /** Preço a cobrar agora pelo plano mensal: o da promoção vigente ou o normal. */
    public static function precoDe(string $slug, float $normal): float
    {
        $p = static::vigentes()->get($slug);

        return $p && (float) $p->preco < $normal ? (float) $p->preco : $normal;
    }

    /**
     * Promoção que a pessoa ainda não viu (a mais nova valendo agora) — já marcada como vista, para o aviso
     * aparecer uma vez só. null se não há nada novo. Quem já tem o plano vitalício não recebe aviso de venda.
     */
    public static function avisoPara($usuario): ?self
    {
        if (! $usuario || ! static::temVitalicio() || ! empty($usuario->plano_vitalicio)) {
            return null;
        }
        try {
            $p = static::valendoAgora()
                ->whereNotExists(fn ($q) => $q->from('promocao_vistas')->whereColumn('promocao_vistas.promocao_id', 'promocoes.id')
                    ->where('promocao_vistas.user_id', $usuario->id))
                ->orderByDesc('vitalicio')->latest('id')->first();
            if (! $p || (static::temJanela() && ! $p->aceitaConta($usuario))) {
                return null;
            }
            // insertOrIgnore: duas abas abertas ao mesmo tempo não dão erro de chave repetida
            DB::table('promocao_vistas')->insertOrIgnore(['promocao_id' => $p->id, 'user_id' => $usuario->id, 'vista_em' => now()]);

            return $p;
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }
}
