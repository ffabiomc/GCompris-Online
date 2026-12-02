// SPDX-License-Identifier: GPL-3.0-or-later
// Registry of activity engines. Several upstream activities can share one
// engine, exactly as they share code upstream:
//   algebra      ← algebra_plus, algebra_minus, algebra_by, algebra_div
//   learn_digits ← learn_digits, learn_additions, learn_subtractions
//   babymatch    ← babymatch, babyshapes, imagename, geography, paintings,
//                  details, chronos, geo-country
//   memory       ← memory and its 21 variants (memory-tux, memory-math-*, ...)
//   number_sequence ← number_sequence, clickanddraw, drawletters, drawnumbers
//   money        ← money, money_cents, money_back, money_back_cents
//   ordering     ← ordering_numbers, ordering_alphabets, ordering_sentences
//   gnumch       ← gnumch-equality, -inequality, -factors, -multiples, -primes
//   gletters     ← gletters, wordsgame, smallnumbers, smallnumbers2
//   learn_decimals ← learn_decimals, learn_decimals_additions, learn_decimals_subtractions, learn_quantities
//   path         ← path_encoding, path_encoding_relative, path_decoding, path_decoding_relative
//   erase        ← erase, erase_clic, erase_2clic
//   maze         ← maze, mazeinvisible, mazerelative
//   findit       ← colors, advanced_colors, instruments
//   planegame    ← planegame, alphabet-sequence, numbers-odd-even
//   vertical_subtraction ← vertical_addition, vertical_subtraction, vertical_subtraction_compensation
//   oware        ← oware, oware_2players
//   nine_men_morris ← nine_men_morris, nine_men_morris_2players
//   roman_numerals ← roman_numerals
//   hangman      ← hangman
//   lang         ← lang
//   missing_letter ← missing-letter
//   letter_in_word ← letter-in-word
//   lightsoff    ← lightsoff
//   superbrain   ← superbrain
//   peg_solitaire ← peg_solitaire
//   enumerate    ← enumerate
//   mosaic       ← mosaic
//   frieze       ← frieze
//   guesscount   ← guesscount
//   categorization ← categorization
//   guess24      ← guess24
//   calcudoku    ← calcudoku
//   graph_coloring ← graph-coloring
//   hexagon      ← hexagon
//   algorithm    ← algorithm
//   binary_bulb  ← binary_bulb
//   penalty      ← penalty
//   ballcatch    ← ballcatch
//   morse_code   ← morse_code
//   leftright    ← leftright
//   left_right_click ← left_right_click
//   baby_keyboard ← baby_keyboard
//   baby_mouse   ← baby_mouse
//   positions    ← positions
//   target       ← target
//   crane        ← crane
//   clockgame    ← clockgame
//   solar_system ← solar_system
//   simplepaint  ← simplepaint
//   polygons     ← polygons
//   drawing_wheels ← drawing_wheels
//   compass      ← compass
//   melody       ← melody
//   play_piano   ← play_piano
//   note_names   ← note_names
//   play_rhythm  ← play_rhythm
//   keyboard_training ← keyboard_training
//   baby_wordprocessor ← baby_wordprocessor
//   land_safe    ← land_safe
//   sketch       ← sketch
//   analog_electricity ← analog_electricity
//   digital_electricity ← digital_electricity
//   renewable_energy ← renewable_energy
//   programmingMaze ← programmingMaze
//   balancebox   ← balancebox
//   watercycle   ← watercycle
//   share        ← share
//   multiple_choice_questions ← multiple_choice_questions
//   mining       ← mining
//   submarine    ← submarine
//   canal_lock   ← canal_lock
//   railroad     ← railroad
//   traffic      ← traffic
//   football     ← football
//   gravity      ← gravity
//   photo_hunter ← photo_hunter
//   followline   ← followline
//   piano_composition ← piano_composition
//   sudoku       ← sudoku
//   reading      ← readingh, readingv
//   redraw       ← redraw, redraw_symmetrical
//   guessnumber  ← guessnumber
//   reversecount ← reversecount
//   comparator   ← comparator
//   adjacent_numbers ← adjacent_numbers
//   tens_complement ← tens_complement_find, _use, _swap, _calculate
//   tic_tac_toe  ← tic_tac_toe, tic_tac_toe_2players
//   click_on_letter ← click_on_letter, click_on_letter_up
//   tangram      ← tangram, baby_tangram
//   grammar      ← grammar_analysis, grammar_classes
//   family       ← family, family_find_relative
//   calendar     ← calendar
//   graduated_line ← graduated_line_read, graduated_line_use
//   checkers     ← checkers, checkers_2players
//   fifteen      ← fifteen, sixteen
//   magic_hat    ← magic-hat-minus, magic-hat-plus
//   fractions    ← fractions_create, fractions_find
//   color_mix    ← color_mix, color_mix_light
//   bargame      ← bargame, bargame_2players
//   align4       ← align4, align4_2players
//   hanoi        ← hanoi_real, hanoi
//   scalesboard  ← scalesboard, scalesboard_weight, scalesboard_weight_avoirdupois
//   chess        ← chess, chess_partyend, chess_2players
//   braille      ← braille_alphabets, braille_fun, louis-braille
//   explore      ← explore_farm_animals, explore_world_animals, explore_monuments, explore_world_music
// Engines are loaded lazily so each one becomes its own chunk.

