<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Plugin Cobranças (cobranças recorrentes com Pix) dentro do Work Flower: tabelas do antigo saas-cobrancas com prefixo cb_.
// Cada conta do Work Flower tem no máximo uma empresa (cb_empresas.user_id).
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cb_empresas', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete(); // conta do Work Flower dona
            $t->string('nome');
            $t->string('documento', 20)->nullable();
            $t->string('email')->nullable();
            $t->string('telefone', 20)->nullable();
            $t->boolean('demo')->default(false);
            // Pix da própria empresa (recebe direto na chave dela)
            $t->string('pix_tipo', 12)->nullable();
            $t->string('pix_chave', 80)->nullable();
            $t->string('pix_nome', 25)->nullable();
            $t->string('pix_cidade', 15)->nullable();
            // Encargos em pontos-base: 200 = 2,00%
            $t->unsignedInteger('multa_bp')->default(200);
            $t->unsignedInteger('juros_bp_mes')->default(100);
            // Geração e régua de lembretes
            $t->unsignedSmallInteger('gerar_dias_antes')->default(10);
            $t->unsignedSmallInteger('lembrete_dias_antes')->default(3);
            $t->unsignedSmallInteger('lembrete_dias_depois')->default(3);
            $t->text('msg_antes')->nullable();
            $t->text('msg_dia')->nullable();
            $t->text('msg_depois')->nullable();
            $t->json('campos_clientes')->nullable();
            // Plano do próprio sistema
            $t->string('plano', 20)->nullable();
            $t->date('plano_ate')->nullable();
            $t->date('teste_ate')->nullable();
            $t->boolean('bloqueada')->default(false);
            $t->timestamps();
        });

        Schema::create('cb_clientes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('cb_empresas')->cascadeOnDelete();
            $t->string('nome');
            $t->string('documento', 20)->nullable();
            $t->string('email')->nullable();
            $t->string('telefone', 20)->nullable();
            $t->boolean('ativo')->default(true);
            $t->json('extras')->nullable();
            $t->text('observacoes')->nullable();
            $t->timestamps();
            $t->index(['empresa_id', 'ativo']);
        });

        Schema::create('cb_planos', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('cb_empresas')->cascadeOnDelete();
            $t->string('nome');
            $t->unsignedBigInteger('valor_centavos');
            $t->unsignedTinyInteger('periodicidade')->default(1); // meses
            $t->boolean('ativo')->default(true);
            $t->timestamps();
        });

        Schema::create('cb_assinaturas', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('cb_empresas')->cascadeOnDelete();
            $t->foreignId('cliente_id')->constrained('cb_clientes')->cascadeOnDelete();
            $t->foreignId('plano_id')->nullable()->constrained('cb_planos')->nullOnDelete();
            $t->string('descricao');
            $t->unsignedBigInteger('valor_centavos');
            $t->unsignedTinyInteger('periodicidade')->default(1); // meses
            $t->unsignedTinyInteger('dia_vencimento');
            $t->date('inicio');
            $t->date('fim')->nullable();
            $t->string('status', 12)->default('ativa'); // ativa | pausada | cancelada
            $t->unsignedInteger('reajuste_bp')->default(0);
            $t->date('proximo_reajuste')->nullable();
            $t->timestamps();
            $t->index(['empresa_id', 'status']);
        });

        Schema::create('cb_cobrancas', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('cb_empresas')->cascadeOnDelete();
            $t->foreignId('cliente_id')->constrained('cb_clientes')->cascadeOnDelete();
            $t->foreignId('assinatura_id')->nullable()->constrained('cb_assinaturas')->nullOnDelete();
            $t->string('codigo', 40)->unique();
            $t->string('txid', 25);
            $t->string('descricao');
            $t->string('competencia', 10)->nullable(); // data do vencimento original (AAAA-MM-DD) da parcela
            $t->unsignedBigInteger('valor_centavos');
            $t->date('vencimento');
            $t->string('status', 12)->default('aberta'); // aberta | paga | cancelada
            $t->date('pago_em')->nullable();
            $t->string('forma_pagamento', 20)->nullable();
            $t->unsignedBigInteger('multa_centavos')->default(0);
            $t->unsignedBigInteger('juros_centavos')->default(0);
            $t->unsignedBigInteger('valor_pago_centavos')->nullable();
            $t->timestamp('avisou_pagamento_em')->nullable();
            $t->text('observacoes')->nullable();
            $t->timestamps();
            // Garante que rodar a geração duas vezes não duplica a parcela
            $t->unique(['assinatura_id', 'competencia']);
            $t->index(['empresa_id', 'status', 'vencimento']);
        });

        Schema::create('cb_lembretes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('cb_empresas')->cascadeOnDelete();
            $t->foreignId('cobranca_id')->constrained('cb_cobrancas')->cascadeOnDelete();
            $t->string('tipo', 10);  // antes | dia | depois
            $t->string('canal', 10); // whatsapp | email
            $t->timestamps();
            $t->unique(['cobranca_id', 'tipo', 'canal']);
        });

    }

    public function down(): void
    {
        foreach (['cb_lembretes', 'cb_cobrancas', 'cb_assinaturas', 'cb_planos', 'cb_clientes', 'cb_empresas'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
