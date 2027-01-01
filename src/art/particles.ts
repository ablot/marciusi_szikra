export interface RainParticle {
  x: number;
  y: number;
  speed: number;
  len: number;
}

export interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export class WeatherSystem {
  rain: RainParticle[] = [];
  sparks: FloatingParticle[] = [];

  constructor(count = 65) {
    for (let i = 0; i < count; i++) {
      this.rain.push({
        x: Math.random() * 1280,
        y: Math.random() * 800,
        speed: 260 + Math.random() * 180,
        len: 8 + Math.random() * 10,
      });
    }
  }

  update(dt: number, width: number, height: number, isRainy: boolean): void {
    if (isRainy) {
      for (const r of this.rain) {
        r.x -= r.speed * 0.22 * dt;
        r.y += r.speed * dt;
        if (r.y > height + 20) {
          r.y = -20;
          r.x = Math.random() * (width + 140);
        }
        if (r.x < -40) r.x = width + 20;
      }
    }
    this.sparks = this.sparks.filter((s) => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      return s.life > 0;
    });
  }

  drawRain(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(195, 218, 232, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const r of this.rain) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.len * 0.22, r.y + r.len);
    }
    ctx.stroke();
    ctx.restore();
  }
}
