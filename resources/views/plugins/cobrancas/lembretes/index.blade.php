@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Lembretes')
@section('conteudo')
<div class="topo">
    <div><h1>Lembretes de hoje</h1>
        <div class="suave">Régua: {{ $empresa->lembrete_dias_antes }} dia(s) antes, no dia e a partir de {{ $empresa->lembrete_dias_depois }} dia(s) depois do vencimento.</div></div>
    @if (true) <a class="btn" href="{{ route('plugins.cobrancas.config.index') }}#cobranca">Ajustar régua e mensagens</a> @endif
</div>

<div class="aviso aviso-info">
    WhatsApp: toque em <strong>Enviar</strong>, a conversa abre com a mensagem pronta e você só confirma o envio.
    @if ($emailConfigurado) Por e-mail, os lembretes saem sozinhos uma vez por dia para clientes com e-mail cadastrado.
    @else O envio por e-mail não está configurado neste servidor. @endif
</div>

@php $titulos = ['depois' => 'Vencidas', 'dia' => 'Vencem hoje', 'antes' => 'Vão vencer']; @endphp
@forelse ($titulos as $tipo => $titulo)
    @continue(! $grupos->has($tipo))
    <div class="cartao">
        <h2>{{ $titulo }} <span class="etiqueta">{{ $grupos[$tipo]->count() }}</span></h2>
        <div class="tabela-rolagem"><table>
            <thead><tr><th>Cliente</th><th>Cobrança</th><th>Vencimento</th><th class="direita">Valor</th><th>Enviado</th><th></th></tr></thead>
            <tbody>
            @foreach ($grupos[$tipo] as $item)
                @php $cobranca = $item['cobranca']; @endphp
                <tr>
                    <td><a href="{{ route('plugins.cobrancas.cobrancas.show', $cobranca) }}">{{ $cobranca->cliente->nome }}</a><div class="pequeno suave">{{ $cobranca->cliente->telefone }}</div></td>
                    <td>{{ $cobranca->descricao }}</td>
                    <td>{{ $cobranca->vencimento->format('d/m/Y') }}</td>
                    <td class="direita num">@brl($cobranca->totalAtualizado())</td>
                    <td>
                        @forelse ($item['canais'] as $canal) <span class="etiqueta ok">{{ $canal === 'email' ? 'E-mail' : 'WhatsApp' }}</span>
                        @empty <span class="suave">—</span> @endforelse
                    </td>
                    <td class="direita">
                        <div class="acoes" style="justify-content:flex-end;" x-data="{ copiado: false }">
                            @if ($item['whatsapp'])
                                <a class="btn btn-p btn-whats" href="{{ $item['whatsapp'] }}" target="_blank" rel="noopener">Enviar</a>
                            @else
                                <button type="button" class="btn btn-p" data-texto="{{ $item['texto'] }}" @click="navigator.clipboard.writeText($el.dataset.texto).then(() => { copiado = true; setTimeout(() => copiado = false, 2000) })" x-text="copiado ? 'Copiado!' : 'Copiar mensagem'">Copiar mensagem</button>
                            @endif
                            @unless (in_array('whatsapp', $item['canais'], true))
                                <form method="post" action="{{ route('plugins.cobrancas.lembretes.marcar', $cobranca) }}">@csrf
                                    <input type="hidden" name="tipo" value="{{ $tipo }}">
                                    <button class="link-botao" type="submit">Marcar enviado</button></form>
                            @endunless
                        </div>
                    </td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    </div>
@empty
@endforelse

@if ($grupos->isEmpty())
    <div class="cartao vazio">Nenhum lembrete para hoje. Volte amanhã, ou veja todas as <a href="{{ route('plugins.cobrancas.cobrancas.index') }}">cobranças em aberto</a>.</div>
@endif
@endsection
