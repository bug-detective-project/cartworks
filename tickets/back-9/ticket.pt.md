# CW-209: Guardar o endereço em partes, sem perder nenhum que já está salvo

| Campo | Valor |
| --- | --- |
| Projeto | CartWorks (CW) |
| Tipo de item | História |
| Status | A fazer |
| Prioridade | Média |
| Relator | Nora Whitfield (Operação da loja) |
| Trilha | Back-end |
| Versão afetada | 1.0 |
| Componente | API (banco de dados, endereços) |
| Rótulos | `banco-de-dados`, `migração`, `endereços`, `typeorm` |
| Sprint | CW Sprint 1 |
| Criado em | 27/11/2026 16:00 |

## Descrição

Estou planejando as rotas de entrega de dezembro e preciso contar os nossos clientes por cidade e por ZIP. A ferramenta de relatórios lê o banco, e lá o endereço é uma linha de texto só:

```
214 Haywood Rd, Apt 3B, Asheville, NC 28806
```

O site mostra rua, complemento, cidade, estado e ZIP em campos separados, então achei que eram guardados assim. Não são: a API desmonta essa linha toda vez que lê um endereço, e cola de volta toda vez que salva um.

Por favor, mudem a forma de guardar os endereços. Os clientes já têm endereços salvos, e eu não quero perder nem estragar um só.

## O que já existe

- A tabela `addresses` tem a coluna `line` (`rua[, complemento], cidade, UF ZIP`); a entidade é `server/src/entities/Address.ts`.
- O `server/src/addressRepository.ts` é o único módulo que mexe nessa tabela. Ele junta as partes quando grava e separa a linha a cada leitura (`joinAddressLine`, `splitAddressLine`). O resto do servidor, o contrato e as telas já trabalham com `street`, `unit`, `city`, `state` e `zip`.
- As migrações ficam em `server/src/migrations/`, listadas em ordem no `index.ts`. O `npm run db:migrate` aplica as que um banco ainda não rodou e mantém os dados. O `npm run db:reset` joga tudo fora e monta a loja de exemplo a partir da primeira migração.

## O que construir

1. **Uma migração nova**, depois da primeira, que:
   - acrescenta as colunas `street`, `unit`, `city`, `state` e `zip` em `addresses`;
   - preenche essas colunas, para todo endereço que existe, a partir da `line` dele;
   - torna `street`, `city`, `state` e `zip` obrigatórias (`unit` continua opcional: um endereço sem complemento fica sem);
   - apaga a coluna `line`.

   O `down` dela faz o caminho de volta: a linha de novo, a partir das partes.
2. **A entidade** `Address` com as cinco colunas no lugar de `line`.
3. **O módulo** `addressRepository` lendo e gravando as colunas, sem desmontar nada a cada leitura.

## As linhas que existem

| `line` | street | unit | city | state | zip |
| --- | --- | --- | --- | --- | --- |
| `214 Haywood Rd, Apt 3B, Asheville, NC 28806` | 214 Haywood Rd | Apt 3B | Asheville | NC | 28806 |
| `502 Merrimon Ave, Asheville, NC 28804` | 502 Merrimon Ave | *(nenhum)* | Asheville | NC | 28804 |
| `76 Main St, Black Mountain, NC 28711` | 76 Main St | *(nenhum)* | Black Mountain | NC | 28711 |
| `1200 E. Main St, Durham, NC 27701-4421` | 1200 E. Main St | *(nenhum)* | Durham | NC | 27701-4421 |

A primeira versão do formulário guardava os espaços como as pessoas digitavam, então algumas linhas antigas têm espaços sobrando:

```
  9  Elk Mountain Rd ,  Unit  2 ,  Weaverville ,  NC   28787 
```

Essa é `9 Elk Mountain Rd`, `Unit 2`, `Weaverville`, `NC` e `28787`: as partes são guardadas sem os espaços a mais, como a loja mostra hoje.

Toda linha tem rua, cidade, estado e ZIP; o complemento é a única parte que pode faltar.

## Como conferir

No terminal do VS Code, antes de mudar qualquer coisa, olhe o que está guardado:

```sh
psql "$DATABASE_URL" -c "select id, user_id, label, line from addresses order by id"
```

Com a sua migração escrita:

```sh
npm run db:migrate
psql "$DATABASE_URL" -c "select * from addresses order by id"
```

Depois abra **Profile and addresses** no site (no menu da conta, no topo), logado como `maya.thompson@example.com` (senha `cartworks-demo`): os dois endereços dela estão lá, como antes.

## Critérios de aceite

- [ ] O `npm run db:migrate`, num banco cujos endereços são uma linha cada, guarda todos eles em partes: nenhum perdido, nenhum a mais, cada um com o cliente, o rótulo e a marca de "padrão" que tinha.
- [ ] Um endereço sem complemento continua sem complemento; a cidade não escorrega para o lugar dele.
- [ ] Linhas com espaços sobrando terminam como partes limpas, como no exemplo acima.
- [ ] A coluna `line` não existe mais, e nenhuma coluna guarda o endereço inteiro.
- [ ] Para todo endereço salvo, a API responde o que respondia antes. Salvar, alterar e remover endereços continuam funcionando.
- [ ] O `npm run db:reset` continua montando a loja de exemplo, e o `npm test` passa.

## Ambiente

- CartWorks 1.0
- PostgreSQL 17

## Atividade

**Daniel Reyes** · 27/11/2026 16:20
> Isto roda uma vez no banco de verdade, à noite, e a loja abre na manhã seguinte com o que ele deixar lá. Teste antes em dados parecidos com os nossos, inclusive as linhas feias.
