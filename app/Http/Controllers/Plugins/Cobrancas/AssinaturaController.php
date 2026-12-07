<?php

namespace App\Http\Controllers\Plugins\Cobrancas;


use App\Plugins\Cobrancas\Models\Assinatura;
use App\Plugins\Cobrancas\Models\Cliente;
use App\Plugins\Cobrancas\Models\Plano;
use App\Plugins\Cobrancas\Dinheiro;
use App\Plugins\Cobrancas\GeradorDeCobrancas;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

class AssinaturaController extends Base
{
    public function store(Request $request, Cliente $cliente, GeradorDeCobrancas $gerador): RedirectResponse
    {
        $dados = $this->validar($request);
        $assinatura = new Assinatura($dados);
        $assinatura->cliente_id = $cliente->id;
        $assinatura->save();

        $empresa = $this->empresa();
        $geradas = $cliente->ativo
            ? $gerador->gerarParaAssinatura($assinatura, today()->addDays((int) $empresa->gerar_dias_antes))
            : 0;

        return redirect()->route('plugins.cobrancas.clientes.show', $cliente)->with('ok', $geradas > 0
            ? "Assinatura criada e {$geradas} cobrança(s) gerada(s)."
            : 'Assinatura criada. A cobrança será gerada '.$empresa->gerar_dias_antes.' dias antes do vencimento.');
    }

    public function edit(Assinatura $assinatura): View
    {
        return view('plugins.cobrancas.assinaturas.form', [
            'assinatura' => $assinatura->load('cliente'),
            'planos' => Plano::query()->where('ativo', true)->orderBy('nome')->get(),
        ]);
    }

    public function update(Request $request, Assinatura $assinatura): RedirectResponse
    {
        $assinatura->update($this->validar($request));

        return redirect()->route('plugins.cobrancas.clientes.show', $assinatura->cliente_id)
            ->with('ok', 'Assinatura atualizada. Vale para as próximas cobranças; as já geradas não mudam.');
    }

    public function status(Request $request, Assinatura $assinatura): RedirectResponse
    {
        $dados = $request->validate(['status' => ['required', Rule::in(['ativa', 'pausada', 'cancelada'])]]);
        $assinatura->update($dados);

        return back()->with('ok', 'Assinatura '.$dados['status'].'.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validar(Request $request): array
    {
        $dados = $request->validate([
            'plano_id' => ['nullable', 'integer', $this->existeNaEmpresa('planos')],
            'descricao' => ['nullable', 'string', 'max:160'],
            'valor' => ['nullable', 'string', 'max:20'],
            'periodicidade' => ['nullable', Rule::in(array_keys(config('plugin_cobrancas.periodicidades')))],
            'dia_vencimento' => ['required', 'integer', 'between:1,31'],
            'inicio' => ['required', 'date', 'after:2000-01-01', 'before:2100-01-01'],
            'fim' => ['nullable', 'date', 'after_or_equal:inicio', 'before:2100-01-01'],
            'reajuste' => ['nullable', 'string', 'max:10'],
            'proximo_reajuste' => ['nullable', 'date', 'before:2100-01-01'],
        ]);

        $plano = filled($dados['plano_id'] ?? null) ? Plano::query()->find($dados['plano_id']) : null;
        $centavos = filled($dados['valor'] ?? null) ? Dinheiro::paraCentavos($dados['valor']) : $plano?->valor_centavos;
        if (! $centavos) {
            throw ValidationException::withMessages(['valor' => 'Informe um valor maior que zero ou escolha um plano.']);
        }
        $descricao = filled($dados['descricao'] ?? null) ? $dados['descricao'] : $plano?->nome;
        if (blank($descricao)) {
            throw ValidationException::withMessages(['descricao' => 'Informe a descrição ou escolha um plano.']);
        }
        $reajuste = filled($dados['reajuste'] ?? null) ? Dinheiro::paraPontosBase($dados['reajuste']) : 0;
        if ($reajuste === null) {
            throw ValidationException::withMessages(['reajuste' => 'Percentual de reajuste inválido.']);
        }

        return [
            'plano_id' => $plano?->id,
            'descricao' => $descricao,
            'valor_centavos' => $centavos,
            'periodicidade' => (int) ($dados['periodicidade'] ?? $plano?->periodicidade ?? 1),
            'dia_vencimento' => (int) $dados['dia_vencimento'],
            'inicio' => $dados['inicio'],
            'fim' => $dados['fim'] ?? null,
            'reajuste_bp' => $reajuste,
            'proximo_reajuste' => $reajuste > 0 ? ($dados['proximo_reajuste'] ?? null) : null,
        ];
    }
}
