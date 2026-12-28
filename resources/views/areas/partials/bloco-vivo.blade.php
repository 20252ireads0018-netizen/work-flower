{{-- Cartão ativo: mostra o cartão ORIGINAL (de outra página) funcionando de verdade, com o JS e os dados de lá.
     dados.bid "_aba" = a aba inteira, com os cartões fixos dela (App\Support\FixosEmCartoes): sem moldura, para ficar como na área de origem.
     dados.fixo = cartão fixo que veio ao levar a aba dele: só o conteúdo, dentro da moldura deste cartão. --}}
<template x-if="b.tipo === 'vivo'">
    <div class="h-full flex flex-col gap-2" :class="b.dados.bid === '_aba' ? 'wf-vivo-aba' : (b.dados.fixo ? 'wf-vivo-fixo' : '')">
        <template x-if="!embutido && !vivoDeOutro()">
            <iframe :src="urlVivo(b)" :title="b.titulo || 'Cartão ativo'" loading="lazy" allow="fullscreen; clipboard-write"
                    class="w-full flex-1 min-h-0 rounded-lg" style="border:0"
                    :style="arrastando ? 'pointer-events:none' : ''"></iframe>
        </template>
        <p x-show="vivoDeOutro()" class="text-sm texto-2">Este cartão usa os dados de outra área e só abre para quem é dono deste workflow.</p>
        <p class="text-xs texto-2 wf-vivo-rodape">
            Cartão ativo · <a :href="/^\/areas\/[a-z]+$/.test(b.dados.pagina || '') ? basePagina() + b.dados.pagina : '#'" class="link-prim" x-text="'abrir ' + (b.dados.pagina || '').replace('/areas/', '')"></a>
        </p>
    </div>
</template>
