<?php

namespace App\Http\Controllers;

use App\Models\CodigoAtivacao;
use App\Support\Esquema;
use App\Support\Planos;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

/**
 * Resgate dos códigos vendidos fora do site (Shopee): /ativar libera o plano do código para sempre na conta.
 * Quem chega sem conta digita o código, cria a conta ou entra, e volta para cá com o código guardado na sessão.
 * A administração gera os códigos em lote em /admin/codigos e marca os que já mandou para o comprador.
 */
class AtivarController extends Controller
{
    public const SESSAO = 'ativar.codigo';

    private static function pronto(): bool
    {
        try {
            return Esquema::temTabela('codigos_ativacao');
        } catch (\Throwable) {
            return false;
        }
    }

    public function index(Request $request): View
    {
        $u = $request->user();

        return view('ativar.index', [
            'pronto'    => self::pronto(),
            'pendente'  => $request->session()->get(self::SESSAO, $request->query('codigo')),
            'vitalicio' => $u && ! empty($u->plano_vitalicio) ? Planos::nome(Planos::slugPago($u)) : null,
        ]);
    }

    public function resgatar(Request $request): RedirectResponse
    {
        $request->validate(['codigo' => ['required', 'string', 'max:40']]);
        $codigo = CodigoAtivacao::normalizar($request->input('codigo'));
        if (! $codigo || ! self::pronto()) {
            return back()->withInput()->withErrors(['codigo' => 'Esse código não existe. Confira as letras e os números (o formato é WF-XXXX-XXXX-XXXX).']);
        }

        // sem conta: guarda o código e leva para criar a conta (ou entrar); a volta cai aqui de novo
        if (! $request->user()) {
            $c = CodigoAtivacao::where('codigo', $codigo)->first();
            if (! $c || $c->usado_em) {
                return back()->withInput()->withErrors(['codigo' => $c ? 'Esse código já foi usado em outra conta. Se você comprou e não usou, fale com o vendedor.'
                    : 'Esse código não existe. Confira as letras e os números (o formato é WF-XXXX-XXXX-XXXX).']);
            }
            $request->session()->put(self::SESSAO, $codigo);
            $request->session()->put('url.intended', route('ativar'));

            return redirect()->route($request->input('tenho_conta') ? 'login' : 'registro')
                ->with('ok', 'Crie sua conta (ou entre) para ativar o código '.$codigo.'.');
        }

        $u = $request->user();
        $resultado = DB::transaction(function () use ($codigo, $u) {
            // trava o código: dois cliques ou duas contas ao mesmo tempo não usam o mesmo código duas vezes
            $c = CodigoAtivacao::where('codigo', $codigo)->lockForUpdate()->first();
            if (! $c) {
                return 'nao-existe';
            }
            if ($c->usado_em) {
                return (int) $c->user_id === (int) $u->id ? 'ja-e-seu' : 'usado';
            }
            $conta = DB::table('users')->where('id', $u->id)->lockForUpdate()->first();
            $ordem = array_flip(Planos::slugs());
            if (! empty($conta->plano_vitalicio) && ($ordem[$conta->plano_slug ?? ''] ?? 0) >= ($ordem[$c->plano_slug] ?? 0)) {
                return 'ja-tem'; // não gasta o código: dá para presentear outra pessoa
            }
            DB::table('users')->where('id', $u->id)->update([
                'plano_slug'      => $c->plano_slug,
                'plano_expira_em' => null,
                'plano_vitalicio' => true,
            ]);
            $c->forceFill(['user_id' => $u->id, 'usado_em' => now()])->save();

            return 'ok:'.$c->plano_slug;
        });

        $request->session()->forget(self::SESSAO);

        return match (true) {
            str_starts_with($resultado, 'ok:') => redirect()->route('ativar')
                ->with('ativado', Planos::nome(substr($resultado, 3))),
            $resultado === 'ja-e-seu' => redirect()->route('ativar')->with('ok', 'Esse código já está ativado na sua conta.'),
            $resultado === 'ja-tem'   => back()->withInput()->withErrors(['codigo' => 'Sua conta já tem esse plano para sempre. O código continua valendo: dá para presentear outra pessoa.']),
            $resultado === 'usado'    => back()->withInput()->withErrors(['codigo' => 'Esse código já foi usado em outra conta. Se você comprou e não usou, fale com o vendedor.']),
            default                   => back()->withInput()->withErrors(['codigo' => 'Esse código não existe. Confira as letras e os números (o formato é WF-XXXX-XXXX-XXXX).']),
        };
    }

