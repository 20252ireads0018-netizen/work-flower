<?php

namespace Tests\Feature;

use App\Models\ArmazenamentoDestino;
use App\Models\User;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpReq;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** Mesa de Escrita ligada ao Google Drive: abre o original e grava SEMPRE numa cópia (o original nunca é alterado). */
class MesaDriveTest extends TestCase
{
    use RefreshDatabase;

    private function usuario(bool $drive = true): User
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/mesa-escrita/baixar');
        config(['armazenamento.google.client_id' => 'c.apps.googleusercontent.com', 'armazenamento.google.client_secret' => 's']);
        if ($drive) {
            ArmazenamentoDestino::create(['user_id' => $u->id, 'tipo' => 'gdrive', 'nome' => 'Google Drive', 'resumo' => 'x',
                'credenciais' => ['access_token' => 'ya29.ok', 'expira_em' => time() + 3600, 'refresh_token' => 'r', 'email' => 'a@b.c', 'pasta_id' => 'pastawf']]);
        }

        return $u;
    }

    public function test_abre_documento_google_como_html_do_corpo(): void
    {
        $this->usuario();
        Http::fake([
            'www.googleapis.com/drive/v3/files/docoriginal01/export*' => Http::response('<html><head><style>x</style></head><body><p>Capítulo um: a maré subiu.</p></body></html>'),
            'www.googleapis.com/drive/v3/files/docoriginal01*' => Http::response(['id' => 'docoriginal01', 'name' => 'Roteiros Work Flower', 'mimeType' => 'application/vnd.google-apps.document']),
        ]);
        $this->getJson('/plugins/mesa-escrita/drive/abrir?id=docoriginal01')->assertOk()
            ->assertJsonPath('ok', true)->assertJsonPath('nome', 'Roteiros Work Flower')
            ->assertJsonPath('html', '<p>Capítulo um: a maré subiu.</p>')->assertJsonPath('copia', null);
    }

    public function test_pdf_e_convertido_numa_copia_temporaria_que_e_apagada(): void
    {
        $this->usuario();
        Http::fake([
            'www.googleapis.com/drive/v3/files/pdforiginal01/copy*' => Http::response(['id' => 'temporaria01']),
            'www.googleapis.com/drive/v3/files/temporaria01/export*' => Http::response('<body><p>Texto do PDF</p></body>'),
            'www.googleapis.com/drive/v3/files/temporaria01' => Http::response('', 204),
            'www.googleapis.com/drive/v3/files/pdforiginal01*' => Http::response(['id' => 'pdforiginal01', 'name' => 'Livro.pdf', 'mimeType' => 'application/pdf']),
        ]);
        $this->getJson('/plugins/mesa-escrita/drive/abrir?id=pdforiginal01')->assertOk()->assertJsonPath('html', '<p>Texto do PDF</p>');
        Http::assertSent(fn (HttpReq $r) => $r->method() === 'DELETE' && str_ends_with($r->url(), '/files/temporaria01'));
    }

    public function test_salvar_cria_copia_na_primeira_vez_e_depois_atualiza_a_mesma_sem_tocar_no_original(): void
    {
        $u = $this->usuario();
        Http::fake([
            'www.googleapis.com/upload/drive/v3/files/copia00000001*' => Http::response(['id' => 'copia00000001', 'webViewLink' => 'https://docs.google.com/document/d/copia00000001/edit']),
            'www.googleapis.com/upload/drive/v3/files?*' => Http::response(['id' => 'copia00000001', 'webViewLink' => 'https://docs.google.com/document/d/copia00000001/edit']),
        ]);
        $corpo = ['origem' => 'docoriginal01', 'nome' => 'Roteiros.docx', 'html' => '<p>versão 1</p>'];
        $this->postJson('/plugins/mesa-escrita/drive/salvar', $corpo)->assertOk()->assertJsonPath('copia.id', 'copia00000001');
        // a primeira gravação cria um Documento novo chamado "(Mesa de Escrita)" na pasta do Work Flower
        Http::assertSent(fn (HttpReq $r) => $r->method() === 'POST' && str_contains($r->url(), 'uploadType=multipart')
            && str_contains($r->body(), 'Roteiros (Mesa de Escrita)') && str_contains($r->body(), 'vnd.google-apps.document') && str_contains($r->body(), 'versão 1'));

        $this->postJson('/plugins/mesa-escrita/drive/salvar', ['html' => '<p>versão 2</p>'] + $corpo)->assertOk();
        Http::assertSent(fn (HttpReq $r) => $r->method() === 'PATCH' && str_contains($r->url(), '/files/copia00000001') && str_contains($r->body(), 'versão 2'));
        // o original nunca recebe escrita
        Http::assertNotSent(fn (HttpReq $r) => in_array($r->method(), ['PATCH', 'PUT', 'DELETE'], true) && str_contains($r->url(), 'docoriginal01'));
        $this->assertSame('copia00000001', Plugins::ler($u, 'mesa-escrita', 'drive-copias')['docoriginal01']['id']);
    }

    public function test_copia_apagada_no_drive_gera_outra(): void
    {
        $u = $this->usuario();
        Plugins::gravar($u, 'mesa-escrita', 'drive-copias', ['docoriginal01' => ['id' => 'copiaapagada1', 'link' => null]]);
        Http::fake([
            'www.googleapis.com/upload/drive/v3/files/copiaapagada1*' => Http::response(['error' => ['message' => 'File not found']], 404),
            'www.googleapis.com/upload/drive/v3/files?*' => Http::response(['id' => 'copianova0001', 'webViewLink' => 'l']),
        ]);
        $this->postJson('/plugins/mesa-escrita/drive/salvar', ['origem' => 'docoriginal01', 'nome' => 'R', 'html' => '<p>x</p>'])
            ->assertOk()->assertJsonPath('copia.id', 'copianova0001');
    }

    public function test_sem_drive_conectado_ids_invalidos_e_contas_separadas(): void
    {
        $this->usuario(false);
        $this->getJson('/plugins/mesa-escrita/drive/abrir?id=docoriginal01')->assertStatus(422)->assertJsonPath('ok', false);
        $this->getJson('/plugins/mesa-escrita/drive/abrir?id=../../etc')->assertStatus(422);
        $this->postJson('/plugins/mesa-escrita/drive/salvar', ['origem' => 'x', 'nome' => 'a', 'html' => 'b'])->assertStatus(422);
        // outra conta não usa o Drive desta
        auth()->logout();
        $this->getJson('/plugins/mesa-escrita/drive/abrir?id=docoriginal01')->assertStatus(401);
    }
}
