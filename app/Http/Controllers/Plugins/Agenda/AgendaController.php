<?php

namespace App\Http\Controllers\Plugins\Agenda;

use App\Http\Controllers\Controller;

use App\Plugins\Agenda\Mail\Lembrete;
use App\Plugins\Agenda\Models\Agendamento;
use App\Plugins\Agenda\Models\Profissional;
use App\Plugins\Agenda\Models\Servico;
use App\Plugins\Agenda\Correio;
use App\Plugins\Agenda\Disponibilidade;
use App\Plugins\Agenda\Fmt;
use App\Plugins\Agenda\ReservaRecusada;
use App\Plugins\Agenda\Reservas;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;

class AgendaController extends Controller
{
    /** Usuário com papel "profissional" só enxerga e mexe na própria agenda. */
    private function restrito(Request $r): ?int
    {
        return null; // no Work Flower só o dono (a conta) usa a agenda
    }

    private function autorizar(Request $r, Agendamento $a): void
    {
        $so = $this->restrito($r);
        abort_if($so !== null && $a->profissional_id !== $so, 403);
    }

    private function profissionais(Request $r)
    {
        $so = $this->restrito($r);

        return Profissional::where('ativo', true)->when($so !== null, fn ($q) => $q->whereKey($so))->orderBy('nome')->get();
    }

    public function index(Request $request)
    {
        $filtros = $request->validate([
            'data' => ['nullable', 'date_format:Y-m-d'],
            'visao' => ['nullable', 'in:dia,semana'],
            'profissional' => ['nullable', 'integer'],
        ]);
        $empresa = $request->attributes->get('empresa');
        $data = isset($filtros['data']) ? Carbon::createFromFormat('Y-m-d', $filtros['data'])->startOfDay() : today();
        $visao = $filtros['visao'] ?? 'dia';
        $profs = $this->profissionais($request);
        $profId = $this->restrito($request) ?? ($filtros['profissional'] ?? null);

        $ini = $visao === 'semana' ? $data->copy()->startOfWeek(Carbon::MONDAY) : $data->copy();
        $fim = $visao === 'semana' ? $ini->copy()->addDays(6)->endOfDay() : $data->copy()->endOfDay();

        $ags = Agendamento::with(['cliente', 'servico', 'profissional'])
            ->whereBetween('inicio', [$ini, $fim])
            ->when($profId, fn ($q) => $q->where('profissional_id', $profId))
            ->orderBy('inicio')->get();

        $dias = [];
        for ($d = $ini->copy(); $d->lte($fim); $d->addDay()) {
            $dias[$d->toDateString()] = $ags->filter(fn ($a) => $a->inicio->isSameDay($d))->values();
        }

        return view('plugins.agenda.painel.agenda', [
            'data' => $data, 'visao' => $visao, 'profs' => $profs, 'profId' => $profId, 'dias' => $dias,
            'ativos' => $ags->where('status', '!=', 'cancelado'),
            'aviso' => $empresa->motivoBloqueio(now()),
            'restrito' => $this->restrito($request) !== null,
        ]);
    }

    /** Horários livres para o formulário do painel (sugestões). */
    public function horariosLivres(Request $request)
    {
        $dados = $request->validate([
            'servico' => ['required', 'integer'],
            'profissional' => ['required', 'integer'],
            'data' => ['required', 'date_format:Y-m-d'],
            'ignorar' => ['nullable', 'integer'],
        ]);
        $servico = Servico::findOrFail($dados['servico']);
        $prof = Profissional::findOrFail($dados['profissional']);
        $dia = Carbon::createFromFormat('Y-m-d', $dados['data']);

        return response()->json([
            'horarios' => Disponibilidade::horarios($request->attributes->get('empresa'), $servico, $prof, $dia, $dados['ignorar'] ?? null),
        ]);
    }

