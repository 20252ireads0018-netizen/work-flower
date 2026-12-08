<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Canto de Escrita (inspiracao) passa a fazer parte do plugin Escrita (mesa-escrita).
 * Quem tinha só o Canto ganha a Escrita na mesma posição; os textos do Canto continuam em plugin_dados (plugin "inspiracao").
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('plugins_usuario')) {
            return;
        }
        $comEscrita = DB::table('plugins_usuario')->where('plugin', 'mesa-escrita')->pluck('user_id')->all();
        DB::table('plugins_usuario')->where('plugin', 'inspiracao')->whereNotIn('user_id', $comEscrita)->update(['plugin' => 'mesa-escrita']);
        DB::table('plugins_usuario')->where('plugin', 'inspiracao')->delete();
    }

    public function down(): void {}
};
