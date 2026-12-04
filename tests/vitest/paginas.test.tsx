import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { DemoRoleProvider } from "../../src/auth/demoRole";
import { VistaPreviaProvider } from "../../src/auth/vistaPrevia";
import { Historial } from "../../src/pages/historial/Historial";
import { ModoOffline } from "../../src/pages/offline/ModoOffline";
import { Quorum } from "../../src/pages/quorum/Quorum";
import { Encuestas } from "../../src/pages/encuestas/Encuestas";
import { Participantes } from "../../src/pages/participantes/Participantes";
import { Reportes } from "../../src/pages/reportes/Reportes";

function renderPage(page: ReactNode) {
  return render(
    <DemoRoleProvider>
      <VistaPreviaProvider>{page}</VistaPreviaProvider>
    </DemoRoleProvider>,
  );
}

describe("Historial", () => {
  it("busca sin distinguir acentos y abre el detalle del resultado", () => {
    renderPage(<Historial />);
    fireEvent.change(screen.getByRole("searchbox", { name: /buscar en el historial/i }), {
      target: { value: "habitos de reciclaje" },
    });

    expect(screen.getByText(/encuesta publicada/i)).toBeTruthy();
    expect(screen.getByText("1 registro visible")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ver detalle" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(within(screen.getByRole("dialog")).getByText(/publicación de demostración/i)).toBeTruthy();
  });

  it("muestra el rango inválido y permite volver a los resultados", () => {
    renderPage(<Historial />);
    fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("Hasta"), { target: { value: "2026-10-01" } });

    expect(screen.getByText(/no puede ser posterior/i)).toBeTruthy();
    expect(screen.getByText("0 registros visibles")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Limpiar filtros" })[0]);
    expect(screen.getByText("Asistencia registrada para SP-024")).toBeTruthy();
    expect(screen.queryByText("0 registros visibles")).toBeNull();
  });
});

describe("Quórum", () => {
  it("actualiza el resultado al cambiar el umbral y permite restablecerlo", () => {
    renderPage(<Quorum />);
    const slider = screen.getByRole<HTMLInputElement>("slider", { name: /porcentaje requerido/i });
    fireEvent.change(slider, { target: { value: "100" } });
    expect(screen.getByText(/todavía no alcanza el quórum/i)).toBeTruthy();

    fireEvent.change(slider, { target: { value: "1" } });
    expect(screen.getByText(/la actividad alcanza el quórum/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /restablecer a 80%/i }));
    expect(slider.value).toBe("80");
    expect(screen.getByText(/umbral restablecido/i)).toBeTruthy();
  });

  it("ofrece limpiar la búsqueda cuando no hay participantes", () => {
    renderPage(<Quorum />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "persona-inexistente" } });
    expect(screen.getByText("No hay registros con estos filtros")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Limpiar filtros" })[0]);
    expect(screen.getByRole("table")).toBeTruthy();
  });
});

