<?php

namespace Tests\Feature;

use App\Models\CarteiraDado;
use App\Models\CorpoDado;
use App\Models\DiversoDado;
use App\Models\User;
use App\Support\AbasRetiradas;
use App\Support\AreasConta;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Áreas por conta (esconder, renomear, ordem, áreas criadas), mover cartões entre áreas sem perder nada
 * e a retirada das abas "Trabalho" (Carteira) e "Mapa mental" (Corpo, Mente, Carteira).
 */
class AreasPersonalizaveisTest extends TestCase
{
    use RefreshDatabase;

    private function estado(string $classe, int $uid, string $chave = 'estado'): array
    {
        return json_decode($classe::where('user_id', $uid)->where('chave', $chave)->value('valor'), true);
    }

    private function estadoBruto(string $classe, int $uid, string $chave = 'estado'): string
    {
        return $classe::where('user_id', $uid)->where('chave', $chave)->value('valor');
    }

    private function gravar(string $classe, int $uid, string $chave, $valor): void
    {
        $classe::create(['user_id' => $uid, 'chave' => $chave, 'valor' => is_string($valor) ? $valor : json_encode($valor)]);
    }

    /* ================================================================ abas retiradas */

    public function test_carteira_trabalho_e_mapa_vao_para_o_quadro_livre_sem_perder_nada(): void
    {
        $u = User::factory()->create();
        $this->gravar(CarteiraDado::class, $u->id, 'estado', '{"mapaSemeado":true,"contas":[],"projetos":[{"id":"p1","nome":"Site","status":"fazer","nota":"","doc":"","anexos":[]}],'
            . '"execucoes":{},"layout":{"livre":{"bl1":{"x":0,"y":0,"w":360,"h":200,"z":2}},"trabalho":{"projetos":{"x":0,"y":0,"w":1088,"h":440,"z":1},"bt1":{"x":10,"y":460,"w":300,"h":100,"z":3,"cor":"#f472b6"}},'
            . '"mapa":{"mapa-inicial":{"x":0,"y":0,"w":1088,"h":560,"z":1}},"carteira":{}},'
            . '"blocos":[{"id":"bl1","secao":"livre","tipo":"texto","titulo":"Livre","links":[],"dados":{"html":"a"}},'
            . '{"id":"bt1","secao":"trabalho","tipo":"lista","titulo":"Do trabalho","links":[],"dados":{"itens":[]}},'
            . '{"id":"mapa-inicial","secao":"mapa","tipo":"mapa","titulo":"Mapa mental","links":[],"dados":{"nos":[{"id":"n1","t":"Tema"}]}}]}');
        $this->gravar(CarteiraDado::class, $u->id, 'img.bt1', '"data:image/png;base64,AAA"');

        $this->actingAs($u)->get('/areas/carteira')->assertOk()->assertDontSee("aba === 'trabalho'", false)->assertDontSee("aba === 'mapa'", false);

        $bruto = $this->estadoBruto(CarteiraDado::class, $u->id);
        $e = json_decode($bruto, true);
        $this->assertSame(['livre', 'livre', 'livre'], array_column($e['blocos'], 'secao'));
        $this->assertSame(['bl1', 'bt1', 'mapa-inicial'], array_column($e['blocos'], 'id'));
        $this->assertSame(['n1'], array_column($e['blocos'][2]['dados']['nos'], 'id'));
        $this->assertArrayNotHasKey('trabalho', $e['layout']);
        $this->assertArrayNotHasKey('mapa', $e['layout']);
        $L = $e['layout']['livre'];
        // abaixo do que já havia no Quadro livre (200 + 16), mantendo a distância entre os cartões e a cor
        $this->assertSame(216, $L['projetos']['y']);
        $this->assertSame(216 + 460, $L['bt1']['y']);
        $this->assertSame('#f472b6', $L['bt1']['cor']);
        $this->assertSame(216 + 460 + 100 + 16, $L['mapa-inicial']['y']);
        // nada de outros dados mudou, e objetos vazios continuam objetos ({} e não [])
        $this->assertSame('Site', $e['projetos'][0]['nome']);
        $this->assertStringContainsString('"execucoes":{}', $bruto);
        $this->assertStringContainsString('"carteira":{}', $bruto);
        // a imagem continua na mesma chave (o id do bloco não muda)
        $this->assertTrue(CarteiraDado::where('user_id', $u->id)->where('chave', 'img.bt1')->exists());

        // abrir de novo não muda mais nada
        $this->actingAs($u)->get('/areas/carteira')->assertOk();
        $this->assertSame($bruto, $this->estadoBruto(CarteiraDado::class, $u->id));
    }

    public function test_projetos_vazio_nao_traz_o_cartao_para_o_quadro_livre(): void
    {
        $e = AbasRetiradas::decodificar('{"projetos":[],"layout":{"trabalho":{"projetos":{"x":0,"y":0,"w":1088,"h":440}}},"blocos":[]}');
        $this->assertTrue(AbasRetiradas::migrar($e, 'carteira'));
        $this->assertSame([], (array) $e->layout->livre);
    }

    public function test_mente_e_corpo_mapa_mental_vai_para_o_quadro_livre(): void
    {
        $u = User::factory()->create();
        $estado = ['mapaSemeado' => true, 'layout' => ['mapa' => ['mapa-inicial' => ['x' => 0, 'y' => 40, 'w' => 1088, 'h' => 560, 'z' => 1]]],
            'blocos' => [['id' => 'mapa-inicial', 'secao' => 'mapa', 'tipo' => 'mapa', 'titulo' => 'Mapa', 'links' => [], 'dados' => ['nos' => []]]]];
        $this->gravar(CorpoDado::class, $u->id, 'estado', $estado);
        $this->gravar(CorpoDado::class, $u->id, 'mente.estado', $estado);

        $this->actingAs($u)->get('/areas/corpo')->assertOk();
        $this->actingAs($u)->get('/areas/mente')->assertOk();

        foreach (['estado', 'mente.estado'] as $k) {
            $e = $this->estado(CorpoDado::class, $u->id, $k);
            $this->assertSame('livre', $e['blocos'][0]['secao']);
            $this->assertSame(0, $e['layout']['livre']['mapa-inicial']['y']); // quadro livre vazio: começa no topo
            $this->assertArrayNotHasKey('mapa', $e['layout']);
        }
    }

