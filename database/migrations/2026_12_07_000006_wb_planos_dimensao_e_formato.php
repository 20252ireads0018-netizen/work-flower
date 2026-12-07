<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Planos (grátis/pago) com cobrança por Pix, tamanho do mapa por mundo e formato de cada lugar.
 * Quem já tinha conta antes dos planos (só o dono do site) fica com plano pago vitalício e acesso de administração.
 */
return new class extends Migration
{
    public function up(): void
    {

        Schema::table('wb_worlds', function (Blueprint $t) {
            $t->unsignedSmallInteger('dimension')->default(200);
        });

        Schema::table('wb_features', function (Blueprint $t) {
            $t->json('shape')->nullable(); // {esticar, giro, irregular}
        });

    }

    public function down(): void
    {
        Schema::table('wb_features', fn (Blueprint $t) => $t->dropColumn('shape'));
        Schema::table('wb_worlds', fn (Blueprint $t) => $t->dropColumn('dimension'));
    }
};
