import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { cenario, existsSync, git, gravar, join, ler, raiz } from './apoio.mjs'
import { addOwnerItem, branchesToDelete, denyRules, fillPrompt, maintenanceTargets, markDone, mergeEnabled, mergeStep, moveDelivered, parallelFeatures, promptValues, resultHold, roadmap, singleFile, slotPorts } from '../metodo/scripts/autonomo.mjs'

const bloco = (id, nome, depende = 'nada') => `### Feature ${id} - ${nome}\n\n- **Problema:** x\n- **Depende de:** ${depende}.\n\n`

const ghFalso = (a, remoto) => {
  // GitHub falso: o PR é a branch do remoto, e o merge avança a develop de verdade.
  gravar(`#!/usr/bin/env node
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const git = (...x) => execFileSync('git', ['-C', ${JSON.stringify(remoto)}, ...x], { encoding: 'utf8' }).trim()
const [, acao, alvo] = process.argv.slice(2)
if (acao === 'list' && process.argv.includes('merged')) {
  // Já mergeadas: as feat/* contidas na develop e, sempre, uma branch de fora do modo.
  const refs = git('for-each-ref', '--format=%(refname:short) %(objectname)', '--merged', 'develop', 'refs/heads/feat', 'refs/heads/claude').split('\\n').filter(Boolean)
  console.log(JSON.stringify(refs.map((r) => ({ headRefName: r.split(' ')[0], headRefOid: r.split(' ')[1] }))))
} else if (acao === 'list') console.log(process.argv.includes('--jq') ? '' : '[]')
else if (acao === 'view') {
  const sha = git('rev-parse', alvo)
  const mergeado = git('merge-base', 'develop', alvo) === sha
  // Na primeira consulta de cada PR, o GitHub ainda mostra o commit anterior ao push.
  const visto = ${JSON.stringify(join(a.base, 'visto-'))} + alvo.match(/\\d+/)[0]
  const atrasado = !fs.existsSync(visto)
  fs.writeFileSync(visto, '')
  console.log(JSON.stringify({ number: Number(alvo.match(/\\d+/)[0]), state: mergeado ? 'MERGED' : 'OPEN', isDraft: false, baseRefName: 'develop', headRefOid: atrasado ? git('rev-parse', alvo + '~1') : sha, labels: [], mergeable: 'MERGEABLE', statusCheckRollup: [{ status: 'COMPLETED', conclusion: 'SUCCESS' }] }))
} else if (acao === 'merge') {
  fs.appendFileSync(${JSON.stringify(join(a.base, 'merges.txt'))}, alvo + '\\n')
  git('update-ref', 'refs/heads/develop', process.argv[process.argv.indexOf('--match-head-commit') + 1])
} else process.exit(1)
`, a.bin, 'gh')
}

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

