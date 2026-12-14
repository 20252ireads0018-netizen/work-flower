"""
Testes de tela (navegador de verdade, Playwright/Chromium) do que o PHPUnit não enxerga: rolagem, skin, reabrir arquivo,
blocos em iframe, Escritorzinho "Pôr na tela", Navegador e Mesa de Escrita com Drive/PDF.

Uso:  python3 tests/Tela/testar_tela.py http://127.0.0.1:8099 email senha [pasta-do-pdfjs] [amostra.pdf]
A conta precisa existir. O script baixa os plugins Escrita, Navegador e Escritorzinho para ela.
Fontes e CDNs externos são bloqueados; o pdf.js é servido da pasta local (npm i pdfjs-dist@3.11.174).
"""
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

BASE, EMAIL, SENHA = sys.argv[1].rstrip('/'), sys.argv[2], sys.argv[3]
PDFJS = sys.argv[4] if len(sys.argv) > 4 else ''
AMOSTRA = sys.argv[5] if len(sys.argv) > 5 else ''
resultados = []


def caso(nome):
    def dec(fn):
        def rodar(*a):
            t = time.time()
            try:
                fn(*a)
                resultados.append((nome, True, f'{time.time() - t:.1f}s'))
            except Exception as e:  # noqa: BLE001 — o teste registra qualquer falha e segue para o próximo
                resultados.append((nome, False, str(e).splitlines()[0][:300]))
        return rodar
    return dec


def ok(cond, msg):
    if not cond:
        raise AssertionError(msg)


def preparar(ctx):
    def rota(route):
        u = route.request.url
        if PDFJS and 'cdnjs.cloudflare.com/ajax/libs/pdf.js/' in u:
            arq = os.path.join(PDFJS, u.split('/')[-1])
            return route.fulfill(path=arq, content_type='application/javascript')
        if not u.startswith(BASE):
            return route.abort()
        return route.continue_()
    ctx.route('**/*', rota)


def entrar(page):
    page.goto(BASE + '/login')
    page.fill('#email', EMAIL)
    page.fill('#password', SENHA)
    page.click('button[type=submit]')
    page.wait_for_load_state('networkidle')
    ok('/login' not in page.url, 'login falhou: ' + page.url)
    for p in ['mesa-escrita', 'navegador', 'escritorzinho']:
        page.evaluate("""async (p) => { const t = document.querySelector('meta[name=csrf-token]').content;
            await fetch('%s/plugins/' + p + '/baixar', { method: 'POST', headers: { 'X-CSRF-TOKEN': t } }); }""" % BASE, p)


MESA = BASE + '/plugins/mesa-escrita/lab/escrita'


def abrir_mesa(page, extra=''):
    page.goto(MESA + extra)
    page.wait_for_selector('#esc-texto')
    page.wait_for_timeout(600)


@caso('Mesa: digitar muito texto faz a tela acompanhar o cursor')
def t_rolagem(page):
    abrir_mesa(page, '?novo=1')
    page.click('#esc-texto')
    for i in range(45):
        page.keyboard.type(f'Linha {i} do texto de teste.')
        page.keyboard.press('Enter')
    page.wait_for_timeout(300)
    topo = page.eval_on_selector('#esc-mesa', 'e => e.scrollTop')
    ok(topo > 200, f'a mesa não rolou (scrollTop={topo})')
    cursor_visivel = page.evaluate("""() => { const r = getSelection().getRangeAt(0).getClientRects()[0] || getSelection().anchorNode.getBoundingClientRect();
        const m = document.getElementById('esc-mesa').getBoundingClientRect(); return r.bottom <= m.bottom && r.top >= m.top; }""")
    ok(cursor_visivel, 'o cursor saiu da área visível')


