<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Plugins do Work Flower: baixar só pelo app, limite do plano gratuito e o Escritorzinho (site + app do computador). */
class PluginsTest extends TestCase
{
    use RefreshDatabase;

    private function gratuito(): User
    {
        // conta antiga (fora do teste grátis), sem plano pago
        return User::factory()->create(['created_at' => now()->subYear()]);
    }

    private function peloApp()
    {
        return $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1');
    }

    public function test_catalogo_aparece_e_baixar_exige_o_app(): void
    {
        $u = $this->gratuito();
        $this->actingAs($u)->get('/plugins')->assertOk()->assertSee('Escritorzinho')->assertSee('Em breve');

        $this->actingAs($u)->post('/plugins/escritorzinho/baixar')->assertRedirect('/plugins')->assertSessionHas('erro');
        $this->assertSame([], Plugins::instalados($u));

        $this->peloApp()->actingAs($u)->post('/plugins/escritorzinho/baixar')->assertRedirect('/plugins/escritorzinho');
        $this->assertSame(['escritorzinho'], Plugins::instalados($u));
        $this->actingAs($u)->get('/plugins/escritorzinho')->assertOk()->assertSee('ez-boneco', false);
        $this->actingAs($u)->get('/painel')->assertSee(route('plugins.abrir', 'escritorzinho'), false);
    }

    public function test_plano_gratuito_abre_so_dois_plugins(): void
    {
        $u = $this->gratuito();
        foreach (['artifice', 'memoria', 'escritorzinho'] as $i => $p) {
            DB::table('plugins_usuario')->insert(['user_id' => $u->id, 'plugin' => $p, 'instalado_em' => now()->addMinutes($i)]);
        }
        $this->assertSame(['artifice', 'memoria'], Plugins::liberados($u));
        $this->actingAs($u)->get('/plugins/escritorzinho')->assertRedirect('/plugins');
    }

    public function test_plugin_que_nao_baixou_nao_abre_e_em_breve_nao_baixa(): void
    {
        $u = $this->gratuito();
        $this->actingAs($u)->get('/plugins/escritorzinho')->assertRedirect('/plugins');
        $this->peloApp()->actingAs($u)->post('/plugins/memoria/baixar')->assertSessionHas('erro');
        $this->assertSame([], Plugins::instalados($u));
    }

    public function test_escritorzinho_conta_palavras_guarda_textos_e_soma_o_computador(): void
    {
        $u = $this->gratuito();
        $hoje = now()->format('Y-m-d');
        $this->actingAs($u)->postJson('/plugins/escritorzinho/palavras', ['dia' => $hoje, 'n' => 30])->assertOk()->assertJson(['web' => 30]);
        $this->actingAs($u)->postJson('/plugins/escritorzinho/palavras', ['dia' => '2020-01-01', 'n' => 30])->assertStatus(422);

        $this->actingAs($u)->putJson('/plugins/escritorzinho/textos/abc123def', ['titulo' => 'Capítulo 1', 'texto' => 'Era uma vez três palavras'])
            ->assertOk()->assertJson(['titulo' => 'Capítulo 1', 'palavras' => 5]);
        $this->actingAs($u)->getJson('/plugins/escritorzinho/textos/abc123def')->assertJson(['texto' => 'Era uma vez três palavras']);

        $this->actingAs($u)->putJson('/plugins/escritorzinho/cfg', ['goal' => 800, 'look' => ['beret' => '#ff0000', 'view' => 'front', 'mal' => '<x>']])
            ->assertOk()->assertJson(['goal' => 800, 'look' => ['beret' => '#ff0000', 'view' => 'front']]);

        // app do computador: código de uso único -> token -> sincronia
        $codigo = $this->actingAs($u)->postJson('/plugins/escritorzinho/computador/codigo')->json('codigo');
        auth()->logout();
        $tok = $this->postJson('/api/escritorzinho/parear', ['codigo' => $codigo, 'nome' => 'PC'])->assertOk()->json('token');
        $this->postJson('/api/escritorzinho/parear', ['codigo' => $codigo])->assertStatus(422);
        $this->withToken($tok)->postJson('/api/escritorzinho/sincronizar', ['dias' => [$hoje => 200]])->assertOk()->assertJson(['cfg' => ['goal' => 800], 'web' => [$hoje => 30]]);
        $this->withToken($tok)->postJson('/api/escritorzinho/sincronizar', ['dias' => [$hoje => 150]])->assertOk(); // valor menor não apaga
        $this->assertSame([$hoje => 200], Plugins::ler($u, 'escritorzinho', 'stats.desktop'));
        $this->assertContains('escritorzinho', Plugins::instalados($u)); // conectar o app conta como ter o plugin

        $this->withToken(str_repeat('x', 48))->postJson('/api/escritorzinho/sincronizar', [])->assertStatus(401);
        $this->actingAs($u)->deleteJson('/plugins/escritorzinho/computador')->assertOk();
        auth()->logout();
        $this->withToken($tok)->postJson('/api/escritorzinho/sincronizar', [])->assertStatus(401);
    }

