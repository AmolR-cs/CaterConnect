import { AuthProvider } from './lib/auth-provider';
import { useAuth } from './lib/auth';
import { WorkspaceProvider } from './lib/workspace';
import { AppRoutes } from './router';

function AppWithWorkspace() {
  const { user } = useAuth();
  return (
    <WorkspaceProvider key={user?.id ?? 'guest'} initialRole={user?.role ?? null}>
      <AppRoutes />
    </WorkspaceProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppWithWorkspace />
    </AuthProvider>
  );
}
