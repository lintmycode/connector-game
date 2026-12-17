// ===== Connector-game =====
// A ficha voa para a frente. Foge dos garfos e da água, apanha os raios (Super)
// e no fim liga-te no buraco da tomada que está a brilhar.
// Desenhos originais na pasta desenhos/.

const canvas = document.getElementById('jogo');
const ctx = canvas.getContext('2d');
const W = canvas.width;   // 960
const H = canvas.height;  // 540

// ---- Regras do jogo (fáceis de mudar) ----
const CHAO = 470;             // onde começa a relva
const TOPO = 70;              // a ficha não sobe acima disto (espaço para os corações)
const FICHA_X = 160;          // onde a ficha voa no ecrã
const VEL_MUNDO = 5;          // velocidade a que o mundo anda para trás
const DURACAO = 45;           // segundos até aparecer a tomada
const VIDAS = 3;
const PONTOS_SUPER = 100;     // o raio dá 100 pontos...
const TEMPO_SUPER = 4 * 60;   // ...e 4 segundos invencível (tempos contados em frames de 1/60 s)
const TEMPO_PISCAR = 90;      // depois de levar um choque, 1,5 s sem levar outro
const PONTOS_LIGAR = 500;     // bónus por ligar a ficha
const TOMADA_X = 760;         // onde a tomada pára
const BURACOS_Y = [155, 272, 390];  // centro de cada buraco da tomada

const COR = {
  tinta: '#1f3b3a',
  teal: '#3aa39a',
  tealEscuro: '#246e68',
  relva: '#6cc28a',
  relvaEscura: '#2f6b4a',
  coracao: '#d77aa8',
  vermelho: '#c8344b',
  amarelo: '#ffd23f',
};

const BOTAO = { x: W / 2, y: 370, r: 50 };  // botão de recomeçar (a seta redonda)

// ---- Teclado e rato ----
const teclas = {};
addEventListener('keydown', (e) => {
  teclas[e.key] = true;
  if (['ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
  const tecla = e.key === ' ' || e.key === 'Enter';
  if (tecla && estado !== 'jogar' && estado !== 'tomada') comecar();
  if (e.key === 'r' || e.key === 'R') comecar();
});
addEventListener('keyup', (e) => { teclas[e.key] = false; });

canvas.addEventListener('click', (e) => {
  // o canvas pode estar encolhido pelo CSS, por isso converte para coordenadas do jogo
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * W / r.width;
  const my = (e.clientY - r.top) * H / r.height;
  if (estado === 'inicio') comecar();
  else if ((estado === 'perdeu' || estado === 'ganhou') && Math.hypot(mx - BOTAO.x, my - BOTAO.y) < BOTAO.r) comecar();
});

// ---- Estado do jogo ----
let estado = 'inicio';  // inicio | jogar | tomada | perdeu | ganhou
let ficha, objetos, faiscas, textos, cabo, pontos, vidas, tempo;
let proximoObjeto, proximoRaio, superT, piscarT, abanarT, tomada, chaoOffset;
let frame = 0;

// pintinhas da relva (como no desenho), geradas uma vez
const pintas = Array.from({ length: 90 }, () => ({
  x: Math.random() * W,
  y: CHAO + 12 + Math.random() * (H - CHAO - 16),
  r: 2 + Math.random() * 4,
  a: Math.random() * Math.PI,
}));

function comecar() {
  ficha = { x: FICHA_X, y: 270, vy: 0 };
  objetos = [];
  faiscas = [];
  textos = [];
  // o fio já vem da esquerda do ecrã até à ficha
  cabo = [];
  for (let x = -30; x <= FICHA_X - 25; x += 5) cabo.push({ x, y: 270 });
  pontos = 0;
  vidas = VIDAS;
  tempo = 0;
  proximoObjeto = 60;
  proximoRaio = 240;
  superT = 0;
  piscarT = 0;
  abanarT = 0;
  tomada = null;
  chaoOffset = 0;
  estado = 'jogar';
}

// ---- Criar coisas ----
function criarObstaculo() {
  const y = TOPO + 30 + Math.random() * (CHAO - TOPO - 60);
  if (Math.random() < 0.55) {
    objetos.push({ tipo: 'garfo', x: W + 20, y, vx: -(VEL_MUNDO + 3 + Math.random() * 2) });
  } else {
    objetos.push({ tipo: 'agua', x: W + 20, y, y0: y, vx: -(VEL_MUNDO + 1), fase: Math.random() * 6 });
  }
}

function criarRaio() {
  const y = TOPO + 40 + Math.random() * (CHAO - TOPO - 80);
  objetos.push({ tipo: 'raio', x: W + 20, y, vx: -VEL_MUNDO });
}

function explosao(x, y, cor, n) {
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2;
    const v = 2 + Math.random() * 5;
    faiscas.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 2, vida: 30 + Math.random() * 30, cor });
  }
}

