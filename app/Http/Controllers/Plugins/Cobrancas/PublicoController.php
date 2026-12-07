<?php

namespace App\Http\Controllers\Plugins\Cobrancas;


use App\Plugins\Cobrancas\Models\Cobranca;
use Illuminate\Http\RedirectResponse;
use Illuminate\View\View;

/**
 * Páginas sem login: venda do produto e a cobrança que o cliente final recebe pelo link.
 * A cobrança é achada só pelo código aleatório de 32 caracteres; nada aqui lista ou busca.
 */
class PublicoController extends Base
{
    public function inicio(): View
    {
        return view('plugins.cobrancas.inicio', ['planos' => config('plugin_cobrancas.planos'), 'teste' => config('plugin_cobrancas.teste')]);
    }

    public function cobranca(string $codigo): View
    {
        $cobranca = $this->porCodigo($codigo);

        return view('plugins.cobrancas.publico.cobranca', [
            'cobranca' => $cobranca,
            'empresa' => $cobranca->empresa,
            'encargos' => $cobranca->encargos(),
            'pix' => $cobranca->pixCopiaECola(),
        ]);
    }

    /**
     * "Já paguei": só avisa a empresa. A baixa continua manual, depois de conferir o extrato.
     */
    public function paguei(string $codigo): RedirectResponse
    {
        $cobranca = $this->porCodigo($codigo);
        if ($cobranca->status === 'aberta' && $cobranca->avisou_pagamento_em === null) {
            $cobranca->forceFill(['avisou_pagamento_em' => now()])->save();
        }

        return redirect()->route('cobranca.publica.cobranca', $codigo)->with('ok', 'Aviso enviado. O pagamento será conferido e confirmado em breve.');
    }

    public function recibo(string $codigo): View
    {
        $cobranca = $this->porCodigo($codigo);
        abort_unless($cobranca->status === 'paga', 404);

        return view('plugins.cobrancas.recibo', ['cobranca' => $cobranca]);
    }

    private function porCodigo(string $codigo): Cobranca
    {
        abort_unless(preg_match('/^[a-z0-9]{32}$/', $codigo) === 1, 404);

        return Cobranca::withoutGlobalScope('empresa')->where('codigo', $codigo)
            ->where('status', '!=', 'cancelada')->with(['cliente', 'empresa'])->firstOrFail();
    }
}
