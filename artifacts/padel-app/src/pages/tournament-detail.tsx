import { useState } from "react";
import { Link, useParams } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useGetTournament,
  useListCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
  getListCategoriesQueryKey,
  getGetTournamentQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Plus, Pencil, Trash2, Users, ChevronRight, ArrowLeft, Trophy, MapPin, Calendar, Settings, CreditCard, Globe, Lock } from "lucide-react";

const categoryTypeOptions = [
  { value: "open", label: "Open" },
  { value: "primera", label: "Primera" },
  { value: "segunda", label: "Segunda" },
  { value: "tercera", label: "Tercera" },
  { value: "cuarta", label: "Cuarta" },
  { value: "quinta", label: "Quinta" },
  { value: "sexta", label: "Sexta" },
  { value: "damas_a", label: "Damas A" },
  { value: "damas_b", label: "Damas B" },
  { value: "damas_c", label: "Damas C" },
  { value: "mixto_a", label: "Mixto A" },
  { value: "mixto_b", label: "Mixto B" },
  { value: "mixto_c", label: "Mixto C" },
  { value: "custom", label: "Personalizada" },
];

const categorySchema = z.object({
  name: z.string().min(1, "Nombre requerido"),
  type: z.enum(["open", "primera", "segunda", "tercera", "cuarta", "quinta", "sexta", "damas_a", "damas_b", "damas_c", "mixto_a", "mixto_b", "mixto_c", "custom"]),
  isEnabled: z.boolean().default(true),
  groupFormat: z.enum(["round_robin", "short_cross"]).default("round_robin"),
  pairsPerGroup: z.coerce.number().int().min(3).max(8).default(4),
  qualifiersPerGroup: z.coerce.number().int().min(1).max(4).default(2),
  pointsWin: z.coerce.number().int().default(2),
  pointsLoss: z.coerce.number().int().default(1),
  pointsWalkover: z.coerce.number().int().default(0),
  hasBracket: z.boolean().default(true),
  allowManualFixture: z.boolean().default(false),
});

type CategoryForm = z.infer<typeof categorySchema>;

const categoryStatusConfig = {
  pending: { label: "Pendiente", variant: "secondary" as const },
  active: { label: "Activa", variant: "default" as const },
  cancelled: { label: "Cancelada", variant: "destructive" as const },
  finished: { label: "Finalizada", variant: "outline" as const },
};

