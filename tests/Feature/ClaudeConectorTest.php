<?php

namespace Tests\Feature;

use App\Models\DiversoDado;
use App\Models\Tarefa;
use App\Models\User;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Conector do Claude (MCP por HTTP) e o bonequinho que mostra o que ele está fazendo. */
class ClaudeConectorTest extends TestCase
{
    use RefreshDatabase;

    /** Gera o endereço pela página (como a pessoa faz) e devolve o token. */
    private function conectar(User $u): string
    {
        $this->actingAs($u)->get('/conectar-claude')->assertOk()->assertSee('Gerar endereço');
        $r = $this->actingAs($u)->post('/conectar-claude')->assertRedirect('/conectar-claude');
        $url = session('claude_mcp_url');
        $this->assertMatchesRegularExpression('~/mcp/([A-Za-z0-9]{48})$~', $url);
        $this->actingAs($u)->get('/conectar-claude')->assertSee($url); // aparece uma vez, logo depois de gerar
        auth()->logout();
        $this->flushSession();

        return substr($url, -48);
    }

    private function rpc(string $token, string $metodo, array $params = [], $id = 1)
    {
        $corpo = ['jsonrpc' => '2.0', 'method' => $metodo] + ($params ? ['params' => $params] : []) + ($id === null ? [] : ['id' => $id]);

        return $this->postJson('/mcp/'.$token, $corpo);
    }

    private function ferramenta(string $token, string $nome, array $args = []): string
    {
        $r = $this->rpc($token, 'tools/call', ['name' => $nome, 'arguments' => (object) $args])->assertOk();
        $this->assertArrayNotHasKey('error', $r->json(), json_encode($r->json()));

        return $r->json('result.content.0.text');
    }

    public function test_aperto_de_mao_e_lista_de_ferramentas_sem_sessao_nem_csrf(): void
    {
        $t = $this->conectar(User::factory()->create());
        $this->rpc($t, 'initialize', ['protocolVersion' => '2025-06-18', 'capabilities' => (object) [], 'clientInfo' => ['name' => 'claude', 'version' => '1']])
            ->assertOk()->assertJsonPath('result.protocolVersion', '2025-06-18')->assertJsonPath('result.serverInfo.name', 'work-flower')
            ->assertJsonPath('result.capabilities.tools.listChanged', false);
        $this->rpc($t, 'notifications/initialized', [], null)->assertStatus(202);
        $nomes = array_column($this->rpc($t, 'tools/list')->json('result.tools'), 'name');
        $this->assertSame(['listar_tarefas', 'criar_tarefa', 'atualizar_tarefa', 'ler_quadros', 'listar_textos', 'ler_texto'], $nomes);
        $this->rpc($t, 'ping')->assertJsonPath('result', []);
        $this->rpc($t, 'resources/list')->assertJsonPath('error.code', -32601);
        $this->get('/mcp/'.$t)->assertStatus(405);
    }

    public function test_tarefas_criar_listar_concluir_e_contas_separadas(): void
    {
        $eu = User::factory()->create();
        $outra = User::factory()->create();
        Tarefa::create(['user_id' => $outra->id, 'area' => 'mente', 'titulo' => 'Segredo da outra conta', 'status' => 'pendente']);
        $t = $this->conectar($eu);

        $this->assertStringContainsString('na área mente', $this->ferramenta($t, 'criar_tarefa', ['titulo' => 'Gravar roteiro do livro', 'area' => 'mente', 'prazo' => '2027-01-05']));
        $this->ferramenta($t, 'criar_tarefa', ['titulo' => 'Área inventada vai para o Diverso', 'area' => 'naoexiste']);
        $lista = json_decode($this->ferramenta($t, 'listar_tarefas'), true);
        $this->assertEqualsCanonicalizing(['Gravar roteiro do livro', 'Área inventada vai para o Diverso'], array_column($lista, 'titulo'));
        $this->assertSame('diverso', collect($lista)->firstWhere('titulo', 'Área inventada vai para o Diverso')['area']);

        $id = collect($lista)->firstWhere('titulo', 'Gravar roteiro do livro')['id'];
        $this->ferramenta($t, 'atualizar_tarefa', ['id' => $id, 'status' => 'concluida']);
        $this->assertSame('concluida', Tarefa::find($id)->status);
        $this->assertCount(1, json_decode($this->ferramenta($t, 'listar_tarefas', ['status' => 'concluida']), true));

        // não alcança a tarefa da outra conta
        $alheia = Tarefa::where('user_id', $outra->id)->value('id');
        $this->rpc($t, 'tools/call', ['name' => 'atualizar_tarefa', 'arguments' => ['id' => $alheia, 'status' => 'concluida']])->assertJsonPath('error.code', -32603);
        $this->assertSame('pendente', Tarefa::find($alheia)->status);
    }

