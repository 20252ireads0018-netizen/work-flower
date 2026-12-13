"""Simula N usuários usando o Work Flower: login, páginas principais, plugins em blocos (iframes) e as consultas periódicas
que o navegador faz sozinho. Compara tempos por rota e conta respostas 429 (too many requests)."""
import re, sys, time, random, threading, collections, statistics, urllib.request, urllib.parse, http.cookiejar
BASE = sys.argv[1]; N = int(sys.argv[2]); DUR = int(sys.argv[3]); BLOCOS = int(sys.argv[4])  # iframes de plugin abertos por pessoa
stats = collections.defaultdict(list); codes = collections.Counter(); lock = threading.Lock()
def req(op, nome, path, data=None, method=None, headers=None):
    h = {'Accept': 'text/html'} | (headers or {})
    r = urllib.request.Request(BASE + path, data=data, method=method, headers=h)
    t = time.time()
    try:
        resp = op.open(r, timeout=60); body = resp.read(); c = resp.status
    except urllib.error.HTTPError as e: body = e.read(); c = e.code
    except Exception: body = b''; c = 0
    with lock: stats[nome].append(time.time() - t); codes[(nome, c)] += 1
    return c, body
def usuario(i):
    cj = http.cookiejar.CookieJar(); op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    c, b = req(op, 'login (form)', '/login')
    tok = re.search(rb'name="_token" value="([^"]+)"', b) or re.search(rb'csrf-token" content="([^"]+)"', b)
    req(op, 'login (post)', '/login', urllib.parse.urlencode({'_token': tok.group(1).decode(), 'email': f't{i}@teste.local', 'password': 'senha12345'}).encode())
    for nome, p in [('painel', '/painel'), ('areas.diverso', '/areas/diverso'), ('plugins', '/plugins')]:
        req(op, nome, p)
    fim = time.time() + DUR; prox = collections.defaultdict(float)
    # janelas abertas: a página principal + BLOCOS iframes de plugin, cada uma com seus "relógios"
    janelas = 1 + BLOCOS
    while time.time() < fim:
        agora = time.time()
        for j in range(janelas):
            for nome, path, cada in [('sincronia.novidades', '/sincronia', 10), ('calendario.lembretes', '/calendario/lembretes', 300)]:
                k = (j, nome)
                if prox[k] == 0: prox[k] = agora + random.uniform(0, 3)
                if agora >= prox[k]:
                    req(op, nome, path, headers={'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest'}); prox[k] = agora + cada
        if random.random() < 0.02: req(op, 'mesa (inspiração)', '/plugins/mesa-escrita/inspiracao-dinamica', headers={'Accept': 'application/json'})
        time.sleep(0.5)
ts = [threading.Thread(target=usuario, args=(i,)) for i in range(1, N + 1)]
t0 = time.time()
for t in ts: t.start(); time.sleep(0.03)
for t in ts: t.join()
print(f'{N} usuários, {BLOCOS} blocos de plugin cada, {DUR}s, total {time.time()-t0:.0f}s')
print(f'{"rota":28} {"vezes":>6} {"média":>8} {"p95":>8} {"máx":>8}  códigos')
for nome, v in sorted(stats.items(), key=lambda x: -statistics.mean(x[1])):
    v2 = sorted(v); p95 = v2[int(len(v2) * .95) - 1] if v2 else 0
    cs = {c: n for (r, c), n in codes.items() if r == nome}
    print(f'{nome:28} {len(v):6} {statistics.mean(v)*1000:7.0f}ms {p95*1000:7.0f}ms {max(v)*1000:7.0f}ms  {cs}')
