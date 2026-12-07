<?php

namespace App\Plugins\Cobrancas;

use App\Plugins\Cobrancas\Mail\LembreteDeCobranca;
use App\Plugins\Cobrancas\Models\Cobranca;
use App\Plugins\Cobrancas\Models\Empresa;
use App\Plugins\Cobrancas\Models\Lembrete;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Régua de lembretes: antes do vencimento, no dia e depois.
 * WhatsApp é sempre manual (link wa.me); e-mail sai sozinho quando o envio está configurado.
 */
class ReguaDeLembretes
{
    public static function emailConfigurado(): bool
    {
        return ! in_array(config('mail.default'), ['log', 'array', null], true);
    }

    /**
     * Cobranças da empresa em uso que pedem lembrete hoje, com o tipo e o que já foi enviado.
     *
     * @return Collection<int, array{cobranca: Cobranca, tipo: string, canais: list<string>}>
     */
    public function pendentesDeHoje(Empresa $empresa): Collection
    {
        return Cobranca::query()->abertas()
            ->whereDate('vencimento', '<=', today()->addDays((int) $empresa->lembrete_dias_antes))
            ->with(['cliente', 'lembretes', 'empresa'])
            ->orderBy('vencimento')
            ->get()
            ->map(function (Cobranca $cobranca) use ($empresa): ?array {
                $tipo = $cobranca->lembreteDeHoje($empresa);
                if ($tipo === null) {
                    return null;
                }

                return [
                    'cobranca' => $cobranca,
                    'tipo' => $tipo,
                    'canais' => $cobranca->lembretes->where('tipo', $tipo)->pluck('canal')->all(),
                ];
            })
            ->filter()
            ->values();
    }

    /**
     * Envia por e-mail os lembretes do dia de todas as empresas. Devolve quantos saíram.
     */
    public function enviarEmails(): int
    {
        if (! self::emailConfigurado()) {
            return 0;
        }
        $enviados = 0;
        foreach (Empresa::query()->where('bloqueada', false)->cursor() as $empresa) {
            if (! $empresa->podeOperar() || $empresa->demo) {
                continue;
            }
            $enviados += Tenant::como($empresa, function () use ($empresa): int {
                $enviados = 0;
                foreach ($this->pendentesDeHoje($empresa) as $item) {
                    $cobranca = $item['cobranca'];
                    if (in_array('email', $item['canais'], true) || blank($cobranca->cliente->email)) {
                        continue;
                    }
                    try {
                        Mail::to($cobranca->cliente->email)->send(new LembreteDeCobranca($cobranca, $item['tipo']));
                        Lembrete::firstOrCreate(['cobranca_id' => $cobranca->id, 'tipo' => $item['tipo'], 'canal' => 'email']);
                        $enviados++;
                    } catch (Throwable $erro) {
                        report($erro);
                    }
                }

                return $enviados;
            });
        }

        return $enviados;
    }
}
