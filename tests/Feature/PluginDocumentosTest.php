<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PluginDocumentosTest extends TestCase
{
    use RefreshDatabase;

    private function conta(string $p): User
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/'.$p.'/baixar');

        return $u;
    }

    public function test_canto_de_escrita_e_pixel_salvam_na_conta(): void
    {
        // o Canto de Escrita (inspiracao) faz parte do plugin Escrita (mesa-escrita)
        foreach (['inspiracao' => ['texto' => 'Era uma vez'], 'pixel' => ['w' => 16, 'h' => 16, 'fps' => 8, 'camadas' => [], 'quadros' => []]] as $p => $dados) {
            $plugin = $p === 'inspiracao' ? 'mesa-escrita' : $p;
            $u = $this->conta($plugin);
            if ($p === 'inspiracao') { // o Canto saiu da tela: a Escrita mostra só a Mesa (os textos antigos continuam na conta)
                $this->actingAs($u)->get('/plugins/mesa-escrita?aba=canto')->assertOk()->assertSee('/plugins/mesa-escrita/lab/escrita', false)->assertDontSee('/plugins/inspiracao/app', false);
            } else {
                $this->actingAs($u)->get('/plugins/'.$plugin)->assertOk()->assertSee('/plugins/'.$p.'/app', false);
            }
            $this->get('/plugins/'.$p.'/app?cartao=1')->assertOk();
            $id = $this->postJson('/plugins/'.$p.'/docs', ['titulo' => 'Um', 'dados' => $dados])->assertOk()->json('id');
            $this->get('/plugins/'.$p.'/app')->assertViewHas('docInicial', $id); // reabre o último
            $this->getJson('/plugins/'.$p.'/docs')->assertJsonPath('0.titulo', 'Um');
            $this->getJson('/plugins/'.$p.'/docs/'.$id)->assertJsonPath('dados', $dados);
            $outro = $this->conta($plugin);
            $this->actingAs($outro)->getJson('/plugins/'.$p.'/docs/'.$id)->assertNotFound();
            $this->actingAs($u)->deleteJson('/plugins/'.$p.'/docs/'.$id)->assertNoContent();
            $this->getJson('/plugins/'.$p.'/docs')->assertExactJson([]);
        }
    }

    public function test_quem_tinha_o_canto_ganha_a_escrita(): void
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        DB::table('plugins_usuario')->insert(['user_id' => $u->id, 'plugin' => 'inspiracao', 'instalado_em' => now()]);
        $this->assertSame(['mesa-escrita'], Plugins::instalados($u));
        $this->actingAs($u)->get('/plugins/inspiracao')->assertRedirect(route('plugins.abrir', 'mesa-escrita'));
        $this->get('/plugins/inspiracao/app')->assertOk();
    }

    public function test_canto_organiza_textos_em_projetos(): void
    {
        $u = $this->conta('mesa-escrita');
        $this->actingAs($u)->postJson('/plugins/inspiracao/pastas', ['pastas' => [['id' => 1, 'nome' => 'Romance']]])->assertOk()->assertJsonPath('0.nome', 'Romance');
        $id = $this->postJson('/plugins/inspiracao/docs', ['titulo' => 'Cap 1', 'dados' => ['texto' => 'a'], 'pasta' => 1])->json('id');
        $this->getJson('/plugins/inspiracao/docs')->assertJsonPath('0.pasta', 1);
        $this->postJson('/plugins/inspiracao/docs', ['id' => $id, 'titulo' => 'Cap 1', 'dados' => ['texto' => 'ab']])->assertOk();
        $this->getJson('/plugins/inspiracao/docs')->assertJsonPath('0.pasta', 1); // salvar sem pasta mantém o projeto
        $this->postJson('/plugins/inspiracao/docs/'.$id.'/mover', ['pasta' => 9])->assertStatus(422);
        $this->postJson('/plugins/inspiracao/pastas', ['pastas' => []])->assertOk();
        $this->getJson('/plugins/inspiracao/docs')->assertJsonPath('0.pasta', null);
    }

    public function test_diagramas_e_animacao_abrem_e_salvam(): void
    {
        foreach (['diagramas' => ['tipo' => 'classe', 'nos' => [], 'ligacoes' => []], 'animacao' => ['w' => 960, 'h' => 540, 'quadros' => [['data:image/webp;base64,AA']], 'camadas' => [['nome' => 'C1']]]] as $p => $dados) {
            $u = $this->conta($p);
            $this->actingAs($u)->get('/plugins/'.$p)->assertOk()->assertSee('/plugins/'.$p.'/app', false)->assertSee('wf-atalho', false);
            $this->get('/plugins/'.$p.'/app?cartao=1')->assertOk();
            $id = $this->postJson('/plugins/'.$p.'/docs', ['titulo' => 'X', 'dados' => $dados])->assertOk()->json('id');
            $this->getJson('/plugins/'.$p.'/docs/'.$id)->assertJsonPath('dados', $dados);
        }
    }
}
