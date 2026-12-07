<?php

namespace App\Http\Controllers\Plugins\Agenda;

use App\Http\Controllers\Controller;

use App\Plugins\Agenda\Models\Bloqueio;
use App\Plugins\Agenda\Models\Horario;
use App\Plugins\Agenda\Models\Profissional;
use App\Plugins\Agenda\Models\Servico;
use App\Plugins\Agenda\Fmt;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Cadastros do dono: serviços, equipe, horários, folgas e dados da empresa. */
class ConfigController extends Controller
{
    /* ================= Serviços ================= */

    public function servicos()
    {
        return view('plugins.agenda.painel.servicos', [
            'servicos' => Servico::with('profissionais:id')->orderByDesc('ativo')->orderBy('nome')->get(),
            'profs' => Profissional::where('ativo', true)->orderBy('nome')->get(),
        ]);
    }

    public function servicoSalvar(Request $request, ?Servico $servico = null)
    {
        $dados = $request->validate([
            'nome' => ['required', 'string', 'min:2', 'max:120'],
            'descricao' => ['nullable', 'string', 'max:300'],
            'duracao_min' => ['required', 'integer', 'min:5', 'max:720'],
            'preco' => ['nullable', 'string', 'max:20', 'regex:/^[\d.,\sR$]*$/'],
            'ativo' => ['nullable', 'boolean'],
            'profissionais' => ['nullable', 'array'],
            'profissionais.*' => ['integer'],
        ]);
        $servico ??= new Servico;
        $servico->fill([
            'nome' => $dados['nome'], 'descricao' => $dados['descricao'] ?? null, 'duracao_min' => $dados['duracao_min'],
            'preco_centavos' => min(Fmt::centavos($dados['preco'] ?? ''), 100000000),
            'ativo' => $servico->exists ? (bool) ($dados['ativo'] ?? false) : true,
        ])->save();
        // só profissionais desta empresa (a consulta já é filtrada)
        $servico->profissionais()->sync(Profissional::whereIn('id', $dados['profissionais'] ?? [])->pluck('id'));

        return back()->with('ok', 'Serviço salvo.');
    }

    /* ================= Equipe ================= */

    public function equipe(Request $request)
    {
        $empresa = $request->attributes->get('empresa');

        return view('plugins.agenda.painel.equipe', [
            'profs' => Profissional::with(['servicos:id'])->orderByDesc('ativo')->orderBy('nome')->get(),
            'servicos' => Servico::where('ativo', true)->orderBy('nome')->get(),
            'limite' => $empresa->limiteProfissionais(),
            'ativos' => $empresa->profissionaisAtivos(),
        ]);
    }

    public function profissionalSalvar(Request $request, ?Profissional $profissional = null)
    {
        $request->merge(['telefone' => Fmt::digitos($request->input('telefone')) ?: null]);
        $dados = $request->validate([
            'nome' => ['required', 'string', 'min:2', 'max:120'],
            'telefone' => ['nullable', 'digits_between:10,11'],
            'email' => ['nullable', 'email', 'max:160'],
            'cor' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'ativo' => ['nullable', 'boolean'],
            'servicos' => ['nullable', 'array'],
            'servicos.*' => ['integer'],
        ]);
        $empresa = $request->attributes->get('empresa');
        $novo = ! $profissional;
        $profissional ??= new Profissional;
        $ativo = $novo ? true : (bool) ($dados['ativo'] ?? false);

        // limite do plano: vale ao criar e ao reativar
        if ($ativo && ($novo || ! $profissional->ativo) && ! $empresa->podeAdicionarProfissional()) {
            return back()->withInput()->withErrors(['nome' => 'Seu plano permite ' . $empresa->limiteProfissionais() . ' profissional(is) ativo(s). Mude de plano para adicionar mais.']);
        }

        $profissional->fill([
            'nome' => $dados['nome'], 'telefone' => $dados['telefone'] ?? null, 'email' => $dados['email'] ?? null,
            'cor' => $dados['cor'] ?? ($profissional->cor ?: '#0f766e'), 'ativo' => $ativo,
        ])->save();
        $profissional->servicos()->sync(Servico::whereIn('id', $dados['servicos'] ?? [])->pluck('id'));

        return back()->with('ok', 'Profissional salvo.');
    }

    /* ================= Horários, folgas e bloqueios ================= */

