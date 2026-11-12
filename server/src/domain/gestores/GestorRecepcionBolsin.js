const { Op } = require('sequelize');
const db = require('../../persistence/database');
const { Sesion, Empleado, ComisionMedica, Estado, Bolsin, Remito, detalleRemito, documentacion, TipoDocumento, TipoDocumentacion,
  CambioEstadoDocumentacion, CambioEstadoBolsin } = require('../entidades/Entidades');
const { estadoPorNombre } = require('../estados/EstadosDocumentacion');

const estadosId = async (ambito, nombre, transaction) => {
  const estado = await db.EstadoModel.findOne({ where: { ambito, nombre }, transaction });
  if (!estado) throw new Error(`Falta configurar el estado "${nombre}" (${ambito})`);
  return estado;
};

class GestorRecepcionBolsin {
  constructor({ notificador }) { this.notificador = notificador; }

  async obtenerContexto(empleadoId = Number(process.env.DEMO_EMPLOYEE_ID || 1)) {
    const registro = await db.EmpleadoModel.findByPk(Number(empleadoId), { include: db.ComisionMedica });
    if (!registro) throw new Error('No hay una sesión de demostración inicializada');
    const logueado = new Empleado(registro.get({ plain: true }));
    const Actual = new Sesion(logueado);
    return { Actual, logueado: Actual.getUsuario(), comision: new ComisionMedica(registro.ComisionMedica.get({ plain: true })) };
  }
  async obtenerEmpleadosDemo() {
    const empleados = await db.EmpleadoModel.findAll({ include: db.ComisionMedica, order: [['id', 'ASC']] });
    return empleados.map((e) => ({ id: e.id, nombre: [e.nombre, e.apellido].filter(Boolean).join(' '), comision: e.ComisionMedica.nombre }));
  }
  async obtenerComisionesOrigen(empleadoId) {
    const { comision } = await this.obtenerContexto(empleadoId);
    const enviado = await estadosId('Bolsin', 'Bolsin enviado');
    const rows = await db.BolsinModel.findAll({ where: { comisionDestinoCodigo: comision.codigo, estadoActualId: enviado.id },
      include: [{ model: db.ComisionMedica, as: 'ComisionMedicaOrigen' }] });
    return [...new Map(rows.map((b) => [b.ComisionMedicaOrigen.codigo, { codigo: b.ComisionMedicaOrigen.codigo, nombre: b.ComisionMedicaOrigen.nombre }])).values()];
  }

  async obtenerBolsines({ precinto = '', origen = '', empleadoId } = {}) {
    const { comision } = await this.obtenerContexto(empleadoId);
    const enviado = await estadosId('Bolsin', 'Bolsin enviado');
    const where = { comisionDestinoCodigo: comision.codigo, estadoActualId: enviado.id };
    if (precinto) where.numeroPrecinto = { [Op.like]: `%${precinto.replace(/\D/g, '')}%` };
    if (origen) where.comisionOrigenCodigo = origen;
    const filas = await db.BolsinModel.findAll({ where, include: [
      { model: db.ComisionMedica, as: 'ComisionMedicaOrigen' },
      { model: db.EstadoModel, as: 'EstadoActual' }
    ], order: [['numeroPrecinto', 'ASC']] });
    if (!filas.length && precinto) return { bolsines: [], alternativa: 'A1' };
    if (!filas.length && origen) return { bolsines: [], alternativa: 'A2' };
    if (!filas.length) return { bolsines: [], alternativa: 'sinDisponibles' };
    return { bolsines: filas.map((b) => ({ id: b.id, numeroBolsin: b.numeroBolsin, numeroPrecinto: b.numeroPrecinto, fecha: b.fecha,
      peso: b.peso, comisionOrigen: { codigo: b.ComisionMedicaOrigen.codigo, nombre: b.ComisionMedicaOrigen.nombre } })) };
  }

  async obtenerDetalle(bolsinId, empleadoId) {
    const { comision } = await this.obtenerContexto(empleadoId);
    const enviado = await estadosId('Bolsin', 'Bolsin enviado');
    const b = await db.BolsinModel.findOne({ where: { id: bolsinId, comisionDestinoCodigo: comision.codigo, estadoActualId: enviado.id },
      include: [{ model: db.ComisionMedica, as: 'ComisionMedicaOrigen' }, { model: db.EstadoModel, as: 'EstadoActual' }, { model: db.RemitoModel, include: [
        { model: db.EstadoModel, as: 'Estado' }, { model: db.DetalleRemitoModel, as: 'Detalles', include: [
          { model: db.DocumentacionModel, as: 'Documentacion', include: [{ model: db.TipoDocumentoModel, as: 'TipoDocumento' }, { model: db.EstadoModel, as: 'EstadoActual' }] }
        ] }
      ] }] });
    if (!b) { const e = new Error('El bolsín ya no está disponible para esta comisión.'); e.status = 404; throw e; }
    const actual = new Bolsin({ ...b.get({ plain: true }), actual: { Estado: new Estado(b.EstadoActual.get({ plain: true })) } });
    return { id: actual.id, numeroBolsin: actual.getNumeroBolsin(), numeroPrecinto: actual.getNumeroPrecinto(), comisionOrigen: actual.getCMOrigen().nombre,
      remitos: b.Remitos.map((r) => {
        const actual = new Remito({ ...r.get({ plain: true }), Estado: new Estado(r.Estado.get({ plain: true })) });
        return { id: actual.id, numero: actual.getNumero(), documentaciones: r.Detalles.map((d) => {
          const item = new detalleRemito(d.get({ plain: true }));
          const doc = new documentacion({ ...item.Documentacion,
            TipoDocumento: new TipoDocumento(item.Documentacion.TipoDocumento),
            TipoDocumentacion: new TipoDocumentacion(item.Documentacion.TipoDocumento),
            actual: estadoPorNombre(item.Documentacion.EstadoActual.nombre) });
          return { id: doc.id, numero: doc.numero, asunto: doc.getAsunto(), tipo: doc.getNombre(), remitoDetalleId: item.id };
        }) };
      }) };
  }

