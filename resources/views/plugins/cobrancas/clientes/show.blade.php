@extends('plugins.cobrancas.layouts.app')
@section('titulo', $cliente->nome)
@section('conteudo')
@php
    $estado = [
        'plano' => (string) old('plano_id', ''),
        'descricao' => old('descricao', ''),
        'valor' => old('valor', ''),
        'periodicidade' => (string) old('periodicidade', '1'),
        'planos' => $planos->mapWithKeys(fn ($p) => [$p->id => ['nome' => $p->nome, 'valor' => \App\Plugins\Cobrancas\Dinheiro::numero($p->valor_centavos), 'periodicidade' => (string) $p->periodicidade]]),
        'aberto' => $assinaturas->isEmpty() || $errors->any(),
    ];
    $rotulosStatus = ['ativa' => 'ok', 'pausada' => 'alerta', 'cancelada' => ''];
@endphp
<div class="topo">
    <div>
        <h1>{{ $cliente->nome }}</h1>
        <span class="etiqueta {{ $cliente->ativo ? 'ok' : '' }}">{{ $cliente->ativo ? 'Ativo' : 'Inativo' }}</span>
    </div>
    <div class="acoes">
        <a class="btn" href="{{ route('plugins.cobrancas.clientes.index') }}">Voltar</a>
        <a class="btn" href="{{ route('plugins.cobrancas.clientes.edit', $cliente) }}">Editar</a>
        <a class="btn btn-primario" href="{{ route('plugins.cobrancas.cobrancas.create', ['cliente' => $cliente->id]) }}">Cobrança avulsa</a>
    </div>
</div>

<div class="cartao">
    <dl class="dados">
        @if ($cliente->documento) <dt>CPF/CNPJ</dt><dd>{{ $cliente->documento }}</dd> @endif
        @if ($cliente->telefone) <dt>Telefone</dt><dd>{{ $cliente->telefone }}</dd> @endif
        @if ($cliente->email) <dt>E-mail</dt><dd>{{ $cliente->email }}</dd> @endif
        @foreach ($empresa->camposClientes() as $campo)
            @if (filled($cliente->extras[$campo['chave']] ?? null)) <dt>{{ $campo['rotulo'] }}</dt><dd>{{ $cliente->extras[$campo['chave']] }}</dd> @endif
        @endforeach
        @if ($cliente->observacoes) <dt>Observações</dt><dd style="white-space:pre-line;">{{ $cliente->observacoes }}</dd> @endif
    </dl>
    @if (! $cliente->documento && ! $cliente->telefone && ! $cliente->email && ! $cliente->observacoes)
        <span class="suave">Sem dados de contato. <a href="{{ route('plugins.cobrancas.clientes.edit', $cliente) }}">Completar cadastro</a></span>
    @endif
</div>

<div class="cartao" x-data='{ ...@json($estado), aoEscolherPlano() { const p = this.planos[this.plano]; if (p) { this.descricao = p.nome; this.valor = p.valor; this.periodicidade = p.periodicidade; } } }'>
    <div class="topo" style="margin-bottom:8px;">
        <h2 style="margin:0;">Assinaturas</h2>
        <button type="button" class="btn btn-p" @click="aberto = !aberto" x-text="aberto ? 'Fechar' : 'Nova assinatura'">Nova assinatura</button>
    </div>

    <form method="post" action="{{ route('plugins.cobrancas.assinaturas.store', $cliente) }}" x-show="aberto" x-cloak style="border:1px solid var(--borda);border-radius:10px;padding:14px;margin-bottom:14px;">
        @csrf
        @include('plugins.cobrancas.assinaturas.campos', ['assinatura' => null])
        <button class="btn btn-primario" type="submit">Criar assinatura</button>
    </form>

    @if ($assinaturas->isEmpty())
        <div class="vazio">Sem assinaturas. Crie uma para gerar as cobranças automaticamente.</div>
    @else
        <div class="tabela-rolagem"><table>
            <thead><tr><th>Descrição</th><th class="direita">Valor</th><th>Periodicidade</th><th>Vencimento</th><th>Situação</th><th></th></tr></thead>
            <tbody>
            @foreach ($assinaturas as $assinatura)
                <tr>
                    <td>{{ $assinatura->descricao }}@if ($assinatura->reajuste_bp)<div class="pequeno suave">Reajuste de {{ \App\Plugins\Cobrancas\Dinheiro::percentual($assinatura->reajuste_bp) }}%{{ $assinatura->proximo_reajuste ? ' em '.$assinatura->proximo_reajuste->format('d/m/Y') : '' }}</div>@endif</td>
                    <td class="direita num">@brl($assinatura->valor_centavos)</td>
                    <td>{{ config('plugin_cobrancas.periodicidades')[$assinatura->periodicidade] ?? $assinatura->periodicidade.' meses' }}</td>
                    <td>Dia {{ $assinatura->dia_vencimento }}<div class="pequeno suave">desde {{ $assinatura->inicio->format('d/m/Y') }}{{ $assinatura->fim ? ' até '.$assinatura->fim->format('d/m/Y') : '' }}</div></td>
                    <td><span class="etiqueta {{ $rotulosStatus[$assinatura->status] ?? '' }}">{{ ucfirst($assinatura->status) }}</span></td>
                    <td class="direita">
                        <div class="acoes" style="justify-content:flex-end;">
                            <a href="{{ route('plugins.cobrancas.assinaturas.edit', $assinatura) }}">Editar</a>
                            @foreach (['ativa' => 'Reativar', 'pausada' => 'Pausar', 'cancelada' => 'Cancelar'] as $status => $acao)
                                @if ($assinatura->status !== $status && ! ($assinatura->status === 'cancelada' && $status === 'pausada'))
                                    <form method="post" action="{{ route('plugins.cobrancas.assinaturas.status', $assinatura) }}">@csrf @method('patch')
                                        <input type="hidden" name="status" value="{{ $status }}">
                                        <button class="link-botao {{ $status === 'cancelada' ? 'perigo' : '' }}" type="submit">{{ $acao }}</button>
                                    </form>
                                @endif
                            @endforeach
                        </div>
                    </td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    @endif
</div>

<div class="cartao">
    <h2>Cobranças</h2>
    @if ($cobrancas->isEmpty())
        <div class="vazio">Nenhuma cobrança ainda.</div>
    @else
        <div class="tabela-rolagem"><table>
            <thead><tr><th>Descrição</th><th>Vencimento</th><th class="direita">Valor</th><th>Situação</th><th></th></tr></thead>
            <tbody>
            @foreach ($cobrancas as $cobranca)
                <tr>
                    <td>{{ $cobranca->descricao }}</td>
                    <td>{{ $cobranca->vencimento->format('d/m/Y') }}</td>
                    <td class="direita num">@brl($cobranca->valor_centavos)</td>
                    <td>@include('plugins.cobrancas.partials.situacao')</td>
                    <td class="direita"><a href="{{ route('plugins.cobrancas.cobrancas.show', $cobranca) }}">Abrir</a></td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    @endif
</div>
@endsection
