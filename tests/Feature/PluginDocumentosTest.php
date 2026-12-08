<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PluginDocumentosTest extends TestCase
{
    use RefreshDatabase;

    private function conta(string $p): User
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/' . $p . '/baixar');

        return $u;
    }

    public function test_canto_de_escrita_e_pixel_salvam_na_conta(): void
    {
        // o Canto de Escrita (inspiracao) faz parte do plugin Escrita (mesa-escrita)
        foreach (['inspiracao' => ['texto' => 'Era uma vez'], 'pixel' => ['w' => 16, 'h' => 16, 'fps' => 8, 'camadas' => [], 'quadros' => []]] as $p => $dados) {
            $plugin = $p === 'inspiracao' ? 'mesa-escrita' : $p;
            $u = $this->conta($plugin);
            $this->actingAs($u)->get('/plugins/' . $plugin . ($p === 'inspiracao' ? '?aba=canto' : ''))->assertOk()->assertSee('/plugins/' . $p . '/app', false);
            $this->get('/plugins/' . $p . '/app?cartao=1')->assertOk();
            $id = $this->postJson('/plugins/' . $p . '/docs', ['titulo' => 'Um', 'dados' => $dados])->assertOk()->json('id');
            $this->get('/plugins/' . $p . '/app')->assertViewHas('docInicial', $id); // reabre o último
            $this->getJson('/plugins/' . $p . '/docs')->assertJsonPath('0.titulo', 'Um');
            $this->getJson('/plugins/' . $p . '/docs/' . $id)->assertJsonPath('dados', $dados);
            $outro = $this->conta($plugin);
            $this->actingAs($outro)->getJson('/plugins/' . $p . '/docs/' . $id)->assertNotFound();
            $this->actingAs($u)->deleteJson('/plugins/' . $p . '/docs/' . $id)->assertNoContent();
            $this->getJson('/plugins/' . $p . '/docs')->assertExactJson([]);
        }
    }

    public function test_quem_tinha_o_canto_ganha_a_escrita(): void
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        \Illuminate\Support\Facades\DB::table('plugins_usuario')->insert(['user_id' => $u->id, 'plugin' => 'inspiracao', 'instalado_em' => now()]);
        $this->assertSame(['mesa-escrita'], Plugins::instalados($u));
        $this->actingAs($u)->get('/plugins/inspiracao')->assertRedirect(route('plugins.abrir', ['plugin' => 'mesa-escrita', 'aba' => 'canto']));
        $this->get('/plugins/inspiracao/app')->assertOk();
    }
}
