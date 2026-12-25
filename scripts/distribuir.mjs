#!/usr/bin/env node
// Abre, em cada projeto do projetos.json com a chave ligada, o PR que atualiza a pasta metodo/.
// Roda no GitHub Actions depois do merge na main (.github/workflows/distribuir.yml), com o
// secret METODO_TOKEN. No computador, roda à mão com o login do gh: node scripts/distribuir.mjs
import { appendFileSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { clonar, git, lerConfig, ligado, pastaTemporaria, publicarAtualizacao } from '../metodo/scripts/comum.mjs'

const modelo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const textos = {
  'em-dia': (r) => `já está na ${r.para}`,
  atualizado: (r) => `[PR ${r.de} → ${r.para}](${r.pr})`,
  recusado: (r) => `o PR da ${r.para} foi fechado sem merge; não insisti`,
  alterado: () => '⚠️ a pasta `metodo/` foi alterada no projeto; não atualizei para não apagar a mudança',
  'mais-novo': (r) => `está na ${r.de}, mais nova que o modelo (${r.para})`,
}

const projetos = JSON.parse(readFileSync(join(modelo, 'projetos.json'), 'utf8'))
const linhas = []
const relatar = (linha) => {
  linhas.push(`- ${linha}`)
  console.log(linha)
}
if (projetos.length === 0) relatar('Nenhum projeto em projetos.json. Nada a fazer.')
else if (process.env.GITHUB_ACTIONS && !process.env.GH_TOKEN) {
  relatar('❌ Falta o secret METODO_TOKEN. O README explica como criar.')
  process.exitCode = 1
} else {
  for (const repo of projetos) {
    const temporaria = pastaTemporaria('metodo')
    try {
      const dir = clonar(repo, join(temporaria, 'projeto'))
      // A chave vale como está na branch padrão do projeto.
      const config = lerConfig(dir)
      if (!ligado(config.atualizar_metodo, 'atualizar_metodo')) {
        relatar(`${repo}: atualização desligada`)
        continue
      }
      git(dir, 'checkout', '--quiet', config.branch_integracao)
      const r = publicarAtualizacao(modelo, dir, { ...config, repositorio: repo })
      relatar(`${repo}: ${textos[r.situacao](r)}`)
    } catch (erro) {
      // Um projeto com problema não impede os outros.
      relatar(`${repo}: ❌ ${erro.message}`)
      process.exitCode = 1
    } finally {
      rmSync(temporaria, { recursive: true, force: true })
    }
  }
}
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Atualização dos projetos\n\n${linhas.join('\n')}\n`)
