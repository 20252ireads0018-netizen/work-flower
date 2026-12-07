<?php

namespace Tests\Feature;

use Tests\TestCase;

class I18nTest extends TestCase
{
    public function test_dicionarios_validos_e_seletor_no_layout(): void
    {
        foreach (['en', 'es', 'fr', 'de'] as $l) {
            $d = json_decode(file_get_contents(public_path("i18n/$l.json")), true);
            $this->assertIsArray($d);
            $this->assertGreaterThan(200, count($d));
            $this->assertArrayHasKey('Entrar', $d);
        }
        $this->get('/login')->assertOk()->assertSee('js/i18n.js', false)->assertSee('data-wf-idioma', false);
    }
}
