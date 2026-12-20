<?php

namespace Tests\Unit;

use App\Support\Rede;
use PHPUnit\Framework\TestCase;

/** Teste de segurança simulado (dez/2026): endereços internos não passam no Navegador nem no bucket S3 próprio. */
class RedeTest extends TestCase
{
    public function test_recusa_enderecos_internos_e_reservados(): void
    {
        foreach (['127.0.0.1', 'localhost', '10.0.0.5', '192.168.1.1', '172.16.0.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '[::1]', 'fd00::1', 'cpanel.internal', 'nas.local', ''] as $h) {
            $this->assertNull(Rede::ipPublico($h), $h);
        }
        $this->assertSame('8.8.8.8', Rede::ipPublico('8.8.8.8'));
    }

    public function test_opcoes_pregam_o_ip_e_nao_seguem_redirecionamento(): void
    {
        $this->assertNull(Rede::opcoesSeguras('http://127.0.0.1:2083/'));
        $this->assertNull(Rede::opcoesSeguras('file:///etc/passwd'));
        $this->assertNull(Rede::opcoesSeguras('gopher://8.8.8.8/'));
        $op = Rede::opcoesSeguras('https://8.8.8.8/x');
        $this->assertFalse($op['allow_redirects']);
        $this->assertSame(['8.8.8.8:443:8.8.8.8'], $op['curl'][CURLOPT_RESOLVE]);
    }
}
