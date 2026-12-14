import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

export default function Login({ admin = false }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { saveSession } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const { data } = await api.post(admin ? '/auth/admin-login' : '/auth/login', form);
      saveSession(data);
      navigate('/');
    } catch (err) { setError(errMsg(err)); }
    setBusy(false);
  };

  return (
    <div className="card narrow">
      <h2>{admin ? 'Admin Login' : 'Login'}</h2>
      {error && <p className="error">{error}</p>}
      <form onSubmit={submit}>
        <label>Email<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label>Password<input type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <button className="btn" disabled={busy}>{busy ? 'Signing in...' : 'Login'}</button>
      </form>
      {!admin && <p className="muted">New here? <Link to="/register">Create an account</Link></p>}
    </div>
  );
}
