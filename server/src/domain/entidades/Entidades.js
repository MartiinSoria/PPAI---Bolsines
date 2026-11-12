// Entity names preserve the names used on the supplied sequence diagram.
class Sesion {
  constructor(logueado) { this.logueado = logueado; }
  getUsuario() { return this.logueado; }
}
class Empleado {
  constructor(datos) { Object.assign(this, datos); }
  getCM() { return this.ComisionMedica; }
  getEmail() { return this.email; }
  getNombreCompleto() { return [this.nombre, this.apellido].filter(Boolean).join(' '); }
}
class ComisionMedica {
  constructor(datos) { Object.assign(this, datos); }
  getNombre() { return this.nombre; }
}
class Estado {
  constructor(datos) { Object.assign(this, datos); }
  esAmbitoBolsin() { return this.ambito === 'Bolsin'; }
  esAmbitoDocumentacion() { return this.ambito === 'Documentacion'; }
  esAmbitoRemito() { return this.ambito === 'Remito'; }
  esRecibidoEnCMDestino() { return this.nombre === 'Recibido en CM destino'; }
  esRecibidoYAceptado() { return this.nombre === 'Recibido y Aceptado'; }
  esRecibidaYAceptada() { return this.nombre === 'Recibida y aceptada'; }
  esEnviado() { return this.nombre === 'Bolsin enviado'; }
  getAmbito() { return this.ambito; }
  getDescripcion() { return this.descripcion; }
  getNombre() { return this.nombre; }
  setAmbito(ambito) { this.ambito = ambito; }
  setDescripcion(descripcion) { this.descripcion = descripcion; }
  setNombre(nombre) { this.nombre = nombre; }
}
class CambioEstadoBolsin {
  constructor(datos) { Object.assign(this, datos); }
  setFechaHoraFin() { this.fechaHoraFin = this.marcaTiempoRecepcion || new Date(); }
}
class Bolsin {
  constructor(datos) { Object.assign(this, datos); }
  esEnviado() { return this.actual?.Estado?.esEnviado() ?? false; }
  getCMOrigen() { return this.ComisionMedicaOrigen; }
  getNumeroBolsin() { return this.numeroBolsin; }
  getNumeroPrecinto() { return this.numeroPrecinto; }
  getNroPrecinto() { return this.numeroPrecinto; }
  sosEnviado() { return this.esEnviado(); }
  crearCEBolsin(estado, responsableCE) {
    return new CambioEstadoBolsin({ bolsinId: this.id, estado, responsableCE, fechaHoraInicio: new Date() });
  }
}
class Remito {
  constructor(datos) { Object.assign(this, datos); }
  getNumero() { return this.numero; }
  setEstado(estado) { this.estado = estado; }
}
class DetalleRemito {
  constructor(datos) { Object.assign(this, datos); }
}
class detalleRemito extends DetalleRemito {}
class documentacion {
  constructor(datos) { Object.assign(this, datos); }
  getAsunto() { return this.asunto; }
  getNombre() { return (this.TipoDocumentacion || this.TipoDocumento)?.getNombre?.() || (this.TipoDocumentacion || this.TipoDocumento)?.nombre; }
  registrarRecepcion(resultado) {
    if (!this.actual) throw new Error('Documentación sin estado actual');
    this.actual = this.actual.registrarRecepcion(resultado);
    return this.actual;
  }
  aceptar(estado, responsableCE) {
    this.actual = estado;
    this.responsableCE = responsableCE;
  }
}
class TipoDocumento {
  constructor(datos) { Object.assign(this, datos); }
  getNombre() { return this.nombre; }
}
// The sequence diagram uses this participant name for the same domain entity.
class TipoDocumentacion extends TipoDocumento {}
class CambioEstadoDocumentacion {
  constructor(datos) { Object.assign(this, datos); }
}

module.exports = { Sesion, Empleado, ComisionMedica, Estado, CambioEstadoBolsin, Bolsin, Remito,
  DetalleRemito, detalleRemito, documentacion, TipoDocumento, TipoDocumentacion, CambioEstadoDocumentacion };
