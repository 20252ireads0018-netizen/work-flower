<?php

namespace App\Http\Controllers\Plugins;

use App\Http\Controllers\Controller;
use App\Models\ArmazenamentoDestino;
use App\Models\DiversoDado;
use App\Plugins\Worldbuilder\Models\World;
use App\Support\AbasRetiradas;
use App\Support\Armazenamento\GoogleDrive;
use App\Support\Plugins;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Throwable;

/**
 * "Inspiração dinâmica": trechos que aparecem flutuando na Mesa de Escrita, no Livro e no Canto de Escrita
 * sem a pessoa escolher cada texto. GET /plugins/mesa-escrita/inspiracao-dinamica?fontes=mundo,mesa,campos,drive&sem=lab:3
 *
 * Fontes (todas da própria conta):
 *   mundo  — Worldbuilder: lugares do mapa (features com descrição), NPCs, eras e o resumo de cada mundo
 *   mesa   — outros textos da Mesa de Escrita, livros (cenas) e textos do Canto de Escrita
 *   campos — blocos de texto do quadro do Work Flower
 *   drive  — Documentos Google da pasta Work Flower no Drive (se conectado)
 * Resposta: [{fonte, origem, titulo, texto}] embaralhada; guardada 10 min por pessoa (o Drive, 30 min).
 */
class InspiracaoDinamicaController extends Controller
{
    public const FONTES = ['mundo', 'mesa', 'campos', 'drive'];

    private const MAX_TRECHO = 320;

    public function index(Request $request): JsonResponse
    {
        $u = $request->user();
        $pedidas = array_values(array_intersect(self::FONTES, explode(',', (string) $request->query('fontes', implode(',', self::FONTES)))));
        $sem = (string) $request->query('sem', ''); // o texto aberto agora não inspira a si mesmo
        // arquivos do Drive escolhidos pela pessoa (sem escolha: sorteia documentos da pasta Work Flower)
        $driveIds = array_slice(array_values(array_filter(explode(',', (string) $request->query('drive', '')), fn ($id) => preg_match('/^[A-Za-z0-9_-]{10,100}$/', $id))), 0, 12);
        $todos = [];
        foreach ($pedidas as $f) {
            $chave = 'insp-din:'.$u->id.':'.$f.($f === 'drive' && $driveIds ? ':'.md5(implode(',', $driveIds)) : '');
            $lista = Cache::remember($chave, $f === 'drive' ? 1800 : 600, fn () => match ($f) {
                'mundo' => self::doMundo($u),
                'mesa' => self::daMesa($u),
                'campos' => self::dosCampos($u),
                'drive' => self::doDrive($u, $driveIds),
            });
            foreach ($lista as $t) {
                if ($sem === '' || ($t['ref'] ?? '') !== $sem) {
                    unset($t['ref']);
                    $todos[] = $t;
                }
            }
        }
        shuffle($todos);

        // rodízio: guarda o que já apareceu para esta pessoa e prefere o que ainda não apareceu,
        // assim recarregar a página não traz sempre os mesmos trechos (principalmente dos PDFs)
        $chaveVistos = 'insp-din-vistos:'.$u->id;
        $vistos = array_flip((array) Cache::get($chaveVistos, []));
        $novos = $repetidos = [];
        foreach ($todos as $t) {
            if (isset($vistos[md5($t['texto'])])) {
                $repetidos[] = $t;
            } else {
                $novos[] = $t;
            }
        }
        $saida = array_slice(array_merge($novos, $repetidos), 0, 60);
        shuffle($saida);
        $lista = array_merge(array_keys($vistos), array_map(fn ($t) => md5($t['texto']), $saida));
        Cache::put($chaveVistos, array_slice(array_values(array_unique($lista)), -max(120, (int) (count($todos) * 0.8))), 86400);

        return response()->json($saida);
    }

