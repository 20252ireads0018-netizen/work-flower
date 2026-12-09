<?php

namespace Tests\Feature;

use App\Models\DiversoDado;
use App\Models\User;
use App\Support\AbasRetiradas;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RecepcaoETelasTest extends TestCase
{
    use RefreshDatabase;

    private function estado(User $u): object
    {
        return AbasRetiradas::decodificar(DiversoDado::where('user_id', $u->id)->where('chave', 'estado')->value('valor'));
    }

    public function test_editor_de_telas_abre_e_salva(): void
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/telas/baixar');
        $this->get('/plugins/telas')->assertOk()->assertSee('/plugins/telas/app', false);
        $this->get('/plugins/telas/app?cartao=1')->assertOk()->assertSee('Editor de Telas');
        $dados = ['w' => 800, 'h' => 500, 'fundo' => '#ffffff', 'prox' => 2, 'els' => [['id' => 1, 'tipo' => 'botao', 'nome' => 'botao1', 'x' => 10, 'y' => 10, 'w' => 100, 'h' => 30, 'ev' => ['clique' => "alert('oi')"]]]];
        $id = $this->postJson('/plugins/telas/docs', ['titulo' => 'Login', 'dados' => $dados])->assertOk()->json('id');
        $this->getJson('/plugins/telas/docs/'.$id)->assertJsonPath('dados', $dados);
    }

    public function test_cadastro_leva_a_recepcao(): void
    {
        $this->get('/boas-vindas')->assertRedirect();
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->actingAs($u)->get('/boas-vindas')->assertOk()->assertSee('Você veio pelo quê?');
    }

    public function test_escolha_monta_workflow_com_dois_plugins_no_gratuito_e_tirar_limpa_o_quadro(): void
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->actingAs($u)->post('/boas-vindas', ['escolha' => 'escrita'])->assertRedirect();
        $esperado = Plugins::ilimitado($u) ? ['escritorzinho', 'mesa-escrita', 'worldbuilder'] : ['escritorzinho', 'mesa-escrita'];
        $this->assertSame($esperado, Plugins::instalados($u));

        $e = $this->estado($u);
        $tipos = array_map(fn ($b) => $b->tipo, $e->blocos);
        $this->assertContains('plugin-escritorzinho', $tipos);
        $this->assertContains('plugin-mesa-escrita', $tipos);
        $this->assertContains('Ferramentas', array_map(fn ($a) => $a->nome, $e->abas));

        $this->delete('/plugins/escritorzinho')->assertRedirect();
        $e = $this->estado($u);
        $this->assertNotContains('plugin-escritorzinho', array_map(fn ($b) => $b->tipo, $e->blocos));
        $this->assertContains('Ferramentas', array_map(fn ($a) => $a->nome, $e->abas)); // ainda tem a Mesa

        $this->delete('/plugins/mesa-escrita');
        if (! Plugins::ilimitado($u)) {
            $e = $this->estado($u);
            $this->assertNotContains('Ferramentas', array_map(fn ($a) => $a->nome, $e->abas)); // aba só de plugins some
        }
        $this->assertNotEmpty($this->estado($u)->blocos); // os cartões do tema continuam
    }
}
