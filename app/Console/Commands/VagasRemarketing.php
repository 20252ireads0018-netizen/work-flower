<?php

namespace App\Console\Commands;

use App\Mail\JoblinksLembrete;
use App\Models\Candidatura;
use App\Support\Agendador;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

/** Joblinks: chama para o WhatsApp quem se cadastrou em /vagas, autorizou e-mails e não comprou. */
class VagasRemarketing extends Command
{
    public const INTERVALO_DIAS = 4;
    public const LIMITE = 3;

    protected $signature = 'vagas:remarketing';
    protected $description = 'Envia até 3 e-mails, um a cada 4 dias, para quem se cadastrou no Joblinks e não comprou.';

    public function handle(): int
    {
        Agendador::marcar('vagas:remarketing');
        $corte = now()->subDays(self::INTERVALO_DIAS);
        $enviados = 0;

        Candidatura::where('origem', 'joblinks')
            ->whereNotNull('avisos_aceito_em')->whereNull('avisos_sair_em')
            ->where('avisos_enviados', '<', self::LIMITE)
            ->where('created_at', '<=', $corte)
            ->where(fn ($q) => $q->whereNull('avisos_ultimo_em')->orWhere('avisos_ultimo_em', '<=', $corte))
            ->chunkById(100, function ($lote) use (&$enviados) {
                foreach ($lote as $c) {
                    if ($this->naoEnviar($c)) continue;
                    try {
                        Mail::to($c->email)->send(new JoblinksLembrete($c, $c->avisos_enviados + 1));
                        $c->forceFill(['avisos_enviados' => $c->avisos_enviados + 1, 'avisos_ultimo_em' => now()])->save();
                        $enviados++;
                    } catch (\Throwable $e) {
                        Log::warning('vagas:remarketing falhou para o cadastro ' . $c->id . ': ' . $e->getMessage()); // tenta na próxima hora
                    }
                }
            });

        $this->info("E-mails de remarketing enviados: {$enviados}");

        return self::SUCCESS;
    }

    /** Quem comprou, saiu da lista ou se cadastrou de novo com o mesmo e-mail não recebe por este cadastro. */
    private function naoEnviar(Candidatura $c): bool
    {
        return Candidatura::where('origem', 'joblinks')->where('email', $c->email)
            ->where(fn ($q) => $q->whereIn('curso_status', ['informado', 'confirmado'])
                ->orWhereNotNull('avisos_sair_em')
                ->orWhere(fn ($r) => $r->whereNotNull('avisos_aceito_em')->where('id', '<', $c->id)))
            ->exists();
    }
}