    public function test_migracao_do_banco_corrige_os_estados_guardados(): void
    {
        $u = User::factory()->create();
        $this->gravar(CarteiraDado::class, $u->id, 'estado', ['layout' => ['mapa' => []], 'blocos' => [['id' => 'm', 'secao' => 'mapa', 'tipo' => 'mapa']]]);
        $this->gravar(CorpoDado::class, $u->id, 'mente.estado', ['layout' => [], 'blocos' => [['id' => 'm', 'secao' => 'mapa', 'tipo' => 'mapa']]]);
        $this->gravar(CorpoDado::class, $u->id, 'estado', ['layout' => [], 'blocos' => [['id' => 'x', 'secao' => 'livre', 'tipo' => 'texto', 'titulo' => 'mapa']]]);
        $antesCorpo = $this->estadoBruto(CorpoDado::class, $u->id);

        $m = require database_path('migrations/2026_11_09_000000_retira_abas_trabalho_e_mapa_mental.php');
        $m->up();

        $this->assertSame('livre', $this->estado(CarteiraDado::class, $u->id)['blocos'][0]['secao']);
        $this->assertSame('livre', $this->estado(CorpoDado::class, $u->id, 'mente.estado')['blocos'][0]['secao']);
        $this->assertSame($antesCorpo, $this->estadoBruto(CorpoDado::class, $u->id)); // nada a mudar: não regrava
    }

    /* ================================================================ áreas da conta */

    public function test_esconder_renomear_e_reordenar_areas(): void
    {
        $u = User::factory()->create();
        $this->actingAs($u)->putJson('/areas-config', [
            'ordem' => ['diverso', 'mente', 'corpo'], 'ocultas' => ['corpo'], 'nomes' => ['mente' => 'Estudos', 'carteira' => '  '],
        ])->assertOk();

        $l = AreasConta::lista($u->fresh());
        $this->assertSame(['diverso', 'mente', 'corpo', 'carteira', 'negocios'], array_keys($l));
        $this->assertTrue($l['corpo']['oculta']);
        $this->assertSame('Estudos', $l['mente']['nome']);
        $this->assertSame('Carteira', $l['carteira']['nome']);

        $painel = $this->actingAs($u->fresh())->get('/painel')->assertOk();
        $painel->assertSee('Estudos')->assertSee('Personalizar áreas');
        $this->assertStringNotContainsString('>Corpo</a>', $painel->getContent());
        // escondida continua abrindo (os dados não somem) e a página usa o nome novo
        $this->actingAs($u->fresh())->get('/areas/corpo')->assertOk();
        $this->actingAs($u->fresh())->get('/areas/mente')->assertOk()->assertSee('Estudos');
    }

    public function test_nao_deixa_esconder_todas(): void
    {
        $u = User::factory()->create();
        $this->actingAs($u)->putJson('/areas-config', ['ocultas' => ['corpo', 'mente', 'carteira', 'negocios', 'diverso']])->assertStatus(422);
    }

    public function test_criar_area_abre_a_pagina_e_aparece_no_menu(): void
    {
        $u = User::factory()->create();
        $r = $this->actingAs($u)->postJson('/areas-config/extras', ['nome' => 'Trabalho'])->assertOk();
        $id = $r->json('criada.id');
        $this->assertMatchesRegularExpression('/^x[a-z0-9]{8}$/', $id);

        $p = $this->actingAs($u->fresh())->get('/areas/extra/' . $id)->assertOk()->assertSee('Trabalho');
        $this->assertStringContainsString('"grupo":"' . $id . '"', $p->getContent());
        $this->actingAs($u->fresh())->get('/painel')->assertSee('/areas/extra/' . $id, false);
        // de outra conta não abre
        $this->actingAs(User::factory()->create())->get('/areas/extra/' . $id)->assertNotFound();
    }

    public function test_excluir_area_criada_leva_as_abas_para_o_diverso_ou_apaga(): void
    {
        $u = User::factory()->create();
        $a = AreasConta::criarExtra($u, 'Casa')['id'];
        $b = AreasConta::criarExtra($u->fresh(), 'Viagem')['id'];
        $this->gravar(DiversoDado::class, $u->id, 'estado', ['v' => 2,
            'abas' => [['id' => 'quadro', 'nome' => 'Geral', 'icone' => 'pin'], ['id' => 'ta', 'nome' => 'Cozinha', 'icone' => 'casa', 'grupo' => $a], ['id' => 'tb', 'nome' => 'Roteiro', 'icone' => 'viagem', 'grupo' => $b]],
            'layout' => ['ta' => ['c1' => ['x' => 0, 'y' => 0, 'w' => 300, 'h' => 200]], 'tb' => ['c2' => ['x' => 0, 'y' => 0, 'w' => 300, 'h' => 200]]],
            'blocos' => [['id' => 'c1', 'secao' => 'ta', 'tipo' => 'texto'], ['id' => 'c2', 'secao' => 'tb', 'tipo' => 'imagem']]]);
        $this->gravar(DiversoDado::class, $u->id, 'img.c2', '"x"');

        $this->actingAs($u->fresh())->deleteJson("/areas-config/extras/$a", ['destino' => 'diverso'])->assertOk();
        $e = $this->estado(DiversoDado::class, $u->id);
        $this->assertArrayNotHasKey('grupo', $e['abas'][1]);
        $this->assertSame('c1', $e['blocos'][0]['id']);

        $this->actingAs($u->fresh())->deleteJson("/areas-config/extras/$b", ['destino' => 'apagar'])->assertOk();
        $e = $this->estado(DiversoDado::class, $u->id);
        $this->assertSame(['quadro', 'ta'], array_column($e['abas'], 'id'));
        $this->assertSame(['c1'], array_column($e['blocos'], 'id'));
        $this->assertFalse(DiversoDado::where('user_id', $u->id)->where('chave', 'img.c2')->exists());
        $this->assertSame([], AreasConta::config($u->fresh())['extras']);
    }

    /* ================================================================ mover cartões */

