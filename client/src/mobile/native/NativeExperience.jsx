import React, { useEffect, useRef, useState } from 'react';
import { isAndroidApp } from './nativeExperience';

export function NativeConnectivity() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    if (!isAndroidApp) return;
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    sync();
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);
  if (!isAndroidApp || online) return null;
  return <div className="df-native-offline" role="status">
    <strong>You're offline</strong><span>Reconnect to Wi-Fi or mobile data, then retry.</span>
    <button type="button" onClick={() => setOnline(navigator.onLine)}>Check connection</button>
  </div>;
}

// Only mounted on explicitly supported read-only customer screens.
// Never refresh payment, checkout, maps, login or unsaved forms.
export function NativeRefresh({ onRefresh, busy = false, label = 'Refresh' }) {
  const latest = useRef({ onRefresh, busy });
  latest.current = { onRefresh, busy };
  const [pull, setPull] = useState(0);
  useEffect(() => {
    if (!isAndroidApp) return;
    let start = null;
    let distance = 0;
    const excluded = 'input, textarea, select, button, a, [role=button], [role=dialog], [aria-modal=true], [contenteditable=true], .leaflet-container, .df-discover-pills';
    const atTop = () => (document.scrollingElement?.scrollTop || window.scrollY || 0) <= 2;
    const modalOpen = () => Boolean(document.querySelector('[role=dialog][aria-modal=true], dialog[open], .df-welcome-menu'));
    const reset = () => { start = null; distance = 0; setPull(0); };
    const down = (e) => {
      if (e.touches.length !== 1 || !atTop() || latest.current.busy || !navigator.onLine || modalOpen() || e.target.closest?.(excluded) || document.documentElement.classList.contains('df-native-keyboard')) return;
      if (!e.target.closest?.('main')) return;
      for (let el = e.target; el && el !== document.body; el = el.parentElement) {
        const css = getComputedStyle(el);
        if (/(auto|scroll)/.test(css.overflowY) && el.scrollHeight > el.clientHeight + 2) return;
      }
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const move = (e) => {
      if (!start) return;
      if (e.touches.length !== 1 || !atTop() || modalOpen()) return reset();
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      if (dy < -8 || Math.abs(dx) > Math.max(20, dy * .7)) return reset();
      if (dy > 12) {
        if (e.cancelable) e.preventDefault();
        distance = dy;
        setPull(Math.min(dy, 90));
      }
    };
    const up = () => {
      const trigger = start && distance >= 76 && !latest.current.busy && navigator.onLine && !modalOpen();
      reset();
      if (trigger) latest.current.onRefresh();
    };
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', up, { passive: true });
    window.addEventListener('touchcancel', reset, { passive: true });
    return () => {
      window.removeEventListener('touchstart', down);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up);
      window.removeEventListener('touchcancel', reset);
    };
  }, []);
  if (!isAndroidApp) return null;
  return <div className="df-native-refresh">
    <button type="button" disabled={busy} onClick={onRefresh} aria-busy={busy}>
      <span aria-hidden="true">↻</span> {busy ? 'Refreshing…' : label}
    </button>
    {pull > 12 && <span className="df-native-pull" role="status">{pull >= 76 ? 'Release to refresh' : 'Pull to refresh'}</span>}
  </div>;
}