    public function test_le_quadros_e_textos_da_mesa(): void
    {
        $u = User::factory()->create();
        DiversoDado::create(['user_id' => $u->id, 'chave' => 'estado', 'valor' => json_encode([
            'abas' => [['id' => 'a1', 'nome' => 'Roteiros']],
            'blocos' => [['id' => 'b1', 'aba' => 'a1', 'tipo' => 'texto', 'titulo' => 'Reels do livro', 'dados' => ['texto' => '<p>Gancho: a capitã desconfia do irmão.</p>']]],
        ])]);
        Plugins::gravar($u, 'mesa-escrita', 'labs', [['id' => 7, 'area' => 'escrita', 'titulo' => 'Capítulo 1']]);
        Plugins::gravar($u, 'mesa-escrita', 'lab.7', ['dados' => ['b64' => base64_encode(json_encode(['html' => '<h1>Cap 1</h1><p>A maré subiu.</p>']))]]);
        $t = $this->conectar($u);

        $q = json_decode($this->ferramenta($t, 'ler_quadros', ['busca' => 'capitã']), true);
        $this->assertSame([['aba' => 'Roteiros', 'titulo' => 'Reels do livro', 'texto' => 'Gancho: a capitã desconfia do irmão.']], $q);
        $this->assertSame('Nenhum bloco de texto encontrado.', $this->ferramenta($t, 'ler_quadros', ['busca' => 'inexistente']));
        $this->assertSame([['id' => 7, 'titulo' => 'Capítulo 1']], json_decode($this->ferramenta($t, 'listar_textos'), true));
        $this->assertSame("Cap 1\nA maré subiu.", $this->ferramenta($t, 'ler_texto', ['id' => 7]));
    }

    public function test_token_errado_novo_endereco_e_desligar(): void
    {
        $u = User::factory()->create();
        $velho = $this->conectar($u);
        $this->rpc(str_repeat('x', 48), 'ping')->assertStatus(401);
        $this->assertNotSame($velho, $novo = $this->conectar($u));
        $this->rpc($velho, 'ping')->assertStatus(401); // gerar outro desliga o antigo
        $this->rpc($novo, 'ping')->assertOk();
        // só o hash fica guardado
        $this->assertSame(hash('sha256', $novo), Plugins::ler($u, 'claude-mcp', 'token'));
        $this->actingAs($u)->post('/conectar-claude/desligar')->assertRedirect();
        $this->rpc($novo, 'ping')->assertStatus(401);
        // página exige login
        auth()->logout();
        $this->get('/conectar-claude')->assertRedirect();
    }

    public function test_bonequinho_recebe_o_que_o_claude_esta_fazendo(): void
    {
        $u = User::factory()->create();
        $t = $this->conectar($u);
        $this->actingAs($u)->getJson('/sincronia')->assertOk()->assertJsonPath('claude', null);
        $this->ferramenta($t, 'criar_tarefa', ['titulo' => 'Editar vídeo']);
        $this->actingAs($u)->getJson('/sincronia')->assertJsonPath('claude.frase', 'Criando a tarefa “Editar vídeo”')->assertJsonPath('claude.acao', 'criar_tarefa');
        // outra conta não vê
        $this->actingAs(User::factory()->create())->getJson('/sincronia')->assertJsonPath('claude', null);
    }
}
