<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Monitoramento do admin: requisições agregadas por rota e hora, e visitantes únicos por dia (sem guardar IP). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('metricas_requisicoes', function (Blueprint $t) {
            $t->id();
            $t->dateTime('hora');             // início da hora (agregado)
            $t->string('rota', 120);          // nome da rota ou "METODO /caminho" sem números
            $t->unsignedInteger('total')->default(0);
            $t->unsignedInteger('erros')->default(0);      // status >= 500
            $t->unsignedBigInteger('soma_ms')->default(0);
            $t->unsignedInteger('max_ms')->default(0);
            $t->unique(['hora', 'rota']);
            $t->index('hora');
        });
        Schema::create('metricas_visitas', function (Blueprint $t) {
            $t->date('dia');
            $t->char('visitante', 40);        // sha1(dia + ip + navegador + APP_KEY): não dá para voltar ao IP
            $t->boolean('logado')->default(false);
            $t->primary(['dia', 'visitante']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('metricas_requisicoes');
        Schema::dropIfExists('metricas_visitas');
    }
};
