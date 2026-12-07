<?php

namespace App\Plugins\Cobrancas;

use Illuminate\Support\Str;

/**
 * Pix "copia e cola" (BR Code estático do Banco Central) com valor e identificador.
 * O sistema não movimenta dinheiro: o código leva o pagador direto à chave do recebedor.
 */
class PixCobranca
{
    public const TIPOS = [
        'cpf' => 'CPF',
        'cnpj' => 'CNPJ',
        'email' => 'E-mail',
        'telefone' => 'Celular',
        'aleatoria' => 'Chave aleatória',
    ];

    /**
     * Deixa a chave no formato aceito pelo Pix (só dígitos no CPF/CNPJ, +55 no celular, minúsculas no resto).
     */
    public static function normalizarChave(string $tipo, string $chave): string
    {
        $chave = trim($chave);
        if ($tipo === 'cpf' || $tipo === 'cnpj') {
            return (string) preg_replace('/\D/', '', $chave);
        }
        if ($tipo === 'telefone') {
            $digitos = (string) preg_replace('/\D/', '', $chave);

            return '+'.(strlen($digitos) <= 11 ? '55'.$digitos : $digitos);
        }

        return mb_strtolower($chave);
    }

    /**
     * Mensagem de erro se a chave (já normalizada) não combina com o tipo; null se está certa.
     */
    public static function erroChave(string $tipo, string $chave): ?string
    {
        return match ($tipo) {
            'cpf' => Documento::cpfValido($chave) ? null : 'CPF inválido.',
            'cnpj' => Documento::cnpjValido($chave) ? null : 'CNPJ inválido.',
            'email' => filter_var($chave, FILTER_VALIDATE_EMAIL) && strlen($chave) <= 77 ? null : 'E-mail inválido.',
            'telefone' => preg_match('/^\+55\d{10,11}$/', $chave) ? null : 'Celular inválido. Use DDD + número.',
            'aleatoria' => preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $chave)
                ? null : 'A chave aleatória tem o formato 00000000-0000-0000-0000-000000000000.',
            default => 'Tipo de chave inválido.',
        };
    }

    public static function novoTxid(string $prefixo = 'CR'): string
    {
        return $prefixo.strtoupper(Str::random(18));
    }

    /**
     * Código "Pix copia e cola" com valor fixo; é o mesmo texto que vira o QR Code.
     *
     * @param  array{chave: string, nome: string, cidade?: ?string}  $recebedor
     */
    public static function copiaECola(int $centavos, string $txid, array $recebedor): string
    {
        $conta = self::campo('00', 'br.gov.bcb.pix').self::campo('01', $recebedor['chave']);
        $txid = substr((string) preg_replace('/[^A-Za-z0-9]/', '', $txid), 0, 25);
        $nome = self::nome($recebedor['nome'], 25);
        $cidade = self::texto((string) ($recebedor['cidade'] ?? ''), 15);

        $payload = self::campo('00', '01')
            .self::campo('26', $conta)
            .self::campo('52', '0000')
            .self::campo('53', '986')
            .self::campo('54', intdiv($centavos, 100).'.'.str_pad((string) ($centavos % 100), 2, '0', STR_PAD_LEFT))
            .self::campo('58', 'BR')
            .self::campo('59', $nome !== '' ? $nome : 'RECEBEDOR')
            .self::campo('60', $cidade !== '' ? $cidade : 'BRASIL')
            .self::campo('62', self::campo('05', $txid !== '' ? $txid : '***'))
            .'6304';

        return $payload.self::crc16($payload);
    }

    /**
     * Confere se um BR Code termina com o CRC16 correto.
     */
    public static function crcConfere(string $codigo): bool
    {
        return strlen($codigo) > 8
            && substr($codigo, -8, 4) === '6304'
            && self::crc16(substr($codigo, 0, -4)) === substr($codigo, -4);
    }

    /**
     * CRC16-CCITT (polinômio 0x1021, início 0xFFFF), exigido no fim do BR Code.
     */
    public static function crc16(string $texto): string
    {
        $crc = 0xFFFF;
        for ($i = 0, $n = strlen($texto); $i < $n; $i++) {
            $crc ^= ord($texto[$i]) << 8;
            for ($bit = 0; $bit < 8; $bit++) {
                $crc = ($crc & 0x8000) ? (($crc << 1) ^ 0x1021) : ($crc << 1);
                $crc &= 0xFFFF;
            }
        }

        return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
    }

    private static function campo(string $id, string $valor): string
    {
        return $id.str_pad((string) strlen($valor), 2, '0', STR_PAD_LEFT).$valor;
    }

    /**
     * Nome do recebedor dentro do limite: abrevia os sobrenomes do meio (da direita para a esquerda)
     * antes de cortar, para "JOAO VICTOR BARRETO PIMENTEL" virar "JOAO VICTOR B PIMENTEL".
     */
    public static function nome(string $nome, int $maximo): string
    {
        $palavras = preg_split('/\s+/', self::texto($nome, 200), -1, PREG_SPLIT_NO_EMPTY);
        for ($i = count($palavras) - 2; $i >= 1 && strlen(implode(' ', $palavras)) > $maximo; $i--) {
            $palavras[$i] = $palavras[$i][0];
        }

        return trim(substr(implode(' ', $palavras), 0, $maximo));
    }

    /**
     * Nome e cidade vão sem acento, em maiúsculas e cortados no tamanho que o padrão permite.
     */
    private static function texto(string $texto, int $maximo): string
    {
        $texto = strtoupper(Str::ascii($texto));
        $texto = trim((string) preg_replace('/[^A-Z0-9 ]/', '', $texto));

        return trim(substr($texto, 0, $maximo));
    }
}
