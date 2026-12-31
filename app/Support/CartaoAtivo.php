<?php

namespace App\Support;

/**
 * Página de uma área aberta dentro de um cartão ativo (?embed=<aba>/<cartão>, ver quadro.js e areas/partials/bloco-vivo).
 * O navegador mostra um cartão só e esconde todo o resto, então o servidor nem manda as outras abas, o cabeçalho e o
 * painel de configurações: uma aba com vários cartões ativos abria uma página inteira para cada um.
 */
class CartaoAtivo
{
    /** Abas de cada página de área. Aba que não está aqui: a página vai inteira, como sempre foi. */
    private const ABAS = [
        'corpo'    => ['tarefas', 'treinos', 'cargas', 'dietas', 'agua', 'calorias', 'metas', 'livre'],
        'mente'    => ['tarefas', 'livros', 'estudos', 'notas', 'faculdade', 'concursos', 'livre'],
        'carteira' => ['carteira', 'invest', 'tarefas', 'livre'],
        'negocios' => ['negocios', 'tarefas', 'docs', 'clientes', 'livre'],
    ];

    /** A aba pedida, ou null se a página não está num cartão ativo (ou a aba não é conhecida). */
    public static function aba(): ?string
    {
        $v = request()->query('embed');
        if (! is_string($v) || ! preg_match('~^([A-Za-z0-9._-]{1,60})/[A-Za-z0-9._-]{1,60}$~', $v, $m)) {
            return null;
        }

        return in_array($m[1], self::ABAS[request()->attributes->get('wf_area')] ?? [], true) ? $m[1] : null;
    }

    /** A página precisa desenhar esta aba? */
    public static function mostra(string $aba): bool
    {
        $pedida = self::aba();

        return $pedida === null || $pedida === $aba;
    }

    /**
     * true só na primeira vez em cada página: o desenho dos cartões (areas/<area>/partials/blocos) vai uma vez no HTML
     * e as outras abas usam o mesmo (areas/partials/blocos-iguais).
     */
    public static function primeiroModelo(): bool
    {
        $a = request()->attributes;
        if ($a->get('wf_modelo_blocos')) {
            return false;
        }
        $a->set('wf_modelo_blocos', true);

        return true;
    }
}
