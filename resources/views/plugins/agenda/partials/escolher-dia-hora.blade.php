{{-- Faixa de dias + grade de horários livres (usa o componente Alpine "agendaLivre" de partials.reserva-js) --}}
<div x-show="carregandoDias" class="vazio">Procurando horários livres…</div>
<div x-show="!carregandoDias && dias.length && !dias.some(d => d.livre)" class="aviso alerta">Não há horários livres nos próximos dias. Tente outro profissional ou fale com a gente.</div>
<div x-show="erroRede" class="aviso erro" x-text="erroRede"></div>
<div class="dias" x-show="!carregandoDias" role="listbox" aria-label="Dia">
    <template x-for="d in dias" :key="d.data">
        <button type="button" class="dia" :class="{ sel: d.data === data }" :disabled="!d.livre" @click="escolherDia(d.data)"
                :aria-label="d.semana + ' ' + d.dia + ' ' + d.mes" :aria-selected="d.data === data">
            <small x-text="d.semana"></small><b x-text="d.dia"></b><small x-text="d.mes"></small>
        </button>
    </template>
</div>
<div x-show="data">
    <div x-show="carregandoHoras" class="vazio">Carregando horários…</div>
    <div x-show="!carregandoHoras && !horarios.length" class="vazio">Nenhum horário livre neste dia.</div>
    <div class="horas" x-show="!carregandoHoras">
        <template x-for="h in horarios" :key="h">
            <button type="button" class="hora" :class="{ sel: h === hora }" @click="escolherHora(h)" x-text="h"></button>
        </template>
    </div>
</div>
