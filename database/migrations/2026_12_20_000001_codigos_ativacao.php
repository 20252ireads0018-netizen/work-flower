<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Códigos de ativação vendidos fora do site (Shopee e afins): cada um libera um plano vitalício uma única vez
 * em /ativar. Gerados em /admin/codigos.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('codigos_ativacao')) {
            return;
        }
        Schema::create('codigos_ativacao', function (Blueprint $t) {
            $t->id();
            $t->string('codigo', 20)->unique();
            $t->string('plano_slug', 30)->default('premium');
            $t->string('lote', 60)->nullable()->index();
            $t->string('nota', 120)->nullable(); // ex.: número do pedido na Shopee
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamp('usado_em')->nullable();
            $t->timestamp('entregue_em')->nullable(); // marcado pela administração ao mandar para o comprador
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('codigos_ativacao');
    }
};
