<?php

namespace App\Support;

/**
 * Cartões FIXOS de uma área do sistema (Treinos, Dietas, Água, Livros, Lançamentos...) quando a aba ou a área é levada
 * para outra (MoverCartoes).
 *
 * Os cartões fixos só existem na página da própria área (corpo.js, mente.js, carteira.js). Para chegarem ao destino com
 * a forma original e funcionando, cada cartão fixo vai como um cartão ativo próprio (tipo "vivo", dados.fixo = true), no
 * mesmo lugar, com as mesmas cores e os mesmos dados: assim dá para arrastar, redimensionar e organizar no destino.
 * Os que conversam entre si (editar um treino na lista abre o formulário ao lado) se avisam pelo quadro.js (JUNTOS).
 *
 * De 23 a 28/12/2026 ia UM cartão por aba (bid = ABA) e os cartões ficavam presos dentro dele. separarConta() troca
 * esses pelos cartões soltos ao abrir a área.
 *
 * De 20 a 23/12/2026 eles iam como cópia em tabelas, listas e textos (cartoes()). consertarConta() troca essas cópias
 * pelo cartão ativo; por isso a montagem das cópias continua aqui (é com ela que se sabe se a cópia foi editada).
 */
class FixosEmCartoes
{
    /** Linhas por tabela (o resto fica na área de origem; o título avisa). */
    public const MAX_LINHAS = 400;

    /** Anotações viram um cartão de texto cada; acima disso, ficam só na Mente. */
    public const MAX_NOTAS = 60;

    private const REFEICOES = ['cafe' => 'Café da manhã', 'almoco' => 'Almoço', 'lanche' => 'Lanche', 'jantar' => 'Jantar'];

    private const DIAS = ['seg' => 'Seg', 'ter' => 'Ter', 'qua' => 'Qua', 'qui' => 'Qui', 'sex' => 'Sex', 'sab' => 'Sáb', 'dom' => 'Dom'];

    /** "Cartão" que representava a aba inteira num cartão ativo (o mesmo nome em quadro.js); ver separar(). */
    public const ABA = '_aba';

    /** Título de cada cartão fixo no destino. */
    private const TITULOS = [
        'tarefa-form' => 'Nova tarefa', 'tarefa-lista' => 'Tarefas',
        'semana' => 'Semana', 'treino-form' => 'Novo treino', 'treino-lista' => 'Meus treinos', 'carga-nova' => 'Nova carga', 'carga-lista' => 'Exercícios e cargas',
        'dieta-resumo' => 'Resumo do plano', 'dieta-plano' => 'Refeições', 'agua-hoje' => 'Água de hoje', 'agua-meta' => 'Meta e atalhos', 'agua-semana' => 'Últimos 7 dias',
        'cal-registrar' => 'Registrar alimento', 'cal-resumo' => 'Resumo de hoje', 'cal-diario' => 'Diário de hoje', 'metas' => 'Metas',
        'livro-lista' => 'Biblioteca', 'livro-leitor' => 'Leitor', 'livro-destaques' => 'Destaques e marcadores',
        'est-novo' => 'Estudei hoje', 'est-cursos' => 'Cursos', 'est-revisar' => 'Para revisar', 'est-lista' => 'Conteúdos estudados',
        'nota-lista' => 'Anotações', 'nota-editor' => 'Editor',
        'fac-semana' => 'Semana', 'fac-disc-form' => 'Nova disciplina', 'fac-disc' => 'Disciplinas', 'fac-aval' => 'Provas e trabalhos',
        'cart-resumo' => 'Visão geral', 'cart-contas' => 'Contas e bancos', 'cart-novo' => 'Novo lançamento', 'cart-cats' => 'Gastos por categoria',
        'cart-relatorio' => 'Relatório de gastos', 'cart-portfolio' => 'Portfólio',
        'inv-resumo' => 'Resultado dos investimentos', 'inv-novo' => 'Novo ativo', 'inv-lista' => 'Meus ativos', 'inv-radar' => 'Radar: oportunidades para acompanhar',
        'inv-renda' => 'Renda passiva, indicadores e alocação', 'inv-filtro' => 'Filtro de ativos', 'inv-simulador' => 'Simulador', 'projetos' => 'Projetos',
        'neg-negocios' => 'Meus negócios', 'neg-resumo' => 'Resumo do mês', 'neg-lanc' => 'Lançar venda ou custo', 'neg-caixa' => 'Fluxo de caixa',
        'neg-dash' => 'Dashboard', 'neg-conexoes' => 'Marketplaces e tráfego', 'neg-api' => 'Conectar seu sistema', 'cli-lista' => 'Clientes',
        'doc-lista' => 'Documentos', 'doc-editor' => 'Editor', 'doc-previa' => 'Prévia',
    ];

