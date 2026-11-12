import React, { useEffect, useMemo, useState } from 'react';
import { Archive, ArrowRight, Check, ChevronDown, CircleAlert, ClipboardList, Filter, Home, Package, Search, X } from 'lucide-react';

const API = 'http://localhost:3001/api';
const LABELS = { aceptada: 'Recibida y aceptada', noRecibida: 'No recibida', rechazada: 'Recibida y Rechazada', redirigir: 'Para redirigir' };
const OPTIONS = [
  { id: 'igual', title: 'El contenido del bolsín es igual al registrado', outcome: 'aceptada', detail: 'Toda la documentación recibida y aceptada.' },
  { id: 'faltante', title: 'No se recibe toda la documentación', outcome: 'noRecibida', detail: 'Marcá qué documentación faltó.' },
  { id: 'incorrecta', title: 'Existe documentación que no corresponde al destino', outcome: 'rechazada', detail: 'Marcá los documentos que se reciben y rechazan.' },
  { id: 'redirigir', title: 'La documentación se debe redirigir a otra área', outcome: 'redirigir', detail: 'Disponible sólo si el destino es la CMC.' }
];

async function request(path, options) {
  const response = await fetch(`${API}${path}`, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'No se pudo completar la solicitud.');
  return body;
}

export default function PantallaRecepccionBolsin() {
  const [empleados, setEmpleados] = useState([]);
  const [comisionesOrigen, setComisionesOrigen] = useState([]);
  const [empleadoId, setEmpleadoId] = useState('1');
  const [contexto, setContexto] = useState(null);
  const [precinto, setPrecinto] = useState('');
  const [origen, setOrigen] = useState('');
  const [bolsines, setBolsines] = useState([]);
  const [selected, setSelected] = useState(null);
  const [opcion, setOpcion] = useState('igual');
  const [marcados, setMarcados] = useState([]);
  const [areasRedireccion, setAreasRedireccion] = useState({});
  const [confirmar, setConfirmar] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [vista, setVista] = useState('inicio');
  const [historial, setHistorial] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const isCentral = contexto?.comision?.esCentral;
  const chosenOption = OPTIONS.find((o) => o.id === opcion);

  const query = useMemo(() => new URLSearchParams({ empleadoId }), [empleadoId]);
  async function loadContext(id = empleadoId) {
    const [ctx, staff, origins] = await Promise.all([request(`/contexto?empleadoId=${id}`), request('/empleados-demo'), request(`/comisiones-origen?empleadoId=${id}`)]);
    setContexto(ctx); setEmpleados(staff); setComisionesOrigen(origins);
    if (!staff.some((e) => String(e.id) === String(id))) setEmpleadoId(String(staff[0]?.id || 1));
  }
  async function buscar() {
    setLoading(true); setError(''); setSelected(null); setConfirmar(false); setResultado(null);
    try {
      const params = new URLSearchParams(query);
      if (precinto.trim()) params.set('precinto', precinto.trim());
      if (origen) params.set('origen', origen);
      const data = await request(`/bolsines?${params}`);
      setBolsines(data.bolsines);
      if (data.alternativa === 'A1') setError('A1 · No se encuentra bolsín con el número de precinto ingresado.');
      else if (data.alternativa === 'A2') setError('A2 · No se encuentra bolsín con la comisión médica de origen ingresada.');
      else if (data.alternativa === 'sinDisponibles') setError('No hay bolsines enviados para la comisión médica destino.');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  async function cargarHistorial() {
    try { const data = await request(`/recepciones?${query}`); setHistorial(data.recepciones); }
    catch (e) { setError(e.message); }
  }
  async function abrir(b) {
    setError(''); setSelected(null); setOpcion('igual'); setMarcados([]); setAreasRedireccion({}); setResultado(null);
    try { setSelected(await request(`/bolsines/${b.id}?${query}`)); }
    catch (e) { setError(e.message); }
  }
  useEffect(() => { loadContext(empleadoId).catch((e) => setError(e.message)); }, [empleadoId]);
  useEffect(() => { if (contexto) buscar(); }, [contexto]);

  const documentos = selected?.remitos.flatMap((r) => r.documentaciones.map((d) => ({ ...d, numeroRemito: r.numero }))) || [];
  const resultadosPreview = documentos.map((d) => ({ ...d, estado: marcados.includes(d.id) && chosenOption.id !== 'igual' ? LABELS[chosenOption.outcome] : LABELS.aceptada }));
  const effective = (docId) => marcados.includes(docId) && chosenOption.id !== 'igual' ? chosenOption.outcome : 'aceptada';
  const puedeConfirmar = opcion === 'igual' || (marcados.length > 0 && (opcion !== 'redirigir' || marcados.every((id) => areasRedireccion[id]?.trim())));

  async function guardarRecepcion() {
    setLoading(true); setError('');
    try {
      const data = await request('/recepciones', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bolsinId: selected.id, empleadoId: Number(empleadoId), resultados: Object.fromEntries(documentos.map((d) => [d.id, effective(d.id)])), areasRedireccion }) });
      setResultado(data); setSelected(null); setConfirmar(false); await Promise.all([buscar(), cargarHistorial()]);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  function cancelar() { setSelected(null); setConfirmar(false); setMarcados([]); setAreasRedireccion({}); setOpcion('igual'); setError(''); }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Package size={21}/></div><div><b>Bolsines</b><small>Gestión de recepción</small></div></div>
      <span className="side-label">OPERACIONES</span>
      <button className={`nav-item ${vista === 'inicio' ? 'active' : ''}`} onClick={() => setVista('inicio')}><Home size={17}/> Inicio {vista === 'inicio' && <span className="nav-dot"/>}</button>
      <button className={`nav-item ${vista === 'recepcion' ? 'active' : ''}`} onClick={() => setVista('recepcion')}><Archive size={17}/> Recepción de bolsines {vista === 'recepcion' && <span className="nav-dot"/>}</button>
      <button className={`nav-item ${vista === 'historial' ? 'active' : ''}`} onClick={() => { setVista('historial'); cargarHistorial(); }}><ClipboardList size={17}/> Bolsines recibidos {vista === 'historial' && <span className="nav-dot"/>}</button>
      <div className="sidebar-bottom"><div className="demo-pill"><span/> Entorno de demostración</div><small>Grupo par 8 · CU 28</small></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><div className="eyebrow">{vista === 'inicio' ? 'COMISIÓN MÉDICA' : <>OPERACIONES <ArrowRight size={13}/> RECEPCIÓN</>}</div><h1>{vista === 'inicio' ? 'Inicio' : vista === 'historial' ? 'Historial de recepciones' : 'Registrar recepción de bolsín'}</h1><p>{vista === 'inicio' ? 'Información de tu comisión médica.' : vista === 'historial' ? 'Consultá los bolsines recibidos y su documentación.' : 'Consultá los bolsines enviados a tu comisión médica y registrá su recepción.'}</p></div>
        <label className="user-select"><span>Sesión de demostración</span><select value={empleadoId} onChange={(e) => setEmpleadoId(e.target.value)}>{empleados.map((e) => <option value={e.id} key={e.id}>{e.nombre} · {e.comision}</option>)}</select><ChevronDown size={14}/></label>
      </header>
      <section className="commission-card"><div className="cm-icon"><Archive size={20}/></div><div><small>COMISIÓN MÉDICA DESTINO</small><strong>{contexto?.comision?.nombre || 'Cargando…'}</strong><span>{contexto?.comision?.codigo} · Responsable: {[contexto?.logueado?.nombre, contexto?.logueado?.apellido].filter(Boolean).join(' ')}</span></div><div className="cm-state"><span className="green-dot"/> Sesión activa</div></section>
      {error && <div className="alert alert-error"><CircleAlert size={17}/><span>{error}</span><button onClick={() => setError('')} aria-label="Cerrar"><X size={15}/></button></div>}
      {resultado && <><div className="alert alert-success"><Check size={18}/><div><b>Recepción registrada</b><span>{resultado.numeroPrecinto} · {resultado.resultadoBolsin}; {resultado.resultadoContenido}.</span></div><button onClick={() => setResultado(null)} aria-label="Cerrar"><X size={15}/></button></div><div className="alert alert-notification"><Check size={16}/><span>notficacion enviada</span></div></>}

      {vista === 'inicio' ? <section className="home-page">
        <article className="home-hero"><div className="home-copy"><span className="home-kicker">{contexto?.comision?.codigo || 'COMISIÓN MÉDICA'}</span><h2>{contexto?.comision?.nombre || 'Cargando comisión…'}</h2><p>Centro de atención y gestión de documentación médica.</p><button className="button button-primary" onClick={() => setVista('recepcion')}><Archive size={16}/> Ir a recepción de bolsines <ArrowRight size={15}/></button></div><img src="/comision-medica.svg" alt="Ilustración de una comisión médica"/></article>
        <section className="home-info"><div className="home-info-heading"><div><span className="eyebrow">DATOS DE CONTACTO</span><h2>Información de la comisión</h2></div><span className="home-code">{contexto?.comision?.codigo}</span></div><div className="home-facts"><div><small>Comisión médica</small><b>{contexto?.comision?.nombre || '—'}</b></div><div><small>Dirección</small><b>{contexto?.comision?.direccion || 'No informada'}</b></div><div><small>Teléfono</small><b>{contexto?.comision?.telefono || 'No informado'}</b></div><div><small>Correo electrónico</small><b>{contexto?.comision?.email || 'No informado'}</b></div><div><small>Usuario responsable</small><b>{[contexto?.logueado?.nombre, contexto?.logueado?.apellido].filter(Boolean).join(' ') || '—'}</b></div><div><small>Correo del usuario</small><b>{contexto?.logueado?.email || 'No informado'}</b></div></div></section>
      </section> : vista === 'historial' ? <>
        <section className="section-head"><div><h2>Historial de recepciones</h2><p>Bolsines recibidos en {contexto?.comision?.nombre || 'tu comisión médica'}.</p></div><div className="count">{historial.length} recibidos</div></section>
        {!historial.length ? <div className="empty"><Package size={28}/><b>Todavía no hay bolsines recibidos</b><span>Las recepciones confirmadas aparecerán acá.</span></div> : <section className="history-grid">{historial.map((b) => <article className="history-card" key={b.id}><header><div><span className="eyebrow">BOLSÍN {b.numeroBolsin}</span><h3>{b.numeroPrecinto}</h3></div><span className="history-state">{b.estado}</span></header><div className="history-meta"><span><b>Origen</b>{b.origen}</span><span><b>Responsable</b>{b.responsable}</span><span><b>Recepción</b>{new Date(b.fechaRecepcion).toLocaleString('es-AR')}</span></div>{b.remitos.map((r) => <div className="history-remito" key={r.numero}><b>Remito {r.numero}</b><span>{r.estado}</span><ul>{r.documentaciones.map((d) => <li key={d.numero}><b>{d.numero}</b> · {d.asunto} · {d.tipo} <em>{d.estado}</em></li>)}</ul></div>)}</article>)}</section>}
      </> : <>
      <section className="section-head"><div><h2>Bolsines enviados</h2><p>Elegí un bolsín para consultar su contenido y registrar la recepción.</p></div><div className="count">{bolsines.length} disponibles</div></section>
      <section className="filter-card"><div className="filter-title"><Filter size={16}/><b>Filtrar bolsines</b><span>Los filtros se combinan</span></div><div className="filters">
        <label className="field"><span>Número de precinto</span><div className="input-wrap"><Search size={16}/><input value={precinto} onChange={(e) => setPrecinto(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && buscar()} placeholder="Solo números, ej. 080080" /></div></label>
        <label className="field"><span>Comisión médica de origen</span><select value={origen} onChange={(e) => setOrigen(e.target.value)}><option value="">Todas las comisiones</option>{comisionesOrigen.map((cm) => <option key={cm.codigo} value={cm.codigo}>{cm.nombre}</option>)}<option value="CM-NOEXISTE">Comisión sin resultados (A2)</option></select></label>
        <button className="button button-primary search-btn" onClick={buscar} disabled={loading}><Search size={16}/> Buscar</button>
      </div></section>

      <section className="bag-grid">{bolsines.map((b) => <button className={`bag-card ${selected?.id === b.id ? 'selected' : ''}`} key={b.id} onClick={() => abrir(b)}>
        <div className="bag-top"><div className="bag-icon"><Package size={19}/></div><span className="tag-sent">Enviado</span></div><b className="seal">{b.numeroPrecinto}</b><span className="origin">Bolsín {b.numeroBolsin} · Origen: {b.comisionOrigen.nombre}</span><span className="bag-date">{b.fecha}</span><span className="card-action">Ver contenido <ArrowRight size={14}/></span>
      </button>)}</section>
      {!bolsines.length && !error && !loading && <div className="empty"><Package size={28}/><b>No hay bolsines disponibles</b><span>Probá quitar o cambiar los filtros.</span></div>}

      {selected && <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && cancelar()}><section className="detail-panel reception-modal"><div className="detail-head"><div><div className="eyebrow">CONTENIDO DEL BOLSÍN</div><h2>{selected.numeroPrecinto}</h2><p>Bolsín {selected.numeroBolsin} · Origen: {selected.comisionOrigen} · Destino: {contexto.comision.nombre}</p></div><button className="icon-button" onClick={cancelar} aria-label="Cerrar"><X size={18}/></button></div>
        <div className="remitos">{selected.remitos.map((r) => <article className="remito" key={r.id}><div className="remito-title"><ClipboardList size={17}/><b>Remito {r.numero}</b><span>{r.documentaciones.length} documentos</span></div><div className="doc-table"><div className="doc-row doc-header"><span>Identificación</span><span>Asunto</span><span>Tipo / recepción</span></div>{r.documentaciones.map((d) => <div className="doc-row" key={d.id}><b>{d.numero}</b><span>{d.asunto}</span><span>{d.tipo}{opcion !== 'igual' && <label className="inline-doc-choice"><input type="checkbox" checked={marcados.includes(d.id)} onChange={() => setMarcados((prev) => prev.includes(d.id) ? prev.filter((id) => id !== d.id) : [...prev, d.id])}/>{opcion === 'faltante' ? 'No recibida' : opcion === 'incorrecta' ? 'Recibida y rechazada' : 'Para redirigir'}{opcion === 'redirigir' && marcados.includes(d.id) && <input className="area-input" value={areasRedireccion[d.id] || ''} onChange={(e) => setAreasRedireccion((prev) => ({ ...prev, [d.id]: e.target.value }))} placeholder="Área de destino" />}</label>}</span></div>)}</div></article>)}</div>
        <div className="option-area"><h3>Situación de recepción</h3><div className="option-grid">{OPTIONS.map((o) => <button key={o.id} disabled={o.id === 'redirigir' && !isCentral} onClick={() => { setOpcion(o.id); setMarcados([]); setAreasRedireccion({}); }} className={`option-card ${opcion === o.id ? 'chosen' : ''} ${o.id === 'redirigir' && !isCentral ? 'disabled' : ''}`}><span className="radio"/>{o.title}<small>{o.id === 'redirigir' && !isCentral ? 'Sólo disponible en la CMC' : o.detail}</small></button>)}</div>
          <div className="detail-actions"><button className="button button-quiet" onClick={cancelar}>Cancelar operación</button><button className="button button-primary" disabled={!puedeConfirmar || loading} onClick={() => setConfirmar(true)}>Continuar y confirmar <ArrowRight size={16}/></button></div>
        </div>
      </section></div>}
      </>}
      <footer>Proyecto de demostración · Los datos cargados son ficticios y locales.</footer>
    </main>

    {confirmar && selected && <div className="modal-backdrop"><div className="modal"><button className="modal-close" onClick={() => setConfirmar(false)}><X size={17}/></button><div className="modal-icon"><Check size={20}/></div><div className="eyebrow">CONFIRMAR RECEPCIÓN</div><h2>¿Registrar esta recepción?</h2><p>El bolsín y sus remitos/documentos actualizarán su estado según la opción seleccionada.</p><div className="confirm-summary"><div><span>Bolsín</span><b>{selected.numeroPrecinto}</b></div><div><span>Estado del bolsín</span><b>Recibido en CM destino</b></div><div><span>Opción</span><b>{chosenOption.title}</b></div><div><span>Responsable</span><b>{contexto.logueado.nombre} {contexto.logueado.apellido}</b></div></div><div className="preview"><b>Estados de documentación</b>{resultadosPreview.map((d) => <div key={d.id}><span>{d.numero}</span><strong>{d.estado}{opcion === 'redirigir' && marcados.includes(d.id) ? ` · ${areasRedireccion[d.id]}` : ''}</strong></div>)}</div><div className="modal-actions"><button className="button button-quiet" onClick={() => setConfirmar(false)}>Volver</button><button className="button button-primary" onClick={guardarRecepcion} disabled={loading}><Check size={16}/>{loading ? 'Guardando…' : 'Confirmar recepción'}</button></div></div></div>}
  </div>;
}
