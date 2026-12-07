{{-- Script dos cartões de plugins (js/blocos-plugins.js): só os plugins baixados e liberados no plano entram no "+ Bloco". --}}
@php
    $wfPl = [];
    if (auth()->check() && class_exists(\App\Support\Plugins::class) && \App\Support\Plugins::tabelasProntas()) {
        $lib = \App\Support\Plugins::liberados(auth()->user());
        if (in_array('artifice', $lib, true) && \Illuminate\Support\Facades\Route::has('plugins.artifice.lab')) {
            $wfPl['artifice'] = [
                'url' => route('plugins.artifice.lab', '__'),
                'areas' => collect(\App\Http\Controllers\Plugins\ArtificeController::areas())
                    ->map(fn ($a) => ['nome' => $a['nome'], 'glifo' => $a['glifo'], 'cor' => $a['cor']])->all(),
            ];
        }
        if (in_array('escritorzinho', $lib, true)) {
            $wfPl['escritorzinho'] = ['url' => route('plugins.abrir', 'escritorzinho')];
        }
    }
@endphp
<style>
    .bpl { height: 100%; min-height: 0; display: flex; border-top: 2px solid var(--cor); border-radius: .6rem; overflow: hidden; }
    .bpl-moldura { flex: 1; width: 100%; height: 100%; border: 0; background: #07080c; }
    .bpl-vazio { margin: auto; padding: 1rem; text-align: center; font-size: .85rem; color: var(--tinta-2); }
</style>
<script src="{{ asset('js/blocos-plugins.js') }}?v={{ @filemtime(public_path('js/blocos-plugins.js')) }}" data-cfg="{{ json_encode((object) $wfPl) }}"></script>
