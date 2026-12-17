# Connector-game ⚡

Um jogo em HTML: és uma ficha a voar, foges dos garfos e da água, apanhas raios e no fim ligas-te na tomada.

## Como jogar
- **↑ ↓** ou **W S**: voar
- **Espaço**: começar
- **R**: recomeçar

Garfo e água tiram um coração. O raio (Super) dá +100 pontos e 4 segundos invencível. No fim, acerta no buraco da tomada que brilha!

## Correr no computador
Na pasta do jogo:

```
python3 -m http.server 8765
```

e abre http://localhost:8765/ no browser.

Se mudares o `style.scss`, compila com `sass --no-source-map style.scss style.css`.
