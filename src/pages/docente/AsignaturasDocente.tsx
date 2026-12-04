import { useCallback, useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import { Link } from "wouter";
import { PageLayout } from "../../components/page-layout/PageLayout";
import { ErrorEstudiantes } from "../../services/estudiantesApi";
import { listarMisAsignaturasApi, type AsignaturaApi } from "../../services/academicoApi";

function msg(e: unknown) { return e instanceof ErrorEstudiantes ? e.message : e instanceof Error ? e.message : "Error inesperado."; }

export function AsignaturasDocente() {
  const auth = useAuth();
  const token = auth.user?.access_token;
  const [items, setItems] = useState<AsignaturaApi[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async (signal?: AbortSignal) => {
    if (!token) { setError("No hay sesión autenticada."); setItems([]); return; }
    setLoading(true); setError(null);
    try { setItems(await listarMisAsignaturasApi(token, signal)); }
    catch (e) { if (e instanceof ErrorEstudiantes && e.tipo === "cancelado") return; setError(msg(e)); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { const c = new AbortController(); void cargar(c.signal); return () => c.abort(); }, [cargar]);

  return (
    <PageLayout titulo="Mis asignaturas" descripcion="Consulta las asignaturas bajo tu responsabilidad y gestiona calificaciones." volverA="/docente/dashboard" rol="◈ Docente · Coordinador" demo="DUOC UC">
      <div style={{ display: "flex", gap: "1rem", marginBottom: "1rem" }}>
        <button type="button" onClick={() => void cargar()} disabled={loading} style={{ padding: "0.6rem 1rem", border: "1px solid #ddd", background: "#fff", borderRadius: "0.5rem" }}>{loading ? "Cargando..." : "Actualizar"}</button>
      </div>
      {error && <div role="alert" style={{ marginBottom: "1rem", padding: "0.75rem", background: "#fff5f5", border: "1px solid #f5c2c7", color: "#842029", borderRadius: "0.5rem" }}>{error}</div>}
      <div style={{ background: "#fff", borderRadius: "0.75rem", overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead style={{ background: "#f8f9fa" }}>
            <tr><th style={{ padding: "1rem", textAlign: "left" }}>Código</th><th style={{ padding: "1rem", textAlign: "left" }}>Asignatura</th><th style={{ padding: "1rem", textAlign: "left" }}>Curso</th><th style={{ padding: "1rem", textAlign: "left" }}>Estado</th><th style={{ padding: "1rem", textAlign: "left" }}>Acciones</th></tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={5} style={{ padding: "1.5rem", textAlign: "center" }}>Cargando...</td></tr>
            : items.length === 0 ? <tr><td colSpan={5} style={{ padding: "1.5rem", textAlign: "center", color: "#666" }}>{error ? "No se pudieron cargar asignaturas." : "No tienes asignaturas asignadas."}</td></tr>
            : items.map((a) => (
              <tr key={a.id} style={{ borderBottom: "1px solid #f1f1f1" }}>
                <td style={{ padding: "1rem" }}>{a.codigo}</td>
                <td style={{ padding: "1rem" }}><div style={{ fontWeight: 600 }}>{a.nombre}</div><div style={{ color: "#666", fontSize: "0.85rem" }}>{a.docenteNombre ?? ""}</div></td>
                <td style={{ padding: "1rem" }}>{a.cursoCodigo ? `${a.cursoCodigo} - ${a.cursoNombre ?? ""}` : "—"}</td>
                <td style={{ padding: "1rem" }}>{a.estado ?? "—"}</td>
                <td style={{ padding: "1rem" }}><Link href={`/docente/asignaturas/${a.id}/calificaciones`} style={{ color: "#782f40", textDecoration: "none", border: "1px solid #782f40", padding: "0.4rem 0.7rem", borderRadius: "0.25rem" }}>Calificaciones</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PageLayout>
  );
}
