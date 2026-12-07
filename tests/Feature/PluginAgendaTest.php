<?php

namespace Tests\Feature;

use App\Models\User;
use App\Plugins\Agenda\Contexto;
use App\Plugins\Agenda\Models\Agendamento;
use App\Plugins\Agenda\Models\Empresa;
use App\Plugins\Agenda\Models\Profissional;
use App\Plugins\Agenda\Models\Servico;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PluginAgendaTest extends TestCase
{
    use RefreshDatabase;

    private function conta(string $nome = 'Barbearia do Zé'): User
    {
        $u = User::factory()->create(['name' => $nome, 'created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/agenda/baixar');

        return $u;
    }

    public function test_painel_cria_empresa_e_paginas_abrem(): void
    {
        $u = $this->conta();
        $this->actingAs($u)->get('/plugins/agenda')->assertOk()->assertSee('/plugins/agenda/painel', false);
        foreach (['painel', 'clientes', 'servicos', 'equipe', 'horarios', 'empresa', 'relatorio', 'agendamentos/novo'] as $p) {
            $this->get('/plugins/agenda/' . $p . '?cartao=1')->assertOk();
        }
        $e = Contexto::semFiltro(fn () => Empresa::where('user_id', $u->id)->first());
        $this->assertSame('barbearia-do-ze', $e->slug);
    }

    public function test_cliente_reserva_pela_pagina_publica_e_aparece_so_na_empresa_certa(): void
    {
        $u = $this->conta();
        $this->actingAs($u)->get('/plugins/agenda/painel')->assertOk();
        $prof = Contexto::semFiltro(fn () => Profissional::first());
        $this->post('/plugins/agenda/servicos', ['nome' => 'Corte', 'duracao_min' => 30, 'preco' => '40,00', 'ativo' => 1, 'profissionais' => [$prof->id]])->assertRedirect();
        $serv = Contexto::semFiltro(fn () => Servico::first());
        $this->assertNotNull($serv);

        auth()->logout();
        $this->get('/agendar/barbearia-do-ze')->assertOk()->assertSee('Corte');
        $dia = now()->next('Tuesday')->format('Y-m-d');
        $r = $this->post('/agendar/barbearia-do-ze/reservar', [
            'servico' => $serv->id, 'servico_id' => $serv->id, 'profissional' => $prof->id, 'profissional_id' => $prof->id,
            'data' => $dia, 'hora' => '10:00', 'nome' => 'Ana Cliente', 'telefone' => '(71) 99999-0000',
        ]);
        $r->assertRedirect();
        $this->assertSame(1, Contexto::semFiltro(fn () => Agendamento::count()));

        // outra conta não enxerga
        $outro = $this->conta('Salão da Bia');
        $this->actingAs($outro)->get('/plugins/agenda/clientes')->assertOk()->assertDontSee('Ana Cliente');
        $this->actingAs($u)->get('/plugins/agenda/clientes')->assertOk()->assertSee('Ana Cliente');
        $ag = Contexto::semFiltro(fn () => Agendamento::first());
        $this->actingAs($outro)->get('/plugins/agenda/agendamentos/' . $ag->id)->assertNotFound();
    }
}
