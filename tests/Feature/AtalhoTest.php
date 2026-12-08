<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AtalhoTest extends TestCase
{
    use RefreshDatabase;

    public function test_atalho_tem_manifesto_proprio_e_arquivo_do_windows(): void
    {
        $u = User::factory()->create();
        $alvo = '/plugins/pixel/app?doc=3';
        $this->actingAs($u)->get('/atalho?u='.urlencode($alvo).'&n=Meu+gato')->assertOk()->assertSee('atalho/manifesto', false);
        $this->get('/atalho/manifesto?u='.urlencode($alvo).'&n=Meu+gato')->assertOk()->assertJsonPath('start_url', url($alvo))->assertJsonPath('name', 'Meu gato');
        $r = $this->get('/atalho/arquivo?u='.urlencode($alvo).'&n=Meu+gato')->assertOk();
        $this->assertStringContainsString('URL='.url($alvo), $r->getContent());
    }

    public function test_atalho_recusa_enderecos_de_fora(): void
    {
        $u = User::factory()->create();
        foreach (['https://mal.com/x', '//mal.com/x', 'javascript:alert(1)'] as $ruim) {
            $this->actingAs($u)->get('/atalho?u='.urlencode($ruim))->assertStatus(422);
        }
    }
}