    public function test_instalador_do_windows_baixa_o_app_e_deixa_o_codigo_da_conta(): void
    {
        $u = $this->gratuito();
        $r = $this->actingAs($u)->get('/plugins-escritorzinho/windows')->assertOk();
        $this->assertStringContainsString('Instalar Escritorzinho.cmd', $r->headers->get('Content-Disposition'));
        preg_match_all('/^>>"%WF%.b64" echo (.*)$/m', $r->getContent(), $m);
        $ps = base64_decode(implode('', array_map('trim', $m[1])));
        $this->assertStringContainsString('downloads/escritorzinho-2.0.0-win.pacote', $ps);
        preg_match("/wf-codigo.txt'\), '([A-Z0-9]{8})'/", $ps, $c);
        $this->assertNotEmpty($c[1] ?? null);
        auth()->logout();
        $this->postJson('/api/escritorzinho/parear', ['codigo' => $c[1]])->assertOk()->assertJsonStructure(['token']);
        $this->get('/plugins-escritorzinho/windows')->assertRedirect();
    }

    public function test_artifice_abre_no_quadro_com_entrada_assinada(): void
    {
        config(['services.artifice' => ['url' => 'https://websight.com.br/artifice', 'sso_secret' => 'segredo-teste']]);
        $u = $this->gratuito();
        $this->peloApp()->actingAs($u)->post('/plugins/artifice/baixar')->assertRedirect('/plugins/artifice');
        $html = $this->actingAs($u)->get('/plugins/artifice?ir=' . urlencode('/medicina/laboratorio'))->assertOk()->getContent();
        $this->assertMatchesRegularExpression('#<iframe src="https://websight.com.br/artifice/sso/workflower\?t=[^"]+para=%2Fmedicina%2Flaboratorio#', $html);
        preg_match('#<iframe src="[^"]*\?t=([A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+)#', html_entity_decode($html), $m);
        [$corpo, $assin] = explode('.', $m[1]);
        $this->assertSame(rtrim(strtr(base64_encode(hash_hmac('sha256', $corpo, 'segredo-teste', true)), '+/', '-_'), '='), $assin);
        $d = json_decode(base64_decode(strtr($corpo, '-_', '+/')), true);
        $this->assertSame($u->email, $d['e']);
        $this->assertSame('artifice', $d['app']);
        // ir= de fora do site é ignorado
        $this->assertStringContainsString('para=%2Fpainel', $this->actingAs($u)->get('/plugins/artifice?ir=' . urlencode('//mal.com'))->getContent());
    }

    public function test_contas_do_artifice_viram_contas_do_work_flower(): void
    {
        $arq = tempnam(sys_get_temp_dir(), 'art') . '.sqlite';
        $pdo = new \PDO('sqlite:' . $arq);
        $pdo->exec('create table users (name text, email text, password text, email_verified_at text, created_at text)');
        $hash = bcrypt('senha-do-artifice');
        $pdo->exec("insert into users values ('Ana', 'ANA@exemplo.com', '$hash', null, '2026-11-20 10:00:00')");
        $ja = User::factory()->create(['email' => 'bia@exemplo.com']);
        $pdo->exec("insert into users values ('Bia', 'bia@exemplo.com', 'x', null, null)");
        config(['services.artifice.sqlite' => $arq]);

        $this->artisan('plugins:migrar-contas')->assertSuccessful();
        $this->artisan('plugins:migrar-contas')->assertSuccessful(); // de novo: não duplica

        $ana = User::where('email', 'ana@exemplo.com')->sole();
        $this->assertSame('Ana', $ana->name);
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('senha-do-artifice', $ana->password));
        $this->assertSame(['artifice'], Plugins::instalados($ana));
        $this->assertSame(['artifice'], Plugins::instalados($ja));
        $this->assertSame(1, User::where('email', 'bia@exemplo.com')->count());
        @unlink($arq);
    }
}