test('limpeza: só apaga branch do modo, já mergeada, sem PR aberto e sem commit novo', () => {
  const merged = ['feat/001-a', 'feat/002-b', 'feat/003-c', 'feat/004-d', 'claude/x', 'develop'].map((headRefName) => ({ headRefName, headRefOid: 'a' }))
  const remoto = new Map([['001-a', 'a'], ['002-b', 'a'], ['003-c', 'novo']].map(([b, sha]) => [`refs/heads/feat/${b}`, sha]).concat([['refs/heads/claude/x', 'a'], ['refs/heads/develop', 'a']]))
  assert.deepEqual(branchesToDelete(merged, remoto, new Set(['feat/002-b'])), [{ branch: 'feat/001-a', sha: 'a' }])
  assert.deepEqual(branchesToDelete(merged, remoto, null), [], 'sem o gh, não apaga')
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
  const valores = { ...promptValues(config), ID: '1', NOME: 'n', SLUG: 's', DATA: 'd', RETOMADA: '', PARALELO: '', PR: '1', BRANCH: 'b', MOTIVO: 'm' }
  const textos = ['orquestrador.md', 'manutencao.md', ...readdirSync(join(raiz, 'metodo/agentes')).map((f) => `agentes/${f}`)]
  for (const f of textos) assert.doesNotMatch(fillPrompt(ler(raiz, 'metodo', f), valores), /\{\{/)
  assert.match(valores.COMANDOS, /`a` ou `b`/)
  assert.match(valores.TESTE_DOCKER, /não usa Docker/)
  assert.match(promptValues({ ...config, usa_docker: 'sim' }).TESTE_DOCKER, /docker compose -p autonomo-teste up/)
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

test('merge na integração: só com a chave ligada e integração separada', () => {
  assert.equal(mergeEnabled({ merge_na_integracao: 'não', branch_principal: 'main', branch_integracao: 'main' }), false)
  assert.equal(mergeEnabled({ merge_na_integracao: 'sim', branch_principal: 'main', branch_integracao: 'develop' }), true)
  assert.throws(() => mergeEnabled({ merge_na_integracao: 'sim', branch_principal: 'main', branch_integracao: 'main' }), /separada/)
  assert.equal(resultHold({ status: 'entregue. Tudo certo', 'precisa do dono': '- Nenhuma.' }), null)
  const depois = '\n## Para depois\n\n- x\n'
  assert.equal(addOwnerItem(`## Precisa do dono\n\n- Nenhuma.\n${depois}`, '- y'), `## Precisa do dono\n\n- y\n${depois}`)
  assert.equal(addOwnerItem(`## Precisa do dono\n\n- z\n${depois}`, '- y'), `## Precisa do dono\n\n- y\n- z\n${depois}`)
  for (const r of [{ status: 'draft', 'precisa do dono': '- Nenhuma.' }, { status: 'entregue', 'precisa do dono': '- escolher a cor' }, { status: 'entregue' }]) assert.ok(resultHold(r))
})

test('merge na integração: só PR do modo, sem impedimento e com CI verde', () => {
  const check = (conclusion) => ({ status: conclusion ? 'COMPLETED' : 'IN_PROGRESS', conclusion })
  const passo = (extra) => mergeStep({ state: 'OPEN', isDraft: false, baseRefName: 'develop', headRefOid: 'a', labels: [], mergeable: 'MERGEABLE', statusCheckRollup: [check('SUCCESS'), check('SKIPPED')], ...extra }, { base: 'develop', sha: 'a' }).acao
  assert.equal(passo(), 'mergear')
  assert.equal(passo({ statusCheckRollup: [{ state: 'SUCCESS' }] }), 'mergear')
  for (const extra of [{ state: 'CLOSED' }, { isDraft: true }, { baseRefName: 'main' }, { headRefOid: 'b' }, { labels: [{ name: 'pausado' }] }, { mergeable: 'CONFLICTING' },
    { statusCheckRollup: [check('SUCCESS'), check('FAILURE')] }, { statusCheckRollup: [{ state: 'ERROR' }] }]) assert.equal(passo(extra), 'parar', JSON.stringify(extra))
  for (const extra of [{ mergeable: 'UNKNOWN' }, { statusCheckRollup: [check('SUCCESS'), check('')] }, { statusCheckRollup: [{ state: 'PENDING' }] }]) assert.equal(passo(extra), 'esperar', JSON.stringify(extra))
  for (const statusCheckRollup of [[], [check('SKIPPED')]]) assert.equal(passo({ statusCheckRollup }), 'esperar-pouco')
  const atrasado = (headRefOid) => mergeStep({ state: 'OPEN', baseRefName: 'develop', headRefOid }, { base: 'develop', sha: 'a', isOlder: (c) => c === 'anterior' }).acao
  assert.equal(atrasado('anterior'), 'esperar-pouco')
  assert.equal(atrasado('de-outra-pessoa'), 'parar')
})

test('com o merge ligado, segue pela fila e para no que depende do dono', { skip: process.platform === 'win32' }, async () => {
  const { a, projeto } = cenario({ extra: ['--integracao', 'develop'] })
  const remoto = a.remoto('fulano/padaria')
  gravar(`${ler(projeto, 'docs/visao-do-produto.md').trimEnd()}\n\n${bloco('002', 'Dois', '001')}${bloco('003', 'Tres', '002')}`, projeto, 'docs/visao-do-produto.md')
  const config = JSON.parse(ler(projeto, 'metodo.config.json'))
  assert.equal(config.merge_na_integracao, 'não', 'vem desligada')
  config.comandos.teste_completo = 'npm test'
  config.merge_na_integracao = 'sim'
  gravar(JSON.stringify(config), projeto, 'metodo.config.json')
  git(projeto, 'checkout', '-q', '-b', 'develop')
  a.enviar(projeto, 'fila')
  const principal = git(remoto, 'rev-parse', 'main')
  git(remoto, 'branch', 'claude/reaproveitada', 'main')

  // A 002 é entregue com uma decisão do dono pendente: não entra, e a 003 espera.
  gravar(`#!/usr/bin/env node
const { execSync } = require('node:child_process')
const fs = require('node:fs')
if (process.argv.includes('--version')) process.exit(0)
const [, slug, id] = fs.readFileSync(0, 'utf8').match(/pasta \`specs\\/((\\d{3})-[^/]+)/)
fs.writeFileSync('app-' + id + '.txt', 'feito')
fs.writeFileSync('.agents/pr-' + id + '.md', 'corpo')
execSync('git checkout -q -b feat/' + slug + ' && git add app-' + id + '.txt && git add -f .agents/pr-' + id + '.md && git commit -qm feat && git push -q origin HEAD')
// Um agente pôs no git um arquivo de trabalho do modo e mexeu nele depois.
fs.appendFileSync('.agents/pr-' + id + '.md', 'mudou')
fs.writeFileSync('.agents/resultados/' + id + '.md', '# ' + id + '\\n\\n## Status\\n\\nentregue\\n\\n## PR\\n\\nhttps://github.com/fulano/padaria/pull/' + Number(id) + '\\n\\n## Precisa do dono\\n\\n- ' + (id === '002' ? 'escolher a cor' : 'Nenhuma.') + '\\n\\n## Para depois\\n\\n- segredo de produção da ' + id + '\\n')
`, a.bin, 'claude')
  ghFalso(a, remoto)
  for (const nome of ['claude', 'gh']) chmodSync(join(a.bin, nome), 0o755)
  a.env.METODO_INTERVALO_MERGE_MS = '20'

  const r = a.rodar(projeto, 'metodo/scripts/autonomo.mjs', 'liga')
  assert.match(r.saida, /entra sozinho na develop/, r.saida)
  for (let i = 0; i < 150 && !existsSync(join(projeto, '.agents/relatorios')); i += 1) await new Promise((ok) => setTimeout(ok, 200))
  await new Promise((ok) => setTimeout(ok, 300))
  const estado = JSON.parse(ler(projeto, '.agents/modo.json'))
  const registro = ler(projeto, '.agents/modo.log')
  assert.deepEqual(estado.tentadas, ['001', '002'], registro)
  assert.equal(ler(a.base, 'merges.txt'), '1\n', 'só a 001 foi mergeada')
  assert.deepEqual(estado.puladas, [{ id: '003', motivo: 'aguarda merge de 002' }])
  const relatorio = ler(estado.relatorio)
  assert.match(relatorio, /\*\*001\*\*.*Mergeado na develop\./, 'item em "Para depois" não segura o merge')
  assert.match(relatorio, /## Para depois\n\n### 001\n\n- segredo de produção da 001/)
  assert.match(relatorio, /\*\*002\*\*.*Sem merge: há algo para você decidir/)
  assert.match(git(remoto, 'show', 'develop:docs/visao-do-produto.md'), /\| 001 \|.*✅/)
  assert.equal(git(remoto, 'for-each-ref', '--format=%(refname:short)', 'refs/heads/feat', 'refs/heads/claude'), 'claude/reaproveitada\nfeat/002-dois', 'apaga só a feature já mergeada')
  assert.equal(git(remoto, 'ls-tree', '-r', '--name-only', 'develop', '.agents'), '', 'arquivo de trabalho do modo não entra na integração')
  assert.equal(git(remoto, 'rev-parse', 'main'), principal, 'a principal não muda')
})

test('paralelo: quantidade, portas por vaga e uma entrega por vez', async () => {
  assert.equal(parallelFeatures({}), 1)
  assert.equal(parallelFeatures({ features_em_paralelo: 2 }), 2)
  for (const valor of [0, 5, 1.5, 'dois']) assert.throws(() => parallelFeatures({ features_em_paralelo: valor }), /de 1 a 4/)
  assert.deepEqual(slotPorts({ portas: { WEB: 5173 } }, 2), { WEB: '5373' })
  assert.deepEqual(slotPorts({}, 1), {})
  assert.throws(() => slotPorts({ portas: { WEB: '5173' } }, 1), /WEB/)
  const config = { projeto: 'P', repositorio: 'a/b', branch_principal: 'main', branch_integracao: 'main', usa_docker: 'sim', portas: { WEB: 5173 }, comandos: {} }
  assert.match(promptValues(config, { n: 2, docker: 'autonomo-teste-2' }).TESTE_DOCKER, /-p autonomo-teste-2 up[\s\S]*-p autonomo-teste-2 down -v[\s\S]*WEB=5373/)
  const naFila = singleFile()
  const ordem = []
  const passo = (nome, ms) => naFila(async () => {
    ordem.push(`+${nome}`)
    await new Promise((ok) => setTimeout(ok, ms))
    ordem.push(`-${nome}`)
    if (nome === 'a') throw new Error('falhou')
    return nome
  })
  const [a, b] = await Promise.allSettled([passo('a', 20), passo('b', 1)])
  assert.deepEqual([a.status, b.value, ordem], ['rejected', 'b', ['+a', '-a', '+b', '-b']])
})

test('paralelo: duas ao mesmo tempo, conflito resolvido antes do merge, e a que depende das duas por último', { skip: process.platform === 'win32' }, async () => {
  const { a, projeto } = cenario({ extra: ['--integracao', 'develop'] })
  const remoto = a.remoto('fulano/padaria')
  gravar(`${ler(projeto, 'docs/visao-do-produto.md').trimEnd()}\n\n${bloco('002', 'Dois', '001')}${bloco('003', 'Tres', '001')}${bloco('004', 'Quatro', '002, 003')}`, projeto, 'docs/visao-do-produto.md')
  const config = JSON.parse(ler(projeto, 'metodo.config.json'))
  Object.assign(config, { merge_na_integracao: 'sim', features_em_paralelo: 2, portas: { WEB: 5000 } })
  config.comandos.teste_completo = 'npm test'
  gravar(JSON.stringify(config), projeto, 'metodo.config.json')
  git(projeto, 'checkout', '-q', '-b', 'develop')
  a.enviar(projeto, 'fila')

  // A 002 e a 003 só terminam depois de verem que a outra começou, e as duas mudam o mesmo arquivo.
  gravar(`#!/usr/bin/env node
const { execSync } = require('node:child_process')
const fs = require('node:fs')
if (process.argv.includes('--version')) process.exit(0)
const base = ${JSON.stringify(a.base)}
const prompt = fs.readFileSync(0, 'utf8')
const reparo = prompt.match(/PR #(\\d+) \\(branch \`([^\`]+)\`\\)/)
if (reparo) {
  try { execSync('git merge --no-edit origin/develop', { stdio: 'ignore' }); process.exit(5) } catch {}
  fs.writeFileSync('comum.txt', 'as duas')
  execSync('git add comum.txt && git commit -qm conflito && git push -q origin HEAD')
  fs.appendFileSync(base + '/reparos.txt', reparo[1] + '\\n')
  fs.writeFileSync('.agents/resultados/manutencao-' + reparo[1] + '.md', '# PR\\n\\n## Status\\n\\nmergeável\\n\\n## Precisa do dono\\n\\n- Nenhuma.\\n')
  process.exit(0)
}
const [, slug, id] = prompt.match(/pasta \`specs\\/((\\d{3})-[^/]+)/)
fs.writeFileSync(base + '/inicio-' + id, process.env.WEB + ' ' + process.cwd())
const par = { '002': '003', '003': '002' }[id]
for (let i = 0; par && !fs.existsSync(base + '/inicio-' + par); i += 1) {
  if (i > 100) process.exit(6)
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
}
fs.writeFileSync('app-' + id + '.txt', 'feito')
if (par) fs.writeFileSync('comum.txt', id)
execSync('git checkout -q -b feat/' + slug + ' && git add *.txt && git commit -qm feat && git push -q origin HEAD')
fs.writeFileSync('.agents/resultados/' + id + '.md', '# ' + id + '\\n\\n## Status\\n\\nentregue\\n\\n## PR\\n\\nhttps://github.com/fulano/padaria/pull/' + Number(id) + '\\n\\n## Precisa do dono\\n\\n- Nenhuma.\\n')
`, a.bin, 'claude')
  ghFalso(a, remoto)
  for (const nome of ['claude', 'gh']) chmodSync(join(a.bin, nome), 0o755)
  a.env.METODO_INTERVALO_MERGE_MS = '20'

  assert.match(a.rodar(projeto, 'metodo/scripts/autonomo.mjs', 'liga').saida, /Até 2 features ao mesmo tempo/)
  for (let i = 0; i < 250 && !existsSync(join(projeto, '.agents/relatorios')); i += 1) await new Promise((ok) => setTimeout(ok, 200))
  await new Promise((ok) => setTimeout(ok, 300))
  const estado = JSON.parse(ler(projeto, '.agents/modo.json'))
  const registro = ler(projeto, '.agents/modo.log')
  assert.deepEqual(estado.merges, { '001': null, '002': null, '003': null, '004': null }, registro)
  assert.match(estado.fim, /Fila vazia/)
  assert.deepEqual(estado.atuais, [])
  const [dois, tres] = ['002', '003'].map((id) => ler(a.base, `inicio-${id}`).split(' '))
  assert.deepEqual([dois[0], tres[0]].sort(), ['5100', '5200'], 'cada vaga tem as suas portas')
  assert.notEqual(dois[1], tres[1], 'cada vaga tem a sua cópia')
  assert.equal(ler(a.base, 'reparos.txt').trim().split('\n').length, 1, 'só a segunda a entrar precisou de manutenção')
  assert.equal(git(remoto, 'show', 'develop:comum.txt'), 'as duas')
  const visao = git(remoto, 'show', 'develop:docs/visao-do-produto.md')
  for (const id of ['001', '002', '003', '004']) assert.match(visao, new RegExp(`\\| ${id} \\|.*✅`))
  const relatorio = ler(estado.relatorio)
  for (const id of ['002', '003', '004']) assert.match(relatorio, new RegExp(`\\*\\*${id}\\*\\*: entregue.*Mergeado na develop`))
})

test('paralelo: desliga --agora interrompe as duas e as duas são retomadas depois', { skip: process.platform === 'win32' }, async () => {
  const { a, projeto } = cenario()
  gravar(`${ler(projeto, 'docs/visao-do-produto.md').trimEnd()}\n\n${bloco('002', 'Dois')}`, projeto, 'docs/visao-do-produto.md')
  const config = JSON.parse(ler(projeto, 'metodo.config.json'))
  config.features_em_paralelo = 2
  config.comandos.teste_completo = 'npm test'
  gravar(JSON.stringify(config), projeto, 'metodo.config.json')
  a.enviar(projeto, 'fila')
  gravar(`#!/usr/bin/env node
if (!process.argv.includes('--version')) setTimeout(() => {}, 60000)
`, a.bin, 'claude')
  chmodSync(join(a.bin, 'claude'), 0o755)
  a.rodar(projeto, 'metodo/scripts/autonomo.mjs', 'liga')
  const estado = () => JSON.parse(ler(projeto, '.agents/modo.json'))
  for (let i = 0; i < 100 && estado().atuais.filter((item) => item.claudePid).length < 2; i += 1) await new Promise((ok) => setTimeout(ok, 200))
  const pids = estado().atuais.map((item) => item.claudePid)
  assert.equal(pids.length, 2, ler(projeto, '.agents/modo.log'))
  assert.match(a.rodar(projeto, 'metodo/scripts/autonomo.mjs', 'status').saida, /na 001[\s\S]*na 002/)
  a.rodar(projeto, 'metodo/scripts/autonomo.mjs', 'desliga', '--agora')
  await new Promise((ok) => setTimeout(ok, 500))
  // Processo encerrado pode aparecer como "Z" até o sistema recolhê-lo.
  for (const pid of pids) assert.match(spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim(), /^(Z.*)?$/, 'a sessão foi encerrada')
  assert.deepEqual(Object.keys(JSON.parse(ler(projeto, '.agents/retomar.json'))).sort(), ['001', '002'])
  assert.match(a.rodar(projeto, 'metodo/scripts/autonomo.mjs', 'status').saida, /DESLIGADO/)
})
