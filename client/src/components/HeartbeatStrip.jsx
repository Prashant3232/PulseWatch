// One bar per check: colour = up/down, height = response time (taller = slower).
export default function HeartbeatStrip({ checks = [], slots = 40 }) {
  const max = Math.max(500, ...checks.map((c) => c.responseMs || 0));
  const empty = Math.max(0, slots - checks.length);
  return (
    <div className="strip" role="img" aria-label={`Last ${checks.length} checks`}>
      {Array.from({ length: empty }).map((_, i) => <span key={`e${i}`} className="bar bar-empty" style={{ height: 6 }} />)}
      {checks.map((c, i) => (
        <span
          key={i}
          className={`bar ${c.ok ? 'bar-up' : 'bar-down'}`}
          style={{ height: c.ok ? 6 + Math.round(((c.responseMs || 0) / max) * 20) : 26 }}
          title={`${c.ok ? 'Up' : 'Down'} - ${c.responseMs ?? '?'} ms - ${new Date(c.createdAt).toLocaleTimeString()}`}
        />
      ))}
    </div>
  );
}
