import sqlite3, json, sys
D='/tmp/sq/bancos-antigos/'
out=[]
def con(f):
    c=sqlite3.connect(D+f); c.row_factory=sqlite3.Row; c.text_factory=lambda b: b.decode('utf-8','replace'); return c
def lit(v):
    if v is None: return 'NULL'
    if isinstance(v,(int,float)): return repr(v)
    return "'"+str(v).replace('\\','\\\\').replace("'","''")+"'"
def ins(tab, row, sub={}, drop=('id',)):
    cols=[k for k in row.keys() if k not in drop]
    vals=[sub.get(k, lit(row[k])) for k in cols]
    out.append(f"insert into `{tab}` (`"+"`, `".join(cols)+"`) values ("+", ".join(vals)+");")
def conta(u, var, plugin):
    e=lit(u['email'].lower())
    out.append(f"insert into users (name, email, password, email_verified_at, created_at, updated_at) select {lit(u['name'])}, {e}, {lit(u['password'])}, now(), now(), now() from dual where not exists (select 1 from users where lower(email)={e});")
    out.append(f"set {var} = (select id from users where lower(email)={e} limit 1);")
    out.append(f"insert ignore into plugins_usuario (user_id, plugin, instalado_em) values ({var}, '{plugin}', now());")
REAL=lambda email: not any(x in email for x in ('example','exemplo'))

# ---------- Memória ----------
m=con('memoria.sqlite')
for u in m.execute('select * from users'):
    if not REAL(u['email']): continue
    conta(u,'@um','memoria')
    perfil={'pontos':u['pontos'],'sequencia':u['sequencia'],'melhor_sequencia':u['melhor_sequencia'],'ultimo_dia':(u['ultimo_dia'] or '')[:10] or None}
    rev={r['trecho']:{'repeticoes':r['repeticoes'],'facilidade':r['facilidade'],'intervalo_min':r['intervalo_min'],'proxima_em':r['proxima_em'],'ultima_nota':r['ultima_nota'],'ultima_em':r['ultima_em']} for r in m.execute('select * from revisoes where user_id=?',(u['id'],))}
    ten=[{'exercicio':t['exercicio'],'tipo':t['tipo'],'trecho':t['trecho'],'modo':t['modo'],'nota':t['nota'],'pontos':t['pontos'],'detalhes':json.loads(t['detalhes']) if t['detalhes'] else [],'created_at':t['created_at']} for t in m.execute('select * from tentativas where user_id=? order by id',(u['id'],))]
    for k,v in (('perfil',perfil),('revisoes',rev),('tentativas',ten)):
        out.append(f"insert into plugin_dados (user_id, plugin, chave, valor, created_at, updated_at) values (@um, 'memoria', '{k}', {lit(json.dumps(v,ensure_ascii=False))}, now(), now()) on duplicate key update valor=values(valor), updated_at=now();")

# ---------- Agenda ----------
a=con('agenda.sqlite')
for emp in a.execute('select * from empresas'):
    dono=a.execute("select * from users where empresa_id=? and papel='dono' order by id limit 1",(emp['id'],)).fetchone()
    if not dono or not REAL(dono['email']): continue
    conta(dono,'@ua','agenda')
    ins('ag_empresas', emp, {'user_id':'@ua','plano':"'workflower'"}, drop=('id','user_id'))
    out[-1]=out[-1].replace('(`','(`user_id`, `',1).replace('values (','values (@ua, ',1)
    out.append('set @ae = last_insert_id();')
    for p in a.execute('select * from profissionais where empresa_id=?',(emp['id'],)):
        ins('ag_profissionais', p, {'empresa_id':'@ae','convite_token':'NULL'}); out.append(f"set @ap{p['id']} = last_insert_id();")
    for s in a.execute('select * from servicos where empresa_id=?',(emp['id'],)):
        ins('ag_servicos', s, {'empresa_id':'@ae'}); out.append(f"set @as{s['id']} = last_insert_id();")
    for ps in a.execute('select ps.* from profissional_servico ps join profissionais p on p.id=ps.profissional_id where p.empresa_id=?',(emp['id'],)):
        out.append(f"insert into ag_profissional_servico (profissional_id, servico_id) values (@ap{ps['profissional_id']}, @as{ps['servico_id']});")
    for h in a.execute('select * from horarios where empresa_id=?',(emp['id'],)):
        ins('ag_horarios', h, {'empresa_id':'@ae','profissional_id': f"@ap{h['profissional_id']}" if h['profissional_id'] else 'NULL'})
    for b in a.execute('select * from bloqueios where empresa_id=?',(emp['id'],)):
        ins('ag_bloqueios', b, {'empresa_id':'@ae','profissional_id': f"@ap{b['profissional_id']}" if b['profissional_id'] else 'NULL'})
    for c in a.execute('select * from clientes where empresa_id=?',(emp['id'],)):
        ins('ag_clientes', c, {'empresa_id':'@ae'}); out.append(f"set @ac{c['id']} = last_insert_id();")
    for g in a.execute('select * from agendamentos where empresa_id=?',(emp['id'],)):
        ins('ag_agendamentos', g, {'empresa_id':'@ae','profissional_id':f"@ap{g['profissional_id']}",'servico_id':f"@as{g['servico_id']}",'cliente_id':f"@ac{g['cliente_id']}"})

