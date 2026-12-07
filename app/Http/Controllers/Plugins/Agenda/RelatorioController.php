<?php

namespace App\Http\Controllers\Plugins\Agenda;

use App\Http\Controllers\Controller;

use App\Plugins\Agenda\Models\Agendamento;
use App\Plugins\Agenda\Models\Profissional;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class RelatorioController extends Controller
{
    public function index(Request $request)
    {
        $f = $request->validate([
            'de' => ['nullable', 'date_format:Y-m-d'],
            'ate' => ['nullable', 'date_format:Y-m-d'],
            'profissional' => ['nullable', 'integer'],
        ]);
        $de = isset($f['de']) ? Carbon::createFromFormat('Y-m-d', $f['de'])->startOfDay() : today()->startOfMonth();
        $ate = isset($f['ate']) ? Carbon::createFromFormat('Y-m-d', $f['ate'])->endOfDay() : today()->endOfMonth();
        if ($ate->lt($de)) {
            [$de, $ate] = [$ate->copy()->startOfDay(), $de->copy()->endOfDay()];
        }
        $profId = $f['profissional'] ?? null;

        $ags = Agendamento::whereBetween('inicio', [$de, $ate])
            ->when($profId, fn ($q) => $q->where('profissional_id', $profId))
            ->get(['profissional_id', 'status', 'preco_centavos', 'pago', 'valor_pago_centavos']);

        $profs = Profissional::orderBy('nome')->get();
        $linhas = $profs->map(fn ($p) => ['nome' => $p->nome, 'cor' => $p->cor] + self::resumo($ags->where('profissional_id', $p->id)))
            ->filter(fn ($l) => $l['total'] > 0 || $l['cancelados'] > 0)->values();

        return view('plugins.agenda.painel.relatorio', [
            'de' => $de, 'ate' => $ate, 'profId' => $profId, 'profs' => $profs,
            'geral' => self::resumo($ags), 'linhas' => $linhas,
        ]);
    }

    /** Previsto = preço dos atendimentos não cancelados e sem falta; realizado = pagamentos registrados. */
    public static function resumo($ags): array
    {
        $ativos = $ags->where('status', '!=', 'cancelado');

        return [
            'total' => $ativos->count(),
            'compareceu' => $ativos->where('status', 'compareceu')->count(),
            'faltas' => $ativos->where('status', 'faltou')->count(),
            'marcados' => $ativos->where('status', 'marcado')->count(),
            'cancelados' => $ags->where('status', 'cancelado')->count(),
            'previsto' => (int) $ativos->where('status', '!=', 'faltou')->sum('preco_centavos'),
            'realizado' => (int) $ags->where('pago', true)->sum('valor_pago_centavos'),
        ];
    }
}
