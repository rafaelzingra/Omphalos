import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cenario, comGhFalso, git, gravar, ler, novaVersao } from './apoio.mjs'
import { proxima, vazamentos } from '../metodo/scripts/propor.mjs'
import { comparar } from '../metodo/scripts/comum.mjs'

const BRANCH = 'metodo/atualizacao'

test('merge no modelo abre PR no projeto, trocando só metodo/', comGhFalso, () => {
  const { a, modelo, projeto } = cenario()
  gravar('código\n', projeto, 'src/app.txt')
  a.enviar(projeto, 'código')
  assert.match(a.rodar(modelo, 'scripts/distribuir.mjs').saida, /já está na 1\./)
  novaVersao(a, modelo, '9.0.0', 'Regra A.')
  const r = a.rodar(modelo, 'scripts/distribuir.mjs')
  assert.equal(r.status, 0, r.saida)
  const [pr] = a.prs()
  assert.deepEqual([pr.repo, pr.base, pr.head], ['fulano/padaria', 'main', BRANCH])
  assert.match(pr.body, /Regra A\./)
  assert.doesNotMatch(pr.body, /Primeira versão/)
  const remoto = a.remoto('fulano/padaria')
  assert.ok(git(remoto, 'diff', '--name-only', 'main', BRANCH).split('\n').every((f) => f.startsWith('metodo/')))
  assert.equal(git(remoto, 'rev-parse', `${BRANCH}:metodo`), git(modelo, 'rev-parse', 'HEAD:metodo'))
  assert.equal(git(remoto, 'log', '-1', '--format=%s', 'main'), 'código', 'a main do projeto não muda')

  // Versão mais nova entra no mesmo PR, com as duas entradas.
  novaVersao(a, modelo, '9.1.0', 'Regra B.')
  a.rodar(modelo, 'scripts/distribuir.mjs')
  assert.equal(a.prs().length, 1)
  assert.match(a.prs()[0].title, /9\.1\.0/)
  assert.match(a.prs()[0].body, /Regra B\.[\s\S]*Regra A\./)

  // Fechado sem merge: não insiste na mesma versão, volta na seguinte.
  a.mudarPrs((p) => ({ ...p, state: 'closed' }))
  assert.match(a.rodar(modelo, 'scripts/distribuir.mjs').saida, /não insisti/)
  novaVersao(a, modelo, '9.2.0')
  a.rodar(modelo, 'scripts/distribuir.mjs')
  assert.equal(a.prs().length, 2)
})

test('chave desligada não recebe nada, mas atualiza à mão', comGhFalso, () => {
  const { a, modelo, projeto } = cenario({ atualizar: 'não' })
  novaVersao(a, modelo, '9.0.0')
  assert.match(a.rodar(modelo, 'scripts/distribuir.mjs').saida, /desligada/)
  assert.equal(a.prs().length, 0)
  assert.match(a.rodar(projeto, 'metodo/scripts/atualizar.mjs', '--conferir').saida, /→ 9\.0\.0/)
  assert.equal(a.prs().length, 0)
  assert.match(a.rodar(projeto, 'metodo/scripts/atualizar.mjs').saida, /PR de atualização/)
  assert.equal(a.prs().length, 1)
  assert.equal(git(projeto, 'status', '--porcelain'), '')
})

test('método alterado no projeto não é apagado', () => {
  const { a, modelo, projeto } = cenario()
  gravar('mexido\n', projeto, 'metodo/fluxo.md')
  a.enviar(projeto, 'mexe no método')
  novaVersao(a, modelo, '9.0.0')
  assert.match(a.rodar(modelo, 'scripts/distribuir.mjs').saida, /foi alterada/)
  assert.equal(a.prs().length, 0)
})

test('projeto com problema não impede os outros, e a falha aparece', comGhFalso, () => {
  const { a, modelo } = cenario()
  gravar('["fulano/sumiu", "fulano/padaria"]\n', modelo, 'projetos.json')
  novaVersao(a, modelo, '9.0.0')
  const r = a.rodar(modelo, 'scripts/distribuir.mjs')
  assert.equal(r.status, 1)
  assert.match(r.saida, /sumiu: ❌/)
  assert.equal(a.prs().length, 1)
})

