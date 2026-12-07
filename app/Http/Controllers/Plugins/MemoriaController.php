<?php

namespace App\Http\Controllers\Plugins;

use App\Http\Controllers\Controller;
use App\Plugins\Memoria\Acervo;
use App\Plugins\Memoria\Estado;
use App\Plugins\Memoria\Pontuacao;
use App\Plugins\Memoria\Repeticao;
use Illuminate\Http\Request;

/**
 * Plugin Memória dentro do Work Flower: treino de memória com trechos de domínio público, revisão espaçada e
 * exercícios (span de dígitos, n-back, palácio da memória…). Portado do site antigo do Memória; os dados ficam
 * na conta do Work Flower (App\Plugins\Memoria\Estado). Páginas em resources/views/plugins/memoria; aba em
 * /plugins/memoria (AbasController) e cartões no quadro ("+ Bloco" › Plugins).
 */
class MemoriaController extends Controller
{
    public const COMODOS = ['Porta de entrada', 'Sala de estar', 'Estante de livros', 'Cozinha', 'Escada', 'Quarto', 'Banheiro', 'Varanda', 'Quintal', 'Sótão'];

    public const SIGLAS = ['ONU', 'IBGE', 'NASA', 'USP', 'CPF', 'ENEM', 'SUS', 'PIX', 'FIFA', 'UNESCO', 'OMS', 'CEP', 'MEC', 'INSS',
        'FGTS', 'PIB', 'DNA', 'HTML', 'URL', 'GPS', 'CNH', 'UTI', 'OAB', 'STF', 'IPTU', 'ABNT', 'NBA', 'BBC', 'UFO', 'PDF', 'WWW', 'IBM', 'ONG', 'TV', 'CD', 'DVD'];

    private function e(Request $r): Estado
    {
        return Estado::de($r->user());
    }

    public function painel(Request $request)
    {
        $e = $this->e($request);
        $perfil = $e->perfil();
        $tent = $e->tentativas();
        $porTipo = $tent->groupBy('tipo')->map(fn ($g) => (object) ['vezes' => $g->count(), 'media' => $g->avg('nota'), 'melhor' => $g->max('nota')]);
        $desde = now()->startOfDay()->subDays(13);
        $dias = $tent->filter(fn ($t) => $t->created_at->gte($desde))->groupBy(fn ($t) => $t->created_at->format('Y-m-d'))->map->sum('pontos');
        $grafico = collect(range(0, 13))->map(function ($i) use ($desde, $dias) {
            $d = $desde->copy()->addDays($i);

            return ['dia' => $d->format('d/m'), 'sem' => mb_substr($d->translatedFormat('D'), 0, 3), 'pontos' => (int) ($dias[$d->format('Y-m-d')] ?? 0)];
        });
        $curva = array_fill(0, 12, [0, 0]);
        $tent->where('exercicio', 'posicao-serial')->take(50)->each(function ($t) use (&$curva) {
            foreach (array_slice((array) ($t->detalhes['posicoes'] ?? []), 0, 12) as $i => $ok) {
                $curva[$i][0] += $ok ? 1 : 0;
                $curva[$i][1]++;
            }
        });
        $rev = $e->revisoes();

        return view('plugins.memoria.painel', [
            'u' => $perfil,
            'nivel' => Pontuacao::progressoNivel($perfil->pontos),
            'porTipo' => $porTipo,
            'grafico' => $grafico,
            'curva' => array_map(fn ($c) => $c[1] ? round(100 * $c[0] / $c[1]) : null, $curva),
            'vencidas' => $rev->filter->vencida()->count(),
            'estudados' => $rev->count(),
            'recentes' => $tent->take(8),
            'posSemana' => null,
        ]);
    }

    public function textos(Request $request)
    {
        $genero = $request->query('genero');
        $trechos = Acervo::todos()->when($genero, fn ($c) => $c->where('genero', $genero));
        $revisoes = $this->e($request)->revisoes();

        return view('plugins.memoria.textos.index', compact('trechos', 'revisoes', 'genero'));
    }

