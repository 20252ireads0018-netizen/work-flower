<?php

namespace App\Http\Controllers;

use App\Models\NegocioDado;
use App\Models\User;
use App\Support\AbasRetiradas;
use App\Support\Plugins;
use App\Support\Sincronia;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/**
 * Negócios › "Conectar seu sistema": a lógica própria da pessoa (planilha, script, n8n/Make/Zapier, o sistema da loja
 * dela, um bot…) manda vendas e custos para um negócio e lê o resumo, por um endereço com chave secreta.
 *
 *  Logado (cartão "Conectar seu sistema" na aba Negócios):
 *   GET    /negocios/api        ligado ou não, e o endereço base (sem a chave)
 *   POST   /negocios/api/chave  gera uma chave nova (aparece uma vez só; a anterior para de funcionar)
 *   DELETE /negocios/api/chave  desliga
 *  Público, autenticado pela chave no cabeçalho "Authorization: Bearer <chave>" (ou ?chave= para testar no navegador):
 *   GET    /api/negocios                 negócios da conta com o resumo do mês
 *   POST   /api/negocios/lancamentos     { tipo: venda|custo, valor, descricao, data?, canal?, categoria?, negocio?, id_externo? }
 *
 * A chave fica só como hash (plugin_dados: plugin "negocios-api", chave "token"). O lançamento entra no estado da
 * área Negócios com id próprio, então a página aberta junta com o que a pessoa estiver editando (quadro.js,
 * juntarEstados). "id_externo" evita lançar duas vezes quando o sistema da pessoa repete o envio.
 */
class NegociosApiController extends Controller
{
    private const PLUGIN = 'negocios-api';

    private const MAX_LANCAMENTOS = 20000; // por negócio (vendas + custos), para o estado não crescer sem fim

    /* ------------------------------------------------------------------ tela */

    public function status(Request $request): JsonResponse
    {
        return response()->json([
            'ligado' => (bool) Plugins::ler($request->user(), self::PLUGIN, 'token'),
            'base'   => url('/api/negocios'),
        ]);
    }

    public function gerar(Request $request): JsonResponse
    {
        $chave = 'wfn_' . Str::random(40);
        Plugins::gravar($request->user(), self::PLUGIN, 'token', hash('sha256', $chave));

        return response()->json(['ligado' => true, 'chave' => $chave, 'base' => url('/api/negocios')]);
    }

    public function desligar(Request $request): JsonResponse
    {
        Plugins::apagar($request->user(), self::PLUGIN, 'token');

        return response()->json(['ligado' => false]);
    }

    /* ------------------------------------------------------------------ API */

    public function listar(Request $request): JsonResponse
    {
        $u = $this->dono($request);
        if (! $u) return $this->semChave();

        $e = $this->estado($u->id);
        $ini = Carbon::now()->startOfMonth()->toDateString();
        $lista = [];
        foreach ($e['negocios'] as $n) {
            $vendas = array_filter($n['vendas'] ?? [], fn ($v) => is_array($v) && ($v['d'] ?? '') >= $ini);
            $custos = array_filter($n['custos'] ?? [], fn ($c) => is_array($c) && ($c['d'] ?? '') >= $ini);
            $tv = round(array_sum(array_map(fn ($v) => (float) ($v['valor'] ?? 0), $vendas)), 2);
            $tc = round(array_sum(array_map(fn ($c) => (float) ($c['valor'] ?? 0), $custos)) + array_sum(array_map(fn ($v) => (float) ($v['custo'] ?? 0), $vendas)), 2);
            $lista[] = ['id' => (string) $n['id'], 'nome' => (string) ($n['nome'] ?? ''), 'formato' => (string) ($n['formato'] ?? ''),
                'mes' => ['vendas' => $tv, 'custos' => $tc, 'lucro' => round($tv - $tc, 2), 'qtd_vendas' => count($vendas)]];
        }

        return response()->json(['negocios' => $lista, 'ativo' => $e['negAtivo'] ?? null]);
    }

