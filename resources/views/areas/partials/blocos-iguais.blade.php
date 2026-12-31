{{-- Os <template data-wf-igual> das outras abas usam o conteúdo do primeiro (data-wf-modelo), sem copiar nada.
     Precisa rodar antes do Alpine, que é "defer": por isso é um script comum, no fim do conteúdo da área. --}}
<script>
    (function () {
        var modelo = document.querySelector('template[data-wf-modelo]');
        if (!modelo) return;
        document.querySelectorAll('template[data-wf-igual]').forEach(function (t) {
            Object.defineProperty(t, 'content', { get: function () { return modelo.content; } });
        });
    })();
</script>
