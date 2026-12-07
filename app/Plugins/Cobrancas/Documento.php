<?php

namespace App\Plugins\Cobrancas;

class Documento
{
    public static function cpfValido(string $cpf): bool
    {
        if (! preg_match('/^\d{11}$/', $cpf) || preg_match('/^(\d)\1{10}$/', $cpf)) {
            return false;
        }
        for ($posicao = 9; $posicao < 11; $posicao++) {
            $soma = 0;
            for ($i = 0; $i < $posicao; $i++) {
                $soma += (int) $cpf[$i] * (($posicao + 1) - $i);
            }
            $digito = ((10 * $soma) % 11) % 10;
            if ((int) $cpf[$posicao] !== $digito) {
                return false;
            }
        }

        return true;
    }

    public static function cnpjValido(string $cnpj): bool
    {
        if (! preg_match('/^\d{14}$/', $cnpj) || preg_match('/^(\d)\1{13}$/', $cnpj)) {
            return false;
        }
        foreach ([12, 13] as $posicao) {
            $soma = 0;
            $peso = $posicao - 7;
            for ($i = 0; $i < $posicao; $i++) {
                $soma += (int) $cnpj[$i] * $peso;
                $peso = $peso === 2 ? 9 : $peso - 1;
            }
            $resto = $soma % 11;
            $digito = $resto < 2 ? 0 : 11 - $resto;
            if ((int) $cnpj[$posicao] !== $digito) {
                return false;
            }
        }

        return true;
    }

    /**
     * Telefone só com dígitos e DDI 55, pronto para o link wa.me. Null se não parece um telefone.
     */
    public static function whatsapp(?string $telefone): ?string
    {
        $digitos = (string) preg_replace('/\D/', '', (string) $telefone);
        if (strlen($digitos) === 10 || strlen($digitos) === 11) {
            return '55'.$digitos;
        }

        return strlen($digitos) >= 12 && strlen($digitos) <= 13 ? $digitos : null;
    }
}
