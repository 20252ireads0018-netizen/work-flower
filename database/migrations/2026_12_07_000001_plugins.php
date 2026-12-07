<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Plugins do Work Flower (App\Support\Plugins): outros sistemas da Web-Sight viram abas dentro do Work Flower.
 * - plugins_usuario: quais plugins cada conta baixou (gratuito: até 2; pago: quantos quiser; só pelo app instalado).
 * - plugin_dados: o que cada plugin guarda por conta (chave -> JSON), ex.: escritorzinho.stats, escritorzinho.textos.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('plugins_usuario')) {
            Schema::create('plugins_usuario', function (Blueprint $t) {
                $t->id();
                $t->foreignId('user_id')->constrained()->cascadeOnDelete();
                $t->string('plugin', 40);
                $t->timestamp('instalado_em')->nullable();
                $t->unique(['user_id', 'plugin']);
            });
        }
        if (! Schema::hasTable('plugin_dados')) {
            Schema::create('plugin_dados', function (Blueprint $t) {
                $t->id();
                $t->foreignId('user_id')->constrained()->cascadeOnDelete();
                $t->string('plugin', 40);
                $t->string('chave', 80);
                $t->longText('valor')->nullable();
                $t->timestamps();
                $t->unique(['user_id', 'plugin', 'chave']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('plugin_dados');
        Schema::dropIfExists('plugins_usuario');
    }
};
