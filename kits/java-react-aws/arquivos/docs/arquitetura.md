# Arquitetura: {{PROJETO}}

Decisões que valem hoje. Mudança que afeta o projeto inteiro vira um ADR em `docs/adr/`, a partir de `metodo/modelos/adr.md`.

## Tecnologia

| Parte | Escolha |
|---|---|
| Tela | React, TypeScript e Vite, em `frontend/` |
| Servidor | Java e Spring Boot com Spring JDBC (sem JPA), em `backend/` |
| Banco | PostgreSQL, com migrations Flyway versionadas |
| Testes | JUnit, Testcontainers ou Postgres em Docker, e Playwright |
| Infraestrutura | Terraform, em `infra/`, e GitHub Actions |

Motivos em `docs/adr/ADR-001-stack.md`.

## Limite de dados

[A regra de segurança mais importante: quem pode ver e alterar o quê. Ex.: cada conta só acessa os próprios dados. Copie em uma frase para `limite_de_dados`, no `metodo.config.json`: os revisores automáticos conferem por ela.]

Toda consulta filtra por esse limite no servidor, a partir da sessão, nunca de um campo enviado pela tela. A sessão é um JWT em cookie `HttpOnly`, `Secure` e `SameSite=Strict`.

## Produção

- **Onde roda:** AWS sem servidor ligado e Postgres gerenciado (`docs/adr/ADR-002-hospedagem.md`).
- **Custo máximo por mês:** [ ]. Nada pago é criado sem o dono aprovar o valor. Um alerta de orçamento é criado antes do primeiro recurso.
- **Como publica:** GitHub Actions, com acesso à AWS por OIDC, sem chave fixa. Infraestrutura e aplicativo em workflows separados.
- **Segredos:** SSM Parameter Store ou secrets do GitHub Actions. Nunca no repositório.
- **Backup:** `pg_dump` agendado para o S3.

## Fora desta fase

Microsserviços, Kubernetes, ECS, RDS, API Gateway, Lambda em VPC e ambiente de desenvolvimento na nuvem.