    /** Posição padrão dos cartões fixos: a mesma de PADRAO em corpo.js, mente.js e carteira.js. [x, y, w, h] */
    public const PADRAO = [
        'corpo' => [
            'tarefas' => ['tarefa-form' => [0, 0, 340, 600], 'tarefa-lista' => [356, 0, 732, 520]],
            'treinos' => ['semana' => [0, 0, 1088, 250], 'treino-form' => [0, 266, 380, 600], 'treino-lista' => [396, 266, 692, 600]],
            'cargas' => ['carga-nova' => [0, 0, 340, 360], 'carga-lista' => [356, 0, 732, 580]],
            'dietas' => ['dieta-resumo' => [0, 0, 340, 420], 'dieta-plano' => [356, 0, 732, 660]],
            'agua' => ['agua-hoje' => [0, 0, 420, 520], 'agua-meta' => [436, 0, 300, 380], 'agua-semana' => [752, 0, 336, 380]],
            'calorias' => ['cal-registrar' => [0, 0, 380, 560], 'cal-resumo' => [396, 0, 692, 380], 'cal-diario' => [396, 396, 692, 420]],
            'metas' => ['metas' => [0, 0, 560, 480]],
        ],
        'mente' => [
            'tarefas' => ['tarefa-form' => [0, 0, 340, 440], 'tarefa-lista' => [356, 0, 732, 520]],
            'livros' => ['livro-lista' => [0, 0, 340, 640], 'livro-leitor' => [356, 0, 732, 760], 'livro-destaques' => [0, 656, 340, 560]],
            'estudos' => ['est-novo' => [0, 0, 340, 420], 'est-cursos' => [0, 436, 340, 380], 'est-revisar' => [356, 0, 732, 320], 'est-lista' => [356, 336, 732, 480]],
            'notas' => ['nota-lista' => [0, 0, 340, 640], 'nota-editor' => [356, 0, 732, 640]],
            'faculdade' => ['fac-semana' => [0, 0, 1088, 300], 'fac-disc-form' => [0, 316, 340, 640], 'fac-disc' => [356, 316, 732, 300], 'fac-aval' => [356, 632, 732, 440]],
        ],
        'carteira' => [
            'tarefas' => ['tarefa-form' => [0, 0, 340, 440], 'tarefa-lista' => [356, 0, 732, 520]],
            'carteira' => ['cart-resumo' => [0, 0, 1088, 150], 'cart-contas' => [0, 166, 340, 460], 'cart-novo' => [356, 166, 340, 460], 'cart-cats' => [712, 166, 376, 460],
                'cart-relatorio' => [0, 642, 1088, 560], 'cart-portfolio' => [0, 1218, 540, 230]],
            'invest' => ['inv-resumo' => [0, 0, 1088, 230], 'inv-novo' => [0, 246, 340, 640], 'inv-lista' => [356, 246, 732, 640], 'inv-radar' => [0, 902, 1088, 380],
                'inv-renda' => [0, 1298, 1088, 560], 'inv-filtro' => [0, 1874, 1088, 620], 'inv-simulador' => [0, 2510, 1088, 700]],
            'livre' => ['projetos' => [0, 0, 1088, 440]],
        ],
        'negocios' => [
            'negocios' => ['neg-negocios' => [0, 0, 340, 490], 'neg-resumo' => [356, 0, 732, 190], 'neg-lanc' => [356, 206, 732, 284], 'neg-caixa' => [0, 506, 540, 520],
                'neg-dash' => [556, 506, 532, 520], 'neg-conexoes' => [0, 1042, 1088, 380], 'neg-api' => [0, 1438, 1088, 560]],
            'clientes' => ['cli-lista' => [0, 0, 1088, 520]],
            'docs' => ['doc-lista' => [0, 0, 232, 520], 'doc-editor' => [248, 0, 400, 860], 'doc-previa' => [664, 0, 424, 860]],
            'tarefas' => ['tarefa-form' => [0, 0, 340, 440], 'tarefa-lista' => [356, 0, 732, 520]],
        ],
        'diverso' => [
            'quadro' => ['tarefa-form' => [0, 0, 340, 440], 'tarefa-lista' => [356, 0, 732, 520]],
        ],
    ];

