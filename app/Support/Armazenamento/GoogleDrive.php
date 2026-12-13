<?php

namespace App\Support\Armazenamento;

use App\Models\ArmazenamentoDestino;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Google Drive pela API REST (sem SDK). Escopo "drive.file": o site só enxerga os arquivos que ele mesmo
 * criou, dentro de uma pasta "Work Flower" no Drive da pessoa.
 *
 * Credenciais do destino: access_token, refresh_token, expira_em (timestamp), email, pasta_id.
 * O app do Google (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET no .env) é criado pelo dono do site.
 */
class GoogleDrive implements Destino
{
    public const ESCOPO = 'https://www.googleapis.com/auth/drive.file openid email';

    private const AUTH  = 'https://accounts.google.com/o/oauth2/v2/auth';
    private const TOKEN = 'https://oauth2.googleapis.com/token';
    private const API   = 'https://www.googleapis.com/drive/v3/files';
    private const UP    = 'https://www.googleapis.com/upload/drive/v3/files';

    /** Pedaço do envio em partes (múltiplo de 256 KB); acima disto não usa o envio simples. */
    public const PEDACO = 8 * 1024 * 1024;

    /** O envio simples (multipart) do Drive aceita até 5 MB; acima de 4 MB já vai em partes. */
    public const SIMPLES = 4 * 1024 * 1024;

    public function __construct(private ArmazenamentoDestino $destino)
    {
    }

    public static function configurado(): bool
    {
        return (string) config('armazenamento.google.client_id') !== '' && (string) config('armazenamento.google.client_secret') !== '';
    }

    /** Endereço de retorno cadastrado no Google: a página de repasse (sem o iss que o mod_security barra) ou a rota direta. */
    public static function retorno(): string
    {
        $relay = (string) config('services.google.relay');

        return $relay !== '' ? $relay . '/drive/' : route('armazenamento.google.retorno');
    }

    public static function urlAutorizacao(string $estado, string $retorno): string
    {
        return self::AUTH . '?' . http_build_query([
            'client_id'     => config('armazenamento.google.client_id'),
            'redirect_uri'  => $retorno,
            'response_type' => 'code',
            'scope'         => self::ESCOPO,
            'access_type'   => 'offline',
            'prompt'        => 'consent',
            'state'         => $estado,
        ]);
    }

    /** Troca o código do retorno pelos tokens. Devolve as credenciais prontas para guardar. */
    public static function trocarCodigo(string $codigo, string $retorno): array
    {
        $r = Http::asForm()->timeout(30)->post(self::TOKEN, [
            'code'          => $codigo,
            'client_id'     => config('armazenamento.google.client_id'),
            'client_secret' => config('armazenamento.google.client_secret'),
            'redirect_uri'  => $retorno,
            'grant_type'    => 'authorization_code',
        ]);
        if (! $r->successful() || ! $r->json('refresh_token')) {
            throw new RuntimeException('O Google não liberou o acesso ao Drive. Tente conectar de novo.');
        }

        // o e-mail vem no id_token (recebido direto do Google por HTTPS, então dá para só ler o conteúdo)
        $email = null;
        $partes = explode('.', (string) $r->json('id_token'));
        if (count($partes) === 3) {
            $dados = json_decode(base64_decode(strtr($partes[1], '-_', '+/')), true);
            $email = is_array($dados) ? ($dados['email'] ?? null) : null;
        }

        return [
            'access_token'  => $r->json('access_token'),
            'refresh_token' => $r->json('refresh_token'),
            'expira_em'     => time() + (int) $r->json('expires_in', 3600),
            'email'         => is_string($email) ? $email : null,
        ];
    }