    public function horarios(Request $request)
    {
        $profId = $request->validate(['profissional' => ['nullable', 'integer']])['profissional'] ?? null;
        $prof = $profId ? Profissional::findOrFail($profId) : null;
        $linhas = Horario::when($prof, fn ($q) => $q->where('profissional_id', $prof->id), fn ($q) => $q->whereNull('profissional_id'))
            ->orderBy('inicio')->get()->groupBy('dia_semana');

        return view('plugins.agenda.painel.horarios', [
            'prof' => $prof, 'linhas' => $linhas,
            'profs' => Profissional::where('ativo', true)->orderBy('nome')->get(),
            'bloqueios' => Bloqueio::with('profissional')->where('fim', '>=', now())->orderBy('inicio')->get(),
        ]);
    }

    public function horariosSalvar(Request $request)
    {
        $dados = $request->validate([
            'profissional' => ['nullable', 'integer'],
            'dias' => ['nullable', 'array', 'max:7'],
            'dias.*' => ['array', 'max:4'],
            'dias.*.*.inicio' => ['nullable', 'date_format:H:i'],
            'dias.*.*.fim' => ['nullable', 'date_format:H:i'],
        ]);
        $prof = ! empty($dados['profissional']) ? Profissional::findOrFail($dados['profissional']) : null;

        $novas = [];
        foreach ($dados['dias'] ?? [] as $dia => $faixas) {
            if (! in_array((int) $dia, range(0, 6), true)) {
                continue;
            }
            foreach ($faixas as $f) {
                if (empty($f['inicio']) || empty($f['fim'])) {
                    continue;
                }
                if ($f['fim'] <= $f['inicio']) {
                    return back()->withInput()->withErrors(['dias' => 'Em ' . Horario::DIAS[$dia] . ', o fim precisa ser depois do início.']);
                }
                $novas[] = ['profissional_id' => $prof?->id, 'dia_semana' => (int) $dia, 'inicio' => $f['inicio'], 'fim' => $f['fim']];
            }
        }

        DB::transaction(function () use ($prof, $novas) {
            Horario::when($prof, fn ($q) => $q->where('profissional_id', $prof->id), fn ($q) => $q->whereNull('profissional_id'))->delete();
            foreach ($novas as $n) {
                Horario::create($n);
            }
        });

        return back()->with('ok', $prof && ! $novas ? $prof->nome . ' voltou a seguir o horário da empresa.' : 'Horários salvos.');
    }

    public function bloqueioCriar(Request $request)
    {
        $dados = $request->validate([
            'profissional' => ['nullable', 'integer'],
            'inicio' => ['required', 'date_format:Y-m-d\TH:i'],
            'fim' => ['required', 'date_format:Y-m-d\TH:i', 'after:inicio'],
            'motivo' => ['nullable', 'string', 'max:120'],
        ]);
        $prof = ! empty($dados['profissional']) ? Profissional::findOrFail($dados['profissional']) : null;
        Bloqueio::create([
            'profissional_id' => $prof?->id,
            'inicio' => Carbon::createFromFormat('Y-m-d\TH:i', $dados['inicio']),
            'fim' => Carbon::createFromFormat('Y-m-d\TH:i', $dados['fim']),
            'motivo' => $dados['motivo'] ?? null,
        ]);

        return back()->with('ok', 'Bloqueio criado. Esses horários não aparecem mais para reserva.');
    }

    public function bloqueioApagar(Bloqueio $bloqueio)
    {
        $bloqueio->delete();

        return back()->with('ok', 'Bloqueio removido.');
    }

    /* ================= Dados da empresa ================= */

    public function empresa()
    {
        return view('plugins.agenda.painel.empresa');
    }

    public function empresaSalvar(Request $request)
    {
        $empresa = $request->attributes->get('empresa');
        $request->merge(['telefone' => Fmt::digitos($request->input('telefone')) ?: null, 'slug' => Str::slug((string) $request->input('slug'))]);
        $dados = $request->validate([
            'nome' => ['required', 'string', 'min:2', 'max:120'],
            'slug' => ['required', 'string', 'min:3', 'max:60', Rule::unique('ag_empresas', 'slug')->ignore($empresa->id)],
            'segmento' => ['nullable', 'string', 'max:60'],
            'telefone' => ['nullable', 'digits_between:10,11'],
            'email' => ['nullable', 'email', 'max:160'],
            'endereco' => ['nullable', 'string', 'max:200'],
            'descricao' => ['nullable', 'string', 'max:500'],
            'cor' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'intervalo_min' => ['required', 'integer', 'in:10,15,20,30,60'],
            'antecedencia_min' => ['required', 'integer', 'min:0', 'max:10080'],
            'janela_dias' => ['required', 'integer', 'min:1', 'max:120'],
        ]);
        $empresa->update($dados);

        return back()->with('ok', 'Dados da empresa salvos.');
    }
}
