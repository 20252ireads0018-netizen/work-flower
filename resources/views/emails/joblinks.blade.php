<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:24px;background:#efece4;font-family:Arial,Helvetica,sans-serif;color:#10131a;">
    @php($p = 'margin:0 0 16px;font-size:16px;line-height:1.5;')
    <div style="max-width:520px;margin:0 auto;background:#fff;padding:28px;border-top:6px solid #c9191e;">
        <p style="margin:0 0 18px;font-size:15px;font-weight:bold;">Joblinks</p>
        @if ($numero === 1)
            <h1 style="margin:0 0 14px;font-size:24px;line-height:1.2;">Oi, {{ $nome }}. Ficou alguma dúvida?</h1>
            <p style="{{ $p }}">Você se cadastrou para conhecer o curso, que mostra o passo a passo da candidatura em {{ $total }} empresas e plataformas home office. Me chame no WhatsApp e eu respondo o que faltou.</p>
        @elseif ($numero === 2)
            <h1 style="margin:0 0 14px;font-size:24px;line-height:1.2;">Trabalhando em um mês, ou devolvemos o seu dinheiro</h1>
            <p style="{{ $p }}">{{ $nome }}, se em 30 dias depois de receber o curso você não estiver trabalhando, é só pedir pelo WhatsApp e devolvemos os {{ $preco }}.</p>
        @else
            <h1 style="margin:0 0 14px;font-size:24px;line-height:1.2;">Este é o último e-mail, {{ $nome }}</h1>
            <p style="{{ $p }}">Se ainda quiser trabalhar de casa, o curso continua por {{ $preco }}, em pagamento único. Me chame no WhatsApp para tirar dúvidas ou comprar.</p>
        @endif
        <p style="margin:0 0 18px;"><a href="{{ $whatsapp }}" style="display:inline-block;background:#c9191e;color:#fff;text-decoration:none;padding:14px 22px;font-size:16px;font-weight:bold;">Falar no WhatsApp</a></p>
        <p style="{{ $p }}">Se preferir, <a href="{{ $pagina }}" style="color:#10131a;">veja a página do curso</a>.</p>
        <p style="margin:24px 0 0;font-size:12px;color:#666;line-height:1.5;">Você recebe este e-mail porque se cadastrou no Joblinks e aceitou receber mensagens. <a href="{{ $sair }}" style="color:#666;">Não quero mais receber</a>.</p>
    </div>
</body>
</html>
