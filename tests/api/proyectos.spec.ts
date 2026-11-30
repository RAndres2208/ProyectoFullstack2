import {
  ErrorProyectos,
  normalizarUrlBase,
  obtenerProyectosApi
} from '../../src/services/proyectosApi';

describe('API01 - proyectos respuesta 200', () => {
  let originalFetch: any;

  beforeEach(() => {
    originalFetch = (globalThis as any).fetch;
  });

  afterEach(() => {
    if (originalFetch) {
      (globalThis as any).fetch = originalFetch;
    } else {
      delete (globalThis as any).fetch;
    }
  });

  it('obtiene proyectos con mock fetch 200', async () => {
    const mockResp = {
      ok: true,
      status: 200,
      json: () => Promise.resolve({
        success: true,
        data: [{
          id: 7,
          nombre: 'Demo',
          descripcion: 'Descripcion de prueba',
          estado: 'ACTIVO',
          participantes: 4
        }],
        message: null,
        timestamp: '2026-11-29T21:00:00.000Z'
      })
    };
    spyOn(globalThis, 'fetch').and.returnValue(Promise.resolve(mockResp as any));
    const res = await obtenerProyectosApi('token-test-123');
    expect((globalThis.fetch as any)).toHaveBeenCalled();
    expect(Array.isArray(res)).toBe(true);
    expect(res.length).toBe(1);
    expect(res[0].id).toBe(7);
  });
});

describe('API02 - proyectos error 401', () => {
  let originalFetch: any;

  beforeEach(() => {
    originalFetch = (globalThis as any).fetch;
  });

  afterEach(() => {
    if (originalFetch) {
      (globalThis as any).fetch = originalFetch;
    } else {
      delete (globalThis as any).fetch;
    }
  });

  it('lanza ErrorProyectos tipo sesion', async () => {
    const mockResp = { ok: false, status: 401, json: () => Promise.resolve({}) };
    spyOn(globalThis, 'fetch').and.returnValue(Promise.resolve(mockResp as any));
    try {
      await obtenerProyectosApi('token-test-123');
      fail('deberia lanzar error');
    } catch (e: any) {
      expect(e instanceof ErrorProyectos).toBe(true);
      expect(e.tipo).toBe('sesion');
    }
  });
});

describe('API03 - proyectos error 403', () => {
  let originalFetch: any;

  beforeEach(() => {
    originalFetch = (globalThis as any).fetch;
  });

  afterEach(() => {
    if (originalFetch) {
      (globalThis as any).fetch = originalFetch;
    } else {
      delete (globalThis as any).fetch;
    }
  });

  it('lanza ErrorProyectos tipo permisos', async () => {
    const mockResp = { ok: false, status: 403, json: () => Promise.resolve({}) };
    spyOn(globalThis, 'fetch').and.returnValue(Promise.resolve(mockResp as any));
    try {
      await obtenerProyectosApi('token-test-123');
      fail('deberia lanzar error');
    } catch (e: any) {
      expect(e instanceof ErrorProyectos).toBe(true);
      expect(e.tipo).toBe('permisos');
    }
  });
});

describe('API04 - proyectos error 500', () => {
  let originalFetch: any;

  beforeEach(() => {
    originalFetch = (globalThis as any).fetch;
  });

  afterEach(() => {
    if (originalFetch) {
      (globalThis as any).fetch = originalFetch;
    } else {
      delete (globalThis as any).fetch;
    }
  });

  it('lanza ErrorProyectos tipo servidor', async () => {
    const mockResp = { ok: false, status: 500, json: () => Promise.resolve({}) };
    spyOn(globalThis, 'fetch').and.returnValue(Promise.resolve(mockResp as any));
    try {
      await obtenerProyectosApi('token-test-123');
      fail('deberia lanzar error');
    } catch (e: any) {
      expect(e instanceof ErrorProyectos).toBe(true);
      expect(e.tipo).toBe('servidor');
    }
  });
});

function fixtureBackend(proyectos: any[], overrides: Record<string, unknown> = {}) {
  return {
    success: true,
    data: proyectos,
    message: null,
    timestamp: '2026-11-29T21:05:00.000Z',
    ...overrides
  };
}

function proyectoBackend(id: number, participantes?: unknown) {
  const proyecto: Record<string, unknown> = {
    id,
    nombre: `Proyecto ${id}`,
    descripcion: 'Descripcion del proyecto',
    estado: 'ACTIVO'
  };

  if (participantes !== undefined) {
    proyecto.participantes = participantes;
  }

  return proyecto;
}

function respuestaMock(cuerpo: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(cuerpo)
  };
}

async function capturarError(promesa: Promise<unknown>): Promise<ErrorProyectos> {
  try {
    await promesa;
  } catch (error) {
    if (error instanceof ErrorProyectos) {
      return error;
    }
    throw error;
  }

  throw new Error('La solicitud deberia haber lanzado ErrorProyectos');
}

