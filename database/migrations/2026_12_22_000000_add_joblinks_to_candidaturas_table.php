<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * /vagas passou a vender o curso Joblinks: o cadastro pede só nome, e-mail e WhatsApp (os campos da antiga
 * candidatura ficam vazios) e guarda a autorização e os envios do remarketing por e-mail.
 */
return new class extends Migration
{
    private const ANTIGOS = ['cidade' => 120, 'escolaridade' => 60, 'exp' => 60, 'turno' => 60];

    public function up(): void
    {
        Schema::table('candidaturas', function (Blueprint $t) {
            foreach (self::ANTIGOS as $coluna => $tamanho) {
                $t->string($coluna, $tamanho)->nullable()->change();
            }
            $t->json('dias')->nullable()->change();
            $t->unsignedTinyInteger('horas')->nullable()->change();
            $t->string('origem', 20)->default('vaga'); // vaga (candidatura antiga) | joblinks
            $t->timestamp('avisos_aceito_em')->nullable();
            $t->timestamp('avisos_sair_em')->nullable();
            $t->unsignedTinyInteger('avisos_enviados')->default(0);
            $t->timestamp('avisos_ultimo_em')->nullable();
            $t->index(['origem', 'avisos_enviados']);
        });
    }

    public function down(): void
    {
        // as colunas antigas continuam aceitando vazio: há cadastros sem esses dados
        Schema::table('candidaturas', function (Blueprint $t) {
            $t->dropIndex(['origem', 'avisos_enviados']);
            $t->dropColumn(['origem', 'avisos_aceito_em', 'avisos_sair_em', 'avisos_enviados', 'avisos_ultimo_em']);
        });
    }
};
