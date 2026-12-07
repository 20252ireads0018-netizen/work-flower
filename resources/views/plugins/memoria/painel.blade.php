@extends('plugins.memoria.layout')
@section('titulo', 'Seu painel')
@section('conteudo')
@php($tipos = config('plugin_memoria.tipos'))
@php($nomes = collect(config('plugin_memoria.coringas'))->map->nome->put('texto', 'Texto'))
<div class="cabeca">
    <div>
        <h1>Olá, {{ $u->exibicao() }}</h1>
        <p>Nível {{ $nivel['nivel'] }} · faltam {{ $nivel['faltam'] }} pontos para o nível {{ $nivel['nivel'] + 1 }}</p>
        <div class="progresso" style="max-width:360px"><i style="width:{{ round($nivel['fracao'] * 100) }}%"></i></div>
    </div>
    <div class="botoes">
        @if($vencidas)
            <a class="btn btn-ferrugem" href="{{ route('plugins.memoria.revisar') }}">Revisar {{ $vencidas }} {{ $vencidas === 1 ? 'texto' : 'textos' }}</a>
        @endif
        <a class="btn" href="{{ route('plugins.memoria.texto', \App\Plugins\Memoria\Acervo::todos()->random()['slug']) }}">Texto ao acaso</a>
    </div>
</div>

<div class="kpis">
    <div class="kpi"><b>{{ number_format($u->pontos, 0, ',', '.') }}</b><span>pontos</span></div>
    <div class="kpi"><b style="color:var(--ferrugem)">{{ $u->sequenciaAtual() }}</b><span>dias seguidos (recorde {{ $u->melhor_sequencia }})</span></div>
    <div class="kpi"><b>{{ $estudados }}</b><span>textos na revisão espaçada</span></div>
</div>

<div class="grade-2">
    <div class="cartao">
        <h3>Pontos nos últimos 14 dias</h3>
        @php($max = max(1, $grafico->max('pontos')))
        <div class="barras" role="img" aria-label="Pontos por dia">
            @foreach($grafico as $d)
                <div title="{{ $d['dia'] }}: {{ $d['pontos'] }} pontos"><i style="height:{{ round(100 * $d['pontos'] / $max) }}%"></i><small>{{ $d['sem'] }}</small></div>
            @endforeach
        </div>
    </div>
    <div class="cartao">
        <h3>Por tipo de memória</h3>
        <p class="peq suave">Nota média e número de treinos.</p>
        <div class="tipos">
            @foreach($tipos as $k => $tp)
                @php($s = $porTipo[$k] ?? null)
                <div class="tipo-linha">
                    <span>{{ $tp['nome'] }}</span>
                    <span class="trilho"><i style="width:{{ $s ? round($s->media) : 0 }}%;background:{{ $tp['cor'] }}"></i></span>
                    <span class="peq suave" style="text-align:right">{{ $s ? round($s->media).' · '.$s->vezes.'×' : '–' }}</span>
                </div>
            @endforeach
        </div>
    </div>
</div>

<div class="grade-2" style="margin-top:16px">
    <div class="cartao">
        <h3>Sua curva de posição serial</h3>
        @if(collect($curva)->filter(fn ($v) => $v !== null)->isEmpty())
            <p class="suave">Faça o exercício de <a href="{{ route('plugins.memoria.coringa', 'posicao-serial') }}">posição serial</a> para ver quanto você lembra do começo (primazia) e do fim (recência) de uma lista.</p>
        @else
            <div class="barras" role="img" aria-label="Acerto por posição na lista">
                @foreach($curva as $i => $v)
                    <div title="posição {{ $i + 1 }}: {{ $v ?? 0 }}%"><i style="height:{{ $v ?? 0 }}%;background:var(--ouro)"></i><small>{{ $i + 1 }}</small></div>
                @endforeach
            </div>
            <p class="peq suave" style="margin:8px 0 0">% de acerto por posição na lista. O formato de U é o esperado (Murdock, 1962).</p>
        @endif
    </div>
    <div class="cartao">
        <h3>Últimos treinos</h3>
        @if($recentes->isEmpty())
            <p class="suave">Nenhum ainda. Comece por um <a href="{{ route('plugins.memoria.textos') }}">texto</a>.</p>
        @else
            <table class="tabela">
                <tbody>
                @foreach($recentes as $r)
                    <tr>
                        <td>{{ $r->trecho ? (\App\Plugins\Memoria\Acervo::achar($r->trecho)['obra'] ?? $r->trecho) : ($nomes[$r->exercicio] ?? $r->exercicio) }}<br>
                            <small class="suave">{{ $tipos[$r->tipo]['nome'] ?? $r->tipo }} · {{ $r->created_at->diffForHumans() }}</small></td>
                        <td class="num">{{ $r->nota }}</td>
                        <td class="num" style="color:var(--acento)">+{{ $r->pontos }}</td>
                    </tr>
                @endforeach
                </tbody>
            </table>
        @endif
    </div>
</div>
@endsection
