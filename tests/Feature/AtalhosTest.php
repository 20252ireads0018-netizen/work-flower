<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AtalhosTest extends TestCase
{
    use RefreshDatabase;

    public function test_pagina_de_atalhos_lista_areas_com_link_de_atalho(): void
    {
        $u = User::factory()->create();
        $r = $this->actingAs($u)->get(route('atalhos'));
        $r->assertOk()->assertSee('Atalhos na tela')->assertSee('Criar atalho')->assertSee('Painel');
        $this->assertStringContainsString(route('atalho').'?u=', $r->getContent());
    }

    public function test_menu_e_cartoes_tem_acesso_ao_atalho(): void
    {
        $u = User::factory()->create();
        $r = $this->actingAs($u)->get(route('areas.show', 'corpo'));
        $r->assertOk()->assertSee('Atalhos na tela')->assertSee('atalho-foco.js', false)->assertSee('wfAtalhoCartao', false);
    }

    public function test_atalho_aceita_endereco_com_aba_e_foco(): void
    {
        $u = User::factory()->create();
        $alvo = parse_url(route('areas.show', 'corpo'), PHP_URL_PATH).'?aba=treino&foco=12';
        $this->actingAs($u)->get(route('atalho', ['u' => $alvo, 'n' => 'Hábitos · Corpo']))->assertOk()->assertSee('Hábitos');
    }

    public function test_atalho_criado_entra_em_meus_atalhos_e_sai(): void
    {
        $u = User::factory()->create();
        $alvo = parse_url(route('areas.show', 'corpo'), PHP_URL_PATH).'?aba=treino&foco=12';
        $this->actingAs($u)->get(route('atalho.arquivo', ['u' => $alvo, 'n' => 'Quadro de hábitos']))->assertOk();
        $this->actingAs($u)->get(route('atalhos'))->assertSee('Meus atalhos')->assertSee('Quadro de hábitos');
        $this->actingAs($u)->delete(route('atalhos.esquecer'), ['u' => $alvo])->assertRedirect(route('atalhos'));
        $this->actingAs($u)->get(route('atalhos'))->assertDontSee('Meus atalhos');
    }
}
