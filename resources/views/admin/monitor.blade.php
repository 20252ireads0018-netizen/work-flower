@extends('layouts.app')

@section('titulo', 'Monitoramento')
@section('subtitulo', 'Velocidade, acessos, cadastros, erros, versões publicadas e o ambiente de staging.')

@section('conteudo')
@php
    $fmt = fn ($n) => $n === null ? '—' : number_format($n, 0, ',', '.');
    $cor = fn ($ms) => $ms >= 1500 ? '#f87171' : ($ms >= 600 ? '#fbbf24' : '#34d399');
    $barras = function (array $vals, string $c, int $alt = 90) {
        $max = max(1, ...array_map(fn ($v) => $v[1], $vals));
        $w = max(6, intdiv(640, max(1, count($vals))));
        $svg = '<svg viewBox="0 0 '.($w * count($vals)).' '.($alt + 18).'" style="width:100%;height:auto" role="img">';
        foreach ($vals as $i => [$rot, $v]) {
            $h = (int) round($v / $max * $alt);
            $svg .= '<rect x="'.($i * $w + 1).'" y="'.($alt - $h).'" width="'.($w - 2).'" height="'.max(1, $h).'" rx="2" fill="'.$c.'"><title>'.e($rot).': '.$v.'</title></rect>';
            if (count($vals) <= 16 || $i % 3 === 0) {
                $svg .= '<text x="'.($i * $w + $w / 2).'" y="'.($alt + 13).'" font-size="9" text-anchor="middle" fill="currentColor" opacity=".6">'.e($rot).'</text>';
            }
        }

        return $svg.'</svg>';
    };
