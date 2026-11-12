/** State implementations of the Documentación lifecycle from the supplied chart.
 * Display names and transition method names match the chart. Unsupported
 * transitions fail instead of silently changing state.
 */
class EstadoDocumentacion {
  constructor(nombre) { this.nombre = nombre; }
  _noPermitida(metodo) { throw new Error(`Transición ${metodo} no permitida desde ${this.nombre}`); }
  new() { return this._noPermitida('new()'); }
  generarRemito() { return this._noPermitida('generarRemito()'); }
  cancelar() { return this._noPermitida('cancelar()'); }
  generarBolsin() { return this._noPermitida('generarBolsin()'); }
  modificarBolsin() { return this._noPermitida('modificarBolsin()'); }
  eliminarBolsin() { return this._noPermitida('eliminarBolsin()'); }
  retirarBolsin() { return this._noPermitida('retirarBolsin()'); }
  registrarRecepcion() { return this._noPermitida('registrarRecepcion()'); }
  registrarRevision() { return this._noPermitida('registrarRevision()'); }
  eliminar() { return this._noPermitida('eliminar()'); }
}

class Registrada extends EstadoDocumentacion {
  constructor() { super('Registrada'); }
  static new() { return new Registrada(); }
  generarRemito() { return new EnRemito(); }
}
class EnRemito extends EstadoDocumentacion {
  constructor() { super('En remito'); }
  cancelar() { return new Registrada(); }
  generarBolsin() { return new BolsinSaliente(); }
}
class BolsinSaliente extends EstadoDocumentacion {
  constructor() { super('Bolsin Saliente'); }
  modificarBolsin() { return new EnRemito(); }
  eliminarBolsin() { return new EnRemito(); }
  retirarBolsin() { return new BolsinEnviado(); }
}
class BolsinEnviado extends EstadoDocumentacion {
  constructor() { super('Bolsin enviado'); }
  registrarRecepcion(resultado = 'aceptada') {
    const destinos = {
      aceptada: RecibidaYAceptada,
      noRecibida: NoRecibida,
      rechazada: RecibidaYRechazada,
      redirigir: ParaRedirigir
    };
    const Destino = destinos[resultado];
    if (!Destino) return this._noPermitida('registrarRecepcion()');
    return new Destino();
  }
}
class NoRecibida extends EstadoDocumentacion {
  constructor() { super('No recibida'); }
  registrarRevision(esRelevante) {
    if (esRelevante === true) return new Registrada();
    return this._noPermitida('registrarRevision()');
  }
  eliminar() { return new DeBaja(); }
}
class DeBaja extends EstadoDocumentacion {
  constructor() { super('De baja'); }
}
class RecibidaYRechazada extends EstadoDocumentacion {
  constructor() { super('Recibida y Rechazada'); }
  registrarRevision(esRelevante) {
    if (esRelevante === true) return new Registrada();
    return this._noPermitida('registrarRevision()');
  }
}
class ParaRedirigir extends EstadoDocumentacion {
  constructor() { super('Para redirigir'); }
}
class RecibidaYAceptada extends EstadoDocumentacion {
  constructor() { super('Recibida y aceptada'); }
}

const estadoPorNombre = (nombre) => {
  const clases = [Registrada, EnRemito, BolsinSaliente, BolsinEnviado, NoRecibida, DeBaja,
    RecibidaYRechazada, ParaRedirigir, RecibidaYAceptada];
  const Clase = clases.find((C) => new C().nombre === nombre);
  if (!Clase) throw new Error(`Estado de Documentación desconocido: ${nombre}`);
  return new Clase();
};

module.exports = { EstadoDocumentacion, Registrada, EnRemito, BolsinSaliente, BolsinEnviado,
  NoRecibida, DeBaja, RecibidaYRechazada, ParaRedirigir, RecibidaYAceptada, estadoPorNombre };
