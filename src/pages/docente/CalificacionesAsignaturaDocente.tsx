import { useCallback, useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import { useParams } from "wouter";
import { PageLayout } from "../../components/page-layout/PageLayout";
import { ErrorEstudiantes } from "../../services/estudiantesApi";
import {
  actualizarCalificacionApi, cerrarCalificacionApi, listarCalificacionesAsignaturaApi, listarEstudiantesAsignaturaApi,
  listarPeriodosApi, publicarCalificacionApi, registrarCalificacionApi, solicitarModificacionApi,
  type CalificacionApi, type PeriodoApi
} from "../../services/academicoApi";

function msg(e: unknown) { return e instanceof ErrorEstudiantes ? e.message : e instanceof Error ? e.message : "Error inesperado."; }

type EstudianteAsig = { estudianteId: string; nombre: string; email: string; estadoMatricula: string | null };

export function CalificacionesAsignaturaDocente() {
  const auth = useAuth();
  const token = auth.user?.access_token;
  const params = useParams<{ id?: string }>();
  const asignaturaId = Number(params.id);

  const [items, setItems] = useState<CalificacionApi[]>([]);
  const [estudiantes, setEstudiantes] = useState<EstudianteAsig[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoApi[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({ estudianteId: "", periodoId: "", evaluacion: "", valor: "" });
  const [editId, setEditId] = useState<number | null>(null);
  const [editValor, setEditValor] = useState("");
  const [editMotivo, setEditMotivo] = useState("");
  const [solId, setSolId] = useState<number | null>(null);
  const [solValor, setSolValor] = useState("");
  const [solMotivo, setSolMotivo] = useState("");

  const cargar = useCallback(async (signal?: AbortSignal) => {
    if (!token || !Number.isFinite(asignaturaId)) { setError("Sesión o asignatura inválida."); return; }
    setLoading(true); setError(null);
    try {
      const [cals, ests, pers] = await Promise.all([
        listarCalificacionesAsignaturaApi(token, asignaturaId, signal),
        listarEstudiantesAsignaturaApi(token, asignaturaId, signal),
        listarPeriodosApi(token, signal),
      ]);
      setItems(cals); setEstudiantes(ests as EstudianteAsig[]); setPeriodos(pers);
    } catch (e) { if (e instanceof ErrorEstudiantes && e.tipo === "cancelado") return; setError(msg(e)); }
    finally { setLoading(false); }
  }, [token, asignaturaId]);

  useEffect(() => { const c = new AbortController(); void cargar(c.signal); return () => c.abort(); }, [cargar]);

  async function run(fn: () => Promise<void>) {
    if (busy) return; setBusy(true); setError(null); setOk(null);
    try { await fn(); await cargar(); } catch (e) { setError(msg(e)); } finally { setBusy(false); }
  }

  const onRegistrar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    await run(async () => {
      await registrarCalificacionApi(token, { asignaturaId, estudianteId: form.estudianteId, periodoId: Number(form.periodoId), evaluacion: form.evaluacion.trim(), valor: Number(form.valor) });
      setForm({ estudianteId: "", periodoId: "", evaluacion: "", valor: "" }); setOk("Calificación registrada.");
    });
  };

  return (
    <PageLayout titulo="Calificaciones de asignatura" descripcion="Registra, edita notas abiertas, cierra/publica y solicita modificación excepcional cuando corresponda." volverA="/docente/asignaturas" rol="◈ Docente · Coordinador" demo="DUOC UC">
      {error && <div role="alert" style={{ marginBottom: "1rem", padding: "0.75rem", background: "#fff5f5", border: "1px solid #f5c2c7", color: "#842029", borderRadius: "0.5rem" }}>{error}</div>}
      {ok && <div role="status" style={{ marginBottom: "1rem", padding: "0.75rem", background: "#e8f5e9", border: "1px solid #badbcc", color: "#0f5132", borderRadius: "0.5rem" }}>{ok}</div>}

      <form onSubmit={onRegistrar} style={{ background: "#fff", padding: "1rem", borderRadius: "0.75rem", marginBottom: "1rem", display: "grid", gap: "0.5rem", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
        <strong style={{ gridColumn: "1/-1" }}>Registrar calificación</strong>
        <select value={form.estudianteId} onChange={(e) => setForm({ ...form, estudianteId: e.target.value })} required style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }}>
          <option value="">Estudiante</option>
          {estudiantes.map((s) => <option key={s.estudianteId} value={s.estudianteId}>{s.nombre} ({s.estadoMatricula ?? "—"})</option>)}
        </select>
        <select value={form.periodoId} onChange={(e) => setForm({ ...form, periodoId: e.target.value })} required style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }}>
          <option value="">Período</option>
          {periodos.map((p) => <option key={p.id} value={String(p.id)}>{p.nombre}</option>)}
        </select>
        <input placeholder="Evaluación (ej: Parcial 1)" value={form.evaluacion} onChange={(e) => setForm({ ...form, evaluacion: e.target.value })} required style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }} />
        <input placeholder="Nota (1.0 - 7.0)" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} required inputMode="decimal" style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }} />
        <button type="submit" disabled={busy} style={{ padding: "0.6rem 1rem", background: "#782f40", color: "#fff", border: "none", borderRadius: "0.5rem" }}>{busy ? "Guardando..." : "Registrar"}</button>
      </form>

      <div style={{ background: "#fff", borderRadius: "0.75rem", overflow: "auto", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead style={{ background: "#f8f9fa" }}><tr><th style={{ padding: "0.75rem" }}>Estudiante</th><th style={{ padding: "0.75rem" }}>Evaluación</th><th style={{ padding: "0.75rem" }}>Período</th><th style={{ padding: "0.75rem" }}>Nota</th><th style={{ padding: "0.75rem" }}>Estado</th><th style={{ padding: "0.75rem" }}>Acciones</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={6} style={{ padding: "1rem", textAlign: "center" }}>Cargando...</td></tr>
            : items.length === 0 ? <tr><td colSpan={6} style={{ padding: "1rem", textAlign: "center", color: "#666" }}>No hay calificaciones registradas.</td></tr>
            : items.map((c) => (
              <tr key={c.id} style={{ borderBottom: "1px solid #f1f1f1" }}>
                <td style={{ padding: "0.75rem" }}>{c.estudianteNombre ?? c.estudianteId}</td>
                <td style={{ padding: "0.75rem" }}>{c.evaluacion}</td>
                <td style={{ padding: "0.75rem" }}>{c.periodoNombre ?? "—"}</td>
                <td style={{ padding: "0.75rem" }}>{c.valor}</td>
                <td style={{ padding: "0.75rem" }}>{c.estado}</td>
                <td style={{ padding: "0.75rem", display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                  {c.estado === "ABIERTA" && <>
                    <button type="button" disabled={busy} onClick={() => { setEditId(c.id); setEditValor(String(c.valor)); setEditMotivo(""); }} style={{ padding: "0.3rem 0.5rem" }}>Editar</button>
                    <button type="button" disabled={busy} onClick={() => void run(async () => { if (!token) return; await cerrarCalificacionApi(token, c.id); setOk("Calificación cerrada."); })} style={{ padding: "0.3rem 0.5rem" }}>Cerrar</button>
                  </>}
                  {c.estado === "CERRADA" && <>
                    <button type="button" disabled={busy} onClick={() => void run(async () => { if (!token) return; await publicarCalificacionApi(token, c.id); setOk("Calificación publicada."); })} style={{ padding: "0.3rem 0.5rem" }}>Publicar</button>
                    <button type="button" disabled={busy} onClick={() => { setSolId(c.id); setSolValor(String(c.valor)); setSolMotivo(""); }} style={{ padding: "0.3rem 0.5rem" }}>Solicitar cambio</button>
                  </>}
                  {c.estado === "PUBLICADA" && <button type="button" disabled={busy} onClick={() => { setSolId(c.id); setSolValor(String(c.valor)); setSolMotivo(""); }} style={{ padding: "0.3rem 0.5rem" }}>Solicitar cambio</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editId !== null && (
        <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", padding: "1rem", borderRadius: "0.75rem", width: "90%", maxWidth: "480px", display: "grid", gap: "0.5rem" }}>
            <h3 style={{ margin: 0 }}>Editar calificación abierta</h3>
            <input value={editValor} onChange={(e) => setEditValor(e.target.value)} placeholder="Nuevo valor" style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }} />
            <input value={editMotivo} onChange={(e) => setEditMotivo(e.target.value)} placeholder="Motivo (opcional)" style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }} />
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setEditId(null)} disabled={busy}>Cancelar</button>
              <button type="button" disabled={busy} onClick={() => void run(async () => { if (!token) return; await actualizarCalificacionApi(token, editId, { valor: Number(editValor), motivo: editMotivo || undefined }); setEditId(null); setOk("Calificación actualizada."); })}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {solId !== null && (
        <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#fff", padding: "1rem", borderRadius: "0.75rem", width: "90%", maxWidth: "480px", display: "grid", gap: "0.5rem" }}>
            <h3 style={{ margin: 0 }}>Solicitar modificación excepcional</h3>
            <input value={solValor} onChange={(e) => setSolValor(e.target.value)} placeholder="Nuevo valor solicitado" style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }} />
            <textarea value={solMotivo} onChange={(e) => setSolMotivo(e.target.value)} placeholder="Motivo (obligatorio)" style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem", minHeight: 80 }} />
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setSolId(null)} disabled={busy}>Cancelar</button>
              <button type="button" disabled={busy || !solMotivo.trim()} onClick={() => void run(async () => { if (!token) return; await solicitarModificacionApi(token, solId, { valorNuevo: Number(solValor), motivo: solMotivo.trim() }); setSolId(null); setOk("Solicitud enviada al administrador."); })}>Enviar solicitud</button>
            </div>
          </div>
        </div>
      )}
    </PageLayout>
  );
}
