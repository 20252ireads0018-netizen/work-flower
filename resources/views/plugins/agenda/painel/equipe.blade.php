@extends('plugins.agenda.layouts.painel')
@section('titulo', 'Equipe')
@section('conteudo')
<div class="cabecalho">
    <h1>Equipe</h1>
    <span class="suave pequeno">{{ $ativos }} profissional(is) ativo(s)</span>
</div>

@foreach($profs as $p)
    <div class="cartao">
        <details class="editar">
            <summary>
                <span class="linha entre">
                    <span><i class="bolinha" style="background: {{ $p->cor }}"></i><b style="color:var(--tinta)">{{ $p->nome }}</b>
                        @unless($p->ativo)<span class="etiqueta">Inativo</span>@endunless
                        <br><span class="suave pequeno" style="font-weight:400">{{ $p->servicos->count() }} serviço(s){{ $p->telefone ? ' · ' . \App\Plugins\Agenda\Fmt::telefone($p->telefone) : '' }}</span></span>
                    <span>Editar</span>
                </span>
            </summary>
            <form method="post" action="{{ route('plugins.agenda.equipe.atualizar', $p) }}">
                @csrf @method('put')
                @include('plugins.agenda.painel.profissional-campos', ['p' => $p])
                <label class="marcar"><input type="hidden" name="ativo" value="0"><input type="checkbox" name="ativo" value="1" @checked($p->ativo)> Ativo (recebe agendamentos)</label><br>
                <button class="btn primario">Salvar</button>
                <a class="btn" href="{{ route('plugins.agenda.horarios', ['profissional' => $p->id]) }}">Horário próprio</a>
            </form>
        </details>
    </div>
@endforeach

<div class="cartao">
    <h2>Novo profissional</h2>
        <form method="post" action="{{ route('plugins.agenda.equipe.criar') }}">
            @csrf
            @include('plugins.agenda.painel.profissional-campos', ['p' => null])
            <button class="btn primario">Adicionar profissional</button>
        </form>
</div>
@endsection
