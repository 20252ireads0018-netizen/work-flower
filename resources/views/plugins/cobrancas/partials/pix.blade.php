{{-- Bloco Pix: QR Code desenhado no navegador a partir do copia e cola --}}
<div x-data="{ copiado: false }" x-init="$nextTick(() => { const qr = qrcode(0, 'M'); qr.addData($refs.codigo.value); qr.make(); $refs.qr.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); })">
    <div class="qr" x-ref="qr" role="img" aria-label="QR Code do Pix"></div>
    <label for="pix_codigo">Pix copia e cola</label>
    <div class="copia campo">
        <input id="pix_codigo" type="text" readonly value="{{ $pix }}" x-ref="codigo" @focus="$el.select()">
        <button type="button" class="btn btn-primario" @click="navigator.clipboard.writeText($refs.codigo.value).then(() => { copiado = true; setTimeout(() => copiado = false, 2500) })" x-text="copiado ? 'Copiado!' : 'Copiar'">Copiar</button>
    </div>
    <p class="pequeno suave">Abra o app do seu banco, escolha Pix, depois "Copia e cola" ou "Ler QR Code". Confira o nome do recebedor antes de confirmar.</p>
</div>
<script src="{{ asset('plugin-cobrancas/js/qrcode.min.js') }}"></script>
