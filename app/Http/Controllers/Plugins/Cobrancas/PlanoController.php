<?php

namespace App\Http\Controllers\Plugins\Cobrancas;


use App\Plugins\Cobrancas\Models\Plano;
use App\Plugins\Cobrancas\Dinheiro;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

/**
 * Planos que a empresa oferece aos clientes dela (mensalidade, anuidade...).
 */
class PlanoController extends Base
{
    public function index(): View
    {
        return view('plugins.cobrancas.planos.index', [
            'planos' => Plano::query()->withCount(['assinaturas as assinaturas_ativas' => fn ($consulta) => $consulta->where('status', 'ativa')])
                ->orderBy('nome')->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Plano::create($this->validar($request));

        return back()->with('ok', 'Plano criado.');
    }

    public function update(Request $request, Plano $plano): RedirectResponse
    {
        $plano->update($this->validar($request));

        return back()->with('ok', 'Plano atualizado. Assinaturas já criadas mantêm o valor delas.');
    }

    public function destroy(Plano $plano): RedirectResponse
    {
        $plano->delete();

        return back()->with('ok', 'Plano excluído. As assinaturas existentes continuam valendo.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validar(Request $request): array
    {
        $dados = $request->validate([
            'nome' => ['required', 'string', 'min:2', 'max:120'],
            'valor' => ['required', 'string', 'max:20'],
            'periodicidade' => ['required', Rule::in(array_keys(config('plugin_cobrancas.periodicidades')))],
        ]);
        $centavos = Dinheiro::paraCentavos($dados['valor']);
        if (! $centavos) {
            throw ValidationException::withMessages(['valor' => 'Informe um valor maior que zero.']);
        }

        return [
            'nome' => $dados['nome'],
            'valor_centavos' => $centavos,
            'periodicidade' => (int) $dados['periodicidade'],
            'ativo' => $request->isMethod('post') ? true : $request->boolean('ativo'),
        ];
    }
}
