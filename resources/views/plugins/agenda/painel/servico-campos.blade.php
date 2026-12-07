@php $marcados = $s ? $s->profissionais->pluck('id')->all() : $profs->pluck('id')->all(); $i = $s->id ?? 'novo'; @endphp
<div class="grade g3">
    <div class="campo"><label for="nome-{{ $i }}">Nome</label>
        <input id="nome-{{ $i }}" name="nome" type="text" required maxlength="120" value="{{ $s->nome ?? old('nome') }}" placeholder="Ex.: Corte masculino"></div>
    <div class="campo"><label for="dur-{{ $i }}">Duração (minutos)</label>
        <input id="dur-{{ $i }}" name="duracao_min" type="number" required min="5" max="720" step="5" value="{{ $s->duracao_min ?? old('duracao_min', 30) }}"></div>
    <div class="campo"><label for="preco-{{ $i }}">Preço (R$)</label>
        <input id="preco-{{ $i }}" name="preco" type="text" inputmode="decimal" value="{{ $s ? number_format($s->preco_centavos / 100, 2, ',', '.') : old('preco') }}" placeholder="0,00"></div>
</div>
<div class="campo"><label for="desc-{{ $i }}">Descrição (opcional)</label>
    <input id="desc-{{ $i }}" name="descricao" type="text" maxlength="300" value="{{ $s->descricao ?? old('descricao') }}"></div>
<div class="campo"><label>Quem atende</label>
    @foreach($profs as $p)
        <label class="marcar"><input type="checkbox" name="profissionais[]" value="{{ $p->id }}" @checked(in_array($p->id, $marcados))> {{ $p->nome }}</label>
    @endforeach
</div>
