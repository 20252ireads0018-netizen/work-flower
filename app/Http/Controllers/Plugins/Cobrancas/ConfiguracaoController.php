<?php

namespace App\Http\Controllers\Plugins\Cobrancas;


use App\Models\User;
use App\Plugins\Cobrancas\Dinheiro;
use App\Plugins\Cobrancas\PixCobranca as Pix;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

class ConfiguracaoController extends Base
{
    public function index(): View
    {
        $empresa = $this->empresa();

        return view('plugins.cobrancas.configuracoes', [
            'empresa' => $empresa,
        ]);
    }

    public function salvarEmpresa(Request $request): RedirectResponse
    {
        $dados = $request->validate([
            'nome' => ['required', 'string', 'min:2', 'max:120'],
            'documento' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:190'],
            'telefone' => ['nullable', 'string', 'max:20'],
        ]);
        $this->empresa()->update($dados);

        return back()->with('ok', 'Dados da empresa salvos.');
    }

    /**
     * Chave Pix da empresa: normalizada e validada conforme o tipo antes de gravar.
     */
    public function pix(Request $request): RedirectResponse
    {
        $dados = $request->validate([
            'pix_tipo' => ['required', Rule::in(array_keys(Pix::TIPOS))],
            'pix_chave' => ['required', 'string', 'max:80'],
            'pix_nome' => ['required', 'string', 'min:2', 'max:25'],
            'pix_cidade' => ['nullable', 'string', 'max:15'],
        ]);
        $chave = Pix::normalizarChave($dados['pix_tipo'], $dados['pix_chave']);
        if ($erro = Pix::erroChave($dados['pix_tipo'], $chave)) {
            throw ValidationException::withMessages(['pix_chave' => $erro]);
        }
        $this->empresa()->update(['pix_chave' => $chave] + $dados);

        return back()->with('ok', 'Chave Pix salva. As cobranças já saem com o Pix copia e cola.');
    }

    public function cobranca(Request $request): RedirectResponse
    {
        $dados = $request->validate([
            'multa' => ['required', 'string', 'max:10'],
            'juros' => ['required', 'string', 'max:10'],
            'gerar_dias_antes' => ['required', 'integer', 'between:0,60'],
            'lembrete_dias_antes' => ['required', 'integer', 'between:0,30'],
            'lembrete_dias_depois' => ['required', 'integer', 'between:1,60'],
            'msg_antes' => ['nullable', 'string', 'max:600'],
            'msg_dia' => ['nullable', 'string', 'max:600'],
            'msg_depois' => ['nullable', 'string', 'max:600'],
        ]);
        $multa = Dinheiro::paraPontosBase($dados['multa']);
        $juros = Dinheiro::paraPontosBase($dados['juros']);
        if ($multa === null || $multa > 2000) {
            throw ValidationException::withMessages(['multa' => 'Informe a multa em percentual, de 0 a 20.']);
        }
        if ($juros === null || $juros > 2000) {
            throw ValidationException::withMessages(['juros' => 'Informe os juros ao mês em percentual, de 0 a 20.']);
        }

        $this->empresa()->update([
            'multa_bp' => $multa, 'juros_bp_mes' => $juros,
            'gerar_dias_antes' => $dados['gerar_dias_antes'],
            'lembrete_dias_antes' => $dados['lembrete_dias_antes'],
            'lembrete_dias_depois' => $dados['lembrete_dias_depois'],
            'msg_antes' => $dados['msg_antes'] ?? null,
            'msg_dia' => $dados['msg_dia'] ?? null,
            'msg_depois' => $dados['msg_depois'] ?? null,
        ]);

        return back()->with('ok', 'Regras de cobrança salvas.');
    }

    /**
     * Campos livres do cadastro de clientes (até 10). A chave interna nasce do rótulo e não muda depois.
     */
    public function campos(Request $request): RedirectResponse
    {
        $dados = $request->validate([
            'campos' => ['nullable', 'array', 'max:10'],
            'campos.*.chave' => ['nullable', 'string', 'max:40', 'regex:/^[a-z0-9_]+$/'],
            'campos.*.rotulo' => ['nullable', 'string', 'max:40'],
        ]);
        $campos = [];
        foreach ($dados['campos'] ?? [] as $campo) {
            $rotulo = trim((string) ($campo['rotulo'] ?? ''));
            if ($rotulo === '') {
                continue;
            }
            $chave = filled($campo['chave'] ?? null) ? $campo['chave'] : Str::slug($rotulo, '_');
            $chave = $chave !== '' ? $chave : 'campo';
            while (isset($campos[$chave])) {
                $chave .= '_2';
            }
            $campos[$chave] = ['chave' => $chave, 'rotulo' => $rotulo];
        }
        $this->empresa()->update(['campos_clientes' => array_values($campos)]);

        return back()->with('ok', 'Campos do cadastro de clientes salvos.');
    }
}
