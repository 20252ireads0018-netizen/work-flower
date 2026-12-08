{{-- Escritorzinho: conta as palavras escritas em qualquer parte do Work Flower (só para quem tem o plugin). --}}
@auth
    @if (\App\Support\Plugins::tabelasProntas() && in_array('escritorzinho', \App\Support\Plugins::liberados(auth()->user()), true))
        <script src="{{ asset('js/escritorzinho-conta.js') }}?v={{ @filemtime(public_path('js/escritorzinho-conta.js')) }}"
                data-url="{{ route('plugins.escritorzinho.palavras') }}" data-csrf="{{ csrf_token() }}" defer></script>
    @endif
@endauth
