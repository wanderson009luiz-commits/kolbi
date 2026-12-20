// O que ele sabe de oficina quando a internet cai: teoria, causa e por onde começar. Nada de número técnico: esse vem da ficha.
// Cada linha: as palavras que precisam estar na pergunta (começo de palavra; | quer dizer "ou") :: a resposta.
import { palavras } from '../cabeca/texto.js';

/** O ouvido do celular às vezes dobra letra: "oóleo". */
const enxuta = (w) => w.replace(/(.)\1+/g, '$1');

const SABER = `
oleo pret|escur|suj :: É o óleo trabalhando: ele recolhe a fuligem da queima e escurece. Preto não quer dizer vencido; quem manda é o prazo e o quilômetro.
oleo leite|maionese|cremos|esbranq :: Óleo cor de café com leite é água dentro dele: junta do cabeçote ou trocador de calor. Se for só na tampa, pode ser umidade de quem anda pouco. Olha o nível do radiador e faz o teste de pressão.
oleo radiador|reservatorio|arrefecimento|agua :: Óleo e água misturados: o primeiro suspeito é o trocador de calor do óleo, depois a junta do cabeçote. Teste de pressão nos dois lados mostra qual é.
oleo baix|consum|queim|gast|sumi :: Primeiro procura vazamento. Não tem? Respiro do motor, retentor de válvula, anel e turbina, nessa ordem. E confere se o nível foi medido do jeito certo.
fumaca azul :: Azul é óleo queimando. Só na partida: retentor de válvula. Acelerando: anel. Depois de ficar em marcha lenta: turbina ou respiro.
fumaca branca :: Branca que some com o motor quente é umidade. Branca que fica, com cheiro doce, é água na câmara: junta do cabeçote. Olha se a água está baixando.
fumaca preta :: Preta é combustível demais ou ar de menos: filtro de ar, bico vazando, sensor lendo errado, turbo sem pressão.
oleo demais|passou|excesso|acima :: Óleo acima do nível o virabrequim bate nele, vira espuma, perde pressão e força o respiro e os retentores. Tira o excesso antes de ligar.
luz|acend|aces|aviso oleo :: Vermelha com o motor ligado: desliga na hora, é falta de pressão. Amarela: nível baixo, completa com a norma certa. Nível certo e luz acesa, mede a pressão com manômetro.
pressao oleo baix|falt|perd :: Nível, filtro errado, pescador entupido, bomba e bronzina, nessa ordem. Confirma com manômetro antes de abrir, porque sensor também mente.
filtro oleo junto|sempre|troca :: Troca junto sempre. O filtro velho guarda a sujeira do óleo velho, e a primeira coisa que ele faz é sujar o novo. Troca o anel da tampa também.
arruela|bujao|anel carter|bujao|oleo|reus|troca :: Arruela e bujão de plástico são de uma vez só: eles amassam para vedar. Reaproveitou, pinga.
oleo quente|morno|frio escorr|drena|tir|esgot :: Morno escorre melhor e leva a sujeira junto. Fervendo queima a mão, frio demora e deixa resto.
sintetico|mineral :: O sintético aguenta mais calor, escorre melhor no frio e dura mais. Nos Mercedes de hoje é sintético e com a norma certa; a norma vale mais que a marca.
viscosidade|w significa|quer|numero|entende|diferenca :: O número antes do W é o óleo frio: menor, ele sobe mais rápido na partida. O de depois é o óleo quente: maior, mais grosso.
mistur oleo :: Numa emergência, completa com óleo da mesma norma. Misturar norma diferente estraga o pacote de aditivo; se misturou, troca antes do prazo.
oleo fino :: O motor novo tem folga menor e bomba que varia a pressão. Óleo fino chega rápido e gasta menos combustível. Grosso ali dentro falta onde precisa.
norma oleo serve|para|importa|errad|outr :: A norma diz que o óleo passou nos testes da Mercedes para aquele motor: turbina, corrente, filtro de partículas. Óleo errado entope filtro, estica corrente e dá pré-ignição.
corrente barulho|ruido|estal|partida|frio :: Barulho de corrente na partida fria, que some logo, é tensionador perdendo pressão ou corrente esticada. Não deixa rodar assim: se pular dente, a válvula encontra o pistão.
corrente estic|troca|gast :: Corrente estica por óleo vencido ou errado. O aparelho mostra pela diferença entre comando e virabrequim. Trocou a corrente, troca guias e tensionador junto.
correia banhada|oleo|molhada :: A correia banhada a óleo solta borracha com óleo errado ou com combustível no óleo, e esse farelo entope o pescador. Por isso a norma e o prazo ali são lei.
correia chia|chiando|barulho|assobi|grit :: Correia de acessórios chiando: correia ressecada, tensionador fraco ou polia travando. Joga um pouco de água: mudou o barulho, é a correia.
ponto|sincronismo motor|comando|corrente|fora :: Motor fora de ponto falha, perde força e acusa comando contra virabrequim. Confere com a ferramenta de travar, nunca no olho.
bobina|vela|cilindro falh|trocar|test|descobr|qual :: Troca a bobina de lugar com a do lado. A falha foi junto, é ela. Não foi, faz o mesmo com a vela e depois o bico. Só aí mede compressão.
marcha lenta :: Marcha lenta ruim: ar falso, corpo de borboleta sujo, vela, respiro do motor. Máquina de fumaça na admissão acha o ar falso rapidinho.
motor|carro falhando|falha|tremendo|treme|engasg|irregular :: Vê em qual cilindro está a falha. Vela, bobina e bico, nessa ordem; todos falhando, pensa em ar falso, combustível ruim ou pressão de combustível.
vela cor|branca|preta|encharc|molhada|suj :: Vela marrom clara está boa. Preta seca é mistura rica, preta molhada é óleo, branca é quente demais ou mistura pobre.
sem|perd|falta|pouca forca|potencia :: Sem força: vê a pressão do turbo pedida contra a real. Faltou: mangueira solta, válvula de alívio, turbina. Está certa: combustível, catalisador entupido ou ponto.
injecao direta suj|carvao|carboniz :: Na injeção direta a gasolina não lava a válvula de admissão, e o óleo do respiro vira carvão nela. Aí ele treme frio e perde força. Limpa com jato de casca de noz.
bomba alta :: Bomba de alta cansada: partida demorada, falha em carga e pressão no tubo abaixo da pedida. Antes de condenar, testa o combustível e a bomba de baixa.
gasolina|combustivel ruim|adulter|batiz|alcool :: Combustível ruim dá partida difícil, falha, detonação e acaba com bico e bomba. Faz o teste da proveta e guarda a amostra antes de trocar peça.
bat|batendo|batida pino :: Batida de pino é a mistura queimando antes da hora: combustível ruim, carvão na câmara, motor quente demais. O módulo atrasa o ponto e o carro fica fraco.
pre ignicao :: Pré-ignição em baixa rotação é a mistura acender sozinha com o turbo cheio e o motor devagar. Quebra pistão. Por isso óleo da norma certa e nada de forçar marcha alta.
sonda lambda :: A sonda mede o oxigênio do escape para acertar a mistura. Erro nela nem sempre é ela: ar falso, escape furado e bico vazando enganam a sonda.
catalisador entupi|quebr|estrag|condena :: Catalisador entupido: carro fraco, esquenta embaixo e a contrapressão sobe. Quase sempre alguém o matou antes: falha de ignição ou óleo queimando. Conserta a causa primeiro.
mistura pobre :: Mistura pobre: ar falso, pressão baixa de combustível, bico entupido ou sensor de ar mentindo. Começa pela máquina de fumaça.
mistura rica :: Mistura rica: bico pingando, pressão alta, sensor de temperatura mentindo, óleo cheio de combustível. Cheira a vareta.
ar falso|entrada :: Ar falso é ar entrando depois do sensor: mangueira, junta do coletor, respiro. Marcha lenta sobe ou treme. Máquina de fumaça mostra na hora.
borboleta :: Corpo de borboleta sujo dá marcha lenta ruim. Limpou ou trocou, faz a adaptação no aparelho, senão ele fica perdido.
sensor ar|massa|fluxo :: Sensor de massa de ar sujo lê menos ar e o carro fica fraco e pobre. Limpa só com produto próprio, e vê se o filtro de ar não está soltando óleo nele.
partida|pega|pegar|liga dificil|demora|custa frio|fria|manha :: Custa a pegar frio: bateria, vela, pressão de combustível que caiu durante a noite, sensor de temperatura. Mede a pressão antes de ligar de manhã.
partida|pega|pegar|liga dificil|demora|custa quente :: Custa a pegar quente: bico pingando, pressão que cai, sensor de rotação que falha com calor. Vê se acusa rotação enquanto dá partida.
nao pega|liga|funciona :: Gira e não pega: vê rotação, pressão de combustível e faísca. Não gira: bateria, massa, motor de partida, e se ele reconhece a chave.
start|eco stop|desliga|semaforo :: O start-stop não age com bateria fraca, motor frio ou quente demais, ar-condicionado no máximo, cinto solto ou porta aberta. O primeiro suspeito é a bateria.
turbo|turbina assobi|barulho|apit|chia :: Assobio que cresce com a pressão: mangueira furada ou abraçadeira. Assobio de sirene com óleo no escape: turbina. Mexe no eixo com a mão: folga de raspar, já era.
turbo|turbina press|forca|enche :: Turbo sem pressão: mangueira solta, válvula de alívio aberta, atuador, só depois a turbina. Testa com fumaça antes de desmontar.
turbo|turbina quebr|estraga|mat|dur|esfri|deslig :: O que mata turbina é óleo velho, óleo errado e desligar o carro quente depois de andar forte. Um minutinho de marcha lenta deixa o óleo esfriar o eixo.
intercooler oleo :: Um pouco de óleo no intercooler é normal, vem do respiro. Poça é turbina ou respiro ruim.
esquent|superaquec|ferv|aquecendo :: Nível da água, ventoinha, termostato, bomba d'água, radiador sujo por fora, nessa ordem. Ferveu feio, testa a junta do cabeçote antes de entregar.
agua|aditivo|liquido baix|sumi|perd :: Baixa e não pinga no chão: faz teste de pressão frio e quente. Bomba d'água, tampa do reservatório, radiador do ar quente e, no fim, junta do cabeçote.
termostato :: Travado fechado, ferve. Travado aberto, demora a esquentar, gasta mais e o ar quente fica morno. Nos novos ele é elétrico e acusa falha.
bomba agua :: Bomba d'água condena por vazamento no furinho de aviso, folga ou ronco no rolamento. Trocou, sangra o sistema e olha de novo depois do teste.
aditivo|anticongelante serve|para|agua|so :: O aditivo não é só contra gelo: segura ferrugem, lubrifica a bomba e sobe o ponto de fervura. Só água come o motor por dentro. E não mistura de cor diferente.
abr tampa quente|radiador|reservatorio :: Quente não abre: a água está sob pressão e acima da fervura, sai e queima. Espera esfriar, pano em cima, um pouquinho de volta de cada vez.
sangr|sangria radiador|arrefecimento|agua|ar :: Ar preso faz bolsa quente no cabeçote. Enche com vácuo se tiver o aparelho; se não, aquecimento ligado, respiro aberto, e confere o nível de novo depois de esfriar.
ventoinha :: Ventoinha não arma: fusível, plugue, sensor de temperatura, e testa ela pelo aparelho. Só trabalha no máximo: o módulo perdeu o sinal e entrou em emergência.
cambio tranco|bate|solav|pancada :: Tranco no câmbio: nível e estado do óleo, adaptação, corpo de válvulas. Vê também coxim de motor e câmbio, que bate igual e é mais barato.
cambio patina|escorreg|desliza :: Patinando: óleo baixo ou queimado, pressão baixa, embreagem gasta. Cheirou a queimado e tem limalha no cárter, é por dentro.
oleo cambio vitalicio|troca|precisa|prazo :: Vitalício não existe: o óleo do câmbio perde o atrito certo e suja com pó de embreagem. Troca no prazo da folha de manutenção, com o filtro, e faz a adaptação.
nivel cambio :: O nível do câmbio automático se confere com o óleo na temperatura que o WIS manda e o motor ligado. Frio ou quente demais, o nível mente.
conversor :: Conversor de torque com defeito treme em velocidade constante, como passar em sonorizador. Antes de condenar, troca o óleo: óleo velho faz igual.
dupla embreagem :: Na dupla embreagem tremor na saída é embreagem ou falta de adaptação. Óleo no prazo ali é vida. Andar se arrastando no trânsito esquenta e gasta.
cambio emergencia|travad|preso :: Preso numa marcha só é modo de emergência: ele se protegeu. Lê a falha antes de apagar. Plugue do câmbio com óleo e sensor de rotação são suspeitos comuns.
conector|plugue|tomada cambio :: O plugue do câmbio automático às vezes deixa o óleo subir pelo chicote até o módulo. Trocou a bucha do plugue, limpa o conector.
frei|frea chia|chiando|barulho|assobi|grit|cheia :: Chiado: pastilha vitrificada ou sem chanfro, falta de graxa no encosto, disco com rebarba, pinça presa. Olha se a chapinha antirruído está no lugar e se a pastilha gasta igual dos dois lados.
frei|frea trem|vibr|trepid :: Tremeu no volante, disco da frente; no banco, o de trás. Antes de trocar, limpa o cubo e mede o empeno: sujeira entre cubo e disco faz igual.
pedal baix|desc|fund|borrach|mole :: Pedal borrachudo é ar no sistema ou fluido velho. Pedal que desce devagar com o pé em cima é cilindro mestre por dentro. Vazamento primeiro.
pedal dur :: Pedal duro é falta de ajuda: vácuo, servofreio ou bomba de vácuo. Com o motor desligado pisa algumas vezes, segura e liga: tem que descer um pouco.
frei|frea pux|lado :: Puxa para um lado freando: pinça ou pino preso do lado contrário, mangueira inchada por dentro, pastilha com óleo. Compara a temperatura dos dois discos.
fluido freio :: O fluido puxa água do ar. Com água ele ferve mais cedo, o pedal afunda na descida e enferruja por dentro. Por isso troca por tempo, não por quilômetro.
sangr|sangria freio :: Sangra na ordem que o WIS manda, com o aparelho empurrando o fluido. Se entrou ar no módulo do ABS, só sai comandando a bomba pelo aparelho.
disco azul|queimad|mancha :: Disco azulado passou calor demais: pinça presa ou freada longa. O aço muda e trinca. Acha quem prendeu antes de pôr disco novo.
pastilha gast|gastou lado|torta|desigual|so :: Uma pastilha gasta mais que a outra do mesmo lado: pino da pinça preso ou pistão que não volta. Limpa e lubrifica com a graxa certa; pastilha nova sozinha não resolve.
freio|pastilha mao|estacionamento|tras|traseir eletr|abr|recolh|manut :: Com freio de estacionamento elétrico, põe em modo de manutenção pelo aparelho antes de recolher o pistão. Forçou no sargento, quebra o motorzinho.
abs luz|acend|aces :: Luz do ABS: sensor de roda, anel sujo ou quebrado no rolamento, fio partido perto da roda. O aparelho diz a roda; roda o carro e vê qual sinal some.
disco pass|retific|torno :: Se depois de passar ele ainda ficar acima da espessura mínima gravada no disco, dá. Mas disco de Mercedes já vem no limite: quase sempre compensa trocar.
pastilha nov|assent|amaci :: Pastilha nova assenta com umas freadas médias, sem parar de vez e sem deixar o pé em cima com o disco quente. Assim não mancha o disco e não treme.
suspensao|batend|barulho|buraco|lombada seco|bat|barulho|estal|suspensao :: Barulho seco em buraco: bieleta, bucha da barra, bucha da bandeja, pivô, coxim do amortecedor. Alavanca nas buchas com o carro no chão, que é onde elas trabalham.
suspensao ar|airmatic baix|arri|murch|vaz :: Baixou parado à noite: bolsa ou válvula vazando; espuma mostra. Não sobe: compressor cansado de tanto compensar o vazamento. Troca o compressor sem achar o furo e ele queima de novo.
amortecedor :: Amortecedor vencido não é só vazamento: o carro balança, come pneu em escama e aumenta a freada. Troca em par e com os coxins.
pneu dentro|interno|fora|lado :: Comendo por dentro ou por fora é geometria: cambagem, convergência ou bucha mole. Arruma a folga primeiro, depois alinha; alinhar com folga é dinheiro jogado.
pneu meio|centro|borda|beira :: Gasto no meio é pressão demais; gasto nas duas bordas é pressão de menos. Segue a etiqueta da tampa ou da porta.
pneu bolha|caroco :: Bolha é lona rompida por pancada em buraco. Não tem conserto: pode estourar. Troca, e olha se a roda não amassou.
volante trem|vibr|treme :: Treme em velocidade e some em outra: balanceamento, roda torta ou pneu deformado. Treme só freando, é disco.
carro pux|puxando :: Puxa na reta: pressão, pneu, depois geometria. Troca os pneus da frente de lado: mudou o lado que puxa, é pneu.
rolamento|ronc|zunido roda|curva|velocidade|rolamento :: Ronco que cresce com a velocidade e muda na curva é rolamento: ronca mais quando o peso vai para o lado dele. Pneu gasto em escama engana, então olha antes.
direcao dur|pesad :: Direção elétrica pesada: tensão baixa da bateria, sensor de ângulo, módulo. Lê a falha com a bateria boa, porque bateria fraca acusa um monte de coisa.
estal|clac|toc ester|curva|volante|vira :: Estalo virando o volante e acelerando: junta homocinética. Estalo só de mexer parado: coxim do amortecedor ou pivô. Olha se a coifa rasgou.
alinha|geometria|alinhamento quando|depois|precisa|troca :: Alinha depois de mexer em bandeja, barra, terminal, caixa de direção ou amortecedor. E calibra o sensor de ângulo e a câmera, se o carro tiver.
run flat|runflat :: O pneu que roda vazio tem a lateral dura. Serve para chegar na oficina devagar. Rodou vazio, não se conserta: a lateral cozinha por dentro.
roda torque|apert|torquimetro|cruz|estrela|parafuso :: Aperta em cruz, com a roda no ar até encostar, e torquímetro no chão. Pneumática empena disco e estica parafuso. O valor está na ficha.
bucha bandeja :: Bucha da bandeja aperta com o carro no peso, na altura de andar. Apertou no ar, ela nasce torcida e rasga cedo.
bateria descarreg|arri|fraca|morr|acab :: Testa a bateria, depois o alternador, depois a fuga de corrente com o carro dormindo. Espera os módulos apagarem antes de medir e vai tirando fusível até cair.
fuga corrente :: Fecha o carro, engana a trava da porta, espera os módulos dormirem e mede no cabo da bateria. Está alto? Mede a queda em cada fusível: o que tem tensão é o circuito acordado.
bateria agm|comum|errad|diferen :: Carro com start-stop usa bateria que aguenta carga e descarga o dia todo. Bateria comum ali morre em meses. Mesmo tipo e mesma capacidade.
bateria nova|troc :: Antes de soltar, liga uma fonte para os módulos não apagarem. Depois acerta relógio e vidros, e nos que pedem, avisa pelo aparelho que ela é nova.
bateria auxiliar|segunda|reserva :: A auxiliar segura os sistemas quando o motor desliga no semáforo e na partida. Fraca, dá aviso no painel e o start-stop para.
alternador|carreg nao|carreg|fraco|alternador :: Não carrega: correia, plugue, fio de comando e só depois alternador. Nos novos quem manda a carga é o módulo: ele baixa de propósito para economizar.
massa|aterramento|terra ruim|mau|defeito|fraco|eletric :: Massa ruim faz defeito fantasma: luz fraca, erro em vários módulos, partida pesada. Mede a queda de tensão com o circuito ligado, não a resistência.
fusivel queim :: Fusível não queima à toa. Desliga tudo do circuito, põe um novo e vai ligando um por um; o que derrubar é o culpado. Nunca põe um maior.
modulo|can|rede comunica|responde|comunicacao|can :: Módulo mudo: alimentação, massa e fusível dele primeiro. Está tudo certo? Aí mede os dois fios da rede. Vários mudos juntos é rede ou conector em comum.
conector|contato|plugue mau|suj|oxid|limp|verde :: Plugue verde ou molhado: acha por onde entrou a água, limpa, olha se o pino não abriu e testa puxando de leve. Meio defeito elétrico é plugue.
luz injecao|motor|amarela :: Luz do motor fixa: pode rodar com cuidado, mas lê a falha logo. Piscando: falha de ignição acabando com o catalisador, para de forçar.
apag falha|erro|codigo :: Apagar sem consertar só esconde, e apaga junto os dados do momento da falha. Salva o protocolo, conserta, apaga e roda para provar.
mont|varios|muit|chei erro|falha|codigo :: Muita falha junta quase nunca é muito defeito: bateria baixa, massa ou um módulo que derrubou a rede. Carrega a bateria, apaga tudo e vê quais voltam.
ar gel|gela|condicionado|frio :: Não gela: vê as pressões. As duas baixas, falta gás, e falta porque vazou. Alta subindo demais, ventoinha ou condensador sujo. Iguais, compressor não está trabalhando.
ar gela|gel andando|parado|rodando|estrada :: Gela andando e esquenta parado: falta vento no condensador. Ventoinha fraca ou condensador entupido de sujeira.
ar|condicionado cheiro|fede|mofo :: Cheiro de mofo é fungo no evaporador. Filtro de cabine novo e higienização. Dica: desliga o compressor um pouco antes de chegar, para secar.
vacuo ar|gas|condicionado :: O vácuo tira ar e umidade. Umidade vira gelo na válvula e ácido no sistema. E se o vácuo não segura, tem vazamento: nem põe gás.
compressor ar|trav|quebr|troc :: Compressor travado solta limalha no sistema todo. Trocou, lava a linha, troca filtro secador e válvula, e acerta a quantidade de óleo. Senão o novo vai junto.
filtro cabine|polen :: Filtro de cabine entupido: pouco vento, vidro embaçando e motor do ventilador forçado. Troca em toda revisão: calor com umidade dá mofo rápido.
filtro particulas|dpf :: Entope com trajeto curto, porque não esquenta para queimar a fuligem, e com óleo errado. Antes de regenerar, acha a causa e vê se a cinza já não passou do limite.
adblue|arla|ureia :: É a ureia que limpa o gás do diesel. Cristal branco no bico é dosagem ruim ou líquido velho. Nunca deixa cair no tanque de diesel: acaba com a bomba.
egr :: A válvula de recirculação entope de carvão e trava aberta ou fechada. Aberta, o carro fica fraco e fuma. Olha o resfriador dela também, que fura e some com a água.
alta tensao|cabo laranja|hibrido|eletrico perig|seguran|mex|laranja|tensao|cuidado :: Cabo laranja é alta tensão e mata. Só mexe quem tem o curso, com o sistema desligado, travado e medido sem tensão. Sem isso, nem encosta.
hibrido leve :: O híbrido leve tem um motorzinho elétrico que ajuda na arrancada e recupera energia freando. Não anda sozinho no elétrico; serve para economizar e dar resposta.
eletrico|hibrido disco|freio ferruj|enferruj :: Como o motor elétrico freia quase tudo, o disco trabalha pouco e enferruja. Umas freadas firmes de vez em quando limpam. Na revisão, olha os pinos das pinças.
defeito|falha|problema intermitente|vai|some|eletric|aparece :: Defeito que vai e vem: pergunta quando acontece, quente, frio, chuva, buraco. Repete a condição, balança chicote e plugue olhando o valor ao vivo. Não troca peça no chute.
compressao :: Compressão baixa em um cilindro só: válvula, anel ou junta. Põe um pouco de óleo e mede de novo: subiu, é anel; não subiu, é válvula ou junta.
vazamento cilindro|teste :: No teste de vazamento escuta onde o ar sai: no escape é válvula de escape, na admissão é válvula de admissão, na vareta é anel, borbulhou na água é junta.
maquina fumaca :: Enche a admissão de fumaça com o motor desligado e olha por onde sai. É o jeito mais rápido de achar ar falso, mangueira de turbo e vazamento do tanque.
bico suj|limp|entup|ping|vaz :: Bico entupido falha e empobrece; bico pingando encharca e dificulta a partida quente. Compara a correção de cada cilindro antes de tirar. Tirou, vedação nova sempre.
parafuso reus|reaproveit|novo|angulo|trocar :: Parafuso de torque com ângulo estica de propósito: usou, joga fora. Cabeçote, biela, volante e muitos de alumínio são assim. O WIS diz quais.
torquimetro :: Puxa devagar até o clique e para; não dá o segundo. Guarda zerado, senão a mola cansa, e não usa para soltar parafuso.
trava rosca|quimica|junta :: Rosca limpa e seca, uma gota e aperta logo. Rosca com óleo não trava. Parafuso que já vem com a trava azul é de uma vez só.
parafuso espan|quebr|pres|redond :: Preso: desengripante, pancada e calor, com paciência. Quebrou: fura no centro e extrator, ou solda uma porca nele. Espanou a rosca no alumínio: luva roscada.
graxa cubo|roda|disco :: No cubo, limpa até o metal e passa só um filme fino do produto certo, sem pegar na face do disco. Graxa na pista do disco vai parar na pastilha.
cilindro desativ|deslig :: Com pouca carga ele fecha as válvulas de metade dos cilindros e anda com o resto, gastando menos. Se tremer só nessa hora, olha a troca do comando e a vela.
om significa|quer|diferenca|diesel :: OM vem de Ölmotor, motor a óleo: é o diesel da Mercedes. M sozinho é o motor a gasolina.
kompressor :: Kompressor é compressor mecânico: tocado pela correia, dá força desde baixo. O turbo usa o gás do escape, gasta menos, mas precisa encher.
4matic|quatro|tracao rodas|4matic|integral :: No 4Matic a força vai para as quatro rodas. Pneu tem que ser igual nas quatro e gasto parecido, senão a transferência briga o tempo todo e quebra.
diferencial|transferencia barulho|ronc|zunido|estal :: Ronco que muda quando acelera ou solta é diferencial. Vê o nível e se tem limalha no óleo. Ronco igual nos dois, pensa em rolamento de roda ou pneu.
coxim :: Coxim de motor cansado: vibra parado, dá pancada ao engatar e ao arrancar. Tem óleo por dentro; se está molhado embaixo, estourou.
cheiro gasolina|combustivel :: Cheiro de gasolina não se deixa para depois. Olha a linha, o anel da bomba, a tampa e o respiro do tanque. Nada de faísca perto e não liga o carro com vazamento.
cheiro queimado :: Queimado de óleo: vazou no escape, tampa de válvula quase sempre. De borracha: correia ou polia. De plástico: elétrica, desliga a bateria. De freio: pinça presa.
consumo|gastando|bebendo combustivel|gasolina|muito|alto :: Gastando mais: pneu murcho, freio prendendo, termostato aberto, sonda preguiçosa, filtro de ar. E pergunta se mudou o trajeto: trânsito bebe mais que defeito.
vidro embac :: Embaçando: filtro de cabine, recirculação ligada ou água no carpete. Dreno entupido e radiador do ar quente molham o tapete.
agua|molhad dentro|tapete|carpete|assoalho :: Água dentro do carro: dreno do teto solar, dreno do ar, borracha da porta. Seca logo, porque tem módulo debaixo do tapete.
`.trim().split('\n').map((linha) => {
  const [chaves, resposta] = linha.split(' :: ');
  return { grupos: chaves.split(' ').map((g) => g.split('|').map(enxuta)), resposta };
});

