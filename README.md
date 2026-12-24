# Bingo Recreativo

Sistema de bingo para eventos sem fins lucrativos (festas de família, escolas, igrejas, confraternizações).
Funciona com globo físico (o sistema só registra e exibe as bolas) ou com globo virtual (o sistema sorteia).
Feito só com HTML, CSS e JavaScript puro, sem backend e sem cadastro: os dados ficam no próprio navegador.

## Funcionalidades

- **Cadastro do bingo:** nome, premiação, imagem da premiação (opcional), tipo de sorteio, regra de vitória e
  quantidade de cartelas (opcional). Pode ser editado enquanto o bingo não começar.
- **Dois tipos de sorteio:**
  - *Manual — Globo físico:* o organizador digita o número retirado do globo e tecla Enter. O sistema recusa
    números fora de 1 a 75, valores que não são inteiros e bolas repetidas. Se digitar errado, dá para
    desfazer a última bola (com confirmação), uma de cada vez. Bolas que já valeram para um ganhador
    registrado não podem ser desfeitas.
  - *Automático — Globo virtual:* o botão "Sortear bola" faz uma animação de cerca de 3 segundos e revela uma
    bola que ainda não saiu.
- **Regras de vitória:** linha horizontal, linha vertical, linha diagonal, qualquer linha ou cartela cheia.
- **Tela do sorteio para TV e projetor:**
  - bola atual em destaque e as anteriores em tamanho menor;
  - painel das 75 bolas, letras B-I-N-G-O identificadas automaticamente e botão de tela cheia.
- **Apuração:**
  - "Conferir bingo" suspende os sorteios e muda a tela para o modo de conferência.
  - "Confirmar ganhador" leva à tela do ganhador. Lá se registra um ou mais nomes, quando mais de uma
    cartela bate na mesma bola. A tela também mostra o critério de desempate, que é só informativo.
  - Depois de registrar, quem opera escolhe: **continuar o bingo** para os próximos prêmios, com as bolas já
    sorteadas, ou **encerrar o bingo**.
  - "Falso positivo" devolve o bingo ao sorteio.
- **Vários ganhadores:** vale para todas as regras, inclusive cartela cheia. Cada ganhador fica registrado
  com a bola em que ganhou, e o resultado lista todos.
- **Métricas, durante e depois:**
  - bolas sorteadas e restantes, progresso, duração, ordem dos sorteios e distribuição por letra;
  - chance estimada de já haver bingo, quando a quantidade de cartelas é informada.
- **Meus bingos:**
  - mostra todos os bingos com o estado de cada um: Não iniciado, Em andamento, Em apuração ou Finalizado;
  - permite iniciar, retomar ou ver o resultado;
  - um bingo finalizado fica disponível só para consulta.
- **Salvamento automático:**
  - recarregar a página ou fechar o navegador não perde nada;
  - um bingo em andamento ou em apuração continua de onde parou.

## Capturas de tela

| Sorteio na TV | Apuração |
| --- | --- |
| ![Tela do sorteio](docs/capturas/sorteio.png) | ![Tela de apuração](docs/capturas/apuracao.png) |

| Menu | Cadastro | Resultado |
| --- | --- | --- |
| ![Menu principal](docs/capturas/menu.png) | ![Cadastro do bingo](docs/capturas/cadastro.png) | ![Resultado de um bingo finalizado](docs/capturas/resultado.png) |

<img src="docs/capturas/celular.png" alt="Tela do sorteio no celular" width="260">

## Como usar

O sistema precisa ser aberto por um servidor web. Abrir o `index.html` direto do disco (`file://`) não
funciona, porque o navegador bloqueia os módulos JavaScript nesse modo.

Qualquer servidor de arquivos estáticos serve. Na pasta do projeto, escolha um:

```bash
python3 -m http.server 8000   # depois abra http://localhost:8000
npx serve .                   # requer Node.js
```

Também funciona com a extensão Live Server do VS Code ou publicando a pasta no GitHub Pages
(ou em outra hospedagem estática).

### Fluxo de um bingo

1. **Criar bingo** e preencher o cadastro. Ao salvar, é possível iniciar na hora ou voltar ao menu.
2. **Iniciar bingo.** A partir daqui o cadastro não pode mais ser alterado.
3. **Sortear:** digite os números (manual) ou use "Sortear bola" (automático).
4. Quando alguém gritar bingo, clique em **Conferir bingo** e confira a cartela com o painel das 75 bolas.
5. **Confirmar ganhador** e informar o nome (ou os nomes, se mais de uma cartela bateu), ou **Falso positivo**
   para continuar o sorteio.
