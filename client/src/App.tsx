import { AuthProvider } from './lib/auth-provider';
import { AppRoutes } from './router';

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