# ---------- Cobranças ----------
c=con('saas-cobrancas.sqlite')
for emp in c.execute('select * from empresas'):
    dono=c.execute("select * from users where empresa_id=? and papel='dono' order by id limit 1",(emp['id'],)).fetchone()
    if not dono or not REAL(dono['email']) or emp['demo']: continue
    conta(dono,'@uc','cobrancas')
    ins('cb_empresas', emp, {'plano':"'workflower'"})
    out[-1]=out[-1].replace('(`','(`user_id`, `',1).replace('values (','values (@uc, ',1)
    out.append('set @ce = last_insert_id();')
    for x in c.execute('select * from clientes where empresa_id=?',(emp['id'],)):
        ins('cb_clientes', x, {'empresa_id':'@ce'}); out.append(f"set @cc{x['id']} = last_insert_id();")
    for x in c.execute('select * from planos where empresa_id=?',(emp['id'],)):
        ins('cb_planos', x, {'empresa_id':'@ce'}); out.append(f"set @cp{x['id']} = last_insert_id();")
    for x in c.execute('select * from assinaturas where empresa_id=?',(emp['id'],)):
        ins('cb_assinaturas', x, {'empresa_id':'@ce','cliente_id':f"@cc{x['cliente_id']}",'plano_id':f"@cp{x['plano_id']}" if x['plano_id'] else 'NULL'}); out.append(f"set @cs{x['id']} = last_insert_id();")
    for x in c.execute('select * from cobrancas where empresa_id=?',(emp['id'],)):
        ins('cb_cobrancas', x, {'empresa_id':'@ce','cliente_id':f"@cc{x['cliente_id']}",'assinatura_id':f"@cs{x['assinatura_id']}" if x['assinatura_id'] else 'NULL'}); out.append(f"set @cb{x['id']} = last_insert_id();")
    for x in c.execute('select l.* from lembretes l where empresa_id=?',(emp['id'],)):
        ins('cb_lembretes', x, {'empresa_id':'@ce','cobranca_id':f"@cb{x['cobranca_id']}"})

# ---------- Worldbuilder ----------
w=con('worldbuilder.sqlite')
for u in w.execute('select * from users'):
    if not REAL(u['email']): continue
    conta(u, f"@uw{u['id']}", 'worldbuilder')
mundos=list(w.execute('select * from wb_worlds order by id'))
for mw in mundos:
    ins('wb_worlds', mw, {'user_id':f"@uw{mw['user_id']}",'pai_feature_id':'NULL'}); out.append(f"set @ww{mw['id']} = last_insert_id();")
for e in w.execute('select * from wb_eras'):
    ins('wb_eras', e, {'world_id':f"@ww{e['world_id']}"}); out.append(f"set @we{e['id']} = last_insert_id();")
for f in w.execute('select * from wb_features order by id'):
    ins('wb_features', f, {'world_id':f"@ww{f['world_id']}",'era_id':f"@we{f['era_id']}" if f['era_id'] else 'NULL'}); out.append(f"set @wf{f['id']} = last_insert_id();")
for mw in mundos:
    if mw['pai_feature_id']: out.append(f"update wb_worlds set pai_feature_id=@wf{mw['pai_feature_id']} where id=@ww{mw['id']};")
for t,extra in (('wb_shops',{}),('wb_npcs',{}),('wb_items',{})):
    for x in w.execute(f'select * from {t}'):
        sub={'feature_id':f"@wf{x['feature_id']}"}
        if 'shop_id' in x.keys(): sub['shop_id']=f"@ws{x['shop_id']}" if x['shop_id'] else 'NULL'
        ins(t,x,sub)
        if t=='wb_shops': out.append(f"set @ws{x['id']} = last_insert_id();")
for p in w.execute('select * from wb_world_players'):
    ins('wb_world_players', p, {'world_id':f"@ww{p['world_id']}",'user_id':f"@uw{p['user_id']}"})
# mapa de ids antigos dos mundos (para os redirecionamentos e as capas)
for mw in mundos: out.append(f"select 'mundo', {mw['id']}, @ww{mw['id']};")
open('/tmp/imp/importar.sql','w').write("\n".join(out)+"\n")
print(len(out),'linhas')