    /** $pai: subpasta de destino (cartão Google Drive); sem ela, a pasta "Work Flower". */
    public function enviar(string $caminho, string $conteudo, string $mime, ?string $pai = null): string
    {
        if (strlen($conteudo) > self::SIMPLES) {
            return $this->enviarEmPartes($caminho, $conteudo, $mime, $pai);
        }

        $limite = 'wf' . bin2hex(random_bytes(8));
        $meta = json_encode(['name' => str_replace('/', '-', ltrim($caminho, '/')), 'parents' => [$pai ?: $this->pasta()]]);
        $corpo = "--{$limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{$meta}\r\n"
               . "--{$limite}\r\nContent-Type: {$mime}\r\n\r\n{$conteudo}\r\n--{$limite}--";

        $r = $this->http()->withBody($corpo, 'multipart/related; boundary=' . $limite)
            ->post(self::UP . '?uploadType=multipart&fields=id');
        $this->conferir($r, 'enviar o arquivo');

        return (string) $r->json('id');
    }

    /**
     * Envio "resumable" do Drive: abre uma sessão e manda pedaços de 8 MB (múltiplo de 256 KB, como a API pede).
     * O envio simples (multipart) do Drive só aceita até 5 MB.
     */
    private function enviarEmPartes(string $caminho, string $conteudo, string $mime, ?string $pai = null): string
    {
        $total = strlen($conteudo);
        $r = $this->http()->withHeaders(['X-Upload-Content-Type' => $mime, 'X-Upload-Content-Length' => (string) $total])
            ->post(self::UP . '?uploadType=resumable&fields=id', [
                'name'    => str_replace('/', '-', ltrim($caminho, '/')),
                'parents' => [$pai ?: $this->pasta()],
            ]);
        $this->conferir($r, 'começar o envio em partes');
        $sessao = $r->header('Location');
        if (! $sessao) throw new RuntimeException('O Google Drive não abriu o envio em partes.');

        for ($ini = 0; $ini < $total; $ini += self::PEDACO) {
            $pedaco = substr($conteudo, $ini, self::PEDACO);
            $fim = $ini + strlen($pedaco) - 1;
            $r = Http::withToken($this->token())->timeout(120)->withOptions(['allow_redirects' => false])
                ->withHeaders(['Content-Range' => "bytes {$ini}-{$fim}/{$total}"])
                ->withBody($pedaco, $mime)->put($sessao);
            if ($r->status() === 308) continue; // pedaço recebido, falta o resto
            $this->conferir($r, 'enviar o arquivo');

            return (string) $r->json('id');
        }

        throw new RuntimeException('O Google Drive não confirmou o fim do envio.');
    }

    public function baixar(string $remoto): string
    {
        $r = $this->http()->get(self::API . '/' . rawurlencode($remoto), ['alt' => 'media']);
        $this->conferir($r, 'baixar o arquivo');

        return $r->body();
    }

