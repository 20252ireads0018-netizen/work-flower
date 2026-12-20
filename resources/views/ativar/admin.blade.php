@extends('layouts.app')

@section('titulo', 'Códigos de ativação')
@section('subtitulo', 'Códigos vendidos fora do site (Shopee): cada um libera o plano para sempre em uma conta, em '.route('ativar').'.')

@section('conteudo')
@php($fuso = config('monitor.fuso', 'America/Bahia'))
<div class="space-y-4">
    @if (! $pronto)
        <p class="card p-4 text-sm">A tabela dos códigos ainda não existe. Publique a versão nova pelo Monitoramento (as migrações rodam sozinhas).</p>
    @else
        <form method="POST" action="{{ route('ativar.admin.gerar') }}" class="card p-4 grid sm:grid-cols-4 gap-3 items-end">
            @csrf
            <h2 class="titulo text-lg sm:col-span-4">Gerar códigos</h2>
            <label class="text-sm space-y-1">
                <span class="texto-2 text-xs">Quantos</span>
                <input name="quantidade" type="number" min="1" max="500" value="{{ old('quantidade', 20) }}" class="campo" required>
            </label>
            <label class="text-sm space-y-1">
                <span class="texto-2 text-xs">Lote (ex.: shopee-dez)</span>
                <input name="lote" maxlength="60" value="{{ old('lote', 'shopee-'.now($fuso)->format('Y-m')) }}" class="campo" required>
            </label>
            <label class="text-sm space-y-1">
                <span class="texto-2 text-xs">Plano liberado (vitalício)</span>
                <select name="plano_slug" class="campo">
                    @foreach (array_diff(\App\Support\Planos::slugs(), ['gratuito']) as $s)
                        <option value="{{ $s }}" @selected(old('plano_slug', 'premium') === $s)>{{ \App\Support\Planos::nome($s) }}</option>
                    @endforeach
                </select>
            </label>
            <button class="btn">Gerar</button>
            @if ($errors->any())<p class="text-xs sm:col-span-4" role="alert" style="color:#ef4444">{{ $errors->first() }}</p>@endif
        </form>

        @if (session('ok'))<p class="card p-3 text-sm" role="status">{{ session('ok') }}</p>@endif

        @if ($lotes->isNotEmpty())
            <div class="card p-4 overflow-x-auto">
                <h2 class="titulo text-lg mb-2">Lotes</h2>
                <table class="w-full text-sm">
                    <thead class="texto-2 text-xs text-left"><tr><th class="py-1">Lote</th><th>Total</th><th>Entregues</th><th>Usados</th><th>Disponíveis</th><th></th></tr></thead>
                    <tbody>
                    @foreach ($lotes as $l)
                        <tr class="border-t" style="border-color: var(--prim-linha)">
                            <td class="py-1.5"><a class="link-prim" href="{{ route('ativar.admin', ['lote' => $l->lote]) }}">{{ $l->lote ?: '(sem lote)' }}</a></td>
                            <td>{{ $l->total }}</td><td>{{ $l->entregues }}</td><td>{{ $l->usados }}</td>
                            <td>{{ $l->total - max($l->entregues, $l->usados) }}</td>
                            <td><a class="link-prim text-xs" href="{{ route('ativar.admin.csv', ['lote' => $l->lote]) }}">Baixar CSV</a></td>
                        </tr>
                    @endforeach
                    </tbody>
                </table>
            </div>
        @endif

        <div class="card p-4 overflow-x-auto" x-data="{ copiado: null }">
            <h2 class="titulo text-lg mb-1">{{ $lote !== null ? 'Lote '.$lote : 'Últimos códigos' }}</h2>
            <p class="texto-2 text-xs mb-3">Os disponíveis aparecem primeiro. Copie um, mande para o comprador pelo chat da Shopee e marque como entregue com o número do pedido.</p>
            <table class="w-full text-sm">
                <thead class="texto-2 text-xs text-left"><tr><th class="py-1">Código</th><th>Situação</th><th>Pedido / nota</th><th></th></tr></thead>
                <tbody>
                @forelse ($lista as $c)
                    <tr class="border-t align-middle" style="border-color: var(--prim-linha)">
                        <td class="py-1.5 font-mono whitespace-nowrap">
                            {{ $c->codigo }}
                            <button type="button" class="btn-sec !py-0 !px-2 text-xs ml-1" @click="navigator.clipboard.writeText(@js($c->codigo)); copiado = {{ $c->id }}"
                                    x-text="copiado === {{ $c->id }} ? 'Copiado' : 'Copiar'">Copiar</button>
                        </td>
                        <td class="whitespace-nowrap">
                            @if ($c->usado_em)
                                Usado {{ $c->usado_em->tz($fuso)->format('d/m H:i') }} · {{ $c->user?->email ?? 'conta apagada' }}
                            @elseif ($c->entregue_em)
                                Entregue {{ $c->entregue_em->tz($fuso)->format('d/m H:i') }}
                            @else
                                Disponível
                            @endif
                        </td>
                        <td>
                            @unless ($c->usado_em)
                                <form method="POST" action="{{ route('ativar.admin.entregar', $c) }}" class="flex gap-1">
                                    @csrf
                                    @if ($c->entregue_em)
                                        <span class="texto-2 text-xs self-center">{{ $c->nota }}</span>
                                        <button class="btn-sec !py-0 text-xs" name="desfazer" value="1">Desfazer</button>
                                    @else
                                        <input name="nota" maxlength="120" class="campo !py-0.5 text-xs" placeholder="Nº do pedido">
                                        <button class="btn-sec !py-0 text-xs">Entregue</button>
                                    @endif
                                </form>
                            @else
                                <span class="texto-2 text-xs">{{ $c->nota }}</span>
                            @endunless
                        </td>
                        <td class="texto-2 text-xs">{{ $c->lote }}</td>
                    </tr>
                @empty
                    <tr><td colspan="4" class="py-3 texto-2">Nenhum código ainda. Gere um lote acima.</td></tr>
                @endforelse
                </tbody>
            </table>
        </div>
    @endif
</div>
@endsection
