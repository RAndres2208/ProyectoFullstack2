import { useAuth } from "react-oidc-context";

/**
 * Punto único de lectura del access_token de Cognito para los clientes HTTP.
 *
 * No modifica el flujo OIDC: solo expone el token ya presente en la sesión
 * activa de react-oidc-context. El token nunca se registra ni se persiste
 * fuera de la sesión del proveedor.
 */
export function useAccessToken(): string | undefined {
  const auth = useAuth();

  return auth.user?.access_token;
}