function textoFlutuante(txt, x, y, cor) {
  textos.push({ txt, x, y, vida: 60, cor });
}

// ---- Colisões ----
function tocam(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function caixaFicha() {
  // um pouco mais pequena que o desenho, para ser justo
  return { x: ficha.x - 22, y: ficha.y - 19, w: 64, h: 38 };
}

function caixasDe(o) {
  if (o.tipo === 'garfo') {
    return [
      { x: o.x, y: o.y - 15, w: 46, h: 30 },       // dentes
      { x: o.x + 46, y: o.y - 4, w: 74, h: 8 },    // cabo do garfo
    ];
  }
  if (o.tipo === 'agua') return [{ x: o.x - 16, y: o.y - 20, w: 32, h: 40 }];
  return [{ x: o.x - 18, y: o.y - 30, w: 36, h: 60 }];  // raio
}

function magoar() {
  vidas--;
  piscarT = TEMPO_PISCAR;
  abanarT = 15;
  explosao(ficha.x, ficha.y, COR.vermelho, 18);
  if (vidas <= 0) estado = 'perdeu';
}

// qual buraco da tomada está à altura da ficha? (-1 = nenhum)
function buracoEm(y) {
  return BURACOS_Y.findIndex((by) => Math.abs(y - by) < 22);
}

// ---- Atualizar (uma vez por frame) ----
function atualizar(dt) {
  frame += dt;

  faiscas.forEach((f) => { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 0.2 * dt; f.vida -= dt; });
  faiscas = faiscas.filter((f) => f.vida > 0);
  textos.forEach((t) => { t.y -= 1 * dt; t.vida -= dt; });
  textos = textos.filter((t) => t.vida > 0);

  // festa de faíscas quando ganhas
  if (estado === 'ganhou' && Math.random() < 0.3 * dt) {
    explosao(tomada.x + 48, BURACOS_Y[tomada.certo], Math.random() < 0.5 ? COR.amarelo : '#ffffff', 6);
  }
  if (estado !== 'jogar' && estado !== 'tomada') return;

  // mover a ficha para cima e para baixo (com um bocadinho de balanço)
  // setas ou W / S (maiúscula ou minúscula, para funcionar com o Caps Lock ligado)
  if (teclas.ArrowUp || teclas.w || teclas.W) ficha.vy -= 0.9 * dt;
  if (teclas.ArrowDown || teclas.s || teclas.S) ficha.vy += 0.9 * dt;
  ficha.vy *= Math.pow(0.86, dt);
  ficha.y += ficha.vy * dt;
  if (ficha.y < TOPO + 22) { ficha.y = TOPO + 22; ficha.vy = 0; }
  if (ficha.y > CHAO - 22) { ficha.y = CHAO - 22; ficha.vy = 0; }

  // o mundo pára de andar quando a tomada chega ao sítio dela
  const vel = tomada && tomada.parada ? 0 : VEL_MUNDO;
  chaoOffset = (chaoOffset + vel * dt) % W;

  // o fio: cada ponto anda para trás com o mundo, e junta-se um novo atrás da ficha
  cabo.forEach((p) => { p.x -= vel * dt; });
  cabo.push({ x: ficha.x - 25, y: ficha.y });
  cabo = cabo.filter((p) => p.x > -40);
  if (cabo.length > 600) cabo.shift();

  if (superT > 0) superT -= dt;
  if (piscarT > 0) piscarT -= dt;
  if (abanarT > 0) abanarT -= dt;

  if (estado === 'jogar') {
    tempo += dt / 60;
    pontos += dt * 0.15;  // ~9 pontos por segundo só por voar

    proximoObjeto -= dt;
    if (proximoObjeto <= 0) {
      criarObstaculo();
      const dificuldade = Math.min(tempo / DURACAO, 1);  // fica mais difícil com o tempo
      proximoObjeto = 70 - 35 * dificuldade + Math.random() * 40;
    }
    proximoRaio -= dt;
    if (proximoRaio <= 0) {
      criarRaio();
      proximoRaio = 360 + Math.random() * 240;
    }

    if (tempo >= DURACAO) {
      estado = 'tomada';
      tomada = { x: W + 20, parada: false, certo: Math.floor(Math.random() * 3) };
    }
  }

  // mover objetos
  objetos.forEach((o) => {
    o.x += o.vx * dt;
    if (o.tipo === 'agua') o.y = o.y0 + Math.sin(frame * 0.06 + o.fase) * 25;
  });

  // tocar em objetos
  const caixa = caixaFicha();
  for (const o of objetos) {
    if (!caixasDe(o).some((c) => tocam(c, caixa))) continue;
    if (o.tipo === 'raio') {
      pontos += PONTOS_SUPER;
      superT = TEMPO_SUPER;
      o.morto = true;
      explosao(o.x, o.y, COR.amarelo, 20);
      textoFlutuante('+100 SUPER!', o.x, o.y - 30, COR.amarelo);
    } else if (superT > 0) {
      // invencível: os obstáculos rebentam
      o.morto = true;
      explosao(o.x, o.y, o.tipo === 'agua' ? COR.teal : '#c9ced6', 12);
    } else if (piscarT <= 0) {
      o.morto = true;
      magoar();
    }
  }
  objetos = objetos.filter((o) => !o.morto && o.x > -150);

  // a tomada
  if (tomada && estado === 'tomada') {
    if (!tomada.parada) {
      tomada.x -= VEL_MUNDO * dt;
      if (tomada.x <= TOMADA_X) { tomada.x = TOMADA_X; tomada.parada = true; }
    } else {
      ficha.x += 2.2 * dt;  // a ficha avança sozinha, tu só acertas a altura
      if (ficha.x + 45 >= tomada.x + 48) {
        const buraco = buracoEm(ficha.y);
        if (buraco === tomada.certo) {
          estado = 'ganhou';
          pontos += PONTOS_LIGAR;
          explosao(tomada.x + 48, BURACOS_Y[buraco], COR.amarelo, 50);
          textoFlutuante('+' + PONTOS_LIGAR, tomada.x + 48, BURACOS_Y[buraco] - 50, COR.amarelo);
        } else {
          if (buraco >= 0) magoar();  // buraco errado = choque!
          else textoFlutuante('Falhaste!', ficha.x, ficha.y - 40, COR.tinta);  // bateu no plástico: só volta para trás
          ficha.x = FICHA_X;
          ficha.vy = 0;
          cabo = cabo.filter((p) => p.x <= FICHA_X - 25);
        }
      }
    }
  }
}

// ---- Desenhar ----
function desenharFundo() {
  const g = ctx.createLinearGradient(0, 0, 0, CHAO);
  g.addColorStop(0, '#d6f0f5');
  g.addColorStop(1, '#f6fbfc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, CHAO);

  // relva com pintinhas, como no desenho
  ctx.fillStyle = COR.relva;
  ctx.fillRect(0, CHAO, W, H - CHAO);
  ctx.strokeStyle = COR.relvaEscura;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, CHAO);
  ctx.lineTo(W, CHAO);
  ctx.stroke();
  ctx.fillStyle = COR.relvaEscura;
  for (const p of pintas) {
    const x = ((p.x - chaoOffset) % W + W) % W;
    ctx.beginPath();
    ctx.ellipse(x, p.y, p.r, p.r * 1.8, p.a, 0, Math.PI * 2);
    ctx.fill();
  }
}

function desenharCabo() {
  if (cabo.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // fio com contorno: risco grosso escuro e depois um mais fino claro por cima
  for (const [largura, cor] of [[14, COR.tinta], [7, '#ffffff']]) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = largura;
    ctx.beginPath();
    ctx.moveTo(cabo[0].x, cabo[0].y);
    for (const p of cabo) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}

function desenharFicha() {
  const { x, y } = ficha;
  if (piscarT > 0 && Math.floor(piscarT / 6) % 2 === 0) return;  // pisca depois de um choque

  ctx.save();
  // linhas de velocidade à frente (como no desenho)
  if (estado === 'jogar' || (tomada && !tomada.parada)) {
    ctx.strokeStyle = COR.teal;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.moveTo(x + 55, y - 34); ctx.lineTo(x + 75, y - 48);
    ctx.moveTo(x + 50, y - 40); ctx.lineTo(x + 68, y - 54);
    ctx.moveTo(x + 55, y + 34); ctx.lineTo(x + 75, y + 48);
    ctx.moveTo(x + 50, y + 40); ctx.lineTo(x + 68, y + 54);
    ctx.moveTo(x + 58, y - 3); ctx.lineTo(x + 70, y - 3);
    ctx.moveTo(x + 58, y + 3); ctx.lineTo(x + 70, y + 3);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // invencível: brilha amarelo
  if (superT > 0) {
    ctx.shadowColor = COR.amarelo;
    ctx.shadowBlur = 25 + Math.sin(frame * 0.3) * 10;
  }

  ctx.strokeStyle = COR.tinta;
  ctx.lineWidth = 4;
  ctx.fillStyle = superT > 0 ? '#fff3b0' : '#ffffff';
  // corpo
  ctx.beginPath();
  ctx.roundRect(x - 25, y - 22, 50, 44, 5);
  ctx.fill();
  ctx.stroke();
  // degrau à frente
  ctx.beginPath();
  ctx.rect(x + 25, y - 16, 8, 32);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  // pinos
  if (estado !== 'ganhou') {
    ctx.fillStyle = COR.tinta;
    ctx.fillRect(x + 33, y - 13, 12, 8);
    ctx.fillRect(x + 33, y + 5, 12, 8);
  }
  // cara
  ctx.fillStyle = COR.tinta;
  ctx.beginPath();
  ctx.arc(x - 9, y - 6, 3, 0, Math.PI * 2);
  ctx.arc(x + 7, y - 6, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (piscarT > 0) ctx.arc(x - 1, y + 12, 7, Math.PI, 0);  // cara triste depois do choque
  else ctx.arc(x - 1, y + 3, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

function linhasVelocidade(x, y, cor) {
  ctx.strokeStyle = cor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + 70, y);
  ctx.moveTo(x + 10, y + 8); ctx.lineTo(x + 60, y + 8);
  ctx.moveTo(x + 20, y + 16); ctx.lineTo(x + 50, y + 16);
  ctx.stroke();
}

function desenharGarfo(o) {
  const { x, y } = o;
  ctx.fillStyle = '#c9ced6';
  ctx.strokeStyle = '#2c2f4a';
  ctx.lineWidth = 3;
  // 4 dentes virados para a ficha
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.rect(x, y - 15 + i * 8, 32, 5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.rect(x + 30, y - 15, 16, 30);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(x + 46, y - 4, 74, 8);
  ctx.fill();
  ctx.stroke();
  linhasVelocidade(x + 20, y + 26, '#2c2f4a');
}

function desenharAgua(o) {
  const { x, y } = o;
  ctx.fillStyle = COR.teal;
  ctx.strokeStyle = COR.tinta;
  ctx.lineWidth = 3;
  // gota com o bico para cima
  ctx.beginPath();
  ctx.moveTo(x, y - 28);
  ctx.bezierCurveTo(x + 6, y - 14, x + 18, y - 4, x + 18, y + 6);
  ctx.arc(x, y + 6, 18, 0, Math.PI);
  ctx.bezierCurveTo(x - 18, y - 4, x - 6, y - 14, x, y - 28);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COR.tinta;
  ctx.beginPath();
  ctx.ellipse(x + 6, y + 10, 4, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  linhasVelocidade(x - 10, y + 32, COR.tinta);
}

function desenharRaio(o, escala = 1) {
  const { x, y } = o;
  const pontosRaio = [[4, -30], [-12, 2], [0, 2], [-6, 30], [14, -4], [2, -4], [10, -30]];
  ctx.save();
  ctx.shadowColor = COR.amarelo;
  ctx.shadowBlur = 15 + Math.sin(frame * 0.2) * 8;
  ctx.fillStyle = COR.amarelo;
  ctx.strokeStyle = COR.tealEscuro;
  ctx.lineWidth = 3;
  ctx.beginPath();
  pontosRaio.forEach(([px, py], i) => {
    const fn = i === 0 ? 'moveTo' : 'lineTo';
    ctx[fn](x + px * escala, y + py * escala);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function desenharTomada() {
  if (!tomada) return;
  const x = tomada.x;
  ctx.save();
  ctx.strokeStyle = COR.tinta;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  // lado e topo (para parecer 3D, como no desenho)
  ctx.fillStyle = '#d6dadd';
  ctx.beginPath();
  ctx.moveTo(x + 96, 80); ctx.lineTo(x + 150, 40); ctx.lineTo(x + 150, 430); ctx.lineTo(x + 96, 468);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8ebed';
  ctx.beginPath();
  ctx.moveTo(x, 80); ctx.lineTo(x + 54, 40); ctx.lineTo(x + 150, 40); ctx.lineTo(x + 96, 80);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // frente
  ctx.fillStyle = '#f7f7f7';
  ctx.beginPath();
  ctx.rect(x, 80, 96, 388);
  ctx.fill(); ctx.stroke();

  BURACOS_Y.forEach((cy, i) => {
    const cx = x + 48;
    // o buraco certo brilha
    if (i === tomada.certo) {
      ctx.save();
      ctx.shadowColor = COR.amarelo;
      ctx.shadowBlur = 20 + Math.sin(frame * 0.15) * 12;
      ctx.strokeStyle = COR.amarelo;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // buracos e pontinhos teal
    ctx.fillStyle = COR.teal;
    ctx.fillRect(cx - 13, cy - 13, 5, 26);
    ctx.fillRect(cx + 8, cy - 13, 5, 26);
    ctx.beginPath();
    for (const [dx, dy] of [[-27, 0], [27, 0], [0, 0], [0, 26]]) {
      ctx.moveTo(cx + dx + 3, cy + dy);
      ctx.arc(cx + dx, cy + dy, 3, 0, Math.PI * 2);
    }
    ctx.fill();
  });
  ctx.restore();
}

function desenharCoracao(x, y, cheio) {
  ctx.save();
  ctx.fillStyle = cheio ? COR.coracao : 'rgba(0,0,0,0.08)';
  ctx.strokeStyle = COR.tinta;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + 10);
  ctx.bezierCurveTo(x - 4, y - 6, x - 22, y - 4, x - 18, y + 10);
  ctx.bezierCurveTo(x - 14, y + 22, x - 4, y + 28, x, y + 34);
  ctx.bezierCurveTo(x + 4, y + 28, x + 14, y + 22, x + 18, y + 10);
  ctx.bezierCurveTo(x + 22, y - 4, x + 4, y - 6, x, y + 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function desenharHUD() {
  for (let i = 0; i < VIDAS; i++) desenharCoracao(40 + i * 50, 14, i < vidas);

  // tempo de Super que falta
  if (superT > 0 && estado !== 'ganhou') {
    ctx.fillStyle = COR.tinta;
    ctx.font = 'bold 24px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('⚡ SUPER ' + Math.ceil(superT / 60), 190, 42);
  }

  // barra até à tomada (desaparece quando a tomada chega)
  if (tomada) return desenharPontos();
  const progresso = Math.min(tempo / DURACAO, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(620, 26, 280, 14);
  ctx.fillStyle = COR.teal;
  ctx.fillRect(620, 26, 280 * progresso, 14);
  ctx.strokeStyle = COR.tinta;
  ctx.lineWidth = 2;
  ctx.strokeRect(620, 26, 280, 14);
  ctx.font = '22px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText('🔌', 905, 42);
  desenharPontos();
}

function desenharPontos() {
  // pontuação com 6 algarismos, como no desenho (000145)
  ctx.font = 'bold 38px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.lineWidth = 6;
  ctx.strokeStyle = COR.tinta;
  const txt = String(Math.floor(pontos)).padStart(6, '0');
  ctx.strokeText(txt, 24, 522);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(txt, 24, 522);
}

function desenharEfeitos() {
  for (const f of faiscas) {
    ctx.globalAlpha = Math.min(f.vida / 30, 1);
    ctx.fillStyle = f.cor;
    ctx.fillRect(f.x - 3, f.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui';
  for (const t of textos) {
    ctx.globalAlpha = Math.min(t.vida / 20, 1);
    ctx.lineWidth = 5;
    ctx.strokeStyle = COR.tinta;
    ctx.strokeText(t.txt, t.x, t.y);
    ctx.fillStyle = t.cor;
    ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

// a seta redonda do desenho (botão de jogar outra vez)
function desenharBotaoRecomecar() {
  const { x, y, r } = BOTAO;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = COR.tinta;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const inicio = -0.3 * Math.PI;
  const fim = 1.35 * Math.PI;
  ctx.lineCap = 'round';
  for (const [largura, cor] of [[18, COR.tinta], [11, COR.teal]]) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = largura;
    ctx.beginPath();
    ctx.arc(x, y, 28, inicio, fim);
    ctx.stroke();
  }
  // ponta da seta, virada no sentido do arco
  const px = x + 28 * Math.cos(fim);
  const py = y + 28 * Math.sin(fim);
  const tx = -Math.sin(fim);
  const ty = Math.cos(fim);
  ctx.fillStyle = COR.teal;
  ctx.strokeStyle = COR.tinta;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + tx * 16, py + ty * 16);
  ctx.lineTo(px - ty * 14, py + tx * 14);
  ctx.lineTo(px + ty * 14, py - tx * 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function caixaMensagem(altura) {
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.strokeStyle = COR.tinta;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 300, H / 2 - altura / 2, 600, altura, 20);
  ctx.fill();
  ctx.stroke();
}

function desenharEcras() {
  ctx.textAlign = 'center';
  ctx.fillStyle = COR.tinta;

  if (estado === 'inicio') {
    caixaMensagem(400);
    ctx.fillStyle = COR.tinta;
    ctx.font = 'bold 52px system-ui';
    ctx.fillText('Connector-game ⚡', W / 2, 135);
    ctx.font = '24px system-ui';
    ctx.fillText('↑ ↓ ou W S para voar  ·  liga a ficha no buraco que brilha!', W / 2, 180);

    // a legenda do desenho: Garfo = ✗, Água = ✗, Super = ✓
    desenharGarfo({ x: 260, y: 240 });
    desenharAgua({ x: 480, y: 238 });
    desenharRaio({ x: 690, y: 238 });
    ctx.font = 'bold 22px system-ui';
    ctx.fillStyle = COR.tinta;
    ctx.fillText('Garfo', 320, 310);
    ctx.fillText('Água', 480, 310);
    ctx.fillText('Super', 690, 310);
    ctx.font = 'bold 34px system-ui';
    ctx.fillStyle = COR.vermelho;
    ctx.fillText('✗', 320, 340);
    ctx.fillText('✗', 480, 340);
    ctx.fillStyle = COR.relvaEscura;
    ctx.fillText('✓', 690, 340);
    ctx.font = '18px system-ui';
    ctx.fillStyle = COR.tinta;
    ctx.fillText('+100 pontos e 4 s invencível', 690, 362);

    ctx.font = 'bold 26px system-ui';
    ctx.fillText('Carrega Espaço para começar', W / 2, 420);
  }

  if (estado === 'perdeu' || estado === 'ganhou') {
    caixaMensagem(330);
    ctx.fillStyle = estado === 'ganhou' ? COR.relvaEscura : COR.vermelho;
    ctx.font = 'bold 56px system-ui';
    ctx.fillText(estado === 'ganhou' ? 'LIGADO! ⚡' : 'Perdeste! 😵', W / 2, 180);
    ctx.fillStyle = COR.tinta;
    ctx.font = 'bold 30px system-ui';
    ctx.fillText('Pontos: ' + Math.floor(pontos), W / 2, 240);
    ctx.font = '20px system-ui';
    ctx.fillText('Joga outra vez (ou carrega Espaço)', W / 2, 290);
    desenharBotaoRecomecar();
  }
}

function desenhar() {
  ctx.save();
  if (abanarT > 0) ctx.translate((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
  desenharFundo();
  desenharTomada();
  desenharCabo();
  for (const o of objetos) {
    if (o.tipo === 'garfo') desenharGarfo(o);
    else if (o.tipo === 'agua') desenharAgua(o);
    else desenharRaio(o);
  }
  desenharFicha();
  desenharEfeitos();
  ctx.restore();
  if (estado !== 'inicio') desenharHUD();
  desenharEcras();
}

// ---- Ciclo do jogo ----
let ultimo = performance.now();
function ciclo(agora) {
  // dt = quantos "frames de 1/60 s" passaram (assim o jogo corre igual em ecrãs de 60 ou 120 Hz)
  const dt = Math.min((agora - ultimo) / (1000 / 60), 3);
  ultimo = agora;
  atualizar(dt);
  desenhar();
  requestAnimationFrame(ciclo);
}

comecar();
estado = 'inicio';  // prepara tudo mas espera pelo Espaço
requestAnimationFrame(ciclo);
