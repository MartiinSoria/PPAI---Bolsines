require('dotenv').config();
const db = require('./persistence/database');

const ESTADOS_DOCUMENTACION = ['Registrada', 'En remito', 'Bolsin Saliente', 'Bolsin enviado', 'Recibida y Rechazada',
  'Para redirigir', 'Recibida y aceptada', 'No recibida', 'De baja'];
const ESTADOS_REMITO = ['Bolsin enviado', 'Recibido y Aceptado', 'Recibido y Aceptado Parcial'];

async function seed() {
  await db.sequelize.sync();
  const exists = await db.ComisionMedica.count();
  if (exists) { console.log('SQLite ya contiene datos; no se modificó.'); return; }
  await db.sequelize.transaction(async (t) => {
    const cordoba = await db.ComisionMedica.create({ codigo: 'CM-CBA', nombre: 'Comisión Médica Córdoba', direccion: 'Córdoba Capital', email: 'cm.cordoba.demo@gmail.com', telefono: '351-555-0101' }, { transaction: t });
    const rosario = await db.ComisionMedica.create({ codigo: 'CM-ROS', nombre: 'Comisión Médica Rosario', direccion: 'Rosario, Santa Fe', email: 'cm.rosario.demo@gmail.com', telefono: '341-555-0102' }, { transaction: t });
    const mendoza = await db.ComisionMedica.create({ codigo: 'CM-MDZ', nombre: 'Comisión Médica Mendoza', direccion: 'Mendoza Capital', email: 'cm.mendoza.demo@gmail.com', telefono: '261-555-0103' }, { transaction: t });
    const central = await db.ComisionMedica.create({ codigo: 'CMC-CABA', nombre: 'Comisión Médica Central', direccion: 'CABA', email: 'cm.central.demo@gmail.com', telefono: '11-5555-0104', esCentral: true }, { transaction: t });
    const empleada = await db.EmpleadoModel.create({ nombre: 'Lucía', apellido: 'Fernández', email: 'lucia.fernandez.demo@gmail.com', comisionMedicaCodigo: cordoba.codigo }, { transaction: t });
    const empleadaCentral = await db.EmpleadoModel.create({ nombre: 'Mateo', apellido: 'González', email: 'mateo.gonzalez.demo@gmail.com', comisionMedicaCodigo: central.codigo }, { transaction: t });
    const estados = {};
    for (const nombre of ESTADOS_DOCUMENTACION) estados[`Documentacion:${nombre}`] = await db.EstadoModel.create({ ambito: 'Documentacion', nombre }, { transaction: t });
    for (const nombre of ESTADOS_REMITO) estados[`Remito:${nombre}`] = await db.EstadoModel.create({ ambito: 'Remito', nombre }, { transaction: t });
    estados['Bolsin:Bolsin enviado'] = await db.EstadoModel.create({ ambito: 'Bolsin', nombre: 'Bolsin enviado' }, { transaction: t });
    estados['Bolsin:Recibido en CM destino'] = await db.EstadoModel.create({ ambito: 'Bolsin', nombre: 'Recibido en CM destino' }, { transaction: t });
    const tipos = [];
    for (const nombre of ['Expediente', 'Dictamen', 'Estudio médico', 'Carta documento']) tipos.push(await db.TipoDocumentacionModel.create({ nombre }, { transaction: t }));

    async function crearBolsin({ precinto, origen, destino = cordoba, base }) {
      const bolsa = await db.BolsinModel.create({ fecha: '2026-11-10', numeroBolsin: `B-${String(280001 + base).padStart(6, '0')}`, numeroPrecinto: precinto, peso: 850 + base * 7,
        comisionOrigenCodigo: origen.codigo, comisionDestinoCodigo: destino.codigo, estadoActualId: estados['Bolsin:Bolsin enviado'].id }, { transaction: t });
      await db.CambioEstadoBolsinModel.create({ bolsinId: bolsa.id, estadoId: estados['Bolsin:Bolsin enviado'].id,
        responsableId: origen === rosario ? empleadaCentral.id : empleada.id, fechaHoraInicio: new Date('2026-11-10T08:00:00Z') }, { transaction: t });
      for (let r = 0; r < 1 + (base % 2); r++) {
        const remito = await db.RemitoModel.create({ numero: `R-${String(22000 + base * 10 + r).padStart(6, '0')}`,
          fecha: '2026-11-10', estadoId: estados['Remito:Bolsin enviado'].id, bolsinId: bolsa.id }, { transaction: t });
        for (let d = 0; d < 2; d++) {
          const n = base * 10 + r * 2 + d;
          const doc = await db.DocumentacionModel.create({ numero: `D-${String(600000 + n).padStart(7, '0')}`,
            asunto: ['Solicitud de revisión médica', 'Dictamen de evaluación', 'Estudios complementarios', 'Documentación administrativa'][n % 4],
            fechaPase: '2026-11-08', tipoDocumentacionId: tipos[n % tipos.length].id, comisionOrigenCodigo: origen.codigo,
            estadoActualId: estados['Documentacion:Bolsin enviado'].id, responsableId: null }, { transaction: t });
          await db.DetalleRemitoModel.create({ remitoId: remito.id, documentacionId: doc.id }, { transaction: t });
          await db.CambioEstadoDocumentacionModel.create({ documentacionId: doc.id, estadoId: doc.estadoActualId,
            responsableId: origen === rosario ? empleadaCentral.id : empleada.id,
            fechaHoraInicio: new Date('2026-11-10T08:15:00Z') }, { transaction: t });
        }
      }
    }
    await crearBolsin({ precinto: 'P-080080', origen: rosario, base: 8 });
    await crearBolsin({ precinto: 'P-080081', origen: mendoza, base: 9 });
    await crearBolsin({ precinto: 'P-080082', origen: rosario, base: 10 });
    await crearBolsin({ precinto: 'P-080083', origen: mendoza, base: 11 });
    await crearBolsin({ precinto: 'P-080084', origen: rosario, base: 12 });
    await crearBolsin({ precinto: 'P-080085', origen: mendoza, base: 13 });
    await crearBolsin({ precinto: 'P-080086', origen: rosario, destino: central, base: 14 });
    await crearBolsin({ precinto: 'P-080087', origen: mendoza, destino: central, base: 15 });
    // This employee is selectable in the local demo UI for the CMC-only redirect scenario.
    void empleadaCentral;
  });
  console.log('Datos de demostración creados (no son datos reales).');
}

seed().then(() => db.sequelize.close()).catch((error) => { console.error(error); process.exit(1); });
