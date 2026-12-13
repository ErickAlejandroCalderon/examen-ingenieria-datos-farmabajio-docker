// Script para insertar 10,000 recetas de prueba
const sucursales = ["Aguascalientes", "Zacatecas", "Jalisco"];
const bulk = [];

for (let i = 1; i <= 10000; i++) {
  bulk.push({
    folio: `REC-${i}`,
    fecha: new Date(2026, 0, 1 + (i % 365)),
    sucursal: sucursales[i % 3],
    paciente: {
      pacienteId: `PAC-${i % 2000}`,
      nombre: `Paciente ${i % 2000}`
    },
    medico: { medicoId: `MED-${i % 50}`, nombre: `Dr. Médico ${i % 50}` },
    medicamentos: [{ nombre: "Ibuprofeno 400mg", dosis: "Cada 8 horas" }]
  });
}
db.recetas.insertMany(bulk);

// 1. Búsqueda ANTES del índice (toma captura de stage: "COLLSCAN" y totalDocsExamined: 10000)
db.recetas.find({ "paciente.pacienteId": "PAC-500" }).explain("executionStats");

// 2. Crear índice sobre el ID del paciente
db.recetas.createIndex({ "paciente.pacienteId": 1 });

// 3. Búsqueda DESPUÉS del índice (toma captura de stage: "IXSCAN" y totalDocsExamined: ~5)
db.recetas.find({ "paciente.pacienteId": "PAC-500" }).explain("executionStats");