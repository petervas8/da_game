/**
 * The on-screen controls: an HTML layer over the canvas, so it works on every screen without any
 * Phaser scene knowing about it. A floating stick on the left half, A/B/X/Y on the right, a menu
 * (Start) button, and shoulder buttons only when the running game uses them.
 *
 * The layer is appended to the game's parent element, so it stays visible in fullscreen (only the
 * fullscreen element's children are drawn).
 */
import type { ButtonId } from '@/core/contracts';
import { t } from '@/core/i18n';
import type { TouchController } from './controller';

const CSS = `
#aa-touch{position:fixed;inset:0;z-index:20;pointer-events:none;user-select:none;-webkit-user-select:none;
  -webkit-touch-callout:none;touch-action:none;font-family:system-ui,sans-serif;--b:clamp(56px,17vh,84px)}
#aa-touch *{box-sizing:border-box;-webkit-tap-highlight-color:transparent;touch-action:none}
#aa-touch .zone{position:absolute;left:0;top:0;width:50%;height:100%;pointer-events:auto}
#aa-touch .base,#aa-touch .thumb{position:absolute;border-radius:50%;pointer-events:none;opacity:0;transition:opacity .12s}
#aa-touch .base{width:104px;height:104px;margin:-52px 0 0 -52px;border:3px solid rgba(255,255,255,.45);background:rgba(24,20,31,.35)}
#aa-touch .thumb{width:52px;height:52px;margin:-26px 0 0 -26px;background:rgba(251,255,134,.7);border:3px solid rgba(24,20,31,.8)}
#aa-touch .idle{position:absolute;left:calc(56px + env(safe-area-inset-left));bottom:calc(56px + env(safe-area-inset-bottom));
  width:104px;height:104px;margin:0 0 -52px -52px;border-radius:50%;border:3px dashed rgba(255,255,255,.28);pointer-events:none}
#aa-touch.stick-on .idle{opacity:0}
#aa-touch .btn{position:absolute;pointer-events:auto;display:flex;align-items:center;justify-content:center;border-radius:50%;
  width:var(--b);height:var(--b);font-weight:800;font-size:calc(var(--b)*.42);color:#fff;
  background:rgba(24,20,31,.55);border:3px solid rgba(255,255,255,.55);text-shadow:0 2px 0 rgba(0,0,0,.6);
  transition:transform .05s,background .05s}
#aa-touch .btn.on{transform:scale(.9);background:rgba(251,255,134,.55)}
#aa-touch .pad{position:absolute;right:calc(16px + env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom));
  width:calc(var(--b)*2.6);height:calc(var(--b)*2.6);pointer-events:none}
#aa-touch .pad .btn[data-b=a]{left:50%;bottom:0;margin-left:calc(var(--b)/-2);border-color:#1ebc73}
#aa-touch .pad .btn[data-b=b]{right:0;top:50%;margin-top:calc(var(--b)/-2);border-color:#e83b3b}
#aa-touch .pad .btn[data-b=x]{left:0;top:50%;margin-top:calc(var(--b)/-2);border-color:#4d9be6}
#aa-touch .pad .btn[data-b=y]{left:50%;top:0;margin-left:calc(var(--b)/-2);border-color:#f9c22b}
#aa-touch .pill{position:absolute;pointer-events:auto;display:flex;align-items:center;justify-content:center;
  min-width:64px;height:40px;padding:0 14px;border-radius:20px;font-weight:800;font-size:15px;letter-spacing:.04em;color:#fff;
  text-transform:uppercase;background:rgba(24,20,31,.55);border:3px solid rgba(255,255,255,.5)}
#aa-touch .pill.on{background:rgba(251,255,134,.55)}
#aa-touch .pill[data-b=start]{right:calc(12px + env(safe-area-inset-right));top:calc(10px + env(safe-area-inset-top))}
#aa-touch .pill[data-b=l]{left:calc(12px + env(safe-area-inset-left));top:calc(10px + env(safe-area-inset-top));display:none}
#aa-touch .pill[data-b=r]{right:calc(104px + env(safe-area-inset-right));top:calc(10px + env(safe-area-inset-top));display:none}
#aa-touch.shoulders .pill[data-b=l],#aa-touch.shoulders .pill[data-b=r]{display:flex}
/* Triggers sit one row below the shoulders (the same column, like a pad seen from above). With no shoulders they take the top row. */
#aa-touch .pill[data-b=l2]{left:calc(12px + env(safe-area-inset-left));top:calc(10px + env(safe-area-inset-top));display:none}
#aa-touch .pill[data-b=r2]{right:calc(104px + env(safe-area-inset-right));top:calc(10px + env(safe-area-inset-top));display:none}
#aa-touch.triggers .pill[data-b=l2],#aa-touch.triggers .pill[data-b=r2]{display:flex}
#aa-touch.triggers.shoulders .pill[data-b=l2],#aa-touch.triggers.shoulders .pill[data-b=r2]{margin-top:48px}
#aa-rotate{position:fixed;inset:0;z-index:30;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;
  background:#0b0b12;color:#fbff86;text-align:center;font-family:system-ui,sans-serif;pointer-events:auto;padding:24px}
#aa-rotate b{font-size:26px;letter-spacing:.03em}
#aa-rotate span{font-size:16px;color:#c7dcd0}
#aa-rotate svg{width:84px;height:84px;animation:aa-turn 2.4s ease-in-out infinite}
@keyframes aa-turn{0%,20%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}
@media (prefers-reduced-motion:reduce){#aa-rotate svg{animation:none}}
@media (orientation:portrait){#aa-rotate.live{display:flex}}
`;

