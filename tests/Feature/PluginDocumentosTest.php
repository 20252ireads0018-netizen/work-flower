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
        foreach (['inspiracao' => ['texto' => 'Era uma vez'], 'pixel' => ['w' => 16, 'h' => 16, 'fps' => 8, 'camadas' => [], 'quadros' => []]] as $p => $dados) {
            $u = $this->conta($p);
            $this->actingAs($u)->get('/plugins/' . $p)->assertOk()->assertSee('/plugins/' . $p . '/app', false);
            $this->get('/plugins/' . $p . '/app?cartao=1')->assertOk();
            $id = $this->postJson('/plugins/' . $p . '/docs', ['titulo' => 'Um', 'dados' => $dados])->assertOk()->json('id');
            $this->getJson('/plugins/' . $p . '/docs')->assertJsonPath('0.titulo', 'Um');
            $this->getJson('/plugins/' . $p . '/docs/' . $id)->assertJsonPath('dados', $dados);
            $outro = $this->conta($p);
            $this->actingAs($outro)->getJson('/plugins/' . $p . '/docs/' . $id)->assertNotFound();
            $this->actingAs($u)->deleteJson('/plugins/' . $p . '/docs/' . $id)->assertNoContent();
            $this->getJson('/plugins/' . $p . '/docs')->assertExactJson([]);
        }
    }
}
