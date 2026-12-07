<?php

namespace App\Plugins\Cobrancas\Models;

use Database\Factories\EmpresaFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Empresa extends Model
{
    protected $table = 'cb_empresas';

    /** @use HasFactory<EmpresaFactory> */
    use HasFactory;

    protected $guarded = ['id'];

    protected $hidden = ['pix_chave'];

    protected function casts(): array
    {
        return [
            'campos_clientes' => 'array',
            'plano_ate' => 'date',
            'teste_ate' => 'date',
            'demo' => 'boolean',
            'bloqueada' => 'boolean',
        ];
    }

    public function dono(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(\App\Models\User::class, 'user_id');
    }

    public function pixPronto(): bool
    {
        return filled($this->pix_chave) && filled($this->pix_nome);
    }

    /**
     * @return array{chave: string, nome: string, cidade: ?string}
     */
    public function recebedorPix(): array
    {
        return ['chave' => (string) $this->pix_chave, 'nome' => (string) $this->pix_nome, 'cidade' => $this->pix_cidade];
    }

    /**
     * Campos livres do cadastro de clientes.
     *
     * @return list<array{chave: string, rotulo: string}>
     */
    public function camposClientes(): array
    {
        return array_values($this->campos_clientes ?? []);
    }

    /* No Work Flower as Cobranças são um plugin: sem plano próprio nem limite de clientes
       (o plano do Work Flower decide se o plugin abre). */
    public function situacaoPlano(): string
    {
        return 'pago';
    }

    public function podeOperar(): bool
    {
        return true;
    }

    public function limiteClientes(): ?int
    {
        return null;
    }

    public function nomePlano(): string
    {
        return 'Work Flower';
    }

    public function clientesAtivos(): int
    {
        return Cliente::withoutGlobalScope('empresa')->where('empresa_id', $this->id)->where('ativo', true)->count();
    }

    public function podeAtivarMaisClientes(int $quantos = 1): bool
    {
        if (! $this->podeOperar()) {
            return false;
        }
        $limite = $this->limiteClientes();

        return $limite === null || $this->clientesAtivos() + $quantos <= $limite;
    }

    public function mensagem(string $tipo): string
    {
        return filled($this->{'msg_'.$tipo}) ? $this->{'msg_'.$tipo} : config('plugin_cobrancas.mensagens.'.$tipo);
    }
}