@caso('Mesa: contagem de palavras continua certa (ignora legenda de imagem)')
def t_contagem(page):
    abrir_mesa(page, '?novo=1')
    page.click('#esc-texto')
    page.keyboard.type('Um dois três. Quatro-cinco d’água!')
    page.keyboard.press('Enter')
    page.keyboard.type('seis')
    page.wait_for_timeout(700)
    txt = page.inner_text('#esc-contagem')
    ok(txt.startswith('6 palavras'), 'contagem errada: ' + txt)


@caso('Mesa: skin de máquina de escrever à vista na barra; liga, muda de cor e desliga')
def t_skin(page):
    abrir_mesa(page, '?novo=1')
    ok(page.get_attribute('#esc-palco', 'data-skin') == 'nenhuma', 'começou com skin')
    ok(page.is_visible('#esc-skin-barra'), 'seletor de skin não aparece na barra')
    page.select_option('#esc-skin-barra', 'maquina')
    ok(page.get_attribute('#esc-palco', 'data-skin') == 'maquina', 'seletor da barra não ligou a skin')
    ok(page.is_visible('.esc-maq-corpo'), 'corpo da máquina não apareceu')
    fonte = page.eval_on_selector('#esc-texto', 'e => getComputedStyle(e).fontFamily')
    ok('Courier' in fonte, 'fonte não é de máquina: ' + fonte)
    page.select_option('#esc-skin', 'maquina-verde')
    ok(page.get_attribute('#esc-palco', 'data-skin') == 'maquina-verde', 'painel não trocou a cor')
    page.click('#esc-texto')
    page.keyboard.type('a')
    ok(page.input_value('#esc-skin-barra') == 'maquina-verde', 'barra não acompanhou o painel')
    page.select_option('#esc-skin-barra', 'nenhuma')
    ok(page.get_attribute('#esc-palco', 'data-skin') == 'nenhuma', 'não desligou')
    ok(not page.is_visible('.esc-maq-corpo'), 'corpo continuou na tela')


@caso('Mesa: salvar, sair e voltar reabre o mesmo arquivo; "Novo" abre folha em branco sem perder o último salvo')
def t_ultimo(page):
    abrir_mesa(page, '?novo=1')
    page.fill('#lab-nome', 'Roteiros Work Flower')
    page.click('#esc-texto')
    page.keyboard.type('Texto do roteiro que precisa voltar.')
    page.click('#lab-salvar')
    page.wait_for_function("() => /projeto=\\d+/.test(location.search)", timeout=8000)
    pid = re.search(r'projeto=(\d+)', page.url).group(1)
    page.goto(BASE + '/painel')
    abrir_mesa(page)  # sem ?projeto
    page.wait_for_function("() => /projeto=\\d+/.test(location.search)", timeout=8000)
    ok(re.search(r'projeto=(\d+)', page.url).group(1) == pid, 'reabriu outro arquivo: ' + page.url)
    page.wait_for_timeout(500)
    ok('precisa voltar' in page.inner_text('#esc-texto'), 'texto não voltou')
    ok(page.input_value('#lab-nome') == 'Roteiros Work Flower', 'nome não voltou')
    page.click('#lab-novo')
    page.wait_for_timeout(300)
    ok('precisa voltar' not in page.inner_text('#esc-texto'), 'Novo não limpou')
    ok('novo=1' in page.url, 'Novo não marcou o endereço: ' + page.url)
    page.reload()  # recarregar a folha nova continua nela
    page.wait_for_timeout(600)
    ok('precisa voltar' not in page.inner_text('#esc-texto'), 'recarregar o Novo trouxe o antigo')
    abrir_mesa(page)  # sair e voltar sem salvar nada novo: volta ao último arquivo salvo
    page.wait_for_function("() => /projeto=\\d+/.test(location.search)", timeout=8000)
    ok(re.search(r'projeto=(\d+)', page.url).group(1) == pid, 'não voltou ao último salvo')


