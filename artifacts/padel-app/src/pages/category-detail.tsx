import { useState } from "react";
import { Link, useParams } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useListPairs, useCreatePair, useUpdatePair, useDeletePair,
  useListGroups, useGenerateGroups, useGenerateGroupMatches,
  useListMatches, useSubmitMatchResult,
  useListStandings,
  useGetBracket, useGenerateBracket, useSubmitBracketMatchResult,
  useGetCategory,
  getListPairsQueryKey, getListGroupsQueryKey, getListMatchesQueryKey,
  getListStandingsQueryKey, getGetBracketQueryKey, getGetCategoryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Plus, Pencil, Trash2, ChevronRight, RefreshCw, Zap, Trophy,
  Users, LayoutGrid, Swords, BarChart3,
} from "lucide-react";

// ============ PAIRS TAB ============
const pairSchema = z.object({
  name: z.string().min(1, "Nombre requerido"),
  player1Name: z.string().min(1, "Jugador 1 requerido"),
  player2Name: z.string().min(1, "Jugador 2 requerido"),
  phone: z.string().optional(),
  email: z.string().optional(),
  notes: z.string().optional(),
  seed: z.coerce.number().optional(),
});
type PairForm = z.infer<typeof pairSchema>;

function PairFormDialog({ open, onClose, tournamentId, categoryId, editData }: {
  open: boolean; onClose: () => void;
  tournamentId: number; categoryId: number;
  editData?: any;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createM = useCreatePair();
  const updateM = useUpdatePair();

  const form = useForm<PairForm>({
    resolver: zodResolver(pairSchema),
    defaultValues: editData || { name: "", player1Name: "", player2Name: "" },
  });

  const onSubmit = async (data: PairForm) => {
    try {
      if (editData?.id) {
        await updateM.mutateAsync({ tournamentId, categoryId, id: editData.id, data });
        toast({ title: "Pareja actualizada" });
      } else {
        await createM.mutateAsync({ tournamentId, categoryId, data });
        toast({ title: "Pareja registrada" });
      }
      queryClient.invalidateQueries({ queryKey: getListPairsQueryKey(tournamentId, categoryId) });
      queryClient.invalidateQueries({ queryKey: getGetCategoryQueryKey(tournamentId, categoryId) });
      onClose();
    } catch {
      toast({ title: "Error al guardar", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{editData ? "Editar Pareja" : "Nueva Pareja"}</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem>
                <FormLabel>Nombre de la pareja</FormLabel>
                <FormControl><Input placeholder="Garcia / Lopez" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <div className="grid grid-cols-2 gap-3">
              <FormField control={form.control} name="player1Name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Jugador 1</FormLabel>
                  <FormControl><Input placeholder="Nombre" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="player2Name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Jugador 2</FormLabel>
                  <FormControl><Input placeholder="Nombre" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="phone" render={({ field }) => (
                <FormItem>
                  <FormLabel>Telefono</FormLabel>
                  <FormControl><Input placeholder="+54..." {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="seed" render={({ field }) => (
                <FormItem>
                  <FormLabel>Cabeza de serie</FormLabel>
                  <FormControl><Input type="number" placeholder="1" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
            <FormField control={form.control} name="notes" render={({ field }) => (
              <FormItem>
                <FormLabel>Observaciones</FormLabel>
                <FormControl><Textarea placeholder="Notas opcionales..." rows={2} {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={createM.isPending || updateM.isPending}>
                {editData ? "Guardar" : "Registrar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function PairsTab({ tournamentId, categoryId }: { tournamentId: number; categoryId: number }) {
  const { data: pairs, isLoading } = useListPairs(tournamentId, categoryId, {
    query: { queryKey: getListPairsQueryKey(tournamentId, categoryId) },
  });
  const deleteMutation = useDeletePair();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showCreate, setShowCreate] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteMutation.mutateAsync({ tournamentId, categoryId, id: deleteId });
      queryClient.invalidateQueries({ queryKey: getListPairsQueryKey(tournamentId, categoryId) });
      toast({ title: "Pareja eliminada" });
    } catch {
      toast({ title: "Error al eliminar", variant: "destructive" });
    }
    setDeleteId(null);
  };

  if (isLoading) return <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{(pairs || []).length} pareja{(pairs || []).length !== 1 ? "s" : ""}</p>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4 mr-1" />Agregar Pareja
        </Button>
      </div>
      {pairs && pairs.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed rounded-lg text-muted-foreground">
          <Users className="w-8 h-8 mx-auto mb-2 opacity-20" />
          <p>No hay parejas inscritas</p>
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pareja</TableHead>
                <TableHead>Jugadores</TableHead>
                <TableHead>Cabeza</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-20"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pairs?.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{p.player1Name} / {p.player2Name}</TableCell>
                  <TableCell>{p.seed || "—"}</TableCell>
                  <TableCell>
                    <Badge variant={p.registrationStatus === "confirmed" ? "default" : "secondary"} className="text-xs">
                      {p.registrationStatus === "confirmed" ? "Confirmada" : p.registrationStatus === "pending" ? "Pendiente" : "Cancelada"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEditItem(p)}><Pencil className="w-3.5 h-3.5" /></Button>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDeleteId(p.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <PairFormDialog open={showCreate} onClose={() => setShowCreate(false)} tournamentId={tournamentId} categoryId={categoryId} />
      {editItem && <PairFormDialog open={!!editItem} onClose={() => setEditItem(null)} tournamentId={tournamentId} categoryId={categoryId} editData={editItem} />}
      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Eliminar pareja</AlertDialogTitle><AlertDialogDescription>Se eliminara la pareja y sus resultados.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ============ GROUPS TAB ============
function GroupsTab({ tournamentId, categoryId }: { tournamentId: number; categoryId: number }) {
  const { data: groups, isLoading } = useListGroups(tournamentId, categoryId, {
    query: { queryKey: getListGroupsQueryKey(tournamentId, categoryId) },
  });
  const generateGroupsMutation = useGenerateGroups();
  const generateMatchesMutation = useGenerateGroupMatches();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pairsPerGroup, setPairsPerGroup] = useState("4");
  const [confirmGen, setConfirmGen] = useState(false);

  const handleGenerateGroups = async () => {
    try {
      await generateGroupsMutation.mutateAsync({
        tournamentId, categoryId,
        data: { pairsPerGroup: parseInt(pairsPerGroup), randomize: false },
      });
      queryClient.invalidateQueries({ queryKey: getListGroupsQueryKey(tournamentId, categoryId) });
      toast({ title: "Grupos generados" });
    } catch (e: any) {
      toast({ title: "Error al generar grupos", description: e?.response?.data?.error || "Error inesperado", variant: "destructive" });
    }
    setConfirmGen(false);
  };

  const handleGenerateMatches = async (groupId: number) => {
    try {
      await generateMatchesMutation.mutateAsync({ tournamentId, categoryId, groupId });
      queryClient.invalidateQueries({ queryKey: getListGroupsQueryKey(tournamentId, categoryId) });
      queryClient.invalidateQueries({ queryKey: getListMatchesQueryKey(tournamentId, categoryId) });
      toast({ title: "Partidos generados" });
    } catch (e: any) {
      toast({ title: "Error al generar partidos", description: e?.response?.data?.error || "Error", variant: "destructive" });
    }
  };

  if (isLoading) return <Skeleton className="h-48 w-full" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Select value={pairsPerGroup} onValueChange={setPairsPerGroup}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Parejas/grupo" /></SelectTrigger>
            <SelectContent>
              {["3", "4", "5", "6"].map((v) => (
                <SelectItem key={v} value={v}>{v} parejas/grupo</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" onClick={() => setConfirmGen(true)} disabled={generateGroupsMutation.isPending}>
            <RefreshCw className="w-4 h-4 mr-1" />
            {(groups || []).length > 0 ? "Regenerar Grupos" : "Generar Grupos"}
          </Button>
        </div>
      </div>

      {(!groups || groups.length === 0) ? (
        <div className="text-center py-12 border-2 border-dashed rounded-lg text-muted-foreground">
          <LayoutGrid className="w-8 h-8 mx-auto mb-2 opacity-20" />
          <p>No hay grupos generados</p>
          <p className="text-sm mt-1">Asegurate de tener al menos 3 parejas inscritas.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <Card key={group.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{group.name}</CardTitle>
                  <Button size="sm" variant="outline" onClick={() => handleGenerateMatches(group.id)} disabled={generateMatchesMutation.isPending}>
                    <Zap className="w-3.5 h-3.5 mr-1" />
                    {group.matches.length > 0 ? "Regenerar Partidos" : "Generar Partidos"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2">PAREJAS</p>
                    <div className="space-y-1">
                      {group.pairs.map((pair, i) => (
                        <div key={pair.id} className="flex items-center gap-2 text-sm">
                          <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-medium">{i + 1}</span>
                          <span>{pair.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-2">PARTIDOS ({group.matches.length})</p>
                    <div className="space-y-1">
                      {group.matches.slice(0, 4).map((match) => (
                        <div key={match.id} className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">{match.pair1Name} vs {match.pair2Name}</span>
                          <Badge variant={match.status === "finished" ? "default" : "secondary"} className="text-[10px]">
                            {match.status === "finished" ? match.score : "Pendiente"}
                          </Badge>
                        </div>
                      ))}
                      {group.matches.length > 4 && <p className="text-xs text-muted-foreground">+{group.matches.length - 4} mas</p>}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={confirmGen} onOpenChange={setConfirmGen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Generar grupos</AlertDialogTitle>
            <AlertDialogDescription>
              {(groups || []).length > 0
                ? "Se eliminaran los grupos actuales (y sus partidos) y se generaran nuevos. Los resultados se perderan."
                : "Se generaran los grupos automaticamente a partir de las parejas inscritas."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleGenerateGroups}>Generar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ============ MATCHES TAB ============
const resultSchema = z.object({
  sets: z.array(z.object({
    setNumber: z.number(),
    gamesTeam1: z.coerce.number().int().min(0).max(7),
    gamesTeam2: z.coerce.number().int().min(0).max(7),
  })),
  isWalkover: z.boolean().default(false),
  walkoverWinnerId: z.number().optional(),
});

function ResultDialog({ match, tournamentId, categoryId, onClose }: {
  match: any; tournamentId: number; categoryId: number; onClose: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const submitMutation = useSubmitMatchResult();
  const [sets, setSets] = useState<{ gamesTeam1: number; gamesTeam2: number }[]>(
    match.sets?.length > 0 ? match.sets : [{ gamesTeam1: 0, gamesTeam2: 0 }, { gamesTeam1: 0, gamesTeam2: 0 }]
  );
  const [isWalkover, setIsWalkover] = useState(match.status === "walkover");
  const [walkoverWinner, setWalkoverWinner] = useState<number>(match.winnerId || match.pair1Id);

  const handleAddSet = () => {
    if (sets.length < 3) setSets([...sets, { gamesTeam1: 0, gamesTeam2: 0 }]);
  };

  const handleRemoveSet = () => {
    if (sets.length > 2) setSets(sets.slice(0, -1));
  };

  const handleSubmit = async () => {
    try {
      await submitMutation.mutateAsync({
        tournamentId, categoryId, matchId: match.id,
        data: {
          sets: sets.map((s, i) => ({ setNumber: i + 1, gamesTeam1: s.gamesTeam1, gamesTeam2: s.gamesTeam2 })),
          isWalkover,
          walkoverWinnerId: isWalkover ? walkoverWinner : undefined,
        },
      });
      queryClient.invalidateQueries({ queryKey: getListMatchesQueryKey(tournamentId, categoryId) });
      queryClient.invalidateQueries({ queryKey: getListGroupsQueryKey(tournamentId, categoryId) });
      queryClient.invalidateQueries({ queryKey: getListStandingsQueryKey(tournamentId, categoryId) });
      toast({ title: "Resultado cargado" });
      onClose();
    } catch (e: any) {
      toast({ title: "Error al cargar resultado", description: e?.response?.data?.error || "Verifica el marcador", variant: "destructive" });
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Cargar Resultado</DialogTitle>
          <div className="text-sm text-muted-foreground pt-1">
            <span className="font-medium text-foreground">{match.pair1Name}</span>
            <span className="mx-2">vs</span>
            <span className="font-medium text-foreground">{match.pair2Name}</span>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {!isWalkover && (
            <div className="space-y-3">
              <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
                <span className="text-xs text-right font-medium truncate">{match.pair1Name}</span>
                <span className="text-xs text-muted-foreground">—</span>
                <span className="text-xs text-left font-medium truncate">{match.pair2Name}</span>
              </div>
              {sets.map((set, i) => (
                <div key={i} className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
                  <Input
                    type="number" min={0} max={7} value={set.gamesTeam1}
                    onChange={(e) => { const ns = [...sets]; ns[i] = { ...ns[i], gamesTeam1: parseInt(e.target.value) || 0 }; setSets(ns); }}
                    className="text-center"
                  />
                  <span className="text-sm text-muted-foreground text-center">Set {i + 1}</span>
                  <Input
                    type="number" min={0} max={7} value={set.gamesTeam2}
                    onChange={(e) => { const ns = [...sets]; ns[i] = { ...ns[i], gamesTeam2: parseInt(e.target.value) || 0 }; setSets(ns); }}
                    className="text-center"
                  />
                </div>
              ))}
              <div className="flex gap-2">
                {sets.length < 3 && <Button size="sm" variant="outline" onClick={handleAddSet} className="flex-1">+ Set 3</Button>}
                {sets.length > 2 && <Button size="sm" variant="outline" onClick={handleRemoveSet} className="flex-1">- Quitar Set 3</Button>}
              </div>
            </div>
          )}

          {isWalkover && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Ganador por W.O.:</p>
              {[{ id: match.pair1Id, name: match.pair1Name }, { id: match.pair2Id, name: match.pair2Name }].map((p) => (
                <label key={p.id} className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={walkoverWinner === p.id} onChange={() => setWalkoverWinner(p.id)} />
                  <span className="text-sm">{p.name}</span>
                </label>
              ))}
            </div>
          )}

          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isWalkover} onChange={(e) => setIsWalkover(e.target.checked)} />
            <span className="text-sm">Walkover / No presentacion</span>
          </label>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={submitMutation.isPending}>
            {submitMutation.isPending ? "Guardando..." : "Guardar resultado"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MatchesTab({ tournamentId, categoryId }: { tournamentId: number; categoryId: number }) {
  const { data: matches, isLoading } = useListMatches(tournamentId, categoryId, {}, {
    query: { queryKey: getListMatchesQueryKey(tournamentId, categoryId) },
  });
  const [resultMatch, setResultMatch] = useState<any>(null);

  if (isLoading) return <Skeleton className="h-48" />;

  const pending = matches?.filter((m) => m.status === "pending") || [];
  const finished = matches?.filter((m) => m.status === "finished" || m.status === "walkover") || [];

  return (
    <div className="space-y-6">
      {(!matches || matches.length === 0) && (
        <div className="text-center py-12 border-2 border-dashed rounded-lg text-muted-foreground">
          <Swords className="w-8 h-8 mx-auto mb-2 opacity-20" />
          <p>No hay partidos generados</p>
          <p className="text-sm mt-1">Genera los grupos y luego los partidos desde la pestana Grupos.</p>
        </div>
      )}

      {pending.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
            Pendientes ({pending.length})
          </h3>
          <div className="space-y-2">
            {pending.map((m) => (
              <div key={m.id} className="flex items-center justify-between border rounded-lg p-3 hover:bg-accent/30 transition-colors">
                <div className="text-sm">
                  <span className="font-medium">{m.pair1Name}</span>
                  <span className="text-muted-foreground mx-2">vs</span>
                  <span className="font-medium">{m.pair2Name}</span>
                </div>
                <Button size="sm" onClick={() => setResultMatch(m)}>
                  <Zap className="w-3.5 h-3.5 mr-1" />Cargar
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {finished.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            Finalizados ({finished.length})
          </h3>
          <div className="space-y-2">
            {finished.map((m) => (
              <div key={m.id} className="flex items-center justify-between border rounded-lg p-3">
                <div className="text-sm">
                  <span className={m.winnerId === m.pair1Id ? "font-semibold" : "text-muted-foreground"}>{m.pair1Name}</span>
                  <span className="font-mono mx-3 text-sm bg-muted px-2 py-0.5 rounded">{m.score}</span>
                  <span className={m.winnerId === m.pair2Id ? "font-semibold" : "text-muted-foreground"}>{m.pair2Name}</span>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setResultMatch(m)}>
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {resultMatch && (
        <ResultDialog match={resultMatch} tournamentId={tournamentId} categoryId={categoryId} onClose={() => setResultMatch(null)} />
      )}
    </div>
  );
}

// ============ STANDINGS TAB ============
function StandingsTab({ tournamentId, categoryId }: { tournamentId: number; categoryId: number }) {
  const { data: standings, isLoading } = useListStandings(tournamentId, categoryId, {
    query: { queryKey: getListStandingsQueryKey(tournamentId, categoryId) },
  });

  if (isLoading) return <Skeleton className="h-48" />;

  if (!standings || standings.length === 0) {
    return (
      <div className="text-center py-12 border-2 border-dashed rounded-lg text-muted-foreground">
        <BarChart3 className="w-8 h-8 mx-auto mb-2 opacity-20" />
        <p>No hay tabla de posiciones aun</p>
        <p className="text-sm mt-1">Genera grupos y carga resultados para ver la tabla.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {standings.map((group) => (
        <div key={group.groupId}>
          <h3 className="text-sm font-semibold mb-3">{group.groupName}</h3>
          <div className="border rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8">Pos</TableHead>
                  <TableHead>Pareja</TableHead>
                  <TableHead className="text-center">PJ</TableHead>
                  <TableHead className="text-center">PG</TableHead>
                  <TableHead className="text-center">PP</TableHead>
                  <TableHead className="text-center">SF</TableHead>
                  <TableHead className="text-center">SC</TableHead>
                  <TableHead className="text-center">DS</TableHead>
                  <TableHead className="text-center">GF</TableHead>
                  <TableHead className="text-center">GC</TableHead>
                  <TableHead className="text-center">DG</TableHead>
                  <TableHead className="text-center font-bold">Pts</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {group.standings.map((s) => (
                  <TableRow key={s.id} className={s.position <= 2 ? "bg-accent/30" : ""}>
                    <TableCell>
                      <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${s.position === 1 ? "bg-amber-400 text-amber-900" : s.position === 2 ? "bg-slate-300 text-slate-800" : "bg-muted text-muted-foreground"}`}>
                        {s.position}
                      </span>
                    </TableCell>
                    <TableCell className="font-medium">{s.pairName}</TableCell>
                    <TableCell className="text-center text-sm">{s.played}</TableCell>
                    <TableCell className="text-center text-sm">{s.won}</TableCell>
                    <TableCell className="text-center text-sm">{s.lost}</TableCell>
                    <TableCell className="text-center text-sm">{s.setsFor}</TableCell>
                    <TableCell className="text-center text-sm">{s.setsAgainst}</TableCell>
                    <TableCell className="text-center text-sm">{s.setsDiff > 0 ? `+${s.setsDiff}` : s.setsDiff}</TableCell>
                    <TableCell className="text-center text-sm">{s.gamesFor}</TableCell>
                    <TableCell className="text-center text-sm">{s.gamesAgainst}</TableCell>
                    <TableCell className="text-center text-sm">{s.gamesDiff > 0 ? `+${s.gamesDiff}` : s.gamesDiff}</TableCell>
                    <TableCell className="text-center font-bold text-primary">{s.points}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      ))}
    </div>
  );
}

// ============ BRACKET TAB ============
function BracketTab({ tournamentId, categoryId }: { tournamentId: number; categoryId: number }) {
  const { data: bracket, isLoading, error } = useGetBracket(tournamentId, categoryId, {
    query: { queryKey: getGetBracketQueryKey(tournamentId, categoryId), retry: false },
  });
  const generateMutation = useGenerateBracket();
  const submitResultMutation = useSubmitBracketMatchResult();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirmGen, setConfirmGen] = useState(false);
  const [resultMatch, setResultMatch] = useState<any>(null);

  const handleGenerate = async () => {
    try {
      await generateMutation.mutateAsync({
        tournamentId, categoryId,
        data: { includeThirdPlace: false, forceGenerate: true },
      });
      queryClient.invalidateQueries({ queryKey: getGetBracketQueryKey(tournamentId, categoryId) });
      toast({ title: "Cuadro generado" });
    } catch (e: any) {
      toast({ title: "Error al generar cuadro", description: e?.response?.data?.error || "Error", variant: "destructive" });
    }
    setConfirmGen(false);
  };

  const handleBracketResult = async (data: any) => {
    try {
      await submitResultMutation.mutateAsync({
        tournamentId, categoryId, matchId: resultMatch.id,
        data: {
          sets: data.sets,
          isWalkover: data.isWalkover,
          walkoverWinnerId: data.walkoverWinnerId,
        },
      });
      queryClient.invalidateQueries({ queryKey: getGetBracketQueryKey(tournamentId, categoryId) });
      toast({ title: "Resultado cargado" });
      setResultMatch(null);
    } catch (e: any) {
      toast({ title: "Error al cargar resultado", description: e?.response?.data?.error, variant: "destructive" });
    }
  };

  if (isLoading) return <Skeleton className="h-48" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {bracket ? `Estado: ${bracket.status === "finished" ? "Finalizado" : "En curso"}` : "Sin cuadro generado"}
        </p>
        <Button size="sm" onClick={() => setConfirmGen(true)} disabled={generateMutation.isPending}>
          <RefreshCw className="w-4 h-4 mr-1" />
          {bracket ? "Regenerar Cuadro" : "Generar Cuadro"}
        </Button>
      </div>

      {bracket?.champion && (
        <Card className="border-amber-400 bg-amber-50/50 dark:bg-amber-900/10">
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <Trophy className="w-6 h-6 text-amber-500" />
              <div>
                <p className="text-xs text-muted-foreground">Campeon</p>
                <p className="font-bold text-lg">{bracket.champion.name}</p>
                <p className="text-sm text-muted-foreground">{bracket.champion.player1Name} / {bracket.champion.player2Name}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {!bracket && (
        <div className="text-center py-12 border-2 border-dashed rounded-lg text-muted-foreground">
          <Trophy className="w-8 h-8 mx-auto mb-2 opacity-20" />
          <p>No hay cuadro de cruce</p>
          <p className="text-sm mt-1">Completa los grupos y genera el cuadro para la fase eliminatoria.</p>
        </div>
      )}

      {bracket && bracket.rounds.map((round) => (
        <div key={round.round}>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <span className="text-primary">{round.roundName}</span>
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {round.matches.map((m) => (
              <div key={m.id} className={`border rounded-lg p-3 space-y-2 ${m.status === "finished" ? "bg-accent/20" : ""}`}>
                <div className="flex items-center justify-between">
                  <div className="flex-1 space-y-1.5">
                    <div className={`text-sm flex items-center gap-2 ${m.winnerId === m.pair1Id ? "font-semibold" : "text-muted-foreground"}`}>
                      {m.winnerId === m.pair1Id && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                      {m.pair1Name || "TBD"}
                    </div>
                    <div className={`text-sm flex items-center gap-2 ${m.winnerId === m.pair2Id ? "font-semibold" : "text-muted-foreground"}`}>
                      {m.winnerId === m.pair2Id && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                      {m.pair2Name || "TBD"}
                    </div>
                  </div>
                  <div className="text-right">
                    {m.score && <div className="font-mono text-sm text-muted-foreground">{m.score}</div>}
                    {m.pair1Id && m.pair2Id && (
                      <Button size="sm" variant="ghost" className="mt-1" onClick={() => setResultMatch(m)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {resultMatch && (
        <Dialog open onOpenChange={(o) => !o && setResultMatch(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Cargar Resultado</DialogTitle>
              <div className="text-sm text-muted-foreground">{resultMatch.pair1Name} vs {resultMatch.pair2Name}</div>
            </DialogHeader>
            <BracketResultForm match={resultMatch} onSubmit={handleBracketResult} onCancel={() => setResultMatch(null)} isPending={submitResultMutation.isPending} />
          </DialogContent>
        </Dialog>
      )}

      <AlertDialog open={confirmGen} onOpenChange={setConfirmGen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Generar cuadro de cruce</AlertDialogTitle>
            <AlertDialogDescription>Se generara el cuadro con los clasificados de cada grupo. Si ya existe un cuadro, sera reemplazado.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleGenerate}>Generar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BracketResultForm({ match, onSubmit, onCancel, isPending }: {
  match: any; onSubmit: (data: any) => void; onCancel: () => void; isPending: boolean;
}) {
  const [sets, setSets] = useState<{ gamesTeam1: number; gamesTeam2: number }[]>(
    match.sets?.length > 0 ? match.sets : [{ gamesTeam1: 0, gamesTeam2: 0 }, { gamesTeam1: 0, gamesTeam2: 0 }]
  );
  const [isWalkover, setIsWalkover] = useState(false);
  const [walkoverWinner, setWalkoverWinner] = useState<number>(match.pair1Id);

  const handleSubmit = () => {
    onSubmit({
      sets: sets.map((s, i) => ({ setNumber: i + 1, gamesTeam1: s.gamesTeam1, gamesTeam2: s.gamesTeam2 })),
      isWalkover,
      walkoverWinnerId: isWalkover ? walkoverWinner : undefined,
    });
  };

  return (
    <div className="space-y-4">
      {!isWalkover && (
        <div className="space-y-2">
          {sets.map((set, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
              <Input type="number" min={0} max={7} value={set.gamesTeam1}
                onChange={(e) => { const ns = [...sets]; ns[i] = { ...ns[i], gamesTeam1: parseInt(e.target.value) || 0 }; setSets(ns); }}
                className="text-center" />
              <span className="text-xs text-muted-foreground text-center">Set {i + 1}</span>
              <Input type="number" min={0} max={7} value={set.gamesTeam2}
                onChange={(e) => { const ns = [...sets]; ns[i] = { ...ns[i], gamesTeam2: parseInt(e.target.value) || 0 }; setSets(ns); }}
                className="text-center" />
            </div>
          ))}
          <div className="flex gap-2">
            {sets.length < 3 && <Button size="sm" variant="outline" onClick={() => setSets([...sets, { gamesTeam1: 0, gamesTeam2: 0 }])} className="flex-1">+ Set 3</Button>}
            {sets.length > 2 && <Button size="sm" variant="outline" onClick={() => setSets(sets.slice(0, -1))} className="flex-1">- Set 3</Button>}
          </div>
        </div>
      )}
      {isWalkover && (
        <div className="space-y-2">
          {[{ id: match.pair1Id, name: match.pair1Name }, { id: match.pair2Id, name: match.pair2Name }].map((p) => (
            <label key={p.id} className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={walkoverWinner === p.id} onChange={() => setWalkoverWinner(p.id)} />
              <span className="text-sm">{p.name}</span>
            </label>
          ))}
        </div>
      )}
      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" checked={isWalkover} onChange={(e) => setIsWalkover(e.target.checked)} />
        <span className="text-sm">Walkover</span>
      </label>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button onClick={handleSubmit} disabled={isPending}>{isPending ? "Guardando..." : "Guardar"}</Button>
      </DialogFooter>
    </div>
  );
}

// ============ MAIN PAGE ============
export default function CategoryDetailPage() {
  const params = useParams<{ tournamentId: string; categoryId: string }>();
  const tournamentId = parseInt(params.tournamentId, 10);
  const categoryId = parseInt(params.categoryId, 10);
  const { data: category, isLoading } = useGetCategory(tournamentId, categoryId, {
    query: { queryKey: getGetCategoryQueryKey(tournamentId, categoryId) },
  });

  if (isLoading) return <div className="p-6"><Skeleton className="h-8 w-48" /></div>;
  if (!category) return <div className="p-6 text-center text-muted-foreground">Categoria no encontrada</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/tournaments"><span className="hover:text-foreground cursor-pointer">Torneos</span></Link>
        <ChevronRight className="w-4 h-4" />
        <Link href={`/tournaments/${tournamentId}`}><span className="hover:text-foreground cursor-pointer">Torneo</span></Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-foreground font-medium">{category.name}</span>
      </div>

      {/* Category header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">{category.name}</h1>
          <div className="flex items-center gap-3 mt-1">
            <Badge variant={category.isEnabled ? "default" : "secondary"} className="text-xs">
              {category.isEnabled ? "Habilitada" : "Desactivada"}
            </Badge>
            <span className="text-sm text-muted-foreground">
              {category.groupFormat === "round_robin" ? "Todos vs Todos" : "Cruce Corto"} · {category.pairsPerGroup} parejas/grupo · {category.qualifiersPerGroup} clasifican
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-primary">{category.pairCount}</div>
            <div className="text-xs text-muted-foreground">Parejas</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="pairs">
        <TabsList className="grid grid-cols-5 w-full">
          <TabsTrigger value="pairs" className="gap-1.5"><Users className="w-3.5 h-3.5" />Parejas</TabsTrigger>
          <TabsTrigger value="groups" className="gap-1.5"><LayoutGrid className="w-3.5 h-3.5" />Grupos</TabsTrigger>
          <TabsTrigger value="matches" className="gap-1.5"><Swords className="w-3.5 h-3.5" />Partidos</TabsTrigger>
          <TabsTrigger value="standings" className="gap-1.5"><BarChart3 className="w-3.5 h-3.5" />Tabla</TabsTrigger>
          <TabsTrigger value="bracket" className="gap-1.5"><Trophy className="w-3.5 h-3.5" />Cruce</TabsTrigger>
        </TabsList>
        <TabsContent value="pairs" className="mt-6">
          <PairsTab tournamentId={tournamentId} categoryId={categoryId} />
        </TabsContent>
        <TabsContent value="groups" className="mt-6">
          <GroupsTab tournamentId={tournamentId} categoryId={categoryId} />
        </TabsContent>
        <TabsContent value="matches" className="mt-6">
          <MatchesTab tournamentId={tournamentId} categoryId={categoryId} />
        </TabsContent>
        <TabsContent value="standings" className="mt-6">
          <StandingsTab tournamentId={tournamentId} categoryId={categoryId} />
        </TabsContent>
        <TabsContent value="bracket" className="mt-6">
          <BracketTab tournamentId={tournamentId} categoryId={categoryId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
