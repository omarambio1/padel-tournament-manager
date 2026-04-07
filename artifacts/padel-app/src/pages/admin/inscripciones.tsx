import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  DollarSign,
  Eye,
  FileText,
  User,
  Filter,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
  Search,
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

  // Action dialogs
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectNotes, setRejectNotes] = useState("");
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [paymentRejectDialogOpen, setPaymentRejectDialogOpen] = useState(false);
  const [paymentRejectNotes, setPaymentRejectNotes] = useState("");
  const [paymentRejectingId, setPaymentRejectingId] = useState<number | null>(null);

  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const fetchRegistrations = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterStatus !== "all") params.set("status", filterStatus);
      if (filterPaymentStatus !== "all") params.set("paymentStatus", filterPaymentStatus);
      const res = await fetch(`/api/admin/registration-requests?${params.toString()}`);
      const data = await res.json();
      setRegistrations(data);
    } catch {
      toast({ title: "Error al cargar solicitudes", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterPaymentStatus]);

  useEffect(() => {
    fetchRegistrations();
  }, [fetchRegistrations]);

  const doAction = async (id: number, endpoint: string, body?: object) => {
    setActionLoading(id);
    try {
      const res = await fetch(`/api/admin/registration-requests/${id}/${endpoint}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");
      await fetchRegistrations();
      setDetailOpen(false);
      toast({ title: "Acción realizada correctamente" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setActionLoading(null);
    }
  };

  const approveRegistration = (id: number) => doAction(id, "approve");
  const markWaitlist = (id: number) => doAction(id, "mark-waitlist");
  const verifyPayment = (id: number) => doAction(id, "payment/verify");

  const openRejectDialog = (id: number) => {
    setRejectingId(id);
    setRejectNotes("");
    setRejectDialogOpen(true);
  };
  const confirmReject = async () => {
    if (!rejectingId || !rejectNotes.trim()) return;
    await doAction(rejectingId, "reject", { adminNotes: rejectNotes });
    setRejectDialogOpen(false);
  };

  const openPaymentRejectDialog = (id: number) => {
    setPaymentRejectingId(id);
    setPaymentRejectNotes("");
    setPaymentRejectDialogOpen(true);
  };
  const confirmPaymentReject = async () => {
    if (!paymentRejectingId) return;
    await doAction(paymentRejectingId, "payment/reject", { notes: paymentRejectNotes });
    setPaymentRejectDialogOpen(false);
  };

  // Tournaments for filter
  const tournaments = Array.from(new Map(
    registrations.filter((r) => r.tournament).map((r) => [r.tournament!.id, r.tournament!])
  ).values());

  const filtered = registrations.filter((r) => {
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
  });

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

      {/* Stats summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {(["pending", "approved", "rejected", "waitlist"] as RegistrationStatus[]).map((s) => {
          const count = registrations.filter((r) => r.status === s).length;
          return (
            <Card
              key={s}
              className={`border cursor-pointer hover:shadow-md transition-shadow ${filterStatus === s ? "ring-2 ring-emerald-400" : ""}`}
              onClick={() => setFilterStatus(filterStatus === s ? "all" : s)}
            >
              <CardContent className="pt-4 pb-3 text-center">
                <p className="text-2xl font-bold text-slate-800">{count}</p>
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
            <p className="text-2xl font-bold text-amber-600">{registrations.filter((r) => r.paymentStatus === "under_review").length}</p>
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
                    <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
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
                    <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>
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
                    <SelectItem key={s} value={s}>{PAYMENT_LABELS[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(filterStatus !== "all" || filterPaymentStatus !== "all" || filterTournament !== "all" || search) && (
              <Button variant="ghost" size="sm" onClick={() => { setFilterStatus("all"); setFilterPaymentStatus("all"); setFilterTournament("all"); setSearch(""); }}>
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
                  {["Fecha", "Torneo / Categoría", "Pareja", "Monto", "Estado", "Pago", "Comprobante", "Acciones"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((reg) => (
                  <tr key={reg.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-xs">
                      {new Date(reg.createdAt).toLocaleDateString("es-CL")}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800 text-xs">{reg.tournament?.name ?? "—"}</p>
                      <p className="text-slate-400 text-xs">{reg.category?.name ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{reg.pairName || `${reg.player1Name} / ${reg.player2Name}`}</p>
                      <p className="text-xs text-slate-400">{reg.player1Email}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      {reg.paymentAmount ? `$${Number(reg.paymentAmount).toLocaleString("es-CL")}` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[reg.status]}`}>
                        {STATUS_LABELS[reg.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${PAYMENT_COLORS[reg.paymentStatus]}`}>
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
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => { setSelectedReg(reg); setDetailOpen(true); }}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Button>

                        {reg.paymentStatus === "under_review" && reg.status !== "approved" && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                              disabled={actionLoading === reg.id}
                              onClick={() => verifyPayment(reg.id)}
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs text-red-500 hover:text-red-600 hover:bg-red-50"
                              onClick={() => openPaymentRejectDialog(reg.id)}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}

                        {(reg.status === "pending" || reg.status === "waitlist") && reg.paymentStatus === "verified" && (
                          <Button
                            size="sm"
                            className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700"
                            disabled={actionLoading === reg.id}
                            onClick={() => approveRegistration(reg.id)}
                          >
                            Aprobar
                          </Button>
                        )}

                        {reg.status === "pending" && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs text-blue-500 hover:bg-blue-50"
                              onClick={() => markWaitlist(reg.id)}
                            >
                              <Clock className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs text-red-400 hover:bg-red-50"
                              onClick={() => openRejectDialog(reg.id)}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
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
                {/* Status */}
                <div className="flex items-center gap-3">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium border ${STATUS_COLORS[selectedReg.status]}`}>
                    {STATUS_LABELS[selectedReg.status]}
                  </span>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${PAYMENT_COLORS[selectedReg.paymentStatus]}`}>
                    Pago: {PAYMENT_LABELS[selectedReg.paymentStatus]}
                  </span>
                  {selectedReg.paymentAmount && (
                    <span className="text-sm font-semibold text-slate-700">
                      ${Number(selectedReg.paymentAmount).toLocaleString("es-CL")}
                    </span>
                  )}
                </div>

                {/* Players */}
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { label: "Jugador 1", name: selectedReg.player1Name, email: selectedReg.player1Email, phone: selectedReg.player1Phone },
                    { label: "Jugador 2", name: selectedReg.player2Name, email: selectedReg.player2Email, phone: selectedReg.player2Phone },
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
                                Subido: {new Date(proof.uploadedAt).toLocaleDateString("es-CL")} —
                                Estado: <span className={proof.reviewStatus === "accepted" ? "text-emerald-600" : proof.reviewStatus === "rejected" ? "text-red-500" : "text-amber-600"}>{proof.reviewStatus}</span>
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
                <div className="border-t pt-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-400 uppercase mb-3">Acciones</p>
                  <div className="flex flex-wrap gap-2">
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
                          onClick={() => { setDetailOpen(false); openPaymentRejectDialog(selectedReg.id); }}
                        >
                          <XCircle className="w-3.5 h-3.5" /> Rechazar pago
                        </Button>
                      </>
                    )}

                    {(selectedReg.status === "pending" || selectedReg.status === "waitlist") && selectedReg.paymentStatus === "verified" && (
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
                        onClick={() => approveRegistration(selectedReg.id)}
                        disabled={actionLoading === selectedReg.id}
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> Aprobar inscripción
                      </Button>
                    )}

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
                          onClick={() => { setDetailOpen(false); openRejectDialog(selectedReg.id); }}
                        >
                          <XCircle className="w-3.5 h-3.5" /> Rechazar
                        </Button>
                      </>
                    )}
                  </div>

                  {selectedReg.status === "pending" && selectedReg.paymentStatus === "under_review" && (
                    <p className="text-xs text-amber-600 flex items-center gap-1 mt-2">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Verifica el pago antes de aprobar la inscripción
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
            <Button variant="ghost" onClick={() => setRejectDialogOpen(false)}>Cancelar</Button>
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
            <Button variant="ghost" onClick={() => setPaymentRejectDialogOpen(false)}>Cancelar</Button>
            <Button
              variant="destructive"
              onClick={confirmPaymentReject}
              disabled={actionLoading !== null}
            >
              Rechazar pago
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