function CategoryFormDialog({ open, onClose, tournamentId, editData }: {
  open: boolean;
  onClose: () => void;
  tournamentId: number;
  editData?: any;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();

  const form = useForm<CategoryForm>({
    resolver: zodResolver(categorySchema),
    defaultValues: editData || {
      name: "", type: "open", isEnabled: true, groupFormat: "round_robin",
      pairsPerGroup: 4, qualifiersPerGroup: 2, pointsWin: 2, pointsLoss: 1, pointsWalkover: 0,
      hasBracket: true, allowManualFixture: false,
    },
  });

  const onSubmit = async (data: CategoryForm) => {
    try {
      if (editData?.id) {
        await updateMutation.mutateAsync({ tournamentId, id: editData.id, data });
        toast({ title: "Categoria actualizada" });
      } else {
        await createMutation.mutateAsync({ tournamentId, data });
        toast({ title: "Categoria creada" });
      }
      queryClient.invalidateQueries({ queryKey: getListCategoriesQueryKey(tournamentId) });
      queryClient.invalidateQueries({ queryKey: getGetTournamentQueryKey(tournamentId) });
      onClose();
    } catch {
      toast({ title: "Error al guardar", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editData ? "Editar Categoria" : "Nueva Categoria"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem className="col-span-2">
                  <FormLabel>Nombre</FormLabel>
                  <FormControl><Input placeholder="Open" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="type" render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      {categoryTypeOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="groupFormat" render={({ field }) => (
                <FormItem>
                  <FormLabel>Formato</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="round_robin">Todos vs Todos</SelectItem>
                      <SelectItem value="short_cross">Cruce Corto</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="pairsPerGroup" render={({ field }) => (
                <FormItem>
                  <FormLabel>Parejas/Grupo</FormLabel>
                  <FormControl><Input type="number" min={3} max={8} {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="qualifiersPerGroup" render={({ field }) => (
                <FormItem>
                  <FormLabel>Clasifican/Grupo</FormLabel>
                  <FormControl><Input type="number" min={1} max={4} {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="pointsWin" render={({ field }) => (
                <FormItem>
                  <FormLabel>Pts. Victoria</FormLabel>
                  <FormControl><Input type="number" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="pointsLoss" render={({ field }) => (
                <FormItem>
                  <FormLabel>Pts. Derrota</FormLabel>
                  <FormControl><Input type="number" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            <div className="space-y-3 border rounded-lg p-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Opciones</p>
              {([
                ["isEnabled", "Habilitada"],
                ["hasBracket", "Con cuadro de cruce"],
                ["allowManualFixture", "Permitir edicion manual"],
              ] as const).map(([name, label]) => (
                <FormField key={name} control={form.control} name={name as any} render={({ field }) => (
                  <FormItem className="flex items-center justify-between">
                    <FormLabel className="font-normal">{label}</FormLabel>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />
              ))}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editData ? "Guardar" : "Crear"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function PaymentConfigCard({ tournamentId, tournament }: { tournamentId: number; tournament: any }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<string>((tournament as any).paymentConfigMode ?? "custom_tournament_account");

  const handleSave = async (newMode: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/tournaments/${tournamentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentConfigMode: newMode }),
      });
      if (!res.ok) throw new Error("Error al guardar");
      setMode(newMode);
      queryClient.invalidateQueries({ queryKey: getGetTournamentQueryKey(tournamentId) });
      toast({ title: "Configuración de pago actualizada" });
    } catch {
      toast({ title: "Error al guardar", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-muted-foreground" />
            <CardTitle className="text-sm font-semibold">Configuración de pago por transferencia</CardTitle>
          </div>
          {mode === "default_admin_account" ? (
            <Badge variant="outline" className="gap-1 border-blue-300 text-blue-700 bg-blue-50 text-xs">
              <Globe className="w-3 h-3" /> Cuenta global
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1 border-slate-300 text-slate-600 text-xs">
              <Lock className="w-3 h-3" /> Cuenta personalizada
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <Select value={mode} onValueChange={(v) => { setMode(v); handleSave(v); }} disabled={saving}>
            <SelectTrigger className="max-w-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default_admin_account">Usar cuenta del administrador (global)</SelectItem>
              <SelectItem value="custom_tournament_account">Usar cuenta personalizada de este torneo</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground flex-1">
            {mode === "default_admin_account"
              ? "Los datos de transferencia se tomarán de Configuración → Pagos."
              : "Los datos de transferencia son los configurados específicamente para este torneo."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TournamentDetailPage() {
  const params = useParams<{ id: string }>();
  const tournamentId = parseInt(params.id, 10);
  const { data: tournament, isLoading } = useGetTournament(tournamentId, {
    query: { enabled: !!tournamentId, queryKey: getGetTournamentQueryKey(tournamentId) },
  });
  const { data: categories } = useListCategories(tournamentId, {}, {
    query: { enabled: !!tournamentId, queryKey: getListCategoriesQueryKey(tournamentId) },
  });
  const deleteMutation = useDeleteCategory();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showCreate, setShowCreate] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteMutation.mutateAsync({ tournamentId, id: deleteId });
      queryClient.invalidateQueries({ queryKey: getListCategoriesQueryKey(tournamentId) });
      toast({ title: "Categoria eliminada" });
    } catch {
      toast({ title: "Error al eliminar", variant: "destructive" });
    }
    setDeleteId(null);
  };

  if (isLoading) {
    return <div className="p-6 space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-48 w-full" /></div>;
  }

  if (!tournament) {
    return <div className="p-6 text-center text-muted-foreground">Torneo no encontrado</div>;
  }

  const allCategories = categories || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/tournaments"><span className="hover:text-foreground cursor-pointer">Torneos</span></Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-foreground font-medium">{tournament.name}</span>
      </div>

      {/* Tournament header */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                  <Trophy className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">{tournament.name}</h1>
                  {tournament.venue && (
                    <div className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5">
                      <MapPin className="w-3 h-3" />
                      <span>{tournament.venue}</span>
                    </div>
                  )}
                </div>
              </div>
              {tournament.startDate && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{tournament.startDate}{tournament.endDate ? ` — ${tournament.endDate}` : ""}</span>
                </div>
              )}
              {tournament.description && <p className="text-sm text-muted-foreground">{tournament.description}</p>}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t">
            <div className="text-center">
              <div className="text-2xl font-bold">{allCategories.length}</div>
              <div className="text-xs text-muted-foreground">Categorias</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{allCategories.filter((c) => c.isEnabled).length}</div>
              <div className="text-xs text-muted-foreground">Activas</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{allCategories.reduce((acc, c) => acc + c.pairCount, 0)}</div>
              <div className="text-xs text-muted-foreground">Parejas</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment Config Card */}
      <PaymentConfigCard tournamentId={tournamentId} tournament={tournament} />

      {/* Categories */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Categorias</h2>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4 mr-1" />
          Nueva Categoria
        </Button>
      </div>

      {allCategories.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
          <Settings className="w-8 h-8 mx-auto mb-2 opacity-20" />
          <p className="font-medium">Sin categorias</p>
          <p className="text-sm mt-1">Agrega la primera categoria a este torneo.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {allCategories.map((cat) => {
            const st = categoryStatusConfig[cat.status as keyof typeof categoryStatusConfig] || { label: cat.status, variant: "secondary" as const };
            return (
              <Card key={cat.id} className={!cat.isEnabled ? "opacity-60" : ""}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-sm font-semibold">{cat.name}</CardTitle>
                    <div className="flex gap-1.5">
                      {!cat.isEnabled && <Badge variant="secondary" className="text-xs">Desactivada</Badge>}
                      <Badge variant={st.variant} className="text-xs">{st.label}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    <div><span className="font-medium text-foreground">{cat.pairCount}</span> parejas</div>
                    <div><span className="font-medium text-foreground">{cat.pairsPerGroup}</span> p/grupo</div>
                    <div><span className="font-medium text-foreground">{cat.qualifiersPerGroup}</span> clasifican</div>
                    <div className="capitalize">{cat.groupFormat === "round_robin" ? "Todos vs Todos" : "Cruce Corto"}</div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t">
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEditItem(cat)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleteId(cat.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                    <Link href={`/tournaments/${tournamentId}/categories/${cat.id}`}>
                      <Button size="sm" variant="ghost" className="text-primary">
                        Gestionar <ChevronRight className="w-3.5 h-3.5 ml-1" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <CategoryFormDialog open={showCreate} onClose={() => setShowCreate(false)} tournamentId={tournamentId} />
      {editItem && (
        <CategoryFormDialog open={!!editItem} onClose={() => setEditItem(null)} tournamentId={tournamentId} editData={editItem} />
      )}

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar categoria</AlertDialogTitle>
            <AlertDialogDescription>Esta accion eliminara la categoria y todas sus parejas, grupos y partidos.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
