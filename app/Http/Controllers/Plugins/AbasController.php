<?php

namespace App\Http\Controllers\Plugins;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\View\View;

/**
 * Plugins que viram abas do Work Flower a partir de páginas próprias (Simulações e Mesa de Escrita).
 * A página fica numa moldura da mesma origem dentro do layout do Work Flower; os cartões do quadro usam
 * as mesmas páginas ("+ Bloco" › Plugins, js/blocos-plugins.js).
 */
class AbasController extends Controller
{
    /** slug => [titulo, subtitulo, abas: [chave => [nome, url relativa]]] */
    public static function abas(): array
    {
        return [
            'simulacoes' => [
                'titulo' => 'Simulações',
                'subtitulo' => 'Simulações de física e matemática dentro do Work Flower. Para pôr uma num quadro: “+ Bloco” › Plugins. O botão de link guarda os ajustes no cartão.',
                'cor' => '#ec4899',
                'abas' => [
                    '2d' => ['Física 2D', '/plugin-simulacoes/index.html'],
                    '3d' => ['Física 3D', '/plugin-simulacoes/3d/index.html'],
                    'espaco' => ['Espaço', '/plugin-simulacoes/espaco/index.html'],
                    'matematica' => ['Matemática', '/plugin-simulacoes/matematica/index.html'],
                ],
            ],
            'memoria' => [
                'titulo' => 'Memória',
                'subtitulo' => 'Treine a memória com trechos de livros em domínio público, revisão espaçada e exercícios baseados em estudos. Tudo salvo na sua conta.',
                'cor' => '#2f6f73',
                'menu_proprio' => true, // a página já tem o menu Painel · Textos · Exercícios · Revisar
                'abas' => [
                    'painel' => ['Painel', 'plugins.memoria.painel'],
                    'textos' => ['Textos', 'plugins.memoria.textos'],
                    'exercicios' => ['Exercícios', 'plugins.memoria.coringas'],
                    'revisar' => ['Revisar', 'plugins.memoria.revisar'],
                ],
            ],
            'agenda' => [
                'titulo' => 'Agenda',
                'subtitulo' => 'Agendamentos online do seu negócio: página pública para os clientes marcarem, agenda da equipe, clientes e relatório.',
                'cor' => '#0f766e',
                'menu_proprio' => true,
                'abas' => [
                    'agenda' => ['Agenda', 'plugins.agenda.agenda'],
                    'clientes' => ['Clientes', 'plugins.agenda.clientes'],
                    'relatorio' => ['Relatório', 'plugins.agenda.relatorio'],
                ],
            ],
            'cobrancas' => [
                'titulo' => 'Cobranças',
                'subtitulo' => 'Cobranças recorrentes dos seus clientes com Pix: assinaturas, lembretes, baixa e relatórios de inadimplência e receita.',
                'cor' => '#14b8a6',
                'menu_proprio' => true,
                'abas' => [
                    'painel' => ['Painel', 'plugins.cobrancas.painel'],
                    'lista' => ['Cobranças', 'plugins.cobrancas.cobrancas.index'],
                    'clientes' => ['Clientes', 'plugins.cobrancas.clientes.index'],
                    'inadimplencia' => ['Inadimplência', 'plugins.cobrancas.relatorios.inadimplencia'],
                ],
            ],
            'worldbuilder' => [
                'titulo' => 'Worldbuilder',
                'subtitulo' => 'Desenhe o mapa 3D do seu mundo de fantasia e povoe cada lugar com NPCs, lojas e itens. Convide jogadores pelo e-mail da conta do Work Flower.',
                'cor' => '#0ea5e9',
                'menu_proprio' => true,
                'abas' => [
                    'mundos' => ['Meus mundos', 'plugins.worldbuilder.index'],
                    'explorar' => ['Explorar', 'plugins.worldbuilder.explorar'],
                ],
            ],
            'pixel' => [
                'titulo' => 'Pixel',
                'subtitulo' => 'Pixel art com camadas e animação. Os desenhos ficam salvos na sua conta.',
                'cor' => '#f97316',
                'abas' => ['desenhar' => ['Desenhar', 'plugins.pixel.app']],
            ],
            'diagramas' => [
                'titulo' => 'Melhores Diagramas',
                'subtitulo' => 'Diagramas UML de classes, componentes, casos de uso, sequência, atividades, estados, implantação, pacotes e objetos. Salvos na sua conta.',
                'cor' => '#38bdf8',
                'abas' => ['editor' => ['Editor', 'plugins.diagramas.app']],
            ],
            'animacao' => [
                'titulo' => 'Animação',
                'subtitulo' => 'Animação quadro a quadro com pincéis, camadas, papel-cebola, áudio e exportação em vídeo e GIF. Salva sozinha na sua conta.',
                'cor' => '#f43f5e',
                'abas' => ['estudio' => ['Estúdio', 'plugins.animacao.app']],
            ],
            'telas' => [
                'titulo' => 'Editor de Telas',
                'subtitulo' => 'Monte telas arrastando componentes, programe os eventos e veja o código HTML, CSS e JS ao lado. Salva sozinho na sua conta.',
                'cor' => '#6366f1',
                'abas' => ['editor' => ['Editor', 'plugins.telas.app']],
            ],
            'mesa-escrita' => [
                'titulo' => 'Escrita',
                'subtitulo' => 'Mesa com pena-tinteiro, imagens e capítulos. Tudo salvo na sua conta do Work Flower.',
                'cor' => '#a16207',
                'abas' => [
                    'mesa' => ['Mesa', null],
                    'livro' => ['Livro', 'plugins.livro.app'],
                ],
            ],
        ];
    }

    public static function urlAba(string $plugin, string $aba): string
    {
        if ($plugin === 'mesa-escrita' && $aba === 'mesa') {
            return route('plugins.mesa-escrita.lab', 'escrita');
        }

        $alvo = self::abas()[$plugin]['abas'][$aba][1];

        return str_starts_with($alvo, 'plugins.') ? route($alvo) : url($alvo);
    }

    public function pagina(Request $request): View
    {
        $plugin = (string) $request->route('plugin');
        $cfg = self::abas()[$plugin] ?? abort(404);
        $ativa = array_key_exists((string) $request->query('aba'), $cfg['abas']) ? $request->query('aba') : array_key_first($cfg['abas']);

        return view('plugins.abas', ['plugin' => $plugin, 'cfg' => $cfg, 'ativa' => $ativa, 'src' => self::urlAba($plugin, $ativa)]);
    }
}
