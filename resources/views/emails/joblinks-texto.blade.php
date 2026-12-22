@if ($numero === 1)
Oi, {!! $nome !!}. Ficou alguma dúvida sobre o curso?

Ele mostra o passo a passo da candidatura em {{ $total }} empresas e plataformas home office. Me chame no WhatsApp e eu respondo o que faltou.
@elseif ($numero === 2)
{!! $nome !!}, trabalhando em um mês, ou devolvemos o seu dinheiro.

Se em 30 dias depois de receber o curso você não estiver trabalhando, é só pedir pelo WhatsApp e devolvemos os {{ $preco }}.
@else
{!! $nome !!}, este é o último e-mail.

O curso continua por {{ $preco }}, em pagamento único. Me chame no WhatsApp para tirar dúvidas ou comprar.
@endif

WhatsApp: {!! $whatsapp !!}
Página do curso: {!! $pagina !!}

Você recebe este e-mail porque se cadastrou no Joblinks e aceitou receber mensagens.
Não quero mais receber: {!! $sair !!}
