import { Geolocation } from '@capacitor/geolocation';

export async function locateOnAndroid() {
  let permissions;
  try {
    permissions = await Geolocation.checkPermissions();
  } catch {
    throw new Error('Turn on device location in Android Settings, or search for a town.');
  }
  if (permissions.coarseLocation !== 'granted' && permissions.location !== 'granted') {
    if (permissions.coarseLocation === 'denied' && permissions.location === 'denied') {
      throw new Error('Location access is off. You can enable it in Android app settings or search for a town.');
    }
    try { permissions = await Geolocation.requestPermissions({ permissions: ['coarseLocation'] }); }
    catch { throw new Error('Location access was unavailable. Search for a town instead.'); }
  }
  if (permissions.coarseLocation !== 'granted' && permissions.location !== 'granted') {
    throw new Error('Location access was not granted. Search for a town instead.');
  }
  try {
    const { coords } = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15000, maximumAge: 30000 });
    if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) throw new Error('Invalid coordinates');
    return coords;
  } catch { throw new Error('Couldn’t find your location. Check device location settings or search for a town.'); }
}
