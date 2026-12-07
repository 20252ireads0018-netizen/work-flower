<?php

namespace App\Plugins\Agenda;

/**
 * Empresa "da vez". É o ponto central do isolamento entre empresas:
 * todo modelo com o trait DaEmpresa só enxerga (e só grava) linhas da empresa definida aqui.
 *
 *   livre   -> sem filtro (linha de comando, seeders, painel do administrador do sistema)
 *   fechado -> nenhuma linha é visível (requisição web sem empresa: visitante, administrador)
 *   id      -> só as linhas daquela empresa
 *
 * O middleware DefinirEmpresa fecha o contexto no começo de toda requisição web
 * e define a empresa a partir do usuário logado ou do endereço público (/e/{slug}).
 */
class Contexto
{
    private static ?int $id = null;

    private static bool $livre = true;

    public static function definir(int $empresaId): void
    {
        self::$id = $empresaId;
        self::$livre = false;
    }

    public static function fechar(): void
    {
        self::$id = null;
        self::$livre = false;
    }

    public static function liberar(): void
    {
        self::$id = null;
        self::$livre = true;
    }

    public static function id(): ?int
    {
        return self::$id;
    }

    public static function livre(): bool
    {
        return self::$livre;
    }

    /** Roda $fn sem filtro de empresa (uso restrito: painel do administrador do sistema). */
    public static function semFiltro(callable $fn): mixed
    {
        [$id, $livre] = [self::$id, self::$livre];
        self::liberar();
        try {
            return $fn();
        } finally {
            self::$id = $id;
            self::$livre = $livre;
        }
    }
}
