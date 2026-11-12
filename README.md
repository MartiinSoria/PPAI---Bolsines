# PPAI Bolsines · Grupo par 8

Implementación local web del CU 28, **Registrar recepción de bolsín**. Incluye flujo principal y alternativos A1–A6, más cancelación sin guardar cambios. No incluye CU 36 ni seguimiento GPS.

## Requisitos

- Node.js 20 o 22 y npm; también se verificó con Node.js 26.13.0 y npm 11.20.0.
- No se necesita instalar SQLite como programa separado: Sequelize usa SQLite local.

## Instalar y ejecutar

Desde PowerShell, en esta carpeta:

```powershell
npm install
npm --prefix server install
npm --prefix client install
npm --prefix server run db:seed
npm run dev
```

Si npm 11 informa que bloqueó scripts de instalación, habilitá los dos paquetes nativos antes de sembrar/iniciar:

```powershell
npm --prefix server install-scripts approve sqlite3
npm --prefix server rebuild sqlite3
npm --prefix client install-scripts approve esbuild
npm --prefix client rebuild esbuild
```

Abrí http://localhost:5173. La API queda en http://localhost:3001/api y el endpoint de disponibilidad en http://localhost:3001/api/health.

La base se crea en `server/data/bolsines.sqlite`. El seeder sólo carga datos si la base está vacía; al recibir los bolsines de demostración, la base guarda los cambios y no los restablece al volver a iniciar. Para reiniciar completamente la demostración, detén la aplicación, elimina **sólo** `server/data/bolsines.sqlite` y vuelve a ejecutar `npm --prefix server run db:seed`.

Para incorporar datos adicionales en una base ya creada, ejecuta `npm.cmd --prefix server run db:seed:extra`. Agrega 20 bolsines ficticios (14 con destino Córdoba y 6 con destino Comisión Médica Central), con remitos y entre 2 y 4 documentaciones cada uno. El cargador es repetible: omite los bolsines que ya existen.

La pantalla ofrece dos sesiones ficticias: Comisión Médica Córdoba y Comisión Médica Central (CMC). La segunda permite presentar la redirección A5, que sólo corresponde si el destino es la CMC. Las comisiones, empleados, números, asuntos y remitos del seeder son datos inventados para demostración; no son datos reales.

## Flujo disponible

1. Muestra la comisión y el empleado de la sesión seleccionada.
2. Busca bolsines en estado `Bolsin enviado` cuyo destino es esa comisión.
3. Permite buscar por números del precinto (no hace falta escribir `P-`) y filtrar por comisión de origen.
4. Muestra remitos, asunto y tipo de cada documentación.
5. Registra la opción de recepción, permite marcar documentación afectada y pide confirmación antes de guardar.
6. Cancelar o cerrar la confirmación no cambia la base. Las actualizaciones confirmadas se guardan dentro de una sola transacción SQLite: bolsín, remitos, documentación y registros de cambios.
7. Muestra el mensaje solicitado de notificación como **simulación local**. No se envía correo. En producción falta configurar un adaptador real de correo conforme a CU 29/Microsoft Graph.

### Alternativos

- **A1:** un número de precinto que no coincide muestra “No se encuentra bolsín con el número de precinto ingresado”.
- **A2:** una comisión de origen sin coincidencias muestra el mensaje correspondiente.
- **A3:** los documentos marcados pasan a `No recibida`; los restantes quedan `Recibida y aceptada`; cada remito afectado pasa a `Recibido y Aceptado Parcial`.
- **A4:** los documentos seleccionados pasan a `Recibida y Rechazada`; el remito afectado queda parcial.
- **A5:** los documentos seleccionados pasan a `Para redirigir`; sólo se habilita con sesión de la CMC. Se solicita y persiste el área destino en el detalle del remito. El remito afectado queda parcial.
- **A6:** volver desde la confirmación no aplica cambios.
- **Cancelación:** salir del panel antes de confirmar no persiste cambios.

La ERS no prescribe en detalle el estado del remito para A4/A5. Se aplica el criterio acordado previamente: el remito queda parcial si al menos una documentación no queda aceptada.

## State de Documentación

El comportamiento está implementado con clases por estado en `server/src/domain/estados/EstadosDocumentacion.js`, no con un `switch` central. La documentación actual delega `registrarRecepcion()` en su objeto `actual`; ese objeto comprueba si la transición está permitida y devuelve una instancia del estado destino. La recepción del bolsín usa las transiciones dibujadas en la máquina:

