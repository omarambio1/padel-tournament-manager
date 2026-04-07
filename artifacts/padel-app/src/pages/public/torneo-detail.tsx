import { useEffect, useState } from "react";
import { Link, useParams, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Trophy, MapPin, Calendar, Users, ChevronLeft, ArrowRight, Clock, Banknote, Info, Copy, AlertTriangle, CheckCircle,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";

interface CategoryPublic {
  id: number;
  name: string;
  entryFee: string | null;
  approvedCount: number;
  spotsLeft: number | null;
  maxPairs: number | null;
  isFull: boolean;
  allowWaitlist: boolean;
}

interface TournamentPublicDetail {
  id: number;
  name: string;
  venue: string | null;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
  slug: string | null;
  isRegistrationOpen: boolean;
  registrationOpenAt: string | null;
  registrationCloseAt: string | null;
  registrationInstructions: string | null;
  paymentConfigMode: string;
  paymentConfigWarning: "no_global_config" | "global_disabled" | null;
  bankAccountEnabled: boolean;
  bankName: string | null;
  accountType: string | null;
  accountNumber: string | null;
  accountHolderName: string | null;
  accountHolderRut: string | null;
  transferEmail: string | null;
  transferPhone: string | null;
  transferInstructions: string | null;
  categories: CategoryPublic[];
}

function formatDate(d: string | null) {
  if (!d) return null;
  return new Date(d).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
}

export default function TorneoDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [, navigate] = useLocation();
  const [tournament, setTournament] = useState<TournamentPublicDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/public/tournaments/${slug}`)
      .then((r) => {
        if (!r.ok) throw new Error("not found");
        return r.json();
      })
      .then((data) => {
        setTournament(data);
        setLoading(false);
      })
      .catch(() => {
        setError("Torneo no encontrado");
        setLoading(false);
      });
  }, [slug]);

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !tournament) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <p className="text-xl font-semibold text-slate-600 mb-4">Torneo no encontrado</p>
          <Link href="/torneos">
            <Button variant="outline">Volver a torneos</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-emerald-50">
      {/* Header */}
      <header className="bg-white border-b shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-emerald-500 rounded-lg flex items-center justify-center">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg text-slate-800">Padel Manager</span>
          </div>
          <Link href="/torneos">
            <Button variant="ghost" size="sm" className="gap-2">
              <ChevronLeft className="w-4 h-4" /> Torneos
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <div className="bg-gradient-to-r from-slate-800 to-emerald-700 text-white py-12">
        <div className="max-w-5xl mx-auto px-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">{tournament.name}</h1>
              {tournament.venue && (
                <div className="flex items-center gap-2 text-emerald-100">
                  <MapPin className="w-4 h-4" />
                  <span>{tournament.venue}</span>
                </div>
              )}
            </div>
            <Badge
              className={
                tournament.isRegistrationOpen
                  ? "bg-emerald-400 text-white text-sm px-3 py-1.5"
                  : "bg-slate-500 text-white text-sm px-3 py-1.5"
              }
            >
              {tournament.isRegistrationOpen ? "Inscripción abierta" : "Inscripción cerrada"}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-6 mt-6 text-sm text-emerald-100">
            {tournament.startDate && (
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                <span>{formatDate(tournament.startDate)}{tournament.endDate && tournament.endDate !== tournament.startDate ? ` — ${formatDate(tournament.endDate)}` : ""}</span>
              </div>
            )}
            {tournament.registrationCloseAt && (
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>Inscripciones hasta: {formatDate(tournament.registrationCloseAt)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8 grid gap-6 lg:grid-cols-3">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          {tournament.description && (
            <Card className="border-0 shadow-md">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Info className="w-4 h-4 text-emerald-500" /> Sobre el torneo
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-slate-600 leading-relaxed">{tournament.description}</p>
              </CardContent>
            </Card>
          )}

          {/* Registration instructions */}
          {tournament.registrationInstructions && (
            <Card className="border-0 shadow-md border-l-4 border-l-emerald-400">
              <CardHeader>
                <CardTitle className="text-base">Instrucciones de inscripción</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-slate-600 whitespace-pre-wrap">{tournament.registrationInstructions}</p>
              </CardContent>
            </Card>
          )}

          {/* Categories */}
          <Card className="border-0 shadow-md">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-500" /> Categorías disponibles
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {tournament.categories.map((cat) => (
                <div key={cat.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-slate-800">{cat.name}</p>
                      <div className="flex items-center gap-3 mt-1 text-sm text-slate-500">
                        {cat.maxPairs && (
                          <span className="flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" />
                            {cat.approvedCount}/{cat.maxPairs} parejas
                          </span>
                        )}
                        {cat.spotsLeft !== null && (
                          <span className={cat.spotsLeft === 0 ? "text-red-500 font-medium" : "text-emerald-600 font-medium"}>
                            {cat.spotsLeft === 0
                              ? cat.allowWaitlist ? "Sin cupos – lista de espera disponible" : "Sin cupos"
                              : `${cat.spotsLeft} cupos disponibles`}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      {cat.entryFee ? (
                        <div>
                          <p className="text-lg font-bold text-emerald-600">${Number(cat.entryFee).toLocaleString("es-CL")}</p>
                          <p className="text-xs text-slate-400">por pareja</p>
                        </div>
                      ) : (
                        <Badge variant="secondary">Gratis</Badge>
                      )}
                    </div>
                  </div>

                  {tournament.isRegistrationOpen && (!cat.isFull || cat.allowWaitlist) && (
                    <Link href={`/torneos/${tournament.slug}/inscripcion?categoria=${cat.id}`}>
                      <Button
                        size="sm"
                        className={`w-full gap-2 ${cat.isFull ? "bg-orange-500 hover:bg-orange-600" : "bg-emerald-600 hover:bg-emerald-700"}`}
                      >
                        {cat.isFull ? "Unirse a lista de espera" : "Inscribirse en esta categoría"}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </Link>
                  )}
                  {cat.isFull && !cat.allowWaitlist && (
                    <Button size="sm" variant="outline" className="w-full" disabled>
                      Sin cupos disponibles
                    </Button>
                  )}
                </div>
              ))}
              {tournament.categories.length === 0 && (
                <p className="text-slate-400 text-sm text-center py-4">No hay categorías disponibles</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Bank transfer info */}
          {tournament.bankAccountEnabled ? (
            <Card className="border-0 shadow-md">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-emerald-500" /> Datos de transferencia
                  </CardTitle>
                  <button
                    onClick={() => {
                      const allFields = [
                        tournament.bankName && `Banco: ${tournament.bankName}`,
                        tournament.accountType && `Tipo de cuenta: ${tournament.accountType}`,
                        tournament.accountNumber && `Número de cuenta: ${tournament.accountNumber}`,
                        tournament.accountHolderName && `Titular: ${tournament.accountHolderName}`,
                        tournament.accountHolderRut && `RUT: ${tournament.accountHolderRut}`,
                        tournament.transferEmail && `Correo: ${tournament.transferEmail}`,
                        tournament.transferPhone && `Teléfono: ${tournament.transferPhone}`,
                      ].filter(Boolean).join("\n");
                      copyToClipboard(allFields, "all");
                    }}
                    className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium border border-emerald-200 rounded px-2 py-1 hover:bg-emerald-50 transition-colors"
                  >
                    {copiedField === "all" ? (
                      <><CheckCircle className="w-3 h-3" /> ¡Copiado!</>
                    ) : (
                      <><Copy className="w-3 h-3" /> Copiar todo</>
                    )}
                  </button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {[
                  { label: "Banco", value: tournament.bankName, key: "bankName" },
                  { label: "Tipo de cuenta", value: tournament.accountType, key: "accountType" },
                  { label: "Número de cuenta", value: tournament.accountNumber, key: "accountNumber" },
                  { label: "Titular", value: tournament.accountHolderName, key: "accountHolderName" },
                  { label: "RUT titular", value: tournament.accountHolderRut, key: "accountHolderRut" },
                  { label: "Correo", value: tournament.transferEmail, key: "transferEmail" },
                  { label: "Teléfono", value: tournament.transferPhone, key: "transferPhone" },
                ].filter((item) => item.value).map((item) => (
                  <div key={item.key}>
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">{item.label}</p>
                    <div className="flex items-center justify-between mt-0.5">
                      <p className="text-slate-700 font-medium">{item.value}</p>
                      <button
                        onClick={() => copyToClipboard(item.value!, item.key)}
                        className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium ml-2 shrink-0 border border-emerald-100 rounded px-1.5 py-0.5 hover:bg-emerald-50 transition-colors"
                      >
                        {copiedField === item.key ? <CheckCircle className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedField === item.key ? "¡Copiado!" : "Copiar"}
                      </button>
                    </div>
                    <Separator className="mt-2" />
                  </div>
                ))}
                {tournament.transferInstructions && (
                  <div className="bg-amber-50 border border-amber-200 rounded-md p-3 mt-2">
                    <p className="text-xs font-medium text-amber-700 mb-1">Instrucciones</p>
                    <p className="text-xs text-amber-600 whitespace-pre-wrap">{tournament.transferInstructions}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : tournament.paymentConfigWarning ? (
            <Card className="border-0 shadow-md border-orange-200">
              <CardContent className="pt-5 pb-4 space-y-2">
                <div className="flex items-center gap-2 text-orange-600">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <p className="text-sm font-semibold">Información de pago no disponible</p>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {tournament.paymentConfigWarning === "no_global_config"
                    ? "Este torneo está configurado para usar la cuenta bancaria global del organizador, pero aún no se ha definido ninguna cuenta. Contacta al organizador para obtener los datos de transferencia."
                    : "La cuenta bancaria global del organizador está deshabilitada. Contacta al organizador para obtener los datos de transferencia."}
                </p>
              </CardContent>
            </Card>
          ) : null}

          {/* CTA */}
          {tournament.isRegistrationOpen && tournament.categories.length > 0 && (
            <Card className="border-0 shadow-md bg-emerald-50 border border-emerald-200">
              <CardContent className="pt-6 text-center space-y-3">
                <Trophy className="w-8 h-8 text-emerald-500 mx-auto" />
                <p className="font-semibold text-slate-700">¿Listo para jugar?</p>
                <p className="text-sm text-slate-500">Elige tu categoría arriba e inscríbete ahora</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <footer className="border-t bg-white mt-8 py-6 text-center text-sm text-slate-400">
        Padel Manager — Sistema de gestión de torneos
      </footer>
    </div>
  );
}