describe("Modo offline", () => {
  it("conserva la encuesta pendiente al volver a abrir la página", () => {
    const first = renderPage(<ModoOffline />);
    expect(screen.getByText("5 pendientes")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Tipo de registro"), { target: { value: "encuesta" } });
    fireEvent.click(screen.getByRole("button", { name: /añadir prueba/i }));
    expect(screen.getByRole("status").textContent).toMatch(/guardado en este navegador/i);
    first.unmount();

    renderPage(<ModoOffline />);
    expect(screen.getByText("6 pendientes")).toBeTruthy();
    expect(screen.getByText("3 asistencias + 3 respuestas de encuesta")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sincronizar ahora" }));
    expect(screen.getByRole("status").textContent).toMatch(/permanecen pendientes/i);
    expect(screen.getByText("6 pendientes")).toBeTruthy();
  });

  it("informa un fallo al guardar y mantiene el total en pantalla", () => {
    renderPage(<ModoOffline />);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Almacenamiento lleno", "QuotaExceededError");
    });

    fireEvent.click(screen.getByRole("button", { name: /añadir prueba/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/no fue posible guardar/i);
    expect(screen.getByText("5 pendientes")).toBeTruthy();
  });
});

describe("Encuestas", () => {
  it("valida los campos requeridos y conserva un borrador válido", () => {
    const first = renderPage(<Encuestas />);
    fireEvent.click(screen.getByRole("button", { name: /crear encuesta/i }));
    const dialog = within(screen.getByRole("dialog"));
    const save = dialog.getByRole("button", { name: "Guardar encuesta local" });
    fireEvent.click(save);
    expect(dialog.getByText(/ingresa un título/i)).toBeTruthy();
    expect(dialog.getByText(/escribe una pregunta/i)).toBeTruthy();

    fireEvent.change(dialog.getByLabelText(/título/i), { target: { value: "Encuesta ficticia de convivencia" } });
    fireEvent.change(dialog.getByLabelText(/descripción/i), { target: { value: "Consulta ficticia para el equipo." } });
    fireEvent.change(dialog.getByLabelText(/proyecto/i), { target: { value: "conecta-barrio" } });
    fireEvent.change(dialog.getByLabelText(/fecha de cierre/i), { target: { value: "2099-12-31" } });
    fireEvent.change(dialog.getByLabelText(/texto de la pregunta/i), { target: { value: "¿Qué horario prefieres?" } });
    fireEvent.change(dialog.getByRole("textbox", { name: /opción 1 de la pregunta/i }), { target: { value: "Mañana" } });
    fireEvent.change(dialog.getByRole("textbox", { name: /opción 2 de la pregunta/i }), { target: { value: "Manana" } });
    fireEvent.click(save);
    expect(dialog.getByText(/no pueden repetirse/i)).toBeTruthy();

    fireEvent.change(dialog.getByRole("textbox", { name: /opción 2 de la pregunta/i }), { target: { value: "Tarde" } });
    fireEvent.click(save);
    expect(screen.queryByRole("dialog")).toBeNull();
    first.unmount();

    renderPage(<Encuestas />);
    const row = screen.getByRole("row", { name: /encuesta ficticia de convivencia/i });
    expect(within(row).getByText("Pendiente")).toBeTruthy();
  });

  it("guarda una respuesta local y evita responder por segunda vez", () => {
    renderPage(<Encuestas />);
    const row = screen.getByRole("row", { name: /evaluación del taller de alfabetización digital/i });
    fireEvent.click(within(row).getByRole("button", { name: "Responder" }));
    const dialog = within(screen.getByRole("dialog"));
    const save = dialog.getByRole("button", { name: "Guardar respuesta local" });
    fireEvent.click(save);
    expect(screen.getByRole("dialog")).toBeTruthy();

    fireEvent.click(dialog.getByRole("radio", { name: "Excelente" }));
    fireEvent.click(dialog.getByRole("checkbox", { name: "Trámites en línea" }));
    fireEvent.change(dialog.getByRole("textbox"), { target: { value: "Comentario ficticio" } });
    fireEvent.click(save);
    expect(screen.queryByRole("dialog")).toBeNull();

    const answered = within(row).getByRole<HTMLButtonElement>("button", { name: "Respondida" });
    expect(answered.disabled).toBe(true);
  });
});

describe("Participantes", () => {
  it("valida el alta y permite buscar el participante guardado", () => {
    renderPage(<Participantes />);
    fireEvent.click(screen.getByRole("button", { name: /agregar participante/i }));
    const dialog = within(screen.getByRole("dialog"));
    const save = dialog.getByRole("button", { name: "Agregar participante" });
    fireEvent.click(save);
    expect(dialog.getByLabelText(/nombre completo/i).getAttribute("aria-invalid")).toBe("true");
    expect(dialog.getByLabelText(/correo electrónico/i).getAttribute("aria-invalid")).toBe("true");

    fireEvent.change(dialog.getByLabelText(/nombre completo/i), { target: { value: "Ángela Persona Ficticia" } });
    fireEvent.change(dialog.getByLabelText(/correo electrónico/i), { target: { value: "angela@example.test" } });
    fireEvent.change(dialog.getByLabelText(/proyecto/i), { target: { value: "conecta-barrio" } });
    fireEvent.click(save);
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "angela persona ficticia" } });
    const row = screen.getByRole("row", { name: /ángela persona ficticia/i });
    expect(within(row).getByText("angela@example.test")).toBeTruthy();
  });
});

describe("Reportes", () => {
  it("oculta el reporte ante un rango inválido y restaura los datos al limpiar", () => {
    renderPage(<Reportes />);
    expect(screen.getByRole("region", { name: /asistencia por mes/i })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("Hasta"), { target: { value: "2026-01-01" } });
    expect(screen.getByText("Sin datos para el período seleccionado")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/no puede ser posterior/i);
    const filters = within(screen.getByRole("region", { name: /filtros/i }));
    fireEvent.click(filters.getByRole("button", { name: /restablecer filtros/i }));
    expect(screen.getByRole("region", { name: /asistencia por mes/i })).toBeTruthy();
  });
});