| Método (idéntico a la máquina) | Clase que lo implementa | Estado de origen → destino | Uso |
|---|---|---|---|
| `new()` | `Registrada` (fábrica estática para el seudestado inicial) | Inicial → `Registrada` | Inicio del ciclo documental; fuera del CU 28 |
| `generarRemito()` | `Registrada` | `Registrada` → `En remito` | Fuera del CU 28 |
| `cancelar()` | `EnRemito` | `En remito` → `Registrada` | Fuera del CU 28 |
| `generarBolsin()` | `EnRemito` | `En remito` → `Bolsin Saliente` | Fuera del CU 28 |
| `modificarBolsin()` | `BolsinSaliente` | `Bolsin Saliente` → `En remito` | Fuera del CU 28 |
| `eliminarBolsin()` | `BolsinSaliente` | `Bolsin Saliente` → `En remito` | Fuera del CU 28 |
| `retirarBolsin()` | `BolsinSaliente` | `Bolsin Saliente` → `Bolsin enviado` | Precondición del CU 28; no se ejecuta al recibir |
| `registrarRecepcion()` | `BolsinEnviado` | `Bolsin enviado` → `Recibida y aceptada`, `No recibida`, `Recibida y Rechazada` o `Para redirigir` | Paso 11; destino según A3–A5 o flujo principal |
| `registrarRevision()` | `NoRecibida` y `RecibidaYRechazada` | A `Registrada` cuando `Es relevante = SI` | Fuera del CU 28 |
| `eliminar()` | `NoRecibida` | `No recibida` → `De baja` | Fuera del CU 28 |

Orden del flujo principal: obtener sesión y CM → listar bolsines enviados al destino → seleccionar bolsín → cargar remitos y documentos → seleccionar “El contenido del bolsín es igual al registrado” → confirmar → `BolsinEnviado.registrarRecepcion('aceptada')` por documento → persistir estados y responsables de bolsín, remitos y documentos junto con el historial → mostrar el resultado de notificación simulado.

En A3, A4 y A5 se conserva ese orden y se llama `BolsinEnviado.registrarRecepcion('noRecibida' | 'rechazada' | 'redirigir')` sólo para cada documento marcado; para el resto se usa `'aceptada'`. A6 y cancelación terminan antes de la transacción y no ejecutan transiciones.

Los nombres de clase solicitados aparecen en `server/src/domain/entidades/Entidades.js` y `server/src/boundary/PantallaRecepccionBolsin.js`, incluidos `Sesion`, `Empleado`, `Bolsin`, `CambioEstadoBolsin`, `Estado`, `Remito`, `detalleRemito`, `documentacion`, `TipoDocumentacion` y `CambioEstadoDocumentacion`. `PantallaRecepccionBolsin` conserva literalmente la grafía que indicó el grupo.

Hay una diferencia de nombre entre las referencias: el modelo de dominio (PDF y XLSX) nombra la entidad `TipoDocumento`, mientras que el nombre de línea de vida que confirmaste para la secuencia es `TipoDocumentacion`. El código expone ambos nombres sobre la misma entidad persistida (`TipoDocumento`) para conservar las dos referencias sin duplicar datos. El modelo también nombra `DetalleRemito`; la secuencia usa `detalleRemito`, por lo que ambas clases del dominio se conservan como alias/herencia de la misma entidad.

## Decisiones y diferencias respecto de la cátedra

- Se usó **JavaScript, React, Node.js/Express, SQLite y Sequelize**, tal como eligió el grupo. La consigna menciona Python o Java como lenguajes con soporte docente: JavaScript puede requerir más explicación y acompañamiento en la defensa.
- La ERS pide base espejada en dos servidores AWS. Esta versión usa SQLite local, por pedido del grupo; no satisface alta disponibilidad ni réplica de nube.
- La ERS pide correo mediante Microsoft Graph. Por pedido del grupo, sólo aparece el mensaje de confirmación simulado; no sale ningún correo.
- Los métodos de las transiciones están escritos con el nombre indicado por la máquina. Los nombres de las clases de estado se expresan como identificadores JavaScript sin espacios (`RecibidaYRechazada`); el texto de cada estado persistido y mostrado sí conserva el nombre literal del diagrama.

## Estructura

```text
client/                         React + Vite
  src/App.jsx                   PantallaRecepccionBolsin (interfaz)
  src/styles.css
server/
  src/boundary/                 rutas / límite web
  src/domain/entidades/         clases del dominio
  src/domain/estados/           clases State
  src/domain/gestores/          GestorRecepcionBolsin
  src/integrations/             adaptador de notificación simulada
  src/persistence/              modelos, relaciones y SQLite/Sequelize
  src/seed.js                   datos ficticios de demostración
  data/                         SQLite local generado al inicializar
```

## Siguiente etapa

Revisar visualmente todos los caminos alternativos con el docente, añadir integraciones reales sólo cuando se disponga de su configuración, y preparar los diagramas de clases/secuencia de diseño que solicita Entrega 2. Esta implementación cubre el caso de uso, pero el despliegue espejado en AWS no está incluido.
