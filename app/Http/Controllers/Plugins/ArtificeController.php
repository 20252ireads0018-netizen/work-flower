<?php

namespace App\Http\Controllers\Plugins;

use App\Http\Controllers\Controller;
use App\Support\Plugins;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\View\View;

/**
 * Plugin Artifice dentro do Work Flower: os laboratórios do Artifice (atlas 3D, bancadas, partitura, cozinha…) rodando
 * no próprio Work Flower, com a conta do Work Flower. Cada laboratório vira uma aba (/plugins/artifice) ou um cartão do
 * quadro ("+ Bloco" › Artifice). Os projetos salvos ficam em plugin_dados (plugin "artifice"):
 *   labs          [{id, area, titulo, updated_at}]   lista (o conteúdo fica em lab.<id>)
 *   lab.<id>      {titulo, area, dados}
 *   teclas        mapa do teclado do computador no laboratório de música
 * Mesmo contrato JSON do Artifice (public/plugin-artifice/js/lab/comum.js): listar, abrir, salvar, excluir.
 */
class ArtificeController extends Controller
{
    private const P = 'artifice';
    private const TETO = 300;

    public static function areas(): array
    {
        return (array) config('plugin_artifice.areas', []);
    }

    /** Aba do plugin: escolher o laboratório e ver os salvos. */
    public function pagina(Request $request): View
    {
        return view('plugins.artifice.inicio', [
            'areas' => self::areas(),
            'labs'  => collect(Plugins::ler($request->user(), self::P, 'labs', []))->sortByDesc('updated_at')->values(),
        ]);
    }

    /** O laboratório da área, em página própria (aba inteira ou dentro de um cartão: ?cartao=1&bloco=ID&projeto=ID). */
    public function lab(Request $request, string $area): View
    {
        $cfg = self::areas()[$area] ?? abort(404);
        abort_unless(view()->exists('plugins.artifice.laboratorio.' . $area), 404);

        return view('plugins.artifice.laboratorio.' . $area, [
            'slug' => $area, 'area' => $cfg,
            'teclas' => Plugins::ler($request->user(), self::P, 'teclas', []),
        ]);
    }

    public function listar(Request $request, string $area): JsonResponse
    {
        $this->area($area);
        $l = collect(Plugins::ler($request->user(), self::P, 'labs', []))->where('area', $area)->sortByDesc('updated_at')->values()
            ->map(fn ($p) => ['id' => $p['id'], 'titulo' => $p['titulo'], 'publico' => false, 'updated_at' => $p['updated_at']]);

        return response()->json($l);
    }

    public function abrir(Request $request, string $area, int $projeto): JsonResponse
    {
        $this->area($area);
        $p = Plugins::ler($request->user(), self::P, 'lab.' . $projeto);
        abort_unless($p && ($p['area'] ?? null) === $area, 404, 'Laboratório não encontrado.');

        return response()->json(['id' => $projeto, 'titulo' => $p['titulo'], 'codigo' => null, 'dados' => $p['dados'] ?? null]);
    }

    public function salvar(Request $request, string $area): JsonResponse
    {
        $this->area($area);
        $v = $request->validate([
            'id' => ['nullable', 'integer'],
            'titulo' => ['required', 'string', 'max:120'],
            'dados' => ['present', 'array'],
        ]);
        abort_if(strlen((string) json_encode($v['dados'])) > 1_500_000, 413, 'Laboratório grande demais (máx. 1,5 MB).');
        $u = $request->user();
        $lista = Plugins::ler($u, self::P, 'labs', []);
        $id = (int) ($v['id'] ?? 0);
        if ($id) {
            $p = Plugins::ler($u, self::P, 'lab.' . $id);
            abort_unless($p && ($p['area'] ?? null) === $area, 404, 'Laboratório não encontrado.');
        } else {
            abort_if(count($lista) >= self::TETO, 422, 'Limite de ' . self::TETO . ' laboratórios por conta.');
            $id = (int) (collect($lista)->max('id') ?? 0) + 1;
        }
        $titulo = Str::limit(strip_tags($v['titulo']), 120, '');
        Plugins::gravar($u, self::P, 'lab.' . $id, ['titulo' => $titulo, 'area' => $area, 'dados' => $v['dados']]);
        $agora = now()->toIso8601String();
        $lista = array_values(array_filter($lista, fn ($p) => (int) $p['id'] !== $id));
        $lista[] = ['id' => $id, 'area' => $area, 'titulo' => $titulo, 'updated_at' => $agora];
        Plugins::gravar($u, self::P, 'labs', $lista);

        return response()->json(['id' => $id, 'titulo' => $titulo, 'codigo' => null, 'updated_at' => $agora]);
    }

    public function excluir(Request $request, string $area, int $projeto)
    {
        $this->area($area);
        $u = $request->user();
        Plugins::apagar($u, self::P, 'lab.' . $projeto);
        Plugins::gravar($u, self::P, 'labs', array_values(array_filter(Plugins::ler($u, self::P, 'labs', []), fn ($p) => (int) $p['id'] !== $projeto)));

        return response()->noContent();
    }

    /** Link público não existe no Work Flower (os laboratórios são da conta). */
    public function publico(): JsonResponse
    {
        return response()->json(['message' => 'No Work Flower os laboratórios são só seus. Para mandar a alguém, use ⋯ › Baixar arquivo.'], 422);
    }

    /** Modo preencher: o Work Flower não tem XP do Artifice; só confirma. */
    public function preencher(): JsonResponse
    {
        return response()->json(['xp' => 0, 'limite' => false]);
    }

    public function teclas(Request $request): JsonResponse
    {
        $v = $request->validate(['teclas' => ['nullable', 'array', 'max:48']]);
        $limpo = [];
        foreach ($v['teclas'] ?? [] as $tecla => $semi) {
            $tecla = mb_strtolower((string) $tecla);
            if (mb_strlen($tecla) === 1 && ! in_array($tecla, ['z', 'x', ' '], true) && is_numeric($semi) && $semi >= -12 && $semi <= 24) {
                $limpo[$tecla] = (int) $semi;
            }
        }
        Plugins::gravar($request->user(), self::P, 'teclas', $limpo);

        return response()->json(['teclas' => (object) $limpo]);
    }

    private function area(string $area): void
    {
        abort_unless(isset(self::areas()[$area]), 404);
    }
}
