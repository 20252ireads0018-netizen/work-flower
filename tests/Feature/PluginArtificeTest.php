<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PluginArtificeTest extends TestCase
{
    use RefreshDatabase;

    private function comPlugin(string $plugin = 'artifice'): User
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/' . $plugin . '/baixar');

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
        foreach (array_keys(\App\Http\Controllers\Plugins\ArtificeController::areasArtifice()) as $area) {
            $this->actingAs($u)->get('/plugins/artifice/lab/' . $area . '?cartao=1')->assertOk()->assertSee('plugin-artifice/js/lab/', false);
        }
        // a escrita agora é só do plugin Escrita
        $this->get('/plugins/artifice/lab/escrita')->assertNotFound();
    }

    public function test_laboratorio_reabre_o_ultimo_salvo_e_novo_nao(): void
    {
        $u = $this->comPlugin();
        $id = $this->actingAs($u)->postJson('/plugins/artifice/lab/musica/projetos', ['titulo' => 'Valsa', 'dados' => ['n' => 1]])->assertOk()->json('id');
        $this->get('/plugins/artifice/lab/musica')->assertRedirect('/plugins/artifice/lab/musica?projeto=' . $id);
        $this->get('/plugins/artifice/lab/musica?novo=1')->assertOk();
    }

    public function test_programar_com_blocos_guarda_na_conta(): void
    {
        $u = $this->comPlugin();
        $this->actingAs($u)->get('/plugins/artifice/blocos')->assertOk()->assertSee('plugin-artifice/js/blocos.js', false);
        $this->postJson('/plugins/artifice/blocos', ['itens' => ['af-blocos-prog' => '[{"tipo":"mostrar"}]', 'outra' => 'x']])->assertOk();
        $this->postJson('/plugins/artifice/blocos/linguagem', ['linguagem' => 'java'])->assertOk();
        $this->get('/plugins/artifice/blocos')->assertSee('mostrar', false)->assertSee('value="java" selected', false);
        $this->get('/plugins/artifice?area=blocos')->assertOk()->assertSee('/plugins/artifice/blocos', false);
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

    public function test_mesa_de_escrita_tem_dados_proprios_e_so_a_area_escrita(): void
    {
        $u = $this->comPlugin('mesa-escrita');
        $this->actingAs($u)->get('/plugins/mesa-escrita')->assertOk()->assertSee('/plugins/mesa-escrita/lab/escrita', false);
        $this->get('/plugins/mesa-escrita/lab/escrita')->assertOk()->assertSee('plugin-artifice/js/pena.js', false)->assertSee('/plugins/mesa-escrita/lab/escrita/projetos', false);
        $this->get('/plugins/mesa-escrita/lab/musica')->assertNotFound();
        $this->postJson('/plugins/mesa-escrita/lab/escrita/projetos', ['titulo' => 'Carta', 'dados' => ['t' => 1]])->assertOk();
        $this->getJson('/plugins/mesa-escrita/lab/escrita/projetos')->assertJsonPath('0.titulo', 'Carta');
        // o Artifice não está baixado nesta conta
        $this->getJson('/plugins/artifice/lab/escrita/projetos')->assertStatus(403);
    }

    public function test_simulacoes_em_abas(): void
    {
        $u = $this->comPlugin('simulacoes');
        $this->actingAs($u)->get('/plugins/simulacoes?aba=espaco')->assertOk()->assertSee('/plugin-simulacoes/espaco/index.html', false)->assertSee('Matemática');
        $this->assertFileExists(public_path('plugin-simulacoes/3d/lib/three.module.min.js'));
    }
}
