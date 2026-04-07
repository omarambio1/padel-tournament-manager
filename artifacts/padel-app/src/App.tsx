import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";
import TournamentsPage from "@/pages/tournaments";
import TournamentDetailPage from "@/pages/tournament-detail";
import CategoryDetailPage from "@/pages/category-detail";
import AppLayout from "@/components/layout/app-layout";
import TorneosPublicPage from "@/pages/public/torneos";
import TorneoDetailPage from "@/pages/public/torneo-detail";
import InscripcionPage from "@/pages/public/inscripcion";
import InscripcionesAdminPage from "@/pages/admin/inscripciones";
import ConfiguracionPage from "@/pages/admin/configuracion";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      retry: 1,
    },
  },
});

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-muted-foreground">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  return (
    <AppLayout>
      <Component />
    </AppLayout>
  );
}

function Router() {
  return (
    <Switch>
      {/* Auth */}
      <Route path="/login" component={LoginPage} />

      {/* Public - no auth required */}
      <Route path="/torneos" component={TorneosPublicPage} />
      <Route path="/torneos/:slug/inscripcion" component={InscripcionPage} />
      <Route path="/torneos/:slug" component={TorneoDetailPage} />

      {/* Protected admin routes */}
      <Route path="/" component={() => <ProtectedRoute component={DashboardPage} />} />
      <Route path="/tournaments" component={() => <ProtectedRoute component={TournamentsPage} />} />
      <Route path="/tournaments/:id" component={() => <ProtectedRoute component={TournamentDetailPage} />} />
      <Route path="/tournaments/:tournamentId/categories/:categoryId" component={() => <ProtectedRoute component={CategoryDetailPage} />} />
      <Route path="/admin/inscripciones" component={() => <ProtectedRoute component={InscripcionesAdminPage} />} />
      <Route path="/admin/configuracion" component={() => <ProtectedRoute component={ConfiguracionPage} />} />

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
