<script>
// Busca de dias e horários livres, compartilhada entre a reserva e a remarcação.
function agendaLivre(cfg) {
    return {
        dias: [], data: null, horarios: [], hora: null,
        carregandoDias: false, carregandoHoras: false, erroRede: '',
        parametros() { return {}; },
        async buscar(url, extra) {
            const q = new URLSearchParams({ ...this.parametros(), ...(extra || {}) });
            const r = await fetch(url + '?' + q, { headers: { Accept: 'application/json' } });
            if (!r.ok) throw new Error(r.status === 429 ? 'Muitas consultas seguidas. Aguarde um minuto e tente de novo.' : 'Não foi possível carregar os horários. Tente de novo.');
            return r.json();
        },
        async carregarDias(preferida) {
            this.carregandoDias = true; this.erroRede = ''; this.dias = []; this.data = null; this.horarios = []; this.hora = null;
            try {
                this.dias = (await this.buscar(cfg.urlDias)).dias;
                const alvo = this.dias.find(d => d.livre && d.data === preferida) || this.dias.find(d => d.livre);
                if (alvo) await this.escolherDia(alvo.data);
            } catch (e) { this.erroRede = e.message; }
            this.carregandoDias = false;
        },
        async escolherDia(data) {
            this.data = data; this.hora = null; this.carregandoHoras = true; this.erroRede = '';
            try { this.horarios = (await this.buscar(cfg.urlHorarios, { data })).horarios; }
            catch (e) { this.erroRede = e.message; this.horarios = []; }
            this.carregandoHoras = false;
        },
        escolherHora(h) { this.hora = h; },
        dataExtenso() {
            if (!this.data) return '';
            const [a, m, d] = this.data.split('-').map(Number);
            return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
        },
    };
}
</script>