const FACE: ButtonId[] = ['y', 'x', 'b', 'a'];
const LABEL: Partial<Record<ButtonId, string>> = { a: 'A', b: 'B', x: 'X', y: 'Y', l: 'L', r: 'R', l2: 'L2', r2: 'R2' };

export interface TouchLayer {
  setShoulders(on: boolean): void;
  /** L2 / R2. Also renames L / R to L1 / R1 so the two rows read as a pad. */
  setTriggers(on: boolean): void;
  destroy(): void;
}

function el(tag: string, cls: string, parent: Element): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  parent.appendChild(e);
  return e;
}

export function createTouchLayer(parent: HTMLElement, ctl: TouchController): TouchLayer {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = el('div', '', parent);
  root.id = 'aa-touch';
  root.setAttribute('aria-hidden', 'true');
  const zone = el('div', 'zone', root);
  el('div', 'idle', root);
  const base = el('div', 'base', root);
  const thumb = el('div', 'thumb', root);
  const stop = (e: Event) => e.preventDefault();
  root.addEventListener('contextmenu', stop);

  // --- stick: any finger that lands in the left half --------------------------
  const rect = () => root.getBoundingClientRect();
  const place = (x: number, y: number) => {
    const r = rect();
    const px = x - r.left;
    const py = y - r.top;
    base.style.left = `${px}px`;
    base.style.top = `${py}px`;
    return { px, py };
  };
  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!ctl.stickDown(e.pointerId, e.clientX, e.clientY)) return;
    zone.setPointerCapture?.(e.pointerId);
    const { px, py } = place(e.clientX, e.clientY);
    thumb.style.left = `${px}px`;
    thumb.style.top = `${py}px`;
    base.style.opacity = thumb.style.opacity = '1';
    root.classList.add('stick-on');
  });
  zone.addEventListener('pointermove', (e) => {
    if (!ctl.stickMove(e.pointerId, e.clientX, e.clientY)) return;
    const o = ctl.stick.origin;
    const th = ctl.stick.thumb;
    const r = rect();
    thumb.style.left = `${o.x - r.left + th.x}px`;
    thumb.style.top = `${o.y - r.top + th.y}px`;
  });
  const stickUp = (e: PointerEvent) => {
    const was = ctl.stick.pointerId === e.pointerId;
    ctl.pointerUp(e.pointerId);
    if (!was) return;
    base.style.opacity = thumb.style.opacity = '0';
    root.classList.remove('stick-on');
  };
  zone.addEventListener('pointerup', stickUp);
  zone.addEventListener('pointercancel', stickUp);

  // --- buttons ----------------------------------------------------------------
  const pad = el('div', 'pad', root);
  const mkButton = (b: ButtonId, cls: string, parentEl: Element, text: string) => {
    const e = el('div', cls, parentEl);
    e.dataset.b = b;
    e.textContent = text;
    e.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      e.setPointerCapture?.(ev.pointerId);
      ctl.buttonDown(ev.pointerId, b);
      e.classList.add('on');
    });
    const up = (ev: PointerEvent) => {
      ctl.pointerUp(ev.pointerId);
      if (!ctl.held().includes(b)) e.classList.remove('on');
    };
    e.addEventListener('pointerup', up);
    e.addEventListener('pointercancel', up);
    return e;
  };
  for (const b of FACE) mkButton(b, 'btn', pad, LABEL[b]!);
  mkButton('start', 'pill', root, t('touch.start'));
  const pillL = mkButton('l', 'pill', root, LABEL.l!);
  const pillR = mkButton('r', 'pill', root, LABEL.r!);
  mkButton('l2', 'pill', root, LABEL.l2!);
  mkButton('r2', 'pill', root, LABEL.r2!);

  // --- rotate hint (CSS shows it in portrait only) ------------------------------
  const rotate = el('div', 'live', parent);
  rotate.id = 'aa-rotate';
  rotate.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#fbff86" stroke-width="1.6" aria-hidden="true">
    <rect x="7" y="2.5" width="10" height="19" rx="2"/><circle cx="12" cy="18.5" r=".8" fill="#fbff86"/></svg>`;
  const h = el('b', '', rotate);
  h.textContent = t('touch.rotate');
  const sub = el('span', '', rotate);
  sub.textContent = t('touch.rotate_help');

  const blockGesture = (e: Event) => e.preventDefault(); // Safari pinch-zoom
  document.addEventListener('gesturestart', blockGesture);

  return {
    setShoulders(on) {
      root.classList.toggle('shoulders', on);
    },
    setTriggers(on) {
      root.classList.toggle('triggers', on);
      pillL.textContent = on ? 'L1' : LABEL.l!;
      pillR.textContent = on ? 'R1' : LABEL.r!;
    },
    destroy() {
      document.removeEventListener('gesturestart', blockGesture);
      ctl.releaseAll();
      root.remove();
      rotate.remove();
      style.remove();
    },
  };
}
