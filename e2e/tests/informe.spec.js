// Informe de préstamos: lo arma un Web Worker, en otro hilo, y se descarga.

import { readFile } from "node:fs/promises";

import { expect, test } from "./fixtures.js";

test("el informe de préstamos se arma en un Web Worker y se descarga", async ({ page, entrar, evidencia }) => {
  await entrar("jorge");

  // Un préstamo ya devuelto, para que el informe tenga una fila.
  const [libro] = await (await page.request.get("/api/books?q=tunel")).json();
  const lectores = await (await page.request.get("/api/readers")).json();
  const pepito = lectores.find((lector) => lector.username === "pepito");
  const prestamo = await (await page.request.post("/api/loans", {
    data: { book_id: libro.id, reader_id: pepito.id },
  })).json();
  await page.request.post(`/api/loans/${prestamo.id}/return`);
  await page.reload();
  await expect(page.locator("#history-count")).toHaveText("(1)");

  const worker = page.waitForEvent("worker");
  const descarga = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar informe" }).click();

  expect((await worker).url()).toMatch(/\/static\/js\/report-worker\.js$/);
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toMatch(/^informe-prestamos-\d{4}-\d{2}-\d{2}\.csv$/);

  const filas = (await readFile(await archivo.path(), "utf8")).split("\r\n");
  expect(filas).toHaveLength(2);
  expect(filas[0]).toContain('"Libro";"ISBN";"Lector"');
  expect(filas[1]).toContain('"El túnel"');
  expect(filas[1]).toContain('"Pepito Pérez"');

  await expect(page.locator("#toast")).toHaveText(
    "Informe descargado: 1 préstamo, 0 con retraso, S/ 0.00 en multas.",
  );
  await evidencia("14-informe-web-worker");
});
