<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PluginArtificeTest extends TestCase
{
    use RefreshDatabase;

    private function comPlugin(): User
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/artifice/baixar');

        return $u;
    }

    public function test_sem_plugin_nao_abre_laboratorio(): void
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->actingAs($u)->get('/plugins/artifice/lab/musica')->assertRedirect(route('plugins.index'));
        $this->actingAs($u)->postJson('/plugins/artifice/lab/musica/projetos', ['titulo' => 'x', 'dados' => []])->assertStatus(403);
    }

    public function test_abas_e_laboratorios_abrem_dentro_do_work_flower(): void
    {
        $u = $this->comPlugin();
        $this->actingAs($u)->get('/plugins/artifice?area=eletrica')->assertOk()->assertSee('Engenharia elétrica')->assertSee('/plugins/artifice/lab/eletrica', false);
        foreach (array_keys(config('plugin_artifice.areas')) as $area) {
            $this->actingAs($u)->get('/plugins/artifice/lab/' . $area . '?cartao=1')->assertOk()->assertSee('plugin-artifice/js/lab/', false);
        }
    }

    public function test_salvar_listar_abrir_excluir(): void
    {
        $u = $this->comPlugin();
        $r = $this->actingAs($u)->postJson('/plugins/artifice/lab/musica/projetos', ['titulo' => 'Valsa', 'dados' => ['notas' => [1, 2]]])->assertOk();
        $id = $r->json('id');
        $this->getJson('/plugins/artifice/lab/musica/projetos')->assertJsonPath('0.titulo', 'Valsa');
        $this->getJson('/plugins/artifice/lab/eletrica/projetos')->assertExactJson([]);
        $this->getJson("/plugins/artifice/lab/musica/projetos/$id")->assertJsonPath('dados.notas.1', 2);
        $this->getJson("/plugins/artifice/lab/eletrica/projetos/$id")->assertNotFound();
        $this->postJson('/plugins/artifice/lab/musica/projetos', ['id' => $id, 'titulo' => 'Valsa 2', 'dados' => []])->assertJsonPath('id', $id);
        $this->deleteJson("/plugins/artifice/lab/musica/projetos/$id")->assertNoContent();
        $this->getJson('/plugins/artifice/lab/musica/projetos')->assertExactJson([]);
        // outra conta não vê
        $outro = $this->comPlugin();
        $this->actingAs($outro)->getJson("/plugins/artifice/lab/musica/projetos/$id")->assertNotFound();
    }
}
