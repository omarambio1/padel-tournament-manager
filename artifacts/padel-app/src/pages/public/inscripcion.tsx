import { useEffect, useState, useRef } from "react";
import { Link, useParams, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Trophy, MapPin, ChevronLeft, CheckCircle, Upload, File, X, AlertTriangle, Banknote, Copy, ClipboardCopy,
} from "lucide-react";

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
  slug: string | null;
  isRegistrationOpen: boolean;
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
  registrationInstructions: string | null;
  categories: CategoryPublic[];
}

function formatDate(d: string | null) {
  if (!d) return null;
  return new Date(d).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
}

function BankInfo({ tournament, copiedField, onCopy }: {
  tournament: TournamentPublicDetail;
  copiedField: string | null;
  onCopy: (value: string, field: string) => void;
}) {
  // Warning state: tournament expects global config but it's not set up
  if (tournament.paymentConfigWarning) {
    return (
      <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 space-y-2">
        <p className="font-semibold text-orange-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          Información de pago no disponible
        </p>
        <p className="text-sm text-orange-600 leading-relaxed">
          {tournament.paymentConfigWarning === "no_global_config"
            ? "El organizador aún no ha configurado los datos bancarios. Contacta al organizador para obtener los datos de transferencia antes de inscribirte."
            : "La cuenta bancaria global del organizador está deshabilitada. Contacta al organizador para obtener los datos de transferencia."}
        </p>
      </div>
    );
  }

  const fields = [
    { label: "Banco", value: tournament.bankName, key: "bank" },
    { label: "Tipo de cuenta", value: tournament.accountType, key: "type" },
    { label: "Número de cuenta", value: tournament.accountNumber, key: "number" },
    { label: "Titular", value: tournament.accountHolderName, key: "holder" },
    { label: "RUT", value: tournament.accountHolderRut, key: "rut" },
    { label: "Correo", value: tournament.transferEmail, key: "email" },
    { label: "Teléfono", value: tournament.transferPhone, key: "phone" },
  ].filter((f) => f.value);

  const copyAll = () => {
    const text = fields.map((f) => `${f.label}: ${f.value}`).join("\n");
    onCopy(text, "all");
  };

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-blue-800 flex items-center gap-2">
          <Banknote className="w-4 h-4" />
          Datos para la transferencia
        </p>
        <button
          type="button"
          onClick={copyAll}
          className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium border border-blue-200 rounded px-2 py-1 hover:bg-blue-100 transition-colors"
        >
          {copiedField === "all" ? (
            <><CheckCircle className="w-3 h-3" /> ¡Copiado!</>
          ) : (
            <><ClipboardCopy className="w-3 h-3" /> Copiar todo</>
          )}
        </button>
      </div>
      <div className="grid gap-2">
        {fields.map((f) => (
          <div key={f.key} className="flex items-center justify-between">
            <div>
              <p className="text-xs text-blue-500 uppercase tracking-wide">{f.label}</p>
              <p className="text-sm font-semibold text-blue-900">{f.value}</p>
            </div>
            <button
              type="button"
              onClick={() => onCopy(f.value!, f.key)}
              className="flex items-center gap-1 text-blue-500 hover:text-blue-700 px-2 py-1 rounded hover:bg-blue-100 transition-colors text-xs font-medium ml-2 shrink-0"
              title="Copiar"
            >
              {copiedField === f.key ? (
                <><CheckCircle className="w-3 h-3" /> Copiado</>
              ) : (
                <><Copy className="w-3 h-3" /> Copiar</>
              )}
            </button>
          </div>
        ))}
      </div>
      {tournament.transferInstructions && (
        <div className="border-t border-blue-200 pt-3">
          <p className="text-xs text-blue-600 font-medium mb-1">Instrucciones</p>
          <p className="text-xs text-blue-700 whitespace-pre-wrap">{tournament.transferInstructions}</p>
        </div>
      )}
    </div>
  );
}

type UploadState = "idle" | "uploading" | "done" | "error";

