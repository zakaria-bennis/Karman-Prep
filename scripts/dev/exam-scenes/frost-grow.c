// Grows window frost: ferns of ice that branch, branch again, and stop where they meet each other.
//   frost-grow <wide> <tall> <out.raw> < ferns.txt     each line of ferns.txt: x y angle bend start vigor
// Lengths are in pixels of the finished picture; it is drawn twice as fine. Out come two planes of floats: how
// thick the ice is, and when it came. frost.py turns them into the scene's pictures.
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define FINE 2
#define MANY 600000
typedef struct { float x, y, way, bend, speed, life, since, next, len, wide; int level, id, parent, side; } Tip;
static const float WIDE[4] = {3.5f, 2.35f, 1.6f, 1.15f}, TALL[4] = {1.0f, 0.66f, 0.42f, 0.26f};
static int W, H, count, ids = 1;
static float *ice, *when_; static int *who; static Tip *tips;
static uint32_t seed = 20260117;
static float rnd(void) { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; return (seed & 0xffffff) / 16777216.0f; }
static float bell(void) { return (rnd() + rnd() + rnd() - 1.5f) * 1.15f; }

// a ridge like a roof: two flat sides that meet in an edge, as ice crystals have
static void stamp(float x0, float y0, float x1, float y1, float wide, float tall, float now) {
  float r = wide * FINE; x0 *= FINE; y0 *= FINE; x1 *= FINE; y1 *= FINE;
  int ax = fmaxf(0, fminf(x0, x1) - r), bx = fminf(W - 1, fmaxf(x0, x1) + r + 1), ay = fmaxf(0, fminf(y0, y1) - r), by = fminf(H - 1, fmaxf(y0, y1) + r + 1);
  float dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy + 1e-6f;
  for (int y = ay; y <= by; y++) for (int x = ax; x <= bx; x++) {
    float k = ((x - x0) * dx + (y - y0) * dy) / l2; k = k < 0 ? 0 : k > 1 ? 1 : k;
    float d = hypotf(x - x0 - k * dx, y - y0 - k * dy) / r; if (d >= 1) continue;
    float h = tall * (1 - d); int i = y * W + x;
    if (h > ice[i]) ice[i] = h;
    if (now < when_[i]) when_[i] = now;
  }
}
static int taken(float x, float y, const Tip *t) {
  int i = (int)(x * FINE), j = (int)(y * FINE); if (i < 0 || j < 0 || i >= W || j >= H) return 0;
  int w = who[j * W + i]; return w && w != t->id && (w != t->parent || t->len > 7);
}
static void add(Tip t) { if (count < MANY) { t.id = ids++; tips[count++] = t; } }

int main(int n, char **a) {
  if (n < 4) return 1;
  int w = atoi(a[1]), h = atoi(a[2]); W = w * FINE; H = h * FINE; if (n > 4) seed = atoi(a[4]);
  ice = calloc(W * H, 4); when_ = malloc(4L * W * H); who = calloc(W * H, 4); tips = malloc(sizeof(Tip) * MANY);
  for (int i = 0; i < W * H; i++) when_[i] = 1e9;
  float ferns[64][6]; int many = 0;
  while (many < 64 && scanf("%f %f %f %f %f %f", ferns[many], ferns[many] + 1, ferns[many] + 2, ferns[many] + 3, ferns[many] + 4, ferns[many] + 5) == 6) many++;
  for (float now = 0; now < 1400; now += 1) {
    for (int f = 0; f < many; f++) if (ferns[f][4] >= now && ferns[f][4] < now + 1) {
      float *p = ferns[f];
      add((Tip){.x = p[0] * w, .y = p[1] * h, .way = p[2] * M_PI / 180, .bend = p[3] / 1000, .speed = 1.0f * p[5], .life = 620 * p[5], .next = 5, .wide = 1, .since = now});
    }
    for (int k = 0; k < count; k++) {
      Tip t = tips[k]; if (t.life <= 0) continue;
      // a crystal does not bend evenly: it runs straight, then turns a little
      float step = t.speed; t.way += t.bend * step + (t.level < 2 ? 0.010f : 0.02f) * bell();
      if (t.level == 0) t.bend += 0.00012f * bell();
      if (t.level) t.bend *= 0.992f;
      float nx = t.x + cosf(t.way) * step, ny = t.y + sinf(t.way) * step, clear = t.level < 2 ? 3.2f : 1.9f;
      int stop = 0;
      for (int s = -1; s <= 1; s++) { float v = t.way + s * 0.55f; if (taken(nx + cosf(v) * clear, ny + sinf(v) * clear, &t)) stop = 1; }
      if (nx < -40 || ny < -40 || nx > w + 40 || ny > h + 40) stop = 1;
      if (stop) { tips[k].life = 0; continue; }
      float left = fminf(1, t.life / (t.level == 0 ? 160 : t.level == 1 ? 60 : 14)), thick = t.wide * (0.42f + 0.58f * left) * fminf(1, 0.5f + t.len / 12);
      stamp(t.x, t.y, nx, ny, WIDE[t.level] * thick, TALL[t.level] * thick * (0.72f + 0.42f * rnd()), now);
      for (float s = 0; s <= step; s += 0.4f) { int i = (t.x + cosf(t.way) * s) * FINE, j = (t.y + sinf(t.way) * s) * FINE; if (i >= 0 && j >= 0 && i < W && j < H && !who[j * W + i]) who[j * W + i] = t.id; }
      t.x = nx; t.y = ny; t.len += step; t.life -= step; t.next -= step;
      if (t.next <= 0 && t.level < 3) {
        float gap[3] = {13, 7.0f, 4.6f}, open[3] = {0.80f, 0.86f, 0.95f};
        t.next = gap[t.level] * (0.72f + 0.56f * rnd());
        for (int side = -1; side <= 1; side += 2) {
          if (rnd() < (t.level == 0 ? 0.06f : 0.12f)) continue;
          int strong = t.level == 0 && rnd() < 0.2f; float vigor = strong ? 1.15f : 0.42f + 0.6f * rnd();
          Tip c = {.x = t.x, .y = t.y, .level = t.level + 1, .parent = t.id, .side = side, .since = now};
          c.way = t.way + side * open[t.level] * (0.86f + 0.28f * rnd());
          // branches lean after the stem they come from
          c.bend = -side * (t.level == 0 ? 0.0042f : 0.003f) * (0.5f + rnd()) + (t.level == 0 ? t.bend * 0.6f : 0);
          c.speed = t.speed * (t.level == 0 ? 0.74f : t.level == 1 ? 0.5f : 0.42f) * vigor;
          c.life = (t.level == 0 ? 170 : t.level == 1 ? 34 : 7.5f) * vigor * (0.6f + 0.6f * rnd()); c.wide = (strong ? 1.25f : 0.8f + 0.3f * rnd()) * t.wide;
          c.next = gap[c.level < 3 ? c.level : 2] * (0.6f + 0.5f * rnd()); add(c);
        }
      }
      tips[k] = t;
    }
  }
  FILE *f = fopen(a[3], "wb"); fwrite(ice, 4, W * H, f); fwrite(when_, 4, W * H, f); fclose(f);
  fprintf(stderr, "%d branches\n", count); return 0;
}
