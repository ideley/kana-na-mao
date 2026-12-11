# Kana na Mão · hiragana

Protótipo de app para aprender os 46 caracteres do hiragana com revisão espaçada, uns 10 minutos por dia.

- Roda no navegador do celular e funciona offline (PWA).
- O progresso fica salvo só no aparelho.
- O link `?kit=1` é o do QR que vai no kit de peças.

## Rodar
Abra `index.html` no navegador. Para testar o modo offline, sirva a pasta por http: `python3 -m http.server`.

## Testes
- `node testes/srs.test.js`: motor de revisão e dados
- `node testes/e2e.mjs [url]`: uso completo num Chrome sem janela
- `node testes/offline.mjs [url]`: modo offline e instalação

Nome provisório.
