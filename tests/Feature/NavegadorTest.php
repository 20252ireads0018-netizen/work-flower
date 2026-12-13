<?php

namespace Tests\Feature;

use App\Http\Controllers\Plugins\NavegadorController;
use App\Models\User;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** Plugin Navegador: abas da web guardadas por bloco, players próprios e sites que não deixam ser embutidos. */
class NavegadorTest extends TestCase
{
    use RefreshDatabase;

    private function usuario(): User
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/navegador/baixar');

        return $u;
    }

    public function test_esta_no_catalogo_e_no_mais_bloco(): void
    {
        $this->assertTrue(Plugins::existe('navegador'));
        $this->usuario();
        $this->get('/plugins/navegador')->assertOk()->assertSee('Nenhuma aba aberta', false);
        $this->get('/areas/diverso')->assertOk()->assertSee('plugin-navegador', false); // entra no "+ Bloco" do quadro
    }

    public function test_sem_baixar_nao_abre(): void
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->actingAs($u)->get('/plugins/navegador/app')->assertRedirect();
    }

    public function test_cada_bloco_guarda_as_suas_abas(): void
    {
        $this->usuario();
        $this->postJson('/plugins/navegador/estado', ['bloco' => 'b1', 'abas' => [['url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'titulo' => 'Empreender'], ['url' => 'https://www.tinkercad.com']], 'ativa' => 1])->assertOk();
        $this->postJson('/plugins/navegador/estado', ['bloco' => 'b2', 'abas' => [['url' => 'https://cpanel.exemplo.com']], 'ativa' => 0])->assertOk();

        $estado = function (string $bloco) {
            $html = $this->get('/plugins/navegador/app?bloco='.$bloco.'&cartao=1')->assertOk()->getContent();
            $this->assertMatchesRegularExpression('~const ESTADO = (.+?), BLOCO~', $html);
            preg_match('~const ESTADO = (.+?), BLOCO~', $html, $m);

            return json_decode($m[1], true);
        };
        $b1 = $estado('b1');
        $this->assertSame(['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.tinkercad.com'], array_column($b1['abas'], 'url'));
        $this->assertSame('Empreender', $b1['abas'][0]['titulo']);
        $this->assertSame(1, $b1['ativa']);
        $this->assertSame(['https://cpanel.exemplo.com'], array_column($estado('b2')['abas'], 'url'));
        $this->assertSame([], $estado('nunca-usado')['abas']);
        // aba ativa fora do intervalo é corrigida
        $this->postJson('/plugins/navegador/estado', ['bloco' => 'b3', 'abas' => [['url' => 'https://a.com']], 'ativa' => 9])->assertOk();
        $this->assertSame(0, Plugins::ler(auth()->user(), 'navegador', 'bloco.b3')['ativa']);
    }

    public function test_recusa_enderecos_que_nao_sao_web_e_limite_de_abas(): void
    {
        $this->usuario();
        // javascript: já é barrado pelo filtro de ataques do site (403); se passar, a validação recusa (422)
        $this->assertContains($this->postJson('/plugins/navegador/estado', ['bloco' => 'b1', 'abas' => [['url' => 'javascript:alert(1)']]])->status(), [403, 422]);
        $this->postJson('/plugins/navegador/estado', ['bloco' => 'b1', 'abas' => [['url' => 'file:///etc/passwd']]])->assertStatus(422);
        $muitas = array_fill(0, 31, ['url' => 'https://a.com']);
        $this->postJson('/plugins/navegador/estado', ['bloco' => 'b1', 'abas' => $muitas])->assertStatus(422);
        $this->getJson('/plugins/navegador/conferir?url=ftp://x')->assertStatus(422);
    }

    public function test_players_proprios(): void
    {
        $e = fn ($u) => NavegadorController::especial($u);
        $this->assertSame('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=42', $e('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42'));
        $this->assertSame('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', $e('https://youtu.be/dQw4w9WgXcQ'));
        $this->assertSame('https://www.youtube-nocookie.com/embed/abcdefghijk', $e('https://www.youtube.com/shorts/abcdefghijk'));
        $this->assertSame('https://player.vimeo.com/video/123456', $e('https://vimeo.com/123456'));
        $this->assertSame('https://docs.google.com/document/d/AbC_123/preview', $e('https://docs.google.com/document/d/AbC_123/edit#heading=h.1'));
        $this->assertSame('https://drive.google.com/file/d/Xyz-9/preview', $e('https://drive.google.com/file/d/Xyz-9/view'));
        $this->assertSame('https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC', $e('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'));
        $this->assertNull($e('https://www.tinkercad.com'));
    }

    public function test_detecta_site_que_nao_deixa_ser_embutido(): void
    {
        $this->usuario();
        // IPs públicos literais: o teste não depende de DNS
        Http::fake([
            '93.184.216.34/*' => Http::response('ok', 200, ['X-Frame-Options' => 'SAMEORIGIN']),
            '93.184.216.35/*' => Http::response('ok', 200, ['Content-Security-Policy' => "default-src 'self'; frame-ancestors 'self'"]),
            '93.184.216.36/*' => Http::response('ok', 200, ['Content-Security-Policy' => 'frame-ancestors *']),
            '93.184.216.37/*' => Http::response('ok', 200),
        ]);
        $v = fn ($u) => $this->getJson('/plugins/navegador/conferir?url='.urlencode($u))->assertOk()->json('embutivel');
        $this->assertFalse($v('https://93.184.216.34/'));
        $this->assertFalse($v('https://93.184.216.35/'));
        $this->assertTrue($v('https://93.184.216.36/'));
        $this->assertTrue($v('https://93.184.216.37/'));
        // YouTube nem consulta: vira o player sem cookies
        $this->getJson('/plugins/navegador/conferir?url='.urlencode('https://www.youtube.com/watch?v=dQw4w9WgXcQ'))
            ->assertJsonPath('embutivel', true)->assertJsonPath('url', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    }

    public function test_nao_consulta_rede_interna(): void
    {
        $this->usuario();
        Http::fake();
        foreach (['http://localhost/admin', 'http://127.0.0.1:8080', 'http://192.168.0.1', 'http://10.0.0.5/x', 'http://servidor.local'] as $u) {
            $this->getJson('/plugins/navegador/conferir?url='.urlencode($u))->assertOk()->assertJsonPath('embutivel', false);
        }
        Http::assertNothingSent();
    }
}
