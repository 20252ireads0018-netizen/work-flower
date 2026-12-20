<?php

namespace Tests\Feature;

use App\Support\Esquema;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EsquemaTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Esquema::esquecer();
        Esquema::$nosTestes = false;
        parent::tearDown();
    }

    public function test_guarda_so_o_sim_e_esquece_ao_publicar(): void
    {
        Esquema::$nosTestes = true;
        Esquema::esquecer();

        $this->assertTrue(Esquema::temTabela('users'));
        $this->assertTrue(Esquema::temColuna('users', 'email'));
        $this->assertFalse(Esquema::temTabela('nao_existe'));
        $guardado = include Esquema::arquivo();
        $this->assertSame(['t:users' => true, 'c:users.email' => true], $guardado);

        Esquema::esquecer();
        $this->assertFileDoesNotExist(Esquema::arquivo());
    }
}
