<?php

namespace App\Http\Controllers\Plugins\Worldbuilder;

use App\Http\Controllers\Controller;

use App\Plugins\Worldbuilder\Models\Era;
use App\Plugins\Worldbuilder\Models\Feature;
use App\Plugins\Worldbuilder\Models\Item;
use App\Plugins\Worldbuilder\Models\Npc;
use App\Plugins\Worldbuilder\Models\Shop;
use App\Plugins\Worldbuilder\Models\User__;
use App\Plugins\Worldbuilder\Models\World;
use App\Plugins\Worldbuilder\Aparencia;
use App\Plugins\Worldbuilder\MundoArquivo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * API JSON do editor 3D (public/js/worldbuilder.js). Editar exige ser o dono do mundo;
 * ler (data) vale para o dono, jogadores convidados e qualquer pessoa se o mundo for público.
 */
class WorldbuilderApiController extends Controller
{
    public const MAX_LOCAIS = 400; // por era
    public const MAX_ERAS = 30;
    public const MAX_FILHOS = 200; // NPCs, lojas ou itens por local
    public const MAX_JOGADORES = 50;
    public const MAX_CAPA = 400_000; // bytes do JPEG da capa
    public const MAX_NEVOA = 1500; // pinceladas de névoa guardadas por mundo

    private const RELACOES = ['npcs', 'shops.items', 'looseItems'];

    private function full(Feature $feature): Feature
    {
        return $feature->load(self::RELACOES);
    }

    private function exigirDono(World $world): void
    {
        abort_unless((int) $world->user_id === (int) Auth::id(), 404);
    }

    /** Dono ou mestre convidado. */
    private function exigirEditor(World $world, bool $mudanca = true): void
    {
        abort_unless($world->podeEditar(Auth::user()), 404);
        // mapa trancado: só visualização até alguém que edita destrancar
        abort_if($mudanca && $world->trancado, 423, 'O mapa está trancado para edição. Destranque no botão do cadeado para mudar algo.');
    }

    private function exigirEditorDoLocal(Feature $feature): void
    {
        $this->exigirEditor($feature->world);
    }

    /** Garante que a loja informada pertence ao local. */
    private function checkShop(Feature $feature, $shopId): void
    {
        if ($shopId && ! $feature->shops()->whereKey((int) $shopId)->exists()) {
            abort(422, 'Loja inválida para este local.');
        }
    }

    private function limiteFilhos(Feature $feature, string $relacao): void
    {
        if ($feature->{$relacao}()->count() >= self::MAX_FILHOS) {
            abort(422, 'Este local já tem itens demais.');
        }
    }

    public function data(World $world): JsonResponse
    {
        $user = Auth::user();
        abort_unless($world->podeVer($user), 404);
        $papel = $world->papel($user);
        $editor = in_array($papel, ['dono', 'mestre'], true);

        $era = $world->eraOu(request('era'));
        $q = $era->features()->with(self::RELACOES);
        if (! $editor) {
            $q->where('secret', false);
        }
        $features = $q->get();
        if (! $editor) {
            // regiões marcadas como ocultas não aparecem para jogadores nem para o público
            $features = $features->reject(fn (Feature $f) => $f->type === 'region' && ! empty($f->shape['oculta']))->values();
        }

        // Névoa de guerra: quem não é mestre só recebe o que já foi revelado
        $nevoa = $world->nevoa();
        if (! $editor && $nevoa['ativo']) {
            $features = $features->filter(function (Feature $f) use ($nevoa) {
                if (in_array($f->type, ['region', 'biome'], true)) {
                    return collect($f->points ?? [])->contains(fn ($p) => World::pontoVisivel($nevoa, $p[0], $p[1]))
                        || World::pontoVisivel($nevoa, $f->x, $f->z);
                }
                if (in_array($f->type, Aparencia::LINHAS, true)) {
                    $pts = array_values(array_filter($f->points ?? [], fn ($p) => World::pontoVisivel($nevoa, $p[0], $p[1])));
                    if (count($pts) < 2) {
                        return false;
                    }
                    $f->points = $pts;

                    return true;
                }

                return World::pontoVisivel($nevoa, $f->x, $f->z);
            })->values();
        }

        return response()->json([
            'world' => $this->mundoJson($world, $papel),
            'features' => $features,
            'can_edit' => $editor,
            'papel' => $papel ?? 'visitante',
            'era' => $era->id,
            // mapas de cidade/dungeon ligados aos lugares desta era: [id do lugar => [id do mapa, tipo]]
            'submapas' => World::whereIn('pai_feature_id', $features->pluck('id'))->get(['id', 'pai_feature_id', 'tipo_mapa'])
                ->mapWithKeys(fn (World $w) => [$w->pai_feature_id => ['id' => $w->id, 'tipo' => $w->tipo_mapa]]),
        ]);
    }

