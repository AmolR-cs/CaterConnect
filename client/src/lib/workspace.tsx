import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

export type WorkspaceType = 'customer' | 'caterer';

interface WorkspaceContextValue {
  activeWorkspace: WorkspaceType;
  setActiveWorkspace: (ws: WorkspaceType) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue>({
  activeWorkspace: 'customer',
  setActiveWorkspace: () => {},
});

export function WorkspaceProvider({
  children,
  initialRole,
}: {
  children: ReactNode;
  initialRole: 'CUSTOMER' | 'CATERER' | 'ADMIN' | null;
}) {
  const [activeWorkspace, setActiveWorkspaceState] = useState<WorkspaceType>(
    initialRole === 'CATERER' ? 'caterer' : 'customer'
  );

  const setActiveWorkspace = useCallback((ws: WorkspaceType) => {
    setActiveWorkspaceState(ws);
  }, []);

  return (
    <WorkspaceContext.Provider value={{ activeWorkspace, setActiveWorkspace }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