  async registrarRecepcion({ bolsinId, resultados, areasRedireccion = {}, empleadoId }) {
    const { logueado, comision } = await this.obtenerContexto(empleadoId);
    const id = Number(bolsinId);
    const origenes = new Set();
    const timestamp = new Date();
    const outcomeByDoc = new Map(Object.entries(resultados || {}).map(([docId, outcome]) => [Number(docId), outcome]));
    const data = await db.sequelize.transaction(async (transaction) => {
      const enviado = await estadosId('Bolsin', 'Bolsin enviado', transaction);
      const recibidoBolsin = await estadosId('Bolsin', 'Recibido en CM destino', transaction);
      const bolsa = await db.BolsinModel.findOne({ where: { id, comisionDestinoCodigo: comision.codigo, estadoActualId: enviado.id },
        include: [{ model: db.CambioEstadoBolsinModel, as: 'CambiosEstado', where: { fechaHoraFin: null }, required: false },
          { model: db.RemitoModel, include: [{ model: db.EstadoModel, as: 'Estado' },
            { model: db.DetalleRemitoModel, as: 'Detalles', include: [{ model: db.DocumentacionModel, as: 'Documentacion',
              include: [{ model: db.EstadoModel, as: 'EstadoActual' }] }] }] }], transaction });
      if (!bolsa) { const e = new Error('El bolsín seleccionado ya no se encuentra enviado a esta comisión.'); e.status = 409; throw e; }

      const planesRemito = bolsa.Remitos.map((remito) => ({
        remito,
        documentos: remito.Detalles.map((detalle) => ({ detalle, doc: detalle.Documentacion,
          outcome: outcomeByDoc.get(detalle.Documentacion.id) || 'aceptada' }))
      }));
      for (const plan of planesRemito) for (const item of plan.documentos) {
        if (!['aceptada', 'noRecibida', 'rechazada', 'redirigir'].includes(item.outcome)) throw new Error(`Opción de recepción inválida para documentación ${item.doc.id}`);
        if (item.outcome === 'redirigir' && !comision.esCentral) throw new Error('La redirección a otra área sólo aplica cuando el destino es la CMC.');
        if (item.outcome === 'redirigir' && !String(areasRedireccion[item.doc.id] || '').trim()) throw new Error(`Indicá el área de destino para la documentación ${item.doc.id}.`);
      }
      const hayParcial = planesRemito.some((p) => p.documentos.some((d) => d.outcome !== 'aceptada'));
      const resultadoBolsin = 'Recibido en CM destino';
      const resultadoContenido = hayParcial ? 'Recepción con documentación con novedades' : 'Contenido recibido y aceptado';
      const estadoActualBolsin = new Estado(recibidoBolsin.get({ plain: true }));
      if (!estadoActualBolsin.esRecibidoEnCMDestino()) throw new Error('El estado configurado para la recepción del bolsín no es válido.');
      const actual = new Bolsin(bolsa.get({ plain: true }));
      const nuevoCambio = actual.crearCEBolsin(estadoActualBolsin, new Empleado(logueado));
      nuevoCambio.fechaHoraInicio = timestamp;
      const previo = bolsa.CambiosEstado.find((c) => !c.fechaHoraFin);
      if (previo) {
        const actual = new CambioEstadoBolsin({ ...previo.get({ plain: true }), marcaTiempoRecepcion: timestamp });
        actual.setFechaHoraFin();
        await previo.update({ fechaHoraFin: actual.fechaHoraFin }, { transaction });
      }
      await bolsa.update({ estadoActualId: recibidoBolsin.id, responsableId: logueado.id }, { transaction });
      await db.CambioEstadoBolsinModel.create({ bolsinId: actual.id, estadoId: nuevoCambio.estado.id,
        responsableId: nuevoCambio.responsableCE.id, fechaHoraInicio: nuevoCambio.fechaHoraInicio }, { transaction });

      for (const plan of planesRemito) {
        const parcial = plan.documentos.some((d) => d.outcome !== 'aceptada');
        const nombreEstado = parcial ? 'Recibido y Aceptado Parcial' : 'Recibido y Aceptado';
        const estado = await estadosId('Remito', nombreEstado, transaction);
        const estadoRemito = new Estado(estado.get({ plain: true }));
        if (!parcial && !estadoRemito.esRecibidoYAceptado()) throw new Error('El estado configurado del remito no es válido.');
        const actual = new Remito(plan.remito.get({ plain: true }));
        actual.setEstado(estadoRemito);
        await plan.remito.update({ estadoId: actual.estado.id }, { transaction });
        plan.estadoFinal = actual.estado.nombre;
      }

      const docs = [];
      for (const plan of planesRemito) for (const item of plan.documentos) {
        const { doc, detalle, outcome } = item;
        const actual = new documentacion({ ...doc.get({ plain: true }), actual: estadoPorNombre(doc.EstadoActual.nombre) });
        const siguiente = actual.registrarRecepcion(outcome);
        if (outcome === 'aceptada') {
          const estadoAceptado = new Estado(await estadosId('Documentacion', siguiente.nombre, transaction).then((s) => s.get({ plain: true })));
          if (!estadoAceptado.esRecibidaYAceptada()) throw new Error('El estado configurado de la documentación no es válido.');
          actual.aceptar(estadoAceptado, new Empleado(logueado));
        }
        const estado = await estadosId('Documentacion', siguiente.nombre, transaction);
        const anterior = await db.CambioEstadoDocumentacionModel.findOne({ where: { documentacionId: doc.id, fechaHoraFin: null }, transaction });
        if (anterior) { const cambioAnterior = new CambioEstadoDocumentacion(anterior); cambioAnterior.fechaHoraFin = timestamp; await anterior.update({ fechaHoraFin: cambioAnterior.fechaHoraFin }, { transaction }); }
        await doc.update({ estadoActualId: estado.id, responsableId: logueado.id }, { transaction });
        await db.CambioEstadoDocumentacionModel.create({ documentacionId: doc.id, estadoId: estado.id, responsableId: logueado.id, fechaHoraInicio: timestamp }, { transaction });
        await detalle.update({ recibidaEnDestino: outcome !== 'noRecibida' }, { transaction });
        if (outcome === 'redirigir') await detalle.update({ areaCMCDestino: String(areasRedireccion[doc.id]).trim() }, { transaction });
        docs.push({ id: doc.id, estado: siguiente.nombre, outcome,
          areaCMCDestino: outcome === 'redirigir' ? String(areasRedireccion[doc.id]).trim() : null });
        origenes.add(doc.comisionOrigenCodigo);
      }
      return { bolsinId: bolsa.id, numeroBolsin: bolsa.numeroBolsin, numeroPrecinto: bolsa.numeroPrecinto, resultadoBolsin, resultadoContenido, empleado: logueado.getNombreCompleto(),
        comisionDestino: comision.nombre, origenes: [...origenes], documentaciones: docs,
        remitos: planesRemito.map((p) => ({ numero: p.remito.numero, estado: p.estadoFinal })) };
    });
    // Local demo adapter only: no email is sent. This result is explicitly marked simulated.
    const notificacion = await this.notificador.notificarRecepcion(data);
    return { ...data, notificacion };
  }