describe('API05 - contrato participantes del backend', () => {
  it('acepta participantes 0 con la respuesta real del backend', async () => {
    spyOn(globalThis, 'fetch').and.returnValue(
      Promise.resolve(respuestaMock(fixtureBackend([proyectoBackend(1, 0)])) as any)
    );

    const res = await obtenerProyectosApi('token-contrato-cero');

    expect(res.length).toBe(1);
    expect(res[0]).toEqual({
      id: 1,
      nombre: 'Proyecto 1',
      estado: 'ACTIVO',
      participantes: 0
    });
  });

  it('acepta participantes mayor que cero con la respuesta real del backend', async () => {
    const fetchSpy = spyOn(globalThis, 'fetch').and.returnValue(
      Promise.resolve(respuestaMock(fixtureBackend([proyectoBackend(2, 9)])) as any)
    );

    const res = await obtenerProyectosApi('token-contrato-nueve');

    expect(res[0].participantes).toBe(9);
    expect(fetchSpy).toHaveBeenCalled();
    const [url, init] = fetchSpy.calls.mostRecent().args as [string, RequestInit];
    expect(url).toBe('https://syncpass.test.invalid/api/proyectos');
    expect((init.headers as Record<string, string>).Authorization)
      .toBe('Bearer token-contrato-nueve');
  });

  it('rechaza una respuesta sin participantes', async () => {
    spyOn(globalThis, 'fetch').and.returnValue(
      Promise.resolve(respuestaMock(fixtureBackend([proyectoBackend(3)])) as any)
    );

    const error = await capturarError(
      obtenerProyectosApi('token-sin-participantes')
    );

    expect(error.tipo).toBe('respuesta');
  });

  it('rechaza participantes negativo', async () => {
    spyOn(globalThis, 'fetch').and.returnValue(
      Promise.resolve(respuestaMock(fixtureBackend([proyectoBackend(3, -1)])) as any)
    );

    const error = await capturarError(
      obtenerProyectosApi('token-participantes-negativo')
    );

    expect(error.tipo).toBe('respuesta');
  });

  it('rechaza participantes no numerico', async () => {
    spyOn(globalThis, 'fetch').and.returnValue(
      Promise.resolve(respuestaMock(fixtureBackend([proyectoBackend(3, '4')])) as any)
    );

    const error = await capturarError(
      obtenerProyectosApi('token-participantes-texto')
    );

    expect(error.tipo).toBe('respuesta');
  });
});

describe('API06 - desempaquetado success/data', () => {
  it('rechaza success distinto de true', async () => {
    spyOn(globalThis, 'fetch').and.returnValue(
      Promise.resolve(respuestaMock(
        fixtureBackend([proyectoBackend(4, 1)], { success: false })
      ) as any)
    );

    const error = await capturarError(
      obtenerProyectosApi('token-success-falso')
    );

    expect(error.tipo).toBe('respuesta');
  });

  it('rechaza data que no es arreglo', async () => {
    spyOn(globalThis, 'fetch').and.returnValue(
      Promise.resolve(respuestaMock(
        fixtureBackend([], { data: { id: 4 } })
      ) as any)
    );

    const error = await capturarError(
      obtenerProyectosApi('token-data-no-arreglo')
    );

    expect(error.tipo).toBe('respuesta');
  });
});

describe('API07 - deduplicacion existente', () => {
  it('deduplica proyectos repetidos por id conservando el primero', async () => {
    spyOn(globalThis, 'fetch').and.returnValue(
      Promise.resolve(respuestaMock(
        fixtureBackend([
          proyectoBackend(5, 2),
          proyectoBackend(5, 8)
        ])
      ) as any)
    );

    const res = await obtenerProyectosApi('token-dedup-id');

    expect(res.length).toBe(1);
    expect(res[0].participantes).toBe(2);
  });

  it('deduplica solicitudes simultaneas equivalentes', async () => {
    let resolver!: (valor: unknown) => void;
    const promesaFetch = new Promise<unknown>(resolve => {
      resolver = resolve;
    });
    const fetchSpy = spyOn(globalThis, 'fetch').and.returnValue(
      promesaFetch as any
    );

    const primera = obtenerProyectosApi('token-dedup-request');
    const segunda = obtenerProyectosApi('token-dedup-request');

    expect(fetchSpy).toHaveBeenCalledTimes(1);

    resolver(respuestaMock(fixtureBackend([proyectoBackend(6, 5)])));

    const [primeraRes, segundaRes] = await Promise.all([primera, segunda]);

    expect(primeraRes).toEqual(segundaRes);
    expect(primeraRes[0].participantes).toBe(5);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

describe('API08 - normalizacion de VITE_API_URL', () => {
  it('conserva una base sin barra final', () => {
    expect(normalizarUrlBase('https://syncpass.test')).toBe('https://syncpass.test');
  });

  it('elimina una barra final', () => {
    expect(normalizarUrlBase('https://syncpass.test/')).toBe('https://syncpass.test');
  });

  it('elimina barras finales multiples', () => {
    expect(normalizarUrlBase('https://syncpass.test///')).toBe('https://syncpass.test');
  });
});
