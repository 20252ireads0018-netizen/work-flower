<?php

namespace Tests\Feature;

use App\Models\Candidatura;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Páginas das áreas mais leves (App\Support\CartaoAtivo), fundo da aba sem baixar o da área e listas em páginas. */
class CarregamentoLeveTest extends TestCase
{
    use RefreshDatabase;

    private const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    public function test_cartao_ativo_so_leva_a_aba_do_cartao(): void
    {
        $u = User::factory()->create();
        foreach (['corpo' => ['agua', 'treinos'], 'mente' => ['notas', 'livros'], 'carteira' => ['invest', 'livre'], 'negocios' => ['livre', 'negocios']] as $area => [$aba, $outra]) {
            $so = $this->actingAs($u)->get("/areas/{$area}?embed={$aba}/_aba")->assertOk()->getContent();
            $this->assertStringContainsString("aba === '{$aba}'\"", $so, $area);
            $this->assertStringNotContainsString("<section class=\"wf-quadro\" x-show=\"aba === '{$outra}'\"", $so, $area);
            $this->assertStringNotContainsString('x-data="temaForm(', $so, $area);

            // a página inteira continua com todas as abas e o painel de configurações
            $toda = $this->actingAs($u)->get("/areas/{$area}")->assertOk()->getContent();
            $this->assertStringContainsString("<section class=\"wf-quadro\" x-show=\"aba === '{$aba}'\"", $toda, $area);
            $this->assertStringContainsString("<section class=\"wf-quadro\" x-show=\"aba === '{$outra}'\"", $toda, $area);
            $this->assertStringContainsString('x-data="temaForm(', $toda, $area);
        }
    }

    public function test_endereco_de_cartao_desconhecido_mostra_a_pagina_inteira(): void
    {
        $u = User::factory()->create();
        foreach (['naoexiste/x', 'agua', '<b>/x', 'agua/../x'] as $v) {
            $this->actingAs($u)->get('/areas/corpo?embed=' . urlencode($v))->assertOk()->assertSee("aba === 'treinos'", false);
        }
    }

    public function test_desenho_dos_cartoes_vai_uma_vez_so_na_pagina(): void
    {
        $u = User::factory()->create();
        foreach (['corpo', 'mente', 'carteira'] as $area) {
            $html = $this->actingAs($u)->get("/areas/{$area}")->assertOk()->getContent();
            $this->assertSame(1, substr_count($html, '<template data-wf-modelo'), $area);
            $this->assertGreaterThan(0, substr_count($html, '<template data-wf-igual'), $area);
        }
    }

    public function test_fundo_da_area_so_e_adiado_quando_alguma_aba_tem_o_seu(): void
    {
        $u = User::factory()->create();
        $corpo = fn (string $cor) => ['fundo' => ['proprio' => true, 'cor' => $cor, 'imagem' => self::PNG, 'ajuste' => 'cover', 'escurecer' => 30, 'desfoque' => 0], 'musica' => ['tipo' => 'nenhuma', 'volume' => 40, 'repetir' => true, 'auto' => false]];
        $this->actingAs($u)->putJson('/ambiente/corpo', $corpo('#112233'))->assertOk();
        $this->actingAs($u)->get('/areas/corpo')->assertOk()->assertDontSee('data-adiado', false)->assertSee('background-image:url(', false);

        $this->actingAs($u)->putJson('/ambiente/corpo?setor=dietas', $corpo('#445566'))->assertOk();
        $this->actingAs($u)->get('/areas/corpo')->assertOk()->assertSee('id="fundo-img" aria-hidden="true"  data-adiado style="display:none;"', false);
    }

    public function test_cadastros_vem_em_paginas_e_o_csv_leva_todos(): void
    {
        config(['vagas.admin_token' => 'segredo-longo']);
        for ($i = 1; $i <= 60; $i++) {
            (new Candidatura)->forceFill(['codigo' => "COD{$i}", 'nome' => "Pessoa{$i}.", 'email' => "p{$i}@exemplo.com", 'fone' => '11999999999', 'created_at' => now()->addSeconds($i)])->save();
        }
        $this->get('/vagas/admin?token=segredo-longo')->assertOk()->assertSee('60 registro(s)')->assertSee('Pessoa60.')->assertDontSee('Pessoa10.')->assertSee('Página 1 de 2');
        $this->get('/vagas/admin?token=segredo-longo&page=2')->assertOk()->assertSee('Pessoa10.')->assertDontSee('Pessoa60.');
        $csv = $this->get('/vagas/admin?token=segredo-longo&formato=csv')->assertOk()->streamedContent();
        $this->assertStringContainsString('Pessoa1.', $csv);
        $this->assertStringContainsString('Pessoa60.', $csv);
    }
}
