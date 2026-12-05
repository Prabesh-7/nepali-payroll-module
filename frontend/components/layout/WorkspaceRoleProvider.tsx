"use client";

import { createContext, useContext, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";

import type { UserRole } from "@/lib/types/employee";

interface WorkspaceRoleContextValue {
  role: UserRole;
  setRole: Dispatch<SetStateAction<UserRole>>;
}

const WorkspaceRoleContext = createContext<WorkspaceRoleContextValue | null>(
  null,
);

export function WorkspaceRoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<UserRole>("admin");

  return (
    <WorkspaceRoleContext.Provider value={{ role, setRole }}>
      {children}
    </WorkspaceRoleContext.Provider>
  );
}

export function useWorkspaceRole() {
  const context = useContext(WorkspaceRoleContext);
  if (!context) {
    throw new Error("useWorkspaceRole must be used within WorkspaceRoleProvider.");
  }
  return context;
}
