/* Two fingers on a trackpad or a touch screen bring the office nearer. Without this the browser would enlarge
   the page itself when the pinch starts on a room name or a panel, and the controls would slide out of the window. */
export function pinch(view, canvas) {
  const big = () => (window.visualViewport?.scale || 1) > 1.02, H = { passive: false, capture: true };
  const near = (e, k) => { if (!e.target.closest?.('.bar,.ov,#side,#panel,input,textarea') && e.target !== canvas) view.zoom(k); };
  addEventListener('wheel', e => {
    const tag = !e.ctrlKey && e.target.closest?.('.tag');
    if (!e.ctrlKey && !tag) return;
    // an enlarged page must be able to go back, wherever the fingers are
    if (e.deltaY > 0 && e.ctrlKey && (big() || (window !== window.top && e.target !== canvas))) { if (big()) e.stopPropagation(); return; }
    e.preventDefault(); near(e, Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * (tag ? .002 : .008)));
  }, H);
  // Safari has its own events for this
  let was = 1; addEventListener('gesturestart', e => { was = 1; if (!big()) e.preventDefault(); }, H);
  addEventListener('gesturechange', e => { if (big()) return; e.preventDefault(); near(e, was / e.scale); was = e.scale; }, H);
  addEventListener('touchmove', e => { if (e.touches.length > 1 && !big()) e.preventDefault(); }, H);
}
