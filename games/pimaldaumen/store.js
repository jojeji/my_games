// Pi mal Daumen: lokaler Speicher (Name, Lobby-Einstellungen, Host-Schnappschuss, zuletzt gespielte Pol-Paare, Rekorde, Ton).
// Alles optional: ohne localStorage (privates Fenster) läuft das Spiel trotzdem.
import { TUNE } from './tune.js';
import { DEFAULT_SETTINGS } from './logic.js';

const P = 'pimaldaumen:';
const mem = new Map();
const ls = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return mem.get(k) ?? null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      mem.set(k, v);
    }
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch {
      mem.delete(k);
    }
  },
};
const getJSON = (k, d) => {
  try {
    const v = JSON.parse(ls.get(P + k) || 'null');
    return v ?? d;
  } catch {
    return d;
  }
};
const setJSON = (k, v) => ls.set(P + k, JSON.stringify(v));

export function createStore() {
  return {
    name: () => ls.get(P + 'name') || '',
    saveName: (n) => ls.set(P + 'name', String(n || '').slice(0, 16)),
    settings: () => ({ ...DEFAULT_SETTINGS, ...getJSON('settings', {}) }),
    saveSettings: (s) => setJSON('settings', s),
    prefs: () => ({ sound: true, vibrate: true, ...getJSON('prefs', {}) }),
    savePrefs: (p) => setJSON('prefs', p),
    mpHost: () => getJSON('mp-host', null),
    saveMpHost: (s) => setJSON('mp-host', s),
    clearMpHost: () => ls.del(P + 'mp-host'),
    played: () => getJSON('played', []),
    addPlayed(ids) {
      const list = getJSON('played', []).filter((x) => !ids.includes(x));
      setJSON('played', [...list, ...ids].slice(-TUNE.recentPlayedMax));
    },
    /** Rekord Gemeinsam: bester Schnitt pro Zug je Spielfläche (mindestens 4 Züge). */
    record: (surface) => getJSON('record', {})[surface] || null,
    saveRecord(surface, avg, zuege, players) {
      const all = getJSON('record', {});
      const old = all[surface];
      if (zuege < 4 || (old && old.avg >= avg)) return false;
      all[surface] = { avg, zuege, players, at: Date.now() };
      setJSON('record', all);
      return true;
    },
    seenHelp: () => ls.get(P + 'help') === '1',
    markHelp: () => ls.set(P + 'help', '1'),
  };
}

/** sessionStorage für die Gast-Rolle (überlebt den Reload eines Tabs, nicht das Schließen). */
export const ss = {
  get: (k) => {
    try {
      return sessionStorage.getItem(P + k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      sessionStorage.setItem(P + k, v);
    } catch {
      /* optional */
    }
  },
  del: (k) => {
    try {
      sessionStorage.removeItem(P + k);
    } catch {
      /* optional */
    }
  },
};