    /* ================= Administração (/admin/codigos) ================= */

    public function admin(Request $request): View
    {
        $pronto = self::pronto();
        $lote = $request->query('lote');

        return view('ativar.admin', [
            'pronto' => $pronto,
            'lote'   => $lote,
            'lotes'  => $pronto ? CodigoAtivacao::selectRaw('lote, count(*) total, sum(case when usado_em is null then 0 else 1 end) usados, sum(case when entregue_em is null then 0 else 1 end) entregues, max(created_at) criado')
                ->groupBy('lote')->orderByDesc('criado')->limit(30)->get() : collect(),
            'lista'  => $pronto ? CodigoAtivacao::with('user:id,name,email')->when($lote !== null, fn ($q) => $q->where('lote', $lote))
                ->orderByRaw('usado_em is not null')->orderByRaw('entregue_em is not null')->latest('id')->limit(300)->get() : collect(),
        ]);
    }

    public function gerar(Request $request): RedirectResponse
    {
        abort_unless(self::pronto(), 503);
        $d = $request->validate([
            'quantidade' => ['required', 'integer', 'min:1', 'max:500'],
            'lote'       => ['required', 'string', 'max:60'],
            'plano_slug' => ['required', Rule::in(array_diff(Planos::slugs(), [Planos::PADRAO]))],
        ]);
        $feitos = 0;
        while ($feitos < $d['quantidade']) {
            $n = CodigoAtivacao::query()->insertOrIgnore([
                'codigo' => CodigoAtivacao::novoCodigo(), 'plano_slug' => $d['plano_slug'], 'lote' => trim($d['lote']),
                'created_at' => now(), 'updated_at' => now(),
            ]);
            $feitos += $n;
        }

        return redirect()->route('ativar.admin', ['lote' => trim($d['lote'])])->with('ok', $feitos.' código(s) gerado(s) no lote "'.trim($d['lote']).'".');
    }

    /** Marca (ou desmarca) que o código já foi mandado para um comprador, com a nota do pedido. */
    public function entregar(Request $request, CodigoAtivacao $codigo): RedirectResponse
    {
        $d = $request->validate(['nota' => ['nullable', 'string', 'max:120'], 'desfazer' => ['nullable', 'boolean']]);
        $codigo->forceFill($request->boolean('desfazer')
            ? ['entregue_em' => null, 'nota' => null]
            : ['entregue_em' => now(), 'nota' => $d['nota'] ?? null])->save();

        return back()->with('ok', $codigo->codigo.($request->boolean('desfazer') ? ' voltou para os disponíveis.' : ' marcado como entregue.'));
    }

    /** Lista CSV dos códigos de um lote (para colar na Shopee ou guardar). */
    public function csv(Request $request): Response
    {
        abort_unless(self::pronto(), 503);
        $lote = (string) $request->query('lote', '');
        $linhas = ["codigo;plano;lote;situacao;nota"];
        CodigoAtivacao::where('lote', $lote)->orderBy('id')->get()->each(function ($c) use (&$linhas) {
            $sit = $c->usado_em ? 'usado' : ($c->entregue_em ? 'entregue' : 'disponivel');
            $linhas[] = implode(';', [$c->codigo, $c->plano_slug, $c->lote, $sit, str_replace([';', "\n"], ' ', (string) $c->nota)]);
        });

        return response(implode("\n", $linhas)."\n", 200, [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="codigos-'.preg_replace('/[^a-z0-9-]+/i', '-', $lote ?: 'sem-lote').'.csv"',
        ]);
    }
}
