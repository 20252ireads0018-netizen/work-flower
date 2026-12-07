<?php

namespace App\Plugins\Cobrancas;

use App\Plugins\Cobrancas\Models\Empresa;

/**
 * Empresa em uso na requisição. É o ponto central do isolamento:
 * todo modelo com o trait PertenceAEmpresa só enxerga e só grava dados desta empresa.
 */
class Tenant
{
    private static ?int $empresaId = null;

    private static ?Empresa $empresa = null;

    public static function definir(?Empresa $empresa): void
    {
        self::$empresa = $empresa;
        self::$empresaId = $empresa?->id;
    }

    public static function limpar(): void
    {
        self::definir(null);
    }

    public static function id(): ?int
    {
        return self::$empresaId;
    }

    public static function empresa(): ?Empresa
    {
        return self::$empresa;
    }

    /**
     * Executa algo no contexto de uma empresa (usado pelos comandos agendados) e restaura o anterior.
     *
     * @template T
     *
     * @param  callable(): T  $acao
     * @return T
     */
    public static function como(Empresa $empresa, callable $acao): mixed
    {
        $anterior = self::$empresa;
        self::definir($empresa);
        try {
            return $acao();
        } finally {
            self::definir($anterior);
        }
    }
}
