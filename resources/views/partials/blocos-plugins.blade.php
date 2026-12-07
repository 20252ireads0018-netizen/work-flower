{{-- Cartões dos plugins baixados (js/blocos-plugins.js). Incluído dentro do x-for dos blocos, ao lado de partials/blocos-integracoes. --}}
<template x-if="plEh(b)">
    <div class="bpl" :style="'--cor:' + plCor(b)">
        <template x-if="plTemPlugin(b)">
            <iframe class="bpl-moldura" :src="plSrc(b)" :title="b.titulo" loading="lazy" allow="fullscreen; clipboard-write; autoplay" @load="plCarregou(b, $event)"></iframe>
        </template>
        <template x-if="!plTemPlugin(b)">
            <p class="bpl-vazio">Este cartão é de um plugin que não está liberado na sua conta. <a href="{{ route('plugins.index') }}" target="_top">Abrir a loja de plugins</a></p>
        </template>
    </div>
</template>
