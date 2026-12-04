import { useAuth } from "react-oidc-context";

export type RolUsuario = "administrador" | "docente" | "estudiante" | "desconocido";

const GRUPOS_ADMIN = ["Administrador", "ADMINISTRADOR", "administrador"];
const GRUPOS_DOCENTE = ["Docente", "DOCENTE", "docente", "Coordinador", "COORDINADOR"];
const GRUPOS_ESTUDIANTE = ["Estudiante", "ESTUDIANTE", "estudiante", "Alumno", "ALUMNO"];

function obtenerRolDesdePerfil(perfil: any): RolUsuario {
  if (!perfil) return "desconocido";

  const grupos = perfil["cognito:groups"] || perfil.groups || [];
  if (Array.isArray(grupos)) {
    if (grupos.some((g: string) => GRUPOS_ADMIN.includes(g))) return "administrador";
    if (grupos.some((g: string) => GRUPOS_DOCENTE.includes(g))) return "docente";
    if (grupos.some((g: string) => GRUPOS_ESTUDIANTE.includes(g))) return "estudiante";
  }

  const rol = perfil["custom:rol"] || perfil.rol || perfil.role;
  if (rol) {
    const r = String(rol).toLowerCase();
    if (r.includes("administrador")) return "administrador";
    if (r.includes("docente") || r.includes("coordinador")) return "docente";
    if (r.includes("estudiante") || r.includes("alumno")) return "estudiante";
  }

  return "desconocido";
}

export function useRol(): {
  rol: RolUsuario;
  cargando: boolean;
  esAdministrador: boolean;
  esDocente: boolean;
  esEstudiante: boolean;
} {
  const auth = useAuth();
  const rol = obtenerRolDesdePerfil(auth.user?.profile);

  return {
    rol,
    cargando: auth.isLoading,
    esAdministrador: rol === "administrador",
    esDocente: rol === "docente",
    esEstudiante: rol === "estudiante",
  };
}

export function obtenerNombreUsuario(perfil: any): string {
  if (!perfil) return "Usuario";
  return perfil.name || perfil["given_name"] || perfil.email?.split("@")[0] || "Usuario";
}
