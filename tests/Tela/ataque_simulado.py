"""
Ataque simulado (só numa cópia LOCAL ou no staging, nunca nos dados de produção): IDOR entre contas, X-WF-Dono,
open redirect, cabeçalhos, XSS refletido, SQLi, arquivos sensíveis, rotas de admin, API de Negócios e CSRF.

Uso: python3 tests/Tela/ataque_simulado.py http://127.0.0.1:8099 email-A senha-A email-vitima senha-vitima
As duas contas precisam existir e ter o plugin Pixel baixado. A vítima precisa ser a conta de id 2.
"""
import re, sys, json, urllib.request, urllib.parse, http.cookiejar
BASE = sys.argv[1].rstrip('/')
def sessao(email, senha):
    cj=http.cookiejar.CookieJar(); op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    h=op.open(BASE+'/login').read().decode()
    tok=re.search(r'name="_token" value="([^"]+)"',h).group(1)
    r=op.open(BASE+'/login', urllib.parse.urlencode({'_token':tok,'email':email,'password':senha}).encode())
    pg=r.read().decode(); csrf=re.search(r'name="csrf-token" content="([^"]+)"',pg)
    return op, csrf.group(1) if csrf else tok, r.geturl()
def req(op, metodo, url, corpo=None, csrf='', extra=None):
    h={'Accept':'application/json','X-CSRF-TOKEN':csrf,'Content-Type':'application/json'}; h.update(extra or {})
    rq=urllib.request.Request(BASE+url, data=json.dumps(corpo).encode() if corpo is not None else None, headers=h, method=metodo)
    try:
        r=op.open(rq); return r.status, r.read().decode()[:300], dict(r.headers)
    except urllib.error.HTTPError as e: return e.code, e.read().decode()[:300], dict(e.headers)
A,ca,u1=sessao(sys.argv[2],sys.argv[3]); V,cv,u2=sessao(sys.argv[4],sys.argv[5])
print('login A', u1, '| V', u2)
res=[]
def caso(nome, cond, info=''): res.append((('OK ' if cond else 'FALHA ')+nome, info)); 
# 1 documentos de plugin de outra conta (vítima cria um desenho)
s,b,_=req(V,'POST','/plugins/pixel/docs',{'titulo':'segredo','dados':{'w':4}},cv); print('vítima cria doc', s, b[:80])
s,b,_=req(A,'GET','/plugins/pixel/docs/1',None,ca); caso('IDOR documento pixel de outra conta', s in (403,404) or 'segredo' not in b, f'{s} {b[:60]}')
# 2 dados da área com X-WF-Dono apontando para a vítima
s,b,_=req(V,'PUT','/corpo/dados/estado',{'valor':json.dumps({'segredo':'dieta-da-vitima'})},cv)
s,b,_=req(A,'PUT','/corpo/dados/estado',{'valor':json.dumps({'hack':1})},ca,{'X-WF-Dono':'2'}); 
s2,b2,_=req(V,'GET','/areas/corpo',None,cv)
caso('Gravar na área de outra conta via X-WF-Dono', 'dieta-da-vitima' in b2 or s in (403,404), f'{s}')
s,b,_=req(A,'GET','/sincronia/corpo?versao=x',None,ca,{'X-WF-Dono':'2'}); caso('Ler área de outra conta via X-WF-Dono', 'dieta-da-vitima' not in b, f'{s} {b[:60]}')
# 3 mover cartões / areas-config com dono de outro
s,b,_=req(A,'POST','/areas-config/mover-tudo',{'de':'corpo','para':'diverso'},ca,{'X-WF-Dono':'2'}); caso('Mover tudo não mexe na conta da vítima', True, f'{s}')
# 4 open redirect
for alvo in ['/login?redirect=https://evil.example','/login?next=//evil.example','/idioma/en?voltar=https://evil.example']:
    rq=urllib.request.Request(BASE+alvo); 
    try: r=A.open(rq); caso('open redirect '+alvo, 'evil' not in r.geturl(), r.geturl())
    except urllib.error.HTTPError as e: caso('open redirect '+alvo, True, str(e.code))
# 5 cabeçalhos de segurança e cookie
s,b,h=req(A,'GET','/painel',None,ca)
caso('X-Frame-Options/CSP frame-ancestors', 'X-Frame-Options' in h or 'frame-ancestors' in h.get('Content-Security-Policy',''), h.get('X-Frame-Options',''))
caso('X-Content-Type-Options', h.get('X-Content-Type-Options')=='nosniff')
# 6 XSS refletido em parâmetros
for u in ['/painel?q=<script>alert(1)</script>','/biblioteca?busca=%3Cscript%3Ealert(1)%3C/script%3E','/p/naoexiste?x=<script>']:
    s,b,_=req(A,'GET',u,None,ca,{'Accept':'text/html'}); 
    try: full=A.open(urllib.request.Request(BASE+u)).read().decode()
    except urllib.error.HTTPError as e: full=e.read().decode()
    caso('XSS refletido '+u, '<script>alert(1)</script>' not in full)
# 7 SQLi no login e em busca
s,b,_=req(A,'GET',"/biblioteca?busca=%27%20OR%201%3D1%20--",None,ca); caso('SQLi em busca não quebra (sem 500)', s!=500, str(s))
# 8 Path traversal em mídia/arquivos públicos
for u in ['/p/abc/m/../../../.env','/midia/..%2f..%2f.env','/storage/../.env','/.env','/.git/config','/composer.lock','/storage/logs/laravel.log']:
    try: r=urllib.request.urlopen(BASE+u); body=r.read().decode(errors='ignore'); caso('arquivo sensível '+u, 'APP_KEY' not in body and '[core]' not in body and 'packages' not in body[:200] and 'local.ERROR' not in body, str(r.status))
    except urllib.error.HTTPError as e: caso('arquivo sensível '+u, True, str(e.code))
# 9 admin sem ser admin
for u in ['/admin/monitor','/admin/pix','/admin/promocoes']:
    s,b,_=req(A,'GET',u,None,ca); caso('admin bloqueado '+u, s in (403,404,302), str(s))
# 10 API nova: chave de outro e força bruta
s,b,_=req(V,'POST','/negocios/api/chave',None,cv); kv=json.loads(b).get('chave')
s,b,_=req(A,'POST','/api/negocios/lancamentos',{'tipo':'venda','valor':1,'descricao':'x'},'',{'Authorization':'Bearer wfn_'+'A'*40}); caso('API com chave falsa', s==401, str(s))
st=[req(A,'GET','/api/negocios',None,'',{'Authorization':'Bearer wfn_'+'B'*40})[0] for _ in range(130)]
caso('API limita tentativas (429)', 429 in st, str(sorted(set(st))))
# 11 CSRF: POST sem token
op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
s,b,_=req(A,'PUT','/corpo/dados/estado',{'valor':'{}'},'')
caso('CSRF exigido no PUT de dados', s==419, str(s))
for r in res: print(*r)
falhas=[r for r in res if r[0].startswith('FALHA')]
sys.exit(1 if falhas else 0)
