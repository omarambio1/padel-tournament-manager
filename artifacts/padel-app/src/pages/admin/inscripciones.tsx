import { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  ClipboardList,
  CheckCircle,
  XCircle,
  Clock,
  FileText,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
  Search,
  ArrowUpCircle,
  Users,
  Ban,
  Sparkles,
} from "lucide-react";

type RegistrationStatus = "pending" | "approved" | "rejected" | "waitlist" | "cancelled";
type PaymentStatus = "pending" | "under_review" | "verified" | "rejected" | "not_required";

interface RegistrationRequest {
  id: number;
  tournamentId: number;
  categoryId: number;
  pairName: string | null;
  player1Name: string;
  player1Phone: string;
  player1Email: string;
  player2Name: string;
  player2Phone: string;
  player2Email: string;
  notes: string | null;
  status: RegistrationStatus;
  paymentStatus: PaymentStatus;
  paymentAmount: string | null;
  paymentVerifiedAt: string | null;
  adminNotes: string | null;
  createdAt: string;
  tournament: { id: number; name: string; slug: string | null } | null;
  category: { id: number; name: string } | null;
  proofs: Array<{
    id: number;
    fileName: string;
    fileType: string;
    proofUrl: string;
    reviewStatus: string;
    uploadedAt: string;
  }>;
}

interface CategoryStats {
  categoryId: number;
  categoryName: string;
  maxPairs: number | null;
  approvedCount: number;
  waitlistCount: number;
  spotsLeft: number | null;
  allowWaitlist: boolean;
}

interface PromotableAlert {
  categoryId: number;
  categoryName: string;
  tournamentId: number;
  tournamentName: string;
  promotableCount: number;
  spotsLeft: number | null;
}

const STATUS_LABELS: Record<RegistrationStatus, string> = {
  pending: "Pendiente",
  approved: "Aprobada",
  rejected: "Rechazada",
  waitlist: "Lista de espera",
  cancelled: "Cancelada",
};

const STATUS_COLORS: Record<RegistrationStatus, string> = {
  pending: "bg-amber-100 text-amber-700 border-amber-200",
  approved: "bg-emerald-100 text-emerald-700 border-emerald-200",
  rejected: "bg-red-100 text-red-700 border-red-200",
  waitlist: "bg-blue-100 text-blue-700 border-blue-200",
  cancelled: "bg-slate-100 text-slate-500 border-slate-200",
};

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  pending: "Pendiente",
  under_review: "En revisión",
  verified: "Verificado",
  rejected: "Rechazado",
  not_required: "No requerido",
};

const PAYMENT_COLORS: Record<PaymentStatus, string> = {
  pending: "bg-slate-100 text-slate-500",
  under_review: "bg-amber-100 text-amber-700",
  verified: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
  not_required: "bg-slate-100 text-slate-400",
};

