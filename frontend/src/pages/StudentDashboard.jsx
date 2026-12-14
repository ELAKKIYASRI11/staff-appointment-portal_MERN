import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api.js';
import StatusBadge from '../components/StatusBadge.jsx';

export default function StudentDashboard() {
  const [search, setSearch] = useState('');
  const [faculty, setFaculty] = useState([]);
  const [selected, setSelected] = useState(null);
  const [slots, setSlots] = useState([]);
  const [slotId, setSlotId] = useState('');
  const [purpose, setPurpose] = useState('');
  const [appts, setAppts] = useState([]);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const flash = (type, text) => setMsg({ type, text });

  const loadFaculty = useCallback(async (q = '') => {
    try { setFaculty((await api.get('/faculty', { params: { search: q } })).data); }
    catch (e) { flash('error', errMsg(e)); }
  }, []);
  const loadAppts = useCallback(async () => {
    try { setAppts((await api.get('/appointments/mine')).data); }
    catch (e) { flash('error', errMsg(e)); }
  }, []);

  useEffect(() => { loadFaculty(); loadAppts(); }, [loadFaculty, loadAppts]);

  const pickFaculty = async (f) => {
    setSelected(f); setSlotId(''); setMsg({ type: '', text: '' });
    try { setSlots((await api.get(`/faculty/${f._id}/slots`)).data); }
    catch (e) { flash('error', errMsg(e)); }
  };

  const book = async (e) => {
    e.preventDefault();
    try {
      await api.post('/appointments', { slotId, purpose });
      flash('success', 'Request sent. Status: Pending');
      setPurpose(''); setSlotId('');
      pickFaculty(selected); loadAppts();
    } catch (err) { flash('error', errMsg(err)); pickFaculty(selected); }
  };

  const rate = async (id, rating) => {
    try { await api.post(`/appointments/${id}/rate`, { rating }); loadAppts(); loadFaculty(search); }
    catch (e) { flash('error', errMsg(e)); }
  };

  return (
    <>
      {msg.text && <p className={msg.type === 'error' ? 'error' : 'success'}>{msg.text}</p>}

      <section className="card">
        <h2>Find a faculty member</h2>
        <form className="row" onSubmit={(e) => { e.preventDefault(); loadFaculty(search); }}>
          <input placeholder="Search by name or department" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn">Search</button>
        </form>
        <div className="grid">
          {faculty.map((f) => (
            <div key={f._id} className={`tile ${selected?._id === f._id ? 'active' : ''}`}>
              <strong>{f.name}</strong>
              <span className="muted">{f.department}</span>
              <span>{f.avgRating ? `★ ${f.avgRating} (${f.ratingCount})` : 'No ratings yet'}</span>
              <button className="btn small" onClick={() => pickFaculty(f)}>View slots</button>
            </div>
          ))}
          {faculty.length === 0 && <p className="muted">No faculty found.</p>}
        </div>
      </section>

      {selected && (
        <section className="card">
          <h2>Book with {selected.name}</h2>
          {slots.length === 0 ? <p className="muted">No open slots right now.</p> : (
            <form onSubmit={book}>
              <label>Available slot
                <select required value={slotId} onChange={(e) => setSlotId(e.target.value)}>
                  <option value="">Select a slot</option>
                  {slots.map((s) => <option key={s._id} value={s._id}>{s.date} | {s.startTime} - {s.endTime}</option>)}
                </select>
              </label>
              <label>Purpose of meeting
                <textarea required maxLength={500} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
              </label>
              <button className="btn">Send request</button>
            </form>
          )}
        </section>
      )}

      <section className="card">
        <h2>My appointments</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Faculty</th><th>When</th><th>Purpose</th><th>Status</th><th>Remarks</th><th>Rating</th></tr></thead>
            <tbody>
              {appts.map((a) => (
                <tr key={a._id}>
                  <td>{a.faculty?.name}</td>
                  <td>{a.slot?.date} {a.slot?.startTime}-{a.slot?.endTime}</td>
                  <td>{a.purpose}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td>{a.remarks || '-'}</td>
                  <td>
                    {a.rating ? `★ ${a.rating}` : a.status === 'Completed' ? (
                      <select defaultValue="" onChange={(e) => e.target.value && rate(a._id, Number(e.target.value))}>
                        <option value="">Rate</option>
                        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} ★</option>)}
                      </select>
                    ) : '-'}
                  </td>
                </tr>
              ))}
              {appts.length === 0 && <tr><td colSpan="6" className="muted">No appointments yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
