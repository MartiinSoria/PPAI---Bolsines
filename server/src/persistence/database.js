const path = require('path');
const fs = require('fs');
const { Sequelize, DataTypes } = require('sequelize');

const dataDir = path.join(__dirname, '..', '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });
const sequelize = new Sequelize({ dialect: 'sqlite', storage: path.join(dataDir, 'bolsines.sqlite'), logging: false });

const ComisionMedica = sequelize.define('ComisionMedica', {
  codigo: { type: DataTypes.STRING, primaryKey: true }, nombre: { type: DataTypes.STRING, allowNull: false },
  direccion: DataTypes.STRING, email: DataTypes.STRING, telefono: DataTypes.STRING, esCentral: { type: DataTypes.BOOLEAN, defaultValue: false }
});
const EmpleadoModel = sequelize.define('Empleado', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, nombre: { type: DataTypes.STRING, allowNull: false }, apellido: { type: DataTypes.STRING, allowNull: false },
  email: DataTypes.STRING, comisionMedicaCodigo: { type: DataTypes.STRING, allowNull: false, references: { model: ComisionMedica, key: 'codigo' } }
});
const TipoDocumentoModel = sequelize.define('TipoDocumento', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, nombre: { type: DataTypes.STRING, allowNull: false }
});
const EstadoModel = sequelize.define('Estado', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, ambito: { type: DataTypes.STRING, allowNull: false },
  nombre: { type: DataTypes.STRING, allowNull: false }, descripcion: DataTypes.STRING
}, { indexes: [{ unique: true, fields: ['ambito', 'nombre'] }] });
const BolsinModel = sequelize.define('Bolsin', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, fecha: DataTypes.DATEONLY,
  numeroBolsin: { type: DataTypes.STRING, allowNull: false, unique: true }, numeroPrecinto: { type: DataTypes.STRING, allowNull: false, unique: true }, peso: DataTypes.INTEGER,
  comisionOrigenCodigo: { type: DataTypes.STRING, allowNull: false }, comisionDestinoCodigo: { type: DataTypes.STRING, allowNull: false },
  estadoActualId: { type: DataTypes.INTEGER, allowNull: false }, responsableId: DataTypes.INTEGER
});
const RemitoModel = sequelize.define('Remito', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, numero: { type: DataTypes.STRING, allowNull: false, unique: true },
  fecha: DataTypes.DATEONLY, estadoId: { type: DataTypes.INTEGER, allowNull: false }, bolsinId: { type: DataTypes.INTEGER, allowNull: false }
});
const DocumentacionModel = sequelize.define('Documentacion', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, numero: { type: DataTypes.STRING, unique: true }, asunto: { type: DataTypes.STRING, allowNull: false },
  fechaPase: DataTypes.DATEONLY, tipoDocumentacionId: DataTypes.INTEGER, comisionOrigenCodigo: DataTypes.STRING,
  estadoActualId: { type: DataTypes.INTEGER, allowNull: false }, responsableId: DataTypes.INTEGER
});
const DetalleRemitoModel = sequelize.define('DetalleRemito', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, remitoId: DataTypes.INTEGER,
  documentacionId: DataTypes.INTEGER, areaCMCDestino: DataTypes.STRING, recibidaEnDestino: { type: DataTypes.BOOLEAN, defaultValue: false }
}, { indexes: [{ unique: true, fields: ['remitoId', 'documentacionId'] }] });
const CambioEstadoBolsinModel = sequelize.define('CambioEstadoBolsin', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, bolsinId: { type: DataTypes.INTEGER, allowNull: false },
  estadoId: { type: DataTypes.INTEGER, allowNull: false }, responsableId: { type: DataTypes.INTEGER, allowNull: false },
  fechaHoraInicio: { type: DataTypes.DATE, allowNull: false }, fechaHoraFin: DataTypes.DATE
});
const CambioEstadoDocumentacionModel = sequelize.define('CambioEstadoDocumentacion', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, documentacionId: { type: DataTypes.INTEGER, allowNull: false },
  estadoId: { type: DataTypes.INTEGER, allowNull: false }, responsableId: { type: DataTypes.INTEGER, allowNull: false },
  fechaHoraInicio: { type: DataTypes.DATE, allowNull: false }, fechaHoraFin: DataTypes.DATE
});

EmpleadoModel.belongsTo(ComisionMedica, { foreignKey: 'comisionMedicaCodigo' });
BolsinModel.belongsTo(ComisionMedica, { as: 'ComisionMedicaOrigen', foreignKey: 'comisionOrigenCodigo' });
BolsinModel.belongsTo(ComisionMedica, { as: 'ComisionMedicaDestino', foreignKey: 'comisionDestinoCodigo' });
BolsinModel.belongsTo(EstadoModel, { as: 'EstadoActual', foreignKey: 'estadoActualId' });
BolsinModel.belongsTo(EmpleadoModel, { as: 'Responsable', foreignKey: 'responsableId' });
BolsinModel.hasMany(CambioEstadoBolsinModel, { as: 'CambiosEstado', foreignKey: 'bolsinId' });
CambioEstadoBolsinModel.belongsTo(EstadoModel, { foreignKey: 'estadoId' });
CambioEstadoBolsinModel.belongsTo(EmpleadoModel, { as: 'Responsable', foreignKey: 'responsableId' });
BolsinModel.hasMany(RemitoModel, { foreignKey: 'bolsinId' });
RemitoModel.belongsTo(BolsinModel, { foreignKey: 'bolsinId' });
RemitoModel.belongsTo(EstadoModel, { as: 'Estado', foreignKey: 'estadoId' });
RemitoModel.hasMany(DetalleRemitoModel, { as: 'Detalles', foreignKey: 'remitoId' });
DetalleRemitoModel.belongsTo(RemitoModel, { foreignKey: 'remitoId' });
DetalleRemitoModel.belongsTo(DocumentacionModel, { as: 'Documentacion', foreignKey: 'documentacionId' });
DocumentacionModel.belongsTo(TipoDocumentoModel, { as: 'TipoDocumento', foreignKey: 'tipoDocumentacionId' });
DocumentacionModel.belongsTo(EstadoModel, { as: 'EstadoActual', foreignKey: 'estadoActualId' });
DocumentacionModel.belongsTo(EmpleadoModel, { as: 'Responsable', foreignKey: 'responsableId' });
DocumentacionModel.hasMany(CambioEstadoDocumentacionModel, { as: 'CambiosEstado', foreignKey: 'documentacionId' });
CambioEstadoDocumentacionModel.belongsTo(EstadoModel, { foreignKey: 'estadoId' });
CambioEstadoDocumentacionModel.belongsTo(EmpleadoModel, { as: 'Responsable', foreignKey: 'responsableId' });

module.exports = { sequelize, DataTypes, ComisionMedica, EmpleadoModel, TipoDocumentoModel, TipoDocumentacionModel: TipoDocumentoModel, EstadoModel,
  BolsinModel, RemitoModel, DocumentacionModel, DetalleRemitoModel, CambioEstadoBolsinModel, CambioEstadoDocumentacionModel };
