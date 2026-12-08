@extends('plugins.artifice.base')
@php($rp = $rp ?? 'plugins.artifice.')
@section('titulo', $area['ferramenta'])
@section('classe_main', 'lab-main')
@section('classe_body', 'modo-lab')

@push('head')
<script>
    // janela pequena (cartão do quadro ou aba estreita): modo compacto, só palco e o essencial na barra
    (function () {
        var h = document.documentElement;
        function medir() { h.classList.toggle('lab-compacto', innerWidth < 760 || (window.top !== window.self && innerHeight < 560)); }
        medir(); addEventListener('resize', medir);
    })();
</script>
<script type="importmap">
{ "imports": {
    "three": "{{ asset('plugin-artifice/js/vendor/three/three.module.min.js') }}",
    "three/addons/OrbitControls.js": "{{ asset('plugin-artifice/js/vendor/three/OrbitControls.js') }}",
    "lab-comum": "{{ asset('plugin-artifice/js/lab/comum.js') }}?v={{ @filemtime(public_path('plugin-artifice/js/lab/comum.js')) }}"
    {{-- módulos auxiliares da área (./{area}-*.js) com versão pela data do arquivo, para o cache não servir versão velha --}}
    @foreach (glob(public_path('plugin-artifice/js/lab/'.$slug.'-*.js')) ?: [] as $mod)
    ,"{{ asset('plugin-artifice/js/lab/'.basename($mod)) }}": "{{ asset('plugin-artifice/js/lab/'.basename($mod)) }}?v={{ filemtime($mod) }}"
    @endforeach
} }
</script>
@endpush

@section('conteudo')
<div class="lab" id="lab"
     data-area="{{ $slug }}"
     data-listar="{{ route($rp.'listar', $slug) }}"
     data-salvar="{{ route($rp.'salvar', $slug) }}"
     data-base="{{ url(str_replace('.', '/', $rp).'lab/'.$slug.'/projetos') }}"
     data-todos="{{ route('plugins.abrir', ($pena ?? false) ? 'mesa-escrita' : 'artifice') }}"
     data-galeria="{{ route('plugins.abrir', ($pena ?? false) ? 'mesa-escrita' : 'artifice') }}"
     data-preencher="{{ route($rp.'preencher', $slug) }}"
     data-publica="{{ url('/plugins/artifice/__') }}"
     >
    <div class="lab-barra">
        <a href="{{ route('plugins.abrir', ($pena ?? false) ? 'mesa-escrita' : 'artifice') }}" target="_top" class="lab-voltar" title="Voltar para o Artifice">←</a>
        <button type="button" class="botao-aprender" aria-pressed="false" title="Explica termos e fórmulas, reduz o texto e mostra tutoriais ao passar o mouse"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 4 2 9l10 5 10-5-10-5Z M6 11v4c0 1.7 2.7 3 6 3s6-1.3 6-3v-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg><span>Aprendizado</span></button>
        <div class="lab-titulo">
            <span class="mono pequeno"><span class="acento">{{ $area['glifo'] }}</span> laboratório · {{ mb_strtolower($area['nome']) }}</span>
            <strong>{{ $area['ferramenta'] }}</strong>
        </div>
        @isset($publico)
            <div class="lab-projeto">
                <span class="pequeno">de <strong>{{ $publico['autor'] }}</strong> · somente leitura</span>
                <input id="lab-nome" maxlength="120" aria-label="Nome do laboratório">
                <button class="botao botao-fantasma botao-pequeno" id="lab-exportar" type="button">Baixar arquivo</button>
                <button class="botao botao-pequeno" id="lab-copiar" type="button">Copiar para meus laboratórios</button>
            </div>
        @else
            <div class="lab-projeto">
                <input id="lab-nome" maxlength="120" placeholder="Laboratório sem título" aria-label="Nome do laboratório">
                <select id="lab-lista" aria-label="Trocar de laboratório"><option value="">Meus laboratórios…</option></select>
                <button class="botao botao-fantasma botao-pequeno" id="lab-novo" type="button">Novo</button>
                <button class="botao botao-pequeno" id="lab-salvar" type="button">Salvar</button>
                <button class="botao botao-fantasma botao-pequeno lab-so-compacto" id="lab-bt-painel" type="button" title="Mostrar ou esconder as opções" aria-label="Opções" aria-expanded="false">☰</button>
                <button class="botao botao-fantasma botao-pequeno" id="lab-mais" type="button" title="Exportar, importar, compartilhar" aria-label="Mais opções">⋯</button>
                <button class="botao botao-fantasma botao-pequeno lab-perigo" id="lab-excluir" type="button" hidden>Excluir</button>
            </div>
        @endisset
    </div>
    <div class="lab-corpo">
        <div class="lab-palco" id="palco">@yield('lab_palco')</div>
        <aside class="lab-painel" id="painel">@yield('lab_painel')</aside>
    </div>
    <div class="lab-toast" id="lab-toast" role="status" aria-live="polite"></div>
</div>
@isset($publico)
<script type="application/json" id="lab-projeto-json">{!! json_encode(['titulo' => $publico['titulo'], 'dados' => $publico['dados']], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) !!}</script>
@endisset
@endsection

@push('scripts')
<script src="{{ asset('plugin-artifice/js/lab/dicas.js') }}?v={{ @filemtime(public_path('plugin-artifice/js/lab/dicas.js')) }}" defer></script>
<script type="module" src="{{ asset('plugin-artifice/js/lab/'.$slug.'.js') }}?v={{ @filemtime(public_path('plugin-artifice/js/lab/'.$slug.'.js')) }}"></script>
@endpush
