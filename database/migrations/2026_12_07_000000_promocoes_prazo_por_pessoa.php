<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Promoção com prazo por pessoa: janela_horas (ex.: 24) conta a partir da primeira vez que a pessoa vê a oferta
 * (promocao_vistas.vista_em); passou disso, a oferta some de verdade para ela. so_novos: só contas criadas depois do
 * início da promoção podem comprar. A promoção em si pode ficar valendo "até segunda ordem" (fim bem longe, ou
 * desativar no admin).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('promocoes', function (Blueprint $t) {
            if (! Schema::hasColumn('promocoes', 'janela_horas')) {
                $t->unsignedSmallInteger('janela_horas')->nullable();
            }
            if (! Schema::hasColumn('promocoes', 'so_novos')) {
                $t->boolean('so_novos')->default(false);
            }
        });
    }

    public function down(): void
    {
        Schema::table('promocoes', function (Blueprint $t) {
            foreach (['janela_horas', 'so_novos'] as $c) {
                if (Schema::hasColumn('promocoes', $c)) {
                    $t->dropColumn($c);
                }
            }
        });
    }
};