    private function corpoComCartoes(User $u): void
    {
        $this->gravar(CorpoDado::class, $u->id, 'estado', ['mapaSemeado' => true, 'treinos' => [['id' => 't1', 'nome' => 'Pernas']], 'agua' => ['hist' => new \stdClass],
            'layout' => ['treinos' => ['treino-lista' => ['x' => 0, 'y' => 0, 'w' => 500, 'h' => 300], 'p1' => ['x' => 0, 'y' => 320, 'w' => 400, 'h' => 300, 'cor' => '#2dd4bf'], 'f1' => ['x' => 410, 'y' => 330, 'w' => 300, 'h' => 200]],
                'livre' => ['mapa-inicial' => ['x' => 0, 'y' => 0, 'w' => 1088, 'h' => 560], 'doc' => ['x' => 0, 'y' => 600, 'w' => 300, 'h' => 100]]],
            'blocos' => [
                ['id' => 'p1', 'secao' => 'treinos', 'tipo' => 'pasta', 'titulo' => 'Fichas'],
                ['id' => 'f1', 'secao' => 'treinos', 'tipo' => 'imagem', 'titulo' => 'Foto', 'pasta' => 'p1', 'links' => [['t' => 'tarefa', 'id' => 3]]],
                ['id' => 'mapa-inicial', 'secao' => 'livre', 'tipo' => 'mapa', 'titulo' => 'Mapa', 'dados' => ['nos' => []]],
                ['id' => 'pdf1', 'secao' => 'livre', 'tipo' => 'editorpdf', 'titulo' => 'Contrato', 'dados' => ['pdf' => ['v' => 2, 'fontes' => ['p' => ['id' => 'arq1', 'v' => '1']]]]],
            ]]);
        $this->gravar(CorpoDado::class, $u->id, 'img.f1', '"data:image/png;base64,FOTO"');
        $this->gravar(CorpoDado::class, $u->id, 'img.f1.camadas', '{"c":1}');
        $this->gravar(CorpoDado::class, $u->id, 'img.f10', '"outro bloco"'); // não pode ir junto (prefixo parecido)
        $this->gravar(CorpoDado::class, $u->id, 'img.mapa-inicial', '"m"');
    }

