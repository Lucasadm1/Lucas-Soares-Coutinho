# União Flora Labs — em desenvolvimento (Fase 1, início)

Calculadoras educativas de medidas corporais, energia e bem-estar para publicar em
`https://uniaoflora.com.br/ferramentas/`, conforme a especificação
"UNIÃO FLORA LABS — ESPECIFICAÇÃO COMPLETA DE PRODUTO E DESENVOLVIMENTO" (v1.0, nov/2026).

**Status: trabalho em andamento, ainda não publicado.** Esta pasta é independente do app
"Analisador" na raiz do repositório.

## O que já existe

- `src/domain/` — fórmulas com metadados de método, versão, fonte e avisos (contrato `ScientificResult`, §10.1):
  IMC, cintura/altura, cintura/quadril, RFM, composição a partir de % informado, Mifflin–St Jeor,
  gasto diário por fator de atividade, proteína (referência geral e faixa para quem treina),
  macronutrientes 4/4/9, referências de água total (IOM e EFSA), ritmo/velocidade e conversões de unidade.
- `src/domain/sources.ts` — referências bibliográficas com data de revisão.
- `tests/domain.test.ts` — casos obrigatórios da especificação (§17.1) e casos de erro (§17.2).

## O que falta para concluir a Fase 1

- Páginas públicas (`/ferramentas/...`) com HTML indexável, interface das calculadoras, dashboard e metodologia.
- Testes e2e, acessibilidade, inspeção mobile e instruções de implantação.
- Revisão do conteúdo de saúde por profissional habilitado antes de publicar.

## Comandos

```bash
npm install
npm test          # testes das fórmulas
npm run typecheck
```
