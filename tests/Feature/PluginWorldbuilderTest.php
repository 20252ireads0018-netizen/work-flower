<?php

namespace Tests\Feature;

use App\Models\User;
use App\Plugins\Worldbuilder\Models\World;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PluginWorldbuilderTest extends TestCase
{
    use RefreshDatabase;

    private function conta(): User
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/worldbuilder/baixar');

        return $u;
    }

    public function test_cria_mundo_edita_e_ve(): void
    {
        $u = $this->conta();
        $this->actingAs($u)->get('/plugins/worldbuilder')->assertOk()->assertSee('/plugins/worldbuilder/mundos', false);
        $this->get('/plugins/worldbuilder/mundos?cartao=1')->assertOk();
        $this->post('/plugins/worldbuilder/mundos', ['name' => 'Aldoria', 'description' => 'Terra de dragões', 'dimension' => 300])->assertRedirect();
        $w = World::where('user_id', $u->id)->firstOrFail();
        $this->get('/plugins/worldbuilder/mundos/' . $w->id)->assertOk()->assertSee('plugins/worldbuilder/api', false);
        $this->getJson('/plugins/worldbuilder/api/worlds/' . $w->id . '/data')->assertOk();
        $this->postJson('/plugins/worldbuilder/api/worlds/' . $w->id . '/features', ['type' => 'city', 'name' => 'Porto Alto', 'x' => 10, 'z' => 10, 'size' => 7])->assertCreated();
        $this->post('/plugins/worldbuilder/mundos/exemplo')->assertRedirect();
        $this->get('/plugins/worldbuilder/explorar')->assertOk();
        $this->get('/plugins/worldbuilder/mundos/' . $w->id . '/exportar')->assertOk();

        // outra conta não edita
        $outro = $this->conta();
        $this->actingAs($outro)->get('/plugins/worldbuilder/mundos/' . $w->id)->assertNotFound();
    }
}