@caso('Mesa: texto enorme (300 mil caracteres) liga o modo leve e a digitação não trava')
def t_grande(page):
    abrir_mesa(page, '?novo=1')
    page.evaluate("""() => { const ed = document.getElementById('esc-texto');
        ed.innerHTML = Array.from({length: 3000}, (_, i) => '<p>Parágrafo ' + i + ' ' + 'palavra '.repeat(12) + '</p>').join('');
        ed.dispatchEvent(new InputEvent('input', {bubbles: true})); }""")
    page.wait_for_timeout(3500)
    ok(page.eval_on_selector('#esc-texto', 'e => e.classList.contains("esc-grande")'), 'modo leve não ligou')
    ok(page.eval_on_selector('#esc-texto', 'e => e.spellcheck') is False, 'corretor não desligou')
    page.click('#esc-texto')
    page.keyboard.press('Control+End')
    t = time.time()
    page.keyboard.type('digitando no fim do texto enorme', delay=0)
    gasto = time.time() - t
    ok(gasto < 3, f'digitar 33 letras levou {gasto:.1f}s')
    page.wait_for_timeout(9000)
    ok(page.inner_text('#esc-contagem').startswith('42.0'), 'contagem do texto grande: ' + page.inner_text('#esc-contagem'))


@caso('Blocos: iframe de plugin não consulta novidades/lembretes; a janela principal sim')
def t_iframes(page):
    pedidos = []
    page.on('request', lambda r: pedidos.append((r.frame == page.main_frame, r.url)) if re.search(r'/sincronia$|/calendario/lembretes', r.url) else None)
    page.goto(BASE + '/painel')
    page.evaluate("""() => { for (let i = 0; i < 3; i++) { const f = document.createElement('iframe'); f.src = '%s/plugins/escritorzinho?cartao=1'; document.body.appendChild(f); } }""" % BASE)
    page.wait_for_timeout(5000)
    dos_iframes = [u for top, u in pedidos if not top]
    do_topo = [u for top, u in pedidos if top]
    ok(not dos_iframes, f'iframes consultaram {len(dos_iframes)}x: {dos_iframes[:2]}')
    ok(do_topo, 'a janela principal não consultou nada')


@caso('Escritorzinho: "Pôr na tela" dentro do bloco pede a janela pela página principal')
def t_pip(page):
    page.goto(BASE + '/painel')
    # o Chrome não deixa trocar documentPictureInPicture com "=": o dublê entra por defineProperty
    page.evaluate("""() => { window.__pip = 0; Object.defineProperty(window, 'documentPictureInPicture', { configurable: true, value: { window: null, requestWindow: async () => {
        window.__pip++; return { document: document.implementation.createHTMLDocument('x'), addEventListener() {}, close() {} }; } } });
        const f = document.createElement('iframe'); f.id = 'ez'; f.style.cssText = 'width:600px;height:600px'; f.src = '%s/plugins/escritorzinho?cartao=1'; document.body.appendChild(f); }""" % BASE)
    fr = page.frame_locator('#ez')
    fr.locator('#ez-aba-pc').click()
    fr.locator('#ez-flutuar').wait_for()
    page.wait_for_timeout(800)
    fr.locator('#ez-flutuar').click()
    page.wait_for_timeout(800)
    ok(page.evaluate('window.__pip') == 1, 'a janela não foi pedida pela página principal')
    ok(fr.locator('#ez-flutuar').inner_text() != 'Pôr na tela', 'o botão não mudou para "Tirar da tela"')
    dica = fr.locator('#ez-flutuar-dica').inner_text()
    ok('ainda não abre' not in dica and 'Não consegui' not in dica, 'mostrou erro: ' + dica)


