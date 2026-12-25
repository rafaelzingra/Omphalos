# Omphalos

O ponto de partida dos projetos: um método de trabalho com agentes de IA, da ideia ao merge, que vai igual para todos eles e melhora em um lugar só.

## Começar um projeto

1. Clique em **Use this template** e crie o repositório novo.
2. Abra-o no Claude Code e diga: **"Leia o CLAUDE.md e vamos começar"**.
3. O agente faz algumas perguntas (objetivo, quem usa, tecnologia, custo), monta os documentos e abre o primeiro PR.

Em um projeto que já existe, diga ao agente dele: "Adote o método do repositório `rafaelzingra/omphalos`, seguindo o `metodo/guia-de-inicio.md` de lá". Nenhum arquivo existente é sobrescrito.

O botão só aparece depois de marcar, uma vez, **Settings > General > Template repository**.

## O que tem aqui

| Pasta | O que é | Vai para o projeto |
|---|---|---|
| [`metodo/`](metodo/README.md) | Fluxo, papéis, revisão, testes e modo autônomo | Sempre igual, atualizada por PR |
| `inicio/` | Visão do produto, arquitetura, regras de tela, configuração | Uma vez; depois é do projeto |
| `kits/` | Pontos de partida por tecnologia | Uma vez, se escolhido |
| `projetos.json` | Projetos que recebem as atualizações | Não |
| `scripts/`, `testes/` | O que faz o modelo funcionar | Não |

## Como as melhorias circulam

1. Um agente percebe, em qualquer projeto, que uma regra precisa mudar e abre um PR **aqui**.
2. Você faz o merge.
3. Cada projeto do `projetos.json` com a chave ligada recebe um PR que troca só a pasta `metodo/`.

Para desligar em um projeto, use `"atualizar_metodo": "não"` no `metodo.config.json` dele. Detalhes em [`metodo/atualizacao.md`](metodo/atualizacao.md).

### Ligar a circulação (uma vez)

O modelo precisa de uma chave para abrir PR nos outros repositórios:

1. No GitHub, em [Fine-grained tokens](https://github.com/settings/personal-access-tokens/new), crie uma chave com acesso **só aos repositórios dos projetos** e as permissões **Contents: Read and write** e **Pull requests: Read and write**.
2. Aqui, em **Settings > Secrets and variables > Actions**, salve-a como `METODO_TOKEN`.

A cada projeto novo, inclua o repositório na chave e no `projetos.json`. Quando a chave vencer, o workflow "Atualizar os projetos" falha e basta trocá-la.

Sem GitHub Actions disponível (repositório privado com a cota do mês esgotada, por exemplo), atualize a cópia local e rode `node scripts/distribuir.mjs` no computador. Ele usa o login do `gh` e dispensa a chave.

## Privacidade

Nada pessoal ou de um projeto específico entra aqui: a verificação do PR recusa e-mails e segredos, e o comando que propõe mudanças recusa textos com o nome do projeto, do dono ou do repositório de origem.
