import { Link } from "wouter";
import {
  useGetDashboardSummary,
  useGetRecentResults,
  useGetPendingMatches,
  useListTournaments,
} from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Trophy,
  Layers,
  Clock,
  Users,
  CheckCircle,
  Plus,
  ArrowRight,
  Activity,
} from "lucide-react";

const statusLabels: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Borrador", variant: "secondary" },
  registration: { label: "Inscripcion", variant: "outline" },
  in_progress: { label: "En Juego", variant: "default" },
  finished: { label: "Finalizado", variant: "secondary" },
};

function StatCard({ title, value, icon: Icon, description, isLoading }: {
  title: string;
  value: number | undefined;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
  isLoading: boolean;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted-foreground font-medium">{title}</p>
            {isLoading ? (
              <Skeleton className="h-8 w-16 mt-1" />
            ) : (
              <p className="text-3xl font-bold mt-1">{value ?? 0}</p>
            )}
            {description && <p className="text-xs text-muted-foreground mt-1">{description}</p>}
          </div>
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <Icon className="w-5 h-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: recentResults, isLoading: resultsLoading } = useGetRecentResults();
  const { data: pendingMatches, isLoading: pendingLoading } = useGetPendingMatches();
  const { data: tournaments } = useListTournaments();

  const activeTournaments = tournaments?.filter((t) => t.status === "in_progress" || t.status === "registration") || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Bienvenido, {user?.name}</p>
        </div>
        <Link href="/tournaments">
          <Button size="sm">
            <Plus className="w-4 h-4 mr-1" />
            Nuevo Torneo
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatCard title="Torneos Activos" value={summary?.activeTournaments} icon={Trophy} isLoading={summaryLoading} />
        <StatCard title="Categorias" value={summary?.activeCategories} icon={Layers} isLoading={summaryLoading} />
        <StatCard title="Partidos Pendientes" value={summary?.pendingMatchesTotal} icon={Clock} isLoading={summaryLoading} />
        <StatCard title="Parejas Totales" value={summary?.totalPairs} icon={Users} isLoading={summaryLoading} />
        <StatCard title="Resultados Hoy" value={summary?.finishedMatchesToday} icon={CheckCircle} isLoading={summaryLoading} />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Recent Results */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              Ultimos Resultados
            </CardTitle>
          </CardHeader>
          <CardContent>
            {resultsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
              </div>
            ) : recentResults && recentResults.length > 0 ? (
              <div className="space-y-3">
                {recentResults.slice(0, 5).map((r) => (
                  <div key={r.matchId} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className={r.winnerId === (r as any).pair1Id ? "font-semibold" : "text-muted-foreground"}>{r.pair1Name}</span>
                        <span className="text-muted-foreground text-xs">vs</span>
                        <span className={r.winnerId !== (r as any).pair1Id ? "font-semibold" : "text-muted-foreground"}>{r.pair2Name}</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">{r.categoryName} — {r.tournamentName}</div>
                    </div>
                    <Badge variant="outline" className="text-xs shrink-0 ml-2 font-mono">{r.score}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-sm text-muted-foreground">No hay resultados aun</div>
            )}
          </CardContent>
        </Card>

        {/* Pending Matches */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              Partidos Pendientes por Categoria
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pendingLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            ) : pendingMatches && pendingMatches.length > 0 ? (
              <div className="space-y-2">
                {pendingMatches.map((pm) => (
                  <div key={pm.categoryId} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div>
                      <div className="text-sm font-medium">{pm.categoryName}</div>
                      <div className="text-xs text-muted-foreground">{pm.tournamentName}</div>
                    </div>
                    <Badge variant={pm.pendingCount > 5 ? "destructive" : "secondary"} className="text-xs">
                      {pm.pendingCount} pendiente{pm.pendingCount !== 1 ? "s" : ""}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-sm text-muted-foreground">No hay partidos pendientes</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Active Tournaments Quick Access */}
      {activeTournaments.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="w-4 h-4 text-primary" />
              Torneos Activos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeTournaments.map((t) => {
                const status = statusLabels[t.status] || { label: t.status, variant: "secondary" as const };
                return (
                  <Link key={t.id} href={`/tournaments/${t.id}`}>
                    <div className="border rounded-lg p-4 hover:bg-accent/50 transition-colors cursor-pointer group">
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-medium text-sm">{t.name}</h3>
                        <Badge variant={status.variant} className="text-xs">{status.label}</Badge>
                      </div>
                      {t.venue && <p className="text-xs text-muted-foreground">{t.venue}</p>}
                      <div className="flex items-center gap-1 text-xs text-primary mt-2 group-hover:gap-2 transition-all">
                        <span>Ver torneo</span>
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
