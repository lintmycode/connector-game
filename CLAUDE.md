# Connector-game

Jogo HTML simples desenhado pelo filho do Nuno (11 anos). É ele que dá as instruções; dúvidas técnicas vão para o Nuno. Falar em português, de forma simples.

## Como funciona
- A ficha voa sozinha para a frente; ↑ ↓ ou W S para fugir. 3 vidas (corações).
- Garfo e água = perde uma vida. Raio (Super) = +100 pontos e 4 s invencível.
- Ao fim de `DURACAO` segundos aparece a tomada tripla; a ficha avança sozinha e tem de entrar no buraco que brilha. Buraco errado = perde vida; plástico = só volta atrás.
- Seta redonda = jogar outra vez (clique, Espaço ou R).

## Ficheiros
- `index.html` — página com o `<canvas>`.
- `jogo.js` — todo o jogo (canvas 2D, sem bibliotecas). Regras ajustáveis nas constantes no topo.
- `style.scss` → compilar com `sass --no-source-map style.scss style.css`.
- `desenhos/` — os desenhos originais em que o jogo se baseia.

## Pré-visualizar
`python3 -m http.server 8765` nesta pasta e abrir http://localhost:8765/
