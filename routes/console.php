<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

// Lembretes do calendário por e-mail. No servidor precisa do cron do cPanel:
// */15 * * * * php /caminho/do/projeto/artisan schedule:run >> /dev/null 2>&1
Schedule::command('calendario:lembrar')->everyMinute()->withoutOverlapping(10);

// Backup diário dos workflows nos destinos das contas (Configurações › Armazenamento)
Schedule::command('armazenamento:backup-diario')->dailyAt('03:30')->withoutOverlapping(120);

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');


// E-mails conectados (Negócios › E-mails): lê as caixas a cada 15 minutos.
Schedule::command('emails:sincronizar')->everyFifteenMinutes()->withoutOverlapping(30);

// sequência de ativação por e-mail para quem se cadastra (App\Support\Ativacao)
// hora cheia: o cron do cPanel roda o schedule:run a cada 15 minutos (:00, :15, :30, :45), não a cada minuto
Schedule::command('emails:ativacao')->hourly()->withoutOverlapping(30);

// Joblinks (/vagas): quem se cadastrou e não comprou recebe até 3 e-mails, um a cada 4 dias
Schedule::command('vagas:remarketing')->hourly()->between('9:00', '19:59')->withoutOverlapping(30);

// contas dos sites que viraram plugins (Artifice) viram contas do Work Flower com o mesmo e-mail; idempotente
Schedule::command('plugins:migrar-contas')->hourly()->withoutOverlapping(30);

// plugin Cobranças: gera as cobranças das assinaturas e manda os lembretes
Schedule::command('plugins:cobrancas-diario')->dailyAt('07:15')->withoutOverlapping(60);
