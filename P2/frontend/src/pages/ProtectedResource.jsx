import { useEffect, useState } from 'react';
import { fetchProtectedRoute } from '../services/authService';

export default function ProtectedResource({ routeName, title }) {
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchProtectedRoute(routeName)
      .then((data) => setMessage(data.message))
      .catch((err) => setError(err.response?.data?.error || 'Error al acceder'));
  }, [routeName]);

  return (
    <div>
      <h1>{title}</h1>
      {message && <p style={{ color: 'green' }}>{message}</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}
    </div>
  );
}
