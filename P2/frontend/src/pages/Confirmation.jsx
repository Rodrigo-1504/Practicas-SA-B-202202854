import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Confirmation() {
  const { user, logout } = useAuth();

  return (
    <div>
      <h1>¡Login exitoso!</h1>
      {user && (
        <p>
          Bienvenido, <strong>{user.firstName} {user.lastName}</strong> ({user.role})
        </p>
      )}
      <nav>
        <ul>
          <li><Link to="/route1">Ir a Ruta 1 (solo Admin)</Link></li>
          <li><Link to="/route2">Ir a Ruta 2 (Admin y Cliente)</Link></li>
        </ul>
      </nav>
      <button onClick={logout}>Cerrar sesión</button>
    </div>
  );
}
