import { ErrorEstudiantes } from "./estudiantesApi";

type TipoError = "configuracion" | "sesion" | "permisos" | "no-encontrado" | "validacion" | "conflicto" | "servidor" | "red" | "tiempo" | "respuesta" | "cancelado";

function normalizarUrlBase(apiUrl: string): string { return apiUrl.replace(/\/+$/, ""); }
function esObjeto(valor: unknown): valor is Record<string, unknown> { return typeof valor === "object" && valor !== null; }
function comoTexto(v: unknown): string | null { return typeof v === "string" ? v : v == null ? null : String(v); }
function comoNumero(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

function obtenerApiUrl(): string {
  const apiUrl = import.meta.env.VITE_API_URL;
  if (typeof apiUrl !== "string" || apiUrl.trim() === "") throw new ErrorEstudiantes("configuracion", "Falta configurar VITE_API_URL.");
  return normalizarUrlBase(apiUrl);
}

function mensajeError(status: number, json: unknown): string {
  if (esObjeto(json)) {
    if (typeof json.mensaje === "string" && json.mensaje.trim()) return json.mensaje;
    if (typeof json.message === "string" && json.message.trim()) return json.message;
  }
  if (status === 401) return "Tu sesión no es válida o expiró.";
  if (status === 403) return "No tienes permisos para esta acción.";
  if (status === 404) return "El recurso solicitado no existe.";
  if (status === 409) return "La operación entra en conflicto con el estado actual.";
  if (status >= 500) return "SyncPass API no está disponible en este momento.";
  return "SyncPass API rechazó la solicitud.";
}

async function request<T>(accessToken: string, path: string, init?: { method?: string; body?: unknown; signal?: AbortSignal }): Promise<T> {
  if (!accessToken?.trim()) throw new ErrorEstudiantes("sesion", "No hay una sesión autenticada.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const signal = init?.signal;
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", () => controller.abort(), { once: true });
  }
  try {
    const resp = await fetch(`${obtenerApiUrl()}${path}`, {
      method: init?.method ?? "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}`, ...(init?.body ? { "Content-Type": "application/json" } : {}) },
      body: init?.body ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
    let json: unknown = null;
    try { json = await resp.json(); } catch { json = null; }
    if (!resp.ok) {
      const tipo: TipoError = resp.status === 401 ? "sesion" : resp.status === 403 ? "permisos" : resp.status === 404 ? "no-encontrado" : resp.status === 409 ? "conflicto" : resp.status === 400 ? "validacion" : resp.status >= 500 ? "servidor" : "respuesta";
      throw new ErrorEstudiantes(tipo, mensajeError(resp.status, json), resp.status);
    }
    if (!esObjeto(json) || json.success !== true) throw new ErrorEstudiantes("respuesta", "La respuesta de SyncPass API no cumple el contrato esperado.");
    return json.data as T;
  } catch (e) {
    if (e instanceof ErrorEstudiantes) throw e;
    if (e instanceof DOMException && e.name === "AbortError") {
      if (signal?.aborted) throw new ErrorEstudiantes("cancelado", "La solicitud fue cancelada.");
      throw new ErrorEstudiantes("tiempo", "La solicitud tardó demasiado. Intenta nuevamente.");
    }
    throw new ErrorEstudiantes("red", "No se pudo conectar con SyncPass API.");
  } finally { clearTimeout(timeout); }
}

export type AsignaturaApi = { id: number; cursoId: number | null; cursoCodigo: string | null; cursoNombre: string | null; codigo: string; nombre: string; docenteId: string | null; docenteNombre: string | null; estado: string | null };
export type CalificacionApi = { id: number; asignaturaId: number | null; asignaturaCodigo: string | null; asignaturaNombre: string | null; cursoId: number | null; cursoNombre: string | null; estudianteId: string; estudianteNombre: string | null; periodoId: number | null; periodoNombre: string | null; evaluacion: string; valor: number; estado: string; updatedAt: string | null; updatedBy: string | null };
export type SolicitudModificacionApi = { id: number; calificacionId: number; asignaturaId: number | null; asignaturaNombre: string | null; cursoId: number | null; cursoNombre: string | null; estudianteId: string; estudianteNombre: string | null; evaluacion: string | null; valorAnterior: number; valorNuevoSolicitado: number; motivo: string; profesorSolicitanteId: string; profesorSolicitanteNombre: string | null; fechaSolicitud: string | null; estado: string; adminResolutorId: string | null; adminResolutorNombre: string | null; motivoResolucion: string | null; fechaResolucion: string | null };
export type PeriodoApi = { id: number; nombre: string; activo: boolean };

function mapAsignatura(v: unknown): AsignaturaApi {
  if (!esObjeto(v)) throw new ErrorEstudiantes("respuesta", "Respuesta de asignatura inválida.");
  return { id: comoNumero(v.id) ?? 0, cursoId: comoNumero(v.cursoId), cursoCodigo: comoTexto(v.cursoCodigo), cursoNombre: comoTexto(v.cursoNombre), codigo: comoTexto(v.codigo) ?? "", nombre: comoTexto(v.nombre) ?? "", docenteId: comoTexto(v.docenteId), docenteNombre: comoTexto(v.docenteNombre), estado: comoTexto(v.estado) };
}
function mapCalificacion(v: unknown): CalificacionApi {
  if (!esObjeto(v)) throw new ErrorEstudiantes("respuesta", "Respuesta de calificación inválida.");
  return { id: comoNumero(v.id) ?? 0, asignaturaId: comoNumero(v.asignaturaId), asignaturaCodigo: comoTexto(v.asignaturaCodigo), asignaturaNombre: comoTexto(v.asignaturaNombre), cursoId: comoNumero(v.cursoId), cursoNombre: comoTexto(v.cursoNombre), estudianteId: comoTexto(v.estudianteId) ?? "", estudianteNombre: comoTexto(v.estudianteNombre), periodoId: comoNumero(v.periodoId), periodoNombre: comoTexto(v.periodoNombre), evaluacion: comoTexto(v.evaluacion) ?? "", valor: Number(v.valor ?? 0), estado: comoTexto(v.estado) ?? "", updatedAt: comoTexto(v.updatedAt), updatedBy: comoTexto(v.updatedBy) };
}
function mapSolicitud(v: unknown): SolicitudModificacionApi {
  if (!esObjeto(v)) throw new ErrorEstudiantes("respuesta", "Respuesta de solicitud inválida.");
  return { id: comoNumero(v.id) ?? 0, calificacionId: comoNumero(v.calificacionId) ?? 0, asignaturaId: comoNumero(v.asignaturaId), asignaturaNombre: comoTexto(v.asignaturaNombre), cursoId: comoNumero(v.cursoId), cursoNombre: comoTexto(v.cursoNombre), estudianteId: comoTexto(v.estudianteId) ?? "", estudianteNombre: comoTexto(v.estudianteNombre), evaluacion: comoTexto(v.evaluacion), valorAnterior: Number(v.valorAnterior ?? 0), valorNuevoSolicitado: Number(v.valorNuevoSolicitado ?? 0), motivo: comoTexto(v.motivo) ?? "", profesorSolicitanteId: comoTexto(v.profesorSolicitanteId) ?? "", profesorSolicitanteNombre: comoTexto(v.profesorSolicitanteNombre), fechaSolicitud: comoTexto(v.fechaSolicitud), estado: comoTexto(v.estado) ?? "", adminResolutorId: comoTexto(v.adminResolutorId), adminResolutorNombre: comoTexto(v.adminResolutorNombre), motivoResolucion: comoTexto(v.motivoResolucion), fechaResolucion: comoTexto(v.fechaResolucion) };
}
function mapPeriodo(v: unknown): PeriodoApi {
  if (!esObjeto(v)) throw new ErrorEstudiantes("respuesta", "Respuesta de período inválida.");
  return { id: comoNumero(v.id) ?? 0, nombre: comoTexto(v.nombre) ?? "", activo: Boolean(v.activo) };
}

export async function listarMisAsignaturasApi(token: string, signal?: AbortSignal): Promise<AsignaturaApi[]> {
  const data = await request<unknown>(token, "/api/asignaturas/mis", { signal });
  if (!Array.isArray(data)) throw new ErrorEstudiantes("respuesta", "Respuesta de asignaturas inválida.");
  return data.map(mapAsignatura);
}
export async function listarCalificacionesAsignaturaApi(token: string, asignaturaId: number, signal?: AbortSignal): Promise<CalificacionApi[]> {
  const data = await request<unknown>(token, `/api/calificaciones/asignatura/${asignaturaId}`, { signal });
  if (!Array.isArray(data)) throw new ErrorEstudiantes("respuesta", "Respuesta de calificaciones inválida.");
  return data.map(mapCalificacion);
}
export async function listarMisCalificacionesApi(token: string, signal?: AbortSignal): Promise<CalificacionApi[]> {
  const data = await request<unknown>(token, "/api/calificaciones/mis", { signal });
  if (!Array.isArray(data)) throw new ErrorEstudiantes("respuesta", "Respuesta de calificaciones inválida.");
  return data.map(mapCalificacion);
}
export async function registrarCalificacionApi(token: string, payload: { asignaturaId: number; estudianteId: string; periodoId: number; evaluacion: string; valor: number }): Promise<CalificacionApi> {
  return mapCalificacion(await request<unknown>(token, "/api/calificaciones", { method: "POST", body: payload }));
}
export async function actualizarCalificacionApi(token: string, id: number, payload: { valor: number; motivo?: string }): Promise<CalificacionApi> {
  return mapCalificacion(await request<unknown>(token, `/api/calificaciones/${id}`, { method: "PUT", body: payload }));
}
export async function cerrarCalificacionApi(token: string, id: number): Promise<CalificacionApi> {
  return mapCalificacion(await request<unknown>(token, `/api/calificaciones/${id}/cerrar`, { method: "POST" }));
}
export async function publicarCalificacionApi(token: string, id: number): Promise<CalificacionApi> {
  return mapCalificacion(await request<unknown>(token, `/api/calificaciones/${id}/publicar`, { method: "POST" }));
}
export async function solicitarModificacionApi(token: string, calificacionId: number, payload: { valorNuevo: number; motivo: string }): Promise<SolicitudModificacionApi> {
  return mapSolicitud(await request<unknown>(token, `/api/calificaciones/${calificacionId}/solicitudes`, { method: "POST", body: payload }));
}
export async function listarSolicitudesApi(token: string, signal?: AbortSignal): Promise<SolicitudModificacionApi[]> {
  const data = await request<unknown>(token, "/api/solicitudes-modificacion", { signal });
  if (!Array.isArray(data)) throw new ErrorEstudiantes("respuesta", "Respuesta de solicitudes inválida.");
  return data.map(mapSolicitud);
}
export async function listarSolicitudesPendientesApi(token: string, signal?: AbortSignal): Promise<SolicitudModificacionApi[]> {
  const data = await request<unknown>(token, "/api/solicitudes-modificacion/pendientes", { signal });
  if (!Array.isArray(data)) throw new ErrorEstudiantes("respuesta", "Respuesta de solicitudes inválida.");
  return data.map(mapSolicitud);
}
export async function aprobarSolicitudApi(token: string, id: number, payload?: { motivoResolucion?: string }): Promise<SolicitudModificacionApi> {
  return mapSolicitud(await request<unknown>(token, `/api/solicitudes-modificacion/${id}/aprobar`, { method: "POST", body: payload ?? {} }));
}
export async function rechazarSolicitudApi(token: string, id: number, payload?: { motivoResolucion?: string }): Promise<SolicitudModificacionApi> {
  return mapSolicitud(await request<unknown>(token, `/api/solicitudes-modificacion/${id}/rechazar`, { method: "POST", body: payload ?? {} }));
}
export async function listarPeriodosApi(token: string, signal?: AbortSignal): Promise<PeriodoApi[]> {
  const data = await request<unknown>(token, "/api/periodos-academicos", { signal });
  if (!Array.isArray(data)) throw new ErrorEstudiantes("respuesta", "Respuesta de períodos inválida.");
  return data.map(mapPeriodo);
}
export async function listarEstudiantesAsignaturaApi(token: string, asignaturaId: number, signal?: AbortSignal) {
  const data = await request<unknown>(token, `/api/asignaturas/${asignaturaId}/estudiantes`, { signal });
  if (!Array.isArray(data)) throw new ErrorEstudiantes("respuesta", "Respuesta de estudiantes inválida.");
  return data as Array<{ estudianteId: string; nombre: string; email: string; estadoMatricula: string | null }>;
}

export type CursoApi = { id: number; codigo: string; nombre: string; docenteId?: string | null; docenteNombre?: string | null; estado?: string | null };
function mapCurso(v: unknown): CursoApi {
  if (!esObjeto(v)) throw new ErrorEstudiantes("respuesta", "Respuesta de curso inválida.");
  return { id: comoNumero(v.id) ?? 0, codigo: comoTexto(v.codigo) ?? "", nombre: comoTexto(v.nombre) ?? "", docenteId: comoTexto(v.docenteId), docenteNombre: comoTexto(v.docenteNombre), estado: comoTexto(v.estado) };
}
export async function listarCursosApi(token: string, signal?: AbortSignal): Promise<CursoApi[]> {
  const data = await request<unknown>(token, "/api/cursos", { signal });
  if (!Array.isArray(data)) throw new ErrorEstudiantes("respuesta", "Respuesta de cursos inválida.");
  return data.map(mapCurso);
}
export async function crearAsignaturaApi(token: string, payload: { cursoId: number; codigo: string; nombre: string; docenteId?: string | null; estado?: string | null }): Promise<AsignaturaApi> {
  return mapAsignatura(await request<unknown>(token, "/api/asignaturas", { method: "POST", body: payload }));
}
export async function actualizarAsignaturaApi(token: string, id: number, payload: { cursoId: number; codigo: string; nombre: string; docenteId?: string | null; estado?: string | null }): Promise<AsignaturaApi> {
  return mapAsignatura(await request<unknown>(token, `/api/asignaturas/${id}`, { method: "PUT", body: payload }));
}
export async function crearPeriodoApi(token: string, payload: { nombre: string; activo?: boolean }): Promise<PeriodoApi> {
  return mapPeriodo(await request<unknown>(token, "/api/periodos-academicos", { method: "POST", body: payload }));
}
