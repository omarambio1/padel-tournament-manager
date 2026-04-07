import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Trophy, MapPin, Calendar, Users, ChevronRight, ArrowRight } from "lucide-react";

interface TournamentPublic {
  id: number;
  name: string;
  venue: string | null;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
  slug: string | null;
  isRegistrationOpen: boolean;
  registrationCloseAt: string | null;
  categories: Array<{
    id: number;
    name: string;
    entryFee: string | null;
    approvedCount: number;
    spotsLeft: number | null;
    maxPairs: number | null;
  }>;
}

function formatDate(d: string | null) {
  if (!d) return null;
  return new Date(d).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
}

export default function TorneosPublicPage() {
  const [tournaments, setTournaments] = useState<TournamentPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/public/tournaments")
      .then((r) => r.json())
      .then((data) => {
        setTournaments(data);
        setLoading(false);
      })
      .catch(() => {
        setError("Error al cargar los torneos");
        setLoading(false);
      });
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-emerald-50">
      {/* Header */}
      <header className="bg-white border-b shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-emerald-500 rounded-lg flex items-center justify-center">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg text-slate-800">Padel Manager</span>
          </div>
          <Link href="/login">
            <Button variant="outline" size="sm">Acceso administradores</Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <div className="bg-gradient-to-r from-slate-800 to-emerald-700 text-white py-16">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <h1 className="text-4xl font-bold mb-3">Torneos de Pádel</h1>
          <p className="text-emerald-100 text-lg">Inscríbete a los mejores torneos de tu club</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 py-10">
        {loading && (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && (
          <div className="text-center py-20 text-slate-500">{error}</div>
        )}

        {!loading && !error && tournaments.length === 0 && (
          <div className="text-center py-20">
            <Trophy className="w-14 h-14 text-slate-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-600 mb-2">No hay torneos con inscripción abierta</h2>
            <p className="text-slate-400">Vuelve pronto para ver los próximos torneos.</p>
          </div>
        )}

        {!loading && !error && tournaments.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {tournaments.map((t) => (
              <Card key={t.id} className="hover:shadow-lg transition-shadow border-0 shadow-md overflow-hidden">
                <div className="h-2 bg-gradient-to-r from-emerald-400 to-teal-500" />
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg leading-snug">{t.name}</CardTitle>
                    <Badge
                      variant={t.isRegistrationOpen ? "default" : "secondary"}
                      className={t.isRegistrationOpen ? "bg-emerald-500 shrink-0" : "shrink-0"}
                    >
                      {t.isRegistrationOpen ? "Inscripción abierta" : "Próximamente"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Details */}
                  <div className="space-y-2 text-sm text-slate-600">
                    {t.venue && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>{t.venue}</span>
                      </div>
                    )}
                    {t.startDate && (
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>{formatDate(t.startDate)}{t.endDate && t.endDate !== t.startDate ? ` — ${formatDate(t.endDate)}` : ""}</span>
                      </div>
                    )}
                    {t.registrationCloseAt && (
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        <span className="text-orange-600 font-medium">Cierre: {formatDate(t.registrationCloseAt)}</span>
                      </div>
                    )}
                  </div>

                  {/* Categories */}
                  {t.categories.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wide">Categorías disponibles</p>
                      <div className="space-y-1.5">
                        {t.categories.slice(0, 3).map((cat) => (
                          <div key={cat.id} className="flex items-center justify-between bg-slate-50 rounded-md px-3 py-1.5">
                            <div className="flex items-center gap-2">
                              <Users className="w-3 h-3 text-slate-400" />
                              <span className="text-sm font-medium text-slate-700">{cat.name}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {cat.entryFee && (
                                <span className="text-xs font-semibold text-emerald-600">
                                  ${Number(cat.entryFee).toLocaleString("es-CL")}
                                </span>
                              )}
                              {cat.spotsLeft !== null && (
                                <span className={`text-xs ${cat.spotsLeft === 0 ? "text-red-500" : "text-slate-400"}`}>
                                  {cat.spotsLeft === 0 ? "Sin cupos" : `${cat.spotsLeft} cupos`}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                        {t.categories.length > 3 && (
                          <p className="text-xs text-slate-400 pl-1">+{t.categories.length - 3} más...</p>
                        )}
                      </div>
                    </div>
                  )}

                  {t.slug && t.isRegistrationOpen && (
                    <Link href={`/torneos/${t.slug}`}>
                      <Button className="w-full bg-emerald-600 hover:bg-emerald-700 gap-2">
                        Ver torneo e inscribirse
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </Link>
                  )}
                  {(!t.isRegistrationOpen || !t.slug) && (
                    <Button variant="outline" className="w-full" disabled>
                      Inscripción no disponible
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <footer className="border-t bg-white mt-16 py-6 text-center text-sm text-slate-400">
        Padel Manager — Sistema de gestión de torneos
      </footer>
    </div>
  );
}
