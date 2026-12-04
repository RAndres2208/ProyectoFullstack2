# WEB-002 y WEB-003 · Pruebas y cobertura de React

La suite de React alcanza **34,17 % de cobertura global de líneas** frente al mínimo del 30 %. La implementación se preparó en `feature/web-001-react-testing`, con base en el handoff `2b6b56a967885f3948c811c2943f917c7de1e0d2`.

## Herramientas

Node.js 24.21.0, npm 11.19.0, Vite 8.3.8, Vitest 4.1.12, `@vitest/coverage-v8` 4.1.12, jsdom 31.0.1 y React Testing Library 16.3.3. La suite heredada también se verificó con Karma 6.4.4, Jasmine 7.0.2 y Edge Headless 158.0.0.0.

## Reproducción

Desde la raíz del árbol de trabajo de testing:

```powershell
npm ci
npm test
npm run test:coverage
npm run test:karma
```

`npm run test:coverage` falla si la cobertura global de líneas baja del 30 %. Para reproducir la medición inicial con las siete suites heredadas y el mismo universo de código fuente:

```powershell
npm run test:coverage -- tests/01-05.spec.ts tests/06-10.spec.ts tests/api tests/react --coverage.thresholds.lines=0 --coverage.reportsDirectory=.tmp/coverage-baseline
```

## Resultados

| Métrica global | Inicial | Final |
| --- | ---: | ---: |
| Líneas | 3,85 % (83/2151) | 34,17 % (735/2151) |
| Sentencias | 3,52 % | 31,24 % |
| Funciones | 2,72 % | 32,56 % |
| Ramas | 2,81 % | 24,31 % |
| Pruebas aprobadas | 30 | 45 |
| Pruebas fallidas | 0 | 0 |

Karma aprobó sus 30 casos heredados en una ejecución independiente. Los 15 casos nuevos cubren formato, errores de la API, el modal y comportamientos de Historial, Quórum, Modo offline, Encuestas, Participantes y Reportes.

## Informes y alcance

- HTML en [coverage/index.html](../coverage/index.html).
- JSON detallado en `coverage/coverage-final.json` y resumen en `coverage/coverage-summary.json`.
- ZIP local en `.tmp/WEB-002-WEB-003-cobertura.zip`. Su SHA-256 es `40ac21bbd179d5ab868d1283db9f786d8ff7ded402613be47d4822b5cc1fce08`.

El informe contiene 70 archivos de producción. La cobertura incluye todo `src/**/*.{ts,tsx}`, con los archivos sin ejecutar en el denominador. El umbral académico se aplica a líneas. Las pruebas usan datos de demostración, autenticación simulada y HTTP bloqueado salvo las respuestas explícitamente simuladas en Vitest. La suite verifica comportamiento unitario en el DOM simulado y excluye del alcance la integración con servicios y la validación visual en navegador.
