import { useState } from "react";
import { Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useListTournaments,
  useCreateTournament,
  useUpdateTournament,
  useDeleteTournament,
  getListTournamentsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Pencil, Trash2, Trophy, MapPin, Calendar, ChevronRight, Search, CreditCard } from "lucide-react";
import { Separator } from "@/components/ui/separator";

const statusConfig = {
  draft: { label: "Borrador", variant: "secondary" as const },
  registration: { label: "Inscripcion", variant: "outline" as const },
  in_progress: { label: "En Juego", variant: "default" as const },
  finished: { label: "Finalizado", variant: "secondary" as const },
};

const tournamentSchema = z.object({
  name: z.string().min(1, "Nombre requerido"),
  venue: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  description: z.string().optional(),
  status: z.enum(["draft", "registration", "in_progress", "finished"]).default("draft"),
  paymentConfigMode: z.enum(["default_admin_account", "custom_tournament_account"]).default("custom_tournament_account"),
});

type TournamentForm = z.infer<typeof tournamentSchema>;

function TournamentFormDialog({ open, onClose, editData }: {
  open: boolean;
  onClose: () => void;
  editData?: { id: number } & TournamentForm;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createMutation = useCreateTournament();
  const updateMutation = useUpdateTournament();

  const form = useForm<TournamentForm>({
    resolver: zodResolver(tournamentSchema),
    defaultValues: editData
      ? { ...editData, paymentConfigMode: (editData as any).paymentConfigMode ?? "custom_tournament_account" }
      : { name: "", status: "draft", paymentConfigMode: "custom_tournament_account" },
  });

  const isEdit = !!editData;
  const [isSaving, setIsSaving] = useState(false);
  const isPending = createMutation.isPending || isSaving;

  const onSubmit = async (data: TournamentForm) => {
    setIsSaving(true);
    try {
      if (isEdit && editData) {
        // Use fetch directly so paymentConfigMode is included
        const res = await fetch(`/api/tournaments/${editData.id}`, {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error("Error al guardar");
        toast({ title: "Torneo actualizado" });
      } else {
        // Use fetch directly for create too
        const res = await fetch("/api/tournaments", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error("Error al crear");
        toast({ title: "Torneo creado" });
      }
      queryClient.invalidateQueries({ queryKey: getListTournamentsQueryKey() });
      onClose();
      form.reset();
    } catch {
      toast({ title: "Error al guardar", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar Torneo" : "Nuevo Torneo"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem>
                <FormLabel>Nombre</FormLabel>
                <FormControl><Input placeholder="Torneo Club 2024" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="venue" render={({ field }) => (
              <FormItem>
                <FormLabel>Sede</FormLabel>
                <FormControl><Input placeholder="Club de Padel" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <div className="grid grid-cols-2 gap-3">
              <FormField control={form.control} name="startDate" render={({ field }) => (
                <FormItem>
                  <FormLabel>Fecha inicio</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="endDate" render={({ field }) => (
                <FormItem>
                  <FormLabel>Fecha fin</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
            <FormField control={form.control} name="status" render={({ field }) => (
              <FormItem>
                <FormLabel>Estado</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="draft">Borrador</SelectItem>
                    <SelectItem value="registration">Inscripcion</SelectItem>
                    <SelectItem value="in_progress">En Juego</SelectItem>
                    <SelectItem value="finished">Finalizado</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem>
                <FormLabel>Descripcion</FormLabel>
                <FormControl><Textarea placeholder="Descripcion opcional..." rows={3} {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <Separator />
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <CreditCard className="w-4 h-4" />
              Configuración de pago por transferencia
            </div>
            <FormField control={form.control} name="paymentConfigMode" render={({ field }) => (
              <FormItem>
                <FormLabel>Cuenta bancaria a usar</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona una opción" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="default_admin_account">Usar cuenta del administrador (global)</SelectItem>
                    <SelectItem value="custom_tournament_account">Usar cuenta personalizada de este torneo</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-1">
                  {field.value === "default_admin_account"
                    ? "Se usará la cuenta configurada en Configuración → Pagos. Si no está configurada, no se mostrará info de pago."
                    : "Se usarán los datos bancarios propios de este torneo (configurados en la página de inscripción pública)."}
                </p>
                <FormMessage />
              </FormItem>
            )} />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Guardando..." : isEdit ? "Guardar cambios" : "Crear torneo"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default function TournamentsPage() {
  const { data: tournaments, isLoading } = useListTournaments();
  const deleteMutation = useDeleteTournament();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const filtered = (tournaments || []).filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    (t.venue || "").toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteMutation.mutateAsync({ id: deleteId });
      queryClient.invalidateQueries({ queryKey: getListTournamentsQueryKey() });
      toast({ title: "Torneo eliminado" });
    } catch {
      toast({ title: "Error al eliminar", variant: "destructive" });
    }
    setDeleteId(null);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Torneos</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{filtered.length} torneo{filtered.length !== 1 ? "s" : ""}</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4 mr-1" />
          Nuevo Torneo
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Buscar torneos..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-48" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Trophy className="w-10 h-10 mx-auto mb-3 opacity-20" />
          <p className="font-medium">No hay torneos</p>
          <p className="text-sm mt-1">Crea el primer torneo para empezar.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((t) => {
            const st = statusConfig[t.status as keyof typeof statusConfig] || { label: t.status, variant: "secondary" as const };
            return (
              <Card key={t.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base font-semibold leading-tight">{t.name}</CardTitle>
                    <Badge variant={st.variant} className="text-xs shrink-0">{st.label}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {t.venue && (
                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{t.venue}</span>
                    </div>
                  )}
                  {t.startDate && (
                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{t.startDate}{t.endDate && t.endDate !== t.startDate ? ` — ${t.endDate}` : ""}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t">
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEditItem({ id: t.id, name: t.name, venue: t.venue, startDate: t.startDate, endDate: t.endDate, description: t.description, status: t.status })}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleteId(t.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                    <Link href={`/tournaments/${t.id}`}>
                      <Button size="sm" variant="ghost" className="text-primary hover:text-primary">
                        Ver <ChevronRight className="w-3.5 h-3.5 ml-1" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <TournamentFormDialog open={showCreate} onClose={() => setShowCreate(false)} />
      {editItem && <TournamentFormDialog open={!!editItem} onClose={() => setEditItem(null)} editData={editItem} />}

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar torneo</AlertDialogTitle>
            <AlertDialogDescription>Esta accion es irreversible. Se eliminaran todas las categorias, parejas, grupos y partidos asociados.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