    public function lancar(Request $request): JsonResponse
    {
        $u = $this->dono($request);
        if (! $u) return $this->semChave();

        $v = Validator::make($request->all(), [
            'tipo'       => ['required', 'in:venda,custo'],
            'valor'      => ['required', 'numeric', 'min:0.01', 'max:100000000'],
            'descricao'  => ['required', 'string', 'max:120'],
            'data'       => ['nullable', 'date_format:Y-m-d'],
            'canal'      => ['nullable', 'string', 'max:60'],
            'categoria'  => ['nullable', 'string', 'max:40'],
            'negocio'    => ['nullable', 'string', 'max:80'],
            'id_externo' => ['nullable', 'string', 'max:80'],
        ], [], ['descricao' => 'descrição'])->validate();

        $r = DB::transaction(function () use ($u, $v) {
            $linha = NegocioDado::where('user_id', $u->id)->where('chave', 'estado')->lockForUpdate()->first();
            $e = AbasRetiradas::decodificar($linha?->valor) ?? new \stdClass;
            $negocios = is_array($e->negocios ?? null) ? $e->negocios : [];
            if (! $negocios) return [422, ['message' => 'Crie um negócio na aba Negócios antes de mandar lançamentos.']];

            $n = $this->achar($negocios, $v['negocio'] ?? null, $e->negAtivo ?? null);
            if (! $n) return [422, ['message' => 'Negócio não encontrado. Use o id ou o nome que aparece em GET /api/negocios.']];

            $n->vendas = is_array($n->vendas ?? null) ? $n->vendas : [];
            $n->custos = is_array($n->custos ?? null) ? $n->custos : [];
            $ext = isset($v['id_externo']) ? (string) $v['id_externo'] : null;
            if ($ext !== null) {
                foreach (array_merge($n->vendas, $n->custos) as $x) {
                    if (is_object($x) && ($x->ext ?? null) === $ext) return [200, ['ok' => true, 'repetido' => true, 'id' => (string) $x->id, 'negocio' => (string) $n->id]];
                }
            }
            if (count($n->vendas) + count($n->custos) >= self::MAX_LANCAMENTOS) return [422, ['message' => 'Este negócio chegou ao limite de lançamentos guardados.']];

            $id = 'api' . strtolower(base_convert((string) (int) (microtime(true) * 1000), 10, 36)) . bin2hex(random_bytes(3));
            $valor = round((float) $v['valor'], 2);
            $d = $v['data'] ?? Carbon::now()->toDateString();
            if ($v['tipo'] === 'venda') {
                $item = (object) ['id' => $id, 'd' => $d, 'item' => trim($v['descricao']), 'valor' => $valor, 'canal' => trim((string) ($v['canal'] ?? '')), 'origem' => 'api'];
                if ($ext !== null) $item->ext = $ext;
                $n->vendas[] = $item;
            } else {
                $item = (object) ['id' => $id, 'd' => $d, 'nome' => trim($v['descricao']), 'valor' => $valor, 'cat' => trim((string) ($v['categoria'] ?? '')) ?: 'Variável', 'origem' => 'api'];
                if ($ext !== null) $item->ext = $ext;
                $n->custos[] = $item;
            }

            $valorNovo = AbasRetiradas::codificar($e);
            if ($linha) $linha->update(['valor' => $valorNovo]);
            else NegocioDado::create(['user_id' => $u->id, 'chave' => 'estado', 'valor' => $valorNovo]);

            return [201, ['ok' => true, 'id' => $id, 'negocio' => (string) $n->id, '_valor' => $valorNovo]];
        });

        [$status, $corpo] = $r;
        if (isset($corpo['_valor'])) {
            Sincronia::avisarMudanca($request, 'negocios', $u->id, $corpo['_valor']); // a página aberta busca o lançamento novo
            unset($corpo['_valor']);
        }

        return response()->json($corpo, $status);
    }

    /* ------------------------------------------------------------------ ajudantes */

    private function dono(Request $request): ?User
    {
        $chave = (string) ($request->bearerToken() ?: $request->query('chave', ''));
        if (! preg_match('/^wfn_[A-Za-z0-9]{40}$/', $chave)) return null;
        $id = DB::table('plugin_dados')->where('plugin', self::PLUGIN)->where('chave', 'token')
            ->where('valor', json_encode(hash('sha256', $chave)))->value('user_id');

        return $id ? User::find($id) : null;
    }

    private function semChave(): JsonResponse
    {
        return response()->json(['message' => 'Chave inválida ou desligada. Gere uma em Work Flower › Negócios › Conectar seu sistema.'], 401);
    }

    private function estado(int $dono): array
    {
        $e = json_decode((string) NegocioDado::where('user_id', $dono)->where('chave', 'estado')->value('valor'), true);
        $e = is_array($e) ? $e : [];
        $e['negocios'] = array_values(array_filter(is_array($e['negocios'] ?? null) ? $e['negocios'] : [], fn ($n) => is_array($n) && isset($n['id'])));

        return $e;
    }

    /** Negócio pelo id ou pelo nome (sem diferença de maiúsculas); sem nada, o negócio aberto na tela ou o primeiro. */
    private function achar(array $negocios, ?string $q, $ativo): ?object
    {
        $negocios = array_values(array_filter($negocios, fn ($n) => is_object($n) && isset($n->id)));
        if ($q === null || trim($q) === '') {
            foreach ($negocios as $n) if ((string) $n->id === (string) $ativo) return $n;

            return $negocios[0] ?? null;
        }
        foreach ($negocios as $n) if ((string) $n->id === $q) return $n;
        foreach ($negocios as $n) if (mb_strtolower(trim((string) ($n->nome ?? ''))) === mb_strtolower(trim($q))) return $n;

        return null;
    }
}
