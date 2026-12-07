<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\Plugins;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Contas dos sites que viraram plugins passam a ser contas do Work Flower (mesmo e-mail = uma conta só).
 * Por enquanto: Artifice (banco SQLite em services.artifice.sqlite). Para cada conta de lá:
 * - sem conta no Work Flower: cria com o mesmo nome, e-mail e senha (o hash bcrypt vale igual nos dois sites);
 * - com ou sem conta antes: o plugin Artifice já fica baixado, para ela achar tudo no menu.
 * Pode rodar quantas vezes quiser (agendado de hora em hora no routes/console.php enquanto o site antigo existir).
 */
class MigrarContasPlugins extends Command
{
    protected $signature = 'plugins:migrar-contas {--simular : só conta o que faria}';
    protected $description = 'Traz as contas do Artifice para o Work Flower (mesmo e-mail) e já deixa o plugin baixado';

    public function handle(): int
    {
        $arquivo = (string) config('services.artifice.sqlite');
        if (! Plugins::tabelasProntas() || $arquivo === '' || ! is_readable($arquivo)) {
            $this->info('Nada a fazer (sem banco do Artifice ou sem as tabelas dos plugins).');

            return self::SUCCESS;
        }
        $pdo = new \PDO('sqlite:' . $arquivo, null, null, [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION]);
        $linhas = $pdo->query('select name, email, password, email_verified_at, created_at from users')->fetchAll(\PDO::FETCH_ASSOC);

        $criadas = 0; $ligadas = 0;
        foreach ($linhas as $l) {
            $email = Str::lower(trim((string) $l['email']));
            if (! filter_var($email, FILTER_VALIDATE_EMAIL)) continue;
            $u = User::whereRaw('lower(email) = ?', [$email])->first();
            if (! $u) {
                if ($this->option('simular')) { $criadas++; continue; }
                $u = new User();
                $u->forceFill([
                    'name' => Str::limit(trim((string) $l['name']) ?: Str::before($email, '@'), 120, ''),
                    'email' => $email,
                    // mesmo hash bcrypt: a pessoa entra no Work Flower com a senha que já usava no Artifice
                    'password' => str_starts_with((string) $l['password'], '$2y$') ? $l['password'] : bcrypt(Str::random(40)),
                    'email_verified_at' => $l['email_verified_at'] ?: now(),
                ]);
                $u->created_at = $l['created_at'] ?: now();
                $u->save();
                $criadas++;
            }
            if (! $this->option('simular')) {
                $ligadas += DB::table('plugins_usuario')->insertOrIgnore(['user_id' => $u->id, 'plugin' => 'artifice', 'instalado_em' => now()]);
            }
        }
        $this->info(($this->option('simular') ? '[simulação] ' : '') . "Artifice: {$criadas} contas novas no Work Flower, plugin ligado para {$ligadas}, " . count($linhas) . ' contas lidas.');

        return self::SUCCESS;
    }
}
