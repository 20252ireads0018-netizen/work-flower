@extends('plugins.agenda.layouts.painel')
@section('titulo', 'Horários e folgas')
@section('conteudo')
<div class="cabecalho"><h1>Horários e folgas</h1></div>

<div class="cartao">
    <div class="linha entre" style="margin-bottom:.8rem">
        <h2 style="margin:0">{{ $prof ? 'Horário de ' . $prof->nome : 'Horário de funcionamento' }}</h2>
        <form method="get">
            <select name="profissional" onchange="this.form.submit()" aria-label="De quem" style="width:auto">
                <option value="">Empresa (vale para todos)</option>
                @foreach($profs as $p)<option value="{{ $p->id }}" @selected($prof?->id === $p->id)>{{ $p->nome }}</option>@endforeach
            </select>
        </form>
    </div>
    <p class="suave pequeno">
        @if($prof)
            Preencha só se {{ $prof->nome }} trabalha em horário diferente do da empresa. Deixe tudo em branco para seguir o horário da empresa.
        @else
            Use o segundo período para quem fecha no almoço. Dia em branco = fechado.
        @endif
    </p>
    <form method="post" action="{{ route('plugins.agenda.horarios.salvar') }}">
        @csrf @method('put')
        <input type="hidden" name="profissional" value="{{ $prof?->id }}">
        <div class="tabela-rolo">
        <table>
            <thead><tr><th>Dia</th><th>1º período</th><th>2º período</th></tr></thead>
            <tbody>
            @foreach([1, 2, 3, 4, 5, 6, 0] as $d)
                <tr>
                    <td><b>{{ \App\Plugins\Agenda\Models\Horario::DIAS[$d] }}</b></td>
                    @foreach([0, 1] as $n)
                        @php $h = ($linhas[$d] ?? collect())->values()->get($n); @endphp
                        <td><span class="linha" style="flex-wrap:nowrap">
                            <input type="time" name="dias[{{ $d }}][{{ $n }}][inicio]" value="{{ old("dias.$d.$n.inicio", $h->inicio ?? '') }}" aria-label="{{ \App\Plugins\Agenda\Models\Horario::DIAS[$d] }}, início do {{ $n + 1 }}º período" style="min-width:104px">
                            <span>às</span>
                            <input type="time" name="dias[{{ $d }}][{{ $n }}][fim]" value="{{ old("dias.$d.$n.fim", $h->fim ?? '') }}" aria-label="{{ \App\Plugins\Agenda\Models\Horario::DIAS[$d] }}, fim do {{ $n + 1 }}º período" style="min-width:104px">
                        </span></td>
                    @endforeach
                </tr>
            @endforeach
            </tbody>
        </table>
        </div>
        <button class="btn primario" style="margin-top:.8rem">Salvar horários</button>
    </form>
</div>

<div class="cartao">
    <h2>Folgas e bloqueios</h2>
    <p class="suave pequeno">Feriado, férias, consulta, almoço fora de hora: o período bloqueado some da página de reserva.</p>
    @forelse($bloqueios as $b)
        <div class="linha entre" style="border-bottom:1px solid var(--linha);padding:.5rem 0">
            <span><b>{{ $b->inicio->format('d/m/Y H:i') }}</b> até <b>{{ $b->fim->format('d/m/Y H:i') }}</b>
                <span class="suave"> · {{ $b->profissional?->nome ?? 'Todos' }}{{ $b->motivo ? ' · ' . $b->motivo : '' }}</span></span>
            <form method="post" action="{{ route('plugins.agenda.bloqueios.apagar', $b) }}">@csrf @method('delete')<button class="btn mini perigo">Remover</button></form>
        </div>
    @empty
        <p class="suave">Nenhum bloqueio à frente.</p>
    @endforelse

    <form method="post" action="{{ route('plugins.agenda.bloqueios.criar') }}" style="margin-top:1rem">
        @csrf
        <div class="grade g4">
            <div class="campo"><label for="b-prof">Quem</label>
                <select id="b-prof" name="profissional"><option value="">Todos (empresa fechada)</option>
                    @foreach($profs as $p)<option value="{{ $p->id }}">{{ $p->nome }}</option>@endforeach</select></div>
            <div class="campo"><label for="b-ini">Início</label><input id="b-ini" name="inicio" type="datetime-local" required value="{{ old('inicio') }}"></div>
            <div class="campo"><label for="b-fim">Fim</label><input id="b-fim" name="fim" type="datetime-local" required value="{{ old('fim') }}"></div>
            <div class="campo"><label for="b-mot">Motivo (opcional)</label><input id="b-mot" name="motivo" type="text" maxlength="120" value="{{ old('motivo') }}"></div>
        </div>
        <button class="btn primario">Bloquear período</button>
    </form>
</div>
@endsection