    /**
     * Abas da área cujos cartões fixos têm algo da pessoa (as vazias não viram aba nova no destino).
     *
     * @return list<string>
     */
    public static function abasComConteudo(string $area, object $e, bool $temTarefas): array
    {
        $tem = fn (string $k) => ! empty((array) ($e->$k ?? null));
        $abas = match ($area) {
            'carteira' => array_keys(array_filter(['carteira' => $tem('lanc') || $tem('contas'), 'invest' => $tem('invest') || $tem('radar'), 'livre' => $tem('projetos')])),
            'negocios' => array_keys(array_filter(['negocios' => $tem('negocios'), 'clientes' => $tem('clientes'), 'docs' => $tem('docs')])),
            'diverso' => [],
            default => array_keys(self::cartoes($area, $e)),
        };
        if ($temTarefas) array_unshift($abas, $area === 'diverso' ? 'quadro' : 'tarefas');

        return $abas;
    }

    /**
     * Os cartões ativos de uma aba (um por cartão fixo) e o lugar de cada um, o mesmo da área de origem:
     * lista de [bloco, retângulo], vazia se a aba não tem cartões fixos.
     *
     * @return list<array{0:object,1:object}>
     */
    public static function ativos(string $area, string $aba, object $e): array
    {
        $fixos = self::PADRAO[$area][$aba] ?? null;
        if (! $fixos || ($area === 'carteira' && $aba === 'livre' && empty($e->projetos))) return [];
        $lay = $e->layout->$aba ?? null;
        $saida = [];
        foreach ($fixos as $id => $p) {
            // o retângulo guardado vai inteiro: leva junto a cor e o fundo do cartão
            $r = is_object($lay) && is_object($lay->$id ?? null) ? clone $lay->$id : new \stdClass;
            foreach (['x', 'y', 'w', 'h'] as $i => $k) $r->$k = (int) round(is_numeric($r->$k ?? null) ? (float) $r->$k : $p[$i]);
            $r->z = is_numeric($r->z ?? null) ? $r->z : 1;
            $saida[] = [
                (object) ['id' => 'v' . substr(self::id(), 1), 'secao' => $aba, 'tipo' => 'vivo', 'titulo' => self::TITULOS[$id] ?? 'Cartão', 'links' => [],
                    'dados' => (object) ['pagina' => '/areas/' . $area, 'sec' => $aba, 'bid' => $id, 'fixo' => true]],
                $r,
            ];
        }

        return $saida;
    }

    /** O bloco é um cartão ativo trazido por levar uma aba (e não um colado da biblioteca)? */
    public static function veioDeAba(object $b): bool
    {
        return ($b->tipo ?? '') === 'vivo' && (! empty($b->dados->fixo) || ($b->dados->bid ?? '') === self::ABA);
    }

    /** Os dois cartões ativos mostram o mesmo cartão de origem? */
    public static function mesmoAtivo(object $a, object $b): bool
    {
        foreach (['pagina', 'sec', 'bid'] as $k) {
            if (($a->dados->$k ?? null) !== ($b->dados->$k ?? null)) return false;
        }

        return ($a->tipo ?? '') === 'vivo' && ($b->tipo ?? '') === 'vivo';
    }

    /**
     * Troca os cartões "aba inteira" (bid = ABA) do estado pelos cartões soltos, no lugar em que apareciam.
     * $origem(área) devolve o estado da área de origem. Devolve true se mudou algo.
     */
    public static function separar(object $e, callable $origem): bool
    {
        $mudou = false;
        foreach (is_array($e->blocos ?? null) ? $e->blocos : [] as $b) {
            if (! is_object($b) || ($b->tipo ?? '') !== 'vivo' || ($b->dados->bid ?? '') !== self::ABA) continue;
            $area = substr((string) ($b->dados->pagina ?? ''), strlen('/areas/'));
            $aba = (string) ($b->dados->sec ?? '');
            if (! isset(self::PADRAO[$area][$aba])) continue;
            $novos = self::ativos($area, $aba, $origem($area));
            if (! $novos) continue;
            $sec = (string) ($b->secao ?? '');
            $x0 = min(array_map(fn ($n) => $n[1]->x, $novos));
            $y0 = min(array_map(fn ($n) => $n[1]->y, $novos));
            // o layout de agora e os guardados para os outros tamanhos de tela (estado.telas)
            $layouts = array_filter([$e->layout ?? null, ...array_values(is_object($e->telas ?? null) ? get_object_vars($e->telas) : [])],
                fn ($l) => is_object($l) && is_object($l->$sec ?? null));
            $soltos = [];
            foreach ($novos as [$n, $r]) {
                foreach ($e->blocos as $x) if (is_object($x) && ($x->secao ?? '') === $sec && self::mesmoAtivo($x, $n)) continue 2;
                $n->secao = $sec;
                if (isset($b->pasta)) $n->pasta = $b->pasta;
                foreach ($layouts as $l) {
                    $de = is_object($l->$sec->{$b->id} ?? null) ? $l->$sec->{$b->id} : (object) ['x' => 0, 'y' => 0];
                    $c = clone $r;
                    $c->x = (int) round((float) ($de->x ?? 0) + $r->x - $x0);
                    $c->y = (int) round((float) ($de->y ?? 0) + $r->y - $y0);
                    $l->$sec->{$n->id} = $c;
                }
                $soltos[] = $n;
            }
            foreach ($layouts as $l) unset($l->$sec->{$b->id});
            $i = array_search($b, $e->blocos, true);
            array_splice($e->blocos, $i, 1, $soltos);
            $mudou = true;
        }

        return $mudou;
    }

