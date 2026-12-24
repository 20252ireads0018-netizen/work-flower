<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Grupos de abas retráteis (js/abas-grupos.js): ficam em gruposAbas nas preferências da conta. */
class AbasGruposTest extends TestCase
{
    use RefreshDatabase;

    public function test_salva_os_grupos_e_filtra_o_que_nao_serve(): void
    {
        $u = User::factory()->create();
        $this->actingAs($u)->putJson('/preferencias', ['gruposAbas' => [
            'diverso' => [
                ['id' => 'g1', 'nome' => '  Trabalho ', 'aberto' => true, 'abas' => ['quadro', 'a1', 'a1', 'com espaço', ['x']]],
                ['id' => 'g2', 'nome' => '', 'abas' => ['a1', 'a2']], // a1 já está no g1
                ['id' => 'ID ruim', 'nome' => 'x', 'abas' => []],
                'nao-e-grupo',
            ],
            'Área inválida!' => [['id' => 'g3', 'nome' => 'x', 'abas' => []]],
            'corpo' => 'nao-e-lista',
        ]])->assertOk()->assertJsonPath('preferencias.gruposAbas', ['diverso' => [
            ['id' => 'g1', 'nome' => 'Trabalho', 'aberto' => true, 'abas' => ['quadro', 'a1']],
            ['id' => 'g2', 'nome' => 'Grupo', 'aberto' => false, 'abas' => ['a2']],
        ]]);

        // outra preferência não mexe nos grupos; lista vazia tira
        $this->putJson('/preferencias', ['organizarAuto' => true])->assertOk()->assertJsonPath('preferencias.gruposAbas.diverso.0.nome', 'Trabalho');
        $this->putJson('/preferencias', ['gruposAbas' => ['diverso' => []]])->assertOk()->assertJsonPath('preferencias.gruposAbas', []);
    }

    public function test_todas_as_areas_tem_a_faixa_pronta_para_grupos(): void
    {
        $u = User::factory()->create();
        foreach (['mente', 'corpo', 'carteira', 'negocios', 'diverso'] as $area) {
            $this->actingAs($u)->get('/areas/' . $area)->assertOk()
                ->assertSee('js/abas-grupos.js', false)
                ->assertSee('data-area="' . $area . '"', false)
                ->assertSee(':data-aba="a.id"', false);
        }
    }

    public function test_grupo_guarda_mais_de_60_abas(): void
    {
        $ids = array_map(fn ($i) => "a{$i}", range(1, 90));
        $this->actingAs(User::factory()->create())
            ->putJson('/preferencias', ['gruposAbas' => ['diverso' => [['id' => 'g1', 'nome' => 'Tudo', 'aberto' => true, 'abas' => $ids]]]])
            ->assertOk()->assertJsonPath('preferencias.gruposAbas.diverso.0.abas', $ids);
    }
}
