<?php

namespace Tests\Feature;

use App\Models\User;
use App\Plugins\Worldbuilder\Models\World;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InspiracaoDinamicaLivroTest extends TestCase
{
    use RefreshDatabase;

    private function usuario(): User
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/mesa-escrita/baixar');

        return $u;
    }

    public function test_inspiracao_traz_lugares_do_mundo_e_textos_da_mesa(): void
    {
        $u = $this->usuario();
        $w = new World(['name' => 'Aldoria', 'description' => 'Um reino de ilhas flutuantes presas por correntes de bronze antigo.']);
        $w->user_id = $u->id;
        $w->save();
        $w->features()->create(['type' => 'cidade', 'name' => 'Porto Cinza', 'description' => 'Cidade portuária onde a neblina nunca sobe acima dos telhados de ardósia.', 'x' => 0, 'z' => 0]);
        $html = '<p>Era uma vez uma capitã que não confiava no próprio irmão, nem nas marés do norte.</p>';
        Plugins::gravar($u, 'mesa-escrita', 'labs', [['id' => 1, 'area' => 'escrita', 'titulo' => 'Conto', 'updated_at' => now()->toIso8601String()]]);
        Plugins::gravar($u, 'mesa-escrita', 'lab.1', ['titulo' => 'Conto', 'area' => 'escrita', 'dados' => ['v' => 1, 'b64' => base64_encode(json_encode(['html' => $html]))]]);

        $r = $this->getJson('/plugins/mesa-escrita/inspiracao-dinamica?fontes=mundo,mesa')->assertOk()->json();
        $textos = array_column($r, 'texto');
        $this->assertContains('Cidade portuária onde a neblina nunca sobe acima dos telhados de ardósia.', $textos);
        $this->assertTrue(collect($textos)->contains(fn ($t) => str_contains($t, 'capitã')));

        // o texto aberto não inspira a si mesmo
        cache()->flush();
        $r = $this->getJson('/plugins/mesa-escrita/inspiracao-dinamica?fontes=mesa&sem=lab:1')->assertOk()->json();
        $this->assertEmpty($r);
    }

    public function test_livro_abre_e_salva_e_entra_na_inspiracao(): void
    {
        $u = $this->usuario();
        $this->get('/plugins/livro/app')->assertOk()->assertSee('Contracapa');
        $dados = ['capa' => ['titulo' => 'A Maré'], 'capitulos' => [['id' => 'k1', 'titulo' => 'Um', 'cenas' => [['id' => 'c1', 'titulo' => 'Cais', 'modo' => 'cenas', 'pontos' => ['chega'], 'intencao' => 'Mostrar a desconfiança da capitã logo no primeiro olhar ao irmão.', 'detalhes' => '', 'texto' => '']]]]];
        $id = $this->postJson('/plugins/livro/docs', ['titulo' => 'A Maré', 'dados' => $dados])->assertOk()->json('id');
        $this->getJson('/plugins/livro/docs/'.$id)->assertJsonPath('dados.capa.titulo', 'A Maré');
        $r = $this->getJson('/plugins/mesa-escrita/inspiracao-dinamica?fontes=mesa')->json();
        $this->assertSame('Cais', $r[0]['titulo'] ?? null);
    }

    public function test_seletor_do_google_so_abre_configurado_e_conectado(): void
    {
        $u = $this->usuario();
        config(['armazenamento.google.client_id' => '123456-abc.apps.googleusercontent.com', 'armazenamento.google.picker_key' => '']);
        $this->getJson('/google/drive/seletor')->assertJsonPath('ok', false);
        config(['armazenamento.google.picker_key' => 'chave-teste']);
        $this->getJson('/google/drive/seletor')->assertJsonPath('ok', false)->assertJsonPath('motivo', 'Conecte o Google Drive primeiro.');
        \App\Models\ArmazenamentoDestino::create(['user_id' => $u->id, 'tipo' => 'gdrive', 'nome' => 'Google Drive', 'resumo' => 'x',
            'credenciais' => ['access_token' => 'ya29.ok', 'expira_em' => time() + 3600, 'refresh_token' => 'r', 'email' => 'a@b.c']]);
        $this->getJson('/google/drive/seletor')->assertJsonPath('ok', true)->assertJsonPath('app_id', '123456')->assertJsonPath('token', 'ya29.ok');
    }

    public function test_pdf_escolhido_vira_trecho_pela_conversao_do_google(): void
    {
        $u = $this->usuario();
        config(['armazenamento.google.client_id' => 'c.apps.googleusercontent.com', 'armazenamento.google.client_secret' => 's']);
        \App\Models\ArmazenamentoDestino::create(['user_id' => $u->id, 'tipo' => 'gdrive', 'nome' => 'Google Drive', 'resumo' => 'x',
            'credenciais' => ['access_token' => 'ya29.ok', 'expira_em' => time() + 3600, 'refresh_token' => 'r', 'email' => 'a@b.c', 'pasta_id' => 'pastawf']]);
        \Illuminate\Support\Facades\Http::fake([
            'www.googleapis.com/drive/v3/files/pdfescolhido01/copy*' => \Illuminate\Support\Facades\Http::response(['id' => 'copiatemp001']),
            'www.googleapis.com/drive/v3/files/copiatemp001/export*' => \Illuminate\Support\Facades\Http::response("A muralha de Bunkatsu foi erguida por mãos que nunca viram o mar.\n"),
            'www.googleapis.com/drive/v3/files/copiatemp001' => \Illuminate\Support\Facades\Http::response('', 204),
            'www.googleapis.com/drive/v3/files/pdfescolhido01*' => \Illuminate\Support\Facades\Http::response(['id' => 'pdfescolhido01', 'name' => 'Cidades.pdf', 'mimeType' => 'application/pdf']),
        ]);
        $r = $this->getJson('/plugins/mesa-escrita/inspiracao-dinamica?fontes=drive&drive=pdfescolhido01')->assertOk()->json();
        $this->assertSame('Cidades.pdf', $r[0]['titulo'] ?? null);
        $this->assertStringContainsString('Bunkatsu', $r[0]['texto']);
        \Illuminate\Support\Facades\Http::assertSent(fn ($q) => $q->method() === 'DELETE' && str_contains($q->url(), 'copiatemp001'));
    }
}
