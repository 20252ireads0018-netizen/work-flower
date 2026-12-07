<?php

namespace App\Http\Controllers\Plugins\Cobrancas;

use App\Plugins\Cobrancas\Models\Empresa;
use App\Plugins\Cobrancas\Tenant;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Base dos controladores do plugin Cobranças (empresa da conta em App\Plugins\Cobrancas\Tenant). */
abstract class Base extends \App\Http\Controllers\Controller
{
    protected function empresa(): Empresa
    {
        return Tenant::empresa() ?? abort(403);
    }

    /**
     * Regra "existe" restrita à empresa em uso: nunca aceita id de outra empresa.
     */
    protected function existeNaEmpresa(string $tabela): Exists
    {
        return Rule::exists(str_starts_with($tabela, 'cb_') ? $tabela : 'cb_' . $tabela, 'id')->where('empresa_id', Tenant::id() ?? 0);
    }

    /**
     * CSV com ponto e vírgula e BOM, do jeito que o Excel em português abre certo.
     *
     * @param  list<string>  $cabecalho
     * @param  iterable<array<int, mixed>>  $linhas
     */
    protected function csv(string $arquivo, array $cabecalho, iterable $linhas): StreamedResponse
    {
        // O arquivo é escrito depois que o controlador devolve a resposta: a empresa é fixada aqui
        // para que as consultas feitas durante a escrita continuem filtradas por ela.
        $empresa = $this->empresa();

        return response()->streamDownload(fn () => Tenant::como($empresa, function () use ($cabecalho, $linhas): void {
            $saida = fopen('php://output', 'w');
            fwrite($saida, "\xEF\xBB\xBF");
            fputcsv($saida, $cabecalho, ';', '"', '');
            foreach ($linhas as $linha) {
                // Evita que a planilha interprete textos digitados por terceiros como fórmulas
                $linha = array_map(
                    fn ($valor) => is_string($valor) && preg_match('/^[=+\-@\t\r]/', $valor) ? "'".$valor : $valor,
                    $linha
                );
                fputcsv($saida, $linha, ';', '"', '');
            }
            fclose($saida);
        }), $arquivo, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