    public function novo(Request $request)
    {
        return view('plugins.agenda.painel.agendamento-novo', [
            'servicos' => Servico::where('ativo', true)->orderBy('nome')->with('profissionais:id')->get(),
            'profs' => $this->profissionais($request),
            'data' => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $request->query('data')) ? $request->query('data') : today()->toDateString(),
            'cliente' => $request->query('cliente') ? \App\Plugins\Agenda\Models\Cliente::find((int) $request->query('cliente')) : null,
        ]);
    }

    public function criar(Request $request)
    {
        $dados = $request->validate([
            'servico' => ['required', 'integer'],
            'profissional' => ['required', 'integer'],
            'data' => ['required', 'date_format:Y-m-d'],
            'hora' => ['required', 'date_format:H:i'],
            'nome' => ['required', 'string', 'min:2', 'max:120'],
            'telefone' => ['required', 'string', 'regex:/^\D*(\d\D*){10,11}$/'],
            'email' => ['nullable', 'email', 'max:160'],
            'observacoes' => ['nullable', 'string', 'max:500'],
        ]);
        $servico = Servico::findOrFail($dados['servico']);
        $prof = Profissional::where('ativo', true)->findOrFail($dados['profissional']);
        $so = $this->restrito($request);
        abort_if($so !== null && $prof->id !== $so, 403);
        $inicio = Carbon::createFromFormat('Y-m-d H:i', $dados['data'] . ' ' . $dados['hora']);

        try {
            // no painel a empresa pode encaixar fora do expediente; só não pode sobrepor outro atendimento
            $a = Reservas::criar($request->attributes->get('empresa'), $servico, [$prof], $inicio, $dados, 'painel', false, $dados['observacoes'] ?? null);
        } catch (ReservaRecusada $e) {
            return back()->withInput()->withErrors(['hora' => $e->motivo === 'limite' ? $e->getMessage() : 'Já existe um atendimento desse profissional nesse horário.']);
        }

        return redirect()->route('plugins.agenda.ag.ver', $a)->with('ok', 'Atendimento marcado.');
    }

    public function ver(Request $request, Agendamento $agendamento)
    {
        $this->autorizar($request, $agendamento);
        $agendamento->load(['cliente', 'servico', 'profissional', 'empresa']);

        return view('plugins.agenda.painel.agendamento', [
            'a' => $agendamento,
            'profs' => $this->profissionais($request),
            'servicos' => Servico::where('ativo', true)->orWhere('id', $agendamento->servico_id)->orderBy('nome')->get(),
            'emailPronto' => Correio::configurado(),
        ]);
    }

    public function mover(Request $request, Agendamento $agendamento)
    {
        $this->autorizar($request, $agendamento);
        $dados = $request->validate([
            'servico' => ['required', 'integer'],
            'profissional' => ['required', 'integer'],
            'data' => ['required', 'date_format:Y-m-d'],
            'hora' => ['required', 'date_format:H:i'],
            'observacoes' => ['nullable', 'string', 'max:500'],
        ]);
        $servico = Servico::findOrFail($dados['servico']);
        $prof = Profissional::findOrFail($dados['profissional']);
        $so = $this->restrito($request);
        abort_if($so !== null && $prof->id !== $so, 403);

        try {
            Reservas::mover($agendamento, $prof, Carbon::createFromFormat('Y-m-d H:i', $dados['data'] . ' ' . $dados['hora']), false, $servico);
        } catch (ReservaRecusada $e) {
            return back()->withInput()->withErrors(['hora' => $e->getMessage()]);
        }
        $agendamento->update(['observacoes' => $dados['observacoes'] ?? null]);

        return back()->with('ok', 'Atendimento atualizado.');
    }

    public function status(Request $request, Agendamento $agendamento)
    {
        $this->autorizar($request, $agendamento);
        $dados = $request->validate(['status' => ['required', 'in:marcado,compareceu,faltou,cancelado']]);

        if ($agendamento->status === 'cancelado' && $dados['status'] !== 'cancelado') {
            // reativar só se o horário continuar livre
            $ocupado = Agendamento::where('profissional_id', $agendamento->profissional_id)
                ->where('status', '!=', 'cancelado')->where('id', '!=', $agendamento->id)
                ->where('inicio', '<', $agendamento->fim)->where('fim', '>', $agendamento->inicio)->exists();
            if ($ocupado) {
                return back()->withErrors(['status' => 'O horário deste atendimento já foi ocupado por outro.']);
            }
        }
        $agendamento->update(['status' => $dados['status']]);

        return back()->with('ok', 'Situação atualizada: ' . Agendamento::STATUS[$dados['status']] . '.');
    }

    public function pagamento(Request $request, Agendamento $agendamento)
    {
        $this->autorizar($request, $agendamento);
        $dados = $request->validate([
            'pago' => ['required', 'boolean'],
            'valor' => ['nullable', 'string', 'max:20', 'regex:/^[\d.,\sR$]*$/'],
        ]);

        if ($dados['pago']) {
            $valor = ($dados['valor'] ?? '') !== '' ? Fmt::centavos($dados['valor']) : $agendamento->preco_centavos;
            $agendamento->update(['pago' => true, 'valor_pago_centavos' => min($valor, 100000000), 'pago_em' => now()]);
        } else {
            $agendamento->update(['pago' => false, 'valor_pago_centavos' => 0, 'pago_em' => null]);
        }

        return back()->with('ok', $dados['pago'] ? 'Pagamento registrado.' : 'Pagamento desfeito.');
    }

    /** Lembrete por e-mail (só aparece quando o envio de e-mail está configurado e o cliente tem e-mail). */
    public function lembrete(Request $request, Agendamento $agendamento)
    {
        $this->autorizar($request, $agendamento);
        $agendamento->load(['cliente', 'servico', 'profissional', 'empresa']);
        if (! Correio::configurado() || ! $agendamento->cliente->email) {
            return back()->withErrors(['lembrete' => 'O envio de e-mail não está configurado ou o cliente não tem e-mail.']);
        }
        try {
            Mail::to($agendamento->cliente->email)->send(new Lembrete($agendamento));
        } catch (\Throwable $e) {
            report($e);

            return back()->withErrors(['lembrete' => 'Não foi possível enviar o e-mail agora.']);
        }
        $agendamento->update(['lembrete_em' => now()]);

        return back()->with('ok', 'Lembrete enviado por e-mail.');
    }
}