export default function InscripcionPage() {
  const { slug } = useParams<{ slug: string }>();
  const [, navigate] = useLocation();

  const searchParams = new URLSearchParams(window.location.search);
  const defaultCategory = searchParams.get("categoria") ?? "";

  const [tournament, setTournament] = useState<TournamentPublicDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Form state
  const [categoryId, setCategoryId] = useState(defaultCategory);
  const [pairName, setPairName] = useState("");
  const [player1Name, setPlayer1Name] = useState("");
  const [player1Phone, setPlayer1Phone] = useState("");
  const [player1Email, setPlayer1Email] = useState("");
  const [player2Name, setPlayer2Name] = useState("");
  const [player2Phone, setPlayer2Phone] = useState("");
  const [player2Email, setPlayer2Email] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");

  // File upload state
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [uploadedFile, setUploadedFile] = useState<{ name: string; url: string; type: string } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const selectedCategory = tournament?.categories.find((c) => String(c.id) === categoryId) ?? null;
  const entryFee = selectedCategory?.entryFee ? Number(selectedCategory.entryFee) : null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileError(null);

    // Validate type
    const allowed = ["application/pdf", "image/jpeg", "image/jpg", "image/png"];
    if (!allowed.includes(file.type)) {
      setFileError("Tipo de archivo no permitido. Use PDF, JPG o PNG.");
      return;
    }

    // Validate size (max 10 MB)
    if (file.size > 10 * 1024 * 1024) {
      setFileError("El archivo no puede superar los 10 MB.");
      return;
    }

    setUploadState("uploading");

    try {
      // Step 1: Request presigned URL
      const res = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al obtener URL de subida");
      }

      const { uploadURL, objectPath } = await res.json();

      // Step 2: Upload directly to GCS
      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!uploadRes.ok) {
        throw new Error("Error al subir el archivo");
      }

      setUploadedFile({ name: file.name, url: objectPath, type: file.type });
      setUploadState("done");
    } catch (err: any) {
      setFileError(err.message || "Error al subir el archivo");
      setUploadState("error");
    }
  };

  const removeFile = () => {
    setUploadedFile(null);
    setUploadState("idle");
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const validate = (): string | null => {
    if (!categoryId) return "Selecciona una categoría";
    if (!player1Name.trim() || player1Name.length < 2) return "Ingresa el nombre completo del Jugador 1";
    if (!player1Phone.trim() || player1Phone.length < 6) return "Ingresa el teléfono del Jugador 1";
    if (!player1Email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(player1Email)) return "Ingresa un email válido para el Jugador 1";
    if (!player2Name.trim() || player2Name.length < 2) return "Ingresa el nombre completo del Jugador 2";
    if (!player2Phone.trim() || player2Phone.length < 6) return "Ingresa el teléfono del Jugador 2";
    if (!player2Email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(player2Email)) return "Ingresa un email válido para el Jugador 2";
    if (player1Email.toLowerCase() === player2Email.toLowerCase()) return "Los dos jugadores deben tener emails distintos";
    if (tournament?.bankAccountEnabled && !tournament.paymentConfigWarning && !uploadedFile) return "Debes subir el comprobante de transferencia";
    if (tournament?.bankAccountEnabled && !tournament.paymentConfigWarning && !paymentAmount) return "Ingresa el monto transferido";
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validationError = validate();
    if (validationError) {
      setSubmitError(validationError);
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/public/registration-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId: tournament!.id,
          categoryId: parseInt(categoryId, 10),
          pairName: pairName.trim() || undefined,
          player1Name: player1Name.trim(),
          player1Phone: player1Phone.trim(),
          player1Email: player1Email.trim().toLowerCase(),
          player2Name: player2Name.trim(),
          player2Phone: player2Phone.trim(),
          player2Email: player2Email.trim().toLowerCase(),
          notes: notes.trim() || undefined,
          paymentAmount: paymentAmount ? parseFloat(paymentAmount) : undefined,
          proofFileUrl: uploadedFile?.url,
          proofFileName: uploadedFile?.name,
          proofFileType: uploadedFile?.type,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al enviar la inscripción");
      }

      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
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

  if (!tournament.isRegistrationOpen) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center max-w-md mx-auto p-8">
          <AlertTriangle className="w-12 h-12 text-orange-400 mx-auto mb-4" />
          <p className="text-xl font-semibold text-slate-600 mb-2">Inscripción cerrada</p>
          <p className="text-slate-400 mb-6">Las inscripciones para este torneo no están disponibles.</p>
          <Link href={`/torneos/${slug}`}>
            <Button variant="outline">Ver torneo</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-emerald-50 flex items-center justify-center px-4">
        <Card className="max-w-md w-full border-0 shadow-xl text-center">
          <CardContent className="pt-10 pb-8 space-y-4">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle className="w-9 h-9 text-emerald-500" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">¡Solicitud enviada!</h2>
            <p className="text-slate-600 leading-relaxed">
              Tu solicitud fue enviada correctamente. Tu inscripción quedará sujeta a validación del pago y aprobación del organizador.
            </p>
            <p className="text-sm text-slate-400">Te contactaremos a través del email o teléfono proporcionado.</p>
            <div className="pt-2 flex flex-col gap-2">
              <Link href={`/torneos/${slug}`}>
                <Button variant="outline" className="w-full">Ver torneo</Button>
              </Link>
              <Link href="/torneos">
                <Button variant="ghost" className="w-full">Todos los torneos</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-emerald-50">
      {/* Header */}
      <header className="bg-white border-b shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-emerald-500 rounded-lg flex items-center justify-center">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg text-slate-800">Padel Manager</span>
          </div>
          <Link href={`/torneos/${slug}`}>
            <Button variant="ghost" size="sm" className="gap-2">
              <ChevronLeft className="w-4 h-4" /> Volver al torneo
            </Button>
          </Link>
        </div>
      </header>

      {/* Sub-header */}
      <div className="bg-gradient-to-r from-slate-800 to-emerald-700 text-white py-8">
        <div className="max-w-4xl mx-auto px-4">
          <p className="text-emerald-300 text-sm mb-1">{tournament.name}</p>
          <h1 className="text-2xl font-bold">Formulario de inscripción</h1>
          {tournament.venue && (
            <div className="flex items-center gap-2 text-emerald-100 text-sm mt-1">
              <MapPin className="w-3.5 h-3.5" /> {tournament.venue}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-3">
          {/* Main form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Category selection */}
            <Card className="border-0 shadow-md">
              <CardHeader>
                <CardTitle className="text-base">1. Selección de categoría</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="category">Categoría *</Label>
                  <Select value={categoryId} onValueChange={setCategoryId}>
                    <SelectTrigger className="mt-1.5">
                      <SelectValue placeholder="Selecciona una categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {tournament.categories.map((cat) => (
                        <SelectItem
                          key={cat.id}
                          value={String(cat.id)}
                          disabled={cat.isFull && !cat.allowWaitlist}
                        >
                          {cat.name}
                          {cat.entryFee ? ` — $${Number(cat.entryFee).toLocaleString("es-CL")}` : " — Gratis"}
                          {cat.isFull && cat.allowWaitlist ? " (lista de espera)" : ""}
                          {cat.isFull && !cat.allowWaitlist ? " (sin cupos)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedCategory && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-md p-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-emerald-800">{selectedCategory.name}</p>
                      {selectedCategory.spotsLeft !== null && (
                        <p className="text-sm text-emerald-600">
                          {selectedCategory.spotsLeft} cupos disponibles
                        </p>
                      )}
                    </div>
                    {entryFee !== null && (
                      <div className="text-right">
                        <p className="text-lg font-bold text-emerald-700">${entryFee.toLocaleString("es-CL")}</p>
                        <p className="text-xs text-emerald-500">por pareja</p>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Players info */}
            <Card className="border-0 shadow-md">
              <CardHeader>
                <CardTitle className="text-base">2. Información de la pareja</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="pairName">Nombre de la pareja (opcional)</Label>
                  <Input id="pairName" value={pairName} onChange={(e) => setPairName(e.target.value)} placeholder="Ej: Lopez / Garcia" className="mt-1.5" />
                </div>

                <Separator />
                <p className="text-sm font-semibold text-slate-600">Jugador 1</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="p1name">Nombre completo *</Label>
                    <Input id="p1name" value={player1Name} onChange={(e) => setPlayer1Name(e.target.value)} placeholder="Carlos Lopez" className="mt-1.5" required />
                  </div>
                  <div>
                    <Label htmlFor="p1phone">Teléfono *</Label>
                    <Input id="p1phone" value={player1Phone} onChange={(e) => setPlayer1Phone(e.target.value)} placeholder="+56912345678" type="tel" className="mt-1.5" required />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor="p1email">Email *</Label>
                    <Input id="p1email" value={player1Email} onChange={(e) => setPlayer1Email(e.target.value)} placeholder="carlos@email.com" type="email" className="mt-1.5" required />
                  </div>
                </div>

                <Separator />
                <p className="text-sm font-semibold text-slate-600">Jugador 2</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="p2name">Nombre completo *</Label>
                    <Input id="p2name" value={player2Name} onChange={(e) => setPlayer2Name(e.target.value)} placeholder="Juan Garcia" className="mt-1.5" required />
                  </div>
                  <div>
                    <Label htmlFor="p2phone">Teléfono *</Label>
                    <Input id="p2phone" value={player2Phone} onChange={(e) => setPlayer2Phone(e.target.value)} placeholder="+56987654321" type="tel" className="mt-1.5" required />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor="p2email">Email *</Label>
                    <Input id="p2email" value={player2Email} onChange={(e) => setPlayer2Email(e.target.value)} placeholder="juan@email.com" type="email" className="mt-1.5" required />
                  </div>
                </div>

                <div>
                  <Label htmlFor="notes">Observaciones (opcional)</Label>
                  <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Alguna observación para el organizador..." rows={3} className="mt-1.5 resize-none" />
                </div>
              </CardContent>
            </Card>

            {/* Payment */}
            {(tournament.bankAccountEnabled || tournament.paymentConfigWarning) && (
              <Card className="border-0 shadow-md">
                <CardHeader>
                  <CardTitle className="text-base">3. Comprobante de pago</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <BankInfo tournament={tournament} copiedField={copiedField} onCopy={copyToClipboard} />

                  {/* Hide amount/file fields when payment config is broken — user can't pay yet */}
                  {!tournament.paymentConfigWarning && (
                  <div className="space-y-4">
                  <div>
                    <Label htmlFor="amount">Monto transferido *</Label>
                    <div className="relative mt-1.5">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">$</span>
                      <Input
                        id="amount"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        placeholder={entryFee ? String(entryFee) : "0"}
                        type="number"
                        min="0"
                        className="pl-7"
                      />
                    </div>
                  </div>

                  <div>
                    <Label>Comprobante de transferencia *</Label>
                    <p className="text-xs text-slate-400 mt-0.5 mb-2">PDF, JPG o PNG — máximo 10 MB</p>

                    {uploadState === "idle" || uploadState === "error" ? (
                      <div
                        className="border-2 border-dashed border-slate-200 rounded-lg p-6 text-center cursor-pointer hover:border-emerald-300 hover:bg-emerald-50 transition-colors"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm text-slate-500">Haz clic para subir tu comprobante</p>
                        <p className="text-xs text-slate-400 mt-1">PDF, JPG, JPEG, PNG</p>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={handleFileChange}
                        />
                      </div>
                    ) : uploadState === "uploading" ? (
                      <div className="border rounded-lg p-6 text-center">
                        <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <p className="text-sm text-slate-500">Subiendo archivo...</p>
                      </div>
                    ) : (
                      <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <File className="w-5 h-5 text-emerald-500" />
                          <div>
                            <p className="text-sm font-medium text-slate-700">{uploadedFile?.name}</p>
                            <p className="text-xs text-emerald-600">Subido correctamente</p>
                          </div>
                        </div>
                        <button type="button" onClick={removeFile} className="text-slate-400 hover:text-red-500 transition-colors">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {fileError && (
                      <p className="text-red-500 text-sm mt-2 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> {fileError}
                      </p>
                    )}
                  </div>
                  </div>)}
                </CardContent>
              </Card>
            )}

            {/* Submit */}
            {submitError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <p className="text-sm text-red-700">{submitError}</p>
              </div>
            )}

            <Button
              type="submit"
              className="w-full bg-emerald-600 hover:bg-emerald-700 py-6 text-base font-semibold gap-2"
              disabled={submitting || uploadState === "uploading"}
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Enviando inscripción...
                </>
              ) : "Enviar inscripción"}
            </Button>
            <p className="text-xs text-center text-slate-400">
              Al enviar, tu solicitud quedará pendiente de revisión por el organizador.
            </p>
          </div>

          {/* Sidebar summary */}
          <div className="space-y-4">
            <Card className="border-0 shadow-md sticky top-6">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-slate-600 uppercase tracking-wide">Resumen</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <p className="text-xs text-slate-400">Torneo</p>
                  <p className="font-semibold text-slate-800">{tournament.name}</p>
                </div>
                {selectedCategory && (
                  <>
                    <div>
                      <p className="text-xs text-slate-400">Categoría</p>
                      <p className="font-semibold text-slate-800">{selectedCategory.name}</p>
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Valor inscripción</span>
                      <span className="font-bold text-lg text-emerald-600">
                        {entryFee !== null ? `$${entryFee.toLocaleString("es-CL")}` : "Gratis"}
                      </span>
                    </div>
                  </>
                )}

                {tournament.bankAccountEnabled && (
                  <div className="bg-amber-50 border border-amber-200 rounded-md p-3 text-xs text-amber-700">
                    <p className="font-medium mb-1">⚠️ Recuerda</p>
                    <p>Debes realizar la transferencia ANTES de enviar el formulario y subir el comprobante.</p>
                  </div>
                )}

                <div className="bg-slate-50 rounded-md p-3 text-xs text-slate-500">
                  Tu inscripción quedará en estado <strong>pendiente</strong> hasta que el organizador verifique el pago y apruebe la solicitud.
                </div>
              </CardContent>
            </Card>
          </div>
        </form>
      </div>

      <footer className="border-t bg-white mt-16 py-6 text-center text-sm text-slate-400">
        Padel Manager — Sistema de gestión de torneos
      </footer>
    </div>
  );
}
