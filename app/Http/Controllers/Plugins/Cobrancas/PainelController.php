<?php

namespace App\Http\Controllers\Plugins\Cobrancas;


use App\Plugins\Cobrancas\Models\Cliente;
use App\Plugins\Cobrancas\Models\Cobranca;
use Illuminate\View\View;

class PainelController extends Base
{
    public function __invoke(): View
    {
        $empresa = $this->empresa();
        $hoje = today();
        $inicioMes = $hoje->copy()->startOfMonth();
        $fimMes = $hoje->copy()->endOfMonth();

        $abertas = Cobranca::query()->abertas();
        $recebidoPorMes = [];
        for ($i = 5; $i >= 0; $i--) {
            $mes = $hoje->copy()->startOfMonth()->subMonths($i);
            $recebidoPorMes[$mes->format('m/y')] = (int) Cobranca::query()->where('status', 'paga')
                ->whereBetween('pago_em', [$mes->toDateString(), $mes->copy()->endOfMonth()->toDateString()])
                ->sum('valor_pago_centavos');
        }

        return view('plugins.cobrancas.painel', [
            'empresa' => $empresa,
            'aReceber' => (int) (clone $abertas)->sum('valor_centavos'),
            'qtdAbertas' => (clone $abertas)->count(),
            'atrasado' => (int) Cobranca::query()->atrasadas()->sum('valor_centavos'),
            'qtdAtrasadas' => Cobranca::query()->atrasadas()->count(),
            'recebidoMes' => (int) end($recebidoPorMes),
            'previstoMes' => (int) Cobranca::query()->where('status', '!=', 'cancelada')
                ->whereBetween('vencimento', [$inicioMes->toDateString(), $fimMes->toDateString()])->sum('valor_centavos'),
            'clientesAtivos' => Cliente::query()->where('ativo', true)->count(),
            'avisos' => Cobranca::query()->abertas()->whereNotNull('avisou_pagamento_em')
                ->with('cliente')->orderByDesc('avisou_pagamento_em')->limit(10)->get(),
            'proximas' => Cobranca::query()->abertas()->whereDate('vencimento', '>=', $hoje)
                ->with('cliente')->orderBy('vencimento')->limit(8)->get(),
            'atrasadas' => Cobranca::query()->atrasadas()->with(['cliente', 'empresa'])->orderBy('vencimento')->limit(8)->get(),
            'recebidoPorMes' => $recebidoPorMes,
        ]);
    }
}
