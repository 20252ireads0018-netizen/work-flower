// O escritorzinho em pixel art. Desenhado com retângulos numa grade de 40x36 "pixels".
// Uso: const w = new PixelWriter(canvas, 4); w.set('writing'); w.start();
(function (root) {
  const GW = 40, GH = 36;
  const C = {
    o: '#1b1520', skin: '#f2c79b', skinD: '#d39a6a', hair: '#4a2c2a', beret: '#b3263a', beretD: '#7d1a29',
    shirt: '#3d5a80', shirtD: '#2b4160', pants: '#2b2233', desk: '#9a6440', deskD: '#62391f', deskL: '#b97c52',
    paper: '#fffdf5', paperD: '#e2d8c8', ink: '#2b2233', quill: '#f5f0e6', quillD: '#c9bfae', cheek: '#e8788c',
    chair: '#6b4a35', chairD: '#4a3223', z: '#8f97c9', spark: '#f0c040', cup: '#e9e2d6', coffee: '#6b3e26', steam: '#cfc8bd',
    bg: '#2a2f45', bgD: '#1f2335', bgL: '#3a405c', wall: '#e9dcc4', wallD: '#d6c5a6', floor: '#8a6a4f', floorD: '#6e533d',
    book1: '#b3263a', book2: '#3d5a80', book3: '#d9a441', book4: '#4f8a3c', shelf: '#6b4a35', night: '#1b2140', nightL: '#2c3566', moon: '#f6eebd', star: '#fff8d6', frame: '#5b4636',
  };

  class PixelWriter {
    constructor(canvas, scale = 4) {
      this.cv = canvas; this.s = scale;
      canvas.width = GW * scale; canvas.height = GH * scale;
      this.g = canvas.getContext('2d'); this.g.imageSmoothingEnabled = false;
      this.C = { ...C }; this.estilo = { chapeu: 'boina', cabelo: 'curto', roupa: 'lisa' }; this.view = 'side'; this.bg = 'none'; this.bgColor = '#2a2f45'; this.mirror = false; this.state = 'idle'; this.t = 0; this.lines = 0; this.blinkAt = 40; this.timer = null; this.since = 0;
    }
    // aparência: { beret, shirt, hair, skin, desk } (cores #rrggbb); tons escuros saem sozinhos
    setColors(cores = {}) {
      this.C = { ...C };
      const escurecer = (h, f = 0.7) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');
      const ok = (h) => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h);
      if (ok(cores.beret)) { this.C.beret = cores.beret; this.C.beretD = escurecer(cores.beret); }
      if (ok(cores.shirt)) { this.C.shirt = cores.shirt; this.C.shirtD = escurecer(cores.shirt); }
      if (ok(cores.hair)) this.C.hair = cores.hair;
      if (ok(cores.skin)) { this.C.skin = cores.skin; this.C.skinD = escurecer(cores.skin, 0.82); }
      if (ok(cores.desk)) { this.C.desk = cores.desk; this.C.deskD = escurecer(cores.desk, 0.62); this.C.deskL = '#' + [1, 3, 5].map((i) => Math.round(parseInt(cores.desk.slice(i, i + 2), 16) * 0.8 + 255 * 0.2).toString(16).padStart(2, '0')).join(''); }
      this.draw();
    }
    // estilo: { chapeu: boina|nenhum|cartola|gorro, cabelo: curto|longo|coque|careca, roupa: lisa|listrada|xadrez|suspensorio }
    setEstilo(e = {}) {
      const um = (v, l) => (l.includes(v) ? v : l[0]);
      this.estilo = { chapeu: um(e.chapeu, ['boina', 'nenhum', 'cartola', 'gorro']), cabelo: um(e.cabelo, ['curto', 'longo', 'coque', 'careca']), roupa: um(e.roupa, ['lisa', 'listrada', 'xadrez', 'suspensorio']) };
      this.draw();
    }
    // chapéu sobre a cabeça (hx, hy = canto da cabeça; w = largura da cabeça)
    chapeu(hx, hy, w) {
      const ch = this.estilo.chapeu, meio = hx + Math.floor(w / 2) - 1;
      if (this.estilo.cabelo === 'coque' && ch === 'nenhum') { this.r(meio, hy - 3, 4, 3, 'o'); this.r(meio + 1, hy - 2, 2, 2, 'hair'); }
      if (ch === 'nenhum') return;
      if (ch === 'cartola') { this.r(hx + 1, hy - 5, w - 2, 5, 'o'); this.r(hx + 2, hy - 4, w - 4, 3, 'beret'); this.r(hx + 2, hy - 2, w - 4, 1, 'beretD'); this.r(hx - 1, hy - 1, w + 2, 2, 'o'); this.r(hx, hy - 1, w, 1, 'beretD'); return; }
      if (ch === 'gorro') { this.r(hx - 1, hy - 2, w + 2, 5, 'o'); this.r(hx, hy - 1, w, 3, 'beret'); this.r(hx, hy + 1, w, 1, 'beretD'); this.r(meio, hy - 4, 3, 2, 'o'); this.px(meio + 1, hy - 3, 'paper'); return; }
      this.r(hx - 1, hy - 2, w + 2, 4, 'o'); this.r(hx, hy - 1, w, 2, 'beret'); this.r(hx, hy + 1, w, 1, 'beretD'); this.r(hx + 5, hy - 3, 2, 1, 'o');
    }
    // cabelo comprido caindo dos lados (lado: 'frente', 'costas' ou 'perfil')
    cabeloLongo(hx, hy, lado) {
      if (this.estilo.cabelo !== 'longo') return;
      if (lado === 'frente') { this.r(hx, hy + 4, 2, 10, 'o'); this.r(hx + 1, hy + 4, 1, 9, 'hair'); this.r(hx + 10, hy + 4, 2, 10, 'o'); this.r(hx + 10, hy + 4, 1, 9, 'hair'); }
      else if (lado === 'costas') { this.r(hx, hy + 8, 12, 6, 'o'); this.r(hx + 1, hy + 8, 10, 5, 'hair'); }
      else { this.r(hx, hy + 2, 4, 12, 'o'); this.r(hx + 1, hy + 2, 3, 11, 'hair'); }
    }
    // vista: 'side' (de lado, olhando para a direita), 'other' (de lado, para a esquerda), 'front' (de frente), 'back' (de costas)
    setView(v) { this.view = ['side', 'other', 'front', 'back'].includes(v) ? v : 'side'; this.draw(); }
    // fundo: 'none' (transparente), 'color' (cor lisa), 'room' (quarto), 'library' (estante), 'night' (janela à noite)
    setBackground(bg, color) {
      this.bg = ['none', 'color', 'room', 'library', 'night'].includes(bg) ? bg : 'none';
      if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) this.bgColor = color;
      this.draw();
    }
    set(state) { if (state !== this.state) { this.state = state; this.since = this.t; } }
    // progresso da folha (0..1): as linhas de tinta crescem conforme a contagem
    setProgress(p) { this.lines = Math.max(0, Math.min(1, p)); }
    start(fps = 10) { this.stop(); this.timer = setInterval(() => this.step(), 1000 / fps); this.step(); }
    stop() { clearInterval(this.timer); }
    step() { this.t++; this.draw(); }

    r(x, y, w, h, c) {
      if (c === 'hair' && this.estilo.cabelo === 'careca') c = 'skin';
      if (c === 'shirt' && this.estilo.roupa !== 'lisa') return this.estampa(x, y, w, h);
      this.rr(x, y, w, h, c);
    }
    estampa(x, y, w, h) {
      const e = this.estilo.roupa;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const X = x + i, Y = y + j;
        let c = 'shirt';
        if (e === 'listrada' && Y % 2 === 0) c = 'shirtD';
        else if (e === 'xadrez' && (Math.floor(X / 2) + Math.floor(Y / 2)) % 2) c = 'shirtD';
        else if (e === 'suspensorio' && w >= 9 && (i === 2 || i === w - 3)) c = 'o';
        this.rr(X, Y, 1, 1, c);
      }
    }
    rr(x, y, w, h, c) { if (this.mirror) x = GW - x - w; this.g.fillStyle = this.C[c] || c; this.g.fillRect(x * this.s, y * this.s, w * this.s, h * this.s); }
    px(x, y, c) { this.r(x, y, 1, 1, c); }

    draw() {
      this.g.clearRect(0, 0, this.cv.width, this.cv.height);
      this.mirror = false;
      this.drawBackground();
      const v = this.view;
      if (v === 'front') this.drawFront();
      else if (v === 'back') this.drawBack();
      else { this.mirror = v === 'other'; this.drawSide(); this.mirror = false; }
    }

    drawBackground() {
      const b = this.bg, t = this.t;
      if (b === 'none') return;
      if (b === 'color') { this.r(0, 0, GW, GH, this.bgColor); return; }
      if (b === 'room') {
        this.r(0, 0, GW, 30, 'wall'); for (let x = 2; x < GW; x += 6) this.r(x, 0, 1, 30, 'wallD');
        this.r(0, 29, GW, 1, 'frame'); this.r(0, 30, GW, 6, 'floor'); for (let x = 0; x < GW; x += 8) this.r(x, 30, 1, 6, 'floorD');
        // quadro na parede
        this.r(28, 4, 9, 7, 'frame'); this.r(29, 5, 7, 5, 'bgL'); this.r(30, 7, 3, 3, 'book4'); this.r(33, 8, 2, 2, 'book3');
        return;
      }
      if (b === 'library') {
        this.r(0, 0, GW, GH, 'shelf');
        const cores = ['book1', 'book2', 'book3', 'book4', 'bgL'];
        for (const y of [2, 12, 22]) {
          this.r(0, y + 8, GW, 1, 'o');
          let x = 1, i = y;
          while (x < GW - 1) { const w = 1 + (i % 2), h = 6 + (i % 3); this.r(x, y + 8 - h, w, h, cores[i % cores.length]); x += w + (i % 5 === 0 ? 1 : 0); i += 3; }
        }
        return;
      }
      if (b === 'night') {
        this.r(0, 0, GW, GH, 'wall');
        this.r(3, 2, 34, 22, 'frame'); this.r(4, 3, 32, 20, 'night'); this.r(4, 15, 32, 8, 'nightL');
        this.r(28, 5, 4, 4, 'moon'); this.r(28, 5, 1, 1, 'night'); this.r(31, 8, 1, 1, 'night');
        for (const [x, y, k] of [[7, 5, 0], [12, 9, 3], [18, 4, 5], [23, 11, 2], [9, 13, 6], [34, 12, 1]]) if ((t + k * 3) % 20 < 15) this.px(x, y, 'star');
        this.r(19, 3, 1, 20, 'frame'); this.r(4, 13, 32, 1, 'frame');
        this.r(0, 30, GW, 6, 'floor');
      }
    }

    // ---------- de frente: o escritor olha para você, a mesa fica na frente dele ----------
    drawFront() {
      const st = this.state, t = this.t, f = t % 4;
      const sleep = st === 'sleep', think = st === 'thinking', party = st === 'celebrate', write = st === 'writing';
      const bob = write ? (f === 1 ? -1 : 0) : party ? (t % 6 < 3 ? -2 : 0) : 0;
      const breathe = !write && !party && Math.floor(t / 8) % 2 ? 1 : 0;
      // encosto da cadeira atrás
      this.r(9, 13, 22, 12, 'o'); this.r(10, 14, 20, 10, 'chair'); this.r(10, 14, 20, 1, 'chairD');
      // corpo
      this.r(11, 16 + bob + breathe, 18, 10, 'o'); this.r(12, 17 + bob + breathe, 16, 9, 'shirt'); this.r(19, 17 + bob + breathe, 2, 4, 'shirtD');
      // cabeça
      const hx = 14, hy = 4 + bob + (sleep ? 8 : 0);
      this.r(hx, hy, 12, 12, 'o'); this.r(hx + 1, hy + 1, 10, 10, 'skin');
      this.r(hx + 1, hy + 1, 10, 3, 'hair'); this.r(hx + 1, hy + 4, 1, 5, 'hair'); this.r(hx + 10, hy + 4, 1, 5, 'hair');
      this.cabeloLongo(hx, hy, 'frente'); this.chapeu(hx, hy, 12);
      const blink = !sleep && (t % 50 >= this.blinkAt && t % 50 < this.blinkAt + 2);
      const ey = hy + (think ? 4 : write ? 6 : 5), olhoX = think ? 1 : 0;
      for (const ex of [hx + 3, hx + 7]) {
        if (sleep || blink) this.r(ex, ey + 1, 2, 1, 'o');
        else if (party) { this.px(ex, ey, 'o'); this.px(ex + 1, ey - 1, 'o'); }
        else this.r(ex + olhoX, ey, 1 + (write ? 0 : 1), 2 - (write ? 1 : 0), 'o');
      }
      this.px(hx + 2, hy + 8, 'cheek'); this.px(hx + 9, hy + 8, 'cheek');
      if (party) { this.r(hx + 4, hy + 9, 4, 2, 'o'); this.r(hx + 5, hy + 10, 2, 1, 'cheek'); }
      else if (think) this.px(hx + 6, hy + 9, 'o');
      else if (!sleep) this.r(hx + 5, hy + 9, 2, 1, 'o');
      this.px(hx + 5, hy + 7, 'skinD');
      // mesa na frente
      this.r(1, 24, 38, 3, 'o'); this.r(2, 24, 36, 1, 'deskL'); this.r(2, 25, 36, 1, 'desk');
      this.r(2, 27, 36, 7, 'o'); this.r(3, 27, 34, 6, 'desk'); this.r(3, 32, 34, 1, 'deskD');
      this.r(3, 34, 3, 2, 'deskD'); this.r(34, 34, 3, 2, 'deskD');
      // folha (vista de cima) com as linhas
      this.r(13, 22, 14, 3, 'o'); this.r(14, 22, 12, 2, 'paper');
      const slots = []; for (const y of [22, 23]) for (let x = 15; x < 25; x++) if ((x - 15) % 4 !== 3) slots.push([x, y]);
      const total = Math.min(slots.length, Math.round(this.lines * slots.length) + (write ? f % 2 : 0));
      for (let i = 0; i < total; i++) this.px(slots[i][0], slots[i][1], 'ink');
      // xícara
      this.r(31, 20, 4, 4, 'o'); this.r(32, 21, 2, 3, 'cup'); this.r(32, 21, 2, 1, 'coffee'); this.px(35, 21, 'o');
      if (!sleep) { const sx = t % 8 < 4 ? 32 : 33; this.px(sx, 18 - (t % 4 < 2 ? 0 : 1), 'steam'); }
      // braços
      if (party) {
        for (const [x, d] of [[9, -1], [28, 1]]) { this.r(x, 7 + bob, 3, 11, 'o'); this.r(x + 1, 8 + bob, 1, 9, 'shirt'); this.r(x, 5 + bob, 3, 3, 'skin'); }
        this.r(30, 0 + bob, 1, 5, 'quill');
      } else if (sleep) {
        this.r(10, 21, 20, 3, 'o'); this.r(11, 22, 18, 1, 'shirt');
      } else {
        // braço esquerdo apoiado
        this.r(10, 20, 4, 4, 'o'); this.r(11, 21, 2, 2, 'shirt'); this.r(13, 22, 3, 2, 'skin');
        if (think) { this.r(25, 14, 3, 8, 'o'); this.r(26, 15, 1, 6, 'shirt'); this.r(23, 13, 4, 3, 'skin'); this.r(28, 7, 1, 6, 'quill'); }
        else {
          const hxp = write ? [19, 21, 23, 21][f] : 21;
          this.r(26, 19, 3, 5, 'o'); this.r(27, 20, 1, 3, 'shirt'); this.r(hxp, 22, 5, 1, 'o'); this.r(hxp + 1, 21, 3, 2, 'skin');
          for (let i = 0; i < 5; i++) this.px(hxp + 2 + Math.floor(i / 3), 20 - i, i > 1 ? 'quill' : 'quillD');
        }
      }
      this.balloons(think, sleep, party, 26, 2, 28, 12);
    }

    // ---------- de costas: a mesa fica à frente dele, longe de você ----------
    drawBack() {
      const st = this.state, t = this.t, f = t % 4;
      const sleep = st === 'sleep', think = st === 'thinking', party = st === 'celebrate', write = st === 'writing';
      const bob = write ? (f === 1 ? -1 : 0) : party ? (t % 6 < 3 ? -2 : 0) : 0;
      // mesa ao fundo
      this.r(4, 18, 32, 3, 'o'); this.r(5, 18, 30, 1, 'deskL'); this.r(5, 19, 30, 1, 'desk');
      this.r(6, 21, 2, 12, 'deskD'); this.r(32, 21, 2, 12, 'deskD');
      this.r(28, 14, 4, 4, 'o'); this.r(29, 15, 2, 3, 'cup');
      if (!sleep) { const sx = t % 8 < 4 ? 29 : 30; this.px(sx, 12 - (t % 4 < 2 ? 0 : 1), 'steam'); }
      this.r(8, 16, 7, 2, 'paper'); this.r(8, 17, 7, 1, 'paperD');
      // cabeça (nuca)
      const hx = 14, hy = 4 + bob + (sleep ? 6 : 0) + (think ? 0 : 0);
      // braços
      if (party) {
        for (const x of [10, 27]) { this.r(x, 6 + bob, 3, 11, 'o'); this.r(x + 1, 7 + bob, 1, 9, 'shirt'); this.r(x, 4 + bob, 3, 3, 'skin'); }
      } else if (!sleep) {
        const ex = write ? [26, 27, 26, 25][f] : 26;
        this.r(10, 17, 3, 6, 'o'); this.r(11, 18, 1, 4, 'shirt');
        if (think) { this.r(26, 11, 3, 8, 'o'); this.r(27, 12, 1, 6, 'shirt'); this.r(25, 10, 3, 3, 'skin'); }
        else { this.r(ex, 16 + bob, 3, 7, 'o'); this.r(ex + 1, 17 + bob, 1, 5, 'shirt'); }
      }
      // corpo (costas)
      this.r(12, 16 + bob, 16, 11, 'o'); this.r(13, 17 + bob, 14, 10, 'shirt'); this.r(19, 17 + bob, 2, 9, 'shirtD');
      this.r(hx, hy, 12, 12, 'o'); this.r(hx + 1, hy + 1, 10, 10, 'hair'); this.r(hx + 1, hy + 9, 10, 1, 'skinD');
      this.r(hx - 1, hy + 5, 1, 3, 'o'); this.r(hx + 12, hy + 5, 1, 3, 'o'); this.px(hx - 1, hy + 6, 'skin'); this.px(hx + 12, hy + 6, 'skin');
      this.cabeloLongo(hx, hy, 'costas'); this.chapeu(hx, hy, 12);
      // encosto da cadeira na frente
      this.r(10, 22, 20, 10, 'o'); this.r(11, 23, 18, 8, 'chair'); this.r(11, 23, 18, 1, 'chairD');
      this.r(11, 32, 2, 4, 'chairD'); this.r(27, 32, 2, 4, 'chairD');
      this.balloons(think, sleep, party, 27, 2, 29, 10);
    }

    balloons(think, sleep, party, tx, ty, zx, zy) {
      const t = this.t;
      if (think) { const n = Math.floor(t / 5) % 4; for (let i = 0; i < n; i++) this.r(tx + i * 3, ty + 2, 2, 2, 'o'); }
      if (sleep) {
        const zz = (x, y, s) => { this.r(x, y, s, 1, 'z'); for (let i = 1; i < s - 1; i++) this.px(x + s - 1 - i, y + i, 'z'); this.r(x, y + s - 1, s, 1, 'z'); };
        const k = t % 24;
        zz(zx, zy - Math.floor(k / 4), 3);
        if (k > 8) zz(zx + 4, zy - 3 - Math.floor((k - 8) / 4), 4);
      }
      if (party) {
        const on = t % 4 < 2;
        for (const [x, y] of [[2, 4], [33, 3], [36, 10], [4, 14]]) {
          if (on) { this.px(x, y, 'spark'); this.px(x - 1, y, 'spark'); this.px(x + 1, y, 'spark'); this.px(x, y - 1, 'spark'); this.px(x, y + 1, 'spark'); }
          else this.px(x, y, 'spark');
        }
      }
    }

    drawSide() {
      const g = this.g, st = this.state, t = this.t;
      const f = t % 4;
      const sleep = st === 'sleep', think = st === 'thinking', party = st === 'celebrate', write = st === 'writing';
      const bob = write ? (f === 1 ? -1 : 0) : party ? (t % 6 < 3 ? -2 : 0) : (Math.floor(t / 10) % 2 ? 0 : 0);
      const breathe = !write && !party && Math.floor(t / 8) % 2 ? 1 : 0;

      // cadeira
      this.r(5, 15, 3, 17, 'o'); this.r(6, 16, 1, 16, 'chair');
      this.r(5, 27, 13, 3, 'o'); this.r(6, 28, 11, 1, 'chair');
      this.r(6, 30, 2, 6, 'chairD'); this.r(15, 30, 2, 6, 'chairD');

      // mesa
      this.r(19, 23, 21, 3, 'o'); this.r(20, 24, 19, 1, 'desk'); this.r(20, 23, 19, 1, 'deskL');
      this.r(22, 26, 2, 10, 'deskD'); this.r(36, 26, 2, 10, 'deskD');
      // xícara de café
      this.r(35, 19, 4, 4, 'o'); this.r(36, 20, 2, 3, 'cup'); this.px(36, 20, 'coffee'); this.px(37, 20, 'coffee'); this.px(39, 20, 'o'); this.px(39, 21, 'o');
      if (!sleep) { const sx = t % 8 < 4 ? 36 : 37; this.px(sx, 17 - (t % 4 < 2 ? 0 : 1), 'steam'); this.px(sx + 1, 15 - (t % 4 < 2 ? 0 : 1), 'steam'); }

      // folha com as linhas escritas
      this.r(23, 19, 11, 4, 'o'); this.r(24, 19, 9, 3, 'paper'); this.r(24, 22, 9, 1, 'paperD');
      this.r(22, 22, 13, 1, 'o');
      // duas linhas de tinta com espaços entre as "palavras"
      const slots = [];
      for (const y of [19, 21]) for (let x = 24; x < 33; x++) if ((x - 24) % 4 !== 3) slots.push([x, y]);
      const total = Math.min(slots.length, Math.round(this.lines * slots.length) + (write ? f % 2 : 0));
      for (let i = 0; i < total; i++) this.px(slots[i][0], slots[i][1], 'ink');

      // pernas
      this.r(11, 29, 12, 3, 'o'); this.r(12, 30, 10, 1, 'pants');
      this.r(20, 31, 3, 5, 'o'); this.r(21, 31, 1, 4, 'pants'); this.r(20, 34, 5, 2, 'o');

      const hy = 5 + bob + (sleep ? 7 : 0), hx = sleep ? 13 : 9;
      // corpo
      this.r(9, 17 + bob + breathe, 11, 12 - breathe, 'o'); this.r(10, 18 + bob + breathe, 9, 10 - breathe, 'shirt');
      this.r(10, 25 + bob, 9, 3, 'shirtD');

      // braço de trás (só aparece comemorando)
      if (party) { this.r(9, 9 + bob, 3, 9, 'o'); this.r(10, 10 + bob, 1, 7, 'shirt'); this.r(9, 8 + bob, 3, 2, 'skin'); }

      // cabeça
      this.r(hx, hy, 12, 12, 'o'); this.r(hx + 1, hy + 1, 10, 10, 'skin');
      this.r(hx + 1, hy + 2, 3, 7, 'hair'); this.r(hx + 1, hy + 1, 10, 2, 'hair');
      this.px(hx + 4, hy + 9, 'skinD');
      this.cabeloLongo(hx, hy, 'perfil');
      this.chapeu(hx, hy, 11);
      // rosto (olhando para a direita, para a folha)
      const blink = !sleep && (t % 50 >= this.blinkAt && t % 50 < this.blinkAt + 2);
      const ex = hx + 8, ey = hy + (think ? 4 : write ? 6 : 5);
      if (sleep || blink) this.r(ex - 1, ey + 1, 3, 1, 'o');
      else if (party) { this.px(ex - 1, ey, 'o'); this.px(ex, ey - 1, 'o'); this.px(ex + 1, ey, 'o'); }
      else this.r(ex, ey, 2, 2, 'o');
      this.px(ex - 1, hy + 8, 'cheek');
      // boca
      if (party) { this.r(hx + 8, hy + 9, 3, 2, 'o'); this.px(hx + 9, hy + 10, 'cheek'); }
      else if (think) this.px(hx + 9, hy + 9, 'o');
      else if (!sleep) this.r(hx + 8, hy + 9, 2, 1, 'o');
      // nariz
      this.r(hx + 11, hy + 6, 1, 2, 'o');

      // braço da frente + pena
      if (party) {
        this.r(17, 8 + bob, 3, 11, 'o'); this.r(18, 9 + bob, 1, 9, 'shirt'); this.r(17, 6 + bob, 3, 3, 'skin');
        this.r(19, 1 + bob, 1, 5, 'quill'); this.r(20, 1 + bob, 1, 3, 'quillD');
      } else if (think) {
        this.r(16, 17, 7, 3, 'o'); this.r(17, 18, 5, 1, 'shirt');
        this.r(20, 13, 3, 5, 'o'); this.r(21, 14, 1, 4, 'shirt'); this.r(19, 12, 4, 3, 'skin');
        this.r(23, 8, 1, 5, 'quill'); this.r(24, 8, 1, 3, 'quillD');
      } else if (sleep) {
        this.r(16, 19, 10, 3, 'o'); this.r(17, 20, 8, 1, 'shirt'); this.r(25, 19, 3, 3, 'skin');
        this.r(29, 18, 6, 1, 'quill'); this.px(34, 17, 'quillD');
      } else {
        const hxp = write ? [25, 27, 29, 27][f] : 26, hyp = write ? [19, 18, 19, 20][f] : 19;
        this.r(16, 19 + bob, hxp - 15, 3, 'o'); this.r(17, 20 + bob, hxp - 17, 1, 'shirt');
        this.r(hxp, hyp - 1, 3, 3, 'skin'); this.px(hxp + 2, hyp + 1, 'skinD');
        // pena inclinada
        this.px(hxp + 1, hyp + 2, 'ink');
        for (let i = 0; i < 6; i++) this.px(hxp + 2 + Math.floor(i / 2), hyp - 1 - i, i > 1 ? 'quill' : 'quillD');
        this.px(hxp + 5, hyp - 7, 'quill'); this.px(hxp + 4, hyp - 5, 'quillD');
      }

      // balões
      if (think) {
        const n = Math.floor(t / 5) % 4;
        for (let i = 0; i < n; i++) this.r(25 + i * 3, 4, 2, 2, 'o');
      }
      if (sleep) {
        const zz = (x, y, s) => { this.r(x, y, s, 1, 'z'); for (let i = 1; i < s - 1; i++) this.px(x + s - 1 - i, y + i, 'z'); this.r(x, y + s - 1, s, 1, 'z'); };
        const k = t % 24;
        zz(27, 13 - Math.floor(k / 4), 3);
        if (k > 8) zz(31, 10 - Math.floor((k - 8) / 4), 4);
      }
      if (party) {
        const on = t % 4 < 2;
        for (const [x, y] of [[2, 4], [30, 3], [36, 10], [25, 12]]) {
          if (on) { this.px(x, y, 'spark'); this.px(x - 1, y, 'spark'); this.px(x + 1, y, 'spark'); this.px(x, y - 1, 'spark'); this.px(x, y + 1, 'spark'); }
          else this.px(x, y, 'spark');
        }
      }
    }
  }
  PixelWriter.GW = GW; PixelWriter.GH = GH;
  root.PixelWriter = PixelWriter;
})(typeof window !== 'undefined' ? window : globalThis);