    /** separar() no estado guardado de uma área, chamado antes de abrir a página. Devolve true se gravou. */
    public static function separarConta(string $area, int $dono): bool
    {
        [$classe, $prefixo] = Sincronia::armazenamento($area);
        $linha = $classe::where('user_id', $dono)->where('chave', $prefixo . 'estado')->first();
        // atalho: sem nenhum cartão "aba inteira" no texto, não decodifica o JSON
        if (! $linha || ! is_string($linha->valor) || ! str_contains($linha->valor, '"' . self::ABA . '"')) return false;
        $e = AbasRetiradas::decodificar($linha->valor);
        if (! $e) return false;
        $origem = function (string $a) use ($dono) {
            [$c, $p] = Sincronia::armazenamento($a);

            return AbasRetiradas::decodificar($c::where('user_id', $dono)->where('chave', $p . 'estado')->value('valor')) ?? new \stdClass;
        };
        if (! self::separar($e, $origem)) return false;

        // só grava se ninguém gravou entre a leitura e agora (senão separa na próxima abertura)
        return (bool) $classe::where('id', $linha->id)->where('valor', $linha->valor)
            ->update(['valor' => AbasRetiradas::codificar($e), 'updated_at' => now()]);
    }

    /* ------------------------------------------------------------------ conserto das cópias antigas */

    /** Área e aba de origem de uma cópia antiga, pelo cabeçalho da tabela (ou o tipo), ou null se não for uma. */
    private static function origemDaCopia(object $b): ?array
    {
        if (! preg_match('/^f[0-9a-z]{8}[0-9a-f]{6}$/', (string) ($b->id ?? ''))) return null;
        $tipo = $b->tipo ?? '';
        if ($tipo === 'texto') return ['mente', 'notas'];
        if ($tipo === 'lista') return ($b->titulo ?? '') === 'Metas' ? ['corpo', 'metas'] : null;
        if ($tipo !== 'tabela') return null;

        return match (implode('|', array_filter((array) ($b->dados->cab ?? []), 'is_string'))) {
            'Treino|Dias|Hora|Exercícios|Observação' => ['corpo', 'treinos'],
            'Exercício|Séries|Reps|Carga (kg)|Último registro|Registros' => ['corpo', 'cargas'],
            'Refeição|Hora|Alimentos|kcal|Observação' => ['corpo', 'dietas'],
            'Dia|Total (ml)' => ['corpo', 'agua'],
            'Hora|Alimento|g|kcal|Proteína|Carboidrato|Gordura',
            'Dia|kcal|Proteína|Carboidrato|Gordura',
            'kcal|Proteína (g)|Carboidrato (g)|Gordura (g)|Fibra (g)' => ['corpo', 'calorias'],
            'Título|Autor|Status|Páginas lidas' => ['mente', 'livros'],
            'Conteúdo|Curso|Último estudo|Revisões|Nota' => ['mente', 'estudos'],
            'Disciplina|Professor|Faltas', 'Disciplina|Avaliação|Tipo|Data|Peso|Nota' => ['mente', 'faculdade'],
            'Data|Tipo|Descrição|Categoria|Conta|Valor (R$)' => ['carteira', 'carteira'],
            'Ativo|Tipo|Quantidade|Preço médio|Preço atual' => ['carteira', 'invest'],
            default => null,
        };
    }

    /** O conteúdo de uma cópia, para comparar (sem larguras, cores e ids). */
    private static function conteudo(string $tipo, mixed $dados): string
    {
        $d = json_decode(json_encode($dados), true) ?: [];

        return json_encode(match ($tipo) {
            'tabela' => array_map(fn ($l) => array_map('strval', (array) $l), (array) ($d['linhas'] ?? [])),
            'lista' => array_map(fn ($i) => [(string) ($i['t'] ?? ''), ! empty($i['f'])], (array) ($d['itens'] ?? [])),
            default => (string) ($d['texto'] ?? ''),
        });
    }

