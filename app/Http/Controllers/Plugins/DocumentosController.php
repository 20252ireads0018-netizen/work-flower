<?php

namespace App\Http\Controllers\Plugins;

use App\Http\Controllers\Controller;
use App\Support\Plugins;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\View\View;

/**
 * Base dos plugins que guardam "documentos" na conta (plugin_dados): Canto de Escrita (inspiracao) e Pixel (pixel).
 *   docs        [{id, titulo, updated_at, resumo}]   lista
 *   doc.<id>    {titulo, dados}
 * Rotas: /plugins/{plugin}/app (página), /plugins/{plugin}/docs (JSON).
 */
class DocumentosController extends Controller
{
    public const PLUGINS = [
        'inspiracao' => ['view' => 'plugins.inspiracao.app', 'max' => 400_000, 'teto' => 500],
        'livro' => ['view' => 'plugins.livro.app', 'max' => 6_000_000, 'teto' => 200],
        'pixel' => ['view' => 'plugins.pixel.app', 'max' => 2_500_000, 'teto' => 300],
        'diagramas' => ['view' => 'plugins.diagramas.app', 'max' => 1_500_000, 'teto' => 300],
        'telas' => ['view' => 'plugins.telas.app', 'max' => 2_000_000, 'teto' => 300],
        'animacao' => ['view' => 'plugins.animacao.app', 'max' => 14_000_000, 'teto' => 100],
    ];

    private function pl(Request $r): string
    {
        $p = (string) ($r->route()?->defaults['wfPlugin'] ?? '');
        abort_unless(isset(self::PLUGINS[$p]), 404);

        return $p;
    }

    public function app(Request $request): View
    {
        $p = $this->pl($request);

        return view(self::PLUGINS[$p]['view'], [
            'urlDocs' => url('plugins/'.$p.'/docs'),
            'cartao' => $request->boolean('cartao'),
            // sem documento pedido, reabre o último em que a pessoa mexeu (nada se perde ao sair da aba)
            'docInicial' => $request->query('doc') ?: Plugins::ler($request->user(), $p, 'ultimo'),
        ]);
    }

    public function listar(Request $request): JsonResponse
    {
        $p = $this->pl($request);

        return response()->json(collect(Plugins::ler($request->user(), $p, 'docs', []))->sortByDesc('updated_at')->values());
    }

    public function abrir(Request $request, int $doc): JsonResponse
    {
        $p = $this->pl($request);
        $d = Plugins::ler($request->user(), $p, 'doc.'.$doc);
        abort_unless($d, 404);

        return response()->json(['id' => $doc] + $d);
    }

    public function salvar(Request $request): JsonResponse
    {
        $p = $this->pl($request);
        $cfg = self::PLUGINS[$p];
        $v = $request->validate([
            'id' => ['nullable', 'integer'],
            'titulo' => ['nullable', 'string', 'max:120'],
            'resumo' => ['nullable', 'string', 'max:200'],
            'dados' => ['present', 'array'],
            'pasta' => ['nullable', 'integer'],
        ]);
        abort_if(strlen((string) json_encode($v['dados'])) > $cfg['max'], 413, 'Arquivo grande demais para guardar.');
        $u = $request->user();
        $lista = Plugins::ler($u, $p, 'docs', []);
        $id = (int) ($v['id'] ?? 0);
        if ($id) {
            abort_unless(Plugins::ler($u, $p, 'doc.'.$id), 404);
        } else {
            abort_if(count($lista) >= $cfg['teto'], 422, 'Limite de '.$cfg['teto'].' arquivos neste plugin.');
            $id = (int) (collect($lista)->max('id') ?? 0) + 1;
        }
        $titulo = Str::limit(trim(strip_tags($v['titulo'] ?? '')) ?: 'Sem título', 120, '');
        Plugins::gravar($u, $p, 'doc.'.$id, ['titulo' => $titulo, 'dados' => $v['dados']]);
        $agora = now()->toIso8601String();
        $antes = collect($lista)->firstWhere('id', $id) ?? [];
        $pasta = $request->has('pasta') ? ($v['pasta'] ?: null) : ($antes['pasta'] ?? null); // projeto do arquivo; sem mandar, mantém
        $lista = array_values(array_filter($lista, fn ($d) => (int) $d['id'] !== $id));
        $lista[] = ['id' => $id, 'titulo' => $titulo, 'resumo' => Str::limit(strip_tags($v['resumo'] ?? ''), 200, '…'), 'updated_at' => $agora, 'pasta' => $pasta];
        Plugins::gravar($u, $p, 'docs', $lista);
        Plugins::gravar($u, $p, 'ultimo', $id);

        return response()->json(['id' => $id, 'titulo' => $titulo, 'updated_at' => $agora]);
    }

    public function excluir(Request $request, int $doc)
    {
        $p = $this->pl($request);
        $u = $request->user();
        Plugins::apagar($u, $p, 'doc.'.$doc);
        if ((int) Plugins::ler($u, $p, 'ultimo') === $doc) {
            Plugins::apagar($u, $p, 'ultimo');
        }
        Plugins::gravar($u, $p, 'docs', array_values(array_filter(Plugins::ler($u, $p, 'docs', []), fn ($d) => (int) $d['id'] !== $doc)));

        return response()->noContent();
    }

    /** Projetos (pastas) do plugin: lista [{id, nome}] guardada na conta. */
    public function pastas(Request $request): JsonResponse
    {
        return response()->json(Plugins::ler($request->user(), $this->pl($request), 'pastas', []));
    }

    public function salvarPastas(Request $request): JsonResponse
    {
        $v = $request->validate(['pastas' => ['present', 'array', 'max:200'], 'pastas.*.id' => ['required', 'integer', 'min:1'], 'pastas.*.nome' => ['required', 'string', 'max:80']]);
        $u = $request->user();
        $p = $this->pl($request);
        $pastas = collect($v['pastas'])->map(fn ($x) => ['id' => (int) $x['id'], 'nome' => trim(strip_tags($x['nome'])) ?: 'Projeto'])->unique('id')->values()->all();
        Plugins::gravar($u, $p, 'pastas', $pastas);
        // arquivos de projetos apagados voltam para "sem projeto"
        $ids = array_column($pastas, 'id');
        $lista = array_map(function ($d) use ($ids) {
            if (! empty($d['pasta']) && ! in_array((int) $d['pasta'], $ids, true)) {
                $d['pasta'] = null;
            }

            return $d;
        }, Plugins::ler($u, $p, 'docs', []));
        Plugins::gravar($u, $p, 'docs', $lista);

        return response()->json($pastas);
    }

    /** Põe um arquivo num projeto (ou tira, com pasta vazia). */
    public function mover(Request $request, int $doc): JsonResponse
    {
        $v = $request->validate(['pasta' => ['nullable', 'integer']]);
        $u = $request->user();
        $p = $this->pl($request);
        $lista = Plugins::ler($u, $p, 'docs', []);
        abort_unless(collect($lista)->contains('id', $doc), 404);
        $ids = array_column(Plugins::ler($u, $p, 'pastas', []), 'id');
        $pasta = $v['pasta'] ?? null;
        abort_if($pasta && ! in_array((int) $pasta, $ids, true), 422, 'Projeto não encontrado.');
        Plugins::gravar($u, $p, 'docs', array_map(fn ($d) => (int) $d['id'] === $doc ? ['pasta' => $pasta ? (int) $pasta : null] + $d : $d, $lista));

        return response()->json(['ok' => true]);
    }
}
