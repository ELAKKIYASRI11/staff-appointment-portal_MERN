import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import Navbar from './components/Navbar.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import StudentDashboard from './pages/StudentDashboard.jsx';
import FacultyDashboard from './pages/FacultyDashboard.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';

const home = { student: '/student', faculty: '/faculty', admin: '/admin' };

// Blocks a page unless the logged-in user has the right role.
function Guard({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={home[user.role]} replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Navigate to={user ? home[user.role] : '/login'} replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin-login" element={<Login admin />} />
          <Route path="/register" element={<Register />} />
          <Route path="/student" element={<Guard role="student"><StudentDashboard /></Guard>} />
          <Route path="/faculty" element={<Guard role="faculty"><FacultyDashboard /></Guard>} />
          <Route path="/admin" element={<Guard role="admin"><AdminDashboard /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