test('sem projetos termina bem; com projetos e sem chave, falha com explicação', () => {
  const { a, modelo } = cenario()
  delete a.env.GH_TOKEN
  a.env.GITHUB_ACTIONS = 'true'
  const sem = a.rodar(modelo, 'scripts/distribuir.mjs')
  assert.equal(sem.status, 1)
  assert.match(sem.saida, /METODO_TOKEN/)
  gravar('[]\n', modelo, 'projetos.json')
  assert.equal(a.rodar(modelo, 'scripts/distribuir.mjs').status, 0)
})

test('proposta do projeto vira PR no modelo e, depois do merge, volta como atualização', comGhFalso, () => {
  const { a, modelo, projeto } = cenario()
  gravar(`${ler(projeto, 'metodo/testes.md')}\nRegra aprendida.\n`, projeto, 'metodo/testes.md')
  const antes = ler(modelo, 'metodo/VERSAO').trim()
  const nova = proxima(antes, 'menor')
  const r = a.rodar(projeto, 'metodo/scripts/propor.mjs', 'Aprendemos uma regra de teste.', '--menor')
  assert.equal(r.status, 0, r.saida)
  const [pr] = a.prs()
  assert.equal(pr.base, 'main')
  git(modelo, 'fetch', '-q')
  git(modelo, 'merge', '-q', `origin/${pr.head}`)
  git(modelo, 'push', '-q', 'origin', 'HEAD')
  assert.equal(ler(modelo, 'metodo/VERSAO').trim(), nova)
  assert.match(ler(modelo, 'metodo/MUDANCAS.md'), new RegExp(`## ${nova}\\n\\nAprendemos[^#]*## ${antes}`))
  assert.equal(a.rodar(modelo, 'scripts/verificar.mjs', 'HEAD~1').status, 0)
  git(projeto, 'restore', 'metodo')
  a.rodar(modelo, 'scripts/distribuir.mjs')
  assert.match(git(a.remoto('fulano/padaria'), 'show', `${BRANCH}:metodo/testes.md`), /Regra aprendida/)
})

test('proposta com dado do projeto, sem mudança ou de versão velha é recusada', () => {
  const { a, modelo, projeto } = cenario()
  assert.match(a.rodar(projeto, 'metodo/scripts/propor.mjs', 'nada').saida, /não há o que propor/)
  gravar(`${ler(projeto, 'metodo/testes.md')}\nNa Padaria fazemos assim.\n`, projeto, 'metodo/testes.md')
  assert.match(a.rodar(projeto, 'metodo/scripts/propor.mjs', 'regra').saida, /cita dados deste projeto/)
  novaVersao(a, modelo, '9.0.0')
  assert.match(a.rodar(projeto, 'metodo/scripts/propor.mjs', 'regra').saida, /Atualize o projeto antes/)
  assert.equal(a.prs().length, 0)
})

test('verificação do modelo exige versão nova e recusa e-mail', () => {
  const { a, modelo } = cenario()
  assert.equal(a.rodar(modelo, 'scripts/verificar.mjs', 'HEAD~1').status, 0)
  gravar('mudou\n', modelo, 'metodo/novo.md')
  gravar(['fulano', 'empresa.com.br'].join('@'), modelo, 'inicio/x.md')
  a.enviar(modelo, 'sem versão')
  const r = a.rodar(modelo, 'scripts/verificar.mjs', 'HEAD~1')
  assert.equal(r.status, 1)
  assert.match(r.saida, /a versão continua/)
  assert.match(r.saida, /inicio\/x\.md: e-mail/)
})

test('funções puras', () => {
  assert.equal(comparar('1.10.0', '1.9.9'), 1)
  assert.equal(proxima('1.2.3', 'correcao'), '1.2.4')
  assert.equal(proxima('1.2.3', 'maior'), '2.0.0')
  const config = { projeto: 'Ana', dono: 'Zé', repositorio: 'x/loja' }
  assert.equal(vazamentos('+banana e lojas\n-Ana\n Ana', config).length, 0)
  assert.equal(vazamentos('+a Ana pediu\n+a loja', config).length, 2)
})
