import { useCallback, useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import { Link } from "wouter";
import { PageLayout } from "../../components/page-layout/PageLayout";
import {
  ErrorEstudiantes,
  listarMisCursosApi,
  type CursoDocenteApi,
} from "../../services/estudiantesApi";

function mensajeError(error: unknown): string {
  if (error instanceof ErrorEstudiantes) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Ocurrió un error inesperado al consultar cursos.";
}

export function CursosDocente() {
  const auth = useAuth();
  const accessToken = auth.user?.access_token;

  const [cursos, setCursos] = useState<CursoDocenteApi[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) {
      setCursos([]);
      setError("No hay una sesión autenticada. Inicia sesión para consultar tus cursos reales.");
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const data = await listarMisCursosApi(accessToken, signal);
      setCursos(data);
    } catch (e) {
      if (e instanceof ErrorEstudiantes && e.tipo === "cancelado") return;
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, [accessToken]);

  useEffect(() => {
    const controlador = new AbortController();
    void cargar(controlador.signal);
    return () => controlador.abort();
  }, [cargar]);

  const cursosFiltrados = cursos.filter((c) => {
    const q = busqueda.toLowerCase().trim();
    if (!q) return true;
    return (
      c.nombre.toLowerCase().includes(q) ||
      c.codigo.toLowerCase().includes(q) ||
      (c.docente ?? "").toLowerCase().includes(q) ||
      (c.descripcion ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <PageLayout
      titulo="Mis Cursos"
      descripcion="Consulta los cursos asignados bajo tu responsabilidad."
      volverA="/docente/dashboard"
      rol="◈ Docente · Coordinador"
      demo="DUOC UC"
    >
      <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        <input
          type="search"
          placeholder="Buscar por nombre, código o docente..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          aria-label="Buscar cursos"
          style={{ flex: "1", minWidth: "220px", padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #ddd" }}
        />
        <button
          type="button"
          onClick={() => void cargar()}
          disabled={cargando}
          style={{ padding: "0.75rem 1rem", borderRadius: "0.5rem", border: "1px solid #ddd", background: "#fff", cursor: "pointer" }}
        >
          {cargando ? "Cargando..." : "Actualizar"}
        </button>
      </div>

      {error ? (
        <div role="alert" style={{ marginBottom: "1rem", padding: "0.75rem 1rem", background: "#fff5f5", border: "1px solid #f5c2c7", color: "#842029", borderRadius: "0.5rem" }}>
          {error}
        </div>
      ) : null}

      <div style={{ background: "#fff", borderRadius: "0.75rem", overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead style={{ background: "#f8f9fa" }}>
            <tr>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Código</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Nombre</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Docente</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Estudiantes</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Estado</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr><td colSpan={6} style={{ padding: "1.5rem", textAlign: "center", color: "#666" }}>Cargando cursos...</td></tr>
            ) : cursosFiltrados.length === 0 ? (
              <tr><td colSpan={6} style={{ padding: "1.5rem", textAlign: "center", color: "#666" }}>{error ? "No se pudieron cargar los cursos." : "No tienes cursos asignados."}</td></tr>
            ) : (
              cursosFiltrados.map((curso) => (
                <tr key={curso.id} style={{ borderBottom: "1px solid #f1f1f1" }}>
                  <td style={{ padding: "1rem" }}>{curso.codigo}</td>
                  <td style={{ padding: "1rem" }}>
                    <div style={{ fontWeight: 600 }}>{curso.nombre}</div>
                    {curso.descripcion ? <div style={{ color: "#666", fontSize: "0.85rem", marginTop: "0.25rem" }}>{curso.descripcion}</div> : null}
                  </td>
                  <td style={{ padding: "1rem" }}>{curso.docente || "—"}</td>
                  <td style={{ padding: "1rem" }}>{curso.estudiantes ?? "—"}</td>
                  <td style={{ padding: "1rem" }}>
                    <span style={{ padding: "0.25rem 0.75rem", background: curso.estado === "Activo" ? "#e8f5e9" : "#f5f5f5", color: curso.estado === "Activo" ? "#2e7d32" : "#666", borderRadius: "0.25rem", fontSize: "0.875rem" }}>
                      {curso.estado || "—"}
                    </span>
                  </td>
                  <td style={{ padding: "1rem" }}>
                    <Link
                      href={`/docente/cursos/${curso.id}/estudiantes`}
                      style={{ display: "inline-block", padding: "0.45rem 0.75rem", borderRadius: "0.25rem", border: "1px solid #782f40", color: "#782f40", textDecoration: "none", fontSize: "0.9rem" }}
                    >
                      Ver estudiantes
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p style={{ marginTop: "1rem", color: "#666", fontSize: "0.875rem" }}>
        {accessToken
          ? "Datos cargados desde SyncPass API. Solo se muestran cursos bajo tu responsabilidad."
          : "Se requiere sesión autenticada para consultar cursos reales."}
      </p>
    </PageLayout>
  );
}