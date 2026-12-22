<?php

namespace App\Support\Monitor;

use App\Models\Candidatura;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Números do painel de monitoramento (tabelas de MedirRequisicao + usuários + laravel.log). */
class Metricas
{
    public static function resumo(int $horas = 24): array
    {
        $pronto = Schema::hasTable('metricas_requisicoes');
        $desde = now()->subHours($horas)->startOfHour();
        $req = $pronto ? DB::table('metricas_requisicoes')->where('hora', '>=', $desde) : null;
        $tot = $pronto ? (clone $req)->selectRaw('COALESCE(SUM(total),0) t, COALESCE(SUM(erros),0) e, COALESCE(SUM(soma_ms),0) s, COALESCE(MAX(max_ms),0) m')->first() : null;

        $porHora = [];
        if ($pronto) {
            $linhas = (clone $req)->selectRaw('hora, SUM(total) t, SUM(erros) e, SUM(soma_ms) s')->groupBy('hora')->get()->keyBy(fn ($l) => Carbon::parse($l->hora)->format('Y-m-d H'));
            for ($h = $desde->copy(); $h <= now(); $h->addHour()) {
                $l = $linhas[$h->format('Y-m-d H')] ?? null;
                $porHora[] = ['hora' => $h->copy()->setTimezone(config('monitor.fuso'))->format('H\h'), 'total' => (int) ($l->t ?? 0), 'erros' => (int) ($l->e ?? 0), 'media' => $l && $l->t ? (int) round($l->s / $l->t) : 0];
            }
        }
        $rotas = $pronto ? (clone $req)->selectRaw('rota, SUM(total) t, SUM(erros) e, SUM(soma_ms) s, MAX(max_ms) m')->groupBy('rota')
            ->orderByRaw('SUM(soma_ms) / SUM(total) DESC')->limit(15)->get()
            ->map(fn ($l) => ['rota' => $l->rota, 'total' => (int) $l->t, 'erros' => (int) $l->e, 'media' => (int) round($l->s / max(1, $l->t)), 'max' => (int) $l->m])->all() : [];
        $maisUsadas = $pronto ? (clone $req)->selectRaw('rota, SUM(total) t, SUM(soma_ms) s')->groupBy('rota')->orderByDesc('t')->limit(10)->get()
            ->map(fn ($l) => ['rota' => $l->rota, 'total' => (int) $l->t, 'media' => (int) round($l->s / max(1, $l->t))])->all() : [];

        $visitas = Schema::hasTable('metricas_visitas');
        $vis = fn (int $dias) => $visitas ? DB::table('metricas_visitas')->where('dia', '>=', now(config('monitor.fuso'))->subDays($dias - 1)->toDateString())->count() : null;
        $visDia = [];
        if ($visitas) {
            $l = DB::table('metricas_visitas')->where('dia', '>=', now(config('monitor.fuso'))->subDays(13)->toDateString())->selectRaw('dia, COUNT(*) n, SUM(logado) lg')->groupBy('dia')->get()->keyBy(fn ($x) => (string) Carbon::parse($x->dia)->toDateString());
            for ($d = now(config('monitor.fuso'))->subDays(13)->startOfDay(); $d <= now(config('monitor.fuso')); $d->addDay()) {
                $x = $l[$d->toDateString()] ?? null;
                $visDia[] = ['dia' => $d->format('d/m'), 'visitantes' => (int) ($x->n ?? 0), 'logados' => (int) ($x->lg ?? 0)];
            }
        }
        $novos = fn (int $dias) => User::where('created_at', '>=', now()->subDays($dias))->count();
        $cadDia = User::where('created_at', '>=', now()->subDays(13)->startOfDay())->get(['created_at'])->groupBy(fn ($u) => $u->created_at->copy()->setTimezone(config('monitor.fuso'))->format('d/m'))->map->count();

        return [
            'pronto' => $pronto,
            'horas' => $horas,
            'requisicoes' => (int) ($tot->t ?? 0),
            'erros' => (int) ($tot->e ?? 0),
            'media_ms' => $tot && $tot->t ? (int) round($tot->s / $tot->t) : 0,
            'max_ms' => (int) ($tot->m ?? 0),
            'por_hora' => $porHora,
            'rotas_lentas' => $rotas,
            'mais_usadas' => $maisUsadas,
            'visitantes' => ['hoje' => $vis(1), 'semana' => $vis(7), 'mes' => $vis(30)],
            'visitas_dia' => $visDia,
            'usuarios' => ['total' => User::count(), 'hoje' => User::whereDate('created_at', today())->count(), 'semana' => $novos(7), 'mes' => $novos(30)],
            'joblinks' => self::joblinks(),
            'cadastros_dia' => collect(range(13, 0))->map(fn ($i) => ['dia' => now(config('monitor.fuso'))->subDays($i)->format('d/m'), 'n' => (int) ($cadDia[now(config('monitor.fuso'))->subDays($i)->format('d/m')] ?? 0)])->all(),
        ];
    }

    /** Cadastros da página do curso Joblinks (/vagas): números e os 20 mais novos. Null antes da migração. */
    private static function joblinks(): ?array
    {
        if (! Schema::hasColumn('candidaturas', 'origem')) return null;
        $q = fn () => Candidatura::where('origem', 'joblinks');
        $hoje = now(config('monitor.fuso'))->startOfDay()->setTimezone(config('app.timezone'));

        return [
            'total' => $q()->count(),
            'hoje' => $q()->where('created_at', '>=', $hoje)->count(),
            'semana' => $q()->where('created_at', '>=', now()->subDays(7))->count(),
            'compras' => $q()->where('curso_status', 'confirmado')->count(),
            'lista' => $q()->orderByDesc('id')->limit(20)->get(),
        ];
    }

    /** Erros recentes do laravel.log, agrupados pela mensagem (lê só o fim do arquivo). */
    public static function erros(int $max = 40): array
    {
        $f = storage_path('logs/laravel.log');
        if (! is_file($f)) {
            return ['tamanho' => 0, 'grupos' => []];
        }
        $tam = filesize($f);
        $h = fopen($f, 'r');
        fseek($h, max(0, $tam - 600_000));
        $txt = (string) stream_get_contents($h);
        fclose($h);
        preg_match_all('/^\[(\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d)[^\]]*\] \w+\.(EMERGENCY|ALERT|CRITICAL|ERROR|WARNING): (.+)$/m', $txt, $m, PREG_SET_ORDER);
        $grupos = [];
        foreach ($m as [, $quando, $nivel, $msg]) {
            $msg = preg_replace('/\s*\{".*$/', '', $msg); // corta o contexto JSON
            $chave = mb_substr(preg_replace('/\d+/', '#', $msg), 0, 180);
            $g = $grupos[$chave] ?? ['mensagem' => mb_substr($msg, 0, 300), 'nivel' => $nivel, 'vezes' => 0, 'ultima' => $quando];
            $g['vezes']++;
            $g['ultima'] = $quando;
            $grupos[$chave] = $g;
        }
        usort($grupos, fn ($a, $b) => strcmp($b['ultima'], $a['ultima']));

        return ['tamanho' => $tam, 'grupos' => array_slice($grupos, 0, $max)];
    }
}
