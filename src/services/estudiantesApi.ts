export type EstudianteApi = {
  id: string;
  nombre: string;
  email: string;
  carrera: string | null;
};

export type CrearEstudiantePayload = {
  nombre: string;
  email: string;
  password: string;
  phoneNumber: string;
};

export type TipoErrorEstudiantes =
  | "configuracion"
  | "sesion"
  | "permisos"
  | "no-encontrado"
  | "validacion"
  | "conflicto"
  | "servidor"
  | "red"
  | "tiempo"
  | "respuesta"
  | "cancelado";

export class ErrorEstudiantes extends Error {
  readonly tipo: TipoErrorEstudiantes;
  readonly status?: number;

  constructor(tipo: TipoErrorEstudiantes, mensaje: string, status?: number) {
    super(mensaje);
    this.name = "ErrorEstudiantes";
    this.tipo = tipo;
    this.status = status;
  }
}

const TIEMPO_LIMITE_MS = 15000;

function normalizarUrlBase(apiUrl: string): string {
  return apiUrl.replace(/\/+$/, "");
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

function mensajeDesdeRespuesta(json: unknown, fallback: string): string {
  if (esObjeto(json) && typeof json.message === "string" && json.message.trim()) {
    return json.message.trim();
  }
  if (esObjeto(json) && esObjeto(json.error) && typeof json.error.message === "string" && json.error.message.trim()) {
    return json.error.message.trim();
  }
  return fallback;
}

function validarEstudiante(valor: unknown): EstudianteApi {
  if (!esObjeto(valor)) {
    throw new ErrorEstudiantes("respuesta", "SyncPass API devolvió un estudiante con formato inesperado.");
  }
  const { id, nombre, email, carrera } = valor;
  if (typeof id !== "string" || !id.trim()) {
    throw new ErrorEstudiantes("respuesta", "SyncPass API devolvió un estudiante sin identificador válido.");
  }
  if (typeof nombre !== "string" || !nombre.trim()) {
    throw new ErrorEstudiantes("respuesta", "SyncPass API devolvió un estudiante sin nombre.");
  }
  if (typeof email !== "string" || !email.trim()) {
    throw new ErrorEstudiantes("respuesta", "SyncPass API devolvió un estudiante sin email.");
  }
  return {
    id: id.trim(),
    nombre: nombre.trim(),
    email: email.trim(),
    carrera: typeof carrera === "string" && carrera.trim() ? carrera.trim() : null,
  };
}

function errorPorEstado(status: number, json: unknown): ErrorEstudiantes {
  const mensaje = mensajeDesdeRespuesta(json, "");
  if (status === 400) {
    return new ErrorEstudiantes("validacion", mensaje || "Los datos enviados no son válidos.", status);
  }
  if (status === 401) {
    return new ErrorEstudiantes("sesion", "Tu sesión expiró o no es válida. Vuelve a iniciar sesión.", status);
  }
  if (status === 403) {
    return new ErrorEstudiantes("permisos", mensaje || "No tienes permisos para realizar esta operación.", status);
  }
  if (status === 404) {
    return new ErrorEstudiantes("no-encontrado", mensaje || "El recurso solicitado no fue encontrado.", status);
  }
  if (status === 409) {
    return new ErrorEstudiantes("conflicto", mensaje || "La operación tiene un conflicto con el estado actual.", status);
  }
  if (status >= 500) {
    return new ErrorEstudiantes("servidor", mensaje || "El servidor de SyncPass tuvo un problema. Intenta nuevamente.", status);
  }
  return new ErrorEstudiantes("servidor", mensaje || "SyncPass API rechazó la solicitud.", status);
}

async function leerJson(respuesta: Response): Promise<unknown> {
  try {
    return await respuesta.json();
  } catch {
    return null;
  }
}

async function solicitud<T>(
  accessToken: string,
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  if (!accessToken.trim()) {
    throw new ErrorEstudiantes("sesion", "No hay una sesión activa para consultar SyncPass.");
  }
  const apiUrl = import.meta.env.VITE_API_URL;
  if (typeof apiUrl !== "string" || !apiUrl.trim()) {
    throw new ErrorEstudiantes("configuracion", "La URL de SyncPass API no está configurada. Revisa VITE_API_URL.");
  }
  const controlador = new AbortController();
  let motivo: "tiempo" | "externo" | null = null;
  const timeoutMs = init.timeoutMs ?? TIEMPO_LIMITE_MS;
  const temporizador = window.setTimeout(() => {
    motivo = "tiempo";
    controlador.abort();
  }, timeoutMs);
  const onAbort = () => {
    motivo = "externo";
    controlador.abort();
  };
  if (init.signal) {
    if (init.signal.aborted) onAbort();
    else init.signal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    const respuesta = await fetch(`${normalizarUrlBase(apiUrl)}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers || {}),
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
      signal: controlador.signal,
    });
    const json = await leerJson(respuesta);
    if (!respuesta.ok) {
      throw errorPorEstado(respuesta.status, json);
    }
    return json as T;
  } catch (error) {
    if (error instanceof ErrorEstudiantes) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      if (motivo === "tiempo") {
        throw new ErrorEstudiantes("tiempo", "La solicitud tardó demasiado. Intenta nuevamente.");
      }
      throw new ErrorEstudiantes("cancelado", "La solicitud fue cancelada.");
    }
    throw new ErrorEstudiantes("red", "No fue posible conectar con SyncPass. Verifica tu conexión o el backend.");
  } finally {
    window.clearTimeout(temporizador);
    if (init.signal) init.signal.removeEventListener("abort", onAbort);
  }
}

export async function listarEstudiantesApi(
  accessToken: string,
  signal?: AbortSignal,
): Promise<EstudianteApi[]> {
  const json = await solicitud<unknown>(accessToken, "/api/estudiantes", { method: "GET", signal });
  if (!esObjeto(json) || json.success !== true || !Array.isArray(json.data)) {
    throw new ErrorEstudiantes("respuesta", "La respuesta de SyncPass API no cumple el contrato esperado.");
  }
  return json.data.map(validarEstudiante);
}

export async function crearEstudianteApi(
  accessToken: string,
  payload: CrearEstudiantePayload,
  signal?: AbortSignal,
): Promise<EstudianteApi> {
  const json = await solicitud<unknown>(accessToken, "/api/estudiantes", {
    method: "POST",
    body: JSON.stringify(payload),
    signal,
  });
  if (!esObjeto(json) || json.success !== true || !esObjeto(json.data)) {
    throw new ErrorEstudiantes("respuesta", "La respuesta de SyncPass API no cumple el contrato esperado.");
  }
  return validarEstudiante(json.data);
}

export type EstudianteMatriculaApi = {
  estudianteId: string;
  nombre: string;
  email: string;
  carrera: string | null;
  matriculaId: number | null;
  cursoId: number | null;
  cursoCodigo: string | null;
  cursoNombre: string | null;
  estadoMatricula: string | null;
  fechaInscripcion: string | null;
};

export type CursoDocenteApi = {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  docente: string | null;
  docenteId: string | null;
  estado: string;
  estudiantes: number | null;
};

export type MoverEstudiantePayload = {
  estudianteId: string;
  cursoOrigenId: number;
};

function comoTexto(valor: unknown): string | null {
  return typeof valor === "string" ? valor : valor == null ? null : String(valor);
}

function comoNumero(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) return valor;
  if (typeof valor === "string" && valor.trim() !== "" && Number.isFinite(Number(valor))) return Number(valor);
  return null;
}

function validarEstudianteMatricula(valor: unknown): EstudianteMatriculaApi {
  if (!esObjeto(valor)) throw new ErrorEstudiantes("respuesta", "La respuesta de matrícula no tiene el formato esperado.");
  const estudianteId = comoTexto(valor.estudianteId);
  const nombre = comoTexto(valor.nombre);
  if (!estudianteId || !nombre) {
    throw new ErrorEstudiantes("respuesta", "La respuesta de matrícula no contiene los campos esperados.");
  }
  return {
    estudianteId,
    nombre,
    email: comoTexto(valor.email) ?? "",
    carrera: comoTexto(valor.carrera),
    matriculaId: comoNumero(valor.matriculaId),
    cursoId: comoNumero(valor.cursoId),
    cursoCodigo: comoTexto(valor.cursoCodigo),
    cursoNombre: comoTexto(valor.cursoNombre),
    estadoMatricula: comoTexto(valor.estadoMatricula),
    fechaInscripcion: comoTexto(valor.fechaInscripcion),
  };
}

function validarCursoDocente(valor: unknown): CursoDocenteApi {
  if (!esObjeto(valor)) throw new ErrorEstudiantes("respuesta", "La respuesta de curso no tiene el formato esperado.");
  const id = comoNumero(valor.id);
  const codigo = comoTexto(valor.codigo);
  const nombre = comoTexto(valor.nombre);
  if (id == null || !codigo || !nombre) {
    throw new ErrorEstudiantes("respuesta", "La respuesta de curso no contiene los campos esperados.");
  }
  return {
    id,
    codigo,
    nombre,
    descripcion: comoTexto(valor.descripcion),
    docente: comoTexto(valor.docente),
    docenteId: comoTexto(valor.docenteId),
    estado: comoTexto(valor.estado) ?? "",
    estudiantes: comoNumero(valor.estudiantes),
  };
}

export async function listarMisEstudiantesApi(
  accessToken: string,
  signal?: AbortSignal,
): Promise<EstudianteMatriculaApi[]> {
  const json = await solicitud<unknown>(accessToken, "/api/docentes/me/estudiantes", { method: "GET", signal });
  if (!esObjeto(json) || json.success !== true || !Array.isArray(json.data)) {
    throw new ErrorEstudiantes("respuesta", "La respuesta de SyncPass API no cumple el contrato esperado.");
  }
  return json.data.map(validarEstudianteMatricula);
}

export async function listarMisCursosApi(
  accessToken: string,
  signal?: AbortSignal,
): Promise<CursoDocenteApi[]> {
  const json = await solicitud<unknown>(accessToken, "/api/docentes/me/cursos", { method: "GET", signal });
  if (!esObjeto(json) || json.success !== true || !Array.isArray(json.data)) {
    throw new ErrorEstudiantes("respuesta", "La respuesta de SyncPass API no cumple el contrato esperado.");
  }
  return json.data.map(validarCursoDocente);
}

export async function moverEstudianteApi(
  accessToken: string,
  cursoDestinoId: number,
  payload: MoverEstudiantePayload,
  signal?: AbortSignal,
): Promise<EstudianteMatriculaApi> {
  const json = await solicitud<unknown>(accessToken, `/api/cursos/${cursoDestinoId}/estudiantes/mover`, {
    method: "POST",
    body: JSON.stringify(payload),
    signal,
  });
  if (!esObjeto(json) || json.success !== true || !esObjeto(json.data)) {
    throw new ErrorEstudiantes("respuesta", "La respuesta de SyncPass API no cumple el contrato esperado.");
  }
  return validarEstudianteMatricula(json.data);
}
