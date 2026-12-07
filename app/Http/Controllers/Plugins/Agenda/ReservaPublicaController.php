<?php

namespace App\Http\Controllers\Plugins\Agenda;

use App\Http\Controllers\Controller;

use App\Plugins\Agenda\Models\Agendamento;
use App\Plugins\Agenda\Models\Empresa;
use App\Plugins\Agenda\Models\Profissional;
use App\Plugins\Agenda\Models\Servico;
use App\Plugins\Agenda\Disponibilidade;
use App\Plugins\Agenda\Fmt;
use App\Plugins\Agenda\ReservaRecusada;
use App\Plugins\Agenda\Reservas;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Página pública de reserva de cada empresa (/e/{slug}). O middleware DefinirEmpresa já limitou
 * todas as consultas à empresa do endereço.
 */
class ReservaPublicaController extends Controller
{
    private function empresa(Request $r): Empresa
    {
        return $r->attributes->get('empresa');
    }

    public function inicio(Request $request)
    {
        $empresa = $this->empresa($request);
        $servicos = Servico::where('ativo', true)->orderBy('nome')
            ->with(['profissionais' => fn ($q) => $q->where('ativo', true)->orderBy('nome')])->get()
            ->filter(fn ($s) => $s->profissionais->isNotEmpty())->values();

        return view('plugins.agenda.publico.reservar', [
            'servicos' => $servicos,
            'fechada' => $empresa->bloqueada || $empresa->situacao() === 'expirado',
            'dadosJs' => [
                'servicos' => $servicos->map(fn ($s) => [
                    'id' => $s->id, 'nome' => $s->nome, 'descricao' => $s->descricao, 'duracao' => $s->duracaoTexto(),
                    'preco' => $s->preco_centavos ? Fmt::brl($s->preco_centavos) : '',
                    'profissionais' => $s->profissionais->map(fn ($p) => ['id' => $p->id, 'nome' => $p->nome, 'cor' => $p->cor])->values(),
                ]),
                'urlDias' => route('agendar.dias', $empresa->slug),
                'urlHorarios' => route('agendar.horarios', $empresa->slug),
            ],
        ]);
    }

    /** Serviço e profissionais aceitos, a partir dos parâmetros (profissional 0/vazio = qualquer um). */
    private function escolha(Request $request): array
    {
        $dados = $request->validate([
            'servico' => ['required', 'integer'],
            'profissional' => ['nullable', 'integer'],
        ]);
        $servico = Servico::where('ativo', true)->findOrFail($dados['servico']);
        $profs = Disponibilidade::profissionaisDe($servico);
        if (! empty($dados['profissional'])) {
            $profs = $profs->where('id', (int) $dados['profissional'])->values();
            abort_if($profs->isEmpty(), 404);
        }

        return [$servico, $profs];
    }

    /** Dias da janela de reserva, marcando quais têm horário livre. */
    public function dias(Request $request)
    {
        $empresa = $this->empresa($request);
        [$servico, $profs] = $this->escolha($request);
        $ignorar = $this->ignorar($request);

        $dias = [];
        $bloqueado = [];
        for ($i = 0; $i <= $empresa->janela_dias; $i++) {
            $d = today()->addDays($i);
            $mes = $d->format('Y-m');
            $bloqueado[$mes] ??= $empresa->motivoBloqueio($d) !== null;
            $livre = ! $bloqueado[$mes] && count(Disponibilidade::horariosDeQualquer($empresa, $servico, $profs, $d, $ignorar)) > 0;
            $dias[] = [
                'data' => $d->toDateString(),
                'dia' => $d->format('d'),
                'semana' => mb_substr($d->translatedFormat('D'), 0, 3),
                'mes' => $d->translatedFormat('M'),
                'livre' => $livre,
            ];
        }

        return response()->json(['dias' => $dias]);
    }

    public function horarios(Request $request)
    {
        $empresa = $this->empresa($request);
        [$servico, $profs] = $this->escolha($request);
        $data = $request->validate(['data' => ['required', 'date_format:Y-m-d']])['data'];
        $dia = Carbon::createFromFormat('Y-m-d', $data)->startOfDay();

        if ($empresa->motivoBloqueio($dia)) {
            return response()->json(['horarios' => []]);
        }

        return response()->json([
            'horarios' => Disponibilidade::horariosDeQualquer($empresa, $servico, $profs, $dia, $this->ignorar($request)),
        ]);
    }

