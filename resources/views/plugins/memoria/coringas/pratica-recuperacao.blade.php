@extends('plugins.memoria.coringas._base')
@section('jogo')
@php($lacunas = collect($dados['partes'])->filter(fn ($p) => isset($p['lacuna']))->count())
<div style="width:100%">
    <p style="text-align:left">
        @if($dados['estudado'])
            Um trecho que você já estudou: <b>{{ $dados['obra'] }}</b>, de {{ $dados['autor'] }}. Complete as {{ $lacunas }} lacunas de memória; a primeira letra está na lacuna.
        @else
            Trecho de <b>{{ $dados['obra'] }}</b>, de {{ $dados['autor'] }}. Complete as {{ $lacunas }} lacunas; a primeira letra está na lacuna. Funciona melhor com textos que você já fez: depois de estudar alguns, eles passam a aparecer aqui.
        @endif
    </p>
    <div class="lacunas" data-texto>
        @foreach($dados['partes'] as $i => $p)
            @if(isset($p['lacuna']))<input type="text" data-alvo="{{ $p['lacuna'] }}" placeholder="{{ mb_substr($p['lacuna'], 0, 1) }}…" size="{{ max(4, mb_strlen($p['lacuna'])) }}" autocomplete="off" autocapitalize="off" aria-label="lacuna">{{ $p['resto'] }}@else{!! nl2br(e($p['texto'])) !!}@endif
        @endforeach
    </div>
    <div class="botoes" style="margin-top:16px;justify-content:center">
        <button class="btn btn-grande" data-ok>Conferir</button>
        <a class="btn btn-leve" href="{{ route('plugins.memoria.texto', $dados['slug']) }}">Estudar este texto</a>
    </div>
    <div data-res style="margin-top:16px"></div>
</div>
@endsection
@push('scripts')
<script>
(function () {
    const M = MEMORIA, palco = document.getElementById('palco');
    palco.querySelector('[data-ok]').onclick = e => {
        const campos = [...palco.querySelectorAll('[data-alvo]')];
        let certos = 0;
        campos.forEach(c => {
            const ok = M.normalizar(c.value) === M.normalizar(c.dataset.alvo) || M.casa(c.value, c.dataset.alvo) && M.normalizar(c.value).length >= M.normalizar(c.dataset.alvo).length - 1;
            c.classList.add(ok ? 'ok' : 'no');
            if (!ok) c.value = c.dataset.alvo;
            c.disabled = true;
            if (ok) certos++;
        });
        e.target.remove();
        M.resultado(palco.querySelector('[data-res]'), 'pratica-recuperacao', 100 * certos / campos.length, { certos, total: campos.length, trecho: @json($dados['slug']) },
            `<p>${certos} de ${campos.length}. No estudo de Roediger e Karpicke (2006), quem fez testes lembrou bem mais uma semana depois do que quem só releu, mesmo tendo lido menos vezes.</p>`);
    };
})();
</script>
@endpush
