export const ms = (n) => (n == null ? '-' : n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${Math.round(n)} ms`);

export function ago(date) {
  if (!date) return 'not checked yet';
  const s = Math.max(0, Math.round((Date.now() - new Date(date)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function duration(msValue) {
  if (msValue == null) return 'ongoing';
  const s = Math.round(msValue / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export const every = (sec) => (sec < 60 ? `${sec}s` : `${sec / 60} min`);

// Paused overrides the stored status for display purposes.
export const displayStatus = (m) => (m.isPaused ? 'paused' : m.status);
