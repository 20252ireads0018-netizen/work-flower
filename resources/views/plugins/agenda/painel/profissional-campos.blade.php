@php $marcados = $p ? $p->servicos->pluck('id')->all() : $servicos->pluck('id')->all(); $i = $p->id ?? 'novo'; @endphp
<div class="grade g4">
    <div class="campo"><label for="pnome-{{ $i }}">Nome</label>
        <input id="pnome-{{ $i }}" name="nome" type="text" required maxlength="120" value="{{ $p->nome ?? old('nome') }}"></div>
    <div class="campo"><label for="ptel-{{ $i }}">WhatsApp (opcional)</label>
        <input id="ptel-{{ $i }}" name="telefone" type="tel" maxlength="20" value="{{ $p ? \App\Plugins\Agenda\Fmt::telefone($p->telefone) : old('telefone') }}"></div>
    <div class="campo"><label for="pmail-{{ $i }}">E-mail (opcional)</label>
        <input id="pmail-{{ $i }}" name="email" type="email" maxlength="160" value="{{ $p->email ?? old('email') }}"></div>
    <div class="campo"><label for="pcor-{{ $i }}">Cor na agenda</label>
        <input id="pcor-{{ $i }}" name="cor" type="color" value="{{ $p->cor ?? ['#0f766e', '#7c3aed', '#db2777', '#ea580c', '#2563eb', '#65a30d'][($ativos ?? 0) % 6] }}"></div>
</div>
<div class="campo"><label>Serviços que atende</label>
    @forelse($servicos as $s)
        <label class="marcar"><input type="checkbox" name="servicos[]" value="{{ $s->id }}" @checked(in_array($s->id, $marcados))> {{ $s->nome }}</label>
    @empty
        <span class="suave pequeno">Cadastre os serviços primeiro.</span>
    @endforelse
</div>
