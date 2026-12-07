@extends('plugins.cobrancas.layouts.app')
@section('titulo', 'Planos')
@section('conteudo')
<div class="topo">
    <div><h1>Planos</h1><div class="suave">O que você oferece aos seus clientes: mensalidade, anuidade, pacote. Servem de modelo ao criar assinaturas.</div></div>
</div>

<form method="post" action="{{ route('plugins.cobrancas.planos.store') }}" class="cartao">
    @csrf
    <h2>Novo plano</h2>
    <div class="linha">
        <div class="campo"><label for="nome">Nome</label><input id="nome" type="text" name="nome" value="{{ old('nome') }}" required maxlength="120" placeholder="Ex.: Mensalidade Básica"></div>
        <div class="campo"><label for="valor">Valor (R$)</label><input id="valor" type="text" name="valor" value="{{ old('valor') }}" required inputmode="decimal" placeholder="0,00"></div>
        <div class="campo"><label for="periodicidade">Periodicidade</label>
            <select id="periodicidade" name="periodicidade">
                @foreach (config('plugin_cobrancas.periodicidades') as $meses => $rotulo)
                    <option value="{{ $meses }}" @selected((int) old('periodicidade', 1) === $meses)>{{ $rotulo }}</option>
                @endforeach
            </select></div>
    </div>
    <button class="btn btn-primario" type="submit">Criar plano</button>
</form>

<div class="cartao">
    @if ($planos->isEmpty())
        <div class="vazio">Nenhum plano cadastrado.</div>
    @else
        <div class="tabela-rolagem" style="margin-top:-18px;"><table>
            <thead><tr><th>Nome</th><th>Valor (R$)</th><th>Periodicidade</th><th>Ativo</th><th>Assinaturas ativas</th><th></th></tr></thead>
            <tbody>
            @foreach ($planos as $plano)
                <tr>
                    <td><input form="plano-{{ $plano->id }}" type="text" name="nome" value="{{ $plano->nome }}" required maxlength="120" aria-label="Nome"></td>
                    <td style="max-width:130px;"><input form="plano-{{ $plano->id }}" type="text" name="valor" value="{{ \App\Plugins\Cobrancas\Dinheiro::numero($plano->valor_centavos) }}" required inputmode="decimal" aria-label="Valor"></td>
                    <td><select form="plano-{{ $plano->id }}" name="periodicidade" aria-label="Periodicidade">
                        @foreach (config('plugin_cobrancas.periodicidades') as $meses => $rotulo)
                            <option value="{{ $meses }}" @selected($plano->periodicidade === $meses)>{{ $rotulo }}</option>
                        @endforeach
                    </select></td>
                    <td><input form="plano-{{ $plano->id }}" type="checkbox" name="ativo" value="1" @checked($plano->ativo) aria-label="Ativo"></td>
                    <td>{{ $plano->assinaturas_ativas }}</td>
                    <td class="direita">
                        <div class="acoes" style="justify-content:flex-end;">
                            <form id="plano-{{ $plano->id }}" method="post" action="{{ route('plugins.cobrancas.planos.update', $plano) }}">@csrf @method('put')
                                <button class="btn btn-p" type="submit">Salvar</button></form>
                            <form method="post" action="{{ route('plugins.cobrancas.planos.destroy', $plano) }}" onsubmit="return confirm('Excluir este plano? As assinaturas existentes continuam valendo.');">@csrf @method('delete')
                                <button class="link-botao perigo" type="submit">Excluir</button></form>
                        </div>
                    </td>
                </tr>
            @endforeach
            </tbody>
        </table></div>
    @endif
</div>
@endsection
