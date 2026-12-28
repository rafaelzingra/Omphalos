# 🪨 Omphalos

> De onde os projetos nascem, e a que continuam ligados.

**Omphalos** é um repositório modelo para construir software com agentes de IA. Ele traz um método pronto, da ideia ao merge: os agentes escrevem, revisam e implementam, e você decide o produto e aprova.

Cada projeto criado a partir daqui recebe o mesmo método. Quando uma regra melhora em um deles, a melhoria volta para cá e chega aos outros por pull request.

**Ir para:** [Começar um projeto](#-começar-um-projeto) · [Como funciona](#-como-funciona) · [Modo autônomo](#-modo-autônomo) · [Como as melhorias circulam](#-como-as-melhorias-circulam) · [O que tem aqui](#-o-que-tem-aqui)

## 🏛️ Por que esse nome

Na Grécia antiga, o *omphalos* era a pedra guardada em Delfos, no templo do oráculo mais famoso da época. Conta o mito que Zeus soltou duas águias, uma de cada ponta do mundo, e a pedra marcava o lugar onde elas se encontraram: o centro de tudo.

A palavra quer dizer **umbigo**, e é essa a ideia do repositório: o ponto de onde cada projeto nasce e ao qual continua ligado.

## 🚀 Começar um projeto

### Projeto novo

1. Clique em **Use this template**, no topo desta página, e crie o repositório.
2. Abra-o no Claude Code e diga:

   > Leia o CLAUDE.md e vamos começar

3. O agente pergunta o essencial (objetivo, quem usa, tecnologia, custo), monta os documentos e abre o primeiro PR.

### Projeto que já existe

Diga ao agente dele:

> Adote o método do repositório `rafaelzingra/omphalos`, seguindo o `metodo/guia-de-inicio.md` de lá

Nenhum arquivo existente é sobrescrito. O agente lista o que precisa ser conciliado à mão.

O passo a passo completo está no [guia de início](metodo/guia-de-inicio.md).

## 🧭 Como funciona

O código não vem primeiro. Antes dele, cada feature passa por documentos curtos, que tiram as dúvidas enquanto ainda é barato mudar de ideia.

```mermaid
flowchart LR
    V([Visão do<br/>produto]) --> S[Spec] --> G[Grill] --> P[Solutions<br/>Plan, Tasks] --> C[Código] --> R[Revisão<br/>e PR] --> M([Merge])
```

| Etapa | Pergunta que responde |
|---|---|
| **Spec** | O que a pessoa vai conseguir fazer? |
| **Grill** | O que ainda está ambíguo ou arriscado? O dono responde aqui. |
| **Solutions, Plan e Tasks** | Como construir, em que ordem e em quais tarefas? |
| **Código** | Funciona, com testes? |
| **Revisão e PR** | Entrega o que a spec prometeu? |

Uma correção de defeito ou um ajuste de documentação não passa por tudo isso: vai direto para uma branch e um PR. Veja o [fluxo completo](metodo/fluxo.md).

### Princípios

- **Pragmatismo vence cerimônia.** Uma etapa que não muda o resultado não existe.
- **A menor solução que atende ao pedido.** Reutilizar, depois adaptar, só então criar.
- **Quem fez não aprova.** Um agente escreve, outro revisa, e a branch principal só recebe o que você aprovar.

## 🤖 Modo autônomo

É opcional e vem desligado. Diga **"liga o modo autônomo"** no Claude Code, e quatro agentes pegam a próxima feature do roadmap e a levam até o PR:

| Agente | O que faz |
|---|---|
| **PM** | Escreve os documentos da feature |
| **Arquiteto** | Revisa os documentos |
| **Dev** | Implementa e testa |
| **Revisor** | Revisa o código e as telas |

Eles trabalham em uma cópia separada do projeto e têm travas para não fazer merge. Se você quiser, o PR pronto e com CI verde entra sozinho na branch de integração, e o modo segue pela fila até acabar ou precisar de você. Ao desligar, você recebe um relatório que começa pelo que precisa de você. Requisitos e limites estão em [modo autônomo](metodo/modo-autonomo.md).

## 🔄 Como as melhorias circulam

```mermaid
flowchart LR
    A[Um projeto<br/>percebe a melhoria] -->|PR| O([Omphalos])
    O -->|você faz o merge| D{{Distribuição<br/>automática}}
    D -->|PR| P1[Projeto A]
    D -->|PR| P2[Projeto B]
    D -->|PR| P3[Projeto C]
```

O PR que chega a cada projeto troca só a pasta `metodo/`. Código, documentos e configuração do projeto ficam como estão.

Recebem as atualizações os projetos listados em [`projetos.json`](projetos.json). Para desligar em um deles, use `"atualizar_metodo": "não"` no `metodo.config.json` do projeto. Detalhes em [atualização do método](metodo/atualizacao.md).

<details>
<summary><b>🔑 Ligar a circulação (uma vez)</b></summary>

<br/>

O modelo precisa de uma chave para abrir PR nos outros repositórios:

1. No GitHub, em [Fine-grained tokens](https://github.com/settings/personal-access-tokens/new), crie uma chave com acesso **só aos repositórios dos projetos** e as permissões **Contents: Read and write** e **Pull requests: Read and write**.
2. Neste repositório, em **Settings > Secrets and variables > Actions**, salve-a como `METODO_TOKEN`.

**A cada projeto novo:** inclua o repositório na chave e no `projetos.json`.

**Quando a chave vencer:** o workflow "Atualizar os projetos" falha. Crie outra e troque o valor do `METODO_TOKEN`.

**Sem GitHub Actions disponível** (repositório privado com a cota do mês esgotada, por exemplo): atualize a cópia local e rode `node scripts/distribuir.mjs` no computador. Ele usa o login do `gh` e dispensa a chave.

</details>

## 📦 O que tem aqui

| Pasta | O que é | Vai para o projeto? |
|---|---|---|
| [`metodo/`](metodo/README.md) | Fluxo, papéis, revisão, testes e modo autônomo | Sempre igual, atualizada por PR |
| [`inicio/`](inicio) | Visão do produto, arquitetura, regras de tela e configuração | Uma vez; depois é do projeto |
| [`kits/`](kits) | Pontos de partida por tecnologia, como [Java, React e AWS](kits/java-react-aws/README.md) | Uma vez, se escolhido |
| [`projetos.json`](projetos.json) | Projetos que recebem as atualizações | Não |
| [`scripts/`](scripts) e [`testes/`](testes) | O que faz o modelo funcionar | Não |

O método não exige nenhuma tecnologia. O que mudou em cada versão está em [mudanças](metodo/MUDANCAS.md).

## 🛠️ Mudar o modelo

Uma mudança em `metodo/` vale para todos os projetos. Por isso ela sobe o número em `metodo/VERSAO` e entra no topo de `metodo/MUDANCAS.md`. Antes do PR, com o Node instalado:

```bash
node scripts/verificar.mjs origin/main
node --test "testes/*.test.mjs"
```

**Privacidade:** nada pessoal ou de um projeto específico entra aqui. A verificação do PR recusa e-mails e segredos, e o comando que propõe mudanças recusa textos com o nome do projeto, do dono ou do repositório de origem.
