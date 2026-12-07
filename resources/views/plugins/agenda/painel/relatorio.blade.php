@extends('plugins.agenda.layouts.painel')
@section('titulo', 'Relatório')
@php use App\Plugins\Agenda\Fmt; @endphp
@section('conteudo')
<div class="cabecalho"><h1>Relatório</h1><button class="btn mini nao-imprimir" onclick="window.print()">Imprimir</button></div>

<form method="get" class="cartao linha nao-imprimir">
    <div><label for="de">De</label><input id="de" type="date" name="de" value="{{ $de->toDateString() }}"></div>
    <div><label for="ate">Até</label><input id="ate" type="date" name="ate" value="{{ $ate->toDateString() }}"></div>
    <div><label for="prof">Profissional</label>
        <select id="prof" name="profissional"><option value="">Todos</option>
            @foreach($profs as $p)<option value="{{ $p->id }}" @selected($profId == $p->id)>{{ $p->nome }}</option>@endforeach</select></div>
    <button class="btn primario" style="align-self:flex-end">Ver</button>
</form>

<p class="suave">Período: {{ $de->format('d/m/Y') }} a {{ $ate->format('d/m/Y') }}</p>
<div class="numeros">
    <div class="numero"><b>{{ $geral['total'] }}</b><span>atendimentos (sem cancelados)</span></div>
    <div class="numero"><b>{{ $geral['compareceu'] }}</b><span>compareceram</span></div>
    <div class="numero"><b>{{ $geral['faltas'] }}</b><span>faltas{{ $geral['total'] ? ' (' . round($geral['faltas'] / $geral['total'] * 100) . '%)' : '' }}</span></div>
    <div class="numero"><b>{{ $geral['cancelados'] }}</b><span>cancelados</span></div>
    <div class="numero"><b>{{ Fmt::brl($geral['previsto']) }}</b><span>faturamento previsto</span></div>
    <div class="numero"><b>{{ Fmt::brl($geral['realizado']) }}</b><span>faturamento realizado (pago)</span></div>
</div>

<div class="cartao">
    <h2>Por profissional</h2>
    <div class="tabela-rolo">
    <table>
        <thead><tr><th>Profissional</th><th class="num">Atend.</th><th class="num">Compareceu</th><th class="num">Faltas</th><th class="num">Cancel.</th><th class="num">Previsto</th><th class="num">Realizado</th></tr></thead>
        <tbody>
        @forelse($linhas as $l)
            <tr><td><i class="bolinha" style="background: {{ $l['cor'] }}"></i>{{ $l['nome'] }}</td>
                <td class="num">{{ $l['total'] }}</td><td class="num">{{ $l['compareceu'] }}</td><td class="num">{{ $l['faltas'] }}</td><td class="num">{{ $l['cancelados'] }}</td>
                <td class="num">{{ Fmt::brl($l['previsto']) }}</td><td class="num">{{ Fmt::brl($l['realizado']) }}</td></tr>
        @empty
            <tr><td colspan="7" class="vazio">Nenhum atendimento no período.</td></tr>
        @endforelse
        </tbody>
    </table>
    </div>
    <p class="suave pequeno" style="margin-top:.8rem">Previsto: preço dos atendimentos marcados e realizados (faltas e cancelados não entram). Realizado: pagamentos registrados nos atendimentos do período.</p>
</div>
@endsection
