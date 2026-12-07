@if(session('ok'))
    <div class="aviso ok" role="status">{{ session('ok') }}</div>
@endif
@if($errors->any())
    <div class="aviso erro" role="alert">
        @if($errors->count() === 1)
            {{ $errors->first() }}
        @else
            <ul>@foreach($errors->all() as $e)<li>{{ $e }}</li>@endforeach</ul>
        @endif
    </div>
@endif
