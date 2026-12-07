<?php

namespace App\Http\Controllers\Plugins\Cobrancas;


use App\Plugins\Cobrancas\Models\Cobranca;
use App\Plugins\Cobrancas\Models\Lembrete;
use App\Plugins\Cobrancas\Documento;
use App\Plugins\Cobrancas\ReguaDeLembretes;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;

class LembreteController extends Base
{
    public function index(ReguaDeLembretes $regua): View
    {
        $empresa = $this->empresa();
        $itens = $regua->pendentesDeHoje($empresa)->map(function (array $item): array {
            $cobranca = $item['cobranca'];
            $texto = $cobranca->mensagemLembrete($item['tipo']);
            $telefone = Documento::whatsapp($cobranca->cliente->telefone);

            return $item + [
                'texto' => $texto,
                'whatsapp' => $telefone ? 'https://wa.me/'.$telefone.'?text='.rawurlencode($texto) : null,
            ];
        });

        return view('plugins.cobrancas.lembretes.index', [
            'empresa' => $empresa,
            'grupos' => $itens->groupBy('tipo'),
            'emailConfigurado' => ReguaDeLembretes::emailConfigurado(),
        ]);
    }

    /**
     * Registra que o lembrete foi enviado pelo WhatsApp (o envio em si é feito pela pessoa, no link wa.me).
     */
    public function marcar(Request $request, Cobranca $cobranca): RedirectResponse
    {
        $dados = $request->validate(['tipo' => ['required', Rule::in(['antes', 'dia', 'depois'])]]);
        Lembrete::firstOrCreate(['cobranca_id' => $cobranca->id, 'tipo' => $dados['tipo'], 'canal' => 'whatsapp']);

        return back()->with('ok', 'Lembrete marcado como enviado.');
    }
}
