<?php

namespace App\Http\Controllers;

use App\Models\DiversoDado;
use App\Models\Tarefa;
use App\Models\User;
use App\Support\AbasRetiradas;
use App\Support\Plugins;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\View\View;
use Throwable;

/**
 * Conector do Claude (MCP, "Streamable HTTP" sem sessão): o Claude lê e mexe no Work Flower da pessoa sem abrir o navegador.
 *  POST /mcp/{token}   JSON-RPC 2.0 (initialize, tools/list, tools/call, ping)
 *  GET  /conectar-claude        página com o endereço para colar em claude.ai › Configurações › Conectores › Adicionar conector
 *  POST /conectar-claude        gera um endereço novo (o antigo para de funcionar)
 * O token fica só como hash (plugin_dados: plugin "claude-mcp", chave "token").
 */
class ClaudeMcpController extends Controller
{
    private const VERSAO = '2025-06-18';

    public function pagina(Request $request): View
    {
        return view('claude.conectar', [
            'url' => session('claude_mcp_url'),
            'temToken' => (bool) Plugins::ler($request->user(), 'claude-mcp', 'token'),
        ]);
    }

    public function gerar(Request $request): RedirectResponse
    {
        $token = Str::random(48);
        Plugins::gravar($request->user(), 'claude-mcp', 'token', hash('sha256', $token));

        return redirect()->route('claude.conectar')->with('claude_mcp_url', route('claude.mcp', $token));
    }

    public function desligar(Request $request): RedirectResponse
    {
        Plugins::apagar($request->user(), 'claude-mcp', 'token');

        return redirect()->route('claude.conectar')->with('ok', 'Conector desligado.');
    }

