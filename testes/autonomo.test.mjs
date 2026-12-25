import assert from 'node:assert/strict'
import { chmodSync, mkdirSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { cenario, existsSync, git, gravar, join, ler, raiz } from './apoio.mjs'
import { denyRules, fillPrompt, maintenanceTargets, markDone, moveDelivered, promptValues, roadmap } from '../metodo/scripts/autonomo.mjs'

const bloco = (id, nome, depende = 'nada') => `### Feature ${id} - ${nome}\n\n- **Problema:** x\n- **Depende de:** ${depende}.\n\n`

test('fila, status e mudança do bloco para as concluídas, no arquivo inicial de verdade', () => {
  const texto = `${ler(raiz, 'inicio/docs/visao-do-produto.md').trimEnd()}\n\n${bloco('002', 'Pão & Café', '001')}`
  assert.deepEqual(roadmap(texto).map((f) => [f.id, f.slug, f.depends]), [['001', '001-base-do-projeto', []], ['002', '002-pao-cafe', ['001']]])
  const marcado = markDone(markDone(texto, '002', 'Pão & Café', ''), '001', 'Base do projeto', 'PR #1.')
  assert.ok(marcado.indexOf('| 001 |') < marcado.indexOf('| 002 |'))
  assert.ok(roadmap(marcado).done.has('001'))
  const r = moveDelivered(marcado, ler(raiz, 'inicio/docs/visao-concluidas.md'), '001')
  assert.doesNotMatch(r.text, /### Feature 001/)
  assert.match(r.text, /### Feature 002 - Pão & Café/)
  assert.match(r.doneText, /### Feature 001 - Base do projeto[\s\S]*Interface:\*\* sem tela\.\n$/)
  assert.doesNotMatch(r.doneText, /Feature 002/)
})

test('manutenção: só PR do modo, com problema, sem pausa e sem trabalho recente', () => {
  const pr = (number, extra) => ({ number, headRefName: `feat/00${number}-x`, body: '## Modo autônomo', labels: [], mergeable: 'CONFLICTING', statusCheckRollup: [], ...extra })
  const prs = [pr(1), pr(2, { labels: [{ name: 'pausado' }] }), pr(3, { body: 'manual' }), pr(4, { mergeable: 'MERGEABLE' }), pr(5, { mergeable: 'MERGEABLE', statusCheckRollup: [{ conclusion: 'FAILURE' }] })]
  assert.deepEqual(maintenanceTargets(prs).map((t) => t.number), [1, 5])
  assert.deepEqual(maintenanceTargets(prs, { lastCommitMs: () => Date.now() }), [])
})

test('travas: protege as branches e não impede trazer a integração', () => {
  const travas = JSON.parse(ler(raiz, 'metodo/travas.json'))
  const uma = denyRules(travas, { branch_principal: 'main', branch_integracao: 'main', travas_extras: ['Bash(aws *)'] })
  assert.ok(uma.includes('Bash(git push * main)') && uma.includes('Bash(aws *)'))
  assert.ok(!uma.some((r) => r.startsWith('Bash(git merge') && r.includes('main')))
  const duas = denyRules(travas, { branch_principal: 'main', branch_integracao: 'develop', travas_extras: [] })
  assert.ok(duas.includes('Bash(git push * develop)') && duas.includes('Bash(git merge *origin/main*)'))
})

test('os textos do método não pedem dado que o script não tem', () => {
  const config = { projeto: 'P', repositorio: 'a/b', branch_principal: 'main', branch_integracao: 'main', comandos: { teste_afetado: ['a', 'b'], teste_completo: 'c' } }
  const valores = { ...promptValues(config), ID: '1', NOME: 'n', SLUG: 's', DATA: 'd', RETOMADA: '', PR: '1', BRANCH: 'b', MOTIVO: 'm' }
  const textos = ['orquestrador.md', 'manutencao.md', ...readdirSync(join(raiz, 'metodo/agentes')).map((f) => `agentes/${f}`)]
  for (const f of textos) assert.doesNotMatch(fillPrompt(ler(raiz, 'metodo', f), valores), /\{\{/)
  assert.match(valores.COMANDOS, /`a` ou `b`/)
  assert.throws(() => fillPrompt('{{NADA}}', valores), /NADA/)
})

test('liga, entrega uma feature, marca como concluída e faz o relatório', { skip: process.platform === 'win32' }, async () => {
  const { a, projeto } = cenario()
  // Claude falso: confere o que recebe e faz o papel do orquestrador, com branch, push e resultado.
  gravar(`#!/usr/bin/env node
const { execSync } = require('node:child_process')
const fs = require('node:fs')
if (process.argv.includes('--version')) { console.log('falso'); process.exit(0) }
const prompt = fs.readFileSync(0, 'utf8')
const agentes = JSON.parse(fs.readFileSync('.agents/agentes.json'))
const travas = JSON.parse(fs.readFileSync('.agents/settings.json')).permissions.deny
if (!prompt.includes('Feature 001 (Base do projeto)') || Object.keys(agentes).length !== 4 || !agentes.dev.prompt.includes('npm test')) process.exit(3)
if (!travas.some((t) => t.startsWith('Edit(//') && t.endsWith('/metodo/**)'))) process.exit(4)
fs.writeFileSync('app.txt', 'feito')
execSync('git checkout -q -b feat/001-base-do-projeto && git add app.txt && git commit -qm feat && git push -q origin HEAD')
fs.writeFileSync('.agents/resultados/001.md', '# 001\\n\\n## Status\\n\\nentregue\\n\\n## PR\\n\\nhttps://github.com/fulano/padaria/pull/7\\n\\n## Decisões\\n\\n- opção A\\n\\n## Precisa do dono\\n\\n- escolher a cor\\n')
`, a.bin, 'claude')
  chmodSync(join(a.bin, 'claude'), 0o755)
  mkdirSync(join(projeto, '.agents'), { recursive: true })

  assert.match(a.rodar(projeto, 'metodo/scripts/autonomo.mjs', 'liga').saida, /teste_completo/, 'sem testes configurados, não liga')
  const config = JSON.parse(ler(projeto, 'metodo.config.json'))
  config.comandos.teste_completo = 'npm test'
  gravar(JSON.stringify(config), projeto, 'metodo.config.json')
  a.enviar(projeto, 'comandos')

  const r = a.rodar(projeto, 'metodo/scripts/autonomo.mjs', 'liga')
  assert.match(r.saida, /LIGADO/, r.saida)
  const estado = () => JSON.parse(ler(projeto, '.agents/modo.json'))
  for (let i = 0; i < 150 && !(existsSync(join(projeto, '.agents/relatorios'))); i += 1) await new Promise((ok) => setTimeout(ok, 200))
  await new Promise((ok) => setTimeout(ok, 300))
  assert.match(estado().fim, /Fila vazia/, ler(projeto, '.agents/modo.log'))
  const relatorio = ler(estado().relatorio)
  assert.match(relatorio, /## Precisa de você\n\n### 001\n\n- escolher a cor/)
  assert.match(relatorio, /\*\*001\*\*: entregue/)

  const remoto = a.remoto('fulano/padaria')
  const visao = git(remoto, 'show', 'feat/001-base-do-projeto:docs/visao-do-produto.md')
  assert.match(visao, /\| 001 \| Base do projeto \| ✅ Concluída \| PR #7\. \|/)
  assert.doesNotMatch(visao, /### Feature 001/)
  assert.match(git(remoto, 'show', 'feat/001-base-do-projeto:docs/visao-concluidas.md'), /### Feature 001/)
  assert.equal(git(projeto, 'status', '--porcelain'), '', 'a cópia do dono não muda')
  assert.match(a.rodar(projeto, 'metodo/scripts/autonomo.mjs', 'status').saida, /DESLIGADO/)
})