    public function texto(Request $request, string $slug)
    {
        $t = Acervo::achar($slug) ?? abort(404);
        $revisao = $this->e($request)->revisao($slug);
        $modo = $request->query('modo', 'curto');
        if (! array_key_exists($modo, config('plugin_memoria.modos'))) {
            $modo = 'curto';
        }

        return view('plugins.memoria.textos.ver', compact('t', 'revisao', 'modo'));
    }

    public function responder(Request $request, string $slug)
    {
        $t = Acervo::achar($slug) ?? abort(404);
        $dados = $request->validate([
            'resposta' => ['nullable', 'string', 'max:' . Pontuacao::MAX_RESPOSTA],
            'modo' => ['required', 'in:' . implode(',', array_keys(config('plugin_memoria.modos')))],
            'avaliacao' => ['required', 'in:literal,ideias,melhor'],
            'distracao_acertos' => ['nullable', 'integer', 'min:0', 'max:60'],
        ]);
        $resposta = (string) ($dados['resposta'] ?? '');
        $lit = Pontuacao::literal($t['texto'], $resposta);
        $ide = Pontuacao::ideias($t['ideias'], $resposta);
        $nota = match ($dados['avaliacao']) {
            'literal' => $lit['nota'],
            'ideias' => $ide['nota'],
            default => max($lit['nota'], $ide['nota']),
        };
        $e = $this->e($request);
        $revisao = $e->revisao($slug);
        $vencida = $revisao && $revisao->vencida();
        $modo = $dados['modo'];
        if ($modo === 'revisao' && ! $vencida) {
            $modo = 'curto';
        }
        $pontos = Pontuacao::pontosTexto($nota, $modo, $t['palavras']);
        $e->registrar([
            'exercicio' => 'texto', 'tipo' => config("plugin_memoria.modos.$modo.tipo"), 'trecho' => $slug, 'modo' => $modo,
            'nota' => $nota, 'pontos' => $pontos,
            'detalhes' => ['literal' => $lit['nota'], 'ideias' => $ide['nota'], 'avaliacao' => $dados['avaliacao'], 'distracao' => $dados['distracao_acertos'] ?? null],
        ]);
        if (! $revisao || $vencida) {
            $revisao = $e->agendar($slug, $nota);
        }

        return response()->json([
            'literal' => $lit, 'ideias' => $ide, 'nota' => $nota, 'texto' => $t['texto'],
            'salvo' => true, 'pontos' => $pontos, 'modo_contado' => $modo,
            'proxima' => [
                'quando' => $revisao->proxima_em->translatedFormat('d/m \à\s H:i'),
                'em' => Repeticao::descreverIntervalo($revisao->intervalo_min),
                'caixa' => $revisao->caixa(),
            ],
            'total' => $e->perfil()->pontos,
        ]);
    }

    public function revisar(Request $request)
    {
        $rev = $this->e($request)->revisoes()->filter(fn ($r) => Acervo::achar($r->trecho))->sortBy(fn ($r) => $r->proxima_em->timestamp);
        $vencidas = $rev->filter->vencida()->values();
        $proximas = $rev->reject->vencida()->take(12)->values();

        return view('plugins.memoria.textos.revisar', compact('vencidas', 'proximas'));
    }

    public function coringas(Request $request)
    {
        $coringas = config('plugin_memoria.coringas');
        $melhores = $this->e($request)->tentativas()->where('exercicio', '!=', 'texto')->groupBy('exercicio')
            ->map(fn ($g) => (object) ['melhor' => $g->max('nota'), 'vezes' => $g->count()]);

        return view('plugins.memoria.coringas.index', compact('coringas', 'melhores'));
    }

    public function coringa(Request $request, string $slug)
    {
        $c = config("plugin_memoria.coringas.$slug") ?? abort(404);
        abort_unless(view()->exists("plugins.memoria.coringas.$slug"), 404);

        return view("plugins.memoria.coringas.$slug", ['c' => $c + ['slug' => $slug], 'dados' => $this->dados($request, $slug)]);
    }

