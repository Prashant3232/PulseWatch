import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errorMessage } from '../services/api.js';

export default function AuthForm({ mode }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await (isRegister ? register(form) : login({ email: form.email, password: form.password }));
      navigate('/');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <div className="auth-intro">
        <h1>Know when your services go down before your users do.</h1>
        <p className="muted">PulseWatch checks your URLs on a schedule, records every response, and opens an incident when something stays down.</p>
        <div className="strip demo-strip" aria-hidden="true">
          {[8, 10, 7, 12, 9, 26, 26, 26, 11, 8, 9, 13, 8, 7, 10, 9, 12, 8, 26, 9, 8, 10].map((h, i) => (
            <span key={i} className={`bar ${h === 26 ? 'bar-down' : 'bar-up'}`} style={{ height: h }} />
          ))}
        </div>
      </div>
      <form className="card auth-card" onSubmit={submit}>
        <h2>{isRegister ? 'Create your account' : 'Log in'}</h2>
        {isRegister && <label>Name<input value={form.name} onChange={set('name')} required minLength={2} autoComplete="name" /></label>}
        <label>Email<input type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
        <label>Password{isRegister && <span className="muted"> (at least 8 characters)</span>}
          <input type="password" value={form.password} onChange={set('password')} required minLength={isRegister ? 8 : 1}
            autoComplete={isRegister ? 'new-password' : 'current-password'} />
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <button className="btn wide" disabled={busy}>{busy ? 'Please wait...' : isRegister ? 'Create account' : 'Log in'}</button>
        <p className="muted center">
          {isRegister ? <>Already have an account? <Link to="/login">Log in</Link></> : <>New here? <Link to="/register">Create an account</Link></>}
        </p>
      </form>
    </div>
  );
}
