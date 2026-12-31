<?php

namespace App\Http\Controllers;

use App\Models\Candidatura;
use App\Models\User;
use App\Support\Pix;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class CandidaturaController extends Controller
{
    public function index()
    {
        return view('vagas.index', [
            'preco' => (float) config('vagas.curso_preco'),
            'empresas' => config('vagas.empresas'),
            'depoimentos' => config('vagas.depoimentos'),
            'whatsapp' => 'https://wa.me/' . config('vagas.whatsapp'),
        ]);
    }

    /**
     * Compra do curso: gera o Pix com valor fixo na chave da plataforma.
     * Chamar de novo devolve o mesmo Pix (mesmo identificador), para não gerar vários pedidos.
     */
    public function pedidoCurso(Request $request): JsonResponse
    {
        $c = $this->daCandidatura($request);
        if (! Pix::pronto()) {
            return response()->json(['ok' => false, 'erro' => 'O pagamento por Pix está indisponível agora. Tente de novo mais tarde.'], 503);
        }
        if ($c->curso_status !== 'confirmado') {
            $c->forceFill([
                'curso_txid'      => $c->curso_txid ?: Pix::novoTxid(),
                'curso_status'    => in_array($c->curso_status, ['informado', 'recusado'], true) ? $c->curso_status : 'aguardando',
                'curso_valor'     => (float) config('vagas.curso_preco'),
                'curso_pedido_em' => $c->curso_pedido_em ?: now(),
            ])->save();
        }

        return response()->json($this->resumoCurso($c));
    }

    /** "Já paguei": avisa a administração, que confere o extrato e confirma em /admin/pix. */
    public function cursoPaguei(Request $request): JsonResponse
    {
        $c = $this->daCandidatura($request);
        $d = $request->validate(['pagador' => ['nullable', 'string', 'max:120']]);
        abort_unless($c->curso_txid, 404);
        if (in_array($c->curso_status, ['aguardando', 'recusado'], true)) {
            $c->forceFill([
                'curso_status'       => 'informado',
                'curso_informado_em' => now(),
                'curso_pagador'      => trim((string) ($d['pagador'] ?? '')) ?: $c->nome,
                'curso_obs'          => null,
            ])->save();
            $this->avisarAdministracao($c);
        }

        return response()->json($this->resumoCurso($c));
    }

    /** O material é mandado à mão: a administração recebe na hora quem comprou e para onde enviar. */
    private function avisarAdministracao(Candidatura $c): void
    {
        try {
            Mail::raw(
                "{$c->nome} avisou que pagou o curso Joblinks.\n\nE-mail: {$c->email}\nWhatsApp: https://wa.me/" . $c->foneCompleto()
                . "\nPagador: {$c->curso_pagador}\nIdentificador do Pix: {$c->curso_txid}\n\nConfira o extrato, confirme em " . route('pix.admin') . ' e mande o material.',
                fn ($m) => $m->to(User::ADMINS)->subject('Joblinks: ' . $c->nome . ' avisou que pagou')
            );
        } catch (\Throwable $e) {
            Log::warning('joblinks: aviso de compra não enviado: ' . $e->getMessage()); // a compra continua em /admin/pix
        }
    }

    private function daCandidatura(Request $request): Candidatura
    {
        $codigo = (string) $request->input('codigo');
        abort_unless(Str::isUuid($codigo), 404);

        return Candidatura::where('codigo', $codigo)->firstOrFail();
    }

    private function resumoCurso(Candidatura $c): array
    {
        $valor = (float) ($c->curso_valor ?? config('vagas.curso_preco'));

        return [
            'ok'     => true,
            'status' => $c->curso_status,
            'valor'  => $valor,
            'txid'   => $c->curso_txid,
            'copia'  => $c->curso_status === 'confirmado' ? null : Pix::copiaECola($valor, $c->curso_txid),
            'obs'    => $c->curso_obs,
        ];
    }

    /**
     * Cadastro de quem chega à página: fica salvo mesmo sem compra. Com a autorização marcada, quem não compra
     * recebe até 3 e-mails (comando vagas:remarketing).
     */
    public function store(Request $request): JsonResponse
    {
        // Campo-isca: humanos não preenchem; robôs sim.
        if ($request->filled('site')) {
            return response()->json(['ok' => true, 'codigo' => (string) Str::uuid()]);
        }

        $request->merge(['fone' => preg_replace('/\D+/', '', (string) $request->input('fone'))]);
        $dados = $request->validate([
            'nome' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'email:rfc', 'max:150'],
            'fone' => ['required', 'digits_between:10,13'],
            'avisos' => ['nullable', 'boolean'],
        ], [
            'required' => 'Preencha este campo.',
            'nome.min' => 'Digite seu nome.',
            'email' => 'Digite um e-mail válido, como nome@exemplo.com.',
            'fone.digits_between' => 'Digite o WhatsApp com DDD.',
        ]);

        // Sempre um cadastro novo: devolver o código de um e-mail já cadastrado mostraria a compra de outra pessoa.
        $c = new Candidatura([
            'codigo' => (string) Str::uuid(),
            'nome' => trim($dados['nome']),
            'email' => Str::lower(trim($dados['email'])),
            'fone' => $dados['fone'],
            'lgpd_aceito_em' => now(),
            'ip' => $request->ip(),
            'user_agent' => Str::limit((string) $request->userAgent(), 250, ''),
        ]);
        $c->forceFill(['origem' => 'joblinks', 'avisos_aceito_em' => $request->boolean('avisos') ? now() : null])->save();

        return response()->json(['ok' => true, 'codigo' => $c->codigo]);
    }

    /** Descadastro dos e-mails (link assinado). Vale para todos os cadastros do mesmo e-mail. */
    public function sair(Request $request, Candidatura $candidatura)
    {
        Candidatura::where('email', $candidatura->email)->whereNull('avisos_sair_em')->update(['avisos_sair_em' => now()]);

        return response()->view('vagas.sair');
    }

    /** Painel simples: /vagas/admin?token=SEU_TOKEN (&formato=csv para baixar). */
    public function admin(Request $request)
    {
        $token = (string) config('vagas.admin_token');
        abort_if($token === '' || ! hash_equals($token, (string) $request->query('token')), 404);

        $consulta = Candidatura::latest()->latest('id');

        if ($request->query('formato') === 'csv') {
            $candidaturas = $consulta->get(); // o arquivo leva todos os cadastros

            return response()->streamDownload(function () use ($candidaturas) {
                $out = fopen('php://output', 'w');
                fwrite($out, "\xEF\xBB\xBF");
                fputcsv($out, ['Data', 'Origem', 'Nome', 'E-mail', 'WhatsApp', 'Cidade', 'Escolaridade',
                    'Experiência', 'Dias', 'Período', 'Horas/sem', 'Mensagem', 'Curso (Pix)', 'Pagador', 'Identificador do Pix']);
                foreach ($candidaturas as $c) {
                    fputcsv($out, array_map([$this, 'csvSeguro'], [
                        $c->created_at?->format('d/m/Y H:i'), $c->origem, $c->nome, $c->email, $c->fone, $c->cidade,
                        $c->escolaridade, $c->exp, implode(', ', $c->dias ?? []), $c->turno, $c->horas,
                        $c->msg, $c->curso_status ? $c->cursoSituacao() . ($c->curso_confirmado_em ? ' em ' . $c->curso_confirmado_em->format('d/m/Y H:i') : '') : '', $c->curso_pagador, $c->curso_txid,
                    ]));
                }
                fclose($out);
            }, 'candidaturas.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
        }

        return view('vagas.admin', ['candidaturas' => $consulta->paginate(50)->withQueryString()]);
    }

    /** Evita injeção de fórmula ao abrir o CSV no Excel/Sheets. */
    private function csvSeguro($valor): string
    {
        $valor = (string) $valor;
        return preg_match('/^[=+\-@\t\r]/', $valor) ? "'" . $valor : $valor;
    }
}
