<?php

namespace App\Http\Controllers\Plugins\Cobrancas;


use App\Plugins\Cobrancas\Models\Cliente;
use App\Plugins\Cobrancas\Models\Cobranca;
use App\Plugins\Cobrancas\Dinheiro;
use App\Plugins\Cobrancas\GeradorDeCobrancas;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CobrancaController extends Base
{
    public function index(Request $request): View
    {
        $filtros = $this->filtros($request);
        $consulta = $this->filtrada($filtros);

        return view('plugins.cobrancas.cobrancas.index', [
            'cobrancas' => (clone $consulta)->with(['cliente', 'empresa'])->orderBy('vencimento', $filtros['situacao'] === 'pagas' ? 'desc' : 'asc')
                ->paginate(25)->withQueryString(),
            'total' => (int) (clone $consulta)->sum('valor_centavos'),
            'filtros' => $filtros,
        ]);
    }

    public function create(Request $request): View
    {
        return view('plugins.cobrancas.cobrancas.form', [
            'clientes' => Cliente::query()->where('ativo', true)->orderBy('nome')->get(['id', 'nome']),
            'clienteId' => (int) $request->query('cliente'),
        ]);
    }

    /**
     * Cobrança avulsa (fora de assinatura).
     */
    public function store(Request $request): RedirectResponse
    {
        $dados = $request->validate([
            'cliente_id' => ['required', 'integer', $this->existeNaEmpresa('clientes')],
            'descricao' => ['required', 'string', 'min:2', 'max:160'],
            'valor' => ['required', 'string', 'max:20'],
            'vencimento' => ['required', 'date', 'after:2000-01-01', 'before:2100-01-01'],
            'observacoes' => ['nullable', 'string', 'max:1000'],
        ]);
        $centavos = Dinheiro::paraCentavos($dados['valor']);
        if (! $centavos) {
            throw ValidationException::withMessages(['valor' => 'Informe um valor maior que zero.']);
        }

        $cobranca = Cobranca::create([
            'cliente_id' => $dados['cliente_id'],
            'descricao' => $dados['descricao'],
            'valor_centavos' => $centavos,
            'vencimento' => $dados['vencimento'],
            'observacoes' => $dados['observacoes'] ?? null,
        ]);

        return redirect()->route('plugins.cobrancas.cobrancas.show', $cobranca)->with('ok', 'Cobrança criada. Envie o link ao cliente.');
    }

    public function show(Cobranca $cobranca): View
    {
        $cobranca->load(['cliente', 'assinatura', 'empresa', 'lembretes']);

        return view('plugins.cobrancas.cobrancas.show', [
            'cobranca' => $cobranca,
            'encargos' => $cobranca->encargos(),
            'pix' => $cobranca->pixCopiaECola(),
        ]);
    }

    public function recibo(Cobranca $cobranca): View
    {
        abort_unless($cobranca->status === 'paga', 404);

        return view('plugins.cobrancas.recibo', ['cobranca' => $cobranca->load(['cliente', 'empresa'])]);
    }

    /**
     * Baixa manual: data e forma do pagamento. Multa e juros são calculados para a data informada.
     */
    public function baixa(Request $request, Cobranca $cobranca): RedirectResponse
    {
        if ($cobranca->status !== 'aberta') {
            return back()->with('erro', 'Esta cobrança não está em aberto.');
        }
        $dados = $request->validate([
            'pago_em' => ['required', 'date', 'before_or_equal:today', 'after:2000-01-01'],
            'forma_pagamento' => ['required', Rule::in(array_keys(config('plugin_cobrancas.formas_pagamento')))],
            'valor_pago' => ['nullable', 'string', 'max:20'],
        ]);
        $pagoEm = Carbon::parse($dados['pago_em'])->startOfDay();
        $encargos = $cobranca->encargos($pagoEm);
        $calculado = $cobranca->valor_centavos + $encargos['multa'] + $encargos['juros'];
        $pago = filled($dados['valor_pago'] ?? null) ? Dinheiro::paraCentavos($dados['valor_pago']) : $calculado;
        if ($pago === null) {
            throw ValidationException::withMessages(['valor_pago' => 'Valor pago inválido.']);
        }

        $cobranca->forceFill([
            'status' => 'paga',
            'pago_em' => $pagoEm,
            'forma_pagamento' => $dados['forma_pagamento'],
            'multa_centavos' => $encargos['multa'],
            'juros_centavos' => $encargos['juros'],
            'valor_pago_centavos' => $pago,
        ])->save();

        return back()->with('ok', 'Pagamento registrado: '.Dinheiro::formatar($pago).'.');
    }

    public function estornar(Cobranca $cobranca): RedirectResponse
    {
        if ($cobranca->status === 'aberta') {
            return back()->with('erro', 'Esta cobrança já está em aberto.');
        }
        $cobranca->forceFill([
            'status' => 'aberta', 'pago_em' => null, 'forma_pagamento' => null,
            'multa_centavos' => 0, 'juros_centavos' => 0, 'valor_pago_centavos' => null,
        ])->save();

        return back()->with('ok', 'Cobrança reaberta.');
    }

    public function cancelar(Cobranca $cobranca): RedirectResponse
    {
        if ($cobranca->status !== 'aberta') {
            return back()->with('erro', 'Só é possível cancelar cobranças em aberto.');
        }
        $cobranca->forceFill(['status' => 'cancelada'])->save();

        return back()->with('ok', 'Cobrança cancelada.');
    }

    public function dispensarAviso(Cobranca $cobranca): RedirectResponse
    {
        $cobranca->forceFill(['avisou_pagamento_em' => null])->save();

        return back()->with('ok', 'Aviso dispensado.');
    }

    /**
     * Gera agora as cobranças do período desta empresa (o mesmo que o agendamento faz todo dia).
     */
    public function gerar(GeradorDeCobrancas $gerador): RedirectResponse
    {
        $geradas = $gerador->gerarParaEmpresa($this->empresa());

        return back()->with('ok', $geradas > 0 ? "{$geradas} cobrança(s) gerada(s)." : 'Nenhuma cobrança nova: está tudo gerado.');
    }

    public function exportar(Request $request): StreamedResponse
    {
        $formas = config('plugin_cobrancas.formas_pagamento');
        $linhas = $this->filtrada($this->filtros($request))->with(['cliente', 'empresa'])->orderBy('vencimento')->lazy()
            ->map(fn (Cobranca $cobranca): array => [
                $cobranca->cliente->nome,
                $cobranca->descricao,
                $cobranca->vencimento->format('d/m/Y'),
                Dinheiro::numero($cobranca->valor_centavos),
                $cobranca->atrasada() ? 'Atrasada' : ucfirst($cobranca->status),
                $cobranca->pago_em?->format('d/m/Y'),
                $formas[$cobranca->forma_pagamento] ?? '',
                Dinheiro::numero($cobranca->status === 'paga' ? $cobranca->multa_centavos : $cobranca->encargos()['multa']),
                Dinheiro::numero($cobranca->status === 'paga' ? $cobranca->juros_centavos : $cobranca->encargos()['juros']),
                $cobranca->status === 'paga' ? Dinheiro::numero($cobranca->valor_pago_centavos) : '',
                $cobranca->urlPublica(),
            ]);

        return $this->csv('cobrancas.csv', [
            'Cliente', 'Descrição', 'Vencimento', 'Valor', 'Situação', 'Pago em', 'Forma', 'Multa', 'Juros', 'Valor pago', 'Link',
        ], $linhas);
    }

    /**
     * @return array{situacao: string, de: ?string, ate: ?string, q: string}
     */
    private function filtros(Request $request): array
    {
        $dados = $request->validate([
            'situacao' => ['nullable', Rule::in(['abertas', 'atrasadas', 'pagas', 'canceladas', 'todas'])],
            'de' => ['nullable', 'date'],
            'ate' => ['nullable', 'date'],
            'q' => ['nullable', 'string', 'max:100'],
        ]);

        return [
            'situacao' => $dados['situacao'] ?? 'abertas',
            'de' => $dados['de'] ?? null,
            'ate' => $dados['ate'] ?? null,
            'q' => trim((string) ($dados['q'] ?? '')),
        ];
    }

    /**
     * @param  array{situacao: string, de: ?string, ate: ?string, q: string}  $filtros
     */
    private function filtrada(array $filtros): Builder
    {
        return Cobranca::query()
            ->when($filtros['situacao'] === 'abertas', fn (Builder $consulta) => $consulta->abertas())
            ->when($filtros['situacao'] === 'atrasadas', fn (Builder $consulta) => $consulta->atrasadas())
            ->when($filtros['situacao'] === 'pagas', fn (Builder $consulta) => $consulta->where('status', 'paga'))
            ->when($filtros['situacao'] === 'canceladas', fn (Builder $consulta) => $consulta->where('status', 'cancelada'))
            ->when($filtros['de'], fn (Builder $consulta, string $de) => $consulta->whereDate('vencimento', '>=', $de))
            ->when($filtros['ate'], fn (Builder $consulta, string $ate) => $consulta->whereDate('vencimento', '<=', $ate))
            ->when($filtros['q'] !== '', fn (Builder $consulta) => $consulta->where(function (Builder $consulta) use ($filtros): void {
                $consulta->where('descricao', 'like', '%'.$filtros['q'].'%')
                    ->orWhereHas('cliente', fn (Builder $cliente) => $cliente->where('nome', 'like', '%'.$filtros['q'].'%'));
            }));
    }
}
