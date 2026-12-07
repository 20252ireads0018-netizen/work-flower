@extends('plugins.agenda.layouts.painel')
@section('titulo', 'Serviços')
@section('conteudo')
<div class="cabecalho"><h1>Serviços</h1></div>

@foreach($servicos as $s)
    <div class="cartao">
        <details class="editar">
            <summary>
                <span class="linha entre">
                    <span><b style="color:var(--tinta)">{{ $s->nome }}</b> @unless($s->ativo)<span class="etiqueta">Inativo</span>@endunless
                        <br><span class="suave pequeno" style="font-weight:400">{{ $s->duracaoTexto() }} · {{ \App\Plugins\Agenda\Fmt::brl($s->preco_centavos) }} · {{ $s->profissionais->count() ?: 'nenhum' }} profissional(is)</span></span>
                    <span>Editar</span>
                </span>
            </summary>
            <form method="post" action="{{ route('plugins.agenda.servicos.atualizar', $s) }}">
                @csrf @method('put')
                @include('plugins.agenda.painel.servico-campos', ['s' => $s])
                <label class="marcar"><input type="hidden" name="ativo" value="0"><input type="checkbox" name="ativo" value="1" @checked($s->ativo)> Ativo (aparece na página de reserva)</label><br>
                <button class="btn primario">Salvar</button>
            </form>
        </details>
        @if($s->ativo && $s->profissionais->isEmpty())
            <p class="aviso alerta" style="margin:.6rem 0 0">Nenhum profissional atende este serviço, então ele não aparece na página de reserva.</p>
        @endif
    </div>
@endforeach

<div class="cartao">
    <h2>{{ $servicos->isEmpty() ? 'Cadastre o primeiro serviço' : 'Novo serviço' }}</h2>
    <form method="post" action="{{ route('plugins.agenda.servicos.criar') }}">
        @csrf
        @include('plugins.agenda.painel.servico-campos', ['s' => null])
        <button class="btn primario">Adicionar serviço</button>
    </form>
</div>
@endsection
