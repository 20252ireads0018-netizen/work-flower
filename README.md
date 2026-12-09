# Work Flower

Painel de trabalho por áreas da Web-Sight: um quadro de cartões (workflow) por área da vida/trabalho, com abas, calendário, lembretes, e-mail, carteira, loja e uma loja de **plugins** que reúne os outros sistemas da Web-Sight (Artifice, Worldbuilder, Escritorzinho, Mesa de Escrita, Livro, Editor de Telas, Diagramas, Animação, Pixel, Simulações, Agenda, Cobranças, Memória…).

Produção: https://websight.com.br/work-flower · Staging: https://websight.com.br/work-flower-staging

## Stack

- Laravel (PHP 8.3), Blade + Alpine, sem etapa de build (CSS/JS em `public/`).
- Hospedagem HostGator (cPanel, sem terminal SSH); banco MySQL em produção, SQLite nos testes.
- Interface em português do Brasil (traduções em `lang/` para 4 idiomas).

## Organização

| Onde | O quê |
|---|---|
| `app/Support/Plugins.php` | Catálogo de plugins (`CATALOGO`). Remover um plugin tira as abas e cartões dele, com aviso antes. |
| `routes/plugins.php`, `app/Http/Controllers/Plugins/` | Rotas e controladores dos plugins. |
| `app/Support/Recepcao.php` | Tela "Você veio pelo quê?" logo após o cadastro; instala os dois plugins principais. |
| `app/Support/Armazenamento/GoogleDrive.php` | Google Drive (escopo `drive.file`) + Google Picker; PDF/Word convertidos em texto. |
| `public/js/inspiracao-dinamica.js` | Cartões flutuantes da Mesa de Escrita (mundo, mesa, campos, Drive). |
| `app/Support/Monitor/` | Monitoramento: métricas, versões (publicar/rollback). |

## Monitoramento (admin)

Menu **Monitoramento (admin)** → `/admin/monitor` (só e-mails em `User::ADMINS`).

- **Métricas**: requisições, erros, tempo médio e máximo, rotas mais lentas e mais usadas, visitantes e usuários novos (hoje / 7 / 30 dias), gráficos por hora e por dia. Coletadas pelo middleware `MedirRequisicao` depois da resposta, em `metricas_requisicoes` (por hora e rota) e `metricas_visitas` (visitante anônimo por dia, hash).
- **Logs**: erros recentes do `laravel.log`, agrupados por mensagem.
- **Publicar / rollback**: lista os commits do GitHub (`MONITOR_REPO`, branch `main`); "Publicar" baixa o zip do commit, guarda uma cópia do código atual em `storage/app/deploy/copias` (15 últimas), copia os arquivos, roda as migrações e limpa caches. "Restaurar" volta a uma cópia. Se o `composer.lock` mudou, avisa que o `vendor/` precisa ser enviado à parte.
- **Staging**: mostra a versão do outro ambiente (`/monitor/versao?chave=…`) e permite promovê-la.

Variáveis: `MONITOR_AMBIENTE` (`producao`|`staging`), `MONITOR_CHAVE` (igual nos dois `.env`), `MONITOR_PUBLIC` (pasta pública), `MONITOR_REPO`.

## Staging

Cópia separada (código, `.env` e banco próprios) em `/work-flower-staging`, com faixa laranja "STAGING" no topo. Teste lá antes de publicar em produção; a publicação de produção pode usar o mesmo commit.

## Desenvolvimento

```sh
cp .env.example .env && php artisan key:generate
php artisan migrate
php artisan test
```

Regras: commitar toda alteração; nunca versionar nem exibir `.env`; animações em `requestAnimationFrame` a ~30 fps, pausadas com a aba oculta e sem `backdrop-filter` sobre conteúdo animado (era o que derrubava o Chrome em sessões longas na Mesa de Escrita).
