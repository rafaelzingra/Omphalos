# Kit Java, React e AWS

Ponto de partida para um aplicativo web pequeno (dezenas de usuários), com custo de produção perto de zero. Use com `--kit java-react-aws`.

Traz a arquitetura preenchida, os ADRs da stack e da hospedagem, os comandos, as travas do modo autônomo e um CI. **Não traz** código do aplicativo nem Terraform: a Feature 001 cria a base e uma feature de publicação cria a infraestrutura, seguindo o ADR-002.

Os comandos e o CI esperam as pastas `backend/` (Maven com `./mvnw`) e `frontend/` (npm). O CI pula a pasta que ainda não existe.

Confira preços e cotas grátis nas páginas oficiais antes de publicar: elas mudam.
