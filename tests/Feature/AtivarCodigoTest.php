<?php

namespace Tests\Feature;

use App\Models\CodigoAtivacao;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AtivarCodigoTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['email' => 'xexplosion20@gmail.com']);
    }

    public function test_admin_gera_lote_e_baixa_csv(): void
    {
        $admin = $this->admin();
        $this->actingAs($admin)->post('/admin/codigos', ['quantidade' => 5, 'lote' => 'shopee-teste', 'plano_slug' => 'premium'])
            ->assertRedirect();
        $this->assertSame(5, CodigoAtivacao::where('lote', 'shopee-teste')->count());
        $this->assertMatchesRegularExpression('/^WF-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/', CodigoAtivacao::first()->codigo);

        $this->actingAs($admin)->get('/admin/codigos?lote=shopee-teste')->assertOk()->assertSee(CodigoAtivacao::first()->codigo);
        $csv = $this->actingAs($admin)->get('/admin/codigos/csv?lote=shopee-teste')->assertOk()->getContent();
        $this->assertSame(6, count(array_filter(explode("\n", $csv))));

        $c = CodigoAtivacao::first();
        $this->actingAs($admin)->post("/admin/codigos/{$c->id}/entregar", ['nota' => 'pedido 123'])->assertRedirect();
        $this->assertNotNull($c->fresh()->entregue_em);
    }

    public function test_quem_nao_e_admin_nao_gera(): void
    {
        $u = User::factory()->create();
        $this->actingAs($u)->post('/admin/codigos', ['quantidade' => 5, 'lote' => 'x', 'plano_slug' => 'premium']);
        $this->assertSame(0, CodigoAtivacao::count());
        $this->actingAs($u)->get('/admin/codigos')->assertNotFound(); // SoAdmin esconde a página
    }

    public function test_resgate_libera_premium_vitalicio_uma_vez_so(): void
    {
        CodigoAtivacao::create(['codigo' => 'WF-ABCD-EFGH-JKMN', 'plano_slug' => 'premium', 'lote' => 't']);
        $u = User::factory()->create();

        $this->actingAs($u)->get('/ativar')->assertOk()->assertSee('Código de ativação');
        $this->actingAs($u)->post('/ativar', ['codigo' => ' wf abcd-efgh jkmn '])->assertRedirect('/ativar')->assertSessionHas('ativado', 'Premium');
        $u->refresh();
        $this->assertSame('premium', $u->plano_slug);
        $this->assertTrue((bool) $u->plano_vitalicio);
        $this->assertNull($u->plano_expira_em);
        $this->assertSame('premium', \App\Support\Planos::slugDe($u));

        $outro = User::factory()->create();
        $this->actingAs($outro)->post('/ativar', ['codigo' => 'WF-ABCD-EFGH-JKMN'])->assertSessionHasErrors('codigo');
        $this->assertSame('gratuito', \App\Support\Planos::slugPago($outro->fresh()));
    }

    public function test_codigo_inexistente_e_conta_que_ja_tem_nao_gasta(): void
    {
        $u = User::factory()->create();
        $this->actingAs($u)->post('/ativar', ['codigo' => 'WF-ZZZZ-ZZZZ-ZZZZ'])->assertSessionHasErrors('codigo');

        \Illuminate\Support\Facades\DB::table('users')->where('id', $u->id)->update(['plano_slug' => 'premium', 'plano_vitalicio' => true]);
        CodigoAtivacao::create(['codigo' => 'WF-ABCD-EFGH-JKMN', 'plano_slug' => 'premium']);
        $this->actingAs($u->fresh())->post('/ativar', ['codigo' => 'WF-ABCD-EFGH-JKMN'])->assertSessionHasErrors('codigo');
        $this->assertNull(CodigoAtivacao::first()->usado_em);
    }

    public function test_visitante_guarda_o_codigo_cria_conta_e_volta_para_ativar(): void
    {
        CodigoAtivacao::create(['codigo' => 'WF-ABCD-EFGH-JKMN', 'plano_slug' => 'premium']);
        $this->get('/ativar')->assertOk()->assertSee('Criar conta e ativar');
        $this->post('/ativar', ['codigo' => 'WF-ABCD-EFGH-JKMN'])->assertRedirect('/registro');
        $this->get('/registro')->assertSee('WF-ABCD-EFGH-JKMN');

        $this->post('/registro', ['name' => 'Comprador', 'email' => 'comprador@example.com', 'password' => 'SenhaForte!2026', 'password_confirmation' => 'SenhaForte!2026'])
            ->assertRedirect('/ativar');
        $this->get('/ativar')->assertSee('WF-ABCD-EFGH-JKMN');
        $this->post('/ativar', ['codigo' => 'WF-ABCD-EFGH-JKMN'])->assertSessionHas('ativado');
        $this->assertTrue((bool) User::where('email', 'comprador@example.com')->first()->plano_vitalicio);
    }
}
