@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Editar assinatura')
@section('conteudo')
@php
    $estado = [
        'plano' => (string) old('plano_id', $assinatura->plano_id ?? ''),
        'descricao' => old('descricao', $assinatura->descricao),
        'valor' => old('valor', \App\Plugins\Cobrancas\Dinheiro::numero($assinatura->valor_centavos)),
        'periodicidade' => (string) old('periodicidade', $assinatura->periodicidade),
        'planos' => $planos->mapWithKeys(fn ($p) => [$p->id => ['nome' => $p->nome, 'valor' => \App\Plugins\Cobrancas\Dinheiro::numero($p->valor_centavos), 'periodicidade' => (string) $p->periodicidade]]),
    ];
@endphp
<div class="topo">
    <div><h1>Editar assinatura</h1><div class="suave">{{ $assinatura->cliente->nome }}</div></div>
    <a class="btn" href="{{ route('plugins.cobrancas.clientes.show', $assinatura->cliente_id) }}">Voltar</a>
</div>
<form method="post" action="{{ route('plugins.cobrancas.assinaturas.update', $assinatura) }}" class="cartao" style="max-width:760px;"
      x-data='{ ...@json($estado), aoEscolherPlano() { const p = this.planos[this.plano]; if (p) { this.descricao = p.nome; this.valor = p.valor; this.periodicidade = p.periodicidade; } } }'>
    @csrf @method('put')
    @include('plugins.cobrancas.assinaturas.campos')
    <button class="btn btn-primario" type="submit">Salvar assinatura</button>
</form>
@endsection
