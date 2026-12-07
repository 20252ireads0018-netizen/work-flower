@extends('plugins.memoria.layout')
@section('titulo', 'Revisar hoje')
@section('conteudo')
<div class="estreita">
    <div class="cabeca">
        <div>
            <h1>Para revisar hoje</h1>
            <p>Cada texto que você faz volta depois de um intervalo que cresce quando você acerta (8 horas, 1 dia, 6 dias, semanas…) e encurta quando esquece. Na revisão você escreve sem reler antes.</p>
        </div>
    </div>

    @forelse($vencidas as $r)
        @php($t = \App\Plugins\Memoria\Acervo::achar($r->trecho))
        <a class="cartao" href="{{ route('plugins.memoria.texto', ['slug' => $t['slug'], 'modo' => 'revisao']) }}" style="margin-bottom:10px;display:flex;justify-content:space-between;gap:12px;align-items:center">
            <span>
                <b style="font-family:var(--serif)">{{ $t['obra'] }}</b><br>
                <span class="peq suave">{{ $t['autor'] }} · venceu {{ $r->proxima_em->diffForHumans() }} · última nota {{ $r->ultima_nota }}</span>
            </span>
            <span class="chip ferrugem">caixa {{ $r->caixa() }}</span>
        </a>
    @empty
        <div class="cartao">
            <h3>Nada vencido agora.</h3>
            <p class="suave" style="margin:0">Faça um <a href="{{ route('plugins.memoria.textos') }}">texto novo</a> ou um <a href="{{ route('plugins.memoria.coringas') }}">exercício</a>. Os textos que você fizer entram aqui quando chegar a hora.</p>
        </div>
    @endforelse

    @if($proximas->isNotEmpty())
        <h2 style="margin-top:34px">Próximas revisões</h2>
        <table class="tabela">
            <thead><tr><th>Texto</th><th>Quando</th><th>Caixa</th></tr></thead>
            <tbody>
            @foreach($proximas as $r)
                @php($t = \App\Plugins\Memoria\Acervo::achar($r->trecho))
                <tr>
                    <td><a href="{{ route('plugins.memoria.texto', $t['slug']) }}">{{ $t['obra'] }}</a><br><small class="suave">{{ $t['autor'] }}</small></td>
                    <td>{{ $r->proxima_em->translatedFormat('d/m H:i') }}<br><small class="suave">{{ $r->proxima_em->diffForHumans() }}</small></td>
                    <td>{{ $r->caixa() }} de 5</td>
                </tr>
            @endforeach
            </tbody>
        </table>
    @endif
</div>
@endsection
