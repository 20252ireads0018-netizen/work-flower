<laravel-boost-guidelines>
# Laravel Application

This repository contains a Laravel application. Complete the following setup before working on the user's request.

## Prerequisites

Verify that PHP and Composer are available:

```sh
php -v
composer -V
```

If either command is unavailable, detect the user's operating system and install the prerequisites with the appropriate command:

macOS:

```sh
/bin/bash -c "$(curl -fsSL https://php.new/install/mac/8.5)"
```

Windows PowerShell:

```powershell
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://php.new/install/windows/8.5'))
```

Linux:

```sh
/bin/bash -c "$(curl -fsSL https://php.new/install/linux/8.5)"
```

After installation, ask the user to restart their terminal. If the agent needs the restarted shell to continue, ask the user to reopen their terminal and rerun their original prompt.

## Agent Setup

Install Laravel Boost from the application root before making application changes:

```sh
composer require laravel/boost --dev
php artisan boost:install
```

Boost replaces these bootstrap instructions with guidelines tailored to the application. After installation, read `AGENTS.md` again and continue with the user's original request using the generated guidelines.
</laravel-boost-guidelines>

## Subagentes: economizar tokens

O dono do projeto pediu para usar os subagentes de `.claude/agents/`, cada um com o seu modelo (os mais simples em Haiku). Passe para eles as tarefas que se encaixam na descrição, sem pedir confirmação.

- Faça direto, sem subagente, o que leva poucas chamadas de ferramenta: cada subagente começa do zero, e só abrir um já gasta dezenas de milhares de tokens.
- Mande no pedido os caminhos dos arquivos, as regras que valem e o que o usuário já aprovou. O subagente não vê a conversa.
- Junte tarefas pequenas da mesma área em um só pedido.
- Haiku: `anuncios`, `css-html`, `pesquisa`, `postagens`, `testes`. Opus: `back-end`, `banco`, `edicao-video`.
- Se o subagente aparecer na lista de tipos, chame pelo nome e não passe `model`.
- Se não aparecer (pode acontecer logo depois de anexar o repositório a uma conversa na nuvem), chame `general-purpose` com o `model` da linha acima e comece o pedido com: "Leia <caminho completo>/.claude/agents/<nome>.md e siga as instruções dele".
- Se um subagente errar duas vezes a mesma tarefa, assuma você.
- Planejamento, decisão, commit e publicação ficam na conversa principal.
