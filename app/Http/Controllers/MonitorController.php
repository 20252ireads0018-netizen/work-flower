<?php

namespace App\Http\Controllers;

use App\Support\Monitor\Metricas;
use App\Support\Monitor\Versoes;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\View\View;
use Throwable;

/** /admin/monitor: métricas, erros do log, versões publicadas (rollback) e staging. Só admin (SoAdmin). */
class MonitorController extends Controller
{
    public function index(Request $request): View
    {
        $horas = in_array((int) $request->query('horas'), [6, 24, 72, 168], true) ? (int) $request->query('horas') : 24;

        return view('admin.monitor', [
            'm' => Metricas::resumo($horas),
            'erros' => Metricas::erros(),
            'atual' => Versoes::atual(),
            'historico' => array_slice(Versoes::historico(), 0, 12),
            'commits' => Versoes::commits(),
            'copias' => Versoes::copias(),
            'ambiente' => config('monitor.ambiente'),
            'outro' => $this->outroAmbiente(),
        ]);
    }

    public function publicar(Request $request): RedirectResponse
    {
        $d = $request->validate(['sha' => ['required', 'regex:/^[0-9a-f]{7,40}$/']]);

        return $this->executar(fn () => Versoes::publicar($d['sha'], $request->user()->email), 'Versão '.substr($d['sha'], 0, 7).' publicada');
    }

    public function restaurar(Request $request): RedirectResponse
    {
        $d = $request->validate(['nome' => ['required', 'string', 'max:120']]);

        return $this->executar(fn () => Versoes::restaurar($d['nome'], $request->user()->email), 'Cópia '.$d['nome'].' restaurada');
    }

    /** Versão do outro ambiente (o painel de produção mostra a do staging e vice-versa). */
    public function versao(Request $request): JsonResponse
    {
        $chave = (string) config('monitor.chave');
        abort_if($chave === '' || ! hash_equals($chave, (string) $request->query('chave')), 404);

        return response()->json(['ambiente' => config('monitor.ambiente'), 'versao' => Versoes::atual()]);
    }

    private function executar(callable $f, string $ok): RedirectResponse
    {
        try {
            $r = $f();
        } catch (Throwable $e) {
            report($e);

            return back()->with('erro', 'Não publicou: '.$e->getMessage());
        }
        $msg = $ok.' ('.$r['arquivos'].' arquivo(s) trocado(s); cópia do código anterior: '.$r['copia'].').';
        if ($r['avisos']) {
            $msg .= ' Atenção: '.implode(' ', $r['avisos']);
        }

        return redirect()->route('admin.monitor')->with('ok', $msg);
    }

    private function outroAmbiente(): ?array
    {
        $staging = config('monitor.ambiente') !== 'staging';
        $url = rtrim((string) config($staging ? 'monitor.staging_url' : 'monitor.producao_url'), '/');
        if ($url === '') {
            return null;
        }
        $info = ['nome' => $staging ? 'Staging' : 'Produção', 'url' => $url, 'versao' => null, 'no_ar' => null];
        try {
            $r = Http::timeout(4)->get($url.'/up');
            $info['no_ar'] = $r->successful();
            if (config('monitor.chave') !== '') {
                $v = Http::timeout(4)->get($url.'/monitor/versao', ['chave' => config('monitor.chave')]);
                $info['versao'] = $v->successful() ? $v->json('versao') : null;
            }
        } catch (Throwable) {
            $info['no_ar'] = false;
        }

        return $info;
    }
}
