<?php

/*
 * Painel de monitoramento do admin (/admin/monitor): versões publicadas a partir do GitHub, staging e métricas.
 */
return [
    // fuso usado nos rótulos de hora/dia do painel (os dados ficam em UTC)
    'fuso' => env('MONITOR_FUSO', 'America/Bahia'),
    // repositório público de onde as versões são baixadas (codeload.github.com)
    'repo' => env('MONITOR_REPO', '20252ireads0018-netizen/work-flower'),
    'branch' => env('MONITOR_BRANCH', 'main'),
    // pasta pública servida pelo site (na HostGator fica fora do projeto: public_html/work-flower)
    'public' => env('MONITOR_PUBLIC', public_path()),
    // "producao" ou "staging": o staging mostra uma faixa de aviso em todas as páginas
    'ambiente' => env('MONITOR_AMBIENTE', 'producao'),
    // endereço do outro ambiente (no de produção, o staging; no staging, a produção)
    'staging_url' => env('MONITOR_STAGING_URL', 'https://websight.com.br/work-flower-staging'),
    'producao_url' => env('MONITOR_PRODUCAO_URL', 'https://websight.com.br/work-flower'),
    // chave para o painel de produção ler a versão do staging (GET /monitor/versao?chave=…); vazio = rota fechada
    'chave' => env('MONITOR_CHAVE', ''),
];
