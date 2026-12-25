// Repositórios de mentira em pastas temporárias e um `gh` falso que grava as chamadas.
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const MODELO = 'rafaelzingra/omphalos'
/** O Windows não executa o `gh` falso (script sem .exe) e chamaria o verdadeiro. Estes testes rodam no CI, em Linux. */
export const comGhFalso = { skip: process.platform === 'win32' && 'o gh falso não roda no Windows' }
export const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=Teste', '-c', 'user.email=teste@exemplo.com', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
export const ler = (...p) => readFileSync(join(...p), 'utf8')
export const gravar = (texto, ...p) => {
  mkdirSync(dirname(join(...p)), { recursive: true })
  writeFileSync(join(...p), texto)
}

export function ambiente() {
  const base = mkdtempSync(join(tmpdir(), 'omphalos-teste-'))
  const bin = join(base, 'bin')
  mkdirSync(bin)
  const prs = join(base, 'prs.json')
  writeFileSync(prs, '[]')
  // Responde a `gh api` de pulls com um arquivo; qualquer outro comando do gh falha.
  gravar(`#!/usr/bin/env node
const fs = require('node:fs')
const a = process.argv.slice(2)
if (a[0] !== 'api') process.exit(1)
const prs = JSON.parse(fs.readFileSync(${JSON.stringify(prs)}, 'utf8'))
const campos = Object.fromEntries(a.flatMap((x, i) => (x === '-f' ? [[a[i + 1].slice(0, a[i + 1].indexOf('=')), a[i + 1].slice(a[i + 1].indexOf('=') + 1)]] : [])))
const repo = a[3].split('/').slice(1, 3).join('/')
let r
if (a[2] === 'GET') r = prs.filter((p) => p.repo === repo)
else if (a[2] === 'PATCH') { r = prs.find((p) => p.repo === repo && p.number === Number(a[3].split('/').pop())); Object.assign(r, campos) }
else { r = { repo, number: prs.length + 1, state: 'open', merged_at: null, html_url: 'https://exemplo/pr/' + (prs.length + 1), ...campos }; prs.push(r) }
fs.writeFileSync(${JSON.stringify(prs)}, JSON.stringify(prs))
console.log(JSON.stringify(r))
`, bin, 'gh')
  chmodSync(join(bin, 'gh'), 0o755)
  const env = { ...process.env, METODO_GIT_BASE: join(base, 'remoto'), PATH: `${bin}${delimiter}${process.env.PATH}`, GH_TOKEN: 'falso',
    GIT_CONFIG_COUNT: '3', GIT_CONFIG_KEY_0: 'user.name', GIT_CONFIG_VALUE_0: 'Teste', GIT_CONFIG_KEY_1: 'user.email', GIT_CONFIG_VALUE_1: 'teste@exemplo.com', GIT_CONFIG_KEY_2: 'commit.gpgsign', GIT_CONFIG_VALUE_2: 'false' }
  delete env.GITHUB_STEP_SUMMARY
  delete env.GITHUB_ACTIONS
  const a = {
    base, bin, env,
    remoto: (repo) => join(base, 'remoto', `${repo}.git`),
    prs: () => JSON.parse(ler(prs)),
    mudarPrs: (f) => writeFileSync(prs, JSON.stringify(a.prs().map(f))),
    rodar: (cwd, script, ...args) => {
      const r = spawnSync(process.execPath, [join(cwd, script), ...args], { cwd, env, encoding: 'utf8' })
      return { status: r.status, saida: r.stdout + r.stderr }
    },
    /** Cria um repo remoto a partir de uma pasta e devolve a cópia de trabalho. */
    criar: (repo, preencher) => {
      const dir = join(base, repo.split('/')[1])
      mkdirSync(dir, { recursive: true })
      git(dir, 'init', '-q', '-b', 'main')
      preencher(dir)
      git(dir, 'add', '-A')
      git(dir, 'commit', '-qm', 'inicio')
      mkdirSync(dirname(a.remoto(repo)), { recursive: true })
      git(base, 'clone', '-q', '--bare', dir, a.remoto(repo))
      git(dir, 'remote', 'add', 'origin', a.remoto(repo))
      git(dir, 'fetch', '-q')
      return dir
    },
    copiarModelo: (dir) => {
      for (const item of ['metodo', 'inicio', 'kits', 'scripts', 'testes', '.github', 'projetos.json', 'README.md', 'CLAUDE.md', '.gitignore']) cpSync(join(raiz, item), join(dir, item), { recursive: true })
    },
    enviar: (dir, mensagem) => {
      git(dir, 'add', '-A')
      git(dir, 'commit', '-qm', mensagem)
      git(dir, 'push', '-q', 'origin', 'HEAD')
    },
  }
  return a
}

/** Modelo e um projeto já iniciado a partir dele. */
export function cenario({ atualizar = 'sim', extra = [] } = {}) {
  const a = ambiente()
  const modelo = a.criar(MODELO, a.copiarModelo)
  const projeto = a.criar('fulano/padaria', (dir) => {
    const r = a.rodar(modelo, 'scripts/iniciar.mjs', '--destino', dir, '--projeto', 'Padaria', '--dono', 'Fulano', '--repositorio', 'fulano/padaria', '--atualizar', atualizar, ...extra)
    if (r.status !== 0) throw new Error(r.saida)
  })
  gravar('["fulano/padaria"]\n', modelo, 'projetos.json')
  a.enviar(modelo, 'registra projeto')
  return { a, modelo, projeto }
}

export function novaVersao(a, modelo, numero, regra = 'Regra nova.') {
  gravar(`${numero}\n`, modelo, 'metodo/VERSAO')
  gravar(ler(modelo, 'metodo/MUDANCAS.md').replace(/^(?=## )/m, () => `## ${numero}\n\n${regra}\n\n`), modelo, 'metodo/MUDANCAS.md')
  gravar(`${ler(modelo, 'metodo/fluxo.md')}\n${regra}\n`, modelo, 'metodo/fluxo.md')
  a.enviar(modelo, `método ${numero}`)
}
export { existsSync, join }
