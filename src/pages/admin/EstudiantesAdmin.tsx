import { useCallback, useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import { PageLayout } from "../../components/page-layout/PageLayout";
import {
  crearEstudianteApi,
  ErrorEstudiantes,
  listarEstudiantesApi,
  type EstudianteApi,
} from "../../services/estudiantesApi";

type FormState = {
  nombre: string;
  email: string;
  password: string;
  phoneNumber: string;
};

const FORM_INICIAL: FormState = {
  nombre: "",
  email: "",
  password: "",
  phoneNumber: "",
};

function validarForm(form: FormState): string | null {
  if (!form.nombre.trim()) return "El nombre es obligatorio.";
  if (!form.email.trim()) return "El email es obligatorio.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return "El email no tiene formato válido.";
  if (!form.password || form.password.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (!/^\+[1-9]\d{1,14}$/.test(form.phoneNumber.trim())) {
    return "El teléfono debe tener formato internacional E.164, por ejemplo +56912345678.";
  }
  return null;
}

function mensajeError(error: unknown): string {
  if (error instanceof ErrorEstudiantes) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Ocurrió un error inesperado al gestionar estudiantes.";
}

export function EstudiantesAdmin() {
  const auth = useAuth();
  const accessToken = auth.user?.access_token;

  const [estudiantes, setEstudiantes] = useState<EstudianteApi[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState<FormState>(FORM_INICIAL);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const cargar = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) {
      setEstudiantes([]);
      setError("No hay una sesión autenticada. Inicia sesión para gestionar estudiantes.");
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const data = await listarEstudiantesApi(accessToken, signal);
      setEstudiantes(data);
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

  const estudiantesFiltrados = estudiantes.filter((e) => {
    const q = busqueda.toLowerCase().trim();
    if (!q) return true;
    return e.nombre.toLowerCase().includes(q) || e.email.toLowerCase().includes(q);
  });

  const abrirForm = () => {
    setForm(FORM_INICIAL);
    setErrorForm(null);
    setExito(null);
    setMostrarForm(true);
  };

  const cerrarForm = () => {
    if (guardando) return;
    setMostrarForm(false);
    setErrorForm(null);
  };

  const onChange = (campo: keyof FormState, valor: string) => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  };

  const guardar = async () => {
    if (guardando) return;
    setErrorForm(null);
    setExito(null);
    const validacion = validarForm(form);
    if (validacion) {
      setErrorForm(validacion);
      return;
    }
    if (!accessToken) {
      setErrorForm("No hay una sesión autenticada para crear estudiantes.");
      return;
    }
    setGuardando(true);
    try {
      const creado = await crearEstudianteApi(accessToken, {
        nombre: form.nombre.trim(),
        email: form.email.trim(),
        password: form.password,
        phoneNumber: form.phoneNumber.trim(),
      });
      setMostrarForm(false);
      setForm(FORM_INICIAL);
      setExito(`Estudiante ${creado.nombre} creado correctamente.`);
      await cargar();
    } catch (e) {
      setErrorForm(mensajeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <PageLayout
      titulo="Administración de Estudiantes"
      descripcion="Creación administrativa de cuentas globales de estudiantes"
      volverA="/dashboard"
      rol="◈ Administrador"
      demo="DUOC UC"
    >
      <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        <input
          type="search"
          placeholder="Buscar por nombre o email..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          aria-label="Buscar estudiantes"
          style={{ flex: "1", minWidth: "200px", padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #ddd" }}
        />
        <button
          type="button"
          onClick={abrirForm}
          disabled={!accessToken || guardando}
          style={{
            padding: "0.75rem 1.25rem",
            borderRadius: "0.5rem",
            border: "none",
            background: !accessToken ? "#999" : "#782f40",
            color: "#fff",
            cursor: !accessToken ? "not-allowed" : "pointer",
            fontWeight: 600,
          }}
        >
          + Agregar estudiante
        </button>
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
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Nombre</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Email</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Carrera</th>
              <th style={{ padding: "1rem", textAlign: "left", borderBottom: "2px solid #dee2e6" }}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr><td colSpan={4} style={{ padding: "1.5rem", textAlign: "center", color: "#666" }}>Cargando estudiantes...</td></tr>
            ) : estudiantesFiltrados.length === 0 ? (
              <tr><td colSpan={4} style={{ padding: "1.5rem", textAlign: "center", color: "#666" }}>No hay estudiantes para mostrar.</td></tr>
            ) : (
              estudiantesFiltrados.map((est) => (
                <tr key={est.id} style={{ borderBottom: "1px solid #f1f1f1" }}>
                  <td style={{ padding: "1rem" }}>{est.nombre}</td>
                  <td style={{ padding: "1rem" }}>{est.email}</td>
                  <td style={{ padding: "1rem" }}>{est.carrera || "—"}</td>
                  <td style={{ padding: "1rem" }}>
                    <span style={{ padding: "0.25rem 0.75rem", background: "#e8f5e9", color: "#2e7d32", borderRadius: "0.25rem", fontSize: "0.875rem" }}>
                      Registrado
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p style={{ marginTop: "1rem", color: "#666", fontSize: "0.875rem" }}>
        La creación de cuentas globales de estudiantes está reservada para administración.
      </p>

      {mostrarForm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Agregar estudiante"
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}
        >
          <div style={{ background: "#fff", padding: "2rem", borderRadius: "0.75rem", width: "90%", maxWidth: "520px", maxHeight: "90vh", overflowY: "auto" }}>
            <h3 style={{ marginTop: 0 }}>Agregar estudiante</h3>
            <p style={{ marginTop: 0, color: "#666", fontSize: "0.9rem" }}>
              Crea la cuenta global del estudiante en SyncPass. La contraseña debe cumplir la política de Cognito y el teléfono debe estar en formato E.164.
            </p>
            <div style={{ display: "grid", gap: "0.75rem" }}>
              <label style={{ display: "grid", gap: "0.25rem" }}>
                <span>Nombre completo</span>
                <input value={form.nombre} onChange={(e) => onChange("nombre", e.target.value)} disabled={guardando} style={{ padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #ddd" }} />
              </label>
              <label style={{ display: "grid", gap: "0.25rem" }}>
                <span>Email</span>
                <input type="email" value={form.email} onChange={(e) => onChange("email", e.target.value)} disabled={guardando} style={{ padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #ddd" }} />
              </label>
              <label style={{ display: "grid", gap: "0.25rem" }}>
                <span>Teléfono (E.164)</span>
                <input placeholder="+56912345678" value={form.phoneNumber} onChange={(e) => onChange("phoneNumber", e.target.value)} disabled={guardando} style={{ padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #ddd" }} />
              </label>
              <label style={{ display: "grid", gap: "0.25rem" }}>
                <span>Contraseña temporal</span>
                <input type="password" value={form.password} onChange={(e) => onChange("password", e.target.value)} disabled={guardando} style={{ padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #ddd" }} />
              </label>
              {errorForm ? (
                <div role="alert" style={{ padding: "0.75rem", background: "#fff5f5", border: "1px solid #f5c2c7", color: "#842029", borderRadius: "0.5rem" }}>
                  {errorForm}
                </div>
              ) : null}
              <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end", marginTop: "0.5rem" }}>
                <button type="button" onClick={cerrarForm} disabled={guardando} style={{ padding: "0.6rem 1rem", border: "1px solid #ddd", background: "#fff", borderRadius: "0.25rem", cursor: "pointer" }}>
                  Cancelar
                </button>
                <button type="button" onClick={() => void guardar()} disabled={guardando} style={{ padding: "0.6rem 1rem", background: "#782f40", color: "#fff", border: "none", borderRadius: "0.25rem", cursor: guardando ? "wait" : "pointer" }}>
                  {guardando ? "Guardando..." : "Crear estudiante"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </PageLayout>
  );
}