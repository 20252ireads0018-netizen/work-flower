<?php

namespace App\Http\Controllers\Plugins;

use App\Http\Controllers\Controller;
use App\Models\ArmazenamentoDestino;
use App\Support\Armazenamento\GoogleDrive;
use App\Support\Plugins;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

/**
 * Mesa de Escrita ligada a um arquivo do Google Drive.
 *  GET  /plugins/mesa-escrita/drive/abrir?id=...   → {nome, html} do Documento, PDF ou Word escolhido
 *  POST /plugins/mesa-escrita/drive/salvar         → grava numa CÓPIA ("nome (Mesa de Escrita)"), nunca no original.
 * A primeira gravação cria a cópia; as seguintes atualizam a mesma cópia (guardada por arquivo de origem).
 */
class MesaDriveController extends Controller
{
    private const ID = '/^[A-Za-z0-9_-]{10,100}$/';

    public function abrir(Request $request): JsonResponse
    {
        $id = (string) $request->query('id', '');
        abort_unless(preg_match(self::ID, $id), 422);
        $drive = $this->drive($request);
        if (! $drive) {
            return response()->json(['ok' => false, 'erro' => 'Conecte o Google Drive em Armazenamento primeiro.'], 422);
        }
        try {
            $info = $drive->info($id);
            $mime = (string) ($info['mimeType'] ?? '');
            if (! InspiracaoDinamicaController::legivel($mime)) {
                return response()->json(['ok' => false, 'erro' => 'A Mesa abre Documentos Google, PDF, Word, .txt e .md.'], 422);
            }
            $html = $drive->html($id, $mime);
        } catch (Throwable $e) {
            return response()->json(['ok' => false, 'erro' => 'Não consegui abrir o arquivo: '.$e->getMessage()], 422);
        }
        $copias = (array) Plugins::ler($request->user(), 'mesa-escrita', 'drive-copias', []);

        return response()->json([
            'ok' => true,
            'nome' => (string) ($info['name'] ?? 'Documento'),
            'html' => self::corpo($html),
            'copia' => $copias[$id] ?? null,
        ]);
    }

    public function salvar(Request $request): JsonResponse
    {
        $d = $request->validate([
            'origem' => ['required', 'string', 'regex:'.self::ID],
            'nome' => ['required', 'string', 'max:200'],
            'html' => ['required', 'string', 'max:5000000'],
        ]);
        $drive = $this->drive($request);
        if (! $drive) {
            return response()->json(['ok' => false, 'erro' => 'Conecte o Google Drive em Armazenamento primeiro.'], 422);
        }
        $u = $request->user();
        $copias = (array) Plugins::ler($u, 'mesa-escrita', 'drive-copias', []);
        $html = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'.$d['html'].'</body></html>';
        try {
            $r = null;
            if (! empty($copias[$d['origem']]['id'])) {
                try {
                    $r = $drive->atualizarDocDeHtml($copias[$d['origem']]['id'], $html);
                } catch (Throwable) {
                    $r = null; // cópia apagada no Drive: cria outra
                }
            }
            $r ??= $drive->criarDocDeHtml(preg_replace('/\.(pdf|docx?|txt|md)$/i', '', $d['nome']).' (Mesa de Escrita)', $html);
        } catch (Throwable $e) {
            return response()->json(['ok' => false, 'erro' => 'Não consegui salvar no Drive: '.$e->getMessage()], 422);
        }
        $copias[$d['origem']] = ['id' => $r['id'], 'link' => $r['link'], 'em' => now()->toIso8601String()];
        Plugins::gravar($u, 'mesa-escrita', 'drive-copias', array_slice($copias, -200, null, true));

        return response()->json(['ok' => true, 'copia' => $copias[$d['origem']]]);
    }

    private function drive(Request $request): ?GoogleDrive
    {
        $destino = ArmazenamentoDestino::where('user_id', $request->user()->id)->where('tipo', 'gdrive')->orderBy('id')->first();

        return $destino && GoogleDrive::configurado() ? new GoogleDrive($destino) : null;
    }

    /** Só o miolo do <body> (o editor da Mesa limpa o resto por lista branca ao abrir). */
    private static function corpo(string $html): string
    {
        if (preg_match('~<body[^>]*>(.*)</body>~is', $html, $m)) {
            $html = $m[1];
        }

        return mb_substr($html, 0, 3000000);
    }
}
