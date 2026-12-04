import { useCallback, useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import { PageLayout } from "../../components/page-layout/PageLayout";
import { ErrorEstudiantes } from "../../services/estudiantesApi";
import { actualizarAsignaturaApi, crearAsignaturaApi, listarCursosApi, listarMisAsignaturasApi, type AsignaturaApi, type CursoApi } from "../../services/academicoApi";

function msg(e: unknown) { return e instanceof ErrorEstudiantes ? e.message : e instanceof Error ? e.message : "Error inesperado."; }
const emptyForm = { cursoId: "", codigo: "", nombre: "", docenteId: "", estado: "ACTIVA" };

export function AsignaturasAdmin() {
  const auth = useAuth();
  const token = auth.user?.access_token;
  const [items, setItems] = useState<AsignaturaApi[]>([]);
  const [cursos, setCursos] = useState<CursoApi[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);

  const cargar = useCallback(async (signal?: AbortSignal) => {
    if (!token) { setError("No hay sesión autenticada."); return; }
    setLoading(true); setError(null);
    try {
      const [asigs, curs] = await Promise.all([listarMisAsignaturasApi(token, signal), listarCursosApi(token, signal)]);
      setItems(asigs); setCursos(curs);
    } catch (e) { if (e instanceof ErrorEstudiantes && e.tipo === "cancelado") return; setError(msg(e)); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { const c = new AbortController(); void cargar(c.signal); return () => c.abort(); }, [cargar]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    if (!form.cursoId || !form.codigo.trim() || !form.nombre.trim()) { setError("Curso, código y nombre son obligatorios."); return; }
    setBusy(true); setError(null); setOk(null);
    try {
      const payload = { cursoId: Number(form.cursoId), codigo: form.codigo.trim(), nombre: form.nombre.trim(), docenteId: form.docenteId.trim() || null, estado: form.estado };
      if (editingId) { await actualizarAsignaturaApi(token, editingId, payload); setOk("Asignatura actualizada."); }
      else { await crearAsignaturaApi(token, payload); setOk("Asignatura creada."); }
      setForm(emptyForm); setEditingId(null);
      await cargar();
    } catch (err) { setError(msg(err)); } finally { setBusy(false); }
  };

  const startEdit = (a: AsignaturaApi) => {
    setEditingId(a.id);
    setForm({ cursoId: a.cursoId ? String(a.cursoId) : "", codigo: a.codigo, nombre: a.nombre, docenteId: a.docenteId ?? "", estado: a.estado ?? "ACTIVA" });
    setError(null); setOk(null);
  };

  return (
    <PageLayout titulo="Asignaturas" descripcion="Administra asignaturas, asociación a curso y docente responsable." volverA="/dashboard" rol="◈ Administrador" demo="DUOC UC">
      {error && <div role="alert" style={{ marginBottom: "1rem", padding: "0.75rem", background: "#fff5f5", border: "1px solid #f5c2c7", color: "#842029", borderRadius: "0.5rem" }}>{error}</div>}
      {ok && <div role="status" style={{ marginBottom: "1rem", padding: "0.75rem", background: "#e8f5e9", border: "1px solid #badbcc", color: "#0f5132", borderRadius: "0.5rem" }}>{ok}</div>}
      <form onSubmit={submit} style={{ background: "#fff", padding: "1rem", borderRadius: "0.75rem", marginBottom: "1rem", display: "grid", gap: "0.5rem", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
        <strong style={{ gridColumn: "1/-1" }}>{editingId ? `Editar asignatura #${editingId}` : "Crear asignatura"}</strong>
        <select value={form.cursoId} onChange={(e) => setForm({ ...form, cursoId: e.target.value })} required style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }}>
          <option value="">Curso</option>
          {cursos.map((c) => <option key={c.id} value={String(c.id)}>{c.codigo} - {c.nombre}</option>)}
        </select>
        <input value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} placeholder="Código" required style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }} />
        <input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Nombre" required style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }} />
        <input value={form.docenteId} onChange={(e) => setForm({ ...form, docenteId: e.target.value })} placeholder="Docente ID (sub, opcional)" style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }} />
        <select value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })} style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }}>
          <option value="ACTIVA">ACTIVA</option><option value="INACTIVA">INACTIVA</option>
        </select>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button type="submit" disabled={busy} style={{ padding: "0.6rem 1rem", background: "#782f40", color: "#fff", border: "none", borderRadius: "0.5rem" }}>{busy ? "Guardando..." : editingId ? "Actualizar" : "Crear"}</button>
          {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} disabled={busy} style={{ padding: "0.6rem 1rem", border: "1px solid #ddd", background: "#fff", borderRadius: "0.5rem" }}>Cancelar</button>}
        </div>
      </form>

      <div style={{ background: "#fff", borderRadius: "0.75rem", overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead style={{ background: "#f8f9fa" }}><tr><th style={{ padding: "0.75rem", textAlign: "left" }}>Código</th><th style={{ padding: "0.75rem", textAlign: "left" }}>Nombre</th><th style={{ padding: "0.75rem", textAlign: "left" }}>Curso</th><th style={{ padding: "0.75rem", textAlign: "left" }}>Docente</th><th style={{ padding: "0.75rem", textAlign: "left" }}>Estado</th><th style={{ padding: "0.75rem", textAlign: "left" }}>Acción</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={6} style={{ padding: "1rem", textAlign: "center" }}>Cargando...</td></tr>
            : items.length === 0 ? <tr><td colSpan={6} style={{ padding: "1rem", textAlign: "center", color: "#666" }}>No hay asignaturas registradas.</td></tr>
            : items.map((a) => (
              <tr key={a.id} style={{ borderBottom: "1px solid #f1f1f1" }}>
                <td style={{ padding: "0.75rem" }}>{a.codigo}</td>
                <td style={{ padding: "0.75rem" }}>{a.nombre}</td>
                <td style={{ padding: "0.75rem" }}>{a.cursoCodigo ? `${a.cursoCodigo} - ${a.cursoNombre ?? ""}` : "—"}</td>
                <td style={{ padding: "0.75rem" }}>{a.docenteNombre ?? a.docenteId ?? "—"}</td>
                <td style={{ padding: "0.75rem" }}>{a.estado ?? "—"}</td>
                <td style={{ padding: "0.75rem" }}><button type="button" onClick={() => startEdit(a)} style={{ padding: "0.3rem 0.6rem", border: "1px solid #ddd", background: "#fff", borderRadius: "0.25rem" }}>Editar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageLayout>
  );
}
