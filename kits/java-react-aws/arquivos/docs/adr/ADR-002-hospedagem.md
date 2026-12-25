# ADR-002 - Hospedagem de baixo custo

**Status:** Proposta (o dono confirma antes da primeira publicação)

## Contexto

Poucos usuários, picos curtos e longos períodos sem acesso. Uma máquina ligada o tempo todo custaria mais que o uso justifica.

## Decisão

- **Tela:** S3 privado, servido por CloudFront.
- **Servidor:** Spring Boot em AWS Lambda com SnapStart, por Function URL, atrás do mesmo CloudFront.
- **Banco:** PostgreSQL gerenciado com plano grátis (Neon, por exemplo), na mesma região da Lambda.
- **Infraestrutura:** Terraform, com o estado em S3 e trava nativa.

## Alternativas descartadas

EC2 ligada o tempo todo, RDS, ECS e API Gateway: custo fixo ou complexidade sem ganho neste tamanho.

## Consequências e cuidados

| Situação | O que fazer |
|---|---|
| Primeira chamada depois de um tempo parado é lenta | SnapStart, e aceitar alguns segundos |
| Conexão aberta antes do snapshot morre na volta | Endpoint com pool, no máximo 2 conexões por instância, nenhuma consulta ao subir |
| Valor aleatório gerado ao subir se repete em todas as instâncias | Gerar IDs e segredos só durante a requisição |
| Estado em memória se perde entre instâncias | Guardar em cookie assinado ou no banco (inclusive o `state` do login externo) |
| Function URL é pública | Cabeçalho secreto posto pelo CloudFront e conferido pelo servidor |
| Lambda em VPC exige NAT, que tem custo fixo | Não usar VPC |
| Checagem de saúde mantém o banco acordado e gasta a cota | Checagem sem banco em produção |
| Plano grátis do banco guarda pouco histórico | `pg_dump` agendado |
| Conta AWS no plano grátis fecha quando os créditos ou o prazo acabam | Conferir o plano da conta antes de publicar |

Preços e cotas mudam: confira nas páginas oficiais da AWS e do banco antes de criar qualquer recurso, e registre aqui a data e o custo estimado.
