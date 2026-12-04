import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Modal } from "../../src/components/ui/Ui";
import { obtenerProyectosApi } from "../../src/services/proyectosApi";
import { formatearFecha, normalizarTexto, porcentaje } from "../../src/utils/format";

describe("Formato de datos", () => {
  it("normaliza la búsqueda y redondea a un decimal", () => {
    expect(normalizarTexto("  ÁRBOL Ñandú  ")).toBe("arbol nandu");
    expect(porcentaje(2, 3)).toBe(66.7);
  });

  it("maneja un total negativo y una fecha inválida", () => {
    expect(porcentaje(2, -3)).toBe(0);
    expect(formatearFecha("fecha inválida")).toBe("Fecha no disponible");
  });

  it("muestra el año local de una fecha sin hora", () => {
    expect(formatearFecha("2026-01-01", { year: "numeric" })).toBe("2026");
  });
});

describe("API de proyectos", () => {
  it("convierte un fallo de transporte en un error de red", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Sin conexión"));
    await expect(obtenerProyectosApi("token-ficticio-red")).rejects.toMatchObject({ tipo: "red" });
  });
});

describe("Modal", () => {
  it("enfoca el cierre, responde a Escape y restaura el foco al desmontarse", () => {
    render(<button type="button">Abrir detalle</button>);
    const trigger = screen.getByRole("button", { name: "Abrir detalle" });
    trigger.focus();
    const close = vi.fn();
    const modal = render(
      <Modal abierto titulo="Detalle del registro" onCerrar={close}>Contenido</Modal>,
    );

    expect(screen.getByRole("dialog", { name: "Detalle del registro" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cerrar ventana" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(close).toHaveBeenCalledTimes(1);
    modal.unmount();
    expect(document.activeElement).toBe(trigger);
  });
});
