import { createContext, useContext, ReactNode } from "react";
import { useGetMe, UserSession } from "@workspace/api-client-react";

interface AuthContextType {
  user: UserSession | null;
  isLoading: boolean;
  isError: boolean;
  isAdmin: boolean;
  isOperator: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: user, isLoading, isError } = useGetMe({
    query: {
      retry: false,
    },
  });

  const value = {
    user: user ?? null,
    isLoading,
    isError,
    isAdmin: user?.role === "admin",
    isOperator: user?.role === "operator" || user?.role === "admin",
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
