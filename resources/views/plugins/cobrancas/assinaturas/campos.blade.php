{{-- Campos de assinatura, usados na criação (ficha do cliente) e na edição --}}
@php $assinatura ??= null; @endphp
<div class="linha">
    <div class="campo"><label for="plano_id">Plano</label>
        <select id="plano_id" name="plano_id" x-model="plano" @change="aoEscolherPlano()">
            <option value="">Sem plano (valor avulso)</option>
            @foreach ($planos as $plano)
                <option value="{{ $plano->id }}">{{ $plano->nome }} — {{ \App\Plugins\Cobrancas\Dinheiro::formatar($plano->valor_centavos) }} ({{ config('plugin_cobrancas.periodicidades')[$plano->periodicidade] ?? '' }})</option>
            @endforeach
        </select></div>
    <div class="campo"><label for="descricao">Descrição na cobrança</label><input id="descricao" type="text" name="descricao" x-model="descricao" maxlength="160" placeholder="Ex.: Mensalidade"></div>
</div>
<div class="linha">
    <div class="campo"><label for="valor">Valor (R$)</label><input id="valor" type="text" name="valor" x-model="valor" inputmode="decimal" placeholder="0,00"></div>
    <div class="campo"><label for="periodicidade">Periodicidade</label>
        <select id="periodicidade" name="periodicidade" x-model="periodicidade">
            @foreach (config('plugin_cobrancas.periodicidades') as $meses => $rotulo)
                <option value="{{ $meses }}">{{ $rotulo }}</option>
            @endforeach
        </select></div>
    <div class="campo"><label for="dia_vencimento">Dia do vencimento</label><input id="dia_vencimento" type="number" name="dia_vencimento" min="1" max="31" required value="{{ old('dia_vencimento', $assinatura?->dia_vencimento ?? 10) }}"><div class="dica">Em meses mais curtos, vence no último dia.</div></div>
</div>
<div class="linha">
    <div class="campo"><label for="inicio">Cobrar a partir de</label><input id="inicio" type="date" name="inicio" required value="{{ old('inicio', ($assinatura?->inicio ?? today())->format('Y-m-d')) }}"><div class="dica">A primeira cobrança é o primeiro vencimento a partir desta data.</div></div>
    <div class="campo"><label for="fim">Até (opcional)</label><input id="fim" type="date" name="fim" value="{{ old('fim', $assinatura?->fim?->format('Y-m-d')) }}"></div>
</div>
<div class="linha">
    <div class="campo"><label for="reajuste">Reajuste anual (%)</label><input id="reajuste" type="text" name="reajuste" inputmode="decimal" placeholder="0" value="{{ old('reajuste', $assinatura && $assinatura->reajuste_bp ? \App\Plugins\Cobrancas\Dinheiro::percentual($assinatura->reajuste_bp) : '') }}"></div>
    <div class="campo"><label for="proximo_reajuste">Próximo reajuste em</label><input id="proximo_reajuste" type="date" name="proximo_reajuste" value="{{ old('proximo_reajuste', $assinatura?->proximo_reajuste?->format('Y-m-d')) }}"><div class="dica">A partir desta data o valor sobe e o reajuste se repete a cada ano.</div></div>
</div>
