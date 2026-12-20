@extends('layouts.publico')

@section('titulo', 'Ativar código')
@section('subtitulo', 'Comprou o Work Flower Premium vitalício na Shopee? Digite aqui o código que o vendedor mandou.')

@section('texto')
<div class="space-y-5">
    @if (session('ativado'))
        <div class="card p-5 space-y-2" role="status" data-ativado>
            <p class="titulo text-2xl">Pronto! Plano {{ session('ativado') }} para sempre.</p>
            <p class="texto-2 text-sm">Sua conta já está com todos os plugins liberados, sem anúncios e sem data para acabar.</p>
            <div class="flex flex-wrap gap-2 pt-1">
                <a href="{{ route('painel') }}" class="btn">Ir para o painel</a>
                @if (\Illuminate\Support\Facades\Route::has('plugins.index'))<a href="{{ route('plugins.index') }}" class="btn-sec">Ver os plugins</a>@endif
            </div>
        </div>
    @elseif (session('ok'))
        <p class="card p-4 text-sm" role="status">{{ session('ok') }}</p>
    @endif

    @if (! $pronto)
        <p class="card p-4 text-sm">A ativação de códigos está sendo ligada. Tente de novo em alguns minutos.</p>
    @elseif ($vitalicio && ! session('ativado'))
        <p class="card p-4 text-sm">Sua conta já tem o plano <b>{{ $vitalicio }}</b> para sempre. Se recebeu outro código, ele pode ser dado de presente para outra pessoa.</p>
    @endif

    @if ($pronto && ! session('ativado'))
        <form method="POST" action="{{ route('ativar.resgatar') }}" class="card p-5 space-y-4" x-data>
            @csrf
            <label class="block space-y-1.5">
                <span class="rotulo">Código de ativação</span>
                <input name="codigo" class="campo text-lg tracking-widest uppercase" required maxlength="40" autocomplete="off" spellcheck="false"
                       placeholder="WF-XXXX-XXXX-XXXX" value="{{ old('codigo', $pendente) }}" autofocus>
            </label>
            @error('codigo')<p class="text-sm" role="alert" style="color:#ef4444">{{ $message }}</p>@enderror

            @auth
                <p class="texto-2 text-sm">O plano vai para a conta <b>{{ auth()->user()->email }}</b>.</p>
                <button class="btn w-full sm:w-auto">Ativar na minha conta</button>
            @else
                <p class="texto-2 text-sm">Para ativar, você precisa de uma conta no Work Flower. É grátis e leva um minuto.</p>
                <div class="flex flex-wrap gap-2">
                    <button class="btn">Criar conta e ativar</button>
                    <button class="btn-sec" name="tenho_conta" value="1">Já tenho conta: entrar e ativar</button>
                </div>
            @endauth
        </form>

        <div class="texto-2 text-sm space-y-1.5">
            <p><b>O que o código libera:</b> plano Premium sem data para acabar, todos os plugins, sem anúncios e as integrações com Claude, Notion e Obsidian.</p>
            <p>Cada código vale para uma conta. Se ele não funcionar, fale com o vendedor pelo chat da Shopee.</p>
        </div>
    @endif
</div>
@endsection