    public function test_mover_aba_do_corpo_para_aba_nova_no_diverso_leva_cartoes_layout_e_imagens(): void
    {
        $u = User::factory()->create();
        $this->corpoComCartoes($u);
        $this->gravar(DiversoDado::class, $u->id, 'estado', ['v' => 2, 'abas' => [['id' => 'quadro', 'nome' => 'Geral', 'icone' => 'pin']],
            'layout' => ['quadro' => []], 'blocos' => [['id' => 'mapa-inicial', 'secao' => 'quadro', 'tipo' => 'mapa']]]);

        $r = $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'corpo', 'aba' => 'treinos', 'para' => 'diverso'])->assertOk();
        $this->assertSame(2, $r->json('movidos'));
        $aba = $r->json('aba');

        $d = $this->estado(DiversoDado::class, $u->id);
        $this->assertSame(['id' => $aba, 'nome' => 'Treinos', 'icone' => 'pasta'], $d['abas'][1]);
        $movidos = array_values(array_filter($d['blocos'], fn ($b) => $b['secao'] === $aba));
        $this->assertSame(['p1', 'f1'], array_slice(array_column($movidos, 'id'), 0, 2));
        // os cartões fixos da aba (Semana, Novo treino, Meus treinos) vão soltos, um cartão ativo para cada, no lugar de origem
        $this->assertCount(5, $movidos);
        $this->assertSame(3, $r->json('copiados'));
        $this->assertSame(['Semana', 'Novo treino', 'Meus treinos'], array_column(array_slice($movidos, 2), 'titulo'));
        $this->assertSame(['vivo', ['pagina' => '/areas/corpo', 'sec' => 'treinos', 'bid' => 'semana', 'fixo' => true]], [$movidos[2]['tipo'], $movidos[2]['dados']]);
        $this->assertSame('p1', $movidos[1]['pasta']);   // continua dentro da pasta
        $this->assertSame([], $movidos[1]['links']);     // vínculos eram do Corpo
        $L = $d['layout'][$aba];
        $this->assertSame(['x' => 0, 'y' => 0, 'w' => 500, 'h' => 300, 'z' => 1], $L[$movidos[4]['id']]); // o lugar que a pessoa deu na origem
        $this->assertSame(['x' => 0, 'y' => 320, 'w' => 400, 'h' => 300, 'cor' => '#2dd4bf'], $L['p1']);
        $this->assertSame(330, $L['f1']['y']);
        $this->assertSame('"data:image/png;base64,FOTO"', DiversoDado::where('user_id', $u->id)->where('chave', 'img.f1')->value('valor'));
        $this->assertTrue(DiversoDado::where('user_id', $u->id)->where('chave', 'img.f1.camadas')->exists());

        $c = $this->estado(CorpoDado::class, $u->id);
        $this->assertSame(['mapa-inicial', 'pdf1'], array_column($c['blocos'], 'id'));
        $this->assertSame(['treino-lista'], array_keys($c['layout']['treinos'])); // o cartão fixo fica
        $this->assertSame('Pernas', $c['treinos'][0]['nome']);
        $this->assertFalse(CorpoDado::where('user_id', $u->id)->where('chave', 'like', 'img.f1.%')->exists());
        $this->assertFalse(CorpoDado::where('user_id', $u->id)->where('chave', 'img.f1')->exists());
        $this->assertTrue(CorpoDado::where('user_id', $u->id)->where('chave', 'img.f10')->exists());
        $this->assertStringContainsString('"hist":{}', $this->estadoBruto(CorpoDado::class, $u->id));
    }

    public function test_mover_cartao_com_id_repetido_ganha_id_novo_e_leva_a_imagem_e_o_pdf(): void
    {
        Storage::fake('local');
        $u = User::factory()->create();
        $this->corpoComCartoes($u);
        Storage::disk('local')->put("editorpdf/{$u->id}/corpo/arq1.pdf", '%PDF-1.4');
        $this->gravar(DiversoDado::class, $u->id, 'estado', ['v' => 2, 'abas' => [['id' => 'quadro', 'nome' => 'Geral', 'icone' => 'pin']],
            'layout' => ['quadro' => ['tarefa-form' => ['x' => 0, 'y' => 0, 'w' => 340, 'h' => 440]]], 'blocos' => [['id' => 'mapa-inicial', 'secao' => 'quadro', 'tipo' => 'mapa']]]);

        $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'corpo', 'aba' => 'livre', 'para' => 'diverso', 'para_aba' => 'quadro'])->assertOk()->assertJson(['movidos' => 2]);

        $d = $this->estado(DiversoDado::class, $u->id);
        $this->assertCount(3, $d['blocos']);
        $novo = $d['blocos'][1];
        $this->assertSame('mapa', $novo['tipo']);
        $this->assertNotSame('mapa-inicial', $novo['id']); // o Diverso já tinha um bloco com esse id
        $this->assertSame('"m"', DiversoDado::where('user_id', $u->id)->where('chave', 'img.' . $novo['id'])->value('valor'));
        // entra abaixo dos cartões de tarefas (cartão fixo do Diverso, 440 de altura)
        $this->assertSame(456, $d['layout']['quadro'][$novo['id']]['y']);
        $this->assertTrue(Storage::disk('local')->exists("editorpdf/{$u->id}/diverso/arq1.pdf"));
        $this->assertFalse(Storage::disk('local')->exists("editorpdf/{$u->id}/corpo/arq1.pdf"));
    }

    public function test_documento_da_mente_vai_junto_e_o_destino_passa_a_criar(): void
    {
        $u = User::factory()->create();
        $this->gravar(CorpoDado::class, $u->id, 'mente.estado', ['layout' => [], 'blocos' => [
            ['id' => 'd1', 'secao' => 'livre', 'tipo' => 'documento', 'titulo' => 'Resumo'],
            ['id' => 't1', 'secao' => 'livre', 'tipo' => 'texto', 'titulo' => 'Nota'],
        ]]);
        $r = $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'mente', 'aba' => 'livre', 'para' => 'carteira'])->assertOk();
        $this->assertSame(2, $r->json('movidos'));
        $this->assertSame([], $r->json('ficaram'));
        $this->assertSame([], $this->estado(CorpoDado::class, $u->id, 'mente.estado')['blocos']);
        $cart = $this->estado(CarteiraDado::class, $u->id);
        $this->assertSame(['d1', 't1'], array_column($cart['blocos'], 'id'));
        $this->assertSame(['documento'], $cart['tiposTrazidos']);
        $this->actingAs($u)->get('/areas/carteira')->assertOk()->assertSee('js/documento-cartao.js', false);
    }

    public function test_levar_a_mente_inteira_leva_os_documentos(): void
    {
        $u = User::factory()->create();
        $this->gravar(CorpoDado::class, $u->id, 'mente.estado', ['layout' => [], 'blocos' => [
            ['id' => 'd1', 'secao' => 'estudos', 'tipo' => 'documento', 'titulo' => 'Currículo', 'links' => [], 'dados' => ['secoes' => [['id' => 's', 't' => 'Nome', 'texto' => 'Ana']]]],
        ]]);
        $this->actingAs($u)->get('/areas/diverso')->assertOk(); // grava o Diverso no formato novo
        $r = $this->actingAs($u)->postJson('/areas-config/mover-tudo', ['de' => 'mente', 'para' => 'diverso'])->assertOk();
        $this->assertSame(1, $r->json('movidos'));
        $this->assertSame([], $r->json('ficaram'));
        $d = $this->estado(DiversoDado::class, $u->id);
        $doc = collect($d['blocos'])->firstWhere('tipo', 'documento');
        $this->assertSame('Ana', $doc['dados']['secoes'][0]['texto']);
        $this->assertSame(['documento'], $d['tiposTrazidos']);
    }

    public function test_cartao_que_o_destino_nao_mostra_fica_na_origem(): void
    {
        $u = User::factory()->create();
        $this->gravar(DiversoDado::class, $u->id, 'estado', ['v' => 2, 'abas' => [], 'layout' => [], 'blocos' => [
            ['id' => 'c1', 'secao' => 'quadro', 'tipo' => 'tipoquenaoexiste', 'titulo' => 'Antigo'],
        ]]);
        $r = $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'diverso', 'aba' => 'quadro', 'ids' => ['c1'], 'para' => 'carteira'])->assertOk();
        $this->assertSame(0, $r->json('movidos'));
        $this->assertSame('Antigo', $r->json('ficaram.0.titulo'));
    }

    /* ================================================================ tipos do Diverso que viajam */

    /** Diverso com um cartão de cada tipo exclusivo e os dados que ficam fora do bloco. */
    private function diversoComTiposProprios(User $u): void
    {
        $this->gravar(DiversoDado::class, $u->id, 'estado', ['v' => 2, 'abas' => [['id' => 'quadro', 'nome' => 'Geral', 'icone' => 'pin']],
            'layout' => ['quadro' => [
                'k1' => ['x' => 0, 'y' => 40, 'w' => 820, 'h' => 560],
                'c1' => ['x' => 0, 'y' => 620, 'w' => 640, 'h' => 260],
                't1' => ['x' => 660, 'y' => 620, 'w' => 720, 'h' => 560],
            ]],
            'blocos' => [
                ['id' => 'k1', 'secao' => 'quadro', 'tipo' => 'banco', 'titulo' => 'Loja.sql', 'links' => [], 'dados' => ['versao' => 'v1abc', 'visao' => 'diagrama', 'pos' => []]],
                ['id' => 'c1', 'secao' => 'quadro', 'tipo' => 'codigo', 'titulo' => 'Site', 'links' => [], 'dados' => ['modo' => 'ide', 'repos' => [], 'ide' => ['arquivos' => [['id' => 'a', 'caminho' => 'index.html', 'texto' => '<h1>Oi</h1>']]]]],
                ['id' => 't1', 'secao' => 'quadro', 'tipo' => 'tabletop', 'titulo' => 'Masmorra', 'links' => [], 'vivo' => ['codigo' => 'ABCD12', 'dono' => true],
                    'dados' => ['cols' => 16, 'rows' => 12, 'cel' => 40, 'pecas' => [['id' => 'p1', 'nome' => 'Herói', 'img' => 'im1']], 'desenho' => []]],
            ]]);
        $this->gravar(DiversoDado::class, $u->id, 'img.k1.banco', '"wfsql2:INDICE"');
        $this->gravar(DiversoDado::class, $u->id, 'sqlz.k1.v1abc.0', 'H4sIAAAAPEDACO0');
        $this->gravar(DiversoDado::class, $u->id, 'sqlz.k1.v1abc.1', 'H4sIAAAAPEDACO1');
        $this->gravar(DiversoDado::class, $u->id, 'img.t1.mapa', '"data:image/jpeg;base64,MAPA"');
        $this->gravar(DiversoDado::class, $u->id, 'img.t1.i.im1', '"data:image/jpeg;base64,PECA"');
    }

    public function test_banco_codigo_e_tabletop_do_diverso_vao_junto_com_os_dados_e_o_destino_passa_a_criar(): void
    {
        $u = User::factory()->create();
        $this->diversoComTiposProprios($u);

        $r = $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'diverso', 'aba' => 'quadro', 'para' => 'corpo'])->assertOk();
        $this->assertSame(3, $r->json('movidos'));
        $this->assertSame([], $r->json('ficaram'));

        $c = $this->estado(CorpoDado::class, $u->id);
        $this->assertSame(['k1', 'c1', 't1'], array_column($c['blocos'], 'id'));
        $this->assertSame(['banco', 'codigo', 'tabletop'], $c['tiposTrazidos']);
        $this->assertSame('livre', $c['blocos'][0]['secao']);
        // o projeto da IDE e a sala ao vivo do Tabletop estão no próprio bloco
        $this->assertSame('<h1>Oi</h1>', $c['blocos'][1]['dados']['ide']['arquivos'][0]['texto']);
        $this->assertSame(['codigo' => 'ABCD12', 'dono' => true], $c['blocos'][2]['vivo']);
        // as posições relativas continuam (o banco era o mais alto)
        $this->assertSame(0, $c['layout']['livre']['k1']['y']);
        $this->assertSame(580, $c['layout']['livre']['t1']['y']);

        // índice e linhas do banco, mapa e peças do tabletop: saem do Diverso e entram na tabela do Corpo
        foreach (['img.k1.banco', 'sqlz.k1.v1abc.0', 'sqlz.k1.v1abc.1', 'img.t1.mapa', 'img.t1.i.im1'] as $k) {
            $this->assertTrue(CorpoDado::where('user_id', $u->id)->where('chave', $k)->exists(), $k);
            $this->assertFalse(DiversoDado::where('user_id', $u->id)->where('chave', $k)->exists(), $k);
        }
        $this->assertSame('H4sIAAAAPEDACO1', CorpoDado::where('user_id', $u->id)->where('chave', 'sqlz.k1.v1abc.1')->value('valor'));
        $this->assertSame([], $this->estado(DiversoDado::class, $u->id)['blocos']);

        // a página do Corpo mostra os três (partials e scripts só quando o tipo está lá) e não leva as linhas do banco junto
        $this->actingAs($u)->get('/areas/corpo')->assertOk()
            ->assertSee('js/cartoes-diverso.js', false)
            ->assertSee('js/banco-sql.js', false)
            ->assertSee('js/tabletopVivo.js', false)
            ->assertSee('js/ide-motores.js', false)
            ->assertSee('x-data="WFIde(b)"', false)
            ->assertSee('bdMontar(b, $el)', false)
            ->assertSee('class="wf-tt"', false)
            ->assertDontSee('H4sIAAAAPEDACO0', false);
        // as linhas são lidas (e apagadas) pelo endereço do Corpo
        $this->actingAs($u)->getJson('/corpo/dados/sqlz.k1.v1abc.0')->assertOk()->assertJson(['valor' => 'H4sIAAAAPEDACO0']);
        $this->actingAs($u)->deleteJson('/corpo/dados/sqlz.k1')->assertOk();
        $this->assertFalse(CorpoDado::where('user_id', $u->id)->where('chave', 'like', 'sqlz.%')->exists());
        $this->assertTrue(CorpoDado::where('user_id', $u->id)->where('chave', 'img.k1.banco')->exists());
    }

    public function test_tipos_do_diverso_na_mente_e_na_carteira_com_id_repetido(): void
    {
        $u = User::factory()->create();
        $this->diversoComTiposProprios($u);
        // a Mente já tem um bloco "k1": o banco ganha id novo e as linhas vão com o id novo
        $this->gravar(CorpoDado::class, $u->id, 'mente.estado', ['layout' => [], 'blocos' => [['id' => 'k1', 'secao' => 'livre', 'tipo' => 'texto', 'titulo' => 'Nota']]]);

        $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'diverso', 'aba' => 'quadro', 'ids' => ['k1'], 'para' => 'mente'])->assertOk()->assertJson(['movidos' => 1]);
        $m = $this->estado(CorpoDado::class, $u->id, 'mente.estado');
        $novo = $m['blocos'][1]['id'];
        $this->assertNotSame('k1', $novo);
        $this->assertSame(['banco'], $m['tiposTrazidos']);
        $this->assertTrue(CorpoDado::where('user_id', $u->id)->where('chave', "mente.img.$novo.banco")->exists());
        $this->assertSame('H4sIAAAAPEDACO0', CorpoDado::where('user_id', $u->id)->where('chave', "mente.sqlz.$novo.v1abc.0")->value('valor'));
        $this->assertFalse(DiversoDado::where('user_id', $u->id)->where('chave', 'like', 'sqlz.%')->exists());
        $this->actingAs($u)->getJson("/mente/dados/sqlz.$novo.v1abc.1")->assertOk()->assertJson(['valor' => 'H4sIAAAAPEDACO1']);
        // só o que a Mente tem: banco sim, IDE e tabletop não
        $this->actingAs($u)->get('/areas/mente')->assertOk()
            ->assertSee('js/banco-sql.js', false)->assertDontSee('js/tabletopVivo.js', false)->assertDontSee('js/ide-motores.js', false)
            ->assertDontSee('H4sIAAAAPEDACO0', false);

        // o tabletop vai para a Carteira; os Negócios, que não receberam nada, não carregam nada
        $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'diverso', 'aba' => 'quadro', 'ids' => ['t1'], 'para' => 'carteira'])->assertOk()->assertJson(['movidos' => 1]);
        $this->assertSame(['tabletop'], $this->estado(CarteiraDado::class, $u->id)['tiposTrazidos']);
        $this->assertSame('"data:image/jpeg;base64,PECA"', CarteiraDado::where('user_id', $u->id)->where('chave', 'img.t1.i.im1')->value('valor'));
        $this->actingAs($u)->get('/areas/carteira')->assertOk()->assertSee('js/cartoes-diverso.js', false)->assertSee('class="wf-tt"', false);
        $this->actingAs($u)->get('/areas/negocios')->assertOk()->assertDontSee('js/cartoes-diverso.js', false);

        // e o banco volta para o Diverso sem perder nada
        $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'mente', 'aba' => 'livre', 'ids' => [$novo], 'para' => 'diverso', 'para_aba' => 'quadro'])->assertOk()->assertJson(['movidos' => 1]);
        $this->assertTrue(DiversoDado::where('user_id', $u->id)->where('chave', "sqlz.$novo.v1abc.0")->exists());
        $this->assertFalse(CorpoDado::where('user_id', $u->id)->where('chave', 'like', 'mente.sqlz.%')->exists());
        $this->assertSame(['c1', $novo], array_column($this->estado(DiversoDado::class, $u->id)['blocos'], 'id'));
    }

    public function test_linhas_do_banco_nas_outras_areas_so_em_base64(): void
    {
        $u = User::factory()->create();
        $this->actingAs($u)->putJson('/corpo/dados/sqlz.b1.v1.0', ['valor' => 'H4sIAAAA+/=='])->assertOk();
        $this->actingAs($u)->putJson('/corpo/dados/sqlz.b1.v1.1', ['valor' => 'INSERT INTO x VALUES (1);'])->assertStatus(422);
        $this->actingAs($u)->putJson('/negocios/dados/sqlz.b1.v1.0', ['valor' => 'H4sIAAAA'])->assertOk();
        $this->actingAs($u)->getJson('/negocios/dados/sqlz.b1.v1.0')->assertOk()->assertJson(['valor' => 'H4sIAAAA']);
        $this->actingAs($u)->getJson('/carteira/dados/sqlz.b1.v1.0')->assertNotFound();
        $this->actingAs($u)->getJson('/corpo/dados/estado')->assertMethodNotAllowed(); // só pedaços do banco são lidos por aqui
        $this->actingAs($u)->deleteJson('/negocios/dados/sqlz.b1')->assertOk();
        $this->assertFalse(\App\Models\NegocioDado::where('user_id', $u->id)->where('chave', 'like', 'sqlz.%')->exists());
        // nenhuma área recebeu tipos do Diverso: as páginas não carregam nada deles
        $this->actingAs($u)->get('/areas/corpo')->assertOk()->assertDontSee('js/cartoes-diverso.js', false)->assertDontSee('x-data="WFIde(b)"', false);
    }

    public function test_mover_so_alguns_cartoes_e_destino_invalido(): void
    {
        $u = User::factory()->create();
        $this->corpoComCartoes($u);
        // só a foto (a pasta fica): ela sai da pasta no destino
        $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'corpo', 'aba' => 'treinos', 'ids' => ['f1'], 'para' => 'mente', 'para_aba' => 'livros'])->assertOk()->assertJson(['movidos' => 1]);
        $m = $this->estado(CorpoDado::class, $u->id, 'mente.estado');
        $this->assertSame('livros', $m['blocos'][0]['secao']);
        $this->assertArrayNotHasKey('pasta', $m['blocos'][0]);
        $this->assertTrue(CorpoDado::where('user_id', $u->id)->where('chave', 'mente.img.f1')->exists());
        $this->assertSame(['p1', 'mapa-inicial', 'pdf1'], array_column($this->estado(CorpoDado::class, $u->id)['blocos'], 'id'));

        $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'corpo', 'aba' => 'treinos', 'para' => 'negocios', 'para_aba' => 'loja'])->assertStatus(422);
        $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'corpo', 'aba' => 'treinos', 'para' => 'xnaoexiste'])->assertStatus(422);
    }

    public function test_levar_todo_o_corpo_para_uma_area_criada_e_esconder(): void
    {
        $u = User::factory()->create();
        $this->corpoComCartoes($u);
        $x = AreasConta::criarExtra($u, 'Saúde')['id'];

        $r = $this->actingAs($u->fresh())->postJson('/areas-config/mover-tudo', ['de' => 'corpo', 'para' => $x, 'esconder' => true])->assertOk();
        $this->assertSame(4, $r->json('movidos'));
        $this->assertSame(2, $r->json('abas'));

        $d = $this->estado(DiversoDado::class, $u->id); // o Diverso nunca tinha sido aberto: começa no formato novo
        $this->assertSame(2, $d['v']);
        $this->assertSame(['Corpo · Treinos', 'Corpo · Quadro livre'], array_column($d['abas'], 'nome'));
        $this->assertSame([$x, $x], array_column($d['abas'], 'grupo'));
        $this->assertSame(3, $r->json('copiados')); // os 3 cartões fixos de Treinos foram como cartões ativos
        $this->assertCount(7, $d['blocos']);
        $this->assertSame([], $this->estado(CorpoDado::class, $u->id)['blocos']);
        $this->assertTrue(AreasConta::lista($u->fresh())['corpo']['oculta']);

        // a página da área criada mostra as abas novas; a do Diverso, não
        $this->actingAs($u->fresh())->get('/areas/extra/' . $x)->assertOk();
        $this->actingAs($u->fresh())->getJson('/areas-config/destinos')->assertOk()
            ->assertJsonFragment(['id' => $x, 'nome' => 'Saúde']);
    }

    /** Bug do mapa: levar o Corpo para o Diverso trazia só um quadro vazio. As abas com cartões fixos (Dietas, Água…) vêm com o conteúdo. */
    public function test_levar_corpo_traz_abas_dos_cartoes_fixos_com_o_conteudo(): void
    {
        $u = User::factory()->create();
        $this->gravar(CorpoDado::class, $u->id, 'estado', ['mapaSemeado' => true, 'layout' => [], 'blocos' => [],
            'exercicios' => [['id' => 'e1', 'nome' => 'Agachamento', 'series' => 4, 'reps' => 8, 'kg' => 60, 'hist' => [['d' => '2026-12-01', 'kg' => 60, 'reps' => 8]]]],
            'treinos' => [['id' => 't1', 'nome' => 'Pernas', 'dias' => ['seg', 'qui'], 'hora' => '07:00', 'nota' => '', 'itens' => ['e1']]],
            'dieta' => ['refeicoes' => [
                ['id' => 'cafe', 'nome' => 'Café da manhã', 'hora' => '07:30', 'nota' => 'sem açúcar', 'itens' => [['nome' => 'Ovo', 'g' => 100, 'kcal' => 143]]],
                ['id' => 'almoco', 'nome' => 'Almoço', 'hora' => '12:30', 'nota' => '', 'itens' => []],
            ]],
            'agua' => ['meta' => 3000, 'dia' => '2026-12-20', 'log' => [['ml' => 500]], 'hist' => ['2026-12-19' => 2500]],
            'cal' => ['metas' => ['kcal' => 2000, 'p' => 150, 'c' => 250, 'gd' => 70, 'fib' => 25], 'dia' => '2026-12-20', 'itens' => [], 'hist' => []],
            'metas' => [['texto' => 'Correr 5 km', 'feita' => false]],
        ]);
        $this->actingAs($u)->get('/areas/diverso')->assertOk();

        $r = $this->actingAs($u)->postJson('/areas-config/mover-tudo', ['de' => 'corpo', 'para' => 'diverso'])->assertOk();
        $this->assertSame(0, $r->json('movidos'));
        $this->assertSame(14, $r->json('copiados'));

        $d = $this->estado(DiversoDado::class, $u->id);
        $this->assertSame(['Corpo · Treinos', 'Corpo · Cargas', 'Corpo · Dietas', 'Corpo · Água', 'Corpo · Calorias', 'Corpo · Metas'], array_column($d['abas'], 'nome'));
        // nada de tabela: um cartão ativo para cada cartão fixo, com o tamanho dele
        $this->assertSame(['vivo'], array_values(array_unique(array_column($d['blocos'], 'tipo'))));
        $this->assertSame(['treinos', 'cargas', 'dietas', 'agua', 'calorias', 'metas'], array_values(array_unique(array_map(fn ($b) => $b['dados']['sec'], $d['blocos']))));
        foreach ($d['blocos'] as $b) $this->assertArrayHasKey($b['id'], $d['layout'][$b['secao']]); // todos têm lugar no quadro
        $this->assertSame(['x' => 0, 'y' => 0, 'w' => 1088, 'h' => 250, 'z' => 1], $d['layout'][$d['abas'][0]['id']][$d['blocos'][0]['id']]);

        // levar de novo não repete
        $this->actingAs($u)->postJson('/areas-config/mover-tudo', ['de' => 'corpo', 'para' => 'diverso'])->assertOk()->assertJson(['copiados' => 0, 'abas' => 0]);
        $this->assertCount(14, $this->estado(DiversoDado::class, $u->id)['blocos']);

        // o original continua no Corpo
        $this->assertSame('Pernas', $this->estado(CorpoDado::class, $u->id)['treinos'][0]['nome']);
        $this->actingAs($u->fresh())->get('/areas/diverso')->assertOk();
    }

    public function test_levar_uma_area_inteira_para_qualquer_outra(): void
    {
        $u = User::factory()->create();
        $this->corpoComCartoes($u);
        $this->gravar(CorpoDado::class, $u->id, 'mente.estado', ['layout' => [], 'livros' => [['id' => 'l1', 'titulo' => 'Duna']], 'blocos' => [['id' => 'n1', 'secao' => 'notas', 'tipo' => 'texto', 'titulo' => 'N']]]);
        $this->gravar(\App\Models\NegocioDado::class, $u->id, 'estado', ['layout' => [], 'blocos' => [], 'negocios' => [['id' => 'g1', 'nome' => 'Loja']], 'clientes' => [['id' => 'c1', 'nome' => 'Ana']]]);
        \App\Models\Tarefa::create(['user_id' => $u->id, 'area' => 'mente', 'titulo' => 'Ler']);
        $vivos = fn (array $e) => array_values(array_unique(array_map(fn ($b) => $b['dados']['pagina'] . '/' . $b['dados']['sec'], array_filter($e['blocos'], fn ($b) => $b['tipo'] === 'vivo'))));

        // Corpo → Mente: tudo no Quadro livre, uma aba embaixo da outra
        $this->actingAs($u)->postJson('/areas-config/mover-tudo', ['de' => 'corpo', 'para' => 'mente'])->assertOk()->assertJson(['movidos' => 4, 'copiados' => 3]);
        $m = $this->estado(CorpoDado::class, $u->id, 'mente.estado');
        $this->assertSame(['/areas/corpo/treinos'], $vivos($m));
        $this->assertSame(['livre'], array_values(array_unique(array_column(array_slice($m['blocos'], 1), 'secao'))));
        $this->assertSame('"data:image/png;base64,FOTO"', CorpoDado::where('user_id', $u->id)->where('chave', 'mente.img.f1')->value('valor'));

        // Mente → Corpo: os livros e as tarefas vão; o cartão ativo do Corpo não volta (os cartões de verdade estão lá)
        $this->actingAs($u)->postJson('/areas-config/mover-tudo', ['de' => 'mente', 'para' => 'corpo'])->assertOk()->assertJson(['movidos' => 5, 'copiados' => 5]);
        $this->assertSame(['/areas/mente/tarefas', '/areas/mente/livros'], $vivos($this->estado(CorpoDado::class, $u->id)));
        $this->assertSame([], $this->estado(CorpoDado::class, $u->id, 'mente.estado')['blocos']);

        // Negócios → Diverso e Diverso → Carteira
        $this->actingAs($u)->postJson('/areas-config/mover-tudo', ['de' => 'negocios', 'para' => 'diverso'])->assertOk()->assertJson(['copiados' => 8, 'abas' => 2]);
        $this->actingAs($u)->postJson('/areas-config/mover-tudo', ['de' => 'diverso', 'para' => 'carteira'])->assertOk()->assertJson(['movidos' => 8]);
        $this->assertSame(['/areas/negocios/negocios', '/areas/negocios/clientes'], $vivos($this->estado(CarteiraDado::class, $u->id)));

        foreach (['corpo', 'mente', 'carteira', 'negocios', 'diverso'] as $a) $this->actingAs($u->fresh())->get('/areas/' . $a)->assertOk();
    }

    /** As abas levadas de 20 a 23/12/2026 vieram em tabelas: ao abrir o Diverso, o cartão ativo entra no lugar delas. */
    public function test_copias_em_tabela_viram_o_cartao_ativo_ao_abrir_o_diverso(): void
    {
        Storage::fake('local');
        $u = User::factory()->create();
        $this->gravar(CorpoDado::class, $u->id, 'estado', ['layout' => [], 'blocos' => [],
            'treinos' => [['id' => 't1', 'nome' => 'Full Body', 'dias' => ['seg', 'ter'], 'itens' => []]],
            'agua' => ['meta' => 3000, 'hist' => ['2026-12-22' => 2500]]]);
        $id = fn (int $n) => 'fmjiq0a1b' . str_repeat((string) $n, 6);
        $this->gravar(DiversoDado::class, $u->id, 'estado', ['v' => 2,
            'abas' => [['id' => 'a1', 'nome' => 'Corpo · Treinos', 'icone' => 'pasta'], ['id' => 'a2', 'nome' => 'Corpo · Água', 'icone' => 'pasta']],
            'layout' => ['a1' => [$id(1) => ['x' => 0, 'y' => 0, 'w' => 1088, 'h' => 144, 'z' => 1], 'meu' => ['x' => 0, 'y' => 200, 'w' => 300, 'h' => 100]],
                'a2' => [$id(2) => ['x' => 0, 'y' => 0, 'w' => 420, 'h' => 144, 'z' => 1]]],
            'blocos' => [
                ['id' => $id(1), 'secao' => 'a1', 'tipo' => 'tabela', 'titulo' => 'Treinos', 'links' => [], 'dados' => ['cab' => ['Treino', 'Dias', 'Hora', 'Exercícios', 'Observação'], 'linhas' => [['Full Body', 'Seg, Ter', '', '', '']], 'cols' => [120]]],
                ['id' => 'meu', 'secao' => 'a1', 'tipo' => 'tabela', 'titulo' => 'Minha', 'dados' => ['cab' => ['Dia', 'Total (ml)'], 'linhas' => [['x', 'y']]]],
                ['id' => $id(2), 'secao' => 'a2', 'tipo' => 'tabela', 'titulo' => 'Água', 'links' => [], 'dados' => ['cab' => ['Dia', 'Total (ml)'], 'linhas' => [['anotei à mão', '1']]]],
            ]]);

        $this->actingAs($u)->get('/areas/diverso')->assertOk();
        $d = $this->estado(DiversoDado::class, $u->id);
        $por = fn (string $aba) => array_values(array_filter($d['blocos'], fn ($b) => $b['secao'] === $aba));

        $this->assertSame(['tabela', 'vivo', 'vivo', 'vivo'], array_column($por('a1'), 'tipo')); // a tabela da pessoa fica; a cópia igual à origem sai
        $vivo = $por('a1')[1];
        $this->assertSame(['pagina' => '/areas/corpo', 'sec' => 'treinos', 'bid' => 'semana', 'fixo' => true], $vivo['dados']);
        $this->assertSame(0, $d['layout']['a1'][$vivo['id']]['y']);
        $this->assertGreaterThanOrEqual($d['layout']['a1'][$vivo['id']]['h'], $d['layout']['a1']['meu']['y']); // nada fica por baixo
        $this->assertSame(['tabela', 'vivo', 'vivo', 'vivo'], array_column($por('a2'), 'tipo')); // a cópia editada fica
        $this->assertSame('anotei à mão', $por('a2')[0]['dados']['linhas'][0][0]);
        $this->assertCount(1, Storage::disk('local')->allFiles('areas-copias'));

        // abrir de novo não muda mais nada
        $antes = $this->estadoBruto(DiversoDado::class, $u->id);
        $this->actingAs($u)->get('/areas/diverso')->assertOk();
        $this->assertSame($antes, $this->estadoBruto(DiversoDado::class, $u->id));
    }

    /** De 23 a 28/12/2026 a aba levada vinha num cartão só: ao abrir, os cartões ficam soltos, no lugar em que apareciam. */
    public function test_aba_num_cartao_so_vira_cartoes_soltos_ao_abrir(): void
    {
        $u = User::factory()->create();
        $this->gravar(\App\Models\NegocioDado::class, $u->id, 'estado', ['blocos' => [], 'negocios' => [['id' => 'g1', 'nome' => 'Loja']],
            'layout' => ['negocios' => ['neg-caixa' => ['x' => 0, 'y' => 506, 'w' => 600, 'h' => 500, 'z' => 3, 'cor' => '#2dd4bf']]]]);
        $aba = fn (string $id, string $sec) => ['id' => $id, 'secao' => $sec, 'tipo' => 'vivo', 'titulo' => 'Negócios', 'links' => [], 'dados' => ['pagina' => '/areas/negocios', 'sec' => 'negocios', 'bid' => '_aba']];
        $lugar = ['x' => 40, 'y' => 100, 'w' => 1090, 'h' => 2048, 'z' => 1];
        $this->gravar(DiversoDado::class, $u->id, 'estado', ['v' => 2, 'abas' => [['id' => 'a1', 'nome' => 'Negócios', 'icone' => 'pasta']],
            'layout' => ['a1' => ['v1' => $lugar]], 'telas' => ['grande' => ['a1' => ['v1' => $lugar]]], 'blocos' => [$aba('v1', 'a1')]]);
        $this->gravar(\App\Models\CarteiraDado::class, $u->id, 'estado', ['layout' => ['livre' => ['v2' => $lugar]], 'blocos' => [$aba('v2', 'livre')]]);

        foreach (['diverso' => DiversoDado::class, 'carteira' => \App\Models\CarteiraDado::class] as $area => $classe) {
            $this->actingAs($u)->get('/areas/' . $area)->assertOk();
            $d = $this->estado($classe, $u->id);
            $por = array_column(array_map(fn ($b) => ['bid' => $b['dados']['bid']] + $b, $d['blocos']), null, 'bid');
            $this->assertSame(['neg-negocios', 'neg-resumo', 'neg-lanc', 'neg-caixa', 'neg-dash', 'neg-conexoes', 'neg-api'], array_keys($por));
            $sec = $area === 'diverso' ? 'a1' : 'livre';
            $this->assertCount(7, $d['layout'][$sec]); // o lugar do cartão antigo saiu
            $this->assertEquals(['x' => 40, 'y' => 606, 'w' => 600, 'h' => 500, 'z' => 3, 'cor' => '#2dd4bf'], $d['layout'][$sec][$por['neg-caixa']['id']]);
            if ($area === 'diverso') $this->assertSame($d['layout'], $d['telas']['grande']);

            $antes = $this->estadoBruto($classe, $u->id);
            $this->actingAs($u)->get('/areas/' . $area)->assertOk();
            $this->assertSame($antes, $this->estadoBruto($classe, $u->id));
        }
    }

    /** Não há limite de abas por área (até 24/12/2026 eram 20). */
    public function test_levar_aba_para_area_com_mais_de_20_abas(): void
    {
        $u = User::factory()->create();
        $this->corpoComCartoes($u);
        $abas = [['id' => 'quadro', 'nome' => 'Geral', 'icone' => 'pin']];
        for ($i = 1; $i < 70; $i++) $abas[] = ['id' => "a{$i}", 'nome' => "Aba {$i}", 'icone' => 'pasta'];
        $this->gravar(DiversoDado::class, $u->id, 'estado', ['v' => 2, 'abas' => $abas, 'layout' => ['quadro' => []], 'blocos' => []]);

        $this->actingAs($u)->postJson('/areas-config/mover', ['de' => 'corpo', 'aba' => 'treinos', 'para' => 'diverso'])->assertOk();
        $this->assertCount(71, $this->estado(DiversoDado::class, $u->id)['abas']);
    }

    public function test_destinos_e_mover_exigem_login(): void
    {
        $this->getJson('/areas-config/destinos')->assertUnauthorized();
        $this->postJson('/areas-config/mover', [])->assertUnauthorized();
    }
}
