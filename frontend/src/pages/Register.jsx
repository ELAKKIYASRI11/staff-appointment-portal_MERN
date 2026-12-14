import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student', department: '' });
  const [error, setError] = useState('');
  const { saveSession } = useAuth();
  const navigate = useNavigate();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/auth/register', form);
      saveSession(data);
      navigate('/');
    } catch (err) { setError(errMsg(err)); }
  };

  return (
    <div className="card narrow">
      <h2>Register</h2>
      {error && <p className="error">{error}</p>}
      <form onSubmit={submit}>
        <label>I am a
          <select value={form.role} onChange={set('role')}>
            <option value="student">Student</option>
            <option value="faculty">Faculty</option>
          </select>
        </label>
        <label>Name<input required value={form.name} onChange={set('name')} /></label>
        <label>Email<input type="email" required value={form.email} onChange={set('email')} /></label>
        <label>Password (min 6)<input type="password" required minLength={6} value={form.password} onChange={set('password')} /></label>
        <label>Department{form.role === 'faculty' ? '' : ' (optional)'}
          <input required={form.role === 'faculty'} value={form.department} onChange={set('department')} />
        </label>
        <button className="btn">Create account</button>
      </form>
      <p className="muted">Already registered? <Link to="/login">Login</Link></p>
    </div>
  );
}
