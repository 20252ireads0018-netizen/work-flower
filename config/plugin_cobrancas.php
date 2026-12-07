<?php

return [
    /*
     * Token da rota de cron (/cron/{token}). Sem valor, a rota responde 404.
     */
    'cron_token' => env('CRON_TOKEN'),

    /*
     * Token para promover o usuário logado a administrador do sistema (/admin/ativar/{token}).
     */
    'admin_token' => env('ADMIN_TOKEN'),

    /*
     * Chave Pix do dono do sistema: recebe as mensalidades das empresas clientes.
     */
    'pix' => [
        'tipo' => env('SISTEMA_PIX_TIPO', 'aleatoria'),
        'chave' => env('SISTEMA_PIX_CHAVE'),
        'nome' => env('SISTEMA_PIX_NOME'),
        'cidade' => env('SISTEMA_PIX_CIDADE'),
    ],

    'suporte_whatsapp' => env('SUPORTE_WHATSAPP'),

    'demo_ativa' => (bool) env('DEMO_ATIVA', true),
    'demo_email' => 'demo@cobrancas.exemplo',

    /*
     * Teste grátis: dias de uso e limite de clientes ativos durante o teste.
     */
    'teste' => ['dias' => 14, 'limite_clientes' => 30],

    /*
     * Planos do sistema. limite_clientes null = sem limite.
     */
    'planos' => [
        'essencial' => ['nome' => 'Essencial', 'valor_centavos' => 2990, 'limite_clientes' => 50,
            'resumo' => 'Para quem está começando a organizar as mensalidades.'],
        'profissional' => ['nome' => 'Profissional', 'valor_centavos' => 5990, 'limite_clientes' => 300,
            'resumo' => 'Para negócios com carteira de clientes em crescimento.'],
        'ilimitado' => ['nome' => 'Ilimitado', 'valor_centavos' => 11990, 'limite_clientes' => null,
            'resumo' => 'Clientes ativos sem limite e todos os recursos.'],
    ],

    'formas_pagamento' => [
        'pix' => 'Pix', 'dinheiro' => 'Dinheiro', 'cartao' => 'Cartão', 'transferencia' => 'Transferência',
        'boleto' => 'Boleto', 'outro' => 'Outro',
    ],

    'periodicidades' => [1 => 'Mensal', 2 => 'Bimestral', 3 => 'Trimestral', 6 => 'Semestral', 12 => 'Anual'],

    'mensagens' => [
        'antes' => 'Olá, {cliente}! Passando para lembrar que a cobrança "{descricao}" de {valor} vence em {vencimento}. Para pagar por Pix, acesse: {link} — {empresa}',
        'dia' => 'Olá, {cliente}! A cobrança "{descricao}" de {valor} vence hoje ({vencimento}). Para pagar por Pix, acesse: {link} — {empresa}',
        'depois' => 'Olá, {cliente}! Não identificamos o pagamento da cobrança "{descricao}", vencida em {vencimento}. Valor atualizado: {valor}. Para pagar por Pix, acesse: {link} — {empresa}',
    ],
];