    /** Na remarcação, o próprio atendimento não conta como ocupado. */
    private function ignorar(Request $request): ?int
    {
        $codigo = $request->query('codigo');

        return is_string($codigo) && $codigo !== '' ? Agendamento::where('codigo', $codigo)->value('id') : null;
    }

    public function reservar(Request $request)
    {
        $empresa = $this->empresa($request);
        [$servico, $profs] = $this->escolha($request);
        $dados = $request->validate([
            'data' => ['required', 'date_format:Y-m-d'],
            'hora' => ['required', 'date_format:H:i'],
            'nome' => ['required', 'string', 'min:2', 'max:120'],
            'telefone' => ['required', 'string', 'regex:/^\D*(\d\D*){10,11}$/'],
            'email' => ['nullable', 'email', 'max:160'],
            'observacoes' => ['nullable', 'string', 'max:300'],
        ]);
        $inicio = Carbon::createFromFormat('Y-m-d H:i', $dados['data'] . ' ' . $dados['hora']);

        try {
            $a = Reservas::criar($empresa, $servico, $profs->all(), $inicio, $dados, 'online', true, $dados['observacoes'] ?? null);
        } catch (ReservaRecusada $e) {
            $msg = $e->motivo === 'limite'
                ? 'No momento não é possível agendar online. Entre em contato com ' . $empresa->nome . '.'
                : $e->getMessage();

            return back()->withInput()->withErrors(['hora' => $msg]);
        }

        return redirect()->route('agendar.reserva', [$empresa->slug, $a->codigo])->with('nova', true);
    }

    private function doCodigo(string $codigo): Agendamento
    {
        abort_unless(strlen($codigo) === 32, 404);

        return Agendamento::where('codigo', $codigo)->with(['servico', 'profissional', 'cliente', 'empresa'])->firstOrFail();
    }

    public function reserva(Request $request, string $slug, string $codigo)
    {
        return view('plugins.agenda.publico.reserva', ['a' => $this->doCodigo($codigo)]);
    }

    public function remarcarForm(Request $request, string $slug, string $codigo)
    {
        $a = $this->doCodigo($codigo);
        if (! $a->clientePodeAlterar()) {
            return redirect()->route('agendar.reserva', [$slug, $codigo]);
        }

        return view('plugins.agenda.publico.remarcar', ['a' => $a, 'dadosJs' => [
            'urlDias' => route('agendar.dias', $slug), 'urlHorarios' => route('agendar.horarios', $slug),
            'servico' => $a->servico_id, 'profissional' => $a->profissional_id, 'codigo' => $a->codigo,
        ]]);
    }

    public function remarcar(Request $request, string $slug, string $codigo)
    {
        $a = $this->doCodigo($codigo);
        $dados = $request->validate([
            'data' => ['required', 'date_format:Y-m-d'],
            'hora' => ['required', 'date_format:H:i'],
        ]);
        if (! $a->clientePodeAlterar()) {
            return redirect()->route('agendar.reserva', [$slug, $codigo])->withErrors(['hora' => 'Este horário não pode mais ser alterado pelo link. Fale com ' . $a->empresa->nome . '.']);
        }
        $prof = Profissional::findOrFail($a->profissional_id);

        try {
            Reservas::mover($a, $prof, Carbon::createFromFormat('Y-m-d H:i', $dados['data'] . ' ' . $dados['hora']), true);
        } catch (ReservaRecusada $e) {
            return back()->withErrors(['hora' => $e->getMessage()]);
        }

        return redirect()->route('agendar.reserva', [$slug, $codigo])->with('ok', 'Horário remarcado.');
    }

    public function cancelar(Request $request, string $slug, string $codigo)
    {
        $a = $this->doCodigo($codigo);
        if (! $a->clientePodeAlterar()) {
            return redirect()->route('agendar.reserva', [$slug, $codigo])->withErrors(['hora' => 'Este horário não pode mais ser cancelado pelo link. Fale com ' . $a->empresa->nome . '.']);
        }
        $a->update(['status' => 'cancelado']);

        return redirect()->route('agendar.reserva', [$slug, $codigo])->with('ok', 'Agendamento cancelado.');
    }
}
