#!/usr/bin/env node
// Confere um PR do modelo: versão nova quando metodo/ muda, links dos documentos e nada pessoal nos textos.
//   node scripts/verificar.mjs [<commit base>]
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { comparar, versao } from '../metodo/scripts/comum.mjs'

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const git = (...args) => execFileSync('git', args, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
const erros = []

const atual = versao(raiz)
const mudancas = readFileSync(join(raiz, 'metodo/MUDANCAS.md'), 'utf8')
if (mudancas.match(/^## (\S+)/m)?.[1] !== atual) erros.push(`A primeira entrada de metodo/MUDANCAS.md deve ser a da versão ${atual}.`)

const base = process.argv[2]
if (base && git('diff', '--name-only', base, 'HEAD', '--', 'metodo')) {
  let anterior = null
  try {
    anterior = git('show', `${base}:metodo/VERSAO`)
  } catch {
    // Primeira versão: a base ainda não tem o método.
  }
  if (anterior && comparar(atual, anterior) <= 0) erros.push(`metodo/ mudou, mas a versão continua ${atual}. Suba metodo/VERSAO e descreva em metodo/MUDANCAS.md.`)
}

const projetos = JSON.parse(readFileSync(join(raiz, 'projetos.json'), 'utf8'))
if (!Array.isArray(projetos) || projetos.some((p) => !/^[\w.-]+\/[\w.-]+$/.test(p))) erros.push('projetos.json deve ser uma lista de "<dono/repo>".')

for (const arquivo of git('ls-files').split('\n')) {
  if (!existsSync(join(raiz, arquivo))) continue
  const texto = readFileSync(join(raiz, arquivo), 'utf8')
  const emails = (texto.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? []).filter((e) => !/@(users\.noreply\.github\.com|exemplo\.com)$/.test(e))
  if (emails.length) erros.push(`${arquivo}: e-mail no texto (${emails.length}).`)
  if (/-----BEGIN [A-Z ]*PRIVATE KEY|\bgh[pousr]_\w{20,}|\bgithub_pat_\w{20,}|\bAKIA[0-9A-Z]{16}\b/.test(texto)) erros.push(`${arquivo}: parece ter um segredo.`)
  if (!arquivo.endsWith('.md')) continue
  // Caminhos citados entre crases que dizem apontar para o método têm de existir.
  for (const [, alvo] of texto.matchAll(/`(metodo\/[\w./-]+\w)`/g)) if (!existsSync(join(raiz, alvo))) erros.push(`${arquivo}: cita ${alvo}, que não existe.`)
}

if (erros.length) {
  console.error(erros.map((e) => `❌ ${e}`).join('\n'))
  process.exitCode = 1
} else console.log(`Método ${atual}: tudo certo.`)
