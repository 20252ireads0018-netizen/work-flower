<?php

namespace App\Support;

use App\Models\Candidatura;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Aviso de contas novas e de cadastros do Joblinks (/vagas) no painel da administração. Guarda, por admin, o id da última conta já vista
 * (tabela configuracoes, chaves admin.novos_visto.<id do admin> e admin.novos_visto_joblinks.<id do admin>). Sem nada guardado, mostra os últimos 7 dias.
 */
class NovosUsuarios
{
    public const MOSTRAR = 30;

    private static function chave(User $admin): string
    {
        return 'admin.novos_visto.' . $admin->id;
    }

    public static function vistoAte(User $admin): int
    {
        if (Esquema::temTabela('configuracoes')) {
            $v = DB::table('configuracoes')->where('chave', self::chave($admin))->value('valor');
            if ($v !== null) return (int) $v;
        }

        return (int) User::where('created_at', '<', now()->subDays(7))->max('id');
    }

    /** @return array{total: int, lista: Collection<int, User>, joblinks: array{total: int, lista: Collection<int, Candidatura>}} */
    public static function para(User $admin): array
    {
        $q = User::where('id', '>', self::vistoAte($admin))
            ->whereNotIn(DB::raw('lower(email)'), User::ADMINS);

        return [
            'total' => (clone $q)->count(),
            'lista' => $q->orderByDesc('id')->take(self::MOSTRAR)->get(['id', 'name', 'email', 'created_at', 'plano_slug', 'plano_expira_em']),
            'joblinks' => self::joblinks($admin),
        ];
    }

    /** @return array{total: int, lista: Collection<int, Candidatura>} */
    private static function joblinks(User $admin): array
    {
        if (! Esquema::temColuna('candidaturas', 'origem')) return ['total' => 0, 'lista' => collect()];

        $visto = Esquema::temTabela('configuracoes') ? DB::table('configuracoes')->where('chave', self::chaveJoblinks($admin))->value('valor') : null;
        $q = Candidatura::where('origem', 'joblinks');
        $visto === null ? $q->where('created_at', '>=', now()->subDays(7)) : $q->where('id', '>', (int) $visto);

        return ['total' => (clone $q)->count(), 'lista' => $q->orderByDesc('id')->take(self::MOSTRAR)->get()];
    }

    private static function chaveJoblinks(User $admin): string
    {
        return 'admin.novos_visto_joblinks.' . $admin->id;
    }

    public static function marcarVisto(User $admin): void
    {
        if (! Esquema::temTabela('configuracoes')) return;
        $vistos = [self::chave($admin) => User::max('id')];
        if (Esquema::temColuna('candidaturas', 'origem')) $vistos[self::chaveJoblinks($admin)] = Candidatura::max('id');
        foreach ($vistos as $chave => $id) {
            DB::table('configuracoes')->updateOrInsert(['chave' => $chave], ['valor' => (string) (int) $id, 'updated_at' => now(), 'created_at' => now()]);
        }
    }
}
