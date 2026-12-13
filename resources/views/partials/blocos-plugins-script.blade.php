{{-- Script dos cartões de plugins (js/blocos-plugins.js): só os plugins baixados e liberados no plano entram no "+ Bloco". --}}
@php
    // Cada plugin vira um grupo próprio no "+ Bloco" (campo 'grupo'). Endereços completos (com o /work-flower da hospedagem).
    $wfPl = [];
    if (auth()->check() && \App\Support\Plugins::tabelasProntas()) {
        $lib = \App\Support\Plugins::liberados(auth()->user());
        $abas = \App\Http\Controllers\Plugins\AbasController::abas();
        $add = function (string $pl, string $id, string $nome, string $src, array $extra = []) use (&$wfPl) {
            $c = \App\Support\Plugins::CATALOGO[$pl] ?? [];
            $grupo = $c['nome'] ?? $pl;
            if (empty($extra['loja']) && $nome !== $grupo) {
                $nome = $grupo . ' · ' . $nome;
            }
            $wfPl[] = ['id' => $id, 'nome' => $nome, 'titulo' => $nome, 'grupo' => $c['nome'] ?? $pl, 'cor' => $c['cor'] ?? '#7c3aed', 'src' => $src] + $extra;
        };
        foreach (\App\Support\Plugins::CATALOGO as $pl => $c) {
            if (! in_array($pl, $lib, true)) {
                if (! empty($c['pronto'])) {
                    $add($pl, 'plugin-loja-' . $pl, '⤓ Baixar ' . $c['nome'], route('plugins.index') . '#plugin-' . $pl, ['loja' => true]);
                }
                continue;
            }
            switch ($pl) {
                case 'artifice':
                    foreach (\App\Http\Controllers\Plugins\ArtificeController::areasArtifice() as $slug => $a) {
                        $add($pl, 'af-' . $slug, $a['nome'], route('plugins.artifice.lab', $slug), ['cor' => $a['cor']]);
                    }
                    $add($pl, 'af-blocos', 'Programar com blocos', route('plugins.artifice.blocos'), ['w' => 1000, 'h' => 640]);
                    break;
                case 'mesa-escrita':
                    $add($pl, 'plugin-mesa-escrita', 'Mesa', route('plugins.mesa-escrita.lab', 'escrita'));
                    $add($pl, 'plugin-livro', 'Livro', route('plugins.livro.app'), ['w' => 1100, 'h' => 700]);
                    break;
                case 'escritorzinho':
                    $add($pl, 'plugin-escritorzinho', 'Escritorzinho', route('plugins.abrir', 'escritorzinho'), ['w' => 460, 'h' => 520]);
                    break;
                case 'pixel':
                    $add($pl, 'plugin-pixel', 'Pixel', route('plugins.pixel.app'), ['w' => 860, 'h' => 600]);
                    break;
                case 'diagramas':
                    $add($pl, 'plugin-diagramas', 'Editor UML', route('plugins.diagramas.app'), ['w' => 980, 'h' => 620]);
                    break;
                case 'telas':
                    $add($pl, 'plugin-telas', 'Editor', route('plugins.telas.app'), ['w' => 1040, 'h' => 660]);
                    break;
                case 'animacao':
                    $add($pl, 'plugin-animacao', 'Estúdio', route('plugins.animacao.app'), ['w' => 1000, 'h' => 660]);
                    break;
                case 'navegador':
                    $add($pl, 'plugin-navegador', 'Abas da web', route('plugins.navegador.app'), ['w' => 900, 'h' => 600]);
                    break;
                case 'simulacoes':
                    foreach ($abas['simulacoes']['abas'] as $k => [$nome, $url]) {
                        $add($pl, 'plugin-sim-' . $k, $nome, url($url));
                    }
                    break;
                default:
                    $pref = ['memoria' => 'mem', 'agenda' => 'ag', 'cobrancas' => 'cb', 'worldbuilder' => 'wb'][$pl] ?? null;
                    if ($pref && isset($abas[$pl])) {
                        foreach ($abas[$pl]['abas'] as $k => [$nome, $rota]) {
                            $add($pl, 'plugin-' . $pref . '-' . $k, $nome, route($rota), ['w' => 760, 'h' => 560]);
                        }
                    }
            }
        }
    }
@endphp
<style>
    .bpl { height: 100%; min-height: 0; display: flex; border-top: 2px solid var(--cor); border-radius: .6rem; overflow: hidden; }
    .bpl-moldura { flex: 1; width: 100%; height: 100%; border: 0; background: #07080c; }
    .bpl-vazio { margin: auto; padding: 1rem; text-align: center; font-size: .85rem; color: var(--tinta-2); }
</style>
<script src="{{ asset('js/blocos-plugins.js') }}?v={{ @filemtime(public_path('js/blocos-plugins.js')) }}" data-tipos="{{ json_encode($wfPl) }}"></script>