6. Na tela do ganhador, **Registrar e continuar o bingo** se ainda houver prêmios, ou **Registrar e encerrar o
   bingo** quando acabarem.

### Dicas para TV e projetor

- Use o botão **Tela cheia** (ou F11). A tela do sorteio cabe sem rolagem, inclusive durante a apuração,
  em 1920×1080, 1366×768, 1280×720 e 1024×768.
- Nomes de bingo muito longos (mais de uns 40 caracteres) quebram em duas linhas. Em telas com 768 px de
  altura ou menos, isso pode exigir um pouco de rolagem.
- Em telas menores, o zoom do navegador (Ctrl −) ajuda a mostrar tudo de uma vez.
- O computador que faz o sorteio deve ser o mesmo que guarda os dados: eles ficam no navegador em que o
  bingo foi criado.

## Dados e privacidade

- Tudo fica no `localStorage` do navegador, na chave `bingo-recreativo`. Nada é enviado para servidores.
- Os dados são do navegador e do dispositivo: outro computador, outro navegador ou uma janela anônima não
  veem os mesmos bingos.
- Limpar os dados de navegação apaga os bingos.
- Se os dados salvos estiverem corrompidos, a aplicação avisa e oferece recomeçar com a lista vazia.
  Antes disso, ela guarda uma cópia na chave `bingo-recreativo:backup:<data e hora>`.

## Chance estimada de já haver bingo

Quando a quantidade de cartelas é informada, as métricas mostram a chance de **pelo menos uma** das cartelas
cumprir a regra com as bolas sorteadas até o momento. As cartelas de quem já ganhou saem da conta. É uma
estimativa e não confirma que existe um ganhador.

**Premissas**

- Cada cartela segue a estrutura tradicional 5×5:
  - B com 5 números de 1 a 15, I de 16 a 30, G de 46 a 60 e O de 61 a 75;
  - N com 4 números de 31 a 45 e o espaço livre no centro, sempre marcado.
- As cartelas são geradas ao acaso e são independentes entre si. Cartelas reais impressas em série podem
  fugir desse modelo.

**Cálculo** (exato para esse modelo, sem simulação)

- Numa coluna em que já saíram *k* das 15 bolas, a chance de *m* casas específicas estarem sorteadas é
  *k/15 · (k−1)/14 · …* (*m* fatores). Como cada coluna usa uma faixa própria de números, as chances das
  colunas se multiplicam.
- A chance de uma cartela completar ao menos um padrão da regra vem da inclusão–exclusão sobre os padrões.
  São no máximo 12 linhas (4.095 combinações), um cálculo instantâneo.
- Com *n* cartelas, a chance de ao menos uma vencer é *1 − (1 − p)ⁿ*.

Os testes conferem o cálculo com fórmulas fechadas e com uma simulação de Monte Carlo independente.

## Desenvolvimento

Não há dependências nem etapa de build. Para rodar os testes de unidade (Node.js 20 ou mais recente):

```bash
npm test
```

### Estrutura

```text
index.html            página única, com os templates de cada tela
css/
  base.css            tokens de design (cores, espaços), reset, botões, formulários e avisos
  components.css      bolas, painel das 75 bolas, métricas, distribuição e ordem dos sorteios
  views.css           layout de cada tela, incluindo sorteio e apuração
js/
  main.js             rotas e montagem das telas
  router.js           roteador por hash: #/, #/criar, #/bingos, #/bingos/<id>, …/editar, …/ganhador
  storage.js          leitura e gravação no localStorage, com tratamento de erros
  domain/             regras do jogo, sem DOM: bolas, cartela, ciclo de vida do bingo e probabilidade
  ui/                 componentes de interface, formatação, textos e avisos
  views/              uma tela por arquivo
tests/                testes de unidade (node --test)
docs/capturas/        capturas de tela usadas neste README
```

Decisões que vale conhecer antes de mexer:

- As regras ficam em funções puras em `js/domain/`: cada mudança de estado devolve um novo objeto e
  transições inválidas lançam `BingoRuleError`. As telas só chamam essas funções e salvam o resultado.
- Conteúdo digitado pelo usuário entra na página só por `textContent`, nunca por `innerHTML`.
- Duas abas abertas no mesmo bingo se mantêm sincronizadas pelo evento `storage` do navegador.
