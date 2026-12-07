@if ($paginator->hasPages())
    <nav class="paginacao" aria-label="Paginação">
        @if ($paginator->onFirstPage())
            <span class="suave">Anterior</span>
        @else
            <a href="{{ $paginator->previousPageUrl() }}" rel="prev">Anterior</a>
        @endif
        <span class="suave">Página {{ $paginator->currentPage() }}@if (method_exists($paginator, 'lastPage')) de {{ $paginator->lastPage() }}@endif</span>
        @if ($paginator->hasMorePages())
            <a href="{{ $paginator->nextPageUrl() }}" rel="next">Próxima</a>
        @else
            <span class="suave">Próxima</span>
        @endif
    </nav>
@endif
