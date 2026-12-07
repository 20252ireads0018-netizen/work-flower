<?php

namespace App\Http\Controllers\Plugins\Agenda;

use App\Http\Controllers\Controller;

use App\Plugins\Agenda\Models\Cliente;
use App\Plugins\Agenda\Fmt;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ClienteController extends Controller
{
    public function index(Request $request)
    {
        $busca = trim((string) ($request->validate(['q' => ['nullable', 'string', 'max:80']])['q'] ?? ''));
        $so = null;

        $clientes = Cliente::query()
            ->when($so !== null, fn ($q) => $q->whereHas('agendamentos', fn ($a) => $a->where('profissional_id', $so)))
            ->when($busca !== '', function ($q) use ($busca) {
                $d = Fmt::digitos($busca);
                $q->where(fn ($w) => $w->where('nome', 'like', '%' . addcslashes($busca, '%_\\') . '%')
                    ->when($d !== '', fn ($x) => $x->orWhere('telefone', 'like', "%$d%")));
            })
            ->withCount(['agendamentos as atendimentos' => fn ($q) => $q->where('status', '!=', 'cancelado')])
            ->withMax('agendamentos as ultimo', 'inicio')
            ->orderBy('nome')->paginate(30)->withQueryString();

        return view('plugins.agenda.painel.clientes', ['clientes' => $clientes, 'busca' => $busca]);
    }

    private function regras(Request $request, ?Cliente $c = null): array
    {
        $request->merge(['telefone' => Fmt::digitos($request->input('telefone'))]);

        return [
            'nome' => ['required', 'string', 'min:2', 'max:120'],
            'telefone' => ['required', 'digits_between:10,11',
                Rule::unique('ag_clientes', 'telefone')->where('empresa_id', \App\Plugins\Agenda\Contexto::id())->ignore($c?->id)],
            'email' => ['nullable', 'email', 'max:160'],
            'observacoes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function criar(Request $request)
    {
        $c = Cliente::create($request->validate($this->regras($request)));

        return redirect()->route('plugins.agenda.clientes.ver', $c)->with('ok', 'Cliente cadastrado.');
    }

    public function ver(Request $request, Cliente $cliente)
    {
        $so = null;
        $historico = $cliente->agendamentos()->with(['servico', 'profissional'])
            ->when($so !== null, fn ($q) => $q->where('profissional_id', $so))
            ->orderByDesc('inicio')->limit(200)->get();
        abort_if($so !== null && $historico->isEmpty(), 403);

        return view('plugins.agenda.painel.cliente', [
            'c' => $cliente, 'historico' => $historico,
            'resumo' => [
                'atendimentos' => $historico->where('status', 'compareceu')->count(),
                'faltas' => $historico->where('status', 'faltou')->count(),
                'futuros' => $historico->where('status', 'marcado')->filter(fn ($a) => $a->inicio->isFuture())->count(),
                'pago' => $historico->where('pago', true)->sum('valor_pago_centavos'),
            ],
        ]);
    }

    public function atualizar(Request $request, Cliente $cliente)
    {
        $so = null;
        abort_if($so !== null && ! $cliente->agendamentos()->where('profissional_id', $so)->exists(), 403);
        $cliente->update($request->validate($this->regras($request, $cliente)));

        return back()->with('ok', 'Ficha atualizada.');
    }
}
