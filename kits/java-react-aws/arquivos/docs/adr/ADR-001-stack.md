# ADR-001 - Stack

**Status:** Proposta (o dono confirma no início do projeto)

## Contexto

Aplicativo web pequeno, mantido por uma pessoa com agentes de IA.

## Decisão

React, TypeScript e Vite na tela. Java e Spring Boot com Spring JDBC no servidor. PostgreSQL com Flyway.

## Alternativas descartadas

- **JPA:** esconde as consultas, e o SQL explícito facilita conferir o limite de dados na revisão.
- **Criar o schema na subida do servidor:** quebra com várias instâncias. As migrations rodam por comando separado, antes da publicação.

## Consequências

- Duas linguagens e dois builds para manter.
- Frontend e API ficam na mesma origem em produção, então não há CORS.
