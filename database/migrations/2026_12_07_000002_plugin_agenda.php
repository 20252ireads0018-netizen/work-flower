<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Plugin Agenda (agendamentos online) dentro do Work Flower: tabelas do antigo saas-agenda com prefixo ag_.
// Cada conta do Work Flower tem no máximo uma empresa (ag_empresas.user_id).
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ag_empresas', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete(); // conta do Work Flower dona da agenda
            $t->string('nome', 120);
            $t->string('slug', 80)->unique();
            $t->string('segmento', 60)->nullable();
            $t->string('telefone', 20)->nullable();
            $t->string('email', 160)->nullable();
            $t->string('endereco', 200)->nullable();
            $t->string('descricao', 500)->nullable();
            $t->string('cor', 7)->default('#0f766e');
            $t->unsignedSmallInteger('intervalo_min')->default(30);     // de quanto em quanto tempo abre um horário
            $t->unsignedInteger('antecedencia_min')->default(60);       // antecedência mínima para reservar/remarcar/cancelar
            $t->unsignedSmallInteger('janela_dias')->default(30);       // até quantos dias à frente dá para reservar
            $t->string('plano', 30)->default('teste');
            $t->date('teste_ate')->nullable();
            $t->dateTime('plano_ate')->nullable();
            $t->boolean('bloqueada')->default(false);
            $t->unsignedBigInteger('trava')->default(0);                // contador usado para travar a agenda da empresa durante a reserva
            $t->string('aviso_limite_mes', 7)->nullable();              // mês (AAAA-MM) em que o dono já foi avisado do limite
            $t->timestamps();
        });

        Schema::create('ag_profissionais', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('ag_empresas')->cascadeOnDelete();
            $t->string('nome', 120);
            $t->string('telefone', 20)->nullable();
            $t->string('email', 160)->nullable();
            $t->string('cor', 7)->default('#0f766e');
            $t->boolean('ativo')->default(true);
            $t->string('convite_token', 64)->nullable()->unique();
            $t->unsignedBigInteger('trava')->default(0);                // contador usado para travar a agenda durante a reserva
            $t->timestamps();
        });

        Schema::create('ag_servicos', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('ag_empresas')->cascadeOnDelete();
            $t->string('nome', 120);
            $t->string('descricao', 300)->nullable();
            $t->unsignedSmallInteger('duracao_min');
            $t->unsignedInteger('preco_centavos')->default(0);
            $t->boolean('ativo')->default(true);
            $t->timestamps();
        });

        Schema::create('ag_profissional_servico', function (Blueprint $t) {
            $t->foreignId('profissional_id')->constrained('ag_profissionais')->cascadeOnDelete();
            $t->foreignId('servico_id')->constrained('ag_servicos')->cascadeOnDelete();
            $t->primary(['profissional_id', 'servico_id']);
        });

        // Horários de trabalho. profissional_id nulo = horário de funcionamento da empresa;
        // um profissional com linhas próprias usa as dele no lugar das da empresa.
        Schema::create('ag_horarios', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('ag_empresas')->cascadeOnDelete();
            $t->foreignId('profissional_id')->nullable()->constrained('ag_profissionais')->cascadeOnDelete();
            $t->unsignedTinyInteger('dia_semana');                      // 0 = domingo ... 6 = sábado
            $t->string('inicio', 5);
            $t->string('fim', 5);
            $t->index(['empresa_id', 'profissional_id', 'dia_semana']);
        });

        // Folgas e bloqueios. profissional_id nulo = vale para a empresa toda (feriado, recesso).
        Schema::create('ag_bloqueios', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('ag_empresas')->cascadeOnDelete();
            $t->foreignId('profissional_id')->nullable()->constrained('ag_profissionais')->cascadeOnDelete();
            $t->dateTime('inicio');
            $t->dateTime('fim');
            $t->string('motivo', 120)->nullable();
            $t->timestamps();
            $t->index(['empresa_id', 'inicio', 'fim']);
        });

        Schema::create('ag_clientes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('ag_empresas')->cascadeOnDelete();
            $t->string('nome', 120);
            $t->string('telefone', 20);
            $t->string('email', 160)->nullable();
            $t->text('observacoes')->nullable();
            $t->timestamps();
            $t->unique(['empresa_id', 'telefone']);
        });

        Schema::create('ag_agendamentos', function (Blueprint $t) {
            $t->id();
            $t->foreignId('empresa_id')->constrained('ag_empresas')->cascadeOnDelete();
            $t->foreignId('profissional_id')->constrained('ag_profissionais');
            $t->foreignId('servico_id')->constrained('ag_servicos');
            $t->foreignId('cliente_id')->constrained('ag_clientes');
            $t->dateTime('inicio');
            $t->dateTime('fim');
            $t->string('status', 20)->default('marcado');               // marcado | compareceu | faltou | cancelado
            $t->unsignedInteger('preco_centavos')->default(0);
            $t->boolean('pago')->default(false);
            $t->unsignedInteger('valor_pago_centavos')->default(0);
            $t->dateTime('pago_em')->nullable();
            $t->string('codigo', 40)->unique();                         // código do link público (remarcar/cancelar)
            $t->string('origem', 10)->default('online');                // online | painel
            $t->string('observacoes', 500)->nullable();
            $t->dateTime('lembrete_em')->nullable();
            $t->timestamps();
            $t->index(['empresa_id', 'inicio']);
            $t->index(['profissional_id', 'inicio', 'fim']);
        });

        // Segunda barreira contra reserva dupla: o banco recusa dois atendimentos ativos
        // do mesmo profissional começando no mesmo minuto.
        if (in_array(DB::getDriverName(), ['sqlite', 'pgsql'])) {
            DB::statement("CREATE UNIQUE INDEX ag_agendamentos_horario_unico ON ag_agendamentos (profissional_id, inicio) WHERE status <> 'cancelado'");
        }

    }

    public function down(): void
    {
        foreach (['ag_agendamentos', 'ag_clientes', 'ag_bloqueios', 'ag_horarios', 'ag_profissional_servico', 'ag_servicos', 'ag_profissionais', 'ag_empresas'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
