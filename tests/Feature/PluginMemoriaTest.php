<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PluginMemoriaTest extends TestCase
{
    use RefreshDatabase;

    private function conta(): User
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/memoria/baixar');

        return $u;
    }

    public function test_paginas_abrem(): void
    {
        $u = $this->conta();
        $this->actingAs($u)->get('/plugins/memoria')->assertOk()->assertSee('/plugins/memoria/painel', false);
        foreach (['painel', 'textos', 'exercicios', 'revisar', 'ciencia', 'fontes'] as $p) {
            $this->get('/plugins/memoria/' . $p . '?cartao=1')->assertOk();
        }
        foreach (array_keys(config('plugin_memoria.coringas')) as $c) {
            $this->get('/plugins/memoria/exercicios/' . $c)->assertOk();
        }
        $slug = \App\Plugins\Memoria\Acervo::todos()->keys()->first();
        $this->get('/plugins/memoria/textos/' . $slug)->assertOk();
    }

    public function test_responder_texto_agenda_revisao_e_soma_pontos(): void
    {
        $u = $this->conta();
        $t = \App\Plugins\Memoria\Acervo::todos()->first();
        $r = $this->actingAs($u)->postJson('/plugins/memoria/textos/' . $t['slug'] . '/responder', [
            'resposta' => $t['texto'], 'modo' => 'curto', 'avaliacao' => 'melhor',
        ])->assertOk()->assertJsonPath('salvo', true);
        $this->assertGreaterThan(0, $r->json('pontos'));
        $this->assertSame($r->json('pontos'), $r->json('total'));
        $this->postJson('/plugins/memoria/exercicios/span-digitos/resultado', ['nota' => 80])->assertJsonPath('melhor', 80);
        $this->get('/plugins/memoria/revisar')->assertOk()->assertSee($t['obra']);
        $this->get('/plugins/memoria/painel')->assertOk();
    }

    public function test_sem_plugin_bloqueia(): void
    {
        $u = User::factory()->create();
        $this->actingAs($u)->postJson('/plugins/memoria/exercicios/span-digitos/resultado', ['nota' => 80])->assertStatus(403);
    }
}
