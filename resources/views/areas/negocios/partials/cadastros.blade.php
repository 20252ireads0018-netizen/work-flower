{{-- Cartão "Lançar venda ou custo": cadastro de produtos, canais e categorias de custo sem sair do quadro.
     Produtos usam o mesmo catálogo e formulário de Negócios › Produtos; canais e categorias ficam no negócio (js/carteira.js, cad). --}}
<div x-show="cad.aberto === 'produtos'" x-cloak class="space-y-3">
    <form x-show="prod.aberto" class="space-y-2" @submit.prevent="salvarProdutoCad($el)">
        <b class="block text-sm" x-text="prod.form.id ? 'Editar produto' : 'Novo produto ou serviço'"></b>
        <div class="flex gap-1.5">
            <button type="button" class="chip" :class="{ 'ativo': prod.form.tipo === 'produto' }" @click="prod.form.tipo = 'produto'">Produto</button>
            <button type="button" class="chip" :class="{ 'ativo': prod.form.tipo === 'servico' }" @click="prod.form.tipo = 'servico'; prod.form.estoque = ''">Serviço</button>
        </div>
        <div class="ng-dois">
            <label class="ng-campo"><span>Nome</span><input class="campo" x-model="prod.form.nome" maxlength="120" required></label>
            <label class="ng-campo"><span>Preço de venda (R$)</span><input class="campo" type="number" min="0.01" step="0.01" x-model="prod.form.preco" required></label>
            <label class="ng-campo"><span>Custo (R$, opcional)</span><input class="campo" type="number" min="0" step="0.01" x-model="prod.form.custo"></label>
            <label class="ng-campo" x-show="prod.form.tipo === 'produto'"><span>Estoque (vazio = não controlar)</span><input class="campo" type="number" min="0" step="1" x-model="prod.form.estoque"></label>
            <label class="ng-campo"><span>Categoria</span><input class="campo" x-model="prod.form.categoria" maxlength="60" list="ng-cats-lanc" placeholder="Ex.: Bolos"></label>
            <label class="ng-campo"><span>SKU / código (opcional)</span><input class="campo" x-model="prod.form.sku" maxlength="40"></label>
        </div>
        <label class="flex items-center gap-2 text-sm" x-show="prod.temLoja"><input type="checkbox" x-model="prod.form.na_loja"> Mostrar na loja virtual</label>
        <div class="flex flex-wrap items-center gap-2">
            <button type="submit" class="btn" :disabled="prod.salvando" x-text="prod.salvando ? 'Salvando…' : (prod.form.id ? 'Salvar' : 'Cadastrar')"></button>
            <button type="button" class="btn-sec" @click="prod.aberto = false; prod.erro = ''">Cancelar</button>
        </div>
        <datalist id="ng-cats-lanc"><template x-for="c in prod.cats" :key="c"><option :value="c"></option></template></datalist>
    </form>
    <p class="erro" x-show="prod.erro" x-text="prod.erro"></p>
    <div class="flex flex-wrap items-center gap-2" x-show="!prod.aberto">
        <button type="button" class="btn" @click="novoProduto()">+ Novo produto ou serviço</button>
        @unless (\App\Support\CartaoAtivo::aba()){{-- o cartão ativo não traz a aba Produtos --}}
        <button type="button" class="link-prim text-xs" @click="ir('produtos')">Foto, descrição e lista completa</button>
        @endunless
        <input type="search" class="campo" x-show="prod.lista.length > 6" x-model="cad.busca" placeholder="Buscar por nome, SKU ou categoria" aria-label="Buscar produtos">
    </div>
    <p class="text-sm texto-2" x-show="prod.carregado && !prod.lista.length && !prod.aberto">Nenhum produto ainda.</p>
    <ul class="space-y-1.5">
        <template x-for="p in produtosCad()" :key="p.id">
            <li class="wf-linha">
                <div class="min-w-0">
                    <p class="font-medium truncate" x-text="p.nome"></p>
                    <p class="text-xs texto-2" x-text="brl(p.preco) + (p.custo === null ? '' : ' · custo ' + brl(p.custo)) + ' · ' + estoqueTexto(p)"></p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <button type="button" class="link-prim text-xs" @click="venderProduto(p)" title="Lançar uma venda deste produto">Vender</button>
                    <button type="button" class="link-prim text-xs" @click="editarProduto(p)">Editar</button>
                    <button type="button" class="mini-btn perigo" title="Apagar do catálogo" :aria-label="'Apagar ' + p.nome" @click="remProdutoCad(p)">✕</button>
                </div>
            </li>
        </template>
    </ul>
</div>

@foreach (['canais' => ['Novo canal (ex.: Instagram, Feira)', 60], 'cats' => ['Nova categoria de custo', 40]] as $tipo => [$dica, $max])
<div x-show="cad.aberto === '{{ $tipo }}'" x-cloak class="space-y-3">
    <div class="flex gap-2">
        <input class="campo flex-1 min-w-0" x-model="cad.nome" maxlength="{{ $max }}" placeholder="{{ $dica }}" aria-label="{{ $dica }}" @keydown.enter.prevent="addCad('{{ $tipo }}')">
        <button type="button" class="btn" @click="addCad('{{ $tipo }}')">Adicionar</button>
    </div>
    <p class="erro" x-show="cad.erro" x-text="cad.erro"></p>
    <ul class="space-y-1.5">
        <template x-for="c in listaCad('{{ $tipo }}')" :key="c.id">
            <li class="wf-linha">
                <p class="font-medium truncate min-w-0" x-show="cad.editando !== c.id" x-text="c.nome"></p>
                <input class="campo flex-1 min-w-0" x-show="cad.editando === c.id" x-model="cad.texto" maxlength="{{ $max }}" aria-label="Nome"
                       @keydown.enter.prevent="renomearCad('{{ $tipo }}', c)" @keydown.escape.stop="cad.editando = null; cad.erro = ''">
                <div class="flex items-center gap-2 shrink-0">
                    <button type="button" class="link-prim text-xs" x-show="cad.editando !== c.id" @click="editarCad(c)">Editar</button>
                    <button type="button" class="link-prim text-xs" x-show="cad.editando === c.id" @click="renomearCad('{{ $tipo }}', c)">Salvar</button>
                    <button type="button" class="mini-btn perigo" title="Tirar da lista" :aria-label="'Tirar ' + c.nome" @click="remCad('{{ $tipo }}', c)">✕</button>
                </div>
            </li>
        </template>
    </ul>
</div>
@endforeach