@caso('Navegador: abrir abas, YouTube vira player, site bloqueado vira cartão, e tudo volta ao recarregar')
def t_navegador(page):
    def conferir(route):
        u = route.request.url
        if 'bloqueado.exemplo' in u:
            return route.fulfill(json={'ok': True, 'embutivel': False, 'url': 'https://bloqueado.exemplo/'})
        return route.continue_()
    page.route('**/plugins/navegador/conferir*', conferir)
    url = BASE + '/plugins/navegador/app?bloco=teste-tela&cartao=1'
    page.goto(url)
    page.fill('#endereco', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
    page.press('#endereco', 'Enter')
    page.wait_for_selector('#palco iframe')
    src = page.get_attribute('#palco iframe', 'src')
    ok(src == 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'player errado: ' + src)
    page.click('.mais')  # no bloco, nova aba é o "+" da faixa de abas
    ok(page.evaluate("document.activeElement.id") == 'endereco', '"+" não pôs o cursor no endereço')
    page.fill('#endereco', 'bloqueado.exemplo')
    page.press('#endereco', 'Enter')
    page.wait_for_selector('.cartao-fora:not([hidden])')
    ok('Abrir em janela' in page.inner_text('.cartao-fora:not([hidden])'), 'cartão sem botão')
    ok(page.locator('.aba').count() == 2, 'deveriam ser 2 abas')
    page.wait_for_timeout(900)  # gravação atrasada
    page.goto(url)
    page.wait_for_timeout(800)
    ok(page.locator('.aba').count() == 2, 'abas não voltaram')
    ok(page.locator('.aba.on span').inner_text() == 'bloqueado.exemplo', 'aba ativa não voltou')
    page.locator('.aba').nth(0).locator('b').click()  # fecha o YouTube
    page.wait_for_timeout(900)
    page.goto(url)
    page.wait_for_timeout(500)
    ok(page.locator('.aba').count() == 1, 'fechar aba não foi guardado')


@caso('Mesa + Drive: abrir arquivo do Drive, editar e gravar na cópia (com a origem certa)')
def t_drive(page):
    enviados = []
    def lista(route):
        return route.fulfill(json={'ok': True, 'conectado': True, 'arquivos': [
            {'id': 'pastaroteiros1', 'nome': 'Roteiros', 'mime': 'application/vnd.google-apps.folder'},
            {'id': 'docoriginal01', 'nome': 'Roteiro do livro', 'mime': 'application/vnd.google-apps.document'},
            {'id': 'planilha0001', 'nome': 'Planilha', 'mime': 'application/vnd.google-apps.spreadsheet'}]})
    def abrir(route):
        return route.fulfill(json={'ok': True, 'nome': 'Roteiro do livro', 'html': '<p>Original vindo do Drive.</p><script>alert(1)</script>', 'copia': None})
    def salvar(route):
        enviados.append(json.loads(route.request.post_data))
        return route.fulfill(json={'ok': True, 'copia': {'id': 'copia1', 'link': 'https://docs.google.com/document/d/copia1/edit'}})
    page.route('**/google/drive?*', lista)
    page.route('**/google/drive', lista)
    page.route('**/plugins/mesa-escrita/drive/abrir*', abrir)
    page.route('**/plugins/mesa-escrita/drive/salvar', salvar)
    abrir_mesa(page, '?novo=1')
    page.click('#esc-drive-abrir')
    page.wait_for_selector('dialog [data-lista] button')
    nomes = page.locator('dialog [data-lista] button').all_inner_texts()
    ok(not any('Planilha' in n for n in nomes), 'planilha não deveria aparecer: %s' % nomes)
    page.locator('dialog [data-lista] button', has_text='Roteiro do livro').click()
    page.wait_for_function("() => document.getElementById('esc-texto').innerText.includes('Original vindo do Drive')")
    ok(page.locator('#esc-texto script').count() == 0, 'script do Drive entrou no texto')
    ok('Ligado a' in page.inner_text('#esc-drive-estado'), 'não mostrou que está ligado ao Drive')
    page.click('#esc-texto')
    page.keyboard.press('Control+End')
    page.keyboard.type(' Mudança minha.')
    page.click('#esc-drive-salvar')
    page.wait_for_timeout(800)
    ok(enviados and enviados[-1]['origem'] == 'docoriginal01', 'não gravou com a origem certa: %s' % enviados)
    ok('Mudança minha' in enviados[-1]['html'], 'mudança não foi enviada')
    ok('Abrir cópia' in page.inner_text('#esc-drive-estado'), 'sem link da cópia')
    # ligação ao Drive vai junto com o projeto salvo
    page.fill('#lab-nome', 'Com Drive')
    page.click('#lab-salvar')
    page.wait_for_function("() => /projeto=\\d+/.test(location.search)", timeout=8000)
    page.reload()
    page.wait_for_function("() => document.getElementById('esc-drive-estado').innerText.includes('Ligado a')", timeout=8000)


@caso('Mesa: abrir PDF do computador vira texto editável')
def t_pdf(page):
    if not (PDFJS and AMOSTRA):
        raise AssertionError('faltou a pasta do pdf.js ou o PDF de amostra')
    abrir_mesa(page, '?novo=1')
    page.set_input_files('#esc-pdf-arq', AMOSTRA)
    page.wait_for_function("() => document.getElementById('esc-texto').innerText.includes('Pagina dois')", timeout=15000)
    t = page.inner_text('#esc-texto')
    ok('Capitulo um' in t and 'mare subiu' in t, 'texto do PDF incompleto: ' + t[:200])
    ok(page.eval_on_selector('#esc-texto', 'e => e.isContentEditable'), 'não ficou editável')
    ok('2 páginas' in page.inner_text('#esc-drive-estado'), page.inner_text('#esc-drive-estado'))


@caso('Bonequinho do Claude: aparece com a frase quando o Claude está usando o conector e some depois')
def t_bonequinho(page):
    estado = {'claude': None}
    def sinc(route):
        return route.fulfill(json={'agora': int(time.time() * 1000), 'novidades': [], 'claude': estado['claude']})
    page.route('**/sincronia', sinc)
    page.goto(BASE + '/painel')
    page.wait_for_timeout(3500)
    ok(page.locator('.wfcl').count() == 0, 'apareceu sem o Claude estar trabalhando')
    estado['claude'] = {'frase': 'Criando a tarefa “Editar vídeo”', 'acao': 'criar_tarefa', 'em': int(time.time() * 1000)}
    page.wait_for_timeout(3200)
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_selector('.wfcl', timeout=5000)
    ok('Editar vídeo' in page.inner_text('.wfcl-fala'), 'frase errada: ' + page.inner_text('.wfcl-fala'))
    estado['claude'] = {'frase': 'antiga', 'acao': 'x', 'em': int(time.time() * 1000) - 600000}
    page.wait_for_timeout(3200)  # o sino espera 3 s entre conferências
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_selector('.wfcl', state='detached', timeout=5000)
    page.unroute('**/sincronia')


with sync_playwright() as pw:
    nav = pw.chromium.launch()
    ctx = nav.new_context(viewport={'width': 1280, 'height': 800})
    ctx.add_cookies([{'name': 'wf_app', 'value': '1', 'url': BASE}])
    preparar(ctx)
    pg = ctx.new_page()
    erros_js = []
    pg.on('pageerror', lambda e: erros_js.append(str(e)))
    entrar(pg)
    for t in [t_rolagem, t_contagem, t_skin, t_ultimo, t_grande, t_iframes, t_pip, t_navegador, t_drive, t_pdf, t_bonequinho]:
        t(pg)
    nav.close()

falhas = [r for r in resultados if not r[1]]
for nome, passou, info in resultados:
    print(('OK   ' if passou else 'FALHA'), nome, '·', info)
proprios = [e for e in erros_js if 'esm.sh' not in e and 'fonts.g' not in e]
print('Erros de JavaScript nas páginas:', len(proprios))
for e in proprios[:10]:
    print('   ', e[:200])
print(f'{len(resultados) - len(falhas)}/{len(resultados)} passaram')
sys.exit(1 if falhas or proprios else 0)
