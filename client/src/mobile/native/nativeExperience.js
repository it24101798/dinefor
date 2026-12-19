import { Capacitor } from '@capacitor/core';

export const isAndroidApp = Capacitor.getPlatform() === 'android';

// Install before React mounts so native CSS cannot flash on the website.
export function installNativeExperience() {
  if (!isAndroidApp) return;
  const root = document.documentElement;
  root.classList.add('df-native-android');
  const viewport = window.visualViewport;
  let width = window.innerWidth;
  let fullHeight = Math.max(window.innerHeight, viewport?.height || 0);
  let timer;
  const editable = () => {
    const el = document.activeElement;
    return el instanceof HTMLElement && el.matches('textarea, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=file]), [contenteditable=true]');
  };
  function update() {
    const height = viewport?.height || window.innerHeight;
    if (Math.abs(window.innerWidth - width) > 60) {
      width = window.innerWidth;
      fullHeight = Math.max(window.innerHeight, height);
    }
    if (!editable()) fullHeight = Math.max(window.innerHeight, height);
    else fullHeight = Math.max(fullHeight, window.innerHeight, height);
    const keyboard = editable() && fullHeight - height > 110;
    root.classList.toggle('df-native-keyboard', keyboard);
    clearTimeout(timer);
    if (keyboard) timer = setTimeout(() => {
      const field = document.activeElement;
      if (!editable() || field.closest('.df07-code')) return;
      const rect = field.getBoundingClientRect();
      const top = viewport?.offsetTop || 0;
      if (rect.bottom > top + (viewport?.height || window.innerHeight) - 20 || rect.top < top + 76) {
        field.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
      }
    }, 180);
  }
  window.addEventListener('resize', update);
  viewport?.addEventListener('resize', update);
  document.addEventListener('focusin', update);
  document.addEventListener('focusout', () => setTimeout(update, 0));
  update();
}
