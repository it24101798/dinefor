import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';

// Internal test only; never enable in a public release.
export default function PushTestPanel() {
  if (Capacitor.getPlatform() !== 'android' || import.meta.env.VITE_DINEFOR_PUSH_TEST !== '1') return null;
  return <TestControls />;
}
function TestControls() {
  const [status, setStatus] = useState('Not registered for this test.');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    let active = true;
    const handles = [];
    const listen = async (event, callback) => {
      const handle = await PushNotifications.addListener(event, (...args) => { if (active) callback(...args); });
      if (!active) await handle.remove(); else handles.push(handle);
    };
    (async () => {
      try {
        await listen('registration', result => { setToken(result.value); setStatus('Registered. Send a generic test message from Firebase.'); });
        await listen('registrationError', () => setStatus('Registration failed. Check Firebase configuration.'));
        await listen('pushNotificationReceived', () => setStatus('Foreground test notification received.'));
        await listen('pushNotificationActionPerformed', () => setStatus('Test notification opened.'));
        if (active) setReady(true);
      } catch { if (active) setStatus('Could not initialize test listeners.'); }
    })();
    return () => { active = false; mounted.current = false; for (const handle of handles) void handle.remove(); };
  }, []);
  async function register() {
    if (busy || !ready) return;
    setBusy(true); setToken('');
    try {
      let permission = await PushNotifications.checkPermissions();
      if (permission.receive === 'prompt' || permission.receive === 'prompt-with-rationale') permission = await PushNotifications.requestPermissions();
      if (permission.receive !== 'granted') { setStatus('Notifications not allowed. You can enable them in Android Settings.'); return; }
      setStatus('Requesting registration…');
      await PushNotifications.register();
    } catch { setStatus('Registration failed. Check Firebase and connectivity.'); }
    finally { if (mounted.current) setBusy(false); }
  }
  async function unregister() {
    if (busy || !ready) return;
    setBusy(true);
    try { await PushNotifications.unregister(); setToken(''); setStatus('Test registration removed.'); }
    catch { setStatus('Unable to unregister. Retry before sharing this device.'); }
    finally { if (mounted.current) setBusy(false); }
  }
  return <section className="card-ambient p-4 mb-4" aria-label="Internal push test">
    <h2>Internal push notification test</h2>
    <p role="status">{status}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-outline" disabled={!ready || busy} onClick={register}>Enable test notifications</button>
      <button type="button" className="btn-outline" disabled={!ready || busy} onClick={unregister}>Unregister test device</button>
    </div>
    {token && <label>FCM test token (copy into Firebase Console only)<textarea readOnly value={token} rows={3} className="w-full" /></label>}
    <p>Use generic test messages only. Do not send booking or account data.</p>
  </section>;
}
