import { useCallback, useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import { PageLayout } from "../../components/page-layout/PageLayout";
import { ErrorEstudiantes } from "../../services/estudiantesApi";
import { aprobarSolicitudApi, listarSolicitudesApi, rechazarSolicitudApi, type SolicitudModificacionApi } from "../../services/academicoApi";

function msg(e: unknown) { return e instanceof ErrorEstudiantes ? e.message : e instanceof Error ? e.message : "Error inesperado."; }

export function SolicitudesCalificacionesAdmin() {
  const auth = useAuth();
  const token = auth.user?.access_token;
  const [items, setItems] = useState<SolicitudModificacionApi[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [motivo, setMotivo] = useState<Record<number, string>>({});

  const cargar = useCallback(async (signal?: AbortSignal) => {
    if (!token) { setError("No hay sesión autenticada."); return; }
    setLoading(true); setError(null);
    try { setItems(await listarSolicitudesApi(token, signal)); }
    catch (e) { if (e instanceof ErrorEstudiantes && e.tipo === "cancelado") return; setError(msg(e)); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { const c = new AbortController(); void cargar(c.signal); return () => c.abort(); }, [cargar]);

  async function resolver(id: number, accion: "aprobar" | "rechazar") {
    if (!token || busy) return;
    setBusy(true); setError(null); setOk(null);
    try {
      const payload = { motivoResolucion: motivo[id]?.trim() || undefined };
      if (accion === "aprobar") await aprobarSolicitudApi(token, id, payload);
      else await rechazarSolicitudApi(token, id, payload);
      setOk(`Solicitud ${accion === "aprobar" ? "aprobada" : "rechazada"} correctamente.`);
      await cargar();
    } catch (e) { setError(msg(e)); } finally { setBusy(false); }
  }

  return (
    <PageLayout titulo="Solicitudes de modificación de calificaciones" descripcion="Revisa, autoriza o rechaza solicitudes excepcionales de cambio de notas." volverA="/dashboard" rol="◈ Administrador" demo="DUOC UC">
      <button type="button" onClick={() => void cargar()} disabled={loading} style={{ marginBottom: "1rem", padding: "0.6rem 1rem", border: "1px solid #ddd", background: "#fff", borderRadius: "0.5rem" }}>{loading ? "Cargando..." : "Actualizar"}</button>
      {error && <div role="alert" style={{ marginBottom: "1rem", padding: "0.75rem", background: "#fff5f5", border: "1px solid #f5c2c7", color: "#842029", borderRadius: "0.5rem" }}>{error}</div>}
      {ok && <div role="status" style={{ marginBottom: "1rem", padding: "0.75rem", background: "#e8f5e9", border: "1px solid #badbcc", color: "#0f5132", borderRadius: "0.5rem" }}>{ok}</div>}
      <div style={{ display: "grid", gap: "1rem" }}>
        {loading ? <div>Cargando...</div> : items.length === 0 ? <div style={{ color: "#666" }}>No hay solicitudes.</div> : items.map((s) => (
          <div key={s.id} style={{ background: "#fff", borderRadius: "0.75rem", padding: "1rem", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
              <div>
                <strong>{s.asignaturaNombre ?? "Asignatura"}</strong> · {s.cursoNombre ?? "Curso"}<br />
                Estudiante: {s.estudianteNombre ?? s.estudianteId} · Evaluación: {s.evaluacion ?? "—"}<br />
                Nota anterior: <strong>{s.valorAnterior}</strong> → solicitada: <strong>{s.valorNuevoSolicitado}</strong><br />
                Motivo docente: {s.motivo}<br />
                Estado: <strong>{s.estado}</strong>
              </div>
              {s.estado === "PENDIENTE" && (
                <div style={{ minWidth: 260, display: "grid", gap: "0.5rem" }}>
                  <input placeholder="Motivo resolución (opcional)" value={motivo[s.id] ?? ""} onChange={(e) => setMotivo({ ...motivo, [s.id]: e.target.value })} style={{ padding: "0.5rem", border: "1px solid #ddd", borderRadius: "0.5rem" }} />
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button type="button" disabled={busy} onClick={() => void resolver(s.id, "aprobar")} style={{ padding: "0.5rem 0.75rem", background: "#2e7d32", color: "#fff", border: "none", borderRadius: "0.5rem" }}>Autorizar</button>
                    <button type="button" disabled={busy} onClick={() => void resolver(s.id, "rechazar")} style={{ padding: "0.5rem 0.75rem", background: "#842029", color: "#fff", border: "none", borderRadius: "0.5rem" }}>Rechazar</button>
                  </div>
                </div>
              )}
            </div>
            {s.estado !== "PENDIENTE" && <div style={{ marginTop: "0.5rem", color: "#666", fontSize: "0.9rem" }}>Resuelta por: {s.adminResolutorNombre ?? s.adminResolutorId ?? "—"} · {s.motivoResolucion || "Sin motivo de resolución"}</div>}
          </div>
        ))}
      </div>
    </PageLayout>
  );
}
