<?php

namespace App\Support;

/**
 * Pedidos que o servidor faz para endereços escolhidos pela pessoa (Navegador "conferir", bucket S3 próprio):
 * só para IPs públicos, e com o IP conferido "pregado" na conexão (CURLOPT_RESOLVE). Sem isso, um domínio podia
 * responder um IP público na conferência e 127.0.0.1 / 169.254.169.254 / a rede da hospedagem na hora do pedido
 * (DNS rebinding), ou um redirecionamento podia levar o pedido para a rede interna (SSRF).
 */
class Rede
{
    /** IP público do host (o primeiro que resolver), ou null se for interno, reservado ou não resolver. */
    public static function ipPublico(string $host): ?string
    {
        $host = strtolower(trim($host, "[] \t\n\r\0\x0B."));
        if ($host === '' || $host === 'localhost' || preg_match('~\.(localhost|local|internal|lan|home|intranet)$~', $host)) return null;

        if (filter_var($host, FILTER_VALIDATE_IP)) {
            $ips = [$host];
        } else {
            $ips = gethostbynamel($host) ?: [];
            foreach ((@dns_get_record($host, DNS_AAAA) ?: []) as $r) if (! empty($r['ipv6'])) $ips[] = $r['ipv6'];
        }
        if (! $ips) return null;
        foreach ($ips as $ip) {
            // qualquer IP interno na lista recusa o host todo (não dá para escolher qual o cURL vai usar)
            if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return null;
            if (str_starts_with($ip, '100.64.') || preg_match('~^(0\.|::ffff:)~i', $ip)) return null; // CGNAT e IPv4 mapeado
        }

        return $ips[0];
    }

    /**
     * Opções do Guzzle (Http::withOptions) para pedir $url só se o host for público, com o IP pregado e sem seguir
     * redirecionamentos. null = endereço recusado.
     */
    public static function opcoesSeguras(string $url): ?array
    {
        $p = parse_url($url);
        $esquema = strtolower($p['scheme'] ?? '');
        if (! in_array($esquema, ['http', 'https'], true) || empty($p['host'])) return null;
        $ip = self::ipPublico($p['host']);
        if ($ip === null) return null;
        $porta = (int) ($p['port'] ?? ($esquema === 'https' ? 443 : 80));
        $host = trim($p['host'], '[]');

        return [
            'allow_redirects' => false,
            'curl' => [CURLOPT_RESOLVE => [$host . ':' . $porta . ':' . (str_contains($ip, ':') ? '[' . $ip . ']' : $ip)]],
        ];
    }
}