    private function dados(Request $request, string $slug): array
    {
        $banco = Acervo::palavras();

        return match ($slug) {
            'palacio' => ['palavras' => $banco->random(8)->pluck('p')->values(), 'comodos' => array_slice(self::COMODOS, 0, 8)],
            'chunking' => ['siglas' => self::SIGLAS],
            'pares' => ['pares' => $banco->random(16)->pluck('p')->chunk(2)->map(fn ($c) => $c->values())->values()],
            'posicao-serial' => ['palavras' => $banco->random(12)->pluck('p')->values()],
            'reconhecimento' => (function () use ($banco) {
                $todas = $banco->random(24)->pluck('p')->values();

                return ['estudo' => $todas->slice(0, 12)->values(), 'novas' => $todas->slice(12)->values()];
            })(),
            'pratica-recuperacao' => $this->lacunas($request),
            'lista-livros' => (function () {
                $t = Acervo::todos()->filter(fn ($t) => $t['palavras'] >= 30)->random();
                preg_match_all('/[\p{L}]+/u', $t['texto'], $m);
                $pal = collect($m[0])->filter(fn ($p) => mb_strlen($p) >= 5 && mb_strtolower($p) === $p)->unique()->shuffle()->take(10)->values();

                return ['palavras' => $pal, 'autor' => $t['autor'], 'obra' => $t['obra']];
            })(),
            default => [],
        };
    }

    private function lacunas(Request $request): array
    {
        $estudados = $this->e($request)->revisoes()->keys();
        $slug = $estudados->isNotEmpty() ? $estudados->random() : null;
        $t = ($slug ? Acervo::achar($slug) : null) ?? Acervo::todos()->random();
        $partes = preg_split('/(\s+)/u', $t['texto'], -1, PREG_SPLIT_DELIM_CAPTURE);
        $candidatas = [];
        foreach ($partes as $i => $p) {
            if (preg_match('/^([\p{L}]{5,})([^\p{L}]*)$/u', $p)) {
                $candidatas[] = $i;
            }
        }
        shuffle($candidatas);
        $escolhidas = array_flip(array_slice($candidatas, 0, min(8, max(3, intdiv(count($candidatas), 3)))));
        $saida = [];
        foreach ($partes as $i => $p) {
            if (isset($escolhidas[$i]) && preg_match('/^([\p{L}]+)(.*)$/u', $p, $m)) {
                $saida[] = ['lacuna' => $m[1], 'resto' => $m[2]];
            } else {
                $saida[] = ['texto' => $p];
            }
        }

        return ['partes' => $saida, 'autor' => $t['autor'], 'obra' => $t['obra'], 'slug' => $t['slug'], 'estudado' => (bool) $slug];
    }

    public function resultado(Request $request, string $slug)
    {
        $c = config("plugin_memoria.coringas.$slug") ?? abort(404);
        $dados = $request->validate(['nota' => ['required', 'integer', 'min:0', 'max:100'], 'detalhes' => ['nullable', 'array']]);
        $detalhes = $dados['detalhes'] ?? [];
        if (strlen((string) json_encode($detalhes)) > 4000) {
            $detalhes = [];
        }
        $pontos = Pontuacao::pontosCoringa((int) $dados['nota'], (float) $c['peso']);
        $tipo = ($slug === 'span-digitos' && ($detalhes['modo'] ?? '') === 'inverso') ? 'trabalho' : $c['tipo'];
        $e = $this->e($request);
        $e->registrar(['exercicio' => $slug, 'tipo' => $tipo, 'nota' => (int) $dados['nota'], 'pontos' => $pontos, 'detalhes' => $detalhes]);
        $melhor = $e->tentativas()->where('exercicio', $slug)->max('nota');

        return response()->json(['salvo' => true, 'pontos' => $pontos, 'total' => $e->perfil()->pontos, 'melhor' => (int) $melhor]);
    }

    public function ciencia()
    {
        return view('plugins.memoria.site.ciencia');
    }

    public function fontes()
    {
        return view('plugins.memoria.site.fontes', ['porGenero' => Acervo::todos()->sortBy('ano')->groupBy('genero_nome')]);
    }
}
