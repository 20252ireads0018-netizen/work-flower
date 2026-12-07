{{-- Script dos cartões de plugins (js/blocos-plugins.js): só os plugins baixados e liberados no plano entram no "+ Bloco". --}}
@php
    $wfPl = [];
    if (auth()->check() && \App\Support\Plugins::tabelasProntas()) {
        $lib = \App\Support\Plugins::liberados(auth()->user());
        if (in_array('artifice', $lib, true)) {
            foreach (\App\Http\Controllers\Plugins\ArtificeController::areas() as $slug => $a) {
                $wfPl[] = ['id' => 'af-' . $slug, 'nome' => 'Artifice · ' . $a['nome'], 'titulo' => $a['nome'], 'cor' => $a['cor'],
                    'src' => route('plugins.artifice.lab', $slug, false)];
            }
        }
        if (in_array('mesa-escrita', $lib, true)) {
            $wfPl[] = ['id' => 'plugin-mesa-escrita', 'nome' => 'Mesa de Escrita', 'cor' => '#a16207', 'src' => route('plugins.mesa-escrita.lab', 'escrita', false)];
        }
        if (in_array('simulacoes', $lib, true)) {
            foreach (\App\Http\Controllers\Plugins\AbasController::abas()['simulacoes']['abas'] as $k => [$nome, $url]) {
                $wfPl[] = ['id' => 'plugin-sim-' . $k, 'nome' => 'Simulações · ' . $nome, 'titulo' => $nome, 'cor' => '#ec4899', 'src' => $url];
            }
        }
        if (in_array('memoria', $lib, true)) {
            foreach (\App\Http\Controllers\Plugins\AbasController::abas()['memoria']['abas'] as $k => [$nome, $rota]) {
                $wfPl[] = ['id' => 'plugin-mem-' . $k, 'nome' => 'Memória · ' . $nome, 'titulo' => 'Memória · ' . $nome, 'cor' => '#2f6f73', 'w' => 620, 'h' => 560, 'src' => route($rota, [], false)];
            }
        }
        if (in_array('agenda', $lib, true)) {
            foreach (\App\Http\Controllers\Plugins\AbasController::abas()['agenda']['abas'] as $k => [$nome, $rota]) {
                $wfPl[] = ['id' => 'plugin-ag-' . $k, 'nome' => 'Agenda · ' . $nome, 'titulo' => $nome, 'cor' => '#0f766e', 'w' => 760, 'h' => 560, 'src' => route($rota, [], false)];
            }
        }
        if (in_array('cobrancas', $lib, true)) {
            foreach (\App\Http\Controllers\Plugins\AbasController::abas()['cobrancas']['abas'] as $k => [$nome, $rota]) {
                $wfPl[] = ['id' => 'plugin-cb-' . $k, 'nome' => 'Cobranças · ' . $nome, 'titulo' => $nome, 'cor' => '#14b8a6', 'w' => 760, 'h' => 560, 'src' => route($rota, [], false)];
            }
        }
        if (in_array('worldbuilder', $lib, true)) {
            $wfPl[] = ['id' => 'plugin-wb-mundos', 'nome' => 'Worldbuilder · Meus mundos', 'titulo' => 'Worldbuilder', 'cor' => '#0ea5e9', 'w' => 820, 'h' => 580, 'src' => route('plugins.worldbuilder.index', [], false)];
        }
        if (in_array('inspiracao', $lib, true)) {
            $wfPl[] = ['id' => 'plugin-inspiracao', 'nome' => 'Canto de Escrita', 'cor' => '#8b5cf6', 'w' => 720, 'h' => 560, 'src' => route('plugins.inspiracao.app', [], false)];
        }
        if (in_array('pixel', $lib, true)) {
            $wfPl[] = ['id' => 'plugin-pixel', 'nome' => 'Pixel', 'cor' => '#f97316', 'w' => 860, 'h' => 600, 'src' => route('plugins.pixel.app', [], false)];
        }
        if (in_array('escritorzinho', $lib, true)) {
            $wfPl[] = ['id' => 'plugin-escritorzinho', 'nome' => 'Escritorzinho', 'cor' => '#e0566b', 'w' => 460, 'h' => 520, 'src' => route('plugins.abrir', 'escritorzinho', false)];
        }
    }
@endphp
<style>
    .bpl { height: 100%; min-height: 0; display: flex; border-top: 2px solid var(--cor); border-radius: .6rem; overflow: hidden; }
    .bpl-moldura { flex: 1; width: 100%; height: 100%; border: 0; background: #07080c; }
    .bpl-vazio { margin: auto; padding: 1rem; text-align: center; font-size: .85rem; color: var(--tinta-2); }
</style>
<script src="{{ asset('js/blocos-plugins.js') }}?v={{ @filemtime(public_path('js/blocos-plugins.js')) }}" data-tipos="{{ json_encode($wfPl) }}"></script>
