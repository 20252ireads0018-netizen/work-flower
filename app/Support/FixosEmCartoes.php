<?php

namespace App\Support;

/**
 * Cópia dos cartões FIXOS de uma área do sistema (Treinos, Dietas, Água, Livros, Lançamentos...) em cartões comuns
 * (tabela, lista, texto), para "Levar tudo de uma área para outra" (MoverCartoes::moverTudo).
 *
 * Os cartões fixos só existem na página da própria área (corpo.js, mente.js, carteira.js), então o Diverso e as áreas
 * criadas não sabem mostrá-los. Antes, levar o Corpo para o Diverso trazia só os blocos livres e a aba ficava vazia.
 * Agora cada aba chega com uma cópia do conteúdo dos cartões fixos. O original continua guardado na área de origem.
 *
 * Entrada: o estado da área (objeto lido do banco). Saída por aba: lista de [titulo, tipo, dados, largura, altura].
 */
class FixosEmCartoes
{
    /** Linhas por tabela (o resto fica na área de origem; o título avisa). */
    public const MAX_LINHAS = 400;

    /** Anotações viram um cartão de texto cada; acima disso, ficam só na Mente. */
    public const MAX_NOTAS = 60;

    private const REFEICOES = ['cafe' => 'Café da manhã', 'almoco' => 'Almoço', 'lanche' => 'Lanche', 'jantar' => 'Jantar'];

    private const DIAS = ['seg' => 'Seg', 'ter' => 'Ter', 'qua' => 'Qua', 'qui' => 'Qui', 'sex' => 'Sex', 'sab' => 'Sáb', 'dom' => 'Dom'];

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