export default function InscripcionesAdminPage() {
  const { toast } = useToast();
  const [registrations, setRegistrations] = useState<RegistrationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPaymentStatus, setFilterPaymentStatus] = useState<string>("all");
  const [filterTournament, setFilterTournament] = useState<string>("all");

  // Detail dialog
  const [selectedReg, setSelectedReg] = useState<RegistrationRequest | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [categoryStats, setCategoryStats] = useState<CategoryStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Action dialogs
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectNotes, setRejectNotes] = useState("");
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [paymentRejectDialogOpen, setPaymentRejectDialogOpen] = useState(false);
  const [paymentRejectNotes, setPaymentRejectNotes] = useState("");
  const [paymentRejectingId, setPaymentRejectingId] = useState<number | null>(null);

  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [promotableAlerts, setPromotableAlerts] = useState<PromotableAlert[]>([]);

  const fetchPromotableAlerts = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/registration-requests/promotable-alerts", { credentials: "include" });
      if (res.ok) setPromotableAlerts(await res.json());
    } catch {
      // non-critical
    }
  }, []);

  const fetchRegistrations = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterStatus !== "all") params.set("status", filterStatus);
      if (filterPaymentStatus !== "all") params.set("paymentStatus", filterPaymentStatus);
      const res = await fetch(`/api/admin/registration-requests?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Error al cargar solicitudes");
      const data = await res.json();
      setRegistrations(Array.isArray(data) ? data : []);
    } catch {
      toast({ title: "Error al cargar solicitudes", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterPaymentStatus]);

  useEffect(() => {
    fetchRegistrations();
    fetchPromotableAlerts();
  }, [fetchRegistrations, fetchPromotableAlerts]);

  const fetchCategoryStats = useCallback(async (categoryId: number) => {
    setStatsLoading(true);
    try {
      const res = await fetch(`/api/admin/registration-requests/category-stats/${categoryId}`, { credentials: "include" });
      if (res.ok) setCategoryStats(await res.json());
    } catch {
      // non-critical
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const openDetail = (reg: RegistrationRequest) => {
    setSelectedReg(reg);
    setCategoryStats(null);
    setDetailOpen(true);
    fetchCategoryStats(reg.categoryId);
  };

  const doAction = async (id: number, endpoint: string, body?: object, successMsg?: string) => {
    setActionLoading(id);
    try {
      const res = await fetch(`/api/admin/registration-requests/${id}/${endpoint}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");
      await fetchRegistrations();
      await fetchPromotableAlerts();
      setDetailOpen(false);
      toast({ title: successMsg ?? "Acción realizada correctamente" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setActionLoading(null);
    }
  };

  const approveRegistration = (id: number) => doAction(id, "approve", undefined, "Inscripción aprobada correctamente.");
  const markWaitlist = (id: number) => doAction(id, "mark-waitlist", undefined, "Solicitud movida a lista de espera.");
  const verifyPayment = (id: number) => doAction(id, "payment/verify", undefined, "Pago verificado correctamente.");
  const promoteFromWaitlist = (id: number) =>
    doAction(
      id,
      "promote",
      undefined,
      "La pareja fue promovida desde lista de espera y quedó inscrita oficialmente."
    );

  const openRejectDialog = (id: number) => {
    setRejectingId(id);
    setRejectNotes("");
    setRejectDialogOpen(true);
  };
  const confirmReject = async () => {
    if (!rejectingId || !rejectNotes.trim()) return;
    await doAction(rejectingId, "reject", { adminNotes: rejectNotes }, "Inscripción rechazada.");
    setRejectDialogOpen(false);
  };

  const openPaymentRejectDialog = (id: number) => {
    setPaymentRejectingId(id);
    setPaymentRejectNotes("");
    setPaymentRejectDialogOpen(true);
  };
  const confirmPaymentReject = async () => {
    if (!paymentRejectingId) return;
    await doAction(paymentRejectingId, "payment/reject", { notes: paymentRejectNotes }, "Pago rechazado.");
    setPaymentRejectDialogOpen(false);
  };

  // Tournaments for filter
  const tournaments = Array.from(
    new Map(registrations.filter((r) => r.tournament).map((r) => [r.tournament!.id, r.tournament!])).values()
  );

  const filtered = registrations
    .filter((r) => {
      if (filterTournament !== "all" && String(r.tournamentId) !== filterTournament) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        r.player1Name.toLowerCase().includes(q) ||
        r.player2Name.toLowerCase().includes(q) ||
        (r.pairName ?? "").toLowerCase().includes(q) ||
        r.player1Email.toLowerCase().includes(q) ||
        r.player2Email.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      // When viewing waitlist, sort oldest first (highest priority for promotion)
      if (filterStatus === "waitlist") {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      // Default: newest first (already ordered by server)
      return 0;
    });

  // Helper: spot availability for a registration's category (from loaded list)
  const getCategorySpotsInfo = (reg: RegistrationRequest) => {
    // approvedCount from full list (approximation until category-stats is loaded)
    const approvedInCat = registrations.filter(
      (r) => r.categoryId === reg.categoryId && r.status === "approved"
    ).length;
    const waitlistInCat = registrations.filter(
      (r) => r.categoryId === reg.categoryId && r.status === "waitlist"
    ).length;
    return { approvedInCat, waitlistInCat };
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Solicitudes de inscripción</h1>
          <p className="text-slate-500 text-sm mt-0.5">Revisa y gestiona las solicitudes de los jugadores</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchRegistrations} className="gap-2">
          <RefreshCw className="w-4 h-4" /> Actualizar
        </Button>
      </div>

      {/* Promotable alerts banner */}
      {promotableAlerts.length > 0 && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-blue-800">
              {promotableAlerts.length === 1
                ? "Hay parejas listas para promover desde la lista de espera"
                : `Hay ${promotableAlerts.length} categorías con parejas listas para promover`}
            </p>
            <ul className="mt-1 space-y-0.5">
              {promotableAlerts.map((a) => (
                <li key={a.categoryId} className="text-xs text-blue-700 flex items-center gap-1.5">
                  <ArrowUpCircle className="w-3 h-3 shrink-0" />
                  <span>
                    <strong>{a.tournamentName}</strong> — {a.categoryName}:{" "}
                    {a.promotableCount === 1 ? "1 pareja lista" : `${a.promotableCount} parejas listas`}
                    {a.spotsLeft !== null && (
                      <span className="text-blue-500"> · {a.spotsLeft} cupo{a.spotsLeft !== 1 ? "s" : ""} disponible{a.spotsLeft !== 1 ? "s" : ""}</span>
                    )}
                  </span>
                  <button
                    className="ml-1 text-blue-600 underline underline-offset-2 hover:text-blue-800"
                    onClick={() => {
                      setFilterStatus("waitlist");
                      setFilterTournament(String(a.tournamentId));
                    }}
                  >
                    Ver lista
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Stats summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {(["pending", "waitlist", "approved", "rejected"] as RegistrationStatus[]).map((s) => {
          const count = registrations.filter((r) => r.status === s).length;
          const isActive = filterStatus === s;
          return (
            <Card
              key={s}
              className={`border cursor-pointer hover:shadow-md transition-shadow ${isActive ? "ring-2 ring-emerald-400" : ""}`}
              onClick={() => setFilterStatus(isActive ? "all" : s)}
            >
              <CardContent className="pt-4 pb-3 text-center">
                <p className={`text-2xl font-bold ${s === "waitlist" ? "text-blue-600" : s === "approved" ? "text-emerald-600" : s === "rejected" ? "text-red-500" : "text-slate-800"}`}>
                  {count}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{STATUS_LABELS[s]}</p>
              </CardContent>
            </Card>
          );
        })}
        <Card
          className={`border cursor-pointer hover:shadow-md transition-shadow ${filterPaymentStatus === "under_review" ? "ring-2 ring-amber-400" : ""}`}
          onClick={() => setFilterPaymentStatus(filterPaymentStatus === "under_review" ? "all" : "under_review")}
        >
          <CardContent className="pt-4 pb-3 text-center">
            <p className="text-2xl font-bold text-amber-600">
              {registrations.filter((r) => r.paymentStatus === "under_review").length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Pagos en revisión</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="border-0 shadow-sm">
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[200px]">
              <Label className="text-xs text-slate-500">Buscar</Label>
              <div className="relative mt-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Nombre, email..."
                  className="pl-9 h-9"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs text-slate-500">Torneo</Label>
              <Select value={filterTournament} onValueChange={setFilterTournament}>
                <SelectTrigger className="w-[180px] h-9 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los torneos</SelectItem>
                  {tournaments.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs text-slate-500">Estado</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[160px] h-9 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {(Object.keys(STATUS_LABELS) as RegistrationStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs text-slate-500">Estado pago</Label>
              <Select value={filterPaymentStatus} onValueChange={setFilterPaymentStatus}>
                <SelectTrigger className="w-[160px] h-9 mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {(Object.keys(PAYMENT_LABELS) as PaymentStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {PAYMENT_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(filterStatus !== "all" || filterPaymentStatus !== "all" || filterTournament !== "all" || search) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFilterStatus("all");
                  setFilterPaymentStatus("all");
                  setFilterTournament("all");
                  setSearch("");
                }}
              >
                Limpiar filtros
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-0 shadow-md overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <ClipboardList className="w-12 h-12 mb-3" />
            <p className="font-medium">No hay solicitudes</p>
            <p className="text-sm">Prueba con otros filtros</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b">
                <tr>
                  {["Fecha", "Torneo / Categoría", "Pareja", "Monto", "Estado", "Pago", "Comprobante", "Acciones"].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap"
                      >
                        {h === "Fecha" && filterStatus === "waitlist" ? (
                          <span className="flex items-center gap-1">
                            Fecha
                            <span className="text-blue-400 normal-case font-normal">(antigüedad ↑)</span>
                          </span>
                        ) : h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((reg) => {
                  const { approvedInCat, waitlistInCat } = getCategorySpotsInfo(reg);
                  return (
                    <tr key={reg.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-xs">
                        {new Date(reg.createdAt).toLocaleDateString("es-CL")}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800 text-xs">{reg.tournament?.name ?? "—"}</p>
                        <p className="text-slate-400 text-xs">{reg.category?.name ?? "—"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">
                          {reg.pairName || `${reg.player1Name} / ${reg.player2Name}`}
                        </p>
                        <p className="text-xs text-slate-400">{reg.player1Email}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700">
                        {reg.paymentAmount
                          ? `$${Number(reg.paymentAmount).toLocaleString("es-CL")}`
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[reg.status]}`}
                        >
                          {STATUS_LABELS[reg.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${PAYMENT_COLORS[reg.paymentStatus]}`}
                        >
                          {PAYMENT_LABELS[reg.paymentStatus]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {reg.proofs.length > 0 ? (
                          <a
                            href={`/api${reg.proofs[0].proofUrl}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-700 text-xs font-medium"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Ver
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* Detail button */}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            title="Ver detalle"
                            onClick={() => openDetail(reg)}
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </Button>

                          {/* Verify / reject payment */}
                          {reg.paymentStatus === "under_review" && reg.status !== "approved" && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                                title="Verificar pago"
                                disabled={actionLoading === reg.id}
                                onClick={() => verifyPayment(reg.id)}
                              >
                                <CheckCircle className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs text-red-500 hover:text-red-600 hover:bg-red-50"
                                title="Rechazar pago"
                                onClick={() => openPaymentRejectDialog(reg.id)}
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </Button>
                            </>
                          )}

                          {/* Approve (pending with verified payment) */}
                          {reg.status === "pending" && reg.paymentStatus === "verified" && (
                            <Button
                              size="sm"
                              className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700"
                              title="Aprobar inscripción"
                              disabled={actionLoading === reg.id}
                              onClick={() => approveRegistration(reg.id)}
                            >
                              Aprobar
                            </Button>
                          )}

                          {/* Promote from waitlist */}
                          {reg.status === "waitlist" && (
                            <Button
                              size="sm"
                              className="h-7 px-2 text-xs bg-blue-600 hover:bg-blue-700 gap-1"
                              title="Promover desde lista de espera"
                              disabled={actionLoading === reg.id || reg.paymentStatus !== "verified"}
                              onClick={() => promoteFromWaitlist(reg.id)}
                            >
                              <ArrowUpCircle className="w-3 h-3" />
                              Promover
                            </Button>
                          )}

                          {/* Move to waitlist / reject (pending only) */}
                          {reg.status === "pending" && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs text-blue-500 hover:bg-blue-50"
                                title="Mover a lista de espera"
                                onClick={() => markWaitlist(reg.id)}
                              >
                                <Clock className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs text-red-400 hover:bg-red-50"
                                title="Rechazar"
                                onClick={() => openRejectDialog(reg.id)}
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </Button>
                            </>
                          )}

                          {/* Reject waitlist */}
                          {reg.status === "waitlist" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs text-red-400 hover:bg-red-50"
                              title="Rechazar"
                              onClick={() => openRejectDialog(reg.id)}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedReg && (
            <>
              <DialogHeader>
                <DialogTitle>Solicitud #{selectedReg.id}</DialogTitle>
                <DialogDescription>
                  {selectedReg.tournament?.name} — {selectedReg.category?.name}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5 mt-2">
                {/* Status badges */}
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`px-3 py-1 rounded-full text-sm font-medium border ${STATUS_COLORS[selectedReg.status]}`}
                  >
                    {STATUS_LABELS[selectedReg.status]}
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-sm font-medium ${PAYMENT_COLORS[selectedReg.paymentStatus]}`}
                  >
                    Pago: {PAYMENT_LABELS[selectedReg.paymentStatus]}
                  </span>
                  {selectedReg.paymentAmount && (
                    <span className="text-sm font-semibold text-slate-700">
                      ${Number(selectedReg.paymentAmount).toLocaleString("es-CL")}
                    </span>
                  )}
                </div>

                {/* Category capacity */}
                {!statsLoading && categoryStats && (
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <p className="text-xs font-semibold text-slate-400 uppercase mb-2 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" /> Cupos en {categoryStats.categoryName}
                    </p>
                    <div className="flex flex-wrap gap-4 text-sm">
                      {categoryStats.maxPairs !== null && (
                        <span className="text-slate-600">
                          Cupo máx: <strong>{categoryStats.maxPairs}</strong>
                        </span>
                      )}
                      <span className="text-emerald-700">
                        Aprobadas: <strong>{categoryStats.approvedCount}</strong>
                      </span>
                      <span className="text-blue-600">
                        En espera: <strong>{categoryStats.waitlistCount}</strong>
                      </span>
                      {categoryStats.spotsLeft !== null ? (
                        <span className={categoryStats.spotsLeft > 0 ? "text-emerald-700 font-semibold" : "text-red-600 font-semibold"}>
                          Disponibles: {categoryStats.spotsLeft}
                        </span>
                      ) : (
                        <span className="text-slate-400">Sin límite de cupos</span>
                      )}
                    </div>
                    {categoryStats.spotsLeft !== null && categoryStats.spotsLeft === 0 && (
                      <p className="text-xs text-red-500 flex items-center gap-1 mt-2">
                        <Ban className="w-3.5 h-3.5" />
                        Categoría llena — libera un cupo cancelando una inscripción aprobada para poder promover.
                      </p>
                    )}
                  </div>
                )}
                {statsLoading && (
                  <div className="h-14 bg-slate-50 rounded-lg border animate-pulse" />
                )}

                {/* Players */}
                <div className="grid grid-cols-2 gap-4">
                  {[
                    {
                      label: "Jugador 1",
                      name: selectedReg.player1Name,
                      email: selectedReg.player1Email,
                      phone: selectedReg.player1Phone,
                    },
                    {
                      label: "Jugador 2",
                      name: selectedReg.player2Name,
                      email: selectedReg.player2Email,
                      phone: selectedReg.player2Phone,
                    },
                  ].map((p) => (
                    <div key={p.label} className="border rounded-lg p-3 space-y-1">
                      <p className="text-xs font-semibold text-slate-400 uppercase">{p.label}</p>
                      <p className="font-semibold text-slate-800">{p.name}</p>
                      <p className="text-sm text-slate-500">{p.email}</p>
                      <p className="text-sm text-slate-500">{p.phone}</p>
                    </div>
                  ))}
                </div>

                {selectedReg.notes && (
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase mb-1">Observaciones del jugador</p>
                    <p className="text-sm text-slate-600 bg-slate-50 rounded-md p-3">{selectedReg.notes}</p>
                  </div>
                )}

                {selectedReg.adminNotes && (
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase mb-1">Notas del admin</p>
                    <p className="text-sm text-slate-600 bg-amber-50 rounded-md p-3">{selectedReg.adminNotes}</p>
                  </div>
                )}

                {/* Payment proofs */}
                {selectedReg.proofs.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase mb-2">Comprobantes subidos</p>
                    <div className="space-y-2">
                      {selectedReg.proofs.map((proof) => (
                        <div key={proof.id} className="border rounded-lg p-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-slate-400" />
                            <div>
                              <p className="text-sm font-medium">{proof.fileName}</p>
                              <p className="text-xs text-slate-400">
                                Subido: {new Date(proof.uploadedAt).toLocaleDateString("es-CL")} — Estado:{" "}
                                <span
                                  className={
                                    proof.reviewStatus === "accepted"
                                      ? "text-emerald-600"
                                      : proof.reviewStatus === "rejected"
                                        ? "text-red-500"
                                        : "text-amber-600"
                                  }
                                >
                                  {proof.reviewStatus}
                                </span>
                              </p>
                            </div>
                          </div>
                          <a
                            href={`/api${proof.proofUrl}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-emerald-600 hover:text-emerald-700 font-medium flex items-center gap-1"
                          >
                            {proof.fileType.includes("image") ? "Ver imagen" : "Ver PDF"}
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="border-t pt-4 space-y-3">
                  <p className="text-xs font-semibold text-slate-400 uppercase">Acciones</p>

                  <div className="flex flex-wrap gap-2">
                    {/* Verify / reject payment */}
                    {selectedReg.paymentStatus === "under_review" && selectedReg.status !== "approved" && (
                      <>
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
                          onClick={() => verifyPayment(selectedReg.id)}
                          disabled={actionLoading === selectedReg.id}
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Verificar pago
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-300 text-red-600 gap-1.5"
                          onClick={() => {
                            setDetailOpen(false);
                            openPaymentRejectDialog(selectedReg.id);
                          }}
                        >
                          <XCircle className="w-3.5 h-3.5" /> Rechazar pago
                        </Button>
                      </>
                    )}

                    {/* Approve (pending with verified payment) */}
                    {selectedReg.status === "pending" && selectedReg.paymentStatus === "verified" && (
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
                        onClick={() => approveRegistration(selectedReg.id)}
                        disabled={actionLoading === selectedReg.id}
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> Aprobar inscripción
                      </Button>
                    )}

                    {/* Promote from waitlist */}
                    {selectedReg.status === "waitlist" && (
                      <div className="flex flex-col gap-2 w-full">
                        {selectedReg.paymentStatus !== "verified" ? (
                          <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>Debes verificar el pago antes de poder promover esta solicitud.</span>
                          </div>
                        ) : categoryStats && categoryStats.spotsLeft === 0 ? (
                          <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                            <Ban className="w-4 h-4 shrink-0" />
                            <span>No hay cupos disponibles. Cancela una inscripción aprobada para liberar espacio.</span>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            className="bg-blue-600 hover:bg-blue-700 gap-1.5 w-fit"
                            onClick={() => promoteFromWaitlist(selectedReg.id)}
                            disabled={actionLoading === selectedReg.id}
                          >
                            <ArrowUpCircle className="w-4 h-4" />
                            Promover desde lista de espera
                          </Button>
                        )}
                      </div>
                    )}

                    {/* Move to waitlist / reject (pending) */}
                    {selectedReg.status === "pending" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5"
                          onClick={() => markWaitlist(selectedReg.id)}
                        >
                          <Clock className="w-3.5 h-3.5" /> Lista de espera
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-300 text-red-600 gap-1.5"
                          onClick={() => {
                            setDetailOpen(false);
                            openRejectDialog(selectedReg.id);
                          }}
                        >
                          <XCircle className="w-3.5 h-3.5" /> Rechazar
                        </Button>
                      </>
                    )}

                    {/* Reject waitlist */}
                    {selectedReg.status === "waitlist" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-300 text-red-600 gap-1.5"
                        onClick={() => {
                          setDetailOpen(false);
                          openRejectDialog(selectedReg.id);
                        }}
                      >
                        <XCircle className="w-3.5 h-3.5" /> Rechazar solicitud
                      </Button>
                    )}
                  </div>

                  {/* Pending reminder */}
                  {selectedReg.status === "pending" && selectedReg.paymentStatus === "under_review" && (
                    <p className="text-xs text-amber-600 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Verifica el pago antes de aprobar o promover la inscripción.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject inscription dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rechazar inscripción</DialogTitle>
            <DialogDescription>Indica el motivo del rechazo. Esta nota será guardada.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label>Motivo del rechazo *</Label>
            <Textarea
              value={rejectNotes}
              onChange={(e) => setRejectNotes(e.target.value)}
              placeholder="Ej: El comprobante no coincide con el monto indicado..."
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRejectDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmReject}
              disabled={!rejectNotes.trim() || actionLoading !== null}
            >
              Rechazar inscripción
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject payment dialog */}
      <Dialog open={paymentRejectDialogOpen} onOpenChange={setPaymentRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rechazar comprobante de pago</DialogTitle>
            <DialogDescription>Indica el motivo del rechazo del pago.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label>Notas (opcional)</Label>
            <Textarea
              value={paymentRejectNotes}
              onChange={(e) => setPaymentRejectNotes(e.target.value)}
              placeholder="Ej: El comprobante no es legible..."
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPaymentRejectDialogOpen(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={confirmPaymentReject} disabled={actionLoading !== null}>
              Rechazar pago
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
