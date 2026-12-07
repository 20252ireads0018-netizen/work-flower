@extends('plugins.memoria.layout')
@section('titulo', $t['obra'])
@section('conteudo')
@php($vencida = $revisao && $revisao->vencida())
@php($sel = $vencida ? 'revisao' : ($modo === 'revisao' && ! $revisao ? 'curto' : $modo))
@php($modos = config('plugin_memoria.modos'))
@php($pistas = implode(' ', array_slice(preg_split('/\s+/u', trim($t['texto'])), 0, 4)))
<div class="estreita" id="ex">
    <p class="peq"><a href="{{ route('plugins.memoria.textos') }}">← Todos os textos</a></p>
    <span class="etiqueta">{{ $t['genero_nome'] }}</span>
    <h1>{{ $t['obra'] }}</h1>
    <p class="meta-obra">{{ $t['autor'] }} · {{ $t['ano_txt'] }} · {{ $t['palavras'] }} palavras</p>

    {{-- 0. configuração --}}
    <section class="fase cartao" data-fase="config">
        <h2>Como vai ser</h2>
        <div class="campo">
            <label>Prazo</label>
            <div class="escolhas">
                @foreach($modos as $k => $m)
                    @php($bloqueado = $k === 'revisao' && ! $revisao)
                    <label @if($bloqueado) style="opacity:.5" title="Faça este texto uma vez para ele entrar na revisão" @endif>
                        <input type="radio" name="modo" value="{{ $k }}" @checked($sel === $k) @disabled($bloqueado)>
                        {{ $m['nome'] }}
                    </label>
                @endforeach
            </div>
            <p class="peq suave" data-desc-modo style="margin-top:8px"></p>
            @if($revisao && ! $vencida)
                <p class="peq suave">Revisão deste texto marcada para {{ $revisao->proxima_em->translatedFormat('d/m \à\s H:i') }}. Antes disso, a revisão conta como leitura comum.</p>
            @endif
        </div>
        <div class="campo" data-so-leitura>
            <label for="tempo">Tempo de leitura: <b data-tempo-txt>{{ $t['segundos'] }} s</b></label>
            <input type="range" id="tempo" min="8" max="150" step="1" value="{{ $t['segundos'] }}" style="width:100%;accent-color:var(--acento)">
            <p class="peq suave">Sugestão para {{ $t['palavras'] }} palavras: {{ $t['segundos'] }} s. Menos tempo, mais difícil.</p>
        </div>
        <div class="campo">
            <label>Como pontuar</label>
            <div class="escolhas">
                <label><input type="radio" name="avaliacao" value="melhor" checked> A melhor das duas</label>
                <label><input type="radio" name="avaliacao" value="ideias"> Só as ideias</label>
                <label><input type="radio" name="avaliacao" value="literal"> Só a exatidão literal</label>
            </div>
            <p class="peq suave" style="margin-top:8px">Exatidão: palavra por palavra, na ordem (acentos e pontuação não contam). Ideias: as proposições do trecho, aceitando sinônimos.</p>
        </div>
        <button class="btn btn-grande" data-comecar>Começar</button>
    </section>

    {{-- 1. leitura --}}
    <section class="fase cartao" data-fase="leitura" hidden>
        <div class="barra-tempo"><i data-barra></i></div>
        <div @class(['trecho', 'poesia' => $t['genero'] === 'poesia']) data-trecho></div>
        <div class="botoes" style="margin-top:18px;justify-content:space-between">
            <span class="relogio" data-relogio></span>
            <button class="btn btn-leve" data-ja-li>Já memorizei</button>
        </div>
    </section>

    {{-- 2. distração (Brown-Peterson) --}}
    <section class="fase cartao distracao" data-fase="distracao" hidden>
        <h2>Agora, uma distração</h2>
        <p>Conte de trás para frente, de 3 em 3, a partir de:</p>
        <div class="num" data-dist-inicio></div>
        <p class="suave peq">Digite o próximo número e aperte Enter. <span data-dist-tempo></span></p>
        <input type="number" inputmode="numeric" data-dist-campo autocomplete="off">
        <p data-dist-placar class="peq" style="margin-top:10px"></p>
    </section>

    {{-- 3. escrita --}}
    <section class="fase cartao" data-fase="escrita" hidden>
        <h2>Escreva o que você lembra</h2>
        <p class="suave" data-dica-escrita>Pode ser palavra por palavra ou com suas palavras. O que importa é chegar perto do texto ou das ideias.</p>
        <p class="citacao" data-pista hidden>Começa assim: “{{ $pistas }}…”</p>
        <textarea data-resposta placeholder="Escreva aqui…" spellcheck="false" autocomplete="off"></textarea>
        <div class="botoes" style="margin-top:12px">
            <button class="btn btn-grande" data-enviar>Ver minha nota</button>
            <button class="btn btn-leve" data-mostrar-pista>Mostrar o começo</button>
        </div>
    </section>

    {{-- 4. resultado --}}
    <section class="fase" data-fase="resultado" hidden>
        <div class="cartao">
            <div class="notas">
                <div class="nota principal"><b data-n-nota></b><span>sua nota</span></div>
                <div class="nota"><b data-n-literal></b><span>exatidão literal</span></div>
                <div class="nota"><b data-n-ideias></b><span>ideias</span></div>
                <div class="nota"><b data-n-pontos></b><span>pontos</span></div>
            </div>
            <p data-salvo class="peq"></p>
        </div>
        <div class="grade-2" style="margin-top:16px">
            <div class="cartao">
                <h3>O texto, com o que você lembrou</h3>
                <p class="peq suave">Destacado: palavras que você acertou na ordem.</p>
                <div class="comparado" data-comparado></div>
                <p class="meta-obra" style="margin-top:12px">{{ $t['autor'] }}, <i>{{ $t['obra'] }}</i> ({{ $t['ano_txt'] }}). {{ $t['fonte'] }}</p>
            </div>
            <div class="cartao">
                <h3>Ideias do trecho</h3>
                <ul class="lista-ideias" data-ideias></ul>
            </div>
        </div>
        <div class="botoes" style="margin-top:18px">
            <a class="btn" href="{{ route('plugins.memoria.texto', $t['slug']) }}">Tentar de novo</a>
            <a class="btn btn-leve" href="{{ route('plugins.memoria.texto', \App\Plugins\Memoria\Acervo::todos()->except($t['slug'])->random()['slug']) }}">Outro texto</a>
            @auth<a class="btn btn-leve" href="{{ route('plugins.memoria.revisar') }}">Fila de revisão</a>@endauth
        </div>
    </section>
