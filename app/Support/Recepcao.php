<?php

namespace App\Support;

use App\Http\Controllers\Plugins\ArtificeController;
use App\Models\DiversoDado;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Tela de recepção "Você veio pelo quê?" (logo depois de criar a conta; dá para refazer em /boas-vindas).
 * Cada escolha monta um workflow básico: uma área com as abas de um tema pronto (WorkflowsProntos) e uma aba
 * "Ferramentas" com os cartões dos plugins da escolha. Os plugins entram na conta na ordem de OPCOES[...]['plugins']:
 * no plano gratuito só os LIMITE_GRATIS primeiros (os principais); os outros aparecem como sugestão.
 */
class Recepcao
{
    public const OPCOES = [
        'escrita' => ['nome' => 'Escrita', 'emoji' => '🖋️', 'frase' => 'Livros, contos, roteiros e metas de palavras.', 'tema' => 'escrita', 'area' => 'Escrita',
            'plugins' => ['escritorzinho', 'mesa-escrita', 'worldbuilder']],
        'worldbuilding' => ['nome' => 'Worldbuilding', 'emoji' => '🗺️', 'frase' => 'Mundos de fantasia, mapas, povos e RPG.', 'tema' => 'escrita', 'area' => 'Worldbuilding',
            'plugins' => ['worldbuilder', 'mesa-escrita', 'escritorzinho']],
        'programacao' => ['nome' => 'Programação', 'emoji' => '💻', 'frase' => 'Telas, diagramas, código e projetos de software.', 'tema' => 'gamedev', 'area' => 'Programação',
            'plugins' => ['telas', 'diagramas', 'artifice']],
        'estudos' => ['nome' => 'Estudos', 'emoji' => '📚', 'frase' => 'Matérias, revisões, memória e laboratórios.', 'tema' => 'estudos', 'area' => 'Estudos',
            'plugins' => ['memoria', 'artifice', 'simulacoes']],
        'organizacao' => ['nome' => 'Organização', 'emoji' => '🗂️', 'frase' => 'Tarefas, projetos, rotina e planejamento.', 'tema' => 'projetos', 'area' => 'Organização',
            'plugins' => ['agenda', 'diagramas']],
        'negocios' => ['nome' => 'Negócios', 'emoji' => '💼', 'frase' => 'Clientes, agendamentos, cobranças e vendas.', 'tema' => 'negocios', 'area' => 'Negócios',
            'plugins' => ['agenda', 'cobrancas']],
        'arte' => ['nome' => 'Arte e animação', 'emoji' => '🎨', 'frase' => 'Desenho, pixel art e animação quadro a quadro.', 'tema' => 'musica', 'area' => 'Arte e animação',
            'plugins' => ['animacao', 'pixel']],
        'outro' => ['nome' => 'Outra coisa', 'emoji' => '✨', 'frase' => 'Comece com um quadro de projetos e escolha os plugins depois.', 'tema' => 'projetos', 'area' => 'Meu workflow',
            'plugins' => []],
    ];

    /** Tipo do cartão principal de cada plugin no quadro (os mesmos ids do partials/blocos-plugins-script). */
    public static function tipoCartao(string $plugin): ?string
    {
        return match ($plugin) {
            'escritorzinho', 'mesa-escrita', 'pixel', 'diagramas', 'animacao', 'telas', 'navegador' => 'plugin-' . $plugin,
            'worldbuilder' => 'plugin-wb-mundos',
            'memoria' => 'plugin-mem-painel',
            'agenda' => 'plugin-ag-agenda',
            'cobrancas' => 'plugin-cb-painel',
            'simulacoes' => 'plugin-sim-2d',
            'artifice' => array_key_exists('programacao', ArtificeController::areasArtifice()) ? 'af-programacao' : 'af-' . array_key_first(ArtificeController::areasArtifice()),
            default => null,
        };
    }

    /** De qual plugin é um cartão do quadro (pelo tipo)? null se não for de plugin. */
    public static function pluginDoCartao(string $tipo): ?string
    {
        if (str_starts_with($tipo, 'af-')) {
            return 'artifice';
        }
        if (! str_starts_with($tipo, 'plugin-')) {
            return null;
        }
        $resto = substr($tipo, 7);
        if (str_starts_with($resto, 'loja-')) {
            return null;
        }
        foreach (['wb-' => 'worldbuilder', 'mem-' => 'memoria', 'ag-' => 'agenda', 'cb-' => 'cobrancas', 'sim-' => 'simulacoes'] as $pref => $pl) {
            if (str_starts_with($resto, $pref)) {
                return $pl;
            }
        }

        if ($resto === 'livro' || $resto === 'inspiracao') {
            return 'mesa-escrita';
        }

        return Plugins::existe($resto) ? $resto : null;
    }

