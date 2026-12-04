import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "react-oidc-context";
import { useParams } from "wouter";
import { PageLayout } from "../../components/page-layout/PageLayout";
import {
  ErrorEstudiantes,
  listarMisCursosApi,
  listarMisEstudiantesApi,
  moverEstudianteApi,
  type CursoDocenteApi,
  type EstudianteMatriculaApi,
} from "../../services/estudiantesApi";

function mensajeError(error: unknown): string {
  if (error instanceof ErrorEstudiantes) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Ocurrió un error inesperado al gestionar estudiantes.";
}

function formatoFecha(valor: string | null): string {
  if (!valor) return "—";
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return valor;
  return d.toLocaleString();
}

export function EstudiantesDocente() {
  const auth = useAuth();
  const accessToken = auth.user?.access_token;
  const params = useParams<{ cursoId?: string }>();
  const cursoIdFiltro = params.cursoId ? Number(params.cursoId) : null;
  const filtroPorCurso = Number.isFinite(cursoIdFiltro) && (cursoIdFiltro ?? 0) > 0;

  const [estudiantes, setEstudiantes] = useState<EstudianteMatriculaApi[]>([]);
  const [cursos, setCursos] = useState<CursoDocenteApi[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const [moviendo, setMoviendo] = useState<EstudianteMatriculaApi | null>(null);
  const [cursoDestinoId, setCursoDestinoId] = useState<string>("");
  const [guardandoMovimiento, setGuardandoMovimiento] = useState(false);
  const [errorMovimiento, setErrorMovimiento] = useState<string | null>(null);

  const cargar = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) {
      setEstudiantes([]);
      setCursos([]);
      setError("No hay una sesión autenticada. Inicia sesión para consultar estudiantes reales.");
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const [misCursos, misEstudiantes] = await Promise.all([
        listarMisCursosApi(accessToken, signal),
        listarMisEstudiantesApi(accessToken, signal),
      ]);
      setCursos(misCursos);
      setEstudiantes(misEstudiantes);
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

  const cursoSeleccionado = useMemo(() => {
    if (!filtroPorCurso) return null;
    return cursos.find((c) => c.id === cursoIdFiltro) ?? null;
  }, [cursos, cursoIdFiltro, filtroPorCurso]);

  const estudiantesFiltrados = useMemo(() => {
    const base = filtroPorCurso ? estudiantes.filter((e) => e.cursoId === cursoIdFiltro) : estudiantes;
    const q = busqueda.toLowerCase().trim();
    if (!q) return base;
    return base.filter((e) =>
      e.nombre.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      (e.cursoNombre ?? "").toLowerCase().includes(q) ||
      (e.cursoCodigo ?? "").toLowerCase().includes(q)
    );
  }, [busqueda, estudiantes, filtroPorCurso, cursoIdFiltro]);

  const cursosDestinoDisponibles = useMemo(() => {
    if (!moviendo) return [];
    return cursos.filter((c) => c.id !== moviendo.cursoId && c.estado === "Activo");
  }, [cursos, moviendo]);

  const abrirMovimiento = (est: EstudianteMatriculaApi) => {
    setMoviendo(est);
    setCursoDestinoId("");
    setErrorMovimiento(null);
    setExito(null);
  };

  const cerrarMovimiento = () => {
    if (guardandoMovimiento) return;
    setMoviendo(null);
    setCursoDestinoId("");
    setErrorMovimiento(null);
  };

  const confirmarMovimiento = async () => {
    if (guardandoMovimiento || !moviendo) return;
    setErrorMovimiento(null);
    setExito(null);

    if (!accessToken) {
      setErrorMovimiento("No hay una sesión autenticada para realizar el movimiento.");
      return;
    }
    if (!moviendo.cursoId) {
      setErrorMovimiento("El estudiante no tiene un curso de origen válido.");
      return;
    }
    const destinoId = Number(cursoDestinoId);
    if (!Number.isFinite(destinoId) || destinoId <= 0) {
      setErrorMovimiento("Selecciona un curso de destino válido.");
      return;
    }

    setGuardandoMovimiento(true);
    try {
      const resp = await moverEstudianteApi(accessToken, destinoId, {
        estudianteId: moviendo.estudianteId,
        cursoOrigenId: moviendo.cursoId,
      });
      setExito(`Estudiante ${resp.nombre} movido a ${resp.cursoCodigo ?? resp.cursoNombre ?? "curso destino"} correctamente.`);
      setMoviendo(null);
      setCursoDestinoId("");
      await cargar();
    } catch (e) {
      setErrorMovimiento(mensajeError(e));
    } finally {
      setGuardandoMovimiento(false);
    }
  };

  return (
    <PageLayout
      titulo={filtroPorCurso ? `Estudiantes del curso` : "Gestión de Estudiantes"}
      descripcion={
        filtroPorCurso
          ? cursoSeleccionado
            ? `${cursoSeleccionado.codigo} - ${cursoSeleccionado.nombre}. Consulta y mueve estudiantes de este curso.`
            : "Consulta estudiantes del curso seleccionado. Si el curso no pertenece a tu responsabilidad, no se mostrará información."
          : "Consulta estudiantes de tus cursos y realiza movimientos entre cursos bajo tu responsabilidad."
      }
      volverA={filtroPorCurso ? "/docente/cursos" : "/docente/dashboard"}
      rol="◈ Docente · Coordinador"
      demo="DUOC UC"
    >
      <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        <input
          type="search"
          placeholder="Buscar por nombre, email, curso o código..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          aria-label="Buscar estudiantes"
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
      {exito ? (
        <div role="status" style={{ marginBottom: "1rem", padding: "0.75rem 1rem", background: "#e8f5e9", border: "1px solid #badbcc", color: "#0f5132", borderRadius: "0.5rem" }}>
          {exito}
        </div>
      ) : null}

      <div style={{ background: "#fff", borderRadius: "0.75rem", overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead style={{ background: "#f8f9fa" }}>
            <tr>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Estudiante</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Email</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Curso</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Matrícula</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr><td colSpan={5} style={{ padding: "1.5rem", textAlign: "center", color: "#666" }}>Cargando estudiantes...</td></tr>
            ) : estudiantesFiltrados.length === 0 ? (
              <tr><td colSpan={5} style={{ padding: "1.5rem", textAlign: "center", color: "#666" }}>No hay estudiantes para mostrar.</td></tr>
            ) : (
              estudiantesFiltrados.map((est) => (
                <tr key={`${est.matriculaId ?? est.estudianteId}-${est.cursoId ?? "x"}`} style={{ borderBottom: "1px solid #f1f1f1" }}>
                  <td style={{ padding: "1rem" }}>
                    <div style={{ fontWeight: 600 }}>{est.nombre}</div>
                    <div style={{ color: "#666", fontSize: "0.85rem" }}>{est.carrera || "Carrera no disponible"}</div>
                  </td>
                  <td style={{ padding: "1rem" }}>{est.email}</td>
                  <td style={{ padding: "1rem" }}>
                    <div>{est.cursoNombre || "—"}</div>
                    <div style={{ color: "#666", fontSize: "0.85rem" }}>{est.cursoCodigo || "—"}</div>
                  </td>
                  <td style={{ padding: "1rem" }}>
                    <div>
                      <span style={{ padding: "0.2rem 0.6rem", background: est.estadoMatricula === "ACTIVO" ? "#e8f5e9" : "#f5f5f5", color: est.estadoMatricula === "ACTIVO" ? "#2e7d32" : "#666", borderRadius: "0.25rem", fontSize: "0.8rem" }}>
                        {est.estadoMatricula || "—"}
                      </span>
                    </div>
                    <div style={{ color: "#666", fontSize: "0.8rem", marginTop: "0.25rem" }}>{formatoFecha(est.fechaInscripcion)}</div>
                  </td>
                  <td style={{ padding: "1rem" }}>
                    <button
                      type="button"
                      onClick={() => abrirMovimiento(est)}
                      disabled={!accessToken || est.estadoMatricula !== "ACTIVO"}
                      style={{ padding: "0.45rem 0.75rem", borderRadius: "0.25rem", border: "1px solid #782f40", background: "#fff", color: "#782f40", cursor: !accessToken || est.estadoMatricula !== "ACTIVO" ? "not-allowed" : "pointer" }}
                    >
                      Mover
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p style={{ marginTop: "1rem", color: "#666", fontSize: "0.875rem" }}>
        {accessToken
          ? "Datos cargados desde SyncPass API. Solo se muestran estudiantes asociados a tus cursos. La creación de cuentas globales la realiza administración."
          : "Se requiere sesión autenticada para consultar estudiantes reales."}
      </p>

      {moviendo ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mover estudiante"
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}
        >
          <div style={{ background: "#fff", padding: "2rem", borderRadius: "0.75rem", width: "90%", maxWidth: "520px" }}>
            <h3 style={{ marginTop: 0 }}>Mover estudiante</h3>
            <p style={{ color: "#444" }}>
              <strong>{moviendo.nombre}</strong> ({moviendo.email})<br />
              Curso actual: <strong>{moviendo.cursoCodigo ? `${moviendo.cursoCodigo} - ` : ""}{moviendo.cursoNombre ?? "—"}</strong>
            </p>
            <label style={{ display: "grid", gap: "0.25rem" }}>
              <span>Curso de destino</span>
              <select
                value={cursoDestinoId}
                onChange={(e) => setCursoDestinoId(e.target.value)}
                disabled={guardandoMovimiento}
                style={{ padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #ddd" }}
              >
                <option value="">Selecciona un curso</option>
                {cursosDestinoDisponibles.map((c) => (
                  <option key={c.id} value={String(c.id)}>{c.codigo} - {c.nombre}</option>
                ))}
              </select>
            </label>
            {cursosDestinoDisponibles.length === 0 ? (
              <p style={{ color: "#666", fontSize: "0.9rem" }}>No hay otros cursos activos disponibles bajo tu responsabilidad.</p>
            ) : null}
            {errorMovimiento ? (
              <div role="alert" style={{ marginTop: "0.75rem", padding: "0.75rem", background: "#fff5f5", border: "1px solid #f5c2c7", color: "#842029", borderRadius: "0.5rem" }}>
                {errorMovimiento}
              </div>
            ) : null}
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end", marginTop: "1rem" }}>
              <button type="button" onClick={cerrarMovimiento} disabled={guardandoMovimiento} style={{ padding: "0.6rem 1rem", border: "1px solid #ddd", background: "#fff", borderRadius: "0.25rem", cursor: "pointer" }}>
                Cancelar
              </button>
              <button type="button" onClick={() => void confirmarMovimiento()} disabled={guardandoMovimiento || !cursoDestinoId} style={{ padding: "0.6rem 1rem", background: "#782f40", color: "#fff", border: "none", borderRadius: "0.25rem", cursor: guardandoMovimiento ? "wait" : "pointer" }}>
                {guardandoMovimiento ? "Moviendo..." : "Confirmar movimiento"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </PageLayout>
  );
}