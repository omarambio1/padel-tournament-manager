import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Settings, CreditCard, Save, RefreshCw, CheckCircle, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

interface PaymentSettings {
  id: number;
  bankAccountEnabled: boolean;
  bankName: string | null;
  accountType: string | null;
  accountNumber: string | null;
  accountHolderName: string | null;
  accountHolderRut: string | null;
  transferEmail: string | null;
  transferPhone: string | null;
  transferInstructions: string | null;
  updatedAt: string;
}

function SettingField({
  label,
  id,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="bg-white"
      />
    </div>
  );
}

export default function ConfiguracionPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<PaymentSettings | null>(null);

  // form fields
  const [bankAccountEnabled, setBankAccountEnabled] = useState(false);
  const [bankName, setBankName] = useState("");
  const [accountType, setAccountType] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [accountHolderRut, setAccountHolderRut] = useState("");
  const [transferEmail, setTransferEmail] = useState("");
  const [transferPhone, setTransferPhone] = useState("");
  const [transferInstructions, setTransferInstructions] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings/payment", { credentials: "include" });
      if (!res.ok) throw new Error("Error al cargar configuración");
      const data: PaymentSettings = await res.json();
      setSettings(data);
      setBankAccountEnabled(data.bankAccountEnabled);
      setBankName(data.bankName ?? "");
      setAccountType(data.accountType ?? "");
      setAccountNumber(data.accountNumber ?? "");
      setAccountHolderName(data.accountHolderName ?? "");
      setAccountHolderRut(data.accountHolderRut ?? "");
      setTransferEmail(data.transferEmail ?? "");
      setTransferPhone(data.transferPhone ?? "");
      setTransferInstructions(data.transferInstructions ?? "");
    } catch {
      toast({ title: "Error al cargar configuración", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings/payment", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankAccountEnabled,
          bankName: bankName.trim() || null,
          accountType: accountType.trim() || null,
          accountNumber: accountNumber.trim() || null,
          accountHolderName: accountHolderName.trim() || null,
          accountHolderRut: accountHolderRut.trim() || null,
          transferEmail: transferEmail.trim() || null,
          transferPhone: transferPhone.trim() || null,
          transferInstructions: transferInstructions.trim() || null,
        }),
      });
      if (!res.ok) throw new Error("Error al guardar");
      const data: PaymentSettings = await res.json();
      setSettings(data);
      toast({ title: "Configuración guardada correctamente" });
    } catch {
      toast({ title: "Error al guardar configuración", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const isConfigComplete =
    bankAccountEnabled &&
    bankName &&
    accountNumber &&
    accountHolderName;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
          <Settings className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Configuración</h1>
          <p className="text-sm text-muted-foreground">Ajustes globales del sistema</p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-muted-foreground" />
                <CardTitle className="text-base">Cuenta de transferencia por defecto</CardTitle>
              </div>
              {bankAccountEnabled ? (
                isConfigComplete ? (
                  <Badge variant="outline" className="border-emerald-300 text-emerald-700 bg-emerald-50 gap-1">
                    <CheckCircle className="w-3 h-3" /> Configurada
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-orange-300 text-orange-700 bg-orange-50 gap-1">
                    <AlertTriangle className="w-3 h-3" /> Incompleta
                  </Badge>
                )
              ) : (
                <Badge variant="secondary">Deshabilitada</Badge>
              )}
            </div>
            <CardDescription>
              Esta cuenta se usará en todos los torneos que tengan configurado "Usar cuenta del administrador".
              Si un torneo usa cuenta personalizada, esta configuración no aplica.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Toggle */}
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border">
              <div>
                <p className="text-sm font-medium">Habilitar cuenta de transferencia global</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Los torneos que usen cuenta por defecto mostrarán estos datos para el pago
                </p>
              </div>
              <Switch checked={bankAccountEnabled} onCheckedChange={setBankAccountEnabled} />
            </div>

            {bankAccountEnabled && (
              <>
                <Separator />
                <div className="space-y-1 mb-2">
                  <p className="text-sm font-semibold text-slate-700">Datos bancarios</p>
                  <p className="text-xs text-muted-foreground">Los datos con (*) son obligatorios para que aparezca en la página de inscripción</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <SettingField
                    label="Nombre del banco *"
                    id="bankName"
                    value={bankName}
                    onChange={setBankName}
                    placeholder="Ej: Banco Estado"
                  />
                  <SettingField
                    label="Tipo de cuenta"
                    id="accountType"
                    value={accountType}
                    onChange={setAccountType}
                    placeholder="Ej: Cuenta Corriente"
                  />
                  <SettingField
                    label="Número de cuenta *"
                    id="accountNumber"
                    value={accountNumber}
                    onChange={setAccountNumber}
                    placeholder="Ej: 1234567-8"
                  />
                  <SettingField
                    label="Nombre del titular *"
                    id="accountHolderName"
                    value={accountHolderName}
                    onChange={setAccountHolderName}
                    placeholder="Ej: Club Padel Santiago"
                  />
                  <SettingField
                    label="RUT del titular"
                    id="accountHolderRut"
                    value={accountHolderRut}
                    onChange={setAccountHolderRut}
                    placeholder="Ej: 12.345.678-9"
                  />
                  <SettingField
                    label="Correo para transferencia"
                    id="transferEmail"
                    value={transferEmail}
                    onChange={setTransferEmail}
                    placeholder="pagos@clubpadel.cl"
                    type="email"
                  />
                  <SettingField
                    label="Teléfono de contacto"
                    id="transferPhone"
                    value={transferPhone}
                    onChange={setTransferPhone}
                    placeholder="+56 9 1234 5678"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="transferInstructions">Instrucciones de pago</Label>
                  <Textarea
                    id="transferInstructions"
                    value={transferInstructions}
                    onChange={(e) => setTransferInstructions(e.target.value)}
                    placeholder="Instrucciones adicionales para el pago (plazo, concepto, etc.)..."
                    rows={4}
                    className="resize-none bg-white"
                  />
                </div>
              </>
            )}

            <Separator />

            <div className="flex items-center justify-between">
              {settings?.updatedAt && (
                <p className="text-xs text-muted-foreground">
                  Última actualización: {new Date(settings.updatedAt).toLocaleString("es-CL")}
                </p>
              )}
              <div className="flex gap-2 ml-auto">
                <Button variant="outline" size="sm" onClick={load} disabled={loading || saving}>
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                  Recargar
                </Button>
                <Button size="sm" onClick={handleSave} disabled={saving}>
                  {saving ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin mr-1.5" />
                  ) : (
                    <Save className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Guardar cambios
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
