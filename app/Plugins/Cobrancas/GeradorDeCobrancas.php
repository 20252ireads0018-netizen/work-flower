<?php

namespace App\Plugins\Cobrancas;

use App\Plugins\Cobrancas\Models\Assinatura;
use App\Plugins\Cobrancas\Models\Cobranca;
use App\Plugins\Cobrancas\Models\Empresa;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Gera as cobranças das assinaturas ativas. Pode rodar quantas vezes for preciso:
 * cada parcela é identificada por (assinatura, competência) e o banco recusa a repetição.
 */
class GeradorDeCobrancas
{
    /**
     * Gera para todas as empresas em condição de operar. Devolve quantas cobranças nasceram.
     */
    public function gerarParaTodas(): int
    {
        $total = 0;
        foreach (Empresa::query()->where('bloqueada', false)->cursor() as $empresa) {
            if ($empresa->podeOperar()) {
                $total += $this->gerarParaEmpresa($empresa);
            }
        }

        return $total;
    }

    public function gerarParaEmpresa(Empresa $empresa): int
    {
        return Tenant::como($empresa, function () use ($empresa): int {
            $limite = today()->addDays((int) $empresa->gerar_dias_antes);
            $criadas = 0;
            $assinaturas = Assinatura::query()->where('status', 'ativa')
                ->whereHas('cliente', fn ($cliente) => $cliente->where('ativo', true))
                ->get();
            foreach ($assinaturas as $assinatura) {
                $criadas += $this->gerarParaAssinatura($assinatura, $limite);
            }

            return $criadas;
        });
    }

    public function gerarParaAssinatura(Assinatura $assinatura, Carbon $limite): int
    {
        $existentes = Cobranca::query()->where('assinatura_id', $assinatura->id)->pluck('competencia')->flip();
        $criadas = 0;

        foreach ($assinatura->vencimentosAte($limite) as $vencimento) {
            $competencia = $vencimento->format('Y-m');
            if ($existentes->has($competencia)) {
                continue;
            }
            try {
                DB::transaction(function () use ($assinatura, $vencimento, $competencia): void {
                    $this->aplicarReajuste($assinatura, $vencimento);
                    Cobranca::create([
                        'cliente_id' => $assinatura->cliente_id,
                        'assinatura_id' => $assinatura->id,
                        'descricao' => $assinatura->descricao.' — '.$vencimento->format('m/Y'),
                        'competencia' => $competencia,
                        'valor_centavos' => $assinatura->valor_centavos,
                        'vencimento' => $vencimento,
                    ]);
                });
                $criadas++;
            } catch (UniqueConstraintViolationException) {
                $assinatura->refresh();
            }
        }

        return $criadas;
    }

    /**
     * Reajuste anual: quando a parcela alcança a data marcada, o valor da assinatura sobe e a data avança um ano.
     */
    private function aplicarReajuste(Assinatura $assinatura, Carbon $vencimento): void
    {
        while ($assinatura->reajuste_bp > 0 && $assinatura->proximo_reajuste && $vencimento->gte($assinatura->proximo_reajuste)) {
            $assinatura->valor_centavos += Dinheiro::porcentagem($assinatura->valor_centavos, $assinatura->reajuste_bp);
            $assinatura->proximo_reajuste = $assinatura->proximo_reajuste->copy()->addYear();
            $assinatura->save();
        }
    }
}
