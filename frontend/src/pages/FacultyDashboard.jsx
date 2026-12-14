import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';

export default function FacultyDashboard() {
  const [slots, setSlots] = useState([]);
  const [appts, setAppts] = useState([]);
  const [summary, setSummary] = useState({ avgRating: null, ratingCount: 0 });
  const [form, setForm] = useState({ date: '', startTime: '', endTime: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const flash = (type, text) => setMsg({ type, text });

  const load = useCallback(async () => {
    try {
      const [s, a, r] = await Promise.all([
        api.get('/faculty/me/slots'), api.get('/appointments/mine'), api.get('/faculty/me/summary'),
      ]);
      setSlots(s.data); setAppts(a.data); setSummary(r.data);
    } catch (e) { flash('error', errMsg(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, okText) => {
    try { await fn(); if (okText) flash('success', okText); load(); }
    catch (e) { flash('error', errMsg(e)); }
  };

  const addSlot = (e) => {
    e.preventDefault();
    act(async () => { await api.post('/faculty/me/slots', form); setForm({ date: '', startTime: '', endTime: '' }); }, 'Slot added');
  };
  const complete = (id) => {
    const remarks = window.prompt('Remarks (optional):', '') ?? '';
    act(() => api.patch(`/appointments/${id}/complete`, { remarks }), 'Marked completed');
  };

  const pending = appts.filter((a) => a.status === 'Pending');
  const others = appts.filter((a) => a.status !== 'Pending');

  return (
    <>
      {msg.text && <p className={msg.type === 'error' ? 'error' : 'success'}>{msg.text}</p>}

      <section className="card">
        <h2>My rating</h2>
        <p className="big">{summary.avgRating ? `★ ${summary.avgRating}` : 'No ratings yet'} <span className="muted">({summary.ratingCount} reviews)</span></p>
      </section>

      <section className="card">
        <h2>Pending requests</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Student</th><th>When</th><th>Purpose</th><th>Actions</th></tr></thead>
            <tbody>
              {pending.map((a) => (
                <tr key={a._id}>
                  <td>{a.student?.name}</td>
                  <td>{a.slot?.date} {a.slot?.startTime}-{a.slot?.endTime}</td>
                  <td>{a.purpose}</td>
                  <td className="actions">
                    <button className="btn small" onClick={() => act(() => api.patch(`/appointments/${a._id}/respond`, { action: 'accept' }), 'Accepted')}>Accept</button>
                    <button className="btn small danger" onClick={() => act(() => api.patch(`/appointments/${a._id}/respond`, { action: 'reject' }), 'Rejected; slot released')}>Reject</button>
                  </td>
                </tr>
              ))}
              {pending.length === 0 && <tr><td colSpan="4" className="muted">No pending requests.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Appointments</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Student</th><th>When</th><th>Purpose</th><th>Status</th><th>Remarks</th><th>Rating</th><th></th></tr></thead>
            <tbody>
              {others.map((a) => (
                <tr key={a._id}>
                  <td>{a.student?.name}</td>
                  <td>{a.slot?.date} {a.slot?.startTime}-{a.slot?.endTime}</td>
                  <td>{a.purpose}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td>{a.remarks || '-'}</td>
                  <td>{a.rating ? `★ ${a.rating}` : '-'}</td>
                  <td>{a.status === 'Accepted' && <button className="btn small" onClick={() => complete(a._id)}>Mark completed</button>}</td>
                </tr>
              ))}
              {others.length === 0 && <tr><td colSpan="7" className="muted">Nothing here yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>My availability</h2>
        <form className="row" onSubmit={addSlot}>
          <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <input type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
          <input type="time" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
          <button className="btn">Add slot</button>
        </form>
        <div className="scroll">
          <table>
            <thead><tr><th>Date</th><th>Time</th><th>State</th><th></th></tr></thead>
            <tbody>
              {slots.map((s) => (
                <tr key={s._id}>
                  <td>{s.date}</td><td>{s.startTime} - {s.endTime}</td>
                  <td>{s.isBooked ? 'Booked' : 'Open'}</td>
                  <td>{!s.isBooked && <button className="btn small danger" onClick={() => act(() => api.delete(`/faculty/me/slots/${s._id}`))}>Delete</button>}</td>
                </tr>
              ))}
              {slots.length === 0 && <tr><td colSpan="4" className="muted">No slots added.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
