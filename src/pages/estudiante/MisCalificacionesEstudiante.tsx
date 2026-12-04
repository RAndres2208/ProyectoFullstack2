import { useCallback, useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import { PageLayout } from "../../components/page-layout/PageLayout";
import { ErrorEstudiantes } from "../../services/estudiantesApi";
import { listarMisCalificacionesApi, type CalificacionApi } from "../../services/academicoApi";

function msg(e: unknown) { return e instanceof ErrorEstudiantes ? e.message : e instanceof Error ? e.message : "Error inesperado."; }

export function MisCalificacionesEstudiante() {
  const auth = useAuth();
  const token = auth.user?.access_token;
  const [items, setItems] = useState<CalificacionApi[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async (signal?: AbortSignal) => {
    if (!token) { setError("No hay sesión autenticada."); return; }
    setLoading(true); setError(null);
    try { setItems(await listarMisCalificacionesApi(token, signal)); }
    catch (e) { if (e instanceof ErrorEstudiantes && e.tipo === "cancelado") return; setError(msg(e)); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { const c = new AbortController(); void cargar(c.signal); return () => c.abort(); }, [cargar]);

  return (
    <PageLayout titulo="Mis calificaciones" descripcion="Consulta tus calificaciones publicadas por asignatura y período." volverA="/estudiante/dashboard" rol="◈ Estudiante" demo="DUOC UC">
      <button type="button" onClick={() => void cargar()} disabled={loading} style={{ marginBottom: "1rem", padding: "0.6rem 1rem", border: "1px solid #ddd", background: "#fff", borderRadius: "0.5rem" }}>{loading ? "Cargando..." : "Actualizar"}</button>
      {error && <div role="alert" style={{ marginBottom: "1rem", padding: "0.75rem", background: "#fff5f5", border: "1px solid #f5c2c7", color: "#842029", borderRadius: "0.5rem" }}>{error}</div>}
      <div style={{ background: "#fff", borderRadius: "0.75rem", overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead style={{ background: "#f8f9fa" }}><tr><th style={{ padding: "0.75rem" }}>Asignatura</th><th style={{ padding: "0.75rem" }}>Curso</th><th style={{ padding: "0.75rem" }}>Período</th><th style={{ padding: "0.75rem" }}>Evaluación</th><th style={{ padding: "0.75rem" }}>Nota</th><th style={{ padding: "0.75rem" }}>Estado</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={6} style={{ padding: "1rem", textAlign: "center" }}>Cargando...</td></tr>
            : items.length === 0 ? <tr><td colSpan={6} style={{ padding: "1rem", textAlign: "center", color: "#666" }}>No hay calificaciones publicadas disponibles.</td></tr>
            : items.map((c) => (
              <tr key={c.id} style={{ borderBottom: "1px solid #f1f1f1" }}>
                <td style={{ padding: "0.75rem" }}>{c.asignaturaNombre ?? "—"}</td>
                <td style={{ padding: "0.75rem" }}>{c.cursoNombre ?? "—"}</td>
                <td style={{ padding: "0.75rem" }}>{c.periodoNombre ?? "—"}</td>
                <td style={{ padding: "0.75rem" }}>{c.evaluacion}</td>
                <td style={{ padding: "0.75rem" }}><strong>{c.valor}</strong></td>
                <td style={{ padding: "0.75rem" }}>{c.estado}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageLayout>
  );
}
