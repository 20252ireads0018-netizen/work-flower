<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Monitor\Versoes;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
use ZipArchive;

class MonitorTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['email' => User::ADMINS[0], 'created_at' => now()->subYear()]);
    }

    public function test_so_admin_ve_o_monitor_e_as_requisicoes_sao_medidas(): void
    {
        Http::fake(['api.github.com/*' => Http::response([['sha' => str_repeat('a', 40), 'commit' => ['message' => "Primeira\nx", 'author' => ['date' => '2026-12-09T10:00:00Z']]]]), '*' => Http::response('', 200)]);
        $comum = User::factory()->create(['created_at' => now()->subYear()]);
        $this->actingAs($comum)->get('/admin/monitor')->assertNotFound();

        $this->actingAs($this->admin())->get('/painel');
        $this->assertGreaterThan(0, (int) DB::table('metricas_requisicoes')->sum('total'));
        $this->assertSame(1, DB::table('metricas_visitas')->count());

        $this->get('/admin/monitor')->assertOk()->assertSee('Tempo médio')->assertSee('Primeira')->assertSee('Rotas mais lentas');
    }

    public function test_publicar_um_commit_troca_os_arquivos_e_guarda_copia(): void
    {
        $base = storage_path('framework/testing/repo-'.uniqid());
        $pub = $base.'-public';
        File::ensureDirectoryExists($pub);
        config(['monitor.public' => $pub]);
        // zip no formato do GitHub: pasta "repo-sha/" com app/ e public/
        $zip = tempnam(sys_get_temp_dir(), 'z');
        $z = new ZipArchive; $z->open($zip, ZipArchive::OVERWRITE);
        $z->addFromString('work-flower-abc1234/app/MonitorTesteArquivo.php', "<?php // versao nova\n");
        $z->addFromString('work-flower-abc1234/public/js/monitor-teste.js', 'console.log(1);');
        $z->addFromString('work-flower-abc1234/public/index.php', 'nao deve ir');
        $z->close();
        Http::fake(['codeload.github.com/*' => Http::response(file_get_contents($zip), 200)]);

        try {
            $r = Versoes::publicar('abc1234', 'admin@teste');
            $this->assertFileExists(base_path('app/MonitorTesteArquivo.php'));
            $this->assertFileExists($pub.'/js/monitor-teste.js');
            $this->assertFileDoesNotExist($pub.'/index.php');
            $this->assertSame('abc1234', Versoes::atual()['curto']);
            $this->assertFileExists(Versoes::dir('copias/'.$r['copia']));
        } finally {
            @unlink(base_path('app/MonitorTesteArquivo.php'));
            File::deleteDirectory($pub);
            File::deleteDirectory(Versoes::dir());
            @unlink($zip);
        }
    }
}