import type { Engine } from "../core/types";

export const engines: Record<string, () => Promise<Engine>> = {
  algebra: () => import("./algebra/view").then((m) => m.algebraEngine),
  clickgame: () => import("./clickgame/view").then((m) => m.clickgameEngine),
  babymatch: () => import("./babymatch/view").then((m) => m.babymatchEngine),
  memory: () => import("./memory/view").then((m) => m.memoryEngine),
  number_sequence: () => import("./number_sequence/view").then((m) => m.numberSequenceEngine),
  money: () => import("./money/view").then((m) => m.moneyEngine),
  ordering: () => import("./ordering/view").then((m) => m.orderingEngine),
  gnumch: () => import("./gnumch/view").then((m) => m.gnumchEngine),
  gletters: () => import("./gletters/view").then((m) => m.glettersEngine),
  learn_decimals: () => import("./learn_decimals/view").then((m) => m.learnDecimalsEngine),
  path: () => import("./path/view").then((m) => m.pathEngine),
  erase: () => import("./erase/view").then((m) => m.eraseEngine),
  maze: () => import("./maze/view").then((m) => m.mazeEngine),
  findit: () => import("./findit/view").then((m) => m.finditEngine),
  planegame: () => import("./planegame/view").then((m) => m.planegameEngine),
  vertical_subtraction: () => import("./vertical_subtraction/view").then((m) => m.verticalEngine),
  oware: () => import("./oware/view").then((m) => m.owareEngine),
  adjacent_numbers: () => import("./adjacent_numbers/view").then((m) => m.adjacentNumbersEngine),
  comparator: () => import("./comparator/view").then((m) => m.comparatorEngine),
  reversecount: () => import("./reversecount/view").then((m) => m.reversecountEngine),
  guessnumber: () => import("./guessnumber/view").then((m) => m.guessnumberEngine),
  redraw: () => import("./redraw/view").then((m) => m.redrawEngine),
  reading: () => import("./reading/view").then((m) => m.readingEngine),
  sudoku: () => import("./sudoku/view").then((m) => m.sudokuEngine),
  football: () => import("./football/view").then((m) => m.footballEngine),
  traffic: () => import("./traffic/view").then((m) => m.trafficEngine),
  railroad: () => import("./railroad/view").then((m) => m.railroadEngine),
  canal_lock: () => import("./canal_lock/view").then((m) => m.canalLockEngine),
  submarine: () => import("./submarine/view").then((m) => m.submarineEngine),
  mining: () => import("./mining/view").then((m) => m.miningEngine),
  multiple_choice_questions: () => import("./multiple_choice_questions/view").then((m) => m.multipleChoiceQuestionsEngine),
  share: () => import("./share/view").then((m) => m.shareEngine),
  watercycle: () => import("./watercycle/view").then((m) => m.watercycleEngine),
  balancebox: () => import("./balancebox/view").then((m) => m.balanceboxEngine),
  programmingMaze: () => import("./programmingMaze/view").then((m) => m.programmingMazeEngine),
  renewable_energy: () => import("./renewable_energy/view").then((m) => m.renewableEnergyEngine),
  digital_electricity: () => import("./digital_electricity/view").then((m) => m.digitalElectricityEngine),
  analog_electricity: () => import("./analog_electricity/view").then((m) => m.analogElectricityEngine),
  sketch: () => import("./sketch/view").then((m) => m.sketchEngine),
  land_safe: () => import("./land_safe/view").then((m) => m.landSafeEngine),
  gravity: () => import("./gravity/view").then((m) => m.gravityEngine),
  photo_hunter: () => import("./photo_hunter/view").then((m) => m.photoHunterEngine),
  followline: () => import("./followline/view").then((m) => m.followlineEngine),
  piano_composition: () => import("./piano_composition/view").then((m) => m.pianoCompositionEngine),
  baby_wordprocessor: () => import("./baby_wordprocessor/view").then((m) => m.babyWordprocessorEngine),
  keyboard_training: () => import("./keyboard_training/view").then((m) => m.keyboardTrainingEngine),
  play_rhythm: () => import("./play_rhythm/view").then((m) => m.playRhythmEngine),
  note_names: () => import("./note_names/view").then((m) => m.noteNamesEngine),
  play_piano: () => import("./play_piano/view").then((m) => m.playPianoEngine),
  melody: () => import("./melody/view").then((m) => m.melodyEngine),
  compass: () => import("./compass/view").then((m) => m.compassEngine),
  drawing_wheels: () => import("./drawing_wheels/view").then((m) => m.drawingWheelsEngine),
  polygons: () => import("./polygons/view").then((m) => m.polygonsEngine),
  simplepaint: () => import("./simplepaint/view").then((m) => m.simplepaintEngine),
  solar_system: () => import("./solar_system/view").then((m) => m.solarSystemEngine),
  clockgame: () => import("./clockgame/view").then((m) => m.clockgameEngine),
  crane: () => import("./crane/view").then((m) => m.craneEngine),
  target: () => import("./target/view").then((m) => m.targetEngine),
  positions: () => import("./positions/view").then((m) => m.positionsEngine),
  baby_mouse: () => import("./baby_mouse/view").then((m) => m.babyMouseEngine),
  baby_keyboard: () => import("./baby_keyboard/view").then((m) => m.babyKeyboardEngine),
  left_right_click: () => import("./left_right_click/view").then((m) => m.leftRightClickEngine),
  leftright: () => import("./leftright/view").then((m) => m.leftrightEngine),
  morse_code: () => import("./morse_code/view").then((m) => m.morseCodeEngine),
  penalty: () => import("./penalty/view").then((m) => m.penaltyEngine),
  ballcatch: () => import("./ballcatch/view").then((m) => m.ballcatchEngine),
  binary_bulb: () => import("./binary_bulb/view").then((m) => m.binaryBulbEngine),
  algorithm: () => import("./algorithm/view").then((m) => m.algorithmEngine),
  hexagon: () => import("./hexagon/view").then((m) => m.hexagonEngine),
  graph_coloring: () => import("./graph_coloring/view").then((m) => m.graphColoringEngine),
  calcudoku: () => import("./calcudoku/view").then((m) => m.calcudokuEngine),
  guess24: () => import("./guess24/view").then((m) => m.guess24Engine),
  categorization: () => import("./categorization/view").then((m) => m.categorizationEngine),
  guesscount: () => import("./guesscount/view").then((m) => m.guesscountEngine),
  frieze: () => import("./frieze/view").then((m) => m.friezeEngine),
  mosaic: () => import("./mosaic/view").then((m) => m.mosaicEngine),
  enumerate: () => import("./enumerate/view").then((m) => m.enumerateEngine),
  peg_solitaire: () => import("./peg_solitaire/view").then((m) => m.pegSolitaireEngine),
  superbrain: () => import("./superbrain/view").then((m) => m.superbrainEngine),
  lightsoff: () => import("./lightsoff/view").then((m) => m.lightsoffEngine),
  letter_in_word: () => import("./letter_in_word/view").then((m) => m.letterInWordEngine),
  missing_letter: () => import("./missing_letter/view").then((m) => m.missingLetterEngine),
  lang: () => import("./lang/view").then((m) => m.langEngine),
  hangman: () => import("./hangman/view").then((m) => m.hangmanEngine),
  roman_numerals: () => import("./roman_numerals/view").then((m) => m.romanNumeralsEngine),
  nine_men_morris: () => import("./nine_men_morris/view").then((m) => m.nineMenMorrisEngine),
  tens_complement: () => import("./tens_complement/view").then((m) => m.tensComplementEngine),
  tic_tac_toe: () => import("./tic_tac_toe/view").then((m) => m.ticTacToeEngine),
  click_on_letter: () => import("./click_on_letter/view").then((m) => m.clickOnLetterEngine),
  tangram: () => import("./tangram/view").then((m) => m.tangramEngine),
  grammar: () => import("./grammar/view").then((m) => m.grammarEngine),
  family: () => import("./family/view").then((m) => m.familyEngine),
  calendar: () => import("./calendar/view").then((m) => m.calendarEngine),
  graduated_line: () => import("./graduated_line/view").then((m) => m.graduatedLineEngine),
  checkers: () => import("./checkers/view").then((m) => m.checkersEngine),
  fifteen: () => import("./fifteen/view").then((m) => m.fifteenEngine),
  magic_hat: () => import("./magic_hat/view").then((m) => m.magicHatEngine),
  fractions: () => import("./fractions/view").then((m) => m.fractionsEngine),
  color_mix: () => import("./color_mix/view").then((m) => m.colorMixEngine),
  bargame: () => import("./bargame/view").then((m) => m.bargameEngine),
  align4: () => import("./align4/view").then((m) => m.align4Engine),
  hanoi: () => import("./hanoi/view").then((m) => m.hanoiEngine),
  scalesboard: () => import("./scalesboard/view").then((m) => m.scalesEngine),
  chess: () => import("./chess/view").then((m) => m.chessEngine),
  braille: () => import("./braille/view").then((m) => m.brailleEngine),
  explore: () => import("./explore/view").then((m) => m.exploreEngine),
  learn_digits: () => import("./learn_digits/view").then((m) => m.learnDigitsEngine),
};