@endphp
<div class="space-y-5" style="max-width:1200px">
    @if (session('ok'))<p class="rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-4 py-2 text-sm">{{ session('ok') }}</p>@endif
    @if (session('erro'))<p class="rounded-lg border border-red-400/40 bg-red-500/10 px-4 py-2 text-sm">{{ session('erro') }}</p>@endif

    <div class="flex flex-wrap items-center gap-2 text-sm">
        <span class="rounded-full px-3 py-1 font-semibold" style="background:{{ $ambiente === 'staging' ? '#b45309' : '#065f46' }};color:#fff">{{ $ambiente === 'staging' ? 'Staging' : 'Produção' }}</span>
        <span class="opacity-70">Versão no ar: <b>{{ $atual['curto'] ?? 'publicada à mão (fora deste painel)' }}</b>@if ($atual) · {{ \Illuminate\Support\Carbon::parse($atual['em'])->timezone('America/Bahia')->format('d/m H:i') }} @endif</span>
        <span class="flex-1"></span>
        @foreach ([6 => '6 h', 24 => '24 h', 72 => '3 dias', 168 => '7 dias'] as $h => $r)
            <a href="?horas={{ $h }}" class="rounded-full border px-3 py-1 {{ $m['horas'] === $h ? 'border-indigo-400 bg-indigo-500/20' : 'border-white/15' }}">{{ $r }}</a>
        @endforeach
    </div>

    @unless ($m['pronto'])
        <p class="rounded-lg border border-amber-400/40 bg-amber-500/10 px-4 py-2 text-sm">As tabelas de métricas ainda não existem: rode as migrações (publicar uma versão por aqui já roda).</p>
    @endunless

    {{-- números --}}
    <div class="grid gap-3" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">
        @foreach ([
            ['Tempo médio', $m['media_ms'].' ms', 'cor' => $cor($m['media_ms'])],
            ['Mais lenta', $fmt($m['max_ms']).' ms'],
            ['Requisições', $fmt($m['requisicoes'])],
            ['Erros (5xx)', $fmt($m['erros']), 'cor' => $m['erros'] ? '#f87171' : null],
            ['Visitantes hoje', $fmt($m['visitantes']['hoje'])],
            ['Visitantes 7 dias', $fmt($m['visitantes']['semana'])],
            ['Novos usuários hoje', $fmt($m['usuarios']['hoje'])],
            ['Novos em 7 / 30 dias', $fmt($m['usuarios']['semana']).' / '.$fmt($m['usuarios']['mes'])],
            ['Usuários no total', $fmt($m['usuarios']['total'])],
            ...($m['joblinks'] ? [
                ['Joblinks: cadastros hoje', $fmt($m['joblinks']['hoje'])],
                ['Joblinks: 7 dias / total', $fmt($m['joblinks']['semana']).' / '.$fmt($m['joblinks']['total'])],
                ['Joblinks: compras', $fmt($m['joblinks']['compras'])],
            ] : []),
        ] as $c)
            <div class="cartao rounded-xl border border-white/10 p-3">
                <div class="text-xs uppercase tracking-wide opacity-60">{{ $c[0] }}</div>
                <div class="mt-1 text-2xl font-bold" @if (! empty($c['cor'])) style="color:{{ $c['cor'] }}" @endif>{{ $c[1] }}</div>
            </div>
        @endforeach
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
        <section class="cartao rounded-xl border border-white/10 p-4">
            <h3 class="font-semibold">Tempo médio de resposta por hora (ms)</h3>
            {!! $barras(array_map(fn ($h) => [$h['hora'], $h['media']], $m['por_hora']), '#818cf8') !!}
        </section>
        <section class="cartao rounded-xl border border-white/10 p-4">
            <h3 class="font-semibold">Requisições por hora</h3>
            {!! $barras(array_map(fn ($h) => [$h['hora'], $h['total']], $m['por_hora']), '#34d399') !!}
        </section>
        <section class="cartao rounded-xl border border-white/10 p-4">
            <h3 class="font-semibold">Visitantes únicos por dia</h3>
            {!! $barras(array_map(fn ($d) => [$d['dia'], $d['visitantes']], $m['visitas_dia']), '#f472b6') !!}
        </section>
        <section class="cartao rounded-xl border border-white/10 p-4">
            <h3 class="font-semibold">Cadastros por dia</h3>
            {!! $barras(array_map(fn ($d) => [$d['dia'], $d['n']], $m['cadastros_dia']), '#fbbf24') !!}
        </section>
    </div>

    <div class="grid gap-4 lg:grid-cols-2">
        <section class="cartao rounded-xl border border-white/10 p-4 overflow-x-auto">
            <h3 class="font-semibold mb-2">Rotas mais lentas (média)</h3>
            <table class="w-full text-sm"><thead class="opacity-60 text-left"><tr><th>Rota</th><th class="text-right">Média</th><th class="text-right">Máx.</th><th class="text-right">Vezes</th><th class="text-right">Erros</th></tr></thead><tbody>
            @forelse ($m['rotas_lentas'] as $r)
                <tr class="border-t border-white/5"><td class="py-1 pr-2 font-mono text-xs">{{ $r['rota'] }}</td><td class="text-right" style="color:{{ $cor($r['media']) }}">{{ $fmt($r['media']) }} ms</td><td class="text-right">{{ $fmt($r['max']) }}</td><td class="text-right">{{ $fmt($r['total']) }}</td><td class="text-right">{{ $r['erros'] ?: '' }}</td></tr>
            @empty <tr><td colspan="5" class="py-2 opacity-60">Sem dados ainda.</td></tr> @endforelse
            </tbody></table>
        </section>
        <section class="cartao rounded-xl border border-white/10 p-4 overflow-x-auto">
            <h3 class="font-semibold mb-2">Rotas mais acessadas</h3>
            <table class="w-full text-sm"><thead class="opacity-60 text-left"><tr><th>Rota</th><th class="text-right">Vezes</th><th class="text-right">Média</th></tr></thead><tbody>
            @forelse ($m['mais_usadas'] as $r)
                <tr class="border-t border-white/5"><td class="py-1 pr-2 font-mono text-xs">{{ $r['rota'] }}</td><td class="text-right">{{ $fmt($r['total']) }}</td><td class="text-right" style="color:{{ $cor($r['media']) }}">{{ $fmt($r['media']) }} ms</td></tr>
            @empty <tr><td colspan="3" class="py-2 opacity-60">Sem dados ainda.</td></tr> @endforelse
            </tbody></table>
        </section>
    </div>

    @if ($m['joblinks'])
    <section class="cartao rounded-xl border border-white/10 p-4 overflow-x-auto" id="joblinks">
        <h3 class="font-semibold mb-2">Cadastros do Joblinks <span class="text-xs opacity-60">(os 20 mais novos)</span></h3>
        <table class="w-full text-sm"><thead class="opacity-60 text-left"><tr><th>Quando</th><th>Nome</th><th>E-mail</th><th>WhatsApp</th><th>Compra</th><th>E-mails</th></tr></thead><tbody>
        @forelse ($m['joblinks']['lista'] as $c)
            <tr class="border-t border-white/5"><td class="py-1 pr-2 whitespace-nowrap">{{ $c->created_at?->copy()->timezone(config('monitor.fuso'))->format('d/m H:i') }}</td><td class="pr-2">{{ $c->nome }}</td><td class="pr-2">{{ $c->email }}</td>
                <td class="pr-2"><a class="underline" href="https://wa.me/{{ $c->foneCompleto() }}" target="_blank" rel="noopener">{{ $c->fone }}</a></td>
                <td class="pr-2">@if ($c->curso_status)<a class="underline" href="{{ route('pix.admin') }}#cursos-vagas">{{ $c->cursoSituacao() }}</a>@else Não pediu o Pix @endif</td>
                <td>{{ $c->avisos_aceito_em ? $c->avisos_enviados.' de 3' : 'Não aceitou' }}</td></tr>
        @empty <tr><td colspan="6" class="py-2 opacity-60">Nenhum cadastro ainda.</td></tr> @endforelse
        </tbody></table>
    </section>
    @endif

    <section class="cartao rounded-xl border border-white/10 p-4">
        <h3 class="font-semibold mb-2">Erros recentes no log <span class="text-xs opacity-60">(laravel.log, {{ number_format($erros['tamanho'] / 1048576, 1, ',', '.') }} MB)</span></h3>
        <div class="space-y-1 text-sm max-h-96 overflow-auto">
            @forelse ($erros['grupos'] as $g)
                <div class="border-t border-white/5 py-1"><span class="rounded px-1.5 text-xs font-bold" style="background:{{ in_array($g['nivel'], ['ERROR', 'CRITICAL', 'ALERT', 'EMERGENCY'], true) ? '#7f1d1d' : '#78350f' }}">{{ $g['nivel'] }}</span>
                    <span class="opacity-60 text-xs">{{ $g['ultima'] }} · {{ $g['vezes'] }}×</span><div class="font-mono text-xs break-all">{{ $g['mensagem'] }}</div></div>
            @empty <p class="opacity-60">Nenhum erro no fim do log.</p> @endforelse
        </div>
    </section>

    <div class="grid gap-4 lg:grid-cols-2">
        <section class="cartao rounded-xl border border-white/10 p-4">
            <h3 class="font-semibold">Staging</h3>
            @if ($outro)
                <p class="text-sm mt-1">{{ $outro['nome'] }}: <a href="{{ $outro['url'] }}" target="_blank" rel="noopener" class="underline">{{ $outro['url'] }}</a>
                    · {!! $outro['no_ar'] ? '<span style="color:#34d399">no ar</span>' : '<span style="color:#f87171">fora do ar</span>' !!}
                    @if ($outro['versao']) · versão <b>{{ $outro['versao']['curto'] }}</b> @endif</p>
                @if ($ambiente !== 'staging' && ! empty($outro['versao']['sha']))
                    <form method="POST" action="{{ route('admin.monitor.publicar') }}" class="mt-2" onsubmit="return confirm('Publicar em PRODUÇÃO a versão que está no staging ({{ $outro['versao']['curto'] }})?')">
                        @csrf <input type="hidden" name="sha" value="{{ $outro['versao']['sha'] }}">
                        <button class="btn-cab px-3 py-1.5 rounded-lg text-sm font-semibold">Promover a versão do staging para produção</button>
                    </form>
                @endif
            @endif
            <p class="text-xs opacity-60 mt-2">O staging é uma cópia do Work Flower com banco próprio: publique lá primeiro, teste, e depois promova para produção.</p>
        </section>
        <section class="cartao rounded-xl border border-white/10 p-4">
            <h3 class="font-semibold">Histórico de publicações</h3>
            <ul class="text-sm mt-1 space-y-1">
                @forelse ($historico as $h)
                    <li><b>{{ $h['curto'] }}</b> · {{ \Illuminate\Support\Carbon::parse($h['em'])->timezone('America/Bahia')->format('d/m H:i') }} · {{ $h['arquivos'] }} arquivo(s) · {{ $h['por'] }}</li>
                @empty <li class="opacity-60">Nada publicado por este painel ainda.</li> @endforelse
            </ul>
        </section>
    </div>

    <section class="cartao rounded-xl border border-white/10 p-4">
        <h3 class="font-semibold">Versões (GitHub) · publicar ou voltar para uma antiga</h3>
        <p class="text-xs opacity-60 mb-2">Publicar baixa o código do commit, guarda uma cópia do código atual, troca os arquivos, roda as migrações e limpa os caches. Não mexe em .env, storage/ nem vendor/. Voltar para uma versão antiga não desfaz migrações já rodadas.</p>
        <div class="max-h-96 overflow-auto">
        <table class="w-full text-sm"><tbody>
        @forelse ($commits as $c)
            <tr class="border-t border-white/5">
                <td class="py-1 pr-2 font-mono text-xs">{{ $c['curto'] }}</td>
                <td class="pr-2">{{ $c['titulo'] }} @if (($atual['sha'] ?? null) === $c['sha'])<span class="ml-1 rounded bg-emerald-600 px-1.5 text-xs text-white">no ar</span>@endif</td>
                <td class="text-xs opacity-60 whitespace-nowrap pr-2">{{ $c['em'] ? \Illuminate\Support\Carbon::parse($c['em'])->timezone('America/Bahia')->format('d/m H:i') : '' }}</td>
                <td class="text-right"><form method="POST" action="{{ route('admin.monitor.publicar') }}" onsubmit="return confirm('Publicar a versão {{ $c['curto'] }} em {{ $ambiente === 'staging' ? 'STAGING' : 'PRODUÇÃO' }}?')">@csrf<input type="hidden" name="sha" value="{{ $c['sha'] }}"><button class="rounded-lg border border-white/20 px-2 py-0.5 text-xs hover:border-indigo-400">Publicar</button></form></td>
            </tr>
        @empty <tr><td class="opacity-60 py-2">Não deu para ler os commits do GitHub agora.</td></tr> @endforelse
        </tbody></table>
        </div>
    </section>

    <section class="cartao rounded-xl border border-white/10 p-4">
        <h3 class="font-semibold">Cópias do código (antes de cada publicação)</h3>
        <ul class="text-sm mt-1 space-y-1">
            @forelse ($copias as $c)
                <li class="flex items-center gap-2"><span class="font-mono text-xs flex-1">{{ $c['nome'] }}</span><span class="text-xs opacity-60">{{ number_format($c['bytes'] / 1048576, 1, ',', '.') }} MB</span>
                    <form method="POST" action="{{ route('admin.monitor.restaurar') }}" onsubmit="return confirm('Voltar o código para a cópia {{ $c['nome'] }}?')">@csrf<input type="hidden" name="nome" value="{{ $c['nome'] }}"><button class="rounded-lg border border-white/20 px-2 py-0.5 text-xs hover:border-amber-400">Restaurar</button></form></li>
            @empty <li class="opacity-60">Nenhuma cópia ainda (são criadas a cada publicação).</li> @endforelse
        </ul>
    </section>
</div>
@endsection
