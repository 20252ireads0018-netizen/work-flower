<?php

namespace Tests\Feature;

use App\Models\User;
use App\Plugins\Worldbuilder\Models\World;
use App\Support\Plugins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Inspiração dinâmica: trechos variam entre recargas (rodízio) e o Worldbuilder continua trazendo eras e NPCs. */
class InspiracaoRodizioTest extends TestCase
{
    use RefreshDatabase;

    private function usuario(): User
    {
        $u = User::factory()->create(['created_at' => now()->subYear()]);
        $this->withUnencryptedCookie(Plugins::COOKIE_APP, '1')->actingAs($u)->post('/plugins/mesa-escrita/baixar');

        return $u;
    }

    public function test_recarregar_traz_primeiro_o_que_ainda_nao_apareceu(): void
    {
        $u = $this->usuario();
        // 90 parágrafos: mais que os 60 de uma resposta
        $par = fn ($i) => "<p>Trecho número {$i} da história, com palavras bastantes para contar como parágrafo.</p>";
        $labs = [];
        foreach (range(1, 30) as $n) { // 30 textos com 3 parágrafos cada
            $labs[] = ['id' => $n, 'area' => 'escrita', 'titulo' => 'T'.$n];
            $html = $par($n * 3 - 2).$par($n * 3 - 1).$par($n * 3);
            Plugins::gravar($u, 'mesa-escrita', 'lab.'.$n, ['dados' => ['b64' => base64_encode(json_encode(['html' => $html]))]]);
        }
        Plugins::gravar($u, 'mesa-escrita', 'labs', $labs);

        $a = array_column($this->getJson('/plugins/mesa-escrita/inspiracao-dinamica?fontes=mesa')->assertOk()->json(), 'texto');
        $b = array_column($this->getJson('/plugins/mesa-escrita/inspiracao-dinamica?fontes=mesa')->assertOk()->json(), 'texto');
        $this->assertCount(60, $a);
        // a segunda resposta começa pelos 30 que faltaram: nenhum deles estava na primeira
        $novos = array_diff($b, $a);
        $this->assertCount(30, $novos);
        $this->assertCount(90, array_unique(array_merge($a, $b)));
    }

    public function test_worldbuilder_traz_eras_e_npcs_sem_consulta_por_mundo(): void
    {
        $u = $this->usuario();
        foreach (['Aldoria', 'Nerith', 'Korr'] as $nome) {
            $w = new World(['name' => $nome, 'description' => "O mundo {$nome} tem rios de vidro e ventos que cantam à noite."]);
            $w->user_id = $u->id;
            $w->save();
            $f = $w->features()->create(['type' => 'cidade', 'name' => 'Porto de '.$nome, 'description' => 'Cidade portuária de '.$nome.' onde a neblina nunca sobe.', 'x' => 0, 'z' => 0]);
            $f->npcs()->create(['name' => 'Mira de '.$nome, 'role' => 'capitã', 'description' => 'Capitã de '.$nome.' que não confia no próprio irmão.']);
            $w->eras()->create(['name' => 'Era do Bronze de '.$nome, 'description' => 'Tempo em que '.$nome.' forjava correntes de bronze.', 'ordem' => 1]);
        }
        DB::enableQueryLog();
        $r = $this->getJson('/plugins/mesa-escrita/inspiracao-dinamica?fontes=mundo')->assertOk()->json();
        $consultas = count(array_filter(DB::getQueryLog(), fn ($q) => preg_match('~from "(worlds|eras|npcs|features)"~', $q['query'])));
        $titulos = array_column($r, 'titulo');
        foreach (['Aldoria', 'Nerith', 'Korr'] as $nome) {
            $this->assertContains('Era · Era do Bronze de '.$nome, $titulos);
            $this->assertContains('Mira de '.$nome.' · capitã', $titulos);
            $this->assertContains('Porto de '.$nome, $titulos);
        }
        // mundos, lugares, NPCs e eras: 4 consultas no total, não 2 a mais por mundo
        $this->assertLessThanOrEqual(5, $consultas);
    }
}
