<?php

namespace App\Http\Controllers\Plugins\Cobrancas;


use App\Plugins\Cobrancas\Models\Cliente;
use App\Plugins\Cobrancas\Models\Plano;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ClienteController extends Base
{
    public function index(Request $request): View
    {
        $busca = trim((string) $request->query('q'));
        $situacao = $request->query('situacao');

        $clientes = Cliente::query()
            ->when($busca !== '', fn ($consulta) => $consulta->where(function ($consulta) use ($busca): void {
                $consulta->where('nome', 'like', "%{$busca}%")
                    ->orWhere('email', 'like', "%{$busca}%")
                    ->orWhere('documento', 'like', "%{$busca}%")
                    ->orWhere('telefone', 'like', "%{$busca}%");
            }))
            ->when($situacao === 'ativos', fn ($consulta) => $consulta->where('ativo', true))
            ->when($situacao === 'inativos', fn ($consulta) => $consulta->where('ativo', false))
            ->withCount(['assinaturas as assinaturas_ativas' => fn ($consulta) => $consulta->where('status', 'ativa')])
            ->withCount(['cobrancas as cobrancas_atrasadas' => fn ($consulta) => $consulta->atrasadas()])
            ->orderBy('nome')->paginate(20)->withQueryString();

        return view('plugins.cobrancas.clientes.index', ['clientes' => $clientes, 'busca' => $busca, 'situacao' => $situacao, 'empresa' => $this->empresa()]);
    }

    public function create(): View
    {
        return view('plugins.cobrancas.clientes.form', ['cliente' => new Cliente(['ativo' => true]), 'empresa' => $this->empresa()]);
    }

    public function store(Request $request): RedirectResponse
    {
        $dados = $this->validar($request);
        if ($dados['ativo'] && ! $this->empresa()->podeAtivarMaisClientes()) {
            return $this->limiteAtingido();
        }
        $cliente = Cliente::create($dados);

        return redirect()->route('plugins.cobrancas.clientes.show', $cliente)->with('ok', 'Cliente cadastrado. Agora crie a assinatura dele.');
    }

    public function show(Cliente $cliente): View
    {
        return view('plugins.cobrancas.clientes.show', [
            'cliente' => $cliente,
            'empresa' => $this->empresa(),
            'assinaturas' => $cliente->assinaturas()->with('plano')->latest()->get(),
            'cobrancas' => $cliente->cobrancas()->with('empresa')->orderByDesc('vencimento')->limit(60)->get(),
            'planos' => Plano::query()->where('ativo', true)->orderBy('nome')->get(),
        ]);
    }

    public function edit(Cliente $cliente): View
    {
        return view('plugins.cobrancas.clientes.form', ['cliente' => $cliente, 'empresa' => $this->empresa()]);
    }

    public function update(Request $request, Cliente $cliente): RedirectResponse
    {
        $dados = $this->validar($request);
        if ($dados['ativo'] && ! $cliente->ativo && ! $this->empresa()->podeAtivarMaisClientes()) {
            return $this->limiteAtingido();
        }
        $cliente->update($dados);

        return redirect()->route('plugins.cobrancas.clientes.show', $cliente)->with('ok', 'Cliente atualizado.');
    }

    public function destroy(Cliente $cliente): RedirectResponse
    {
        if ($cliente->cobrancas()->where('status', 'paga')->exists()) {
            return back()->with('erro', 'Este cliente tem pagamentos registrados. Para preservar o histórico, marque-o como inativo.');
        }
        $cliente->delete();

        return redirect()->route('plugins.cobrancas.clientes.index')->with('ok', 'Cliente excluído.');
    }

    public function exportar(): StreamedResponse
    {
        $campos = $this->empresa()->camposClientes();
        $cabecalho = array_merge(['Nome', 'CPF/CNPJ', 'E-mail', 'Telefone', 'Situação'], array_column($campos, 'rotulo'), ['Observações']);

        $linhas = Cliente::query()->orderBy('nome')->lazy()->map(fn (Cliente $cliente): array => array_merge(
            [$cliente->nome, $cliente->documento, $cliente->email, $cliente->telefone, $cliente->ativo ? 'Ativo' : 'Inativo'],
            array_map(fn (array $campo) => $cliente->extras[$campo['chave']] ?? '', $campos),
            [$cliente->observacoes],
        ));

        return $this->csv('clientes.csv', $cabecalho, $linhas);
    }

    /**
     * @return array<string, mixed>
     */
    private function validar(Request $request): array
    {
        $dados = $request->validate([
            'nome' => ['required', 'string', 'min:2', 'max:160'],
            'documento' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:190'],
            'telefone' => ['nullable', 'string', 'max:20'],
            'observacoes' => ['nullable', 'string', 'max:2000'],
            'extras' => ['nullable', 'array'],
            'extras.*' => ['nullable', 'string', 'max:255'],
        ]);
        $dados['ativo'] = $request->boolean('ativo');

        // Só entram os campos livres que a empresa configurou
        $extras = [];
        foreach ($this->empresa()->camposClientes() as $campo) {
            $valor = trim((string) ($dados['extras'][$campo['chave']] ?? ''));
            if ($valor !== '') {
                $extras[$campo['chave']] = $valor;
            }
        }
        $dados['extras'] = $extras;

        return $dados;
    }

    private function limiteAtingido(): RedirectResponse
    {
        $empresa = $this->empresa();
        $mensagem = $empresa->podeOperar()
            ? 'Você atingiu o limite de '.$empresa->limiteClientes().' clientes ativos do seu plano ('.$empresa->nomePlano().'). Mude de plano para cadastrar mais.'
            : 'Seu período de uso terminou. Escolha um plano para continuar.';

        return back()->withInput()->with('erro', $mensagem);
    }
}
