<?php

return [
    // Preço do curso Joblinks, pago por Pix na chave da plataforma (confirmado em /admin/pix).
    'curso_preco' => (float) env('JOBLINKS_PRECO', 29.90),

    // WhatsApp de atendimento (só dígitos, com 55): dúvidas, reembolso e links do remarketing.
    'whatsapp' => env('JOBLINKS_WHATSAPP', '5574999404126'),

    // Endereço público da página, usado nos e-mails.
    'url' => env('JOBLINKS_URL', 'https://websight.com.br/vagas'),

    // Token para ver os cadastros em /vagas/admin?token=...
    // Vazio = painel desativado.
    'admin_token' => env('VAGAS_ADMIN_TOKEN'),

    // Depoimentos enviados pelo dono do curso, de clientes que já compraram. Publicados com as palavras deles.
    'depoimentos' => [
        ['texto' => 'Um bom quebra galho, me tirou de uma época ruim.', 'nome' => 'Carlos', 'idade' => 22],
        ['texto' => 'Entrei em duas semanas, não me arrependo', 'nome' => 'Maria Duarte', 'idade' => 43],
        ['texto' => 'Não me entrevistaram e não pediram experiência, foi legal', 'nome' => 'Henrique', 'idade' => 19],
    ],

    // Logo de cada empresa: public/img/joblinks/logos/<nome em slug>.png (96 px).
    // Empresas e plataformas do curso mostradas na página (revisadas em 22/12/2026). Saíram as que fecharam,
    // mudaram ou fazem entrevista. Cada uma decide a aprovação e pode mudar o processo: revisar de tempos em tempos.
    'empresas' => [
        'Avaliação de anúncios e dados' => [
            'Appen (CrowdGen)' => 'Avaliar anúncios, áudios e buscas',
            'Clickworker' => 'Tarefas curtas de texto e pesquisa',
            'TELUS Digital' => 'Comunidade de IA, antiga Lionbridge AI',
            'Hive Micro' => 'Marcar imagens e vídeos',
        ],
        'Teste de sites e aplicativos' => [
            'uTest' => 'Achar falhas em aplicativos',
            'Userlytics' => 'Testar sites falando o que pensa',
            'Userfeel' => 'Testar sites em português',
            'UserTesting' => 'Dar opinião gravada sobre sites',
            'UserCrowd (Lyssna)' => 'Testes rápidos de design',
        ],
        'Tradução' => [
            'Stepes' => 'Traduzir pelo computador ou celular',
            'Gengo' => 'Traduzir textos após um teste escrito',
        ],
        'Trabalho freelancer' => [
            'Workana' => 'Projetos em português',
            'Upwork' => 'Projetos do mundo todo',
            'Fiverr' => 'Vender seu serviço por pacote',
            'VintePila' => 'Serviços rápidos para brasileiros',
            'Freelancer.com' => 'Projetos e concursos',
            'Superprof' => 'Dar aulas particulares on-line',
        ],
    ],
];
