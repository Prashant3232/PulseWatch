const label = { up: 'Up', down: 'Down', pending: 'Waiting for first check', paused: 'Paused' };

export default function StatusPill({ status }) {
  return <span className={`pill pill-${status}`}>{label[status]}</span>;
}
