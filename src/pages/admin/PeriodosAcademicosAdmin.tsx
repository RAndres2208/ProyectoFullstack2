import { useCallback, useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import { PageLayout } from "../../components/page-layout/PageLayout";
import { ErrorEstudiantes } from "../../services/estudiantesApi";
import { crearPeriodoApi, listarPeriodosApi, type PeriodoApi } from "../../services/academicoApi";

function msg(e: unknown) { return e instanceof ErrorEstudiantes ? e.message : e instanceof Error ? e.message : "Error inesperado."; }

export function PeriodosAcademicosAdmin() {
  const auth = useAuth();
  const token = auth.user?.access_token;
  const [items, setItems] = useState<PeriodoApi[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [activo, setActivo] = useState(true);

  const cargar = useCallback(async (signal?: AbortSignal) => {
    if (!token) { setError("No hay sesión autenticada."); return; }
    setLoading(true); setError(null);
    try { setItems(await listarPeriodosApi(token, signal)); }
    catch (e) { if (e instanceof ErrorEstudiantes && e.tipo === "cancelado") return; setError(msg(e)); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { const c = new AbortController(); void cargar(c.signal); return () => c.abort(); }, [cargar]);

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    if (!nombre.trim()) { setError("El nombre del período es obligatorio."); return; }
    setBusy(true); setError(null); setOk(null);
    try {
      await crearPeriodoApi(token, { nombre: nombre.trim(), activo });
      setNombre(""); setActivo(true); setOk("Período académico creado.");
      await cargar();
    } catch (err) { setError(msg(err)); } finally { setBusy(false); }
  };

  return (
    <PageLayout titulo="Períodos académicos" descripcion="Administra períodos académicos disponibles para calificaciones." volverA="/dashboard" rol="◈ Administrador" demo="DUOC UC">
      {error && <div role="alert" style={{ marginBottom: "1rem", padding: "0.75rem", background: "#fff5f5", border: "1px solid #f5c2c7", color: "#842029", borderRadius: "0.5rem" }}>{error}</div>}
      {ok && <div role="status" style={{ marginBottom: "1rem", padding: "0.75rem", background: "#e8f5e9", border: "1px solid #badbcc", color: "#0f5132", borderRadius: "0.5rem" }}>{ok}</div>}
      <form onSubmit={crear} style={{ background: "#fff", padding: "1rem", borderRadius: "0.75rem", marginBottom: "1rem", display: "grid", gap: "0.75rem", maxWidth: 560 }}>
        <strong>Crear período</strong>
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: 2026-1" style={{ padding: "0.6rem", border: "1px solid #ddd", borderRadius: "0.5rem" }} />
        <label style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activo</label>
        <div><button type="submit" disabled={busy} style={{ padding: "0.6rem 1rem", background: "#782f40", color: "#fff", border: "none", borderRadius: "0.5rem" }}>{busy ? "Guardando..." : "Crear período"}</button></div>
      </form>
      <div style={{ background: "#fff", borderRadius: "0.75rem", overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead style={{ background: "#f8f9fa" }}><tr><th style={{ padding: "0.75rem", textAlign: "left" }}>ID</th><th style={{ padding: "0.75rem", textAlign: "left" }}>Nombre</th><th style={{ padding: "0.75rem", textAlign: "left" }}>Estado</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={3} style={{ padding: "1rem", textAlign: "center" }}>Cargando...</td></tr>
            : items.length === 0 ? <tr><td colSpan={3} style={{ padding: "1rem", textAlign: "center", color: "#666" }}>No hay períodos registrados.</td></tr>
            : items.map((p) => (
              <tr key={p.id} style={{ borderBottom: "1px solid #f1f1f1" }}>
                <td style={{ padding: "0.75rem" }}>{p.id}</td>
                <td style={{ padding: "0.75rem" }}>{p.nombre}</td>
                <td style={{ padding: "0.75rem" }}>{p.activo ? "Activo" : "Inactivo"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageLayout>
  );
}