    private function mundoJson(World $world, bool|string|null $papel): array
    {
        $dono = $papel === true || $papel === 'dono';
        $editor = $dono || $papel === 'mestre';
        $out = $world->only('id', 'name', 'description', 'visibility');
        $out['dimension'] = (int) ($world->dimension ?: 200);
        $out['theme'] = $world->tema();
        $out['fog'] = $world->nevoa();
        $out['trancado'] = (bool) $world->trancado;
        $out['eras'] = $world->eras()->get()->map->paraJson()->values();
        if ($pai = $world->mundoPai()) {
            $out['pai'] = [
                'world' => $pai->id, 'world_name' => $pai->name, 'feature' => $world->pai_feature_id,
                'feature_name' => $world->paiFeature?->name, 'tipo' => $world->tipo_mapa,
                'url' => $editor ? route('plugins.worldbuilder.show', $pai) : route('plugins.worldbuilder.ver', $pai),
            ];
        }
        $out['papel'] = $dono ? 'dono' : ($editor ? 'mestre' : (is_string($papel) ? $papel : 'visitante'));
        $out['owner'] = $world->owner?->name;
        $out['cover'] = $world->urlCapa();
        if ($dono) {
            $lim = \App\Plugins\Worldbuilder\Limites::de($world->owner);
            $out['plano'] = [
                'pago' => true,
                'dimensao_max' => $lim['dimensao'],
                'dimensao_min' => (int) config('plugin_worldbuilder.dimensao_min'),
                'dimensoes' => config('plugin_worldbuilder.dimensoes'),
                'url' => route('plugins.index'),
            ];
            $out['players'] = $world->players()->orderBy('name')->get(['users.id', 'name', 'email'])
                ->map(fn ($u) => ['id' => $u->id, 'name' => $u->name, 'email' => $u->email, 'papel' => $u->pivot->papel ?: 'jogador'])->values();
        }

        return $out;
    }

    // ---- Mundo (nome, aparência, visibilidade) ------------------------

    public function updateWorld(Request $request, World $world): JsonResponse
    {
        $this->exigirEditor($world, false);
        // trancado: o único pedido aceito é destrancar (ou trancar de novo)
        if ($world->trancado && collect($request->keys())->diff(['trancado'])->isNotEmpty()) {
            abort(423, 'O mapa está trancado para edição. Destranque no botão do cadeado para mudar algo.');
        }
        if (($request->has('visibility') || $request->has('dimension')) && ! $world->ehDono($request->user())) {
            abort(403, 'Só o dono do mundo muda a visibilidade e o tamanho do mapa.');
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:80',
            'description' => 'sometimes|nullable|string|max:1000',
            'visibility' => 'sometimes|required|in:private,public',
            'dimension' => 'sometimes|required|integer|between:' . config('plugin_worldbuilder.dimensao_min') . ',' . config('plugin_worldbuilder.dimensao_max'),
            'trancado' => 'sometimes|boolean',
        ] + Aparencia::regras());
        if (isset($data['dimension'])) {
            $data['dimension'] -= $data['dimension'] % 2;
        }

        if (isset($data['dimension']) && (int) $data['dimension'] !== (int) $world->dimension) {
            $user = $request->user();
            if ($data['dimension'] > \App\Plugins\Worldbuilder\Limites::de($user)['dimensao']) {
                return response()->json([
                    'message' => 'Mapas maiores que ' . \App\Plugins\Worldbuilder\Limites::de($user)['dimensao'] . ' fazem parte do plano Cartógrafo.',
                    'redirect' => route('plugins.index', ['motivo' => 'dimensao']),
                ], 402);
            }
            // Encolher não pode deixar lugares fora do mapa
            $meia = intdiv((int) $data['dimension'], 2);
            $fora = $world->features()->where(fn ($q) => $q->where('x', '<', -$meia)->orWhere('x', '>', $meia)
                ->orWhere('z', '<', -$meia)->orWhere('z', '>', $meia))->count();
            if ($fora) {
                abort(422, "$fora " . ($fora === 1 ? 'lugar ficaria' : 'lugares ficariam') . ' fora do mapa nesse tamanho. Mova ou exclua antes de encolher.');
            }
            $world->dimension = (int) $data['dimension'];
        }

