<?php

namespace App\Console\Commands;

use App\Plugins\Cobrancas\GeradorDeCobrancas;
use App\Plugins\Cobrancas\ReguaDeLembretes;
use Illuminate\Console\Command;

/** Plugin Cobranças: gera as cobranças do período das assinaturas e envia os lembretes por e-mail (agendado todo dia). */
class PluginCobrancasDiario extends Command
{
    protected $signature = 'plugins:cobrancas-diario';

    protected $description = 'Gera as cobranças das assinaturas e envia os lembretes por e-mail (plugin Cobranças)';

    public function handle(GeradorDeCobrancas $gerador, ReguaDeLembretes $regua): int
    {
        if (! \Illuminate\Support\Facades\Schema::hasTable('cb_empresas')) {
            return self::SUCCESS;
        }
        $this->info('Cobranças geradas: ' . $gerador->gerarParaTodas());
        $this->info('Lembretes por e-mail: ' . $regua->enviarEmails());

        return self::SUCCESS;
    }
}
