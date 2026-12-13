const sucursales = ["Aguascalientes", "Zacatecas", "Jalisco"];
for (let b = 0; b < 10; b++) {
  const lote = [];
  for (let i = 1; i <= 5000; i++) {
    const num = b * 5000 + i;
    lote.push({
      folio: `VTA-${num}`,
      sucursal: sucursales[num % 3],
      fecha: new Date(2026, num % 12, 1 + (num % 28)),
      cliente: `Cliente-${num % 1000}`,
      total: Number((Math.random() * 1500 + 50).toFixed(2))
    });
  }
  db.ventas.insertMany(lote);
}