        $world->fill(array_intersect_key($data, array_flip(['name', 'description'])));
        if (isset($data['visibility'])) {
            $world->visibility = $data['visibility'];
        }
        if (isset($data['trancado'])) {
            $world->trancado = (bool) $data['trancado'];
        }
        if (isset($data['theme'])) {
            $world->theme = Aparencia::normalizar($data['theme']);
        }
        $world->save();

        return response()->json(['world' => $this->mundoJson($world, $world->papel($request->user()))]);
    }

    /** Névoa de guerra: áreas reveladas (1) ou cobertas de novo (0), aplicadas em ordem. */
    public function updateFog(Request $request, World $world): JsonResponse
    {
        $this->exigirEditor($world);
        $meia = $world->meia() + 50;
        $data = $request->validate([
            'ativo' => 'required|boolean',
            'areas' => 'present|array|max:' . self::MAX_NEVOA,
            'areas.*' => 'array|size:4',
            'areas.*.0' => "numeric|between:-$meia,$meia",
            'areas.*.1' => "numeric|between:-$meia,$meia",
            'areas.*.2' => 'numeric|between:0.5,600',
            'areas.*.3' => 'integer|in:0,1',
        ]);
        $world->fog = [
            'ativo' => (bool) $data['ativo'],
            'areas' => array_map(fn ($a) => [round((float) $a[0], 2), round((float) $a[1], 2), round((float) $a[2], 2), (int) $a[3]], $data['areas']),
        ];
        $world->timestamps = false;
        $world->save();

        return response()->json(['fog' => $world->nevoa()]);
    }

    /** Capa do mundo (miniatura JPEG tirada do próprio canvas), usada na lista e em Explorar. */
    public function storeCover(Request $request, World $world): JsonResponse
    {
        $this->exigirEditor($world, false);
        $request->validate(['image' => 'required|string|max:' . (int) ceil(self::MAX_CAPA * 1.4)]);

        $img = (string) $request->input('image');
        abort_unless(str_starts_with($img, 'data:image/jpeg;base64,'), 422, 'A capa precisa ser JPEG.');
        $bin = base64_decode(substr($img, 23), true);
        abort_unless($bin !== false && strlen($bin) <= self::MAX_CAPA && str_starts_with($bin, "\xFF\xD8\xFF"), 422, 'Imagem inválida.');

        Storage::disk('local')->put($world->caminhoCapa(), $bin);
        $world->cover_version = (int) ($world->cover_version ?? 0) + 1;
        $world->timestamps = false; // capa não conta como edição do mapa
        $world->save();

        return response()->json(['cover' => $world->urlCapa()]);
    }

    // ---- Jogadores convidados (só veem o mapa) ------------------------

    public function storePlayer(Request $request, World $world): JsonResponse
    {
        $this->exigirDono($world);
        $data = $request->validate(['email' => 'required|email|max:255', 'papel' => 'nullable|in:jogador,mestre']);
        $papel = $data['papel'] ?? 'jogador';

        $user = User::where('email', mb_strtolower(trim($data['email'])))->first();
        if (! $user) {
            abort(422, 'Ninguém com esse e-mail tem conta no Worldbuilder. Peça para a pessoa se cadastrar primeiro.');
        }
        if ($world->ehDono($user)) {
            abort(422, 'Você já é o dono deste mundo.');
        }
        if ($world->players()->count() >= self::MAX_JOGADORES) {
            abort(422, 'Este mundo chegou ao limite de ' . self::MAX_JOGADORES . ' jogadores.');
        }
        if ($world->players()->whereKey($user->id)->exists()) {
            $world->players()->updateExistingPivot($user->id, ['papel' => $papel]);
        } else {
            $world->players()->attach($user->id, ['papel' => $papel]);
        }

        return response()->json(['world' => $this->mundoJson($world, true)], 201);
    }

    public function updatePlayer(Request $request, World $world, User $user): JsonResponse
    {
        $this->exigirDono($world);
        $data = $request->validate(['papel' => 'required|in:jogador,mestre']);
        abort_unless($world->players()->whereKey($user->id)->exists(), 404);
        $world->players()->updateExistingPivot($user->id, ['papel' => $data['papel']]);

        return response()->json(['world' => $this->mundoJson($world, true)]);
    }

    public function destroyPlayer(World $world, User $user): JsonResponse
    {
        $this->exigirDono($world);
        $world->players()->detach($user->id);

        return response()->json(['world' => $this->mundoJson($world, true)]);
    }

    // ---- Locais -------------------------------------------------------

    public function storeFeature(Request $request, World $world): JsonResponse
    {
        $this->exigirEditor($world);

        $data = $request->validate([
            'type' => 'required|in:' . implode(',', Aparencia::TIPOS),
            'name' => 'nullable|string|max:80',
            'description' => 'nullable|string|max:2000',
            'skin' => ['nullable', Rule::in(Aparencia::SKINS[$request->input('type')] ?? [])],
            'color' => ['nullable', 'regex:' . Aparencia::COR],
            'secret' => 'nullable|boolean',
            'era' => 'nullable|integer',
        ] + Aparencia::regrasLugar((int) $world->dimension));
        $era = $world->eraOu($data['era'] ?? null);
        unset($data['era']);
        $data['era_id'] = $era->id;
        $data['shape'] = Aparencia::formato($data['shape'] ?? null);
        $data['name'] = trim((string) ($data['name'] ?? '')); // lugar sem nome é permitido

        $linha = in_array($data['type'], Aparencia::COM_PONTOS, true);
        if ($linha && count($data['points'] ?? []) < Aparencia::minPontos($data['type'])) {
            abort(422, ['road' => 'Uma estrada precisa de pelo menos dois pontos.', 'river' => 'Um rio precisa de pelo menos dois pontos.', 'region' => 'Uma região precisa de pelo menos três pontos.', 'biome' => 'Um bioma precisa de pelo menos três pontos.'][$data['type']]);
        }
        if (! $linha) {
            $data['points'] = null;
        }
        if ($era->features()->count() >= self::MAX_LOCAIS) {
            abort(422, 'Esta era do mapa chegou ao limite de ' . self::MAX_LOCAIS . ' lugares.');
        }

        $feature = $world->features()->create($data);
        $world->touch();

        return response()->json($this->full($feature), 201);
    }

    public function updateFeature(Request $request, Feature $feature): JsonResponse
    {
        $this->exigirEditorDoLocal($feature);

        $data = $request->validate([
            'name' => 'sometimes|nullable|string|max:80',
            'description' => 'sometimes|nullable|string|max:2000',
            'skin' => ['sometimes', 'nullable', Rule::in(Aparencia::SKINS[$feature->type] ?? [])],
            'color' => ['sometimes', 'nullable', 'regex:' . Aparencia::COR],
            'secret' => 'sometimes|boolean',
            'type' => ['sometimes', 'required', Rule::in(Aparencia::trocasDe($feature->type))],
        ] + Aparencia::regrasLugar((int) $feature->world->dimension, true));
        if (array_key_exists('name', $data)) {
            $data['name'] = trim((string) $data['name']);
        }
        $tipo = $data['type'] ?? $feature->type;
        if (isset($data['points']) && count($data['points']) < Aparencia::minPontos($tipo)) {
            abort(422, 'Faltam pontos no traçado.');
        }
        if (isset($data['points']) && ! in_array($tipo, Aparencia::COM_PONTOS, true)) {
            unset($data['points']);
        }
        // Trocou o tipo: o modelo antigo pode não existir no novo
        if ($tipo !== $feature->type) {
            $skin = array_key_exists('skin', $data) ? $data['skin'] : $feature->skin;
            $data['skin'] = Aparencia::skinValida($tipo, $skin) ? $skin : null;
            if (! in_array($tipo, ['city', 'village'], true) && $feature->shops()->exists()) {
                abort(422, 'Só cidades e vilas têm lojas.');
            }
        } elseif (array_key_exists('skin', $data) && ! Aparencia::skinValida($tipo, $data['skin'])) {
            abort(422, 'Modelo inválido para este lugar.');
        }
        if (array_key_exists('shape', $data)) {
            $data['shape'] = Aparencia::formato($data['shape']);
        }
        if (isset($data['color'])) {
            $data['color'] = strtolower($data['color']);
        }

        $feature->update($data);
        $feature->world->touch();

        return response()->json($this->full($feature));
    }

    public function destroyFeature(Feature $feature): JsonResponse
    {
        $this->exigirEditorDoLocal($feature);
        $copia = MundoArquivo::lugarParaArquivo($feature);
        $feature->delete();

        return response()->json(['ok' => true, 'restaurar' => $copia]);
    }

    /** Desfazer uma exclusão: recria o lugar com NPCs, lojas e itens. */
    public function restoreFeature(Request $request, World $world): JsonResponse
    {
        $this->exigirEditor($world);
        $d = $request->validate(MundoArquivo::regrasLugarArquivo('feature.', (int) $world->dimension));
        $era = $world->eraOu($request->input('era'));
        if ($era->features()->count() >= self::MAX_LOCAIS) {
            abort(422, 'Esta era do mapa chegou ao limite de ' . self::MAX_LOCAIS . ' lugares.');
        }
        $f = MundoArquivo::criarLugar($world, $d['feature'], $era->id);
        abort_unless($f, 422, 'Lugar inválido.');
        $world->touch();

        return response()->json($this->full($f), 201);
    }

    // ---- Mapas de cidade e de dungeon ----------------------------------

    /** Cria (ou devolve, se já existe) o mapa detalhado de um lugar: cidade ou dungeon. */
    public function storeSubmapa(Request $request, Feature $feature): JsonResponse
    {
        $world = $feature->world;
        $this->exigirEditor($world);
        $d = $request->validate(['tipo' => 'required|in:cidade,dungeon']);
        $sub = World::where('pai_feature_id', $feature->id)->first();
        if (! $sub) {
            $nome = trim((string) $feature->name) ?: 'Lugar sem nome';
            $sub = new World([
                'name' => Str::limit($nome . ($d['tipo'] === 'dungeon' ? ' (dungeon)' : ' (cidade)'), 80, ''),
                'description' => $d['tipo'] === 'dungeon'
                    ? 'Dungeon de ' . $nome . ', em ' . $world->name . '. Use regiões para as salas, estradas para os corredores e ruínas, torres e fenômenos para o que houver dentro.'
                    : 'Mapa da cidade de ' . $nome . ', em ' . $world->name . '. Use regiões para os bairros, estradas para as ruas e vilas e torres para as construções.',
            ]);
            $sub->user_id = $world->user_id;
            $sub->dimension = 100;
            $sub->pai_feature_id = $feature->id;
            $sub->tipo_mapa = $d['tipo'];
            if ($d['tipo'] === 'dungeon') {
                $sub->theme = Aparencia::normalizar(['fundo' => 'noite', 'estilo' => 'pergaminho', 'cores' => [
                    'terra' => '#8a8378', 'montanha' => '#5a544c', 'agua' => '#3c5560', 'ilha' => '#8a8378',
                    'estrada' => '#6b5f50', 'floresta' => '#3f5a3a', 'regiao' => '#7a2a22',
                ], 'escala' => ['km' => 0.003, 'unidade' => 'km', 'ritmo' => 10]]);
            } else {
                $sub->theme = Aparencia::normalizar(['escala' => ['km' => 0.01, 'unidade' => 'km', 'ritmo' => 20]]);
            }
            $sub->save();
        }

        return response()->json(['id' => $sub->id, 'tipo' => $sub->tipo_mapa, 'url' => route('plugins.worldbuilder.show', $sub)], 201);
    }

    // ---- Eras (versões do mundo no tempo) -----------------------------

    /** Nova era: vazia ou copiando todos os lugares (com NPCs, lojas e itens) de outra era. */
    public function storeEra(Request $request, World $world): JsonResponse
    {
        $this->exigirEditor($world);
        $d = $request->validate([
            'name' => 'required|string|max:80',
            'periodo' => 'nullable|string|max:80',
            'description' => 'nullable|string|max:2000',
            'copiar' => 'nullable|integer',
        ]);
        abort_if($world->eras()->count() >= self::MAX_ERAS, 422, 'Este mundo chegou ao limite de ' . self::MAX_ERAS . ' eras.');
        $origem = isset($d['copiar']) ? $world->eras()->whereKey($d['copiar'])->first() : null;
        $era = DB::transaction(function () use ($world, $d, $origem) {
            $era = $world->eras()->create([
                'name' => $d['name'], 'periodo' => $d['periodo'] ?? null, 'description' => $d['description'] ?? null,
                'ordem' => ((int) $world->eras()->max('ordem')) + 1,
            ]);
            if ($origem) {
                foreach ($origem->features()->with(['npcs', 'shops', 'items'])->orderBy('id')->get() as $f) {
                    MundoArquivo::criarLugar($world, MundoArquivo::lugarParaArquivo($f), $era->id);
                }
            }

            return $era;
        });
        $world->touch();

        return response()->json(['era' => $era->paraJson(), 'world' => $this->mundoJson($world, $world->papel($request->user()))], 201);
    }

    public function updateEra(Request $request, Era $era): JsonResponse
    {
        $world = $era->world;
        $this->exigirEditor($world);
        $d = $request->validate([
            'name' => 'sometimes|required|string|max:80',
            'periodo' => 'sometimes|nullable|string|max:80',
            'description' => 'sometimes|nullable|string|max:2000',
            'mover' => 'sometimes|in:antes,depois',
        ]);
        $era->fill(array_intersect_key($d, array_flip(['name', 'periodo', 'description'])));
        $era->save();
        if (isset($d['mover'])) {
            // troca de lugar com a vizinha na linha do tempo e renumera tudo
            $lista = $world->eras()->get()->values();
            $i = $lista->search(fn (Era $e) => $e->id === $era->id);
            $j = $d['mover'] === 'antes' ? $i - 1 : $i + 1;
            if ($j >= 0 && $j < $lista->count()) {
                $ordem = $lista->all();
                [$ordem[$i], $ordem[$j]] = [$ordem[$j], $ordem[$i]];
                foreach ($ordem as $k => $e) {
                    $e->update(['ordem' => $k]);
                }
            }
        }
        $world->touch();

        return response()->json(['world' => $this->mundoJson($world, $world->papel($request->user()))]);
    }

    public function destroyEra(Request $request, Era $era): JsonResponse
    {
        $world = $era->world;
        $this->exigirEditor($world);
        abort_if($world->eras()->count() <= 1, 422, 'O mundo precisa ter pelo menos uma era.');
        DB::transaction(fn () => $era->delete());
        $world->touch();

        return response()->json(['world' => $this->mundoJson($world, $world->papel($request->user()))]);
    }

    // ---- NPCs ---------------------------------------------------------

    public function storeNpc(Request $request, Feature $feature): JsonResponse
    {
        $this->exigirEditorDoLocal($feature);

        $data = $request->validate([
            'name' => 'required|string|max:80',
            'role' => 'nullable|string|max:80',
            'description' => 'nullable|string|max:2000',
            'shop_id' => 'nullable|integer',
        ]);
        $this->checkShop($feature, $data['shop_id'] ?? null);
        $this->limiteFilhos($feature, 'npcs');

        $feature->npcs()->create($data);

        return response()->json($this->full($feature), 201);
    }

    public function destroyNpc(Npc $npc): JsonResponse
    {
        $feature = $npc->feature;
        $this->exigirEditorDoLocal($feature);
        $npc->delete();

        return response()->json($this->full($feature));
    }

    // ---- Lojas --------------------------------------------------------

    public function storeShop(Request $request, Feature $feature): JsonResponse
    {
        $this->exigirEditorDoLocal($feature);

        if (! in_array($feature->type, ['city', 'village'], true)) {
            abort(422, 'Lojas só existem em cidades e vilas.');
        }

        $data = $request->validate([
            'name' => 'required|string|max:80',
            'description' => 'nullable|string|max:2000',
        ]);
        $this->limiteFilhos($feature, 'shops');

        $feature->shops()->create($data);

        return response()->json($this->full($feature), 201);
    }

    public function destroyShop(Shop $shop): JsonResponse
    {
        $feature = $shop->feature;
        $this->exigirEditorDoLocal($feature);
        $shop->delete();

        return response()->json($this->full($feature));
    }

    // ---- Itens --------------------------------------------------------

    public function storeItem(Request $request, Feature $feature): JsonResponse
    {
        $this->exigirEditorDoLocal($feature);

        $data = $request->validate([
            'name' => 'required|string|max:80',
            'description' => 'nullable|string|max:2000',
            'price' => 'nullable|integer|min:0|max:100000000',
            'quantity' => 'nullable|integer|min:1|max:100000',
            'shop_id' => 'nullable|integer',
        ]);
        $this->checkShop($feature, $data['shop_id'] ?? null);
        $this->limiteFilhos($feature, 'items');

        $data['price'] ??= 0;
        $data['quantity'] ??= 1;
        $feature->items()->create($data);

        return response()->json($this->full($feature), 201);
    }

    public function destroyItem(Item $item): JsonResponse
    {
        $feature = $item->feature;
        $this->exigirEditorDoLocal($feature);
        $item->delete();

        return response()->json($this->full($feature));
    }
}
