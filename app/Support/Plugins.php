<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Plugins do Work Flower: outros sistemas da Web-Sight dentro do Work Flower, como abas da conta.
 *
 * - Catálogo: CATALOGO (pronto = dá para baixar agora; os outros aparecem como "em breve").
 * - Plano gratuito baixa até LIMITE_GRATIS plugins; planos pagos (e o teste grátis), quantos quiserem. Se a conta
 *   volta ao gratuito com mais plugins, só os LIMITE_GRATIS mais antigos abrem até ela tirar algum ou assinar.
 * - Só dá para baixar pelo app instalado (PWA ou o app do Windows): o app-instalavel.js marca o cookie wf_app.
 * - Os dados de cada plugin ficam em plugin_dados (chave -> JSON), por conta.
 */
class Plugins
{
    public const LIMITE_GRATIS = 2;

    public const COOKIE_APP = 'wf_app';

    /** slug => dados do plugin. icone = caminho SVG (viewBox 0 0 24 24). */
    public const CATALOGO = [
        'escritorzinho' => [
            'nome' => 'Escritorzinho',
            'resumo' => 'Um escritorzinho em pixel art que escreve junto com você e conta suas palavras: meta do dia, dias seguidos e histórico.',
            'detalhe' => 'Conta as palavras que você escreve em todo o Work Flower assim que é baixado e pode ficar numa janelinha por cima da sua tela, das outras abas e programas, sem instalar nada.',
            'icone' => 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4M4 20l3-1',
            'cor' => '#e0566b',
            'pronto' => true,
        ],
        'artifice' => [
            'nome' => 'Artifice',
            'resumo' => 'Laboratórios interativos dentro do Work Flower: uma aba de música, outra de elétrica, outra de medicina…',
            'detalhe' => 'Os laboratórios do Artifice viram abas e blocos do seu Work Flower: atlas 3D, bancadas de mecânica, elétrica e química, física, partitura, programação, cozinha e mesa de escrita. Tudo salvo na sua conta.',
            'icone' => 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM12 12l8-4.5M12 12v9M12 12L4 7.5',
            'cor' => '#7c3aed',
            'pronto' => true,
        ],
        'worldbuilder' => ['nome' => 'Worldbuilder', 'resumo' => 'Mapas 3D dos seus mundos de fantasia com eras, névoa, submapas, NPCs, lojas e itens, como abas e blocos.', 'icone' => 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', 'cor' => '#0ea5e9', 'pronto' => true],
        'memoria' => ['nome' => 'Memória', 'resumo' => 'Treino de memória com trechos de clássicos, revisão espaçada e exercícios (dígitos, n-back, palácio da memória…), como abas e blocos.', 'icone' => 'M4 6h12v12H4zM8 3h12v12', 'cor' => '#f59e0b', 'pronto' => true],
        'agenda' => ['nome' => 'Agenda', 'resumo' => 'Agendamentos online do seu negócio: página pública de reserva, agenda da equipe, clientes e relatório, como abas e blocos.', 'icone' => 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', 'cor' => '#22c55e', 'pronto' => true],
        'cobrancas' => ['nome' => 'Cobranças', 'resumo' => 'Cobranças recorrentes dos seus clientes com Pix, lembretes e relatórios de inadimplência, como abas e blocos.', 'icone' => 'M3 7h18v10H3zM3 11h18M7 15h3', 'cor' => '#14b8a6', 'pronto' => true],
        'mesa-escrita' => ['nome' => 'Escrita', 'resumo' => 'Mesa de escrita com pena-tinteiro, imagens e capítulos, num editor parecido com o Google Docs. Salva sozinha na sua conta.', 'icone' => 'M20 4L9 15l-2 5 5-2L23 7M15 6l3 3', 'cor' => '#a16207', 'pronto' => true],
        'pixel' => ['nome' => 'Pixel', 'resumo' => 'Pixel art com camadas e animação quadro a quadro: papel-cebola, prévia em loop e exportação em PNG e folha de sprites.', 'icone' => 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM17 17h3v3h-3z', 'cor' => '#f97316', 'pronto' => true],
        'diagramas' => ['nome' => 'Melhores Diagramas', 'resumo' => 'Diagramas UML de verdade: classes, componentes, casos de uso, sequência, atividades, estados, implantação, pacotes e objetos. Exporta SVG e PNG.', 'icone' => 'M3 4h7v5H3zM14 15h7v5h-7zM6.5 9v4H17.5v2M14 4h7v5h-7zM17.5 9v2', 'cor' => '#38bdf8', 'pronto' => true],
        'animacao' => ['nome' => 'Animação', 'resumo' => 'Desenhe animações quadro a quadro como no FlipaClip: pincéis, camadas, papel-cebola, linha do tempo, áudio e exportação em vídeo e GIF.', 'icone' => 'M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4', 'cor' => '#f43f5e', 'pronto' => true],
        'telas' => ['nome' => 'Editor de Telas', 'resumo' => 'Monte telas como no NetBeans: arraste botões, campos, imagens e listas, mova, anime e programe os eventos, com o código HTML, CSS e JS ao lado.', 'icone' => 'M3 4h18v16H3zM3 8h18M7 12h4v5H7zM14 12h4M14 15h4', 'cor' => '#6366f1', 'pronto' => true],
        'navegador' => ['nome' => 'Navegador', 'resumo' => 'Abas da web dentro do seu workflow: um vídeo do YouTube na aba de empreendedorismo, o Tinkercad na de estudos, o cPanel na área de trabalho. As abas ficam guardadas em cada bloco.', 'icone' => 'M3 5h18v14H3zM3 9h18M6 7h.01M9 7h.01M12 13a3 3 0 100 .01', 'cor' => '#06b6d4', 'pronto' => true],
        'simulacoes' => ['nome' => 'Simulações', 'resumo' => 'Simulações de física 2D e 3D, do espaço e de matemática, como abas e blocos do Work Flower.', 'icone' => 'M12 12m-2 0a2 2 0 104 0 2 2 0 10-4 0M4 12c0-4 16-4 16 0s-16 4-16 0M8 5c3-3 11 11 8 14S5 8 8 5', 'cor' => '#ec4899', 'pronto' => true],
    ];

    public static function existe(string $slug): bool
    {
        return isset(self::CATALOGO[$slug]);
    }

    public static function dados(string $slug): array
    {
        return ['slug' => $slug] + self::CATALOGO[$slug];
    }

    public static function tabelasProntas(): bool
    {
        static $ok = null;

        return $ok ??= (function () {
            try {
                return Esquema::temTabela('plugins_usuario') && Esquema::temTabela('plugin_dados');
            } catch (\Throwable $e) {
                return false;
            }
        })();
    }

    /** Plugins baixados pela conta, do mais antigo ao mais novo (slugs). */
    public static function instalados($usuario): array
    {
        if (! $usuario || ! self::tabelasProntas()) {
            return [];
        }

        // uma consulta por requisição (o menu, a tela e o middleware perguntam); quem grava chama esquecer()
        $memo = 'wf.plugins.'.$usuario->id;
        $req = request();
        if ($req->attributes->has($memo)) {
            return $req->attributes->get($memo);
        }
        $lista = DB::table('plugins_usuario')->where('user_id', $usuario->id)->orderBy('instalado_em')->orderBy('id')
            ->pluck('plugin')->map(fn ($p) => $p === 'inspiracao' ? 'mesa-escrita' : $p) // o Canto virou parte da Escrita
            ->filter(fn ($p) => self::existe($p))->unique()->values()->all();
        $req->attributes->set($memo, $lista);

        return $lista;
    }

    /** Depois de baixar ou tirar um plugin: a próxima leitura na mesma requisição vai ao banco. */
    public static function esquecer(int $usuarioId): void
    {
        request()->attributes->remove('wf.plugins.'.$usuarioId);
    }

    /** Sem limite de plugins? (planos pagos e o teste grátis) */
    public static function ilimitado($usuario): bool
    {
        return Planos::slugDe($usuario) !== Planos::PADRAO;
    }

    /** Plugins que abrem agora: todos, ou só os LIMITE_GRATIS mais antigos no plano gratuito. */
    public static function liberados($usuario): array
    {
        $todos = self::instalados($usuario);

        return self::ilimitado($usuario) ? $todos : array_slice($todos, 0, self::LIMITE_GRATIS);
    }

    /** A requisição veio do app instalado (PWA ou app do Windows)? */
    public static function peloApp(Request $request): bool
    {
        // cookie marcado pelo app-instalavel.js, cabeçalho de pedidos do app ou o campo "app" que o mesmo script
        // preenche nos formulários de baixar plugin (vale mesmo se o navegador do app não guardar o cookie)
        return $request->cookie(self::COOKIE_APP) === '1' || $request->headers->get('X-WF-App') === '1' || $request->input('app') === '1';
    }

    /** Para o menu: [slug => [nome, url, cor]] dos plugins que abrem agora. */
    public static function menu($usuario): array
    {
        $r = [];
        foreach (self::liberados($usuario) as $slug) {
            $p = self::CATALOGO[$slug];
            if (! empty($p['pronto'])) {
                $r[$slug] = ['nome' => $p['nome'], 'url' => route('plugins.abrir', $slug), 'cor' => $p['cor']];
            }
        }

        return $r;
    }

    /** Lê um JSON guardado pelo plugin (ou $padrao). */
    public static function ler($usuario, string $plugin, string $chave, $padrao = null)
    {
        $v = DB::table('plugin_dados')->where('user_id', $usuario->id)->where('plugin', $plugin)->where('chave', $chave)->value('valor');
        $d = is_string($v) ? json_decode($v, true) : null;

        return $d ?? $padrao;
    }

    public static function gravar($usuario, string $plugin, string $chave, $valor): void
    {
        DB::table('plugin_dados')->updateOrInsert(
            ['user_id' => $usuario->id, 'plugin' => $plugin, 'chave' => $chave],
            ['valor' => json_encode($valor, JSON_UNESCAPED_UNICODE), 'updated_at' => now(), 'created_at' => now()]
        );
    }

    public static function apagar($usuario, string $plugin, string $chave): void
    {
        DB::table('plugin_dados')->where('user_id', $usuario->id)->where('plugin', $plugin)->where('chave', $chave)->delete();
    }
}
