<?php

namespace Tests\Feature;

use App\Models\User;
use App\Plugins\Cobrancas\Models\Cobranca;
use App\Plugins\Cobrancas\Models\Empresa;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PluginCobrancasTest extends TestCase
{
    use RefreshDatabase;

    private function conta(string $nome = 'Academia Força'): User
    {
        $u = User::factory()->create(['name' => $nome, 'created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/cobrancas/baixar');

        return $u;
    }

    public function test_paginas_abrem_e_empresa_nasce(): void
    {
        $u = $this->conta();
        $this->actingAs($u)->get('/plugins/cobrancas')->assertOk()->assertSee('/plugins/cobrancas/painel', false);
        foreach (['painel', 'lista', 'lista/nova', 'clientes', 'clientes/create', 'planos', 'lembretes', 'relatorios/inadimplencia', 'relatorios/receita', 'configuracoes'] as $p) {
            $this->get('/plugins/cobrancas/' . $p . '?cartao=1')->assertOk();
        }
        $this->assertSame(1, Empresa::where('user_id', $u->id)->count());
    }

    public function test_cria_cliente_cobranca_e_pagina_publica_isolada(): void
    {
        $u = $this->conta();
        $this->actingAs($u)->put('/plugins/cobrancas/configuracoes/pix', ['pix_tipo' => 'email', 'pix_chave' => 'eu@exemplo.com', 'pix_nome' => 'Academia', 'pix_cidade' => 'Salvador'])->assertRedirect();
        $this->post('/plugins/cobrancas/clientes', ['nome' => 'Carlos Aluno', 'telefone' => '71999990000', 'email' => 'c@ex.com'])->assertRedirect();
        $cli = \App\Plugins\Cobrancas\Models\Cliente::withoutGlobalScopes()->where('nome', 'Carlos Aluno')->firstOrFail();
        $this->post('/plugins/cobrancas/lista', ['cliente_id' => $cli->id, 'descricao' => 'Mensalidade', 'valor' => '120,00', 'vencimento' => now()->addDays(5)->toDateString()])->assertRedirect();
        $c = Cobranca::withoutGlobalScopes()->firstOrFail();
        $this->get('/plugins/cobrancas/lista/' . $c->id)->assertOk()->assertSee('Carlos Aluno');

        auth()->logout();
        $this->get('/pagar/' . $c->codigo)->assertOk()->assertSee('120,00');

        $outro = $this->conta('Outra Empresa');
        $this->actingAs($outro)->get('/plugins/cobrancas/lista/' . $c->id)->assertNotFound();
        $this->post('/plugins/cobrancas/lista', ['cliente_id' => $cli->id, 'descricao' => 'X', 'valor' => '1,00', 'vencimento' => now()->toDateString()])->assertSessionHasErrors('cliente_id');
    }
}
