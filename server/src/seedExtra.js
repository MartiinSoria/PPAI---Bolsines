require('dotenv').config();
const db = require('./persistence/database');

async function seedExtra() {
  await db.sequelize.sync();
  const commissions = await db.ComisionMedica.findAll();
  const byCode = Object.fromEntries(commissions.map((cm) => [cm.codigo, cm]));
  const cordoba = byCode['CM-CBA'];
  const rosario = byCode['CM-ROS'];
  const mendoza = byCode['CM-MDZ'];
  const central = byCode['CMC-CABA'];
  if (![cordoba, rosario, mendoza, central].every(Boolean)) {
    throw new Error('Faltan comisiones de demostración. Ejecutá primero npm.cmd --prefix server run db:seed.');
  }

  const states = {};
  for (const [scope, name] of [
    ['Bolsin', 'Bolsin enviado'], ['Documentacion', 'Bolsin enviado'], ['Remito', 'Bolsin enviado']
  ]) {
    const row = await db.EstadoModel.findOne({ where: { ambito: scope, nombre: name } });
    if (!row) throw new Error(`Falta configurar el estado ${scope}: ${name}`);
    states[`${scope}:${name}`] = row;
  }
  const types = await db.TipoDocumentoModel.findAll({ order: [['id', 'ASC']] });
  const employees = await db.EmpleadoModel.findAll({ order: [['id', 'ASC']] });
  const employeeCba = employees.find((e) => e.comisionMedicaCodigo === cordoba.codigo);
  const employeeCmc = employees.find((e) => e.comisionMedicaCodigo === central.codigo);
  if (!types.length || !employeeCba || !employeeCmc) throw new Error('Faltan tipos de documento o empleados de demostración.');

  const assuntos = ['Solicitud de revisión médica', 'Dictamen de evaluación', 'Estudios complementarios', 'Documentación administrativa'];
  const planned = Array.from({ length: 20 }, (_, index) => {
    const base = 16 + index;
    return { index, base, destino: index < 14 ? cordoba : central,
      origen: index % 2 === 0 ? rosario : mendoza,
      precinto: `P-${String(80072 + base).padStart(6, '0')}` };
  });
  let created = 0;
  let skipped = 0;
  let corrected = 0;
  await db.sequelize.transaction(async (transaction) => {
    for (const item of planned) {
      const existing = await db.BolsinModel.findOne({ where: { numeroPrecinto: item.precinto }, transaction });
      if (existing) { skipped++; continue; }
      const sameBag = await db.BolsinModel.findOne({ where: { numeroBolsin: `B-${String(280001 + item.base).padStart(6, '0')}` }, transaction });
      if (sameBag) {
        await sameBag.update({ numeroPrecinto: item.precinto }, { transaction });
        corrected++;
        continue;
      }

      const bolsa = await db.BolsinModel.create({ fecha: '2026-11-12',
        numeroBolsin: `B-${String(280001 + item.base).padStart(6, '0')}`,
        numeroPrecinto: item.precinto, peso: 850 + item.base * 7,
        comisionOrigenCodigo: item.origen.codigo, comisionDestinoCodigo: item.destino.codigo,
        estadoActualId: states['Bolsin:Bolsin enviado'].id }, { transaction });
      const responsableOrigen = item.origen.codigo === rosario.codigo ? employeeCmc : employeeCba;
      await db.CambioEstadoBolsinModel.create({ bolsinId: bolsa.id,
        estadoId: states['Bolsin:Bolsin enviado'].id, responsableId: responsableOrigen.id,
        fechaHoraInicio: new Date('2026-11-12T08:00:00') }, { transaction });

      const remitoCount = 1 + (item.base % 2);
      for (let r = 0; r < remitoCount; r++) {
        const remito = await db.RemitoModel.create({ numero: `R-${String(22000 + item.base * 10 + r).padStart(6, '0')}`,
          fecha: '2026-11-12', estadoId: states['Remito:Bolsin enviado'].id,
          bolsinId: bolsa.id }, { transaction });
        for (let d = 0; d < 2; d++) {
          const docNumber = item.base * 10 + r * 2 + d;
          const doc = await db.DocumentacionModel.create({
            numero: `D-${String(600000 + docNumber).padStart(7, '0')}`,
            asunto: assuntos[docNumber % assuntos.length], fechaPase: '2026-11-11',
            tipoDocumentacionId: types[docNumber % types.length].id,
            comisionOrigenCodigo: item.origen.codigo,
            estadoActualId: states['Documentacion:Bolsin enviado'].id
          }, { transaction });
          await db.DetalleRemitoModel.create({ remitoId: remito.id, documentacionId: doc.id }, { transaction });
          await db.CambioEstadoDocumentacionModel.create({ documentacionId: doc.id,
            estadoId: states['Documentacion:Bolsin enviado'].id, responsableId: responsableOrigen.id,
            fechaHoraInicio: new Date('2026-11-12T08:15:00') }, { transaction });
        }
      }
      created++;
    }
  });
  console.log(`Datos ficticios: ${created} bolsines agregados (14 para Córdoba y 6 para CMC), ${corrected} precintos corregidos y ${skipped} ya existentes omitidos.`);
}

seedExtra().then(() => db.sequelize.close()).catch(async (error) => {
  console.error(error);
  await db.sequelize.close();
  process.exit(1);
});
