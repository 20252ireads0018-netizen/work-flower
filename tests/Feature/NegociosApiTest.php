<?php

namespace Tests\Feature;

use App\Models\NegocioDado;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Negócios › "Conectar seu sistema": a lógica própria da pessoa lança vendas e custos por uma chave (NegociosApiController). */
class NegociosApiTest extends TestCase
{
    use RefreshDatabase;

    private function contaComNegocio(): User
    {
        $u = User::factory()->create();
        NegocioDado::create(['user_id' => $u->id, 'chave' => 'estado', 'valor' => json_encode([
            'negocios' => [
                ['id' => 'n1', 'nome' => 'Loja de Camisetas', 'formato' => 'online', 'vendas' => [], 'custos' => [], 'conexoes' => []],
                ['id' => 'n2', 'nome' => 'Bolos', 'formato' => 'presencial', 'vendas' => [['id' => 'v0', 'd' => now()->toDateString(), 'item' => 'Bolo', 'valor' => 30, 'canal' => '']], 'custos' => [], 'conexoes' => []],
            ],
            'negAtivo' => 'n2', 'layout' => new \stdClass, 'blocos' => [],
        ])]);

        return $u;
    }

    private function chave(User $u): string
    {
        $j = $this->actingAs($u)->postJson('/negocios/api/chave')->assertOk()->json();
        $this->assertMatchesRegularExpression('/^wfn_[A-Za-z0-9]{40}$/', $j['chave']);
        $this->app['auth']->forgetGuards(); // a API não usa a sessão

        return $j['chave'];
    }

    /** Canais e categorias cadastrados no quadro (n.canais, n.catsCusto) não atrapalham a API, que aceita qualquer canal. */
    public function test_canais_e_categorias_cadastrados_no_negocio_continuam_apos_lancar_pela_api(): void
    {
        $u = $this->contaComNegocio();
        $linha = NegocioDado::where('user_id', $u->id)->where('chave', 'estado')->first();
        $e = json_decode($linha->valor, true);
        $e['negocios'][0]['canais'] = [['id' => 'c1', 'nome' => 'Feira']];
        $e['negocios'][0]['catsCusto'] = [['id' => 'k1', 'nome' => 'Embalagem']];
        $e['negocios'][1]['canais'] = []; // tirou todos
        $linha->update(['valor' => json_encode($e)]);

        $this->postJson('/api/negocios/lancamentos', ['negocio' => 'n1', 'tipo' => 'venda', 'valor' => 10, 'descricao' => 'Caneca', 'canal' => 'Fora da lista'],
            ['Authorization' => 'Bearer ' . $this->chave($u)])->assertCreated();

        $n = json_decode($linha->fresh()->valor, true)['negocios'];
        $this->assertSame([['id' => 'c1', 'nome' => 'Feira']], $n[0]['canais']);
        $this->assertSame([['id' => 'k1', 'nome' => 'Embalagem']], $n[0]['catsCusto']);
        $this->assertSame([], $n[1]['canais']);
        $this->assertSame('Fora da lista', $n[0]['vendas'][0]['canal']);
    }

    public function test_lanca_venda_e_custo_pela_chave_sem_repetir(): void
    {
        $u = $this->contaComNegocio();
        $k = $this->chave($u);

        $this->postJson('/api/negocios/lancamentos', ['negocio' => 'loja de camisetas', 'tipo' => 'venda', 'valor' => 59.9, 'descricao' => 'Camiseta M', 'canal' => 'Site', 'id_externo' => 'p-1'],
            ['Authorization' => 'Bearer ' . $k])->assertCreated()->assertJson(['negocio' => 'n1']);
        $this->postJson('/api/negocios/lancamentos', ['negocio' => 'n1', 'tipo' => 'venda', 'valor' => 59.9, 'descricao' => 'Camiseta M', 'id_externo' => 'p-1'],
            ['Authorization' => 'Bearer ' . $k])->assertOk()->assertJson(['repetido' => true]);
        // sem "negocio": vai para o negócio aberto na tela
        $this->postJson('/api/negocios/lancamentos', ['tipo' => 'custo', 'valor' => 12, 'descricao' => 'Farinha', 'data' => '2026-12-01'],
            ['Authorization' => 'Bearer ' . $k])->assertCreated()->assertJson(['negocio' => 'n2']);

        $e = json_decode(NegocioDado::where('user_id', $u->id)->where('chave', 'estado')->value('valor'), true);
        $this->assertCount(1, $e['negocios'][0]['vendas']);
        $this->assertSame(['Camiseta M', 59.9, 'Site', 'api'], [$e['negocios'][0]['vendas'][0]['item'], $e['negocios'][0]['vendas'][0]['valor'], $e['negocios'][0]['vendas'][0]['canal'], $e['negocios'][0]['vendas'][0]['origem']]);
        $this->assertEquals(['Farinha', 12, '2026-12-01', 'Variável'], [$e['negocios'][1]['custos'][0]['nome'], $e['negocios'][1]['custos'][0]['valor'], $e['negocios'][1]['custos'][0]['d'], $e['negocios'][1]['custos'][0]['cat']]);
        $this->assertSame([], $e['blocos']); // o resto do estado continua igual

        $l = $this->getJson('/api/negocios', ['Authorization' => 'Bearer ' . $k])->assertOk()->json('negocios');
        $this->assertSame(['n1', 'n2'], array_column($l, 'id'));
        $this->assertEquals(59.9, $l[0]['mes']['vendas']);
    }

    public function test_chave_errada_trocada_ou_desligada_nao_entra(): void
    {
        $u = $this->contaComNegocio();
        $this->getJson('/api/negocios', ['Authorization' => 'Bearer wfn_' . str_repeat('a', 40)])->assertUnauthorized();
        $this->getJson('/api/negocios')->assertUnauthorized();

        $velha = $this->chave($u);
        $nova = $this->chave($u);
        $this->getJson('/api/negocios', ['Authorization' => 'Bearer ' . $velha])->assertUnauthorized();
        $this->getJson('/api/negocios', ['Authorization' => 'Bearer ' . $nova])->assertOk();

        $this->actingAs($u)->deleteJson('/negocios/api/chave')->assertOk()->assertJson(['ligado' => false]);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/negocios', ['Authorization' => 'Bearer ' . $nova])->assertUnauthorized();
    }

    public function test_valida_campos_e_negocio(): void
    {
        $u = $this->contaComNegocio();
        $k = $this->chave($u);
        $h = ['Authorization' => 'Bearer ' . $k];
        $this->postJson('/api/negocios/lancamentos', ['tipo' => 'doacao', 'valor' => -1], $h)->assertStatus(422)->assertJsonValidationErrors(['tipo', 'valor', 'descricao']);
        $this->postJson('/api/negocios/lancamentos', ['negocio' => 'Não existe', 'tipo' => 'venda', 'valor' => 1, 'descricao' => 'x'], $h)->assertStatus(422);
    }

    public function test_tela_mostra_o_cartao_e_exige_login(): void
    {
        $this->getJson('/negocios/api')->assertUnauthorized();
        $this->postJson('/negocios/api/chave')->assertUnauthorized();
        $u = $this->contaComNegocio();
        $this->actingAs($u)->get('/areas/negocios')->assertOk()->assertSee('Conectar seu sistema');
        $this->actingAs($u)->getJson('/negocios/api')->assertOk()->assertJson(['ligado' => false]);
    }
}
