<?php

namespace Tests\Feature;

use App\Mail\JoblinksLembrete;
use App\Models\Candidatura;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class VagasTest extends TestCase
{
    use RefreshDatabase;

    private function dados(array $extra = []): array
    {
        return $extra + ['nome' => 'Ana Souza', 'email' => 'ANA@exemplo.com', 'fone' => '(81) 99999-1234', 'avisos' => true];
    }

    public function test_pagina_vende_o_curso_com_garantia_preco_e_empresas(): void
    {
        $r = $this->get('/vagas')->assertOk()
            ->assertSee('Trabalhando em um mês, ou devolvemos o seu dinheiro')
            ->assertSee('R$ 29,90')
            ->assertSee('sem entrevista')->assertSee('Maria Duarte, 43 anos');
        foreach (config('vagas.empresas') as $lista) {
            foreach (array_keys($lista) as $nome) {
                $r->assertSee($nome);
                $this->assertFileExists(public_path('img/joblinks/logos/' . \Illuminate\Support\Str::slug($nome) . '.png'));
            }
        }
        $this->assertGreaterThan(15, collect(config('vagas.empresas'))->flatten()->count()); // o anúncio diz "mais de 15"
    }

    public function test_cadastro_salva_sem_token_csrf_e_sem_compra(): void
    {
        // como no ar: o navegador não manda o cookie de sessão em /vagas, então não há token que bata
        $this->withMiddleware()->postJson('/vagas/cadastro', $this->dados())->assertOk()->assertJsonPath('ok', true);
        $c = Candidatura::firstOrFail();
        $this->assertSame(['ana@exemplo.com', '81999991234', 'joblinks'], [$c->email, $c->fone, $c->origem]);
        $this->assertNotNull($c->avisos_aceito_em);
        $this->assertNull($c->curso_status);
    }

    public function test_cadastro_aparece_para_a_administracao_no_painel_e_no_monitoramento(): void
    {
        $admin = \App\Models\User::factory()->create(['email' => \App\Models\User::ADMINS[0], 'created_at' => now()->subYear()]);
        $this->postJson('/vagas/cadastro', $this->dados());

        $this->actingAs($admin)->get('/painel')->assertOk()->assertSee('1 cadastro no Joblinks')->assertSee('Ana Souza')->assertDontSee('contas novas');
        $this->actingAs($admin)->get('/admin/monitor')->assertOk()->assertSee('Cadastros do Joblinks')->assertSee('ana@exemplo.com');

        $this->actingAs($admin)->post('/admin/novos-usuarios/visto');
        $this->actingAs($admin)->get('/painel')->assertOk()->assertDontSee('no Joblinks');
        $this->actingAs(\App\Models\User::factory()->create())->get('/painel')->assertOk()->assertDontSee('no Joblinks');
    }

    public function test_validacao_e_campo_isca(): void
    {
        $this->postJson('/vagas/cadastro', $this->dados(['nome' => '', 'email' => 'ana', 'fone' => '9999']))
            ->assertStatus(422)->assertJsonValidationErrors(['nome', 'email', 'fone']);
        $this->postJson('/vagas/cadastro', $this->dados(['site' => 'http://spam']))->assertOk();
        $this->assertSame(0, Candidatura::count());
    }

    public function test_painel_exige_token(): void
    {
        config(['vagas.admin_token' => 'segredo-longo']);
        $this->postJson('/vagas/cadastro', $this->dados())->assertOk();
        $this->get('/vagas/admin?token=errado')->assertNotFound();
        $this->get('/vagas/admin?token=segredo-longo')->assertOk()->assertSee('Ana Souza');
        $this->assertStringContainsString('ana@exemplo.com', $this->get('/vagas/admin?token=segredo-longo&formato=csv')->assertOk()->streamedContent());
        config(['vagas.admin_token' => null]);
        $this->get('/vagas/admin?token=')->assertNotFound();
    }

    public function test_remarketing_manda_tres_emails_de_4_em_4_dias(): void
    {
        Mail::fake();
        $this->postJson('/vagas/cadastro', $this->dados());
        $this->artisan('vagas:remarketing')->assertSuccessful();
        Mail::assertNothingSent();

        foreach ([1, 2, 3, 3, 3] as $esperado) {
            $this->travel(4)->days();
            $this->artisan('vagas:remarketing');
            $this->artisan('vagas:remarketing'); // de novo na mesma hora não repete
            Mail::assertSent(JoblinksLembrete::class, $esperado);
        }
    }

    public function test_remarketing_pula_sem_autorizacao_repetido_antigo_comprador_e_quem_saiu(): void
    {
        Mail::fake();
        $this->postJson('/vagas/cadastro', $this->dados(['email' => 'nao@exemplo.com', 'avisos' => false]));
        $this->postJson('/vagas/cadastro', $this->dados(['email' => 'pagou@exemplo.com']));
        $this->postJson('/vagas/cadastro', $this->dados(['email' => 'saiu@exemplo.com']));
        $this->postJson('/vagas/cadastro', $this->dados(['email' => 'vaga@exemplo.com']));
        $this->postJson('/vagas/cadastro', $this->dados(['email' => 'duas@exemplo.com']));
        $this->postJson('/vagas/cadastro', $this->dados(['email' => 'duas@exemplo.com']));
        Candidatura::where('email', 'pagou@exemplo.com')->first()->forceFill(['curso_status' => 'informado'])->save();
        Candidatura::where('email', 'vaga@exemplo.com')->first()->forceFill(['origem' => 'vaga'])->save();

        $saiu = Candidatura::where('email', 'saiu@exemplo.com')->first();
        $this->get("/vagas/sair/{$saiu->id}")->assertForbidden(); // sem assinatura
        $this->get((new JoblinksLembrete($saiu, 1))->sair)->assertOk()->assertSee('saiu da lista');

        $this->travel(5)->days();
        $this->artisan('vagas:remarketing');
        Mail::assertSent(JoblinksLembrete::class, 1);
        Mail::assertSent(JoblinksLembrete::class, fn ($m) => $m->hasTo('duas@exemplo.com'));
    }

    public function test_emails_levam_ao_whatsapp_e_ao_descadastro(): void
    {
        $this->postJson('/vagas/cadastro', $this->dados());
        foreach ([1, 2, 3] as $n) {
            $m = new JoblinksLembrete(Candidatura::first(), $n);
            $m->assertSeeInHtml('https://wa.me/5574999404126')->assertSeeInHtml('/vagas/sair/')->assertSeeInText('https://wa.me/5574999404126')->assertSeeInText('/vagas/sair/');
        }
    }

    public function test_compra_do_curso_por_pix_ate_a_confirmacao_no_admin(): void
    {
        \App\Support\Pix::salvarConfig(['tipo' => 'email', 'chave' => 'pix@workflower.com', 'nome' => 'Work Flower', 'cidade' => 'Recife']);
        $this->postJson('/vagas/cadastro', $this->dados())->assertOk();
        $c = Candidatura::first();

        // código inválido ou de outra candidatura não existe
        $this->postJson('/vagas/curso/pedido', ['codigo' => 'x'])->assertNotFound();

        $p = $this->postJson('/vagas/curso/pedido', ['codigo' => $c->codigo])->assertOk()->assertJsonPath('status', 'aguardando');
        $this->assertStringContainsString('540529.90', $p->json('copia')); // valor fixo no Pix (campo 54)
        $txid = $p->json('txid');
        // pedir de novo devolve o mesmo Pix
        $this->postJson('/vagas/curso/pedido', ['codigo' => $c->codigo])->assertJsonPath('txid', $txid);

        $this->postJson('/vagas/curso/paguei', ['codigo' => $c->codigo, 'pagador' => 'Mãe da Ana'])->assertOk()->assertJsonPath('status', 'informado');
        $this->assertSame('Mãe da Ana', $c->fresh()->curso_pagador);

        // administração vê em /admin/pix e confirma
        $admin = \App\Models\User::factory()->create(['email' => \App\Models\User::ADMINS[0]]);
        $this->actingAs($admin)->get('/admin/pix')->assertOk()->assertSee($txid)->assertSee('Mãe da Ana');
        $this->actingAs($admin)->post("/admin/pix/cursos/{$c->id}/confirmar")->assertRedirect();
        $this->assertSame('confirmado', $c->fresh()->curso_status);
        $this->postJson('/vagas/curso/pedido', ['codigo' => $c->codigo])->assertJsonPath('status', 'confirmado')->assertJsonPath('copia', null);

        // quem não é admin não confirma
        $this->actingAs(\App\Models\User::factory()->create())->post("/admin/pix/cursos/{$c->id}/recusar")->assertNotFound();
    }

    public function test_nao_encontrado_volta_para_o_candidato_avisar_de_novo(): void
    {
        \App\Support\Pix::salvarConfig(['tipo' => 'email', 'chave' => 'pix@workflower.com', 'nome' => 'Work Flower', 'cidade' => 'Recife']);
        $this->postJson('/vagas/cadastro', $this->dados())->assertOk();
        $c = Candidatura::first();
        $this->postJson('/vagas/curso/pedido', ['codigo' => $c->codigo]);
        $this->postJson('/vagas/curso/paguei', ['codigo' => $c->codigo]);

        $admin = \App\Models\User::factory()->create(['email' => \App\Models\User::ADMINS[0]]);
        $this->actingAs($admin)->post("/admin/pix/cursos/{$c->id}/recusar", ['observacao' => 'valor diferente'])->assertRedirect();
        $this->postJson('/vagas/curso/pedido', ['codigo' => $c->codigo])->assertJsonPath('status', 'recusado')->assertJsonPath('obs', 'valor diferente');
        $this->postJson('/vagas/curso/paguei', ['codigo' => $c->codigo])->assertJsonPath('status', 'informado');
    }

    public function test_sem_chave_pix_configurada_avisa(): void
    {
        $this->postJson('/vagas/cadastro', $this->dados())->assertOk();
        $this->postJson('/vagas/curso/pedido', ['codigo' => Candidatura::first()->codigo])->assertStatus(503);
    }
}
