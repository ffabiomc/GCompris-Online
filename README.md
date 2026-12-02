# GCompris Online

Uma versão web do [GCompris](https://gcompris.net), o conjunto de atividades educativas para crianças de 2 a 10 anos do KDE. Roda direto no navegador, em computador, tablet ou celular, sem instalar nada.

Este é um **port**, não um fork. A lógica de cada atividade é reescrita em TypeScript a partir do QML/JS original. Os níveis, as imagens, os sons e as traduções são importados direto do repositório oficial ([KDE/gcompris](https://invent.kde.org/education/gcompris)) por um script.

## Estado atual

**Porte concluído: 203 de 205 atividades do GCompris.** As duas que faltam não são atividades: `menu` é a página inicial (aqui substituída pelo menu do site) e `template` é o modelo vazio usado para criar atividades novas no original. Todas foram testadas em computador, celular (retrato e paisagem) e tablet.

| Atividade original | Status |
|---|---|
| `clickgame`: Clique em mim | ✅ 6 níveis |
| `learn_digits`: Aprenda dígitos | ✅ 9 níveis, com algarismos, pontos ou dedos |
| `learn_additions`: Aprenda adição | ✅ 3 níveis |
| `learn_subtractions`: Aprenda subtração | ✅ 5 níveis |
| `babymatch`: Associar itens | ✅ 7 níveis |
| `babyshapes`: Formas simples | ✅ 7 níveis |
| `imagename`: Nome das imagens | ✅ 7 níveis |
| `geography`: Localize os continentes e países | ✅ 14 níveis |
| `paintings`: Pinturas famosas | ✅ 22 níveis |
| `details`: Encontre os detalhes | ✅ 21 níveis |
| `chronos`: Cronos (ordem histórica) | ✅ 6 níveis, com subníveis |
| `geo-country`: Localize a região | ✅ 18 países |
| `algebra_plus`: Adição de números | ✅ 13 níveis |
| `algebra_minus`: Subtração de números | ✅ 13 níveis |
| `algebra_by`: Multiplicação de números | ✅ 11 níveis |
| `algebra_div`: Divisão de números | ✅ 11 níveis |
| `memory` e 21 variantes: jogo da memória com imagens, letras, números por extenso, sons, quantidades e tabuadas (+, −, ×, ÷ e combinações); sozinho, contra o Tux ou com 2 jogadores | ✅ 22 atividades, 189 níveis |
| `number_sequence`, `clickanddraw`, `drawletters`, `drawnumbers`: ligue os pontos (números, desenhos, letras e algarismos) | ✅ 4 atividades, 54 níveis |
| `money`, `money_cents`, `money_back`, `money_back_cents`: pagar na loja e dar troco ao Tux, com e sem centavos | ✅ 4 atividades, 12 níveis |
| `ordering_numbers`, `ordering_alphabets`, `ordering_sentences`, `ordering_chronology`: pôr números, letras, palavras e imagens (ordem cronológica) em ordem (arrastando ou tocando) | ✅ 4 atividades, 19 níveis (+ sentenças por idioma) |
| `gnumch-equality`, `-inequality`, `-factors`, `-multiples`, `-primes`: o comilão que come os números certos fugindo dos monstros | ✅ 5 atividades |
| `gletters`, `wordsgame`, `smallnumbers`, `smallnumbers2`: letras, palavras, dados e dominós caindo para digitar (teclado físico ou na tela) | ✅ 4 atividades, listas de palavras em 47 idiomas |
| `learn_decimals`, `learn_decimals_additions`, `learn_decimals_subtractions`, `learn_quantities`: representar decimais e quantidades com barras de 10, somar e subtrair decimais | ✅ 4 atividades, 15 níveis |
| `path_encoding`, `path_encoding_relative`, `path_decoding`, `path_decoding_relative`: programar e ler caminhos com setas (absolutas ou do ponto de vista do Tux) | ✅ 4 atividades, 16 níveis |
| `erase`, `erase_clic`, `erase_2clic`: apagar os quadradinhos que cobrem fotos de animais passando o mouse/dedo, com um clique ou dois | ✅ 3 atividades, 6 níveis |
| `maze`, `mazeinvisible`, `mazerelative`: labirintos gerados a cada partida (4×4 a 23×23), com paredes invisíveis ou setas do ponto de vista do Tux | ✅ 3 atividades, 25 níveis |
| `colors`, `advanced_colors`, `instruments`: encontrar o pato da cor pedida, a borboleta da cor avançada ou o instrumento pelo som | ✅ 3 atividades, 32 níveis |
| `planegame`, `alphabet-sequence`, `numbers-odd-even`: pilotar o helicóptero do Tux e pegar as nuvens na ordem (números, alfabeto do idioma, pares e ímpares) | ✅ 3 atividades, 12 níveis |
| `explore_farm_animals`, `explore_world_animals`, `explore_monuments`, `explore_world_music`: explorar um mapa e depois achar cada item pelo som ou pela descrição | ✅ 4 atividades, 14 mapas |
| `vertical_addition`, `vertical_subtraction`, `vertical_subtraction_compensation`: armar e resolver contas em pé, com "vai um" e empréstimo (reagrupamento ou compensação) | ✅ 3 atividades, 36 níveis |
| `braille_alphabets`, `braille_fun`, `louis-braille`: formar letras, números e símbolos em braille (com tabela de referência), escrever as palavras do avião e a história de Louis Braille para pôr em ordem | ✅ 3 atividades |
| `chess`, `chess_partyend`, `chess_2players`: xadrez contra o Tux (mais forte a cada nível), 14 finais de partida e partida entre duas pessoas; mostra as casas possíveis, desfazer/refazer, peças capturadas | ✅ 3 atividades |
| `scalesboard`, `scalesboard_weight`, `scalesboard_weight_avoirdupois`: equilibrar a balança arrastando pesos (ou tocando neles), depois adivinhar o peso do presente; gramas e libras/onças | ✅ 3 atividades, 20 arquivos de nível |
| `hanoi_real`, `hanoi`: Torre de Hanói (3 a 5 discos) e a versão simplificada (copiar uma torre de símbolos) | ✅ 2 atividades, 9 níveis |
| `align4`, `align4_2players`: Lig 4 contra o Tux (6 níveis, mesma busca alfa-beta do original) ou entre duas pessoas, com placar | ✅ 2 atividades |
| `bargame`, `bargame_2players`: jogo das bolinhas (quem preencher o último buraco perde) contra o Tux (4 níveis) ou entre duas pessoas; 3 tamanhos de tabuleiro na configuração | ✅ 2 atividades |
| `color_mix`, `color_mix_light`: misturar tintas (magenta, amarelo, ciano) ou luzes (vermelho, verde, azul) para acertar a cor, com dicas de "falta" e "excesso" | ✅ 2 atividades, 6 níveis cada |
| `fractions_create`, `fractions_find`: selecionar partes de círculos e quadrados (frações, decimais, porcentagens) e descobrir a fração representada (frações equivalentes aceitas) | ✅ 2 atividades, 16 níveis |
| `magic-hat-minus`, `magic-hat-plus`: o chapéu mágico — as estrelas entram no chapéu, algumas saem (ou outras entram) e a criança acende as que ficaram; níveis com 3 tipos de estrelas e com coeficientes (1, 5, 10…) | ✅ 2 atividades, 9 níveis cada |
| `fifteen`, `sixteen`: jogo do 15 (deslizar as peças) e a variação de girar linhas e colunas, com dica e recomeço | ✅ 2 atividades, 14 níveis cada |
| `checkers`, `checkers_2players`: damas internacionais (10 × 10, captura obrigatória) contra o Tux (5 níveis) ou entre duas pessoas; mostra destinos e peças capturáveis, desfazer/refazer | ✅ 2 atividades |
| `graduated_line_read`, `graduated_line_use`: ler o número de um traço da reta numérica (inteiros e decimais) e levar a seta até o número pedido | ✅ 2 atividades, 10 níveis cada |
| `calendar`, `find_the_day`: encontrar dias, dias da semana, meses e datas num calendário, e contar dias para frente e para trás (nomes de meses e dias no idioma do navegador) | ✅ 7 níveis |
| `family`, `family_find_relative`: árvore genealógica — dizer o parentesco entre "Eu" e "?", ou escolher o par de pessoas com o parentesco pedido | ✅ 2 atividades, 18 árvores |
| `grammar_analysis`, `grammar_classes`: classes gramaticais com os símbolos Montessori — escolher a classe e marcar as palavras. Frases nos 13 idiomas do original; em português (não existe no original) usa as frases em inglês | ✅ 2 atividades |
| `tangram`, `baby_tangram`: arrastar as peças até a sombra, girar (alça ou R) e virar (botão, duplo toque ou F); 42 figuras do tangram e 9 do tangram infantil (trem, carro, caminhão) | ✅ 2 atividades |
| `click_on_letter`, `click_on_letter_up`: a letra é falada (ou mostrada, sem voz) e a criança toca no vagão que a tem; minúsculas e maiúsculas, níveis do idioma (português incluso, 13 níveis com acentos) | ✅ 2 atividades |
| `tic_tac_toe`, `tic_tac_toe_2players`: jogo da velha contra o Tux (5 níveis: aleatório, completa, bloqueia, estratégia) ou entre duas pessoas, com placar | ✅ 2 atividades |
| `tens_complement_find`, `tens_complement_use`, `tens_complement_swap`, `tens_complement_calculate`: complementos de 10 — completar a + ? = 10, decompor uma adição passando pelo 10, trocar números para cada parêntese somar 10 (e calcular o total) | ✅ 4 atividades, 12 níveis |
| `oware`, `oware_2players`: oware (awalé) contra o Tux ou entre duas pessoas — semear no sentido anti-horário, capturar casas com 2 ou 3 sementes, alimentar o adversário | ✅ 2 atividades |
| `nine_men_morris`, `nine_men_morris_2players`: trilha (moinho) contra o Tux — com o tutorial de 5 passos — ou entre duas pessoas; colocar, mover, "voar" com 3 peças, remover peças após formar uma trilha. A IA do Tux é própria (aleatória → completa trilhas → bloqueia → minimax de 1 a 3 lances), no lugar das heurísticas do original | ✅ 2 atividades, 6 níveis |
| `roman_numerals`: converter números romanos em arábicos e vice-versa, com as regras explicadas, teclado virtual e dica com o valor convertido | ✅ 14 níveis |
| `hangman`: forca com as palavras ilustradas do GCompris (conjunto de amostra, 6 lições), na língua escolhida ou em inglês; a névoa sobre a imagem se dissipa a cada erro; opções de mostrar a imagem e de falar a palavra | ✅ 6 níveis |
| `lang`: vocabulário — cada nível é uma lição de palavras ilustradas (de 12 em 12): ver e ouvir cada palavra, três questionários (imagem com palavras ilustradas, só imagem, só voz) e soletrar com dicas. Sem o menu de lições favoritas do original: as lições são os níveis | ✅ 6 lições |
| `missing-letter`: escolher a letra que falta na palavra sob a imagem (palavras do lang, uma lição por nível, mais letras de distração a cada nível) | ✅ 6 níveis |
| `letter-in-word`: o avião traz uma letra; selecionar todas as palavras ilustradas que a contêm (as 10 letras mais frequentes da lição). Configurações: todas as palavras ou só 5, e letras maiúsculas, minúsculas ou misturadas | ✅ 6 níveis |
| `lightsoff`: apagar todas as luzes do prédio — cada janela troca ela e as vizinhas; o céu escurece e o sol desce com as luzes acesas; o Tux mostra a solução. Grades de 5×5 a 9×9 | ✅ 99 níveis |
| `superbrain`: senha (mastermind) com cores ou formas, de 3 peças/5 cores a 5 peças/7 cores com repetição; pinos pretos (lugar certo) e brancos (lugar errado), com ajuda por peça nos 4 primeiros níveis | ✅ 8 níveis |
| `peg_solitaire`: resta um nos tabuleiros inglês, francês, diamante de 32 buracos e assimétrico; tocar ou arrastar a peça até o buraco azul, desfazer/refazer; buraco inicial padrão ou escolhido pela criança | ✅ 4 níveis |
| `enumerate`: contar as frutas espalhadas (que podem ser arrastadas para agrupar), de 1 tipo até 4 tipos e 9 frutas; validação automática ou com OK | ✅ 14 níveis |
| `mosaic`: copiar o mosaico modelo escolhendo a imagem e clicando nas casas, de 3 peças em uma linha a 24 peças em 3 linhas | ✅ 22 níveis |
| `frieze`: copiar, completar ou memorizar e reproduzir um friso feito da repetição de um padrão de formas, cores, sinais e tamanhos | ✅ 14 níveis |
| `guesscount`: encadear operações (uma linha por operador do nível, cada uma partindo do resultado anterior) para chegar ao número pedido; tocar ou arrastar números e operadores. Sem o modo de administração do original; as poucas questões sem solução dos dados originais são puladas | ✅ 17 níveis |
| `categorization`: arrastar (ou tocar e escolher o lado) as imagens da categoria para a direita e as outras para a esquerda; as 6 categorias embutidas no original (letras, números, peixes, ferramentas, monumentos, energia renovável). Modos com pontuação, sem pontuação e descoberta. Sem o menu de categorias: as lições são os níveis | ✅ 39 níveis |
| `guess24`: chegar a 24 com as quatro cartas e três operações (o resultado substitui a segunda carta); desfazer e, depois de um erro, dica com uma solução passo a passo. 1.310 problemas do original | ✅ 6 níveis |
| `calcudoku`: grades 3×3 a 5×5 geradas ao acaso, com gaiolas de soma, subtração, multiplicação e divisão; só entram números que não se repetem na linha ou coluna | ✅ 5 níveis, 20 grades cada |
| `graph-coloring`: colorir os nós de um grafo sem repetir a cor de nós ligados (ou com formas); os 7 grafos do original, primeiro com uma cor a mais, depois com o mínimo | ✅ 14 níveis |
| `hexagon`: achar o morango escondido sob um dos hexágonos — cada hexágono tocado mostra pela cor (vermelho quente, azul frio) a distância até ele; arrastar o dedo também revela | ✅ 12 níveis |
| `algorithm`: descobrir o padrão da fileira modelo e completar a fileira de baixo, feita com outras frutas no mesmo padrão | ✅ 7 níveis |
| `binary_bulb`: representar números em binário acendendo lâmpadas (2, 4 ou 8 bits), com a introdução em 8 passos do original; contador de ajuda e valores visíveis nos primeiros níveis | ✅ 8 níveis |
| `penalty`: clicar duas vezes no lado do gol antes que a barra encha (9 níveis, cada vez mais rápida); as setas ← ↑ → também chutam | ✅ 9 níveis |
| `ballcatch`: apertar as duas setas (ou tocar as duas metades da praia) ao mesmo tempo para a bola ir reto até o Tux | ✅ 9 níveis |
| `morse_code`: enviar e receber mensagens em código Morse (letras, algarismos e palavras; também de ouvido, com a luz piscando), com a introdução, o mapa de códigos, a dica com a conversão e o teclado virtual | ✅ 21 níveis |
| `leftright`: dizer se a mão (aberta ou fechada, de costas ou de palma, girada) é a esquerda ou a direita; as setas ← → também respondem | ✅ 6 níveis |
| `left_right_click`: clique esquerdo leva o peixe ao lago, clique direito leva o macaco à árvore; em telas de toque, o toque longo vale como clique direito (no Android; o iOS não gera clique direito) | ✅ 3 níveis |
| `baby_keyboard`: cada letra ou algarismo digitado aparece grande e é falado; as outras teclas fazem um clique; teclado na tela em telas de toque | ✅ |
| `baby_mouse`: o pato segue o mouse (ou o dedo arrastado, as setas da tela mantidas apertadas, ou as setas do teclado); as setas crescem na direção do movimento; os patinhos giram e cantam ao clique, e o clique na área deixa um ponto | ✅ |
| `positions`: onde está a criança (ao lado, atrás, em frente, dentro, sobre, sob a caixa; depois também à direita e à esquerda): escolher a imagem para a frase, ou a palavra para a imagem | ✅ 4 níveis |
| `target`: lançar os dardos no alvo que se move (clique ou Espaço) e somar os pontos (valores até 10, 100, 1000, 10000 e 50000) | ✅ 15 níveis |
| `crane`: mover as peças com o guindaste (setas do painel, do teclado ou deslizando o dedo no quadro) até o quadro ficar igual ao modelo; imagens e depois palavras de 3, 4 e 5 letras da lista traduzida | ✅ 16 níveis |
| `clockgame`: acertar o relógio arrastando os ponteiros (horas cheias, meias, quartos, minutos, segundos; depois sem os números); relógio de 12 ou 24 horas nas configurações; dica com a hora digital | ✅ 10 níveis |
| `solar_system`: perguntas sobre o Sol e os planetas; modo de aprendizagem com o medidor de precisão, a dica e a imagem do sistema solar (nível 2 sem a foto do planeta), e modo de avaliação com 20 a 24 perguntas e nota em porcentagem; botão “Ver o sistema solar” para voltar aos planetas | ✅ 2 níveis |
| `simplepaint`: pintar os quadradinhos com a cor escolhida (vários dedos ao mesmo tempo); a cada nível quadrados menores e outro fundo, e a partir do nível 10 a paleta completa; teclado: Tab, setas e Espaço | ✅ 31 níveis |
| `polygons`: desenhar polígonos numa grade (tocar para pôr pontos, fechar no primeiro ou último, arrastar para mover, toque duplo para apagar); modo tutorial com introdução e 9 figuras a desenhar (triângulos, quadriláteros, retângulo, quadrado, paralelogramo, losango) e modo livre | ✅ 9 níveis |
| `drawing_wheels`: espirógrafo — a engrenagem roda dentro da roda dentada e a caneta desenha; nível 1 com as combinações do original, nível 2 com qualquer número de dentes; caneta (tamanho, opacidade, deslocamento, dente inicial), cores, velocidade, desfazer/refazer, salvar SVG + PNG (baixados), abrir o SVG salvo, nova imagem com cor de fundo | ✅ 2 níveis |
| `compass`: desenhar com o compasso (mover pela perna sem lápis, abrir pela outra perna ou pelo círculo da ponta, girar e desenhar pelo lápis, girar sem desenhar pela dobradiça ou botão direito; Ctrl inverte o alinhamento à grade); modo modelo com 19 figuras em passos e modo livre com tamanho da tela e da grade; caneta, desfazer/refazer, salvar SVG + PNG, abrir o SVG salvo | ✅ 19 níveis |
| `melody`: ouvir o xilofone e tocar a mesma melodia (2 a 4 lâminas, 3 a 12 notas, cada vez mais rápida); teclas 1–4 e Espaço para repetir | ✅ 10 níveis |
| `play_piano`: tocar no piano as notas da pauta (clave de sol nos níveis 1–5, de fá nos 6–10, teclas pretas nos níveis 4, 5, 9 e 10); notas coloridas ou não nas configurações; teclas 1–8 e F2–F7, Espaço repete, Backspace desfaz | ✅ 10 níveis |
| `note_names`: as notas deslizam na pauta até a clave; tocar a tecla certa antes que cheguem (F1 na clave de fá até D6 na de sol); cada nível apresenta as notas novas e depois as mistura com as já aprendidas até 100%; velocidade nas configurações; teclas 1–7 e ← → | ✅ 18 níveis |
| `play_rhythm`: ouvir o ritmo e tocá-lo no tambor (ou Espaço) quando a linha vermelha passa pelas notas; nos níveis pares a linha some e o metrônomo dá a pulsação; andamento de 50 a 180 BPM | ✅ 9 níveis |
| `keyboard_training`: digitar a letra mostrada, com as letras de cada nível de gletters no idioma escolhido; maiúsculas nas configurações; teclado na tela em telas de toque | ✅ níveis da lista de palavras |
| `baby_wordprocessor`: escrever livremente, transformar a linha em título, subtítulo ou parágrafo, salvar (baixa um HTML) e abrir de novo; som das letras nas configurações | ✅ |
| `piano_composition`: compor no piano; cada nível acrescenta algo (clave de fá, escolha de clave e teclas pretas, bemóis, durações, pausas, abrir as 34 melodias do original com letra e salvar no navegador); tocar, apagar, desfazer, andamento | ✅ 7 níveis |
| `followline`: levar a trava vermelha pela mangueira até o fogo sem sair dela (a trava recua fora da mangueira); mouse ou dedo | ✅ 8 níveis |
| `photo_hunter`: achar as diferenças entre duas imagens; a dica sobrepõe as imagens com uma barra para passar de uma à outra | ✅ 10 níveis |
| `gravity`: desviar a nave dos planetas que caem, com a seta mostrando a força da gravidade, até a estação espacial; introdução sobre a lei de Newton; setas do teclado ou botões na tela | ✅ 6 níveis |
| `land_safe`: pousar o foguete na plataforma devagar o bastante, de Ceres à Terra; empuxo em passos, motores laterais (1º conjunto) ou rotação (2º conjunto), combustível, acelerômetro e zoom ao subir demais | ✅ 14 níveis |
| `sketch`: programa de pintura com pincéis (redondo, esboço, preenchimento, aerógrafo, spray, círculos), borracha, formas, degradês, carimbos e texto; paletas editáveis, fundo de cor ou imagem, desfazer/refazer, salvar (PNG) e abrir imagem | ✅ |
| `analog_electricity`: montar circuitos elétricos com pilhas, lâmpadas, interruptores, resistor, reostato e LED vermelho, simulados com o cktsim.js do original (tensões e correntes, curto-circuito, lâmpada e LED queimados); níveis de tutorial e modo livre | ✅ |
| `digital_electricity`: montar circuitos digitais com entradas, interruptores, portas lógicas, comparador, contador BCD, decodificador e display de 7 segmentos; níveis de tutorial com verificação e modo livre | ✅ |
| `renewable_energy`: religar a rede elétrica do Tux com energia renovável (represa, parque eólico, painéis solares e transformadores) e acender as casas sem consumir mais do que se produz | ✅ 3 níveis |
| `programmingMaze`: programar o Tux até o peixe com andar, virar à esquerda e à direita, procedimentos e laços; editar, reordenar e apagar instruções; tutorial | ✅ |
| `balancebox`: inclinar a caixa (setas, deslizar o dedo ou o sensor de inclinação do celular) para levar a bola à porta, sem cair nos buracos e apertando os contatos numerados em ordem | ✅ 23 níveis |
| `watercycle`: completar o ciclo da água antes de o Tux chegar em casa: sol, evaporação, nuvem e chuva, rio, bomba e caixa d'água, estação de esgoto e chuveiro; introdução sobre o ciclo | ✅ |
| `share`: colocar meninos e meninas no centro e dividir os doces igualmente entre eles, com o resto no cesto; enunciados com histórias e níveis sorteados | ✅ |
| `multiple_choice_questions`: perguntas de uma ou várias respostas certas, com texto de retorno; usa o conjunto de exemplo do original e abre perguntas próprias de um arquivo JSON no mesmo formato | ✅ 3 níveis de exemplo |
| `mining`: achar o brilho na parede, dar zoom em volta dele (roda do mouse ou pinça com dois dedos) até ver a pepita e clicar nela; tutorial no 1º nível | ✅ 3 níveis |
| `submarine`: pilotar o submarino até o outro lado com o motor, os tanques de lastro (válvulas de encher e esvaziar) e os lemes de profundidade; portão que a coroa abre, navio, baleia e rochas; tutoriais nos 3 primeiros níveis; teclado como no original | ✅ 10 níveis |
| `canal_lock`: levar o barco do Tux pela eclusa até a madeira, abrindo e fechando as comportas (amarelas) e as portas (verdes) na ordem certa, e voltar | ✅ |
| `railroad`: memorizar o trem que parte e montá-lo de novo arrastando locomotivas e vagões; arrastar para reordenar ou para baixo para tirar; dica mostra o modelo de novo | ✅ 10 níveis |
| `traffic`: hora do rush, deslizar os carros para tirar o vermelho pela saída; 65 quebra-cabeças; carros desenhados ou coloridos nas configurações | ✅ 13 níveis |
| `football`: chutar a bola no gol puxando a linha de mira atrás dela (mais longa, mais forte); Tux goleiro maior a cada nível; campo girado no retrato | ✅ 8 níveis |
| `sudoku`: sudoku com símbolos e números, de grades 3×3 a 9×9 (regiões em 4×4 e 9×9); só aceita símbolos válidos e mostra os conflitos em vermelho | ✅ 13 níveis, 68 grades |
| `readingh`, `readingv`: leitura rápida na horizontal e na vertical — as palavras da lista do idioma aparecem uma a uma; depois, a palavra pedida estava entre elas? Velocidade configurável | ✅ 2 atividades |
| `redraw`, `redraw_symmetrical`: reproduzir um desenho quadriculado, igual ou espelhado, escolhendo a cor e clicando ou arrastando sobre as casas | ✅ 2 atividades, 38 + 21 níveis |
| `guessnumber`: adivinhar um número (de 1–10 até 1–1.000.000); o helicóptero do Tux se aproxima da saída da caverna e sobe ou desce conforme o palpite | ✅ 17 níveis |
| `reversecount`: o Tux anda em volta de 16 blocos de gelo; acerte no dominó quantos blocos faltam até o peixe (4 tentativas, a flor perde pétalas). Dominó em pontos, algarismos, romanos ou imagens | ✅ 12 níveis |
| `comparator`: colocar <, = ou > entre dois números, de 1–9 a 1–1.000.000 e com 1 a 3 casas decimais; o OK marca cada linha certa ou errada | ✅ 26 níveis |
| `adjacent_numbers`: completar sequências de números vizinhos (anteriores, seguintes, intermediários ou faltando, até 100 e com negativos) arrastando ou tocando nas peças; validação automática ou com OK | ✅ 25 níveis |
| outras ~127 atividades | a portar |

O `ordering_chronology` fica desativado no original, porque os 3 níveis que vêm com ele são exemplos para professores (as mesmas imagens do `chronos`); aqui ele aparece com esses 3 níveis.

Os títulos acima vêm das traduções oficiais e podem variar um pouco conforme o idioma.

### Vozes

As atividades que falam (`learn_digits` e os nomes em `geography`) usam duas camadas:

1. **Gravações oficiais do GCompris**, se forem importadas. Elas são um pacote separado do código; baixe e extraia o pacote de vozes em ogg e rode `npm run import -- ../gcompris --voices <pasta-extraída>`. Só os arquivos listados em `"voices"` no `tools/import-manifest.json` são copiados.
2. **Síntese de voz do navegador** (Web Speech API), no idioma escolhido. Ela entra quando não há gravação e só funciona se o aparelho tiver uma voz instalada para o idioma.

Se nenhuma das duas estiver disponível, o botão de repetir some e a atividade segue sem som.

Os sons do original estão em Ogg Vorbis. Navegadores baseados em Chrome e o Firefox tocam esse formato; versões antigas do Safari podem não tocar (afeta principalmente o `memory-sound`).

O núcleo já faz o seguinte:
- menu de atividades
- barra inferior com início, ajuda, níveis e configurações
- bônus de acerto e de erro, com som
- janela de ajuda com objetivo, pré-requisitos e manual
- configurações por atividade (velocidade, por exemplo)
- teclado numérico na tela, para uso por toque
- atalhos de teclado (dígitos, Backspace, Enter, Esc)
- nível atual e preferências salvos no navegador
- **64 idiomas** vindos das traduções oficiais, incluindo idiomas escritos da direita para a esquerda
- instalável como app (no celular: *Adicionar à tela inicial*) e uso **offline**: o `public/sw.js` guarda o site e cada atividade já aberta, que passa a funcionar sem internet
- botão **Disponibilizar offline** no menu: baixa o site inteiro (cerca de 86 MB) de uma vez, com barra de progresso, e permite remover os dados depois. A lista de arquivos (`offline.json`, com o hash de cada um) é gerada no build pelo `vite.config.ts`; quando sai uma versão nova, o aparelho baixa sozinho só o que mudou na próxima visita com internet

## Rodando

```bash
npm install
npm run dev       # servidor de desenvolvimento
npm test          # testes da lógica das atividades
npm run build     # gera o site estático em dist/
```

O `dist/` é um site estático e pode ser hospedado em qualquer lugar. O workflow em `.github/workflows/deploy.yml` publica no GitHub Pages a cada push na `main`. Para ativar, vá em *Settings → Pages → Source: GitHub Actions*.

## Estrutura

```
src/
  main.ts                 roteamento (#/ = menu, #/<atividade>)
  styles.css              estilo global e componentes do núcleo
  core/                   equivalente ao src/core do GCompris
    shell.ts              ActivityBase: carrega níveis, barra, diálogos, teclado
    bar.ts                Bar.qml
    bonus.ts              Bonus.qml
    balloon.ts            Balloon.qml
    numpad.ts             NumPad.qml
    tutorial.ts           Tutorial.qml / IntroMessage.qml (introdução em passos, texto rico)
    music.ts              peças de piano_composition: notas, GSynth (Web Audio), pauta e teclado de piano
    domino.ts             Domino.qml (smallnumbers2, reversecount)
    score.ts              Score.qml
    dialog.ts             DialogHelp.qml e configurações
    i18n.ts               traduções (.po do GCompris → JSON)
    error.ts              ErrorRectangle.qml
    voices.ts             vozes gravadas + síntese de voz do navegador
    core.ts               core.js (níveis, shuffle)
    types.ts              contratos entre núcleo e atividades
  activities/
    index.ts              registro de engines (carregadas sob demanda)
    algebra/              port de algebra_by/ (usada pelas 4 atividades de álgebra)
      engine.ts           lógica pura, sem DOM
      engine.test.ts      testes
      view.ts             interface
    babymatch/            port de babymatch/ (arrastar e soltar; usada por 8 atividades)
    memory/               port de memory/ (jogo da memória; usada por 22 atividades)
    number_sequence/      port de number_sequence/ (ligue os pontos; usada por 4 atividades)
    money/                port de money/ (dinheiro e troco; usada por 4 atividades)
    ordering/             port de ordering_numbers/ (ordenar; usada por 4 atividades)
    gnumch/               port de gnumch-equality/ (comilão e monstros; usada por 5 atividades)
    gletters/             port de gletters/ (digitar o que cai; usada por 4 atividades)
    learn_decimals/       port de learn_decimals/ (decimais com barras; usada por 4 atividades)
    path/                 port de path_encoding/ (caminhos com setas; usada por 4 atividades)
    erase/                port de erase/ (apagar para revelar; usada por 3 atividades)
    maze/                 port de maze/ (labirintos; usada por 3 atividades)
    findit/               port de colors/FindIt (encontrar o item pedido; usada por 3 atividades)
    planegame/            port de planegame/ (helicóptero e nuvens; usada por 3 atividades)
    explore/              port de explore_farm_animals/ (mapas para explorar; usada por 4 atividades)
    vertical_subtraction/ port de vertical_subtraction/ (contas em pé; usada por 3 atividades)
    braille/              port de braille_alphabets/, braille_fun/ e louis-braille/ (célula braille compartilhada)
    chess/                port de chess/ com o mesmo motor p4wn (domínio público); usada por 3 atividades
    scalesboard/          port de scalesboard/ (balança; usada por 3 atividades)
    hanoi/                port de hanoi_real/ (usada por hanoi_real e hanoi)
    align4/               port de align4_2players/ (usada por align4 e align4_2players)
    bargame/              port de bargame/ (usada por bargame e bargame_2players)
    color_mix/            port de color_mix/ (usada por color_mix e color_mix_light)
    fractions/            port de fractions_create/ (usada por fractions_create e fractions_find)
    magic_hat/            port de magic-hat-minus/ (usada por magic-hat-minus e magic-hat-plus)
    fifteen/              port de fifteen/ (usada por fifteen e sixteen)
    checkers/             port de checkers/ com o mesmo motor draughts.js (MPL-2.0); usada por 2 atividades
    graduated_line/       port de graduated_line_read/ (usada por graduated_line_read e graduated_line_use)
    calendar/             port de calendar/
    family/               port de family/ (usada por family e family_find_relative)
    grammar/              port de grammar_analysis/ (usada por grammar_analysis e grammar_classes)
    tangram/              port de tangram/ (usada por tangram e baby_tangram)
    click_on_letter/      port de click_on_letter/ (usada por click_on_letter e click_on_letter_up)
    tic_tac_toe/          port de tic_tac_toe/ (usada por tic_tac_toe e tic_tac_toe_2players)
    tens_complement/      port de tens_complement_find/, _use/ e _swap/ (usada por 4 atividades)
    oware/                port de oware/ (usada por oware e oware_2players)
    nine_men_morris/      port de nine_men_morris/ (usada por nine_men_morris e nine_men_morris_2players)
    roman_numerals/       port de roman_numerals/
    lang/                 port de lang/ (vocabulário) e do conjunto de palavras (lang_api.js), usado também pela forca
    missing_letter/       port de missing-letter/
    letter_in_word/       port de letter-in-word/
    lightsoff/            port de lightsoff/
    superbrain/           port de superbrain/
    peg_solitaire/        port de peg_solitaire/
    enumerate/            port de enumerate/
    mosaic/               port de mosaic/
    frieze/               port de frieze/
    guesscount/           port de guesscount/ (modo embutido)
    categorization/       port de categorization/ (categorias embutidas)
    guess24/              port de guess24/
    calcudoku/            port de calcudoku/
    graph_coloring/       port de graph-coloring/
    hexagon/              port de hexagon/
    algorithm/            port de algorithm/
    binary_bulb/          port de binary_bulb/
    penalty/              port de penalty/
    ballcatch/            port de ballcatch/
    morse_code/           port de morse_code/
    leftright/            port de leftright/
    left_right_click/     port de left_right_click/
    baby_keyboard/        port de baby_keyboard/
    baby_mouse/           port de baby_mouse/
    positions/            port de positions/
    target/               port de target/
    crane/                port de crane/
    clockgame/            port de clockgame/
    solar_system/         port de solar_system/
    simplepaint/          port de simplepaint/
    polygons/             port de polygons/
    drawing_wheels/       port de drawing_wheels/
    compass/              port de compass/
    melody/               port de melody/
    play_piano/           port de play_piano/
    note_names/           port de note_names/
    play_rhythm/          port de play_rhythm/
    keyboard_training/    port de keyboard_training/
    baby_wordprocessor/   port de baby_wordprocessor/
    piano_composition/    port de piano_composition/
    followline/           port de followline/
    photo_hunter/         port de photo_hunter/
    gravity/              port de gravity/
    land_safe/            port de land_safe/
    sketch/               port de sketch/
    analog_electricity/   port de analog_electricity/
    digital_electricity/  port de digital_electricity/
    renewable_energy/     port de renewable_energy/
    programmingMaze/      port de programmingMaze/
    balancebox/           port de balancebox/
    watercycle/           port de watercycle/
    share/                port de share/
    multiple_choice_questions/ port de multiple_choice_questions/
    mining/               port de mining/
    submarine/            port de submarine/
    canal_lock/           port de canal_lock/
    railroad/             port de railroad/
    traffic/              port de traffic/
    football/             port de football/
    hangman/              port de hangman/
    sudoku/               port de sudoku/
    reading/              port de readingh/ (usada por readingh e readingv)
    redraw/               port de redraw/ (usada por redraw e redraw_symmetrical)
    guessnumber/          port de guessnumber/
    reversecount/         port de reversecount/
    comparator/           port de comparator/
    adjacent_numbers/     port de adjacent_numbers/
    clickgame/            port de clickgame/
    learn_digits/         port de learn_digits/ (usada também por learn_additions e learn_subtractions)
public/gcompris/          GERADO pelo importador, não editar à mão
  activities.json         metadados de todas as atividades portadas
  ui-strings.json         textos do núcleo em todos os idiomas
  credits.json            licença e autoria de cada asset
  activities/<id>/levels  níveis (Data.qml → JSON)
  activities/<id>/boards  tabuleiros do babymatch (board*.qml → JSON)
  voices.json             índice das vozes gravadas importadas
  core/resource/...       imagens, sons e fonte
tools/
  import-gcompris.mjs     importador
  import-manifest.json    quais atividades e assets importar
```

## Como portar uma nova atividade

1. Clone o GCompris original:
   ```bash
   git clone --depth 1 https://invent.kde.org/education/gcompris.git ../gcompris
   ```
2. Adicione a atividade em `tools/import-manifest.json`, com o `id` (nome da pasta em `src/activities/`), o `engine`, as `options` e os `assets` que ela usa. Um asset pode ser um arquivo ou uma pasta; no caso de pasta, só os arquivos do primeiro nível são copiados.
3. Rode `npm run import -- ../gcompris`. Isso gera os metadados, os níveis, as traduções, o `ASSETS.md` com a licença de cada arquivo (lida do `REUSE.toml` do original) e a pasta `LICENSES/`.
4. Crie `src/activities/<engine>/` com:
   - `engine.ts`: port do `.js` original, sem DOM, com testes
   - `view.ts`: exporta um `Engine` (veja `src/core/types.ts`) e monta a tela a partir do `.qml`
5. Registre a engine em `src/activities/index.ts`.

Atividades que compartilham código no original compartilham a engine aqui. É o caso das quatro de álgebra, que usam `algebra_by/algebra.js` lá e `algebra` aqui.

## Licença

O código é **GPL-3.0-or-later**, a mesma licença do GCompris. A exceção é `src/activities/analog_electricity/cktsim.js`, o simulador de circuitos do MIT usado pelo original, que mantém sua licença **AGPL-3.0-only**. Os assets importados mantêm a licença de origem (CC-BY-SA-4.0, CC0-1.0, GPL, OFL-1.1 e outras). A lista arquivo por arquivo, com autoria, está em [`ASSETS.md`](ASSETS.md), e os textos das licenças em `LICENSES/`. Os ícones do app (`public/icon-192.png` e `public/icon-512.png`) são derivados de `core/resource/tuxballoon.svg` (CC-BY-SA-4.0, Timothée Giet) e seguem a mesma licença.

GCompris é © Bruno Coudoin, Timothée Giet e a comunidade KDE. Este projeto não é afiliado ao KDE.
