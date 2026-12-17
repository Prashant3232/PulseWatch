import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import AuthForm from './AuthForm.jsx';

export default function Register() {
  const { user } = useAuth();
  return user ? <Navigate to="/" replace /> : <AuthForm mode="register" />;
}