    /** Lugares, NPCs, eras e mundos do Worldbuilder (os que a pessoa criou ou em que joga). */
    private static function doMundo($u): array
    {
        $out = [];
        $mundos = World::query()->where('user_id', $u->id)
            ->orWhereHas('players', fn ($q) => $q->where('users.id', $u->id))
            ->with([
                // tudo numa leva só (antes eram 2 consultas extras por mundo: eras e NPCs)
                'features' => fn ($q) => $q->whereNotNull('description')->where('description', '!=', ''),
                'features.npcs' => fn ($q) => $q->whereNotNull('description')->where('description', '!=', ''),
                'eras' => fn ($q) => $q->whereNotNull('description'),
            ])
            ->limit(20)->get();
        foreach ($mundos as $w) {
            if (trim((string) $w->description) !== '') {
                $out[] = self::trecho('mundo', $w->name, 'Mundo', $w->description);
            }
            foreach ($w->features as $f) {
                if (! ($f->secret ?? false) || (int) $w->user_id === (int) $u->id) {
                    $out[] = self::trecho('mundo', $w->name, $f->name ?: 'Lugar', $f->description);
                }
            }
            foreach ($w->eras->take(20) as $x) {
                $out[] = self::trecho('mundo', $w->name, 'Era · '.$x->name, $x->description);
            }
            foreach ($w->features->flatMap->npcs->take(40) as $x) {
                $out[] = self::trecho('mundo', $w->name, trim($x->name.($x->role ? ' · '.$x->role : '')), $x->description);
            }
        }

        return array_values(array_filter($out));
    }

    /** Outros textos da Mesa (laboratórios "escrita"), cenas dos livros e textos do Canto de Escrita. */
    private static function daMesa($u): array
    {
        $out = [];
        foreach (array_slice(Plugins::ler($u, 'mesa-escrita', 'labs', []), -30) as $p) {
            if (($p['area'] ?? '') !== 'escrita') {
                continue;
            }
            $d = Plugins::ler($u, 'mesa-escrita', 'lab.'.$p['id']);
            $html = '';
            try {
                $bruto = json_decode(base64_decode((string) ($d['dados']['b64'] ?? ''), true) ?: '', true);
                $html = (string) ($bruto['html'] ?? '');
            } catch (Throwable) {
            }
            foreach (self::paragrafos($html, 3) as $par) {
                $out[] = self::trecho('mesa', 'Mesa de Escrita', $p['titulo'] ?? 'Texto', $par, 'lab:'.$p['id']);
            }
        }
        foreach (array_slice(Plugins::ler($u, 'livro', 'docs', []), -20) as $l) {
            $d = Plugins::ler($u, 'livro', 'doc.'.$l['id']);
            foreach (array_slice((array) ($d['dados']['capitulos'] ?? []), 0, 40) as $cap) {
                foreach ((array) ($cap['cenas'] ?? []) as $c) {
                    $texto = trim(implode(' ', array_filter([$c['detalhes'] ?? '', $c['intencao'] ?? '', strip_tags((string) ($c['texto'] ?? ''))])));
                    if ($texto !== '') {
                        $out[] = self::trecho('mesa', $l['titulo'] ?? 'Livro', $c['titulo'] ?? 'Cena', $texto, 'livro:'.$l['id']);
                    }
                }
            }
        }
        foreach (array_slice(Plugins::ler($u, 'inspiracao', 'docs', []), -20) as $c) {
            $d = Plugins::ler($u, 'inspiracao', 'doc.'.$c['id']);
            $t = is_array($d['dados'] ?? null) ? (string) ($d['dados']['texto'] ?? '') : (string) ($d['dados'] ?? '');
            foreach (self::paragrafos(nl2br(e($t)), 2) as $par) {
                $out[] = self::trecho('mesa', 'Canto de Escrita', $c['titulo'] ?? 'Texto', $par, 'canto:'.$c['id']);
            }
        }

        return array_values(array_filter($out));
    }

    /** Blocos de texto do quadro do Work Flower (todas as áreas guardadas em diverso_dados). */
    private static function dosCampos($u): array
    {
        $out = [];
        foreach (DiversoDado::where('user_id', $u->id)->limit(20)->get(['chave', 'valor']) as $linha) {
            $e = AbasRetiradas::decodificar($linha->valor);
            foreach ((array) ($e->blocos ?? []) as $b) {
                if (($b->tipo ?? '') === 'texto' && is_object($b->dados ?? null)) {
                    foreach (self::paragrafos((string) ($b->dados->texto ?? ''), 2) as $par) {
                        $out[] = self::trecho('campos', 'Work Flower', $b->titulo ?? 'Texto', $par);
                    }
                }
            }
        }

        return array_values(array_filter($out));
    }

