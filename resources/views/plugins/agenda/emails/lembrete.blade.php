Olá, {{ $a->cliente->nome }}!

Este é um lembrete do seu horário em {{ $a->empresa->nome }}:

{{ $a->servico->nome }} com {{ $a->profissional->nome }}
{{ \App\Plugins\Agenda\Fmt::diaHora($a->inicio) }}
@if($a->empresa->endereco)
{{ $a->empresa->endereco }}
@endif

Precisa remarcar ou cancelar? Use este link:
{{ $a->urlPublica() }}

Até lá!
{{ $a->empresa->nome }}
