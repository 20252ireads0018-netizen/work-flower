@extends('plugins.agenda.layouts.reserva')
@section('titulo', 'Agendar em ' . $empresa->nome)
@section('conteudo')
@if($fechada)
    <div class="cartao centro">
        <h2>Agendamento online indisponível</h2>
        <p>No momento não é possível agendar por aqui. Entre em contato com {{ $empresa->nome }}@if($empresa->telefone) pelo telefone {{ \App\Plugins\Agenda\Fmt::telefone($empresa->telefone) }}@endif.</p>
    </div>
@elseif($servicos->isEmpty())
    <div class="cartao centro">
        <h2>Agenda em preparação</h2>
        <p>{{ $empresa->nome }} ainda está cadastrando os serviços. Volte em breve.</p>
    </div>
@else
<div class="cartao" x-data="reserva(@js($dadosJs), @js(['servico' => (int) old('servico'), 'profissional' => old('profissional'), 'data' => old('data')]))" x-cloak>
    <div class="passos" aria-hidden="true">
        <template x-for="n in 4"><span :class="{ feito: n <= passo }"></span></template>
    </div>

    @if($errors->any())
        <div class="aviso erro" role="alert">{{ $errors->first() }}</div>
    @endif

    {{-- 1. Serviço --}}
    <section x-show="passo === 1">
        <h2>Escolha o serviço</h2>
        <template x-for="s in servicos" :key="s.id">
            <button type="button" class="opcao" @click="escolherServico(s)">
                <span><b x-text="s.nome"></b><small x-text="[s.duracao, s.descricao].filter(Boolean).join(' · ')"></small></span>
                <span class="preco" x-text="s.preco"></span>
            </button>
        </template>
    </section>

    {{-- 2. Profissional --}}
    <section x-show="passo === 2">
        <button type="button" class="voltar" @click="passo = 1">← Trocar serviço</button>
        <h2>Com quem?</h2>
        <button type="button" class="opcao" @click="escolherProf(0)"><span><b>Qualquer profissional</b><small>Mostra todos os horários livres</small></span></button>
        <template x-for="p in (servico ? servico.profissionais : [])" :key="p.id">
            <button type="button" class="opcao" @click="escolherProf(p.id)">
                <span><b><i class="bolinha" :style="'background:' + p.cor"></i><span x-text="p.nome"></span></b></span>
            </button>
        </template>
    </section>

    {{-- 3. Dia e horário --}}
    <section x-show="passo === 3">
        <button type="button" class="voltar" @click="passo = servico && servico.profissionais.length > 1 ? 2 : 1">← Voltar</button>
        <h2>Escolha o dia e o horário</h2>
        <p class="suave pequeno" x-text="servico ? servico.nome + ' · ' + servico.duracao + ' · ' + nomeProf() : ''"></p>
        @include('plugins.agenda.partials.escolher-dia-hora')
    </section>

    {{-- 4. Dados --}}
    <section x-show="passo === 4">
        <button type="button" class="voltar" @click="passo = 3">← Trocar horário</button>
        <h2>Seus dados</h2>
        <div class="resumo">
            <div><span>Serviço</span><b x-text="servico ? servico.nome : ''"></b></div>
            <div><span>Profissional</span><b x-text="nomeProf()"></b></div>
            <div><span>Quando</span><b x-text="dataExtenso() + ' às ' + hora"></b></div>
            <div x-show="servico && servico.preco"><span>Valor</span><b x-text="servico ? servico.preco : ''"></b></div>
        </div>
        <form method="post" action="{{ route('agendar.reservar', $empresa->slug) }}" @submit="enviando = true">
            @csrf
            <input type="hidden" name="servico" :value="servico ? servico.id : ''">
            <input type="hidden" name="profissional" :value="prof || ''">
            <input type="hidden" name="data" :value="data">
            <input type="hidden" name="hora" :value="hora">
            <div class="campo"><label for="nome">Nome</label>
                <input id="nome" name="nome" type="text" required minlength="2" maxlength="120" autocomplete="name" value="{{ old('nome') }}"></div>
            <div class="campo"><label for="telefone">WhatsApp (com DDD)</label>
                <input id="telefone" name="telefone" type="tel" required inputmode="tel" autocomplete="tel" placeholder="(11) 91234-5678" maxlength="20" value="{{ old('telefone') }}"></div>
            <div class="campo"><label for="email">E-mail (opcional)</label>
                <input id="email" name="email" type="email" maxlength="160" autocomplete="email" value="{{ old('email') }}"></div>
            <div class="campo"><label for="observacoes">Observação (opcional)</label>
                <input id="observacoes" name="observacoes" type="text" maxlength="300" value="{{ old('observacoes') }}"></div>
            <button class="btn primario largo" :disabled="enviando" x-text="enviando ? 'Confirmando…' : 'Confirmar agendamento'">Confirmar agendamento</button>
        </form>
    </section>
</div>
@endif
@endsection

@push('scripts')
@include('plugins.agenda.partials.reserva-js')
<script>
function reserva(d, antigo) {
    return {
        ...agendaLivre(d),
        passo: 1, servicos: d.servicos, servico: null, prof: null, enviando: false,
        init() {
            // depois de um erro do servidor (horário ocupado, dado inválido), volta direto para a escolha do horário
            const s = this.servicos.find(x => x.id === antigo.servico);
            if (s) { this.servico = s; this.prof = Number(antigo.profissional) || 0; this.passo = 3; this.carregarDias(antigo.data); }
        },
        parametros() { return { servico: this.servico.id, profissional: this.prof || '' }; },
        escolherServico(s) {
            this.servico = s;
            if (s.profissionais.length === 1) this.escolherProf(s.profissionais[0].id); else this.passo = 2;
        },
        escolherProf(id) { this.prof = id; this.passo = 3; this.carregarDias(); },
        escolherHora(h) { this.hora = h; this.passo = 4; this.$nextTick(() => document.getElementById('nome').focus()); },
        nomeProf() {
            if (!this.servico) return '';
            const p = this.servico.profissionais.find(x => x.id === this.prof);
            return p ? p.nome : 'Qualquer profissional';
        },
    };
}
</script>
@endpush
