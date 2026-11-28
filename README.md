# GCompris Online

Uma versão web do [GCompris](https://gcompris.net), o conjunto de atividades educativas para crianças de 2 a 10 anos do KDE. Roda direto no navegador, em computador, tablet ou celular, sem instalar nada.

Este é um **port**, não um fork. A lógica de cada atividade é reescrita em TypeScript a partir do QML/JS original. Os níveis, as imagens, os sons e as traduções são importados direto do repositório oficial ([KDE/gcompris](https://invent.kde.org/education/gcompris)) por um script.

## Estado atual

| Atividade original | Status |
|---|---|
| `algebra_plus`: Adição de números | ✅ 13 níveis |
| `algebra_minus`: Subtração de números | ✅ 13 níveis |
| `algebra_by`: Multiplicação de números | ✅ 11 níveis |
| `algebra_div`: Divisão de números | ✅ 11 níveis |
| outras ~200 atividades | a portar |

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
    score.ts              Score.qml
    dialog.ts             DialogHelp.qml e configurações
    i18n.ts               traduções (.po do GCompris → JSON)
    core.ts               core.js (níveis, shuffle)
    types.ts              contratos entre núcleo e atividades
  activities/
    index.ts              registro de engines (carregadas sob demanda)
    algebra/              port de algebra_by/algebra.js + Algebra.qml
      engine.ts           lógica pura, sem DOM
      engine.test.ts      testes
      view.ts             interface
public/gcompris/          GERADO pelo importador, não editar à mão
  activities.json         metadados de todas as atividades portadas
  ui-strings.json         textos do núcleo em todos os idiomas
  activities/<id>/levels  níveis (Data.qml → JSON)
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
2. Adicione a atividade em `tools/import-manifest.json`, com o `id` (nome da pasta em `src/activities/`), o `engine` e os assets extras que ela usa.
3. Rode `npm run import -- ../gcompris`. Isso gera os metadados, os níveis e as traduções.
4. Crie `src/activities/<engine>/` com:
   - `engine.ts`: port do `.js` original, sem DOM, com testes
   - `view.ts`: exporta um `Engine` (veja `src/core/types.ts`) e monta a tela a partir do `.qml`
5. Registre a engine em `src/activities/index.ts`.

Atividades que compartilham código no original compartilham a engine aqui. É o caso das quatro de álgebra, que usam `algebra_by/algebra.js` lá e `algebra` aqui.

## Licença

O código é **GPL-3.0-or-later**, a mesma licença do GCompris. Os assets importados mantêm a licença de origem:

- Imagens: CC-BY-SA-4.0, © Timothée Giet e colaboradores do GCompris
- Sons `completetask.wav` e `crash.wav`: CC0-1.0
- Fonte Andika: SIL OFL-1.1

Os textos das licenças estão em `LICENSES/`. Os detalhes por arquivo estão no `REUSE.toml` do projeto original.

GCompris é © Bruno Coudoin, Timothée Giet e a comunidade KDE. Este projeto não é afiliado ao KDE.
