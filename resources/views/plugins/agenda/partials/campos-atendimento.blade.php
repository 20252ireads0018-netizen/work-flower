{{-- Serviço, profissional, data e hora, com sugestão de horários livres. Variáveis: $servicos, $profs, $sel (servico, profissional, data, hora), $ignorar --}}
<div x-data="camposAtendimento(@js(['url' => route('plugins.agenda.livres'), 'ignorar' => $ignorar ?? null, 'servico' => (string) $sel['servico'], 'profissional' => (string) $sel['profissional'], 'data' => $sel['data'], 'hora' => $sel['hora']]))">
    <div class="grade g2">
        <div class="campo"><label for="servico">Serviço</label>
            <select id="servico" name="servico" required x-model="servico" @change="buscar()">
                <option value="">Escolha</option>
                @foreach($servicos as $s)
                    <option value="{{ $s->id }}">{{ $s->nome }} ({{ $s->duracaoTexto() }}{{ $s->preco_centavos ? ', ' . \App\Plugins\Agenda\Fmt::brl($s->preco_centavos) : '' }})</option>
                @endforeach
            </select></div>
        <div class="campo"><label for="profissional">Profissional</label>
            <select id="profissional" name="profissional" required x-model="profissional" @change="buscar()">
                @if($profs->count() > 1)<option value="">Escolha</option>@endif
                @foreach($profs as $p)<option value="{{ $p->id }}">{{ $p->nome }}</option>@endforeach
            </select></div>
        <div class="campo"><label for="data">Data</label>
            <input id="data" name="data" type="date" required x-model="data" @change="buscar()"></div>
        <div class="campo"><label for="hora">Horário</label>
            <input id="hora" name="hora" type="time" required x-model="hora" step="300"></div>
    </div>
    <div class="campo" x-show="livres.length" x-cloak>
        <span class="suave pequeno">Horários livres na grade (toque para usar):</span>
        <div class="linha" style="margin-top:.3rem">
            <template x-for="h in livres" :key="h">
                <button type="button" class="btn mini" :class="{ primario: h === hora }" @click="hora = h" x-text="h"></button>
            </template>
        </div>
    </div>
    <p class="suave pequeno" x-show="buscou && !livres.length" x-cloak>Sem horário livre na grade deste dia. Você ainda pode encaixar digitando o horário.</p>
</div>
@once
@push('scripts')
<script>
function camposAtendimento(c) {
    return {
        servico: c.servico, profissional: c.profissional, data: c.data, hora: c.hora, livres: [], buscou: false,
        init() {
            if (!this.profissional) { const s = document.getElementById('profissional'); if (s.options.length === 1) this.profissional = s.options[0].value; }
            this.buscar();
        },
        async buscar() {
            this.buscou = false; this.livres = [];
            if (!this.servico || !this.profissional || !this.data) return;
            const q = new URLSearchParams({ servico: this.servico, profissional: this.profissional, data: this.data });
            if (c.ignorar) q.set('ignorar', c.ignorar);
            try {
                const r = await fetch(c.url + '?' + q, { headers: { Accept: 'application/json' } });
                if (r.ok) { this.livres = (await r.json()).horarios; this.buscou = true; }
            } catch (e) {}
        },
    };
}
</script>
@endpush
@endonce
