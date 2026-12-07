<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Mapas de cidade e de dungeon: um mundo pode ser o mapa detalhado de um lugar de outro mundo.
 * Sem chave estrangeira (SQLite não acrescenta em tabela existente): se o lugar some, o mapa vira mundo comum.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('wb_worlds', function (Blueprint $t) {
            $t->unsignedBigInteger('pai_feature_id')->nullable()->index();
            $t->string('tipo_mapa', 20)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('wb_worlds', function (Blueprint $t) {
            $t->dropIndex(['pai_feature_id']);
            $t->dropColumn(['pai_feature_id', 'tipo_mapa']);
        });
    }
};
