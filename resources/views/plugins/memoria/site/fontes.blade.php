@extends('plugins.memoria.layout')
@section('titulo', 'Fontes')
@section('conteudo')
<div class="estreita">
    <h1>Fontes dos textos</h1>
    <div class="prosa">
        <p>Todos os trechos vêm de obras em <b>domínio público</b>: no Brasil (Lei 9.610/98, art. 41), a obra entra em domínio público 70 anos depois de 1º de janeiro do ano seguinte à morte do autor. Todos os autores abaixo morreram antes de 1956.</p>
        <p>Os trechos em português de autores de língua portuguesa seguem as edições indicadas, com ortografia atualizada. Obras de outras línguas aparecem em <b>tradução feita para este site</b> a partir do original em domínio público; não usamos traduções protegidas.</p>
    </div>
    @foreach($porGenero as $genero => $lista)
        <h2 style="margin-top:28px">{{ $genero }}</h2>
        <table class="tabela">
            <thead><tr><th>Obra</th><th>Ano</th><th>Fonte</th></tr></thead>
            <tbody>
            @foreach($lista as $t)
                <tr>
                    <td><a href="{{ route('plugins.memoria.texto', $t['slug']) }}"><i>{{ $t['obra'] }}</i></a><br><small class="suave">{{ $t['autor'] }}</small></td>
                    <td style="white-space:nowrap">{{ $t['ano_txt'] }}</td>
                    <td class="peq">{{ $t['fonte'] }}</td>
                </tr>
            @endforeach
            </tbody>
        </table>
    @endforeach
    <p class="peq suave" style="margin-top:24px">As palavras dos exercícios coringa (listas, pares, palácio da memória) são tiradas destes mesmos trechos.</p>
</div>
@endsection