    /** Documentos Google da pasta Work Flower (o Drive só deixa o site ver o que ele criou ou recebeu). */
    private static function doDrive($u, array $ids = []): array
    {
        $destino = ArmazenamentoDestino::where('user_id', $u->id)->where('tipo', 'gdrive')->orderBy('id')->first();
        if (! $destino || ! GoogleDrive::configurado()) {
            return [];
        }
        $out = [];
        try {
            $drive = new GoogleDrive($destino);
            if ($ids) {
                $docs = [];
                foreach ($ids as $id) {
                    try {
                        $i = $drive->info($id);
                        if (empty($i['trashed'])) {
                            $docs[] = ['id' => $id, 'nome' => (string) ($i['name'] ?? 'Arquivo'), 'mime' => (string) ($i['mimeType'] ?? '')];
                        }
                    } catch (Throwable) {
                        // arquivo apagado ou sem permissão: segue com os outros
                    }
                }
                $porDoc = max(12, intdiv(160, max(1, count($docs))));
            } else {
                $docs = array_values(array_filter($drive->listar('', 60), fn ($f) => self::legivel($f['mime'])));
                shuffle($docs);
                $docs = array_slice($docs, 0, 8);
                $porDoc = 20;
            }
            foreach ($docs as $doc) {
                if (! self::legivel($doc['mime'])) {
                    continue;
                }
                try {
                    // PDF e Word passam por uma conversão no Google: guarda o texto por 1 dia por arquivo
                    $txt = in_array($doc['mime'], GoogleDrive::CONVERTIVEIS, true)
                        ? Cache::remember('insp-din-txt:'.$u->id.':'.$doc['id'], 86400, fn () => mb_substr($drive->texto($doc['id'], $doc['mime']), 0, 200000))
                        : $drive->texto($doc['id'], $doc['mime']);
                } catch (Throwable) {
                    continue;
                }
                foreach (self::paragrafos(nl2br(e(mb_substr($txt, 0, 80000))), $porDoc) as $par) {
                    $out[] = self::trecho('drive', 'Google Drive', $doc['nome'], $par);
                }
            }
        } catch (Throwable) {
            return []; // Drive fora do ar ou permissão revogada: só fica sem essa fonte
        }

        return $out;
    }

    /** Tipos de arquivo do Drive de onde dá para tirar texto. */
    public static function legivel(string $mime): bool
    {
        return in_array($mime, ['application/vnd.google-apps.document', 'text/plain', 'text/markdown', 'text/x-markdown'], true)
            || in_array($mime, GoogleDrive::CONVERTIVEIS, true);
    }

    /** Até $max parágrafos com conteúdo (sorteados), sem HTML. */
    private static function paragrafos(string $html, int $max): array
    {
        $txt = html_entity_decode(strip_tags(preg_replace('/<\s*(br|\/p|\/div|\/h\d|\/li)\b[^>]*>/i', "\n", $html)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $pars = array_values(array_filter(array_map('trim', preg_split('/\n+/', $txt)), fn ($p) => mb_strlen($p) >= 40));
        shuffle($pars);

        return array_slice($pars, 0, $max);
    }

    private static function trecho(string $fonte, ?string $origem, ?string $titulo, ?string $texto, string $ref = ''): ?array
    {
        $t = trim(preg_replace('/\s+/u', ' ', strip_tags((string) $texto)));
        if ($t === '') {
            return null;
        }

        return [
            'fonte' => $fonte,
            'origem' => Str::limit(trim((string) $origem), 60, ''),
            'titulo' => Str::limit(trim((string) $titulo), 80, ''),
            'texto' => Str::limit($t, self::MAX_TRECHO, '…'),
            'ref' => $ref,
        ];
    }
}
