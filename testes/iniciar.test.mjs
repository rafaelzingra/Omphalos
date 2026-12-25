import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MODELO, ambiente, existsSync, git, gravar, join, ler } from './apoio.mjs'

const dados = ['--projeto', 'Padaria "Pão"', '--dono', 'Fulano', '--repositorio', 'fulano/padaria']

test('repo criado pelo template vira projeto, sem nada do modelo', () => {
  const a = ambiente()
  const dir = a.criar('fulano/padaria', a.copiarModelo)
  const r = a.rodar(dir, 'scripts/iniciar.mjs', ...dados)
  assert.equal(r.status, 0, r.saida)
  for (const sobra of ['inicio', 'kits', 'scripts', 'testes', 'projetos.json', '.github/workflows/distribuir.yml', '.github/workflows/verificar.yml']) assert.ok(!existsSync(join(dir, sobra)), sobra)
  const config = JSON.parse(ler(dir, 'metodo.config.json'))
  assert.deepEqual([config.projeto, config.modelo, config.atualizar_metodo, config.branch_integracao], ['Padaria "Pão"', MODELO, 'sim', 'main'])
  assert.match(ler(dir, 'CLAUDE.md'), /^# Padaria "Pão"/)
  assert.match(ler(dir, '.gitignore'), /^\.agents\/$/m)
  assert.throws(() => git(dir, 'grep', '-l', '--untracked', '{{PROJETO}}', '--', ':!metodo'))
})

test('projeto existente: não sobrescreve e avisa', () => {
  const a = ambiente()
  const modelo = a.criar(MODELO, a.copiarModelo)
  const dir = a.criar('fulano/padaria', (d) => {
    gravar('# Meu README\n', d, 'README.md')
    gravar('dist/\n', d, '.gitignore')
  })
  const r = a.rodar(modelo, 'scripts/iniciar.mjs', '--destino', dir, ...dados, '--kit', 'java-react-aws', '--integracao', 'develop')
  assert.equal(r.status, 0, r.saida)
  assert.equal(ler(dir, 'README.md'), '# Meu README\n')
  assert.match(r.saida, /README\.md/)
  assert.match(ler(dir, '.gitignore'), /dist\/[\s\S]*\.agents\//)
  const config = JSON.parse(ler(dir, 'metodo.config.json'))
  assert.equal(config.usa_docker, 'sim')
  assert.equal(config.branch_integracao, 'develop')
  assert.ok(config.comandos.teste_completo)
  assert.match(ler(dir, 'docs/arquitetura.md'), /Spring Boot/)
  assert.ok(existsSync(join(modelo, 'inicio')))
  assert.notEqual(a.rodar(modelo, 'scripts/iniciar.mjs', '--destino', dir, ...dados).status, 0, 'segunda vez é recusada')
})

test('recusa rodar no próprio modelo, sem apagar nada', () => {
  const a = ambiente()
  const modelo = a.criar(MODELO, a.copiarModelo)
  const r = a.rodar(modelo, 'scripts/iniciar.mjs', ...dados)
  assert.equal(r.status, 1)
  assert.ok(existsSync(join(modelo, 'inicio')))
})
