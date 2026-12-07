<?php

namespace App\Http\Controllers\Plugins\Cobrancas;


use App\Plugins\Cobrancas\Models\Cobranca;
use App\Plugins\Cobrancas\Dinheiro;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RelatorioController extends Base
{
    /**
     * Inadimplência: cobranças vencidas e não pagas, agrupadas por cliente, com encargos até hoje.
     */
    public function inadimplencia(Request $request): View|StreamedResponse
    {
        $empresa = $this->empresa();
        $atrasadas = Cobranca::query()->atrasadas()->with('cliente')->orderBy('vencimento')->get()
            ->each(fn (Cobranca $cobranca) => $cobranca->setRelation('empresa', $empresa));

        $porCliente = $atrasadas->groupBy('cliente_id')->map(fn ($cobrancas): array => [
            'cliente' => $cobrancas->first()->cliente,
            'quantidade' => $cobrancas->count(),
            'original' => (int) $cobrancas->sum('valor_centavos'),
            'atualizado' => (int) $cobrancas->sum(fn (Cobranca $cobranca) => $cobranca->totalAtualizado()),
            'mais_antiga' => $cobrancas->min('vencimento'),
            'maior_atraso' => (int) $cobrancas->max(fn (Cobranca $cobranca) => $cobranca->diasDeAtraso()),
        ])->sortByDesc('atualizado')->values();

        if ($request->query('formato') === 'csv') {
            return $this->csv('inadimplencia.csv', [
                'Cliente', 'Telefone', 'E-mail', 'Cobranças vencidas', 'Valor original', 'Valor atualizado', 'Vencimento mais antigo', 'Dias de atraso',
            ], $porCliente->map(fn (array $linha): array => [
                $linha['cliente']->nome, $linha['cliente']->telefone, $linha['cliente']->email, $linha['quantidade'],
                Dinheiro::numero($linha['original']), Dinheiro::numero($linha['atualizado']),
                $linha['mais_antiga']->format('d/m/Y'), $linha['maior_atraso'],
            ]));
        }

        $faixas = ['Até 15 dias' => 0, '16 a 30 dias' => 0, '31 a 60 dias' => 0, 'Mais de 60 dias' => 0];
        foreach ($atrasadas as $cobranca) {
            $dias = $cobranca->diasDeAtraso();
            $faixa = match (true) {
                $dias <= 15 => 'Até 15 dias', $dias <= 30 => '16 a 30 dias', $dias <= 60 => '31 a 60 dias', default => 'Mais de 60 dias',
            };
            $faixas[$faixa] += $cobranca->valor_centavos;
        }

        return view('plugins.cobrancas.relatorios.inadimplencia', [
            'porCliente' => $porCliente,
            'faixas' => $faixas,
            'totalOriginal' => (int) $atrasadas->sum('valor_centavos'),
            'totalAtualizado' => (int) $porCliente->sum('atualizado'),
        ]);
    }

    /**
     * Receita: pagamentos registrados no período, por mês e por forma de pagamento.
     */
    public function receita(Request $request): View|StreamedResponse
    {
        $dados = $request->validate([
            'de' => ['nullable', 'date', 'after:2000-01-01'],
            'ate' => ['nullable', 'date', 'after_or_equal:de', 'before:2100-01-01'],
        ]);
        $de = isset($dados['de']) ? Carbon::parse($dados['de']) : today()->startOfMonth()->subMonths(5);
        $ate = isset($dados['ate']) ? Carbon::parse($dados['ate']) : today();

        $pagas = Cobranca::query()->where('status', 'paga')
            ->whereBetween('pago_em', [$de->toDateString(), $ate->toDateString()])
            ->with('cliente')->orderBy('pago_em')->get();
        $formas = config('plugin_cobrancas.formas_pagamento');

        if ($request->query('formato') === 'csv') {
            return $this->csv('receita.csv', ['Pago em', 'Cliente', 'Descrição', 'Forma', 'Valor original', 'Multa', 'Juros', 'Valor pago'],
                $pagas->map(fn (Cobranca $cobranca): array => [
                    $cobranca->pago_em->format('d/m/Y'), $cobranca->cliente->nome, $cobranca->descricao,
                    $formas[$cobranca->forma_pagamento] ?? '', Dinheiro::numero($cobranca->valor_centavos),
                    Dinheiro::numero($cobranca->multa_centavos), Dinheiro::numero($cobranca->juros_centavos),
                    Dinheiro::numero($cobranca->valor_pago_centavos),
                ]));
        }

        return view('plugins.cobrancas.relatorios.receita', [
            'de' => $de, 'ate' => $ate,
            'total' => (int) $pagas->sum('valor_pago_centavos'),
            'quantidade' => $pagas->count(),
            'encargos' => (int) $pagas->sum(fn (Cobranca $cobranca) => $cobranca->multa_centavos + $cobranca->juros_centavos),
            'porMes' => $pagas->groupBy(fn (Cobranca $cobranca) => $cobranca->pago_em->format('m/Y'))
                ->map(fn ($grupo): array => ['total' => (int) $grupo->sum('valor_pago_centavos'), 'quantidade' => $grupo->count()]),
            'porForma' => $pagas->groupBy('forma_pagamento')
                ->map(fn ($grupo, $forma): array => ['nome' => $formas[$forma] ?? 'Outro', 'total' => (int) $grupo->sum('valor_pago_centavos'), 'quantidade' => $grupo->count()])
                ->sortByDesc('total')->values(),
            'pagas' => $pagas,
        ]);
    }
}