    /** Arquivos que o próprio Google converte em Documento (para tirar o texto): PDF e documentos do Office/LibreOffice. */
    public const CONVERTIVEIS = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'application/vnd.oasis.opendocument.text',
        'application/rtf',
        'text/rtf',
    ];

    /**
     * Texto puro de um arquivo do Drive: Documento Google é exportado; .txt/.md baixado; PDF e Word são
     * copiados como Documento Google (o próprio Google lê o PDF, com OCR se for imagem), exportados e a cópia apagada.
     */
    public function texto(string $id, string $mime): string
    {
        if ($mime === 'application/vnd.google-apps.document') {
            return $this->exportar($id, 'text/plain');
        }
        if (! in_array($mime, self::CONVERTIVEIS, true)) {
            return $this->baixar($id);
        }
        $r = $this->http()->post(self::API . '/' . rawurlencode($id) . '/copy?fields=id', [
            'name'     => 'Work Flower · leitura temporária',
            'mimeType' => 'application/vnd.google-apps.document',
            'parents'  => [$this->pasta()],
        ]);
        $this->conferir($r, 'ler o arquivo');
        $copia = (string) $r->json('id');
        try {
            return $this->exportar($copia, 'text/plain');
        } finally {
            try { $this->http()->delete(self::API . '/' . rawurlencode($copia)); } catch (\Throwable $e) {}
        }
    }

    /** HTML de um arquivo do Drive (Documento Google exportado; PDF e Word convertidos numa cópia temporária). */
    public function html(string $id, string $mime): string
    {
        if ($mime === 'application/vnd.google-apps.document') {
            return $this->exportar($id, 'text/html');
        }
        if (! in_array($mime, self::CONVERTIVEIS, true)) {
            return nl2br(e($this->baixar($id)));
        }
        $r = $this->http()->post(self::API . '/' . rawurlencode($id) . '/copy?fields=id', [
            'name'     => 'Work Flower · leitura temporária',
            'mimeType' => 'application/vnd.google-apps.document',
            'parents'  => [$this->pasta()],
        ]);
        $this->conferir($r, 'ler o arquivo');
        $copia = (string) $r->json('id');
        try {
            return $this->exportar($copia, 'text/html');
        } finally {
            try { $this->http()->delete(self::API . '/' . rawurlencode($copia)); } catch (\Throwable $e) {}
        }
    }

    /** Documento Google novo a partir de HTML (o Drive converte). Devolve id e link. */
    public function criarDocDeHtml(string $nome, string $html, ?string $pai = null): array
    {
        $limite = 'wf' . bin2hex(random_bytes(8));
        $meta = json_encode(['name' => $nome, 'mimeType' => 'application/vnd.google-apps.document', 'parents' => [$pai ?: $this->pasta()]]);
        $corpo = "--{$limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{$meta}\r\n"
               . "--{$limite}\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n{$html}\r\n--{$limite}--";
        $r = $this->http()->withBody($corpo, 'multipart/related; boundary=' . $limite)
            ->post(self::UP . '?uploadType=multipart&fields=id,webViewLink');
        $this->conferir($r, 'criar o documento');

        return ['id' => (string) $r->json('id'), 'link' => $r->json('webViewLink')];
    }

    /** Troca o conteúdo de um Documento Google (feito pelo Work Flower) pelo HTML dado. */
    public function atualizarDocDeHtml(string $id, string $html): array
    {
        $r = $this->http()->withBody($html, 'text/html; charset=UTF-8')
            ->patch(self::UP . '/' . rawurlencode($id) . '?uploadType=media&fields=id,webViewLink');
        $this->conferir($r, 'salvar o documento');

        return ['id' => (string) $r->json('id'), 'link' => $r->json('webViewLink')];
    }

    public function apagar(string $remoto): void
    {
        $r = $this->http()->delete(self::API . '/' . rawurlencode($remoto));
        if ($r->status() !== 404) $this->conferir($r, 'apagar o arquivo');
    }

    public function testar(): void
    {
        $this->pasta();
    }

    public function urlTemporaria(string $remoto, int $segundos = 300): ?string
    {
        return null; // o Drive exige o token: o site repassa o arquivo
    }

    /**
     * Arquivos da pasta "Work Flower" (cartão Google Drive do quadro). Com o escopo drive.file o site só enxerga o
     * que ele mesmo criou ali: backups, cartões enviados e arquivos levados pelo Armazenamento.
     *
     * @return list<array{id: string, nome: string, mime: string, tamanho: ?int, modificado: ?string, link: ?string, icone: ?string, miniatura: ?string}>
     */
    public function listar(string $busca = '', int $max = 200, ?string $pasta = null, bool $lixeira = false): array
    {
        // lixeira: tudo o que o site enxerga e está na lixeira (o drive.file já limita aos arquivos do site)
        $q = $lixeira ? 'trashed = true' : "'" . self::aspas($pasta ?: $this->pasta()) . "' in parents and trashed = false";
        if ($busca !== '') {
            $q .= " and name contains '" . self::aspas(mb_substr($busca, 0, 80)) . "'";
        }
        $r = $this->http()->get(self::API, [
            'q'        => $q,
            // pastas primeiro, depois os mais recentes
            'orderBy'  => 'folder,modifiedTime desc',
            'pageSize' => min(200, $max),
            'fields'   => 'files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,thumbnailLink)',
        ]);
        $this->conferir($r, $lixeira ? 'listar a lixeira' : 'listar a pasta Work Flower');

        return array_map(fn ($f) => [
            'id'         => (string) $f['id'],
            'nome'       => (string) ($f['name'] ?? ''),
            'mime'       => (string) ($f['mimeType'] ?? ''),
            'tamanho'    => isset($f['size']) ? (int) $f['size'] : null,
            'modificado' => $f['modifiedTime'] ?? null,
            'link'       => $f['webViewLink'] ?? null,
            'icone'      => $f['iconLink'] ?? null,
            'miniatura'  => $f['thumbnailLink'] ?? null,
        ], (array) $r->json('files', []));
    }

    /** Nome, tipo, tamanho e link de um arquivo. */
    public function info(string $id): array
    {
        $r = $this->http()->get(self::API . '/' . rawurlencode($id), ['fields' => 'id,name,mimeType,size,webViewLink,trashed,parents']);
        $this->conferir($r, 'abrir o arquivo');

        return (array) $r->json();
    }

    /** Documento/planilha/apresentação do Google convertido (text/plain, text/csv...). */
    public function exportar(string $id, string $mime): string
    {
        $r = $this->http()->get(self::API . '/' . rawurlencode($id) . '/export', ['mimeType' => $mime]);
        $this->conferir($r, 'converter o arquivo');

        return $r->body();
    }

    /** Muda o nome de um arquivo da pasta. */
    public function renomear(string $id, string $nome): void
    {
        $r = $this->http()->patch(self::API . '/' . rawurlencode($id) . '?fields=id', ['name' => $nome]);
        $this->conferir($r, 'renomear o arquivo');
    }

    /* ---------------- cartão Google Drive: pastas, arquivos novos do Google, mover e lixeira ---------------- */

    public const PASTA = 'application/vnd.google-apps.folder';

    /** Id da pasta "Work Flower" (raiz do cartão). */
    public function raiz(): string
    {
        return $this->pasta();
    }

    /**
     * Todas as pastas que o site enxerga (a "Work Flower" e as criadas dentro dela), para escolher o destino ao mover.
     *
     * @return list<array{id: string, nome: string, pai: ?string}>
     */
    public function pastas(): array
    {
        $r = $this->http()->get(self::API, [
            'q'        => "mimeType = '" . self::PASTA . "' and trashed = false",
            'orderBy'  => 'name',
            'pageSize' => 200,
            'fields'   => 'files(id,name,parents)',
        ]);
        $this->conferir($r, 'listar as pastas');

        return array_map(fn ($f) => ['id' => (string) $f['id'], 'nome' => (string) ($f['name'] ?? ''), 'pai' => $f['parents'][0] ?? null],
            (array) $r->json('files', []));
    }

    /** Pasta ou arquivo vazio do Google (Documento, Planilha, Apresentação) dentro de $pai. Devolve id, nome, mime e link. */
    public function criar(string $nome, string $mime, ?string $pai = null): array
    {
        $r = $this->http()->post(self::API . '?fields=id,name,mimeType,webViewLink', [
            'name'     => $nome,
            'mimeType' => $mime,
            'parents'  => [$pai ?: $this->pasta()],
        ]);
        $this->conferir($r, $mime === self::PASTA ? 'criar a pasta' : 'criar o arquivo');

        return ['id' => (string) $r->json('id'), 'nome' => (string) $r->json('name'), 'mime' => (string) $r->json('mimeType'), 'link' => $r->json('webViewLink')];
    }

    /** Tira o arquivo das pastas atuais e põe em $para. */
    public function mover(string $id, string $para): void
    {
        $r = $this->http()->get(self::API . '/' . rawurlencode($id), ['fields' => 'parents']);
        $this->conferir($r, 'abrir o arquivo');
        $antes = implode(',', (array) $r->json('parents', []));

        $q = http_build_query(array_filter(['addParents' => $para, 'removeParents' => $antes, 'fields' => 'id']));
        $r = $this->http()->withBody('{}', 'application/json')->patch(self::API . '/' . rawurlencode($id) . '?' . $q);
        $this->conferir($r, 'mover o arquivo');
    }

    /** Manda para a lixeira do Drive (true) ou tira de lá (false). */
    public function lixeira(string $id, bool $jogar): void
    {
        $r = $this->http()->patch(self::API . '/' . rawurlencode($id) . '?fields=id', ['trashed' => $jogar]);
        $this->conferir($r, $jogar ? 'mandar para a lixeira' : 'restaurar o arquivo');
    }

    private static function aspas(string $s): string
    {
        return str_replace(['\\', "'"], ['\\\\', "\\'"], $s);
    }

    /** Token de acesso atual (escopo drive.file) para o seletor do Google abrir no navegador da própria pessoa. */
    public function tokenParaSeletor(): string
    {
        return $this->token();
    }

    /** Tira a permissão do site no Google (ao desconectar). Falha aqui não impede desconectar. */
    public function revogar(): void
    {
        $token = $this->destino->credenciais['refresh_token'] ?? null;
        if ($token) {
            try { Http::asForm()->timeout(10)->post('https://oauth2.googleapis.com/revoke', ['token' => $token]); } catch (\Throwable $e) {}
        }
    }

    // ---------------------------------------------------------------- interno

    private function http()
    {
        return Http::withToken($this->token())->timeout(120);
    }

    /** Token de acesso válido, renovando com o refresh_token quando falta menos de um minuto. */
    private function token(): string
    {
        $c = $this->destino->credenciais ?? [];
        if (! empty($c['access_token']) && (int) ($c['expira_em'] ?? 0) > time() + 60) {
            return $c['access_token'];
        }
        if (empty($c['refresh_token'])) {
            throw new RuntimeException('A conexão com o Google Drive expirou. Conecte de novo.');
        }

        $r = Http::asForm()->timeout(30)->post(self::TOKEN, [
            'client_id'     => config('armazenamento.google.client_id'),
            'client_secret' => config('armazenamento.google.client_secret'),
            'refresh_token' => $c['refresh_token'],
            'grant_type'    => 'refresh_token',
        ]);
        if (! $r->successful() || ! $r->json('access_token')) {
            throw new RuntimeException('O Google recusou renovar o acesso ao Drive (a permissão pode ter sido tirada). Conecte de novo.');
        }

        $c['access_token'] = $r->json('access_token');
        $c['expira_em']    = time() + (int) $r->json('expires_in', 3600);
        $this->guardar($c);

        return $c['access_token'];
    }

    /** Id da pasta "Work Flower" no Drive, criada na primeira vez. */
    private function pasta(): string
    {
        $c = $this->destino->credenciais ?? [];
        if (! empty($c['pasta_id'])) return $c['pasta_id'];

        $r = $this->http()->post(self::API . '?fields=id', [
            'name'     => 'Work Flower',
            'mimeType' => 'application/vnd.google-apps.folder',
        ]);
        $this->conferir($r, 'criar a pasta Work Flower');

        $c = $this->destino->credenciais ?? [];
        $c['pasta_id'] = (string) $r->json('id');
        $this->guardar($c);

        return $c['pasta_id'];
    }

    private function guardar(array $c): void
    {
        $this->destino->credenciais = $c;
        if ($this->destino->exists) $this->destino->save();
    }

    private function conferir(Response $r, string $acao): void
    {
        if ($r->successful()) return;

        $motivo = $r->json('error.message') ?: 'HTTP ' . $r->status();
        throw new RuntimeException('O Google Drive recusou ' . $acao . ' (' . mb_substr((string) $motivo, 0, 120) . ').');
    }
}
