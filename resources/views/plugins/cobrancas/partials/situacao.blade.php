@if ($cobranca->status === 'paga')
    <span class="etiqueta ok">Paga</span>
@elseif ($cobranca->status === 'cancelada')
    <span class="etiqueta">Cancelada</span>
@elseif ($cobranca->atrasada())
    <span class="etiqueta erro">Atrasada {{ $cobranca->diasDeAtraso() }}d</span>
@else
    <span class="etiqueta info">Em aberto</span>
@endif
@if ($cobranca->status === 'aberta' && $cobranca->avisou_pagamento_em)
    <span class="etiqueta alerta" title="O cliente tocou em Já paguei em {{ $cobranca->avisou_pagamento_em->format('d/m/Y H:i') }}">Avisou pagamento</span>
@endif