  async obtenerHistorial(empleadoId) {
    const { comision } = await this.obtenerContexto(empleadoId);
    const recibido = await estadosId('Bolsin', 'Recibido en CM destino');
    const filas = await db.BolsinModel.findAll({
      where: { comisionDestinoCodigo: comision.codigo, estadoActualId: recibido.id },
      include: [
        { model: db.ComisionMedica, as: 'ComisionMedicaOrigen' },
        { model: db.EstadoModel, as: 'EstadoActual' },
        { model: db.EmpleadoModel, as: 'Responsable' },
        { model: db.RemitoModel, include: [
          { model: db.EstadoModel, as: 'Estado' },
          { model: db.DetalleRemitoModel, as: 'Detalles', include: [
            { model: db.DocumentacionModel, as: 'Documentacion', include: [
              { model: db.EstadoModel, as: 'EstadoActual' },
              { model: db.TipoDocumentoModel, as: 'TipoDocumento' }
            ] }
          ] }
        ] }
      ], order: [['updatedAt', 'DESC']]
    });
    return filas.map((b) => ({ id: b.id, numeroBolsin: b.numeroBolsin, numeroPrecinto: b.numeroPrecinto,
      estado: b.EstadoActual.nombre, fechaRecepcion: b.updatedAt, origen: b.ComisionMedicaOrigen.nombre,
      responsable: b.Responsable ? [b.Responsable.nombre, b.Responsable.apellido].join(' ') : 'No informado',
      remitos: b.Remitos.map((r) => ({ numero: r.numero, estado: r.Estado.nombre,
        documentaciones: r.Detalles.map((d) => ({ numero: d.Documentacion.numero, asunto: d.Documentacion.asunto,
          tipo: d.Documentacion.TipoDocumento?.nombre, estado: d.Documentacion.EstadoActual.nombre })) }))
    }));
  }
}

module.exports = GestorRecepcionBolsin;
