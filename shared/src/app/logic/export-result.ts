// La consulta y el formato de destino pueden imponer topes diferentes.
export function exportResult(count: number, matching: number, exact = true): string {
  if (count < matching) {
    return exact
      ? `Exportación parcial. Se generaron ${count} de ${matching} filas.`
      : `Exportación parcial. Se generaron ${count} filas y quedan más resultados.`;
  }
  return `Se generaron ${count} filas.`;
}
