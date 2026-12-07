<?php

namespace Tests\Feature;

use App\Models\PixPagamento;
use App\Models\Promocao;
use App\Models\User;
use App\Support\Calendario;
use App\Support\Pix;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * Oferta vitalícia com prazo por pessoa (janela_horas) e só para contas novas (so_novos): o contador mostra o prazo
 * real de cada conta, e quando ele acaba a oferta some de verdade para ela (não é urgência inventada).
 */
class PromocaoPrazoPorPessoaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        DB::table('plans')->insert([
            ['name' => 'Gratuito', 'slug' => 'gratuito', 'price' => 0, 'active' => 1, 'sort' => 1],
            ['name' => 'Básico', 'slug' => 'basico', 'price' => 19.90, 'active' => 1, 'sort' => 2],
        ]);
        Pix::salvarConfig(['tipo' => 'email', 'chave' => 'loja@exemplo.com', 'nome' => 'Joao', 'cidade' => 'Sao Paulo']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function criar(): Promocao
    {
        $admin = User::factory()->create(['email' => User::ADMINS[0], 'created_at' => now()->subYear()]);
        $this->actingAs($admin)->post('/admin/promocoes', [
            'modalidade' => 'vitalicio', 'plano_slug' => 'basico', 'preco_cheio' => 99, 'tipo' => 'preco', 'valor' => 39,
            'termina_em' => now(Calendario::FUSO)->addYears(5)->format('Y-m-d\TH:i'),
            'janela_horas' => 24, 'so_novos' => 1,
        ])->assertSessionHasNoErrors();
        auth()->logout();

        return Promocao::sole();
    }

    public function test_conta_nova_tem_24_horas_reais_desde_que_viu_a_oferta(): void
    {
        $p = $this->criar();
        $this->assertSame(24, $p->janela_horas);
        $this->assertTrue($p->so_novos);

        Carbon::setTestNow(now()->addMinute());
        $novo = User::factory()->create();

        // vê a oferta nos planos: o prazo dele começa agora e o contador mostra 24 h
        $this->actingAs($novo)->get('/planos')->assertOk()->assertSee('Quero para sempre')->assertSee('Sua oferta acaba em');
        $prazo = $p->fresh()->prazoPara($novo);
        $this->assertEqualsWithDelta(24 * 3600, now()->diffInSeconds($prazo), 5);

        // dentro do prazo compra pelo preço da oferta
        Carbon::setTestNow(now()->addHours(23));
        $this->actingAs($novo)->get('/assinar-vitalicio/' . $p->id)->assertRedirect();
        $this->assertSame('39.00', (string) PixPagamento::where('user_id', $novo->id)->value('valor'));

        // passou das 24 h: a oferta some da tela e o link de compra recusa
        PixPagamento::query()->delete();
        Carbon::setTestNow(now()->addHours(2));
        $this->actingAs($novo)->get('/planos')->assertOk()->assertDontSee('Quero para sempre');
        $this->actingAs($novo)->get('/assinar-vitalicio/' . $p->id)->assertSessionHas('erro');
        $this->assertSame(0, PixPagamento::where('user_id', $novo->id)->count());
    }

    public function test_conta_antiga_nao_recebe_a_oferta_so_para_novos(): void
    {
        $antigo = User::factory()->create(['created_at' => now()->subMonth()]);
        $p = $this->criar();

        $this->actingAs($antigo)->get('/planos')->assertOk()->assertDontSee('Quero para sempre');
        $this->actingAs($antigo)->get('/assinar-vitalicio/' . $p->id)->assertSessionHas('erro');
        $this->assertSame(0, PixPagamento::count());
    }
}