    /**
     * Abas do Diverso (e das áreas criadas) que receberam as cópias em tabela: entra o cartão ativo no lugar delas.
     * Sai só a cópia igual ao que está na área de origem; a que foi editada (ou de que a origem já mudou) fica, embaixo.
     * O que sai é guardado num arquivo (storage/app/private/areas-copias). Chamado ao abrir o Diverso; devolve true se gravou.
     */
    public static function consertarConta(int $dono): bool
    {
        $linha = \App\Models\DiversoDado::where('user_id', $dono)->where('chave', 'estado')->first();
        // atalho: sem nenhum id de cópia no texto, não decodifica o JSON
        if (! $linha || ! is_string($linha->valor) || ! preg_match('/"id":"f[0-9a-z]{8}[0-9a-f]{6}"/', $linha->valor)) return false;
        $e = AbasRetiradas::decodificar($linha->valor);
        if (! $e || ($e->v ?? null) !== 2 || ! is_array($e->blocos ?? null) || ! is_object($e->layout ?? null)) return false;

        $grupos = [];
        foreach ($e->blocos as $b) {
            if (is_object($b) && is_string($b->secao ?? null) && ($o = self::origemDaCopia($b))) $grupos[$b->secao . "\n" . $o[0] . "\n" . $o[1]][] = $b;
        }
        if (! $grupos) return false;

        $origens = [];
        $guardar = [];
        foreach ($grupos as $chave => $copias) {
            [$sec, $area, $aba] = explode("\n", $chave);
            if (! isset($origens[$area])) {
                [$classe, $prefixo] = Sincronia::armazenamento($area);
                $o = AbasRetiradas::decodificar($classe::where('user_id', $dono)->where('chave', $prefixo . 'estado')->value('valor')) ?? new \stdClass;
                $origens[$area] = [$o, self::cartoes($area, $o)];
            }
            [$o, $deAgora] = $origens[$area];
            $iguais = array_map(fn ($c) => $c[1] . self::conteudo($c[1], $c[2]), $deAgora[$aba] ?? []);
            $lay = is_object($e->layout->$sec ?? null) ? $e->layout->$sec : new \stdClass;
            $topo = INF;
            $saem = [];
            $ficam = [];
            foreach ($copias as $b) {
                $topo = min($topo, (float) ($lay->{$b->id}->y ?? 0));
                if (in_array($b->tipo . self::conteudo($b->tipo, $b->dados ?? null), $iguais, true)) $saem[] = $b;
                else $ficam[] = $b;
            }

            // os cartões ativos que ainda não estão na aba (a "aba inteira" conta: separarConta() solta os cartões dela depois)
            $novos = array_values(array_filter(self::ativos($area, $aba, $o), function ($n) use ($e, $sec) {
                foreach ($e->blocos as $b) {
                    if (is_object($b) && ($b->secao ?? null) === $sec && (self::mesmoAtivo($b, $n[0])
                        || (self::veioDeAba($b) && $b->dados->bid === self::ABA && $b->dados->pagina === $n[0]->dados->pagina && $b->dados->sec === $n[0]->dados->sec))) return false;
                }

                return true;
            }));
            foreach ($saem as $b) {
                $guardar[] = ['bloco' => $b, 'lugar' => $lay->{$b->id} ?? null];
                unset($lay->{$b->id});
            }
            $e->blocos = array_values(array_filter($e->blocos, fn ($b) => ! in_array($b, $saem, true)));
            if ($novos) {
                $inicio = (int) round(is_finite($topo) ? $topo : 0);
                $x0 = min(array_map(fn ($n) => $n[1]->x, $novos));
                $y0 = min(array_map(fn ($n) => $n[1]->y, $novos));
                $alt = max(array_map(fn ($n) => $n[1]->y + $n[1]->h, $novos)) - $y0;
                // o que estava da primeira cópia para baixo desce a altura dos cartões que entram
                foreach (get_object_vars($lay) as $l) {
                    if (is_object($l) && is_numeric($l->y ?? null) && is_numeric($l->h ?? null) && $l->y + $l->h > $inicio) $l->y += $alt + 16;
                }
                foreach ($novos as [$novo, $r]) {
                    $novo->secao = $sec;
                    $r->x -= $x0;
                    $r->y += $inicio - $y0;
                    $e->blocos[] = $novo;
                    $lay->{$novo->id} = $r;
                }
            }
            // a cópia que fica ganha outro id: na próxima vez ela já é um cartão comum
            foreach ($ficam as $b) {
                $id = 'c' . substr($b->id, 1);
                if (isset($lay->{$b->id})) {
                    $lay->$id = $lay->{$b->id};
                    unset($lay->{$b->id});
                }
                $b->id = $id;
            }
            $e->layout->$sec = $lay;
        }

        if ($guardar) {
            \Illuminate\Support\Facades\Storage::disk('local')->put('areas-copias/' . $dono . '-' . now()->format('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.json',
                json_encode($guardar, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
        }
        // só grava se ninguém gravou entre a leitura e agora (senão conserta na próxima abertura)
        return (bool) \App\Models\DiversoDado::where('id', $linha->id)->where('valor', $linha->valor)
            ->update(['valor' => AbasRetiradas::codificar($e), 'updated_at' => now()]);
    }

    /** @return array<string, list<array{0:string,1:string,2:array,3:int,4:int}>> aba => cartões */
    public static function cartoes(string $area, object $e): array
    {
        $a = json_decode(json_encode($e), true) ?: [];

        return match ($area) {
            'corpo' => self::corpo($a),
            'mente' => self::mente($a),
            'carteira' => self::carteira($a),
            default => [],
        };
    }

    /* ------------------------------------------------------------------ Corpo */

    private static function corpo(array $e): array
    {
        $saida = [];
        $exercicios = [];
        foreach (self::lista($e['exercicios'] ?? null) as $x) {
            if (isset($x['id'])) $exercicios[(string) $x['id']] = $x;
        }

        $linhas = [];
        foreach (self::lista($e['treinos'] ?? null) as $t) {
            $dias = implode(', ', array_map(fn ($d) => self::DIAS[$d] ?? (string) $d, self::lista($t['dias'] ?? null)));
            $exs = [];
            foreach (self::lista($t['itens'] ?? null) as $id) {
                $x = $exercicios[(string) (is_array($id) ? ($id['id'] ?? '') : $id)] ?? null;
                if ($x) $exs[] = self::txt($x['nome'] ?? '') . ' ' . self::num($x['series'] ?? 0) . '×' . self::num($x['reps'] ?? 0) . (self::num($x['kg'] ?? 0) ? ' · ' . self::num($x['kg']) . ' kg' : '');
            }
            $linhas[] = [self::txt($t['nome'] ?? ''), $dias, self::txt($t['hora'] ?? ''), implode('; ', $exs), self::txt($t['nota'] ?? '')];
        }
        if ($linhas) $saida['treinos'][] = self::tabela('Treinos', ['Treino', 'Dias', 'Hora', 'Exercícios', 'Observação'], $linhas, 1088);

        $linhas = [];
        foreach ($exercicios as $x) {
            $hist = self::lista($x['hist'] ?? null);
            $u = $hist ? end($hist) : null;
            $linhas[] = [self::txt($x['nome'] ?? ''), self::num($x['series'] ?? 0), self::num($x['reps'] ?? 0), self::num($x['kg'] ?? 0),
                $u ? self::txt($u['d'] ?? '') . ': ' . self::num($u['kg'] ?? 0) . ' kg' : '', (string) count($hist)];
        }
        if ($linhas) $saida['cargas'][] = self::tabela('Cargas', ['Exercício', 'Séries', 'Reps', 'Carga (kg)', 'Último registro', 'Registros'], $linhas, 900);

        $linhas = [];
        foreach (self::lista($e['dieta']['refeicoes'] ?? null) as $r) {
            $itens = self::lista($r['itens'] ?? null);
            $kcal = array_sum(array_map(fn ($i) => (float) ($i['kcal'] ?? 0), $itens));
            $alimentos = implode('; ', array_map(fn ($i) => self::txt($i['nome'] ?? '') . (self::num($i['g'] ?? 0) ? ' (' . self::num($i['g']) . ' g)' : ''), $itens));
            if (! $itens && trim((string) ($r['nota'] ?? '')) === '') continue;
            $linhas[] = [self::txt($r['nome'] ?? (self::REFEICOES[$r['id'] ?? ''] ?? 'Refeição')), self::txt($r['hora'] ?? ''), $alimentos, $kcal ? (string) round($kcal) : '', self::txt($r['nota'] ?? '')];
        }
        if ($linhas) $saida['dietas'][] = self::tabela('Plano de refeições', ['Refeição', 'Hora', 'Alimentos', 'kcal', 'Observação'], $linhas, 1088);

        $agua = is_array($e['agua'] ?? null) ? $e['agua'] : [];
        $dias = is_array($agua['hist'] ?? null) ? $agua['hist'] : [];
        $hoje = array_sum(array_map(fn ($l) => (float) ($l['ml'] ?? 0), self::lista($agua['log'] ?? null)));
        if ($hoje > 0 && is_string($agua['dia'] ?? null)) $dias[$agua['dia']] = $hoje;
        krsort($dias);
        $linhas = [];
        foreach ($dias as $d => $ml) $linhas[] = [self::data((string) $d), self::num($ml)];
        if ($linhas || isset($agua['meta'])) {
            $saida['agua'][] = self::tabela('Água por dia' . (isset($agua['meta']) ? ' (meta ' . self::num($agua['meta']) . ' ml)' : ''), ['Dia', 'Total (ml)'], $linhas ?: [['', '']], 420);
        }

        $cal = is_array($e['cal'] ?? null) ? $e['cal'] : [];
        $linhas = [];
        foreach (self::lista($cal['itens'] ?? null) as $i) {
            $linhas[] = [self::txt($i['h'] ?? ''), self::txt($i['nome'] ?? ''), self::num($i['g'] ?? 0), self::num($i['kcal'] ?? 0), self::num($i['p'] ?? 0), self::num($i['c'] ?? 0), self::num($i['gd'] ?? 0)];
        }
        if ($linhas) $saida['calorias'][] = self::tabela('Calorias de ' . self::data((string) ($cal['dia'] ?? '')), ['Hora', 'Alimento', 'g', 'kcal', 'Proteína', 'Carboidrato', 'Gordura'], $linhas, 1088);
        $hist = is_array($cal['hist'] ?? null) ? $cal['hist'] : [];
        krsort($hist);
        $linhas = [];
        foreach ($hist as $d => $t) {
            if (is_array($t)) $linhas[] = [self::data((string) $d), self::num($t['kcal'] ?? 0), self::num($t['p'] ?? 0), self::num($t['c'] ?? 0), self::num($t['gd'] ?? 0)];
        }
        if ($linhas) $saida['calorias'][] = self::tabela('Calorias por dia', ['Dia', 'kcal', 'Proteína', 'Carboidrato', 'Gordura'], $linhas, 700);
        if (is_array($cal['metas'] ?? null)) {
            $m = $cal['metas'];
            $saida['calorias'][] = self::tabela('Metas do dia', ['kcal', 'Proteína (g)', 'Carboidrato (g)', 'Gordura (g)', 'Fibra (g)'],
                [[self::num($m['kcal'] ?? 0), self::num($m['p'] ?? 0), self::num($m['c'] ?? 0), self::num($m['gd'] ?? 0), self::num($m['fib'] ?? 0)]], 700);
        }

        $itens = [];
        foreach (self::lista($e['metas'] ?? null) as $m) {
            $t = self::txt($m['texto'] ?? '');
            if ($t !== '') $itens[] = ['id' => self::id(), 't' => $t, 'f' => ! empty($m['feita'])];
        }
        if ($itens) $saida['metas'][] = ['Metas', 'lista', ['itens' => $itens], 560, 420];

        return $saida;
    }

    /* ------------------------------------------------------------------ Mente */

    private static function mente(array $e): array
    {
        $saida = [];
        $linhas = [];
        foreach (self::lista($e['livros'] ?? null) as $l) {
            $pag = (int) ($l['paginas'] ?? 0);
            $linhas[] = [self::txt($l['titulo'] ?? ''), self::txt($l['autor'] ?? ''), self::txt($l['status'] ?? ''), $pag ? (int) ($l['atual'] ?? 0) . ' de ' . $pag : ''];
        }
        if ($linhas) $saida['livros'][] = self::tabela('Livros', ['Título', 'Autor', 'Status', 'Páginas lidas'], $linhas, 900);

        $es = is_array($e['estudos'] ?? null) ? $e['estudos'] : [];
        $cursos = [];
        foreach (self::lista($es['cursos'] ?? null) as $c) $cursos[(string) ($c['id'] ?? '')] = self::txt($c['nome'] ?? '');
        $linhas = [];
        foreach (self::lista($es['itens'] ?? null) as $i) {
            $linhas[] = [self::txt($i['titulo'] ?? ''), $cursos[(string) ($i['curso'] ?? '')] ?? '', self::data((string) ($i['ultimo'] ?? '')), (string) count(self::lista($i['hist'] ?? null)), self::txt($i['nota'] ?? '')];
        }
        if ($linhas) $saida['estudos'][] = self::tabela('Estudos', ['Conteúdo', 'Curso', 'Último estudo', 'Revisões', 'Nota'], $linhas, 1088);

        $fac = is_array($e['fac'] ?? null) ? $e['fac'] : [];
        $disc = [];
        $linhas = [];
        foreach (self::lista($fac['disciplinas'] ?? null) as $d) {
            $disc[(string) ($d['id'] ?? '')] = self::txt($d['nome'] ?? '');
            $linhas[] = [self::txt($d['nome'] ?? ''), self::txt($d['prof'] ?? ($d['professor'] ?? '')), self::num($d['faltas'] ?? 0)];
        }
        if ($linhas) $saida['faculdade'][] = self::tabela('Disciplinas', ['Disciplina', 'Professor', 'Faltas'], $linhas, 600);
        $linhas = [];
        foreach (self::lista($fac['avaliacoes'] ?? null) as $a) {
            $linhas[] = [$disc[(string) ($a['disc'] ?? '')] ?? '', self::txt($a['titulo'] ?? ''), self::txt($a['tipo'] ?? ''), self::data((string) ($a['data'] ?? '')), self::num($a['peso'] ?? 1), ($a['nota'] ?? '') === '' ? '' : self::num($a['nota'])];
        }
        if ($linhas) $saida['faculdade'][] = self::tabela('Avaliações', ['Disciplina', 'Avaliação', 'Tipo', 'Data', 'Peso', 'Nota'], $linhas, 900);

        foreach (array_slice(self::lista($e['notas'] ?? null), 0, self::MAX_NOTAS) as $n) {
            $t = (string) ($n['texto'] ?? '');
            if (trim($t) === '' && trim((string) ($n['titulo'] ?? '')) === '') continue;
            $saida['notas'][] = [mb_substr(self::txt($n['titulo'] ?? '') ?: 'Anotação', 0, 80), 'texto', ['texto' => mb_substr($t, 0, 20000), 'tam' => 'm'], 340, 260];
        }

        return $saida;
    }

    /* ------------------------------------------------------------------ Carteira */

    private static function carteira(array $e): array
    {
        $saida = [];
        $contas = [];
        foreach (self::lista($e['contas'] ?? null) as $c) $contas[(string) ($c['id'] ?? '')] = self::txt($c['nome'] ?? '');
        $lanc = self::lista($e['lanc'] ?? null);
        usort($lanc, fn ($a, $b) => strcmp((string) ($b['d'] ?? ''), (string) ($a['d'] ?? '')));
        $linhas = [];
        foreach ($lanc as $l) {
            $v = (float) ($l['valor'] ?? 0);
            $linhas[] = [self::data((string) ($l['d'] ?? '')), ($l['tipo'] ?? '') === 'ganho' ? 'Ganho' : 'Gasto', self::txt($l['desc'] ?? ''), self::txt($l['cat'] ?? ''),
                $contas[(string) ($l['conta'] ?? '')] ?? '', number_format($v, 2, ',', '.')];
        }
        if ($linhas) $saida['carteira'][] = self::tabela('Lançamentos', ['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta', 'Valor (R$)'], $linhas, 1088);

        $linhas = [];
        foreach (self::lista($e['invest'] ?? null) as $a) {
            $linhas[] = [self::txt($a['nome'] ?? ''), self::txt($a['tipo'] ?? ''), self::num($a['qtd'] ?? 0), self::num($a['pm'] ?? 0), self::num($a['atual'] ?? 0)];
        }
        if ($linhas) $saida['invest'][] = self::tabela('Investimentos', ['Ativo', 'Tipo', 'Quantidade', 'Preço médio', 'Preço atual'], $linhas, 900);

        return $saida;
    }

    /* ------------------------------------------------------------------ ajudantes */

    private static function tabela(string $titulo, array $cab, array $linhas, int $w): array
    {
        $total = count($linhas);
        if ($total > self::MAX_LINHAS) {
            $linhas = array_slice($linhas, 0, self::MAX_LINHAS);
            $titulo .= ' (' . self::MAX_LINHAS . ' de ' . $total . ')';
        }
        $h = (int) min(640, 110 + 34 * max(1, count($linhas)));

        return [$titulo, 'tabela', ['cab' => $cab, 'linhas' => array_map(fn ($l) => array_map('strval', array_values($l)), $linhas)], $w, $h];
    }

    private static function lista(mixed $v): array
    {
        return is_array($v) ? array_values(array_filter($v, fn ($x) => $x !== null)) : [];
    }

    private static function txt(mixed $v): string
    {
        return is_scalar($v) ? trim((string) $v) : '';
    }

    private static function num(mixed $v): string
    {
        if (! is_numeric($v)) return '';
        $f = (float) $v;

        return floor($f) == $f ? (string) (int) $f : rtrim(rtrim(number_format($f, 2, ',', ''), '0'), ',');
    }

    /** 2026-12-20 -> 20/12/2026 (o que não for data fica como veio). */
    private static function data(string $d): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $d, $m) ? "$m[3]/$m[2]/$m[1]" : $d;
    }

    public static function id(): string
    {
        return 'f' . strtolower(base_convert((string) (int) (microtime(true) * 1000), 10, 36)) . bin2hex(random_bytes(3));
    }
}