    public function mcp(Request $request, string $token): JsonResponse|Response
    {
        if ($request->isMethod('get')) {
            return response('', 405, ['Allow' => 'POST']);
        }
        $u = self::dono($token);
        if (! $u) {
            return response()->json(['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32001, 'message' => 'Endereço do conector inválido ou desligado. Gere outro em Work Flower › Conectar Claude.']], 401);
        }
        $msg = $request->json()->all();
        if (array_is_list($msg) && $msg !== []) { // lote
            $out = array_values(array_filter(array_map(fn ($m) => $this->responder($u, (array) $m), $msg)));

            return $out ? response()->json($out) : response('', 202);
        }
        $r = $this->responder($u, $msg);

        return $r ? response()->json($r) : response('', 202);
    }

    private function responder(User $u, array $m): ?array
    {
        $id = $m['id'] ?? null;
        $metodo = (string) ($m['method'] ?? '');
        if (! array_key_exists('id', $m)) {
            return null; // notificação (ex.: notifications/initialized)
        }
        try {
            $res = match ($metodo) {
                'initialize' => [
                    'protocolVersion' => (string) ($m['params']['protocolVersion'] ?? self::VERSAO),
                    'capabilities' => ['tools' => ['listChanged' => false]],
                    'serverInfo' => ['name' => 'work-flower', 'title' => 'Work Flower', 'version' => '1.0'],
                    'instructions' => 'Work Flower de '.$u->name.': áreas (Corpo, Mente, Carteira, Negócios, Diverso…), tarefas, quadros com abas e blocos de texto e os textos da Mesa de Escrita.',
                ],
                'ping' => (object) [],
                'tools/list' => ['tools' => self::ferramentas()],
                'tools/call' => $this->chamar($u, (string) ($m['params']['name'] ?? ''), (array) ($m['params']['arguments'] ?? [])),
                default => throw new \InvalidArgumentException('Método não suportado: '.$metodo, -32601),
            };

            return ['jsonrpc' => '2.0', 'id' => $id, 'result' => $res];
        } catch (Throwable $e) {
            $cod = $e->getCode() === -32601 ? -32601 : -32603;

            return ['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => $cod, 'message' => $e->getMessage()]];
        }
    }

    private static function ferramentas(): array
    {
        $obj = fn (array $props = [], array $req = []) => ['type' => 'object', 'properties' => (object) $props] + ($req ? ['required' => $req] : []);

        return [
            ['name' => 'listar_tarefas', 'title' => 'Listar tarefas', 'description' => 'Tarefas do Work Flower (pendentes, em andamento e concluídas), opcionalmente de uma área.',
                'inputSchema' => $obj(['area' => ['type' => 'string', 'description' => 'corpo, mente, carteira, negocios, diverso…'], 'status' => ['type' => 'string', 'enum' => ['pendente', 'andamento', 'concluida']]]),
                'annotations' => ['readOnlyHint' => true]],
            ['name' => 'criar_tarefa', 'title' => 'Criar tarefa', 'description' => 'Cria uma tarefa numa área do Work Flower.',
                'inputSchema' => $obj(['titulo' => ['type' => 'string'], 'area' => ['type' => 'string'], 'descricao' => ['type' => 'string'], 'prazo' => ['type' => 'string', 'description' => 'AAAA-MM-DD']], ['titulo'])],
            ['name' => 'atualizar_tarefa', 'title' => 'Mudar status da tarefa', 'description' => 'Muda o status de uma tarefa (pendente, andamento, concluida).',
                'inputSchema' => $obj(['id' => ['type' => 'integer'], 'status' => ['type' => 'string', 'enum' => ['pendente', 'andamento', 'concluida']]], ['id', 'status'])],
            ['name' => 'ler_quadros', 'title' => 'Ler quadros', 'description' => 'Abas e blocos de texto dos quadros do WorkFlower (Diverso e áreas criadas). Use "busca" para filtrar.',
                'inputSchema' => $obj(['busca' => ['type' => 'string']]), 'annotations' => ['readOnlyHint' => true]],
            ['name' => 'listar_textos', 'title' => 'Listar textos da Mesa de Escrita', 'description' => 'Textos guardados na Mesa de Escrita (id e título).',
                'inputSchema' => $obj(), 'annotations' => ['readOnlyHint' => true]],
            ['name' => 'ler_texto', 'title' => 'Ler texto da Mesa de Escrita', 'description' => 'Conteúdo de um texto da Mesa de Escrita (texto puro).',
                'inputSchema' => $obj(['id' => ['type' => 'integer']], ['id']), 'annotations' => ['readOnlyHint' => true]],
        ];
    }

    /** Frase do que o Claude está fazendo agora (o bonequinho dele aparece na tela por ~1 minuto). */
    private const FRASES = [
        'listar_tarefas' => 'Olhando suas tarefas…', 'criar_tarefa' => 'Criando a tarefa “%s”', 'atualizar_tarefa' => 'Atualizando uma tarefa',
        'ler_quadros' => 'Lendo seus quadros…', 'listar_textos' => 'Procurando seus textos…', 'ler_texto' => 'Lendo um texto da Mesa de Escrita',
    ];

    private function chamar(User $u, string $nome, array $a): array
    {
        if (isset(self::FRASES[$nome])) {
            \Illuminate\Support\Facades\Cache::put('claude-atividade:'.$u->id, [
                'frase' => sprintf(self::FRASES[$nome], Str::limit((string) ($a['titulo'] ?? ''), 60)),
                'acao' => $nome, 'em' => (int) floor(microtime(true) * 1000),
            ], 120);
        }
        $txt = fn ($dados) => ['content' => [['type' => 'text', 'text' => is_string($dados) ? $dados : json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)]]];
        $areas = array_keys(Tarefa::AREAS);

        switch ($nome) {
            case 'listar_tarefas':
                $q = Tarefa::where('user_id', $u->id)->orderByDesc('updated_at')->limit(200);
                if (! empty($a['area'])) $q->where('area', $a['area']);
                if (! empty($a['status'])) $q->where('status', $a['status']);

                return $txt($q->get(['id', 'area', 'titulo', 'descricao', 'status', 'prazo'])->toArray());
            case 'criar_tarefa':
                $area = in_array($a['area'] ?? '', $areas, true) ? $a['area'] : 'diverso';
                $t = Tarefa::create(['user_id' => $u->id, 'area' => $area, 'titulo' => Str::limit((string) ($a['titulo'] ?? 'Tarefa'), 180, ''),
                    'descricao' => isset($a['descricao']) ? Str::limit((string) $a['descricao'], 5000, '') : null, 'status' => 'pendente',
                    'prazo' => ! empty($a['prazo']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $a['prazo']) ? $a['prazo'] : null]);

                return $txt('Tarefa criada (id '.$t->id.') na área '.$area.'.');
            case 'atualizar_tarefa':
                $t = Tarefa::where('user_id', $u->id)->findOrFail((int) ($a['id'] ?? 0));
                abort_unless(in_array($a['status'] ?? '', ['pendente', 'andamento', 'concluida'], true), 422);
                $t->update(['status' => $a['status']]);

                return $txt('Tarefa '.$t->id.' agora está '.$t->status.'.');
            case 'ler_quadros':
                $busca = mb_strtolower(trim((string) ($a['busca'] ?? '')));
                $out = [];
                foreach (DiversoDado::where('user_id', $u->id)->where('chave', 'not like', 'sqlz.%')->limit(30)->get(['chave', 'valor']) as $linha) {
                    $e = AbasRetiradas::decodificar($linha->valor);
                    if (! is_object($e)) continue;
                    $abas = [];
                    foreach ((array) ($e->abas ?? []) as $ab) $abas[(string) ($ab->id ?? '')] = (string) ($ab->nome ?? 'Aba');
                    foreach ((array) ($e->blocos ?? []) as $b) {
                        if (($b->tipo ?? '') !== 'texto' || ! is_object($b->dados ?? null)) continue;
                        $texto = trim(html_entity_decode(strip_tags(preg_replace('~<\s*(br|/p|/div|/li)\b[^>]*>~i', "\n", (string) ($b->dados->texto ?? ''))), ENT_QUOTES, 'UTF-8'));
                        $titulo = (string) ($b->titulo ?? '');
                        if ($busca !== '' && ! str_contains(mb_strtolower($titulo.' '.$texto), $busca)) continue;
                        $out[] = ['aba' => $abas[(string) ($b->aba ?? '')] ?? null, 'titulo' => $titulo, 'texto' => Str::limit($texto, 4000)];
                    }
                }

                return $txt($out ?: 'Nenhum bloco de texto encontrado.');
            case 'listar_textos':
                return $txt(array_values(array_map(fn ($p) => ['id' => $p['id'] ?? null, 'titulo' => $p['titulo'] ?? ''],
                    array_filter((array) Plugins::ler($u, 'mesa-escrita', 'labs', []), fn ($p) => ($p['area'] ?? '') === 'escrita'))));
            case 'ler_texto':
                $d = Plugins::ler($u, 'mesa-escrita', 'lab.'.(int) ($a['id'] ?? 0));
                abort_unless($d, 404, 'Texto não encontrado.');
                $bruto = json_decode(base64_decode((string) ($d['dados']['b64'] ?? ''), true) ?: '', true);
                $html = (string) ($bruto['html'] ?? '');

                return $txt(trim(html_entity_decode(strip_tags(preg_replace('~<\s*(br|/p|/div|/h\d|/li|/blockquote)\b[^>]*>~i', "\n", $html)), ENT_QUOTES, 'UTF-8')) ?: '(texto vazio)');
        }

        throw new \InvalidArgumentException('Ferramenta desconhecida: '.$nome);
    }

    private static function dono(string $token): ?User
    {
        if (strlen($token) < 40) return null;
        $id = DB::table('plugin_dados')->where('plugin', 'claude-mcp')->where('chave', 'token')
            ->where('valor', json_encode(hash('sha256', $token)))->value('user_id');

        return $id ? User::find($id) : null;
    }
}
