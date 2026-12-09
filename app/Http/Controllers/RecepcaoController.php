<?php

namespace App\Http\Controllers;

use App\Support\Plugins;
use App\Support\Recepcao;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

/** Recepção "Você veio pelo quê?" (App\Support\Recepcao): aparece logo depois de criar a conta e pode ser refeita. */
class RecepcaoController extends Controller
{
    public function index(Request $request): View
    {
        $u = $request->user();

        return view('recepcao', [
            'opcoes' => Recepcao::OPCOES,
            'catalogo' => Plugins::CATALOGO,
            'ilimitado' => Plugins::ilimitado($u),
            'limite' => Plugins::LIMITE_GRATIS,
            'jaTem' => Plugins::instalados($u),
        ]);
    }

    public function escolher(Request $request): RedirectResponse
    {
        $d = $request->validate(['escolha' => ['required', Rule::in(array_keys(Recepcao::OPCOES))]], ['escolha.required' => 'Escolha uma opção.']);
        try {
            [$area, $instalados, $sugeridos] = Recepcao::montar($request, $request->user(), $d['escolha']);
        } catch (ValidationException $e) {
            return back()->with('erro', collect($e->errors())->flatten()->first());
        }
        $nomes = fn ($l) => implode(', ', array_map(fn ($p) => Plugins::CATALOGO[$p]['nome'], $l));
        $msg = 'Seu workflow "' . $area['nome'] . '" está pronto' . ($instalados ? ' com ' . $nomes($instalados) : '') . '.';
        if ($sugeridos) {
            $msg .= ' Também combinam com você: ' . $nomes($sugeridos) . ' (na página de plugins; no plano gratuito, tire um plugin para baixar outro).';
        }

        return redirect($area['url'])->with('ok', $msg);
    }
}
