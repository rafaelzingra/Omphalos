# Omphalos

Repositório modelo do método de trabalho. Antes de qualquer coisa, veja onde você está (`git remote get-url origin`):

- **Repo novo, criado a partir do modelo** (o endereço não termina em `omphalos`): o projeto ainda não foi iniciado. Siga `metodo/guia-de-inicio.md` com o dono. O script de início troca este arquivo pelo do projeto.
- **O próprio modelo:** você está mudando o método de todos os projetos. Siga as regras abaixo.

## Ao mudar o modelo

- `metodo/` vai igual para todos os projetos. Nada nela pode citar um projeto, uma pessoa, uma tecnologia obrigatória ou um dado privado. Os textos usam as chaves `{{...}}` ou apontam para o `metodo.config.json`.
- Mudou `metodo/`? Suba `metodo/VERSAO` e descreva no topo de `metodo/MUDANCAS.md`. Se o projeto precisar fazer algo, inclua a linha `Ação no projeto:`.
- `inicio/` são os arquivos que cada projeto recebe uma vez e passa a ser dono. Mudança ali não chega aos projetos existentes.
- `kits/` são pontos de partida por tecnologia, usados só no início.
- Antes do PR: `node scripts/verificar.mjs origin/main` e `node --test "testes/*.test.mjs"`.
- O merge na `main` abre PR nos projetos do `projetos.json`. Não faça merge sem o dono.