    /**
     * Monta o workflow da escolha: baixa os plugins (todos no pago; os LIMITE_GRATIS principais no gratuito, contando os
     * que a conta já tem) e cria a área. Devolve [area, instalados, sugeridos].
     */
    public static function montar(Request $request, User $u, string $escolha): array
    {
        $op = self::OPCOES[$escolha];
        $instalados = [];
        $sugeridos = [];
        if (Plugins::tabelasProntas()) {
            $ja = Plugins::instalados($u);
            $vagas = Plugins::ilimitado($u) ? PHP_INT_MAX : max(0, Plugins::LIMITE_GRATIS - count($ja));
            foreach ($op['plugins'] as $pl) {
                if (in_array($pl, $ja, true)) {
                    $instalados[] = $pl;
                } elseif ($vagas > 0 && ! empty(Plugins::CATALOGO[$pl]['pronto'])) {
                    DB::table('plugins_usuario')->insertOrIgnore(['user_id' => $u->id, 'plugin' => $pl, 'instalado_em' => now()]);
                    \App\Support\Plugins::esquecer($u->id);
                    $instalados[] = $pl;
                    $vagas--;
                } else {
                    $sugeridos[] = $pl;
                }
            }
            $instalados = array_values(array_intersect($instalados, Plugins::liberados($u)));
        }

        $t = WorkflowsProntos::temas()[$op['tema']];
        $t['nome'] = $op['area'];
        $cartoes = [];
        foreach ($instalados as $pl) {
            if ($tipo = self::tipoCartao($pl)) {
                $cartoes[] = ['plugin', Plugins::CATALOGO[$pl]['nome'], $tipo, $pl];
            }
        }
        if ($cartoes) {
            // a aba das ferramentas vem primeiro, para a pessoa já cair nos plugins
            array_unshift($t['abas'], ['Ferramentas', 'ideia', $cartoes]);
        }
        $area = WorkflowsProntos::criarDeTema($request, $u, $t, WorkflowsProntos::ilustracao($op['tema']) ?? FundoTema::gerar($t['cores'], $t['padrao'], crc32($op['tema'])));
        Plugins::gravar($u, 'recepcao', 'escolha', ['escolha' => $escolha, 'em' => now()->toIso8601String()]);

        return [$area, $instalados, $sugeridos];
    }

    /** Quantos cartões do plugin estão no quadro da conta (para o aviso antes de tirar o plugin). */
    public static function contarCartoes(User $u, string $plugin): int
    {
        $e = AbasRetiradas::decodificar(DiversoDado::where('user_id', $u->id)->where('chave', 'estado')->value('valor'));

        return $e && is_array($e->blocos ?? null)
            ? count(array_filter($e->blocos, fn ($b) => self::pluginDoCartao((string) ($b->tipo ?? '')) === $plugin))
            : 0;
    }

    /**
     * Tira do workflow tudo o que veio do plugin: os cartões dele e as abas que ficaram vazias por causa disso.
     * Devolve o estado novo (codificado) ou null se nada mudou.
     */
    public static function removerDoWorkflow(User $u, string $plugin): ?string
    {
        $linha = DiversoDado::where('user_id', $u->id)->where('chave', 'estado')->first();
        $e = $linha ? AbasRetiradas::decodificar($linha->valor) : null;
        if (! $e || ! is_array($e->blocos ?? null)) {
            return null;
        }
        $fora = [];
        $abasTocadas = [];
        $e->blocos = array_values(array_filter($e->blocos, function ($b) use ($plugin, &$fora, &$abasTocadas) {
            if (self::pluginDoCartao((string) ($b->tipo ?? '')) !== $plugin) {
                return true;
            }
            $fora[] = $b->id;
            $abasTocadas[$b->secao ?? ''] = true;

            return false;
        }));
        if (! $fora) {
            return null;
        }
        if (isset($e->layout) && is_object($e->layout)) {
            foreach ($e->layout as $aba => $lay) {
                if (is_object($lay)) {
                    foreach ($fora as $id) {
                        unset($lay->$id);
                    }
                }
            }
        }
        // abas que só tinham cartões deste plugin somem junto
        $comCartao = array_flip(array_map(fn ($b) => $b->secao ?? '', $e->blocos));
        if (is_array($e->abas ?? null)) {
            $e->abas = array_values(array_filter($e->abas, function ($a) use ($abasTocadas, $comCartao, $e) {
                if (! isset($abasTocadas[$a->id]) || isset($comCartao[$a->id])) {
                    return true;
                }
                if (isset($e->layout->{$a->id})) {
                    unset($e->layout->{$a->id});
                }

                return false;
            }));
        }
        $valor = AbasRetiradas::codificar($e);
        $linha->valor = $valor;
        $linha->save();

        return $valor;
    }
}