</div>
@endsection

@push('scripts')
<script>
(function () {
    const M = window.MEMORIA;
    const TEXTO = @json($t['texto']);
    const MODOS = @json(collect($modos)->map(fn ($m) => $m['desc']));
    const URL_RESP = @json(route('plugins.memoria.texto.responder', $t['slug']));
    const ex = document.getElementById('ex');
    const $ = s => ex.querySelector(s);
    const fase = n => ex.querySelectorAll('[data-fase]').forEach(f => f.hidden = f.dataset.fase !== n);
    let modo, avaliacao, distAcertos = null;

    const atualizarModo = () => {
        modo = ex.querySelector('input[name=modo]:checked').value;
        $('[data-desc-modo]').textContent = MODOS[modo];
        $('[data-so-leitura]').hidden = modo === 'revisao';
    };
    ex.querySelectorAll('input[name=modo]').forEach(i => i.addEventListener('change', atualizarModo));
    atualizarModo();
    const tempo = $('#tempo');
    tempo.addEventListener('input', () => $('[data-tempo-txt]').textContent = tempo.value + ' s');

    $('[data-comecar]').onclick = () => {
        avaliacao = ex.querySelector('input[name=avaliacao]:checked').value;
        if (modo === 'revisao') { escrever(true); return; }
        ler(+tempo.value);
    };

    let fimLeitura;
    function ler(seg) {
        fase('leitura');
        $('[data-trecho]').textContent = TEXTO;
        const barra = $('[data-barra]');
        const ini = performance.now();
        const passo = () => {
            const rest = Math.max(0, seg - (performance.now() - ini) / 1000);
            barra.style.transform = `scaleX(${rest / seg})`;
            $('[data-relogio]').textContent = Math.ceil(rest) + ' s';
            if (rest <= 0) return terminarLeitura();
            fimLeitura = requestAnimationFrame(passo);
        };
        passo();
    }
    $('[data-ja-li]').onclick = () => terminarLeitura();
    function terminarLeitura() {
        cancelAnimationFrame(fimLeitura);
        $('[data-trecho]').textContent = '';
        if (modo === 'distracao') distrair(); else escrever(false);
    }

    function distrair() {
        fase('distracao');
        let atual = 300 + Math.floor(Math.random() * 600);
        distAcertos = 0;
        $('[data-dist-inicio]').textContent = atual;
        const campo = $('[data-dist-campo]');
        campo.value = '';
        campo.focus();
        campo.onkeydown = e => {
            if (e.key !== 'Enter') return;
            const v = parseInt(campo.value, 10);
            if (v === atual - 3) { atual = v; distAcertos++; campo.style.borderColor = 'var(--ok)'; }
            else campo.style.borderColor = 'var(--erro)';
            campo.value = '';
            $('[data-dist-placar]').textContent = distAcertos + ' certo' + (distAcertos === 1 ? '' : 's');
        };
        let s = 20;
        const tick = () => {
            $('[data-dist-tempo]').textContent = `Faltam ${s} s.`;
            if (s-- <= 0) { campo.onkeydown = null; escrever(false); return; }
            setTimeout(tick, 1000);
        };
        tick();
    }

    function escrever(revisao) {
        fase('escrita');
        if (revisao) $('[data-dica-escrita]').textContent = 'Revisão: sem reler. Escreva o que ficou na memória desde a última vez.';
        $('[data-resposta]').focus();
    }
    $('[data-mostrar-pista]').onclick = e => { $('[data-pista]').hidden = false; e.target.remove(); };

    $('[data-enviar]').onclick = async e => {
        e.target.disabled = true;
        try {
            const r = await M.postar(URL_RESP, { resposta: $('[data-resposta]').value, modo, avaliacao, distracao_acertos: distAcertos });
            mostrar(r);
        } catch (err) {
            e.target.disabled = false;
            alert('Não consegui enviar agora. Confira a conexão e tente de novo.');
        }
    };

    function mostrar(r) {
        fase('resultado');
        $('[data-n-nota]').textContent = r.nota;
        $('[data-n-literal]').textContent = r.literal.nota;
        $('[data-n-ideias]').textContent = r.ideias.nota;
        $('[data-n-pontos]').textContent = '+' + r.pontos;
        $('[data-comparado]').innerHTML = r.literal.tokens.map(t => `<span class="${t.ok ? 'ok' : 'no'}">${M.esc(t.t)}</span>`).join(' ')
            .replace(/\n/g, '<br>');
        $('[data-ideias]').innerHTML = r.ideias.ideias.map(i => {
            const p = Math.round(i.cobertura * 100), c = p >= 100 ? 'cheia' : (p > 0 ? 'meia' : 'nada');
            const falta = i.faltou.length && p < 100 ? `<br><small class="suave">faltou: ${i.faltou.map(M.esc).join(', ')}</small>` : '';
            return `<li><span class="pct ${c}">${p}%</span><span>${M.esc(i.texto)}${falta}</span></li>`;
        }).join('');
        const s = $('[data-salvo]');
        if (r.salvo) {
            const contou = r.modo_contado !== modo ? ' (contou como leitura comum: a revisão ainda não tinha vencido)' : '';
            s.innerHTML = `Salvo${contou}. Próxima revisão em <b>${r.proxima.em}</b> (${r.proxima.quando}), caixa ${r.proxima.caixa} de 5.`;
            M.atualizarTotal(r.total);
        } else {
            s.innerHTML = `Os pontos não foram guardados porque você não entrou. <a href="${M.cadastro}">Crie uma conta</a> para guardar e receber este texto de volta na revisão espaçada.`;
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
})();
</script>
@endpush
