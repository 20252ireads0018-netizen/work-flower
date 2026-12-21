<?php

namespace App\Support;

use Illuminate\Support\Facades\Route;

/**
 * Anúncios da Adsterra (config services.adsterra, variáveis ADSTERRA_* do .env; vazio = nada aparece).
 * Banner (computador e, opcional, celular) e Native Banner, no fim da página, para visitantes e planos com anúncios.
 * Só carregam depois de "Aceitar todos" no aviso de cookies (partials/cookies, cookie wf_cookies=tudo).
 * Nunca aparecem em login, cadastro, Pix, pagamento e admin.
 */
class Adsterra
{
    private const SEM_ANUNCIO = ['login', 'register', 'registro', 'password.*', 'admin.*', 'pix.*', '*.pix', '*.pix.*', 'planos.pagar*', 'assinatura.*', 'anuncios.*'];

    public static function liberado(): bool
    {
        if (Planos::semAnuncios(auth()->user())) {
            return false;
        }

        return ! Route::currentRouteNamed(...self::SEM_ANUNCIO) && ! request()->is('admin', 'admin/*');
    }

    public static function ativo(): bool
    {
        return self::liberado() && (self::banners() !== [] || self::native() !== null);
    }

    /** @return list<array{src: string, chave: string, largura: int, altura: int, onde: string}> */
    public static function banners(): array
    {
        $c = (array) config('services.adsterra', []);
        $lista = [];
        foreach (['computador' => ['banner', 'banner_tamanho'], 'movel' => ['banner_movel', 'banner_movel_tamanho']] as $onde => [$k, $t]) {
            $p = self::analisar((string) ($c[$k] ?? ''), (string) ($c['host'] ?? ''));
            if (! $p || ! preg_match('/^(\d{2,4})x(\d{2,4})$/', (string) ($c[$t] ?? ''), $m)) {
                continue;
            }
            $lista[] = $p + ['largura' => (int) $m[1], 'altura' => (int) $m[2], 'onde' => $onde];
        }

        return $lista;
    }

    /** @return array{src: string, chave: string}|null */
    public static function native(): ?array
    {
        $c = (array) config('services.adsterra', []);

        return self::analisar((string) ($c['native'] ?? ''), (string) ($c['host'] ?? ''));
    }

    /**
     * Aceita o endereço do script copiado da Adsterra (`//host/CHAVE/invoke.js` ou `https://host/22/CHAVE`)
     * ou a chave pura com o host à parte. Só passa domínio válido e chave hexadecimal de 32 caracteres.
     *
     * @return array{src: string, chave: string}|null
     */
    private static function analisar(string $valor, string $host): ?array
    {
        $valor = trim($valor, " \t\n\r\0\x0B\"'");
        if (preg_match('#^(?:https?:)?//((?:[a-z0-9-]+\.)+[a-z]{2,})(/[a-z0-9/_.-]*)$#i', $valor, $m)) {
            if (str_contains($m[2], '..') || ! preg_match('#(?:^|/)([a-f0-9]{32})(?:/|$)#i', $m[2], $k)) {
                return null;
            }

            return ['src' => 'https://'.strtolower($m[1]).$m[2], 'chave' => strtolower($k[1])];
        }
        $host = strtolower(trim($host));
        if (! preg_match('/^[a-f0-9]{32}$/i', $valor) || ! preg_match('/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/', $host)) {
            return null;
        }
        $chave = strtolower($valor);

        return ['src' => "https://$host/$chave/invoke.js", 'chave' => $chave];
    }
}
