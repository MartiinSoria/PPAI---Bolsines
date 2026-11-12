class NotificadorRecepcion {
  async notificarRecepcion({ origenes = [] }) {
    return { estado: 'simulada', mensaje: 'notficacion enviada',
      comisionesOrigen: origenes };
  }
}
module.exports = NotificadorRecepcion;
