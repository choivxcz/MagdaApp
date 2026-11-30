// The driver's GPS during a trip. In the Android app it keeps running when
// the driver switches apps or the screen turns off: Android shows a
// notification ("Sharing your jeepney on the map") while it runs, and it
// stops when the trip ends. On the website it falls back to the browser's
// GPS, which pauses when the screen turns off.
import { Capacitor, registerPlugin } from '@capacitor/core';

const onAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
const BackgroundGeolocation = onAndroid ? registerPlugin('BackgroundGeolocation') : null;

export const tracksInBackground = () => !!BackgroundGeolocation;

// The plugin's location -> the shape the browser's GPS gives.
export function toPosition(loc) {
  return {
    timestamp: loc.time ?? Date.now(),
    coords: {
      latitude: loc.latitude,
      longitude: loc.longitude,
      accuracy: loc.accuracy,
      altitude: loc.altitude ?? null,
      altitudeAccuracy: loc.altitudeAccuracy ?? null,
      heading: loc.bearing ?? null,
      speed: loc.speed ?? null,
    },
  };
}

// Calls onPosition({ coords, timestamp }) on every GPS fix and onError with
// a browser-style error ({ code: 1 } = permission off). Returns stop().
export function watchDriverLocation(onPosition, onError, { title, message }) {
  if (BackgroundGeolocation) {
    let id = null;
    let stopped = false;
    BackgroundGeolocation.addWatcher(
      { backgroundTitle: title, backgroundMessage: message, requestPermissions: true, stale: false, distanceFilter: 0 },
      (loc, err) => {
        if (stopped) return;
        if (err) onError(err.code === 'NOT_AUTHORIZED' ? { code: 1, settings: true } : { message: err.message });
        else if (loc) onPosition(toPosition(loc));
      },
    ).then((watcher) => {
      id = watcher;
      if (stopped) BackgroundGeolocation.removeWatcher({ id }).catch(() => {});
    }).catch((e) => onError({ message: e?.message }));
    return () => {
      stopped = true;
      if (id) BackgroundGeolocation.removeWatcher({ id }).catch(() => {});
    };
  }
  if (!navigator.geolocation) {
    onError({ code: 2 });
    return () => {};
  }
  const id = navigator.geolocation.watchPosition(onPosition, onError, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  return () => navigator.geolocation.clearWatch(id);
}

// Opens the app's settings page so the driver can turn location on.
export const openAppSettings = () => BackgroundGeolocation?.openSettings();
