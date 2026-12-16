// Mobile touch controls. Auto-accelerate like Asphalt; hold BRAKE to slow or reverse.
export const touchState = { active: false, left: 0, right: 0, brake: 0, nitro: false, handbrake: false };
export function initTouch() {
  if (!('ontouchstart' in window) && !(navigator.maxTouchPoints > 0)) return;
  touchState.active = true;
  const el = document.getElementById('touch'); el.hidden = false;
  el.querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k;
    const set = on => { touchState[k] = typeof touchState[k] === 'boolean' ? on : (on ? 1 : 0); b.classList.toggle('on', on); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, () => set(false)));
  });
}
