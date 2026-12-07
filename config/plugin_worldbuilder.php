<?php

/*
 * Planos do Worldbuilder. Pagamento por Pix direto na chave da administração (config/pix.php),
 * confirmado à mão em /admin/pagamentos.
 */
return [
    // Limites de cada nível. "dimensao" = lado do mapa em unidades (o padrão antigo era 200).
    'limites' => [
        'gratis' => ['mundos' => 2, 'dimensao' => 200],
        'pago' => ['mundos' => 100, 'dimensao' => 1000],
    ],

    // Tamanho livre (número par, em unidades): menor e maior possíveis
    'dimensao_min' => 100,
    'dimensao_max' => 1000,

    // Tamanhos de mapa que o editor oferece
    'dimensoes' => [
        160 => 'Pequeno',
        200 => 'Médio',
        300 => 'Grande',
        400 => 'Vasto',
        600 => 'Continente',
        1000 => 'Mundo inteiro',
    ],

    // Google AdSense (anúncios automáticos) para quem está no plano grátis. O ID de publicador é público
    // (vai no HTML); o .env pode trocar ou desligar com ADSENSE_CLIENTE=off.
    'adsense_cliente' => env('ADSENSE_CLIENTE') === 'off' ? '' : (env('ADSENSE_CLIENTE') ?: 'ca-pub-4781960143966285'),

    // Qual rede mostra anúncios: "ambos" (padrão), "adsense" ou "adsterra". A meta de verificação do AdSense fica sempre.
    'anuncios_rede' => env('ANUNCIOS_REDE') ?: 'ambos',
    // Adsterra: cada variável aceita a chave (32 caracteres) ou o endereço do invoke.js do código da Adsterra. Vazia = não aparece.
    // Banner acima do rodapé (728x90 no computador; o de celular, 300x250 ou 320x50, é opcional) e Native Banner no fim das galerias.
    'adsterra' => [
        'banner' => env('ADSTERRA_BANNER_KEY', ''),
        'banner_tamanho' => env('ADSTERRA_BANNER_TAMANHO') ?: '728x90',
        'banner_movel' => env('ADSTERRA_BANNER_MOVEL_KEY', ''),
        'banner_movel_tamanho' => env('ADSTERRA_BANNER_MOVEL_TAMANHO') ?: '300x250',
        'banner_host' => env('ADSTERRA_BANNER_HOST') ?: 'www.highperformanceformat.com',
        'native' => env('ADSTERRA_NATIVE_KEY', ''),
        'native_host' => env('ADSTERRA_NATIVE_HOST', ''),
    ],

    // O que dá para comprar: dias = null é para sempre
    'ofertas' => [
        'mensal' => ['nome' => 'Mensal', 'valor' => 9.90, 'dias' => 31, 'descricao' => 'Um mês de plano Cartógrafo.'],
        'anual' => ['nome' => 'Anual', 'valor' => 79.90, 'dias' => 366, 'descricao' => 'Um ano inteiro, sai por menos de R$ 7 por mês.'],
        'vitalicio' => ['nome' => 'Vitalício', 'valor' => 149.90, 'dias' => null, 'descricao' => 'Pague uma vez e use para sempre.'],
    ],
];