const PIADAS = [
  'Cliente falou: o carro só faz barulho quando eu dirijo. Falei: então descobrimos o defeito.',
  'O cliente pediu para eu olhar só uma luzinha. Era o painel inteiro.',
  'Parafuso que sobra não é erro, é redução de peso.',
  'O carro chegou dizendo que era só trocar a vela. Acendi duas: uma para ele e outra para o bolso do dono.',
  'Chave de dez é igual dinheiro: todo dia eu compro e todo dia eu procuro.',
];

/** A resposta pronta para a pergunta, ou '' se não é assunto daqui. Ganha a linha que bate com mais palavras. */
export function saberDeOficina(dito, sortear = (n) => Math.floor(Math.random() * n)) {
  const p = palavras(dito).map(enxuta);
  if (p.some((w) => w.startsWith('piada'))) return PIADAS[sortear(PIADAS.length)];
  let melhor = null;
  for (const { grupos, resposta } of SABER) {
    const livres = [...p];
    const bate = grupos.every((g) => { const i = livres.findIndex((w) => g.some((c) => w.startsWith(c))); if (i < 0) return false; livres.splice(i, 1); return true; });
    if (bate && (!melhor || grupos.length > melhor.tamanho)) melhor = { tamanho: grupos.length, resposta };
  }
  return melhor?.resposta ?? '';
}
