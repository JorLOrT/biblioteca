// WEB WORKER: EL INFORME DE PRÉSTAMOS
//
// Este archivo no corre en la página: corre en un hilo aparte que el navegador
// crea con `new Worker(...)`. Mientras arma el informe, la página sigue
// respondiendo a clics y a teclas, porque su hilo no está ocupado.
//
// Un worker no ve el DOM ni las variables de la página. Solo se comunican por
// mensajes: la página le manda los préstamos y los nombres de las columnas con
// `postMessage`, y él responde con el CSV y un resumen.

// Excel en español separa las columnas con punto y coma.
const SEPARATOR = ";";
// Marca de orden de bytes: sin ella, Excel lee mal las tildes de un CSV en UTF-8.
const BOM = "﻿";

/** Un valor listo para el CSV: entre comillas, con las comillas internas dobladas. */
function cell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

self.addEventListener("message", (event) => {
  const { loans, columns } = event.data;

  const rows = loans.map((loan) => [
    loan.book_title,
    loan.book_isbn,
    loan.borrower,
    loan.reader_card,
    loan.loan_date,
    loan.due_date,
    loan.return_date,
    loan.days_late,
    Number(loan.fine).toFixed(2),
  ]);
  const lines = [columns, ...rows].map((row) => row.map(cell).join(SEPARATOR));

  const summary = {
    loans: loans.length,
    returned: loans.filter((loan) => !loan.is_active).length,
    late: loans.filter((loan) => loan.days_late > 0).length,
    fines: loans.reduce((total, loan) => total + Number(loan.fine), 0),
  };

  self.postMessage({ csv: BOM + lines.join("\r\n"), summary });
});
