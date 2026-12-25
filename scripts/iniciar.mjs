#!/usr/bin/env node
// Prepara um projeto para usar o método. Roda na cópia do modelo.
//
//   Repo novo criado pelo "Use this template", dentro dele:
//     node scripts/iniciar.mjs --projeto "<nome>" --dono "<nome>" --repositorio <dono/repo>
//   Projeto que já existe, a partir de uma cópia do modelo:
//     node scripts/iniciar.mjs --destino <pasta> --projeto "<nome>" --dono "<nome>" --repositorio <dono/repo>
//
// Opções: --kit <nome>, --integracao <branch> (padrão main), --atualizar sim|não (padrão sim).
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { ligado } from '../metodo/scripts/comum.mjs'

const modelo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// O que existe só no modelo e sai do repo novo.
const soDoModelo = ['inicio', 'kits', 'scripts', 'testes', 'projetos.json', 'README.md', 'CLAUDE.md', '.gitignore',
  '.github/workflows/distribuir.yml', '.github/workflows/verificar.yml']

function arquivos(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? arquivos(join(dir, e.name)) : [join(dir, e.name)]))
}

function iniciar() {
  const { values: v } = parseArgs({
    options: Object.fromEntries(['destino', 'projeto', 'dono', 'repositorio', 'kit', 'integracao', 'atualizar'].map((nome) => [nome, { type: 'string' }])),
  })
  for (const campo of ['projeto', 'dono', 'repositorio']) if (!v[campo]?.trim()) throw new Error(`Falta --${campo}.`)
  if (!/^[\w.-]+\/[\w.-]+$/.test(v.repositorio)) throw new Error('--repositorio deve ser <dono/repo>.')
  const atualizar = ligado(v.atualizar ?? 'sim', 'atualizar') ? 'sim' : 'não'

  const destino = resolve(v.destino ?? modelo)
  const novo = destino === modelo
  if (!existsSync(destino)) throw new Error(`A pasta ${destino} não existe.`)
  const config = JSON.parse(readFileSync(join(modelo, 'inicio', 'metodo.config.json'), 'utf8'))
  const origem = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: destino, encoding: 'utf8' }).stdout?.trim().replaceAll('\\', '/').replace(/\.git$/, '') ?? ''
  if (origem.toLowerCase().endsWith(config.modelo.toLowerCase()) || v.repositorio.toLowerCase() === config.modelo.toLowerCase()) {
    throw new Error('Este é o próprio repositório modelo. Crie um repo novo a partir dele ou use --destino.')
  }
  if (!novo && existsSync(join(destino, 'metodo'))) throw new Error('O projeto já tem a pasta metodo/. Para atualizar, use metodo/scripts/atualizar.mjs.')
  const kit = v.kit ? join(modelo, 'kits', v.kit) : null
  if (kit && !existsSync(kit)) throw new Error(`Kit desconhecido: ${v.kit}. Há: ${readdirSync(join(modelo, 'kits')).join(', ')}.`)

  const valores = { PROJETO: v.projeto, DONO: v.dono, REPOSITORIO: v.repositorio, INTEGRACAO: v.integracao ?? 'main', ATUALIZAR: atualizar }
  const preencher = (texto, json) => texto.replace(/\{\{([A-Z]+)\}\}/g, (tudo, chave) => {
    if (!(chave in valores)) return tudo
    return json ? JSON.stringify(valores[chave]).slice(1, -1) : valores[chave]
  })

  // O kit vence o arquivo inicial de mesmo nome.
  const escrever = new Map()
  for (const base of [join(modelo, 'inicio'), kit && join(kit, 'arquivos')].filter(Boolean)) {
    for (const arquivo of arquivos(base)) {
      const caminho = relative(base, arquivo).replaceAll('\\', '/').replace(/^gitignore$/, '.gitignore')
      escrever.set(caminho, preencher(readFileSync(arquivo, 'utf8'), caminho.endsWith('.json')))
    }
  }
  if (kit) {
    const base = JSON.parse(escrever.get('metodo.config.json'))
    const extra = JSON.parse(readFileSync(join(kit, 'config.json'), 'utf8'))
    escrever.set('metodo.config.json', `${JSON.stringify({ ...base, ...extra, comandos: { ...base.comandos, ...extra.comandos } }, null, 2)}\n`)
  }

  if (novo) for (const item of soDoModelo) rmSync(join(destino, item), { recursive: true, force: true })
  else cpSync(join(modelo, 'metodo'), join(destino, 'metodo'), { recursive: true })
  const mantidos = []
  for (const [caminho, texto] of escrever) {
    const arquivo = join(destino, caminho)
    if (existsSync(arquivo)) {
      if (readFileSync(arquivo, 'utf8') !== texto) mantidos.push(caminho)
      continue
    }
    mkdirSync(dirname(arquivo), { recursive: true })
    writeFileSync(arquivo, texto)
  }
  // Sem isto, o estado do modo autônomo iria para o git de um projeto que já tinha .gitignore.
  const ignore = join(destino, '.gitignore')
  if (!/^\.agents\/?$/m.test(readFileSync(ignore, 'utf8'))) appendFileSync(ignore, '\n# Modo autônomo dos agentes\n.agents/\n')

  console.log(`Método instalado em ${destino}.`)
  if (mantidos.length) console.log(`Já existiam e não foram alterados. Concilie à mão com o modelo (inicio/):\n${mantidos.map((m) => `  ${m}`).join('\n')}`)
  console.log('Próximo passo: "3. Escrever", em metodo/guia-de-inicio.md.')
}

try {
  iniciar()
} catch (erro) {
  console.error(erro.message)
  process.exitCode = 1
}
