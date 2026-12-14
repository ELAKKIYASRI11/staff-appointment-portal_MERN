import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api.js';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [escalations, setEscalations] = useState([]);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const flash = (type, text) => setMsg({ type, text });

  const load = useCallback(async () => {
    try {
      const [s, e] = await Promise.all([api.get('/admin/stats'), api.get('/admin/escalations')]);
      setStats(s.data); setEscalations(e.data);
    } catch (err) { flash('error', errMsg(err)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const checkNow = async () => {
    try {
      const { data } = await api.post('/admin/check-now');
      flash('success', `Check complete. Newly flagged: ${data.flagged}`);
      load();
    } catch (e) { flash('error', errMsg(e)); }
  };
  const resolve = async (id) => {
    const adminNote = window.prompt('Resolution note (optional):', '') ?? '';
    try { await api.patch(`/admin/escalations/${id}/resolve`, { adminNote }); load(); }
    catch (e) { flash('error', errMsg(e)); }
  };

  if (!stats) return <p className="muted">Loading...</p>;

  return (
    <>
      {msg.text && <p className={msg.type === 'error' ? 'error' : 'success'}>{msg.text}</p>}

      <section className="stats">
        <div className="stat"><span>Total appointments</span><strong>{stats.totalAppointments}</strong></div>
        <div className="stat"><span>Portal avg rating</span><strong>{stats.portalAvgRating ? `★ ${stats.portalAvgRating}` : '-'}</strong></div>
        <div className="stat"><span>Pending</span><strong>{stats.byStatus.Pending}</strong></div>
        <div className="stat"><span>Open escalations</span><strong>{stats.openEscalations}</strong></div>
      </section>

      <section className="card">
        <h2>Faculty overview</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Faculty</th><th>Department</th><th>Appointments</th><th>Avg rating</th></tr></thead>
            <tbody>
              {stats.perFaculty.map((f) => (
                <tr key={f.name}><td>{f.name}</td><td>{f.department}</td><td>{f.total}</td><td>{f.avgRating ? `★ ${f.avgRating}` : '-'}</td></tr>
              ))}
              {stats.perFaculty.length === 0 && <tr><td colSpan="4" className="muted">No appointments yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="row between">
          <h2>Escalated requests (pending over 48h)</h2>
          <button className="btn" onClick={checkNow}>Check Now</button>
        </div>
        <div className="scroll">
          <table>
            <thead><tr><th>Student</th><th>Faculty</th><th>When</th><th>Purpose</th><th>Flagged</th><th>State</th><th></th></tr></thead>
            <tbody>
              {escalations.map((a) => (
                <tr key={a._id}>
                  <td>{a.student?.name}</td>
                  <td>{a.faculty?.name}</td>
                  <td>{a.slot?.date} {a.slot?.startTime}</td>
                  <td>{a.purpose}</td>
                  <td>{new Date(a.escalatedAt).toLocaleString()}</td>
                  <td>{a.escalationResolved ? `Resolved${a.adminNote ? `: ${a.adminNote}` : ''}` : 'Needs review'}</td>
                  <td>{!a.escalationResolved && <button className="btn small" onClick={() => resolve(a._id)}>Resolve</button>}</td>
                </tr>
              ))}
              {escalations.length === 0 && <tr><td colSpan="7" className="muted">No escalations.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
