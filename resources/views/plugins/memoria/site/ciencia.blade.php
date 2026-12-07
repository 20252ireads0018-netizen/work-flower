@extends('plugins.memoria.layout')
@section('titulo', 'A ciência por trás')
@section('conteudo')
<div class="estreita prosa">
    <h1>A ciência por trás</h1>
    <p>Cada exercício daqui reproduz, de forma simplificada, uma tarefa usada em pesquisa sobre memória. Abaixo, o que cada um mede, de onde vem e o que se sabe sobre ele.</p>

    <div class="aviso" style="font-family:var(--sans);font-size:.95rem">
        <b>Com honestidade:</b> treinar uma tarefa melhora muito essa tarefa. Já a transferência para a inteligência em geral é discutida: metanálises encontram ganhos pequenos ou nulos fora do que foi treinado (Melby-Lervåg e Hulme, 2013; Simons et al., 2016). O que tem apoio forte para estudar melhor é a <b>prática de recuperação</b> e a <b>repetição espaçada</b>, que são o centro do exercício de textos.
    </div>

    <h2>Exercício de textos</h2>
    <p><b>Recordar um trecho.</b> Escrever de memória o que se leu é a tarefa de evocação de prosa usada desde Bartlett (1932). Lembramos pouco da forma exata e muito mais do sentido: Sachs (1967) mostrou que a redação se perde em segundos enquanto o significado fica. Por isso há duas notas: a <b>exatidão literal</b> (alinhamento palavra por palavra, pela maior subsequência comum) e as <b>ideias</b> (as proposições do trecho, no espírito de Kintsch e van Dijk, 1978).</p>
    <p><b>Com distração.</b> Contar de trás para frente de 3 em 3 impede de repetir o texto mentalmente. É o procedimento de Brown (1958) e de Peterson e Peterson (1959), que mostrou a queda rápida da lembrança em menos de 20 segundos quando não há repetição.</p>
    <p><b>Revisão espaçada.</b> Ebbinghaus (1885) mediu a curva do esquecimento: perdemos muito nas primeiras horas, depois mais devagar. Revisar em intervalos crescentes é uma das técnicas mais sólidas da psicologia (Cepeda et al., 2006). O agendamento daqui segue o algoritmo SM-2 de Wozniak, com a ideia de caixas de Leitner (1972): acertou, o intervalo cresce (8 horas, 1 dia, 6 dias, depois multiplica); errou, o trecho volta em 4 horas.</p>

    <h2>Exercícios coringa</h2>
    @foreach(config('plugin_memoria.coringas') as $slug => $c)
        <h3><a href="{{ route('plugins.memoria.coringa', $slug) }}">{{ $c['nome'] }}</a> <small class="chip">{{ config("plugin_memoria.tipos.{$c['tipo']}.nome") }}</small></h3>
        <p>{{ $c['resumo'] }} <span class="suave">Base: {{ $c['base'] }}</span></p>
    @endforeach

    <h2>Tipos de memória</h2>
    <p>A divisão entre memória de curto e de longo prazo vem do modelo de Atkinson e Shiffrin (1968). A <b>memória de trabalho</b>, que guarda e manipula ao mesmo tempo, é o modelo de Baddeley e Hitch (1974), com o laço fonológico e o esboço visuoespacial. A separação entre <b>episódica</b> (o que aconteceu, quando e onde) e <b>semântica</b> (o que se sabe) é de Tulving (1972). A memória <b>espacial</b> e a <b>sequencial</b> (de ordem) aparecem nos blocos de Corsi e no problema da ordem serial de Lashley (1951).</p>

    <h2>Referências</h2>
    <ol class="ref peq" style="font-family:var(--sans)">
        <li>Atkinson, R. C.; Shiffrin, R. M. (1968). Human memory: a proposed system and its control processes. <i>Psychology of Learning and Motivation</i>, 2, 89–195.</li>
        <li>Baddeley, A. D.; Hitch, G. (1974). Working memory. <i>Psychology of Learning and Motivation</i>, 8, 47–89.</li>
        <li>Bartlett, F. C. (1932). <i>Remembering</i>. Cambridge University Press.</li>
        <li>Brown, J. (1958). Some tests of the decay theory of immediate memory. <i>Quarterly Journal of Experimental Psychology</i>, 10, 12–21.</li>
        <li>Calkins, M. W. (1894). Association. <i>Psychological Review</i>, 1(5), 476–483.</li>
        <li>Cepeda, N. J. et al. (2006). Distributed practice in verbal recall tasks. <i>Psychological Bulletin</i>, 132(3), 354–380.</li>
        <li>Chase, W. G.; Simon, H. A. (1973). Perception in chess. <i>Cognitive Psychology</i>, 4(1), 55–81.</li>
        <li>Cícero. <i>De Oratore</i>, II, 351–354 (a história de Simônides e o método de loci).</li>
        <li>Corsi, P. M. (1972). <i>Human memory and the medial temporal region of the brain</i>. Tese, McGill University.</li>
        <li>Cowan, N. (2001). The magical number 4 in short-term memory. <i>Behavioral and Brain Sciences</i>, 24(1), 87–114.</li>
        <li>Craik, F. I. M.; Lockhart, R. S. (1972). Levels of processing. <i>Journal of Verbal Learning and Verbal Behavior</i>, 11(6), 671–684.</li>
        <li>Deese, J. (1959). On the prediction of occurrence of particular verbal intrusions in immediate recall. <i>Journal of Experimental Psychology</i>, 58(1), 17–22.</li>
        <li>Dresler, M. et al. (2017). Mnemonic training reshapes brain networks to support superior memory. <i>Neuron</i>, 93(5), 1227–1235.</li>
        <li>Ebbinghaus, H. (1885). <i>Über das Gedächtnis</i>. Leipzig: Duncker &amp; Humblot.</li>
        <li>Ericsson, K. A.; Chase, W. G.; Faloon, S. (1980). Acquisition of a memory skill. <i>Science</i>, 208(4448), 1181–1182.</li>
        <li>Gates, A. I. (1917). Recitation as a factor in memorizing. <i>Archives of Psychology</i>, 6(40).</li>
        <li>Glanzer, M.; Cunitz, A. R. (1966). Two storage mechanisms in free recall. <i>Journal of Verbal Learning and Verbal Behavior</i>, 5(4), 351–360.</li>
        <li>Jaeggi, S. M.; Buschkuehl, M.; Jonides, J.; Perrig, W. J. (2008). Improving fluid intelligence with training on working memory. <i>PNAS</i>, 105(19), 6829–6833.</li>
        <li>Karpicke, J. D.; Blunt, J. R. (2011). Retrieval practice produces more learning than elaborative studying with concept mapping. <i>Science</i>, 331(6018), 772–775.</li>
        <li>Kintsch, W.; van Dijk, T. A. (1978). Toward a model of text comprehension and production. <i>Psychological Review</i>, 85(5), 363–394.</li>
        <li>Kirchner, W. K. (1958). Age differences in short-term retention of rapidly changing information. <i>Journal of Experimental Psychology</i>, 55(4), 352–358.</li>
        <li>Lashley, K. S. (1951). The problem of serial order in behavior. Em Jeffress (org.), <i>Cerebral Mechanisms in Behavior</i>, 112–146.</li>
        <li>Leitner, S. (1972). <i>So lernt man lernen</i>. Freiburg: Herder.</li>
        <li>Maguire, E. A.; Valentine, E. R.; Wilding, J. M.; Kapur, N. (2003). Routes to remembering: the brains behind superior memory. <i>Nature Neuroscience</i>, 6(1), 90–95.</li>
        <li>Mandler, G. (1980). Recognizing: the judgment of previous occurrence. <i>Psychological Review</i>, 87(3), 252–271.</li>
        <li>Melby-Lervåg, M.; Hulme, C. (2013). Is working memory training effective? A meta-analytic review. <i>Developmental Psychology</i>, 49(2), 270–291.</li>
        <li>Miller, G. A. (1956). The magical number seven, plus or minus two. <i>Psychological Review</i>, 63(2), 81–97.</li>
        <li>Milner, B. (1971). Interhemispheric differences in the localization of psychological processes in man. <i>British Medical Bulletin</i>, 27(3), 272–277.</li>
        <li>Murdock, B. B. (1962). The serial position effect of free recall. <i>Journal of Experimental Psychology</i>, 64(5), 482–488.</li>
        <li>Peterson, L. R.; Peterson, M. J. (1959). Short-term retention of individual verbal items. <i>Journal of Experimental Psychology</i>, 58(3), 193–198.</li>
        <li>Roediger, H. L.; Karpicke, J. D. (2006). Test-enhanced learning. <i>Psychological Science</i>, 17(3), 249–255.</li>
        <li>Sachs, J. S. (1967). Recognition memory for syntactic and semantic aspects of connected discourse. <i>Perception &amp; Psychophysics</i>, 2(9), 437–442.</li>
        <li>Shepard, R. N. (1967). Recognition memory for words, sentences, and pictures. <i>Journal of Verbal Learning and Verbal Behavior</i>, 6(1), 156–163.</li>
        <li>Simons, D. J. et al. (2016). Do “brain-training” programs work? <i>Psychological Science in the Public Interest</i>, 17(3), 103–186.</li>
        <li>Tulving, E. (1972). Episodic and semantic memory. Em Tulving e Donaldson (orgs.), <i>Organization of Memory</i>, 381–403.</li>
        <li>Tulving, E.; Thomson, D. M. (1973). Encoding specificity and retrieval processes in episodic memory. <i>Psychological Review</i>, 80(5), 352–373.</li>
        <li>Wozniak, P. A. (1990). <i>Optimization of learning</i>. Dissertação, Universidade de Tecnologia de Poznań (algoritmo SM-2, de 1987).</li>
        <li>Yates, F. A. (1966). <i>The Art of Memory</i>. London: Routledge &amp; Kegan Paul.</li>
    </ol>
</div>
@endsection
