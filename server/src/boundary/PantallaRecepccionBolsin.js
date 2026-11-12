const express = require('express');
const GestorRecepcionBolsin = require('../domain/gestores/GestorRecepcionBolsin');
const NotificadorRecepcion = require('../integrations/NotificadorRecepcion');
const gestor = new GestorRecepcionBolsin({ notificador: new NotificadorRecepcion() });
const router = express.Router();

router.get('/contexto', async (req, res, next) => { try { res.json(await gestor.obtenerContexto(req.query.empleadoId)); } catch (e) { next(e); } });
router.get('/empleados-demo', async (_req, res, next) => { try { res.json(await gestor.obtenerEmpleadosDemo()); } catch (e) { next(e); } });
router.get('/comisiones-origen', async (req, res, next) => { try { res.json(await gestor.obtenerComisionesOrigen(req.query.empleadoId)); } catch (e) { next(e); } });
router.get('/bolsines', async (req, res, next) => { try { res.json(await gestor.obtenerBolsines({ ...req.query, empleadoId: req.query.empleadoId })); } catch (e) { next(e); } });
router.get('/bolsines/:id', async (req, res, next) => { try { res.json(await gestor.obtenerDetalle(req.params.id, req.query.empleadoId)); } catch (e) { next(e); } });
router.get('/recepciones', async (req, res, next) => { try { res.json({ recepciones: await gestor.obtenerHistorial(req.query.empleadoId) }); } catch (e) { next(e); } });
router.post('/recepciones', async (req, res, next) => { try {
  const { bolsinId, resultados = {}, areasRedireccion = {} } = req.body;
  if (!bolsinId) return res.status(400).json({ error: 'Seleccioná un bolsín.' });
  res.status(201).json(await gestor.registrarRecepcion({ bolsinId, resultados, areasRedireccion, empleadoId: req.body.empleadoId }));
} catch (e) { next(e); } });
module.exports = router;
