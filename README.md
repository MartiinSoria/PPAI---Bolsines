# PPAI Bolsines — Grupo par 8

Aplicación local para el **CU 28: Registrar recepción de bolsín**. La interfaz está hecha con React/Vite; el backend usa Node.js/Express; la persistencia local usa SQLite con Sequelize.

> Los registros incluidos por los scripts son datos ficticios de demostración, no datos reales.

## Requisitos

- Git for Windows, para clonar el repositorio.
- Node.js 22 recomendado. El proyecto también se verificó localmente con Node.js 26.13.0 y npm 11.20.0.
- No hace falta instalar SQLite por separado: Sequelize crea y utiliza la base local.
- Para la guía de Windows se usa PowerShell y `npm.cmd`, que evita errores de ejecución de `npm.ps1`.

## Clonar, instalar, cargar los datos e iniciar (Windows / PowerShell)

Abrí PowerShell y ejecutá estos comandos:

```powershell
git clone https://github.com/MartiinSoria/PPAI---Bolsines.git
Set-Location PPAI---Bolsines

node --version
npm.cmd --version

npm.cmd install
npm.cmd --prefix server install
npm.cmd --prefix client install

npm.cmd --prefix server run db:seed
npm.cmd --prefix server run db:seed:extra

npm.cmd run dev
```

Cuando Vite indique que está listo, abrí [http://localhost:5173](http://localhost:5173). La API queda en [http://localhost:3001/api](http://localhost:3001/api); su endpoint de disponibilidad es [http://localhost:3001/api/health](http://localhost:3001/api/health).

Para detener ambos servidores, volvé a la terminal donde corre `npm.cmd run dev` y presioná `Ctrl+C`.

### Qué hace cada comando

- `npm.cmd install`: instala la dependencia de desarrollo del proyecto raíz, que coordina el arranque de ambos servidores.
- `npm.cmd --prefix server install`: instala Express, Sequelize, SQLite y Nodemon.
- `npm.cmd --prefix client install`: instala React, Vite y los iconos.
- `db:seed`: crea las comisiones, empleados, estados, tipos y bolsines de demostración iniciales; sólo carga el conjunto inicial si la base está vacía.
- `db:seed:extra`: agrega hasta 20 bolsines adicionales —14 para Córdoba y 6 para la CMC— con remitos y documentación. Se puede repetir: omite los bolsines ya existentes.
- `npm.cmd run dev`: inicia el backend y el frontend en una misma terminal.

### Si npm bloquea los scripts de dependencias nativas

Sólo si npm informa que bloqueó scripts de instalación, ejecutá:

```powershell
npm.cmd --prefix server install-scripts approve sqlite3
npm.cmd --prefix server rebuild sqlite3
npm.cmd --prefix client install-scripts approve esbuild
npm.cmd --prefix client rebuild esbuild
```

Después podés volver a ejecutar la carga de datos y el arranque.

## Alternativa: Git Bash

Si preferís Git Bash, los comandos equivalentes son:

```bash
git clone https://github.com/MartiinSoria/PPAI---Bolsines.git
cd PPAI---Bolsines

node --version
npm --version

npm install
npm --prefix server install
npm --prefix client install

npm --prefix server run db:seed
npm --prefix server run db:seed:extra

npm run dev
```

Luego abrí <http://localhost:5173>. En Git Bash se escribe `npm`; en PowerShell de Windows, usá `npm.cmd`.

## Base de datos y datos de demostración

La base se crea en `server/data/bolsines.sqlite`. El `.gitignore` excluye ese archivo, los archivos SQLite auxiliares, los directorios `node_modules`, `client/dist` y `.env`. Al clonar, cada integrante genera su propia base local con los dos comandos de seed.

Las muestras tienen precintos como `P-080080`, números de bolsín, remitos y documentos con identificadores `D-...`. Los datos ficticios permiten probar destinos Córdoba y Comisión Médica Central. Para la redirección A5, seleccioná la sesión de la CMC en el selector de sesión.

Si una base existente ya tiene el conjunto inicial, `db:seed` no lo duplica ni lo reinicia. Para agregar las muestras adicionales, ejecutá `npm.cmd --prefix server run db:seed:extra`.

## Uso del caso de uso

1. En **Inicio**, revisá la CM y el empleado de la sesión seleccionada.
2. Abrí **Recepción de bolsines** y consultá los bolsines enviados al destino.
3. Filtrá por números del precinto (no hace falta escribir `P-`) o por comisión médica de origen.
4. Elegí un bolsín para abrir el detalle en el popup. Allí están los remitos y cada documentación con número, asunto y tipo.
5. Seleccioná la opción de recepción. Para A3, A4 o A5, marcá los documentos afectados directamente en el detalle del remito.
6. Continuá a la confirmación; allí se muestra el estado previsto para el bolsín y para cada documentación.
7. Confirmá para guardar. **Bolsines recibidos** muestra el historial, responsable, estados, remitos y documentos asociados.

La opción de notificación muestra el mensaje `notficacion enviada` como se pidió para la demostración. No se envía ningún correo; para producción se necesita configurar una integración real del CU 29.

## Cómo se aplica State

El patrón **State** está aplicado al ciclo de vida de **Documentación**. Una documentación guarda su estado actual como un objeto de una clase concreta, y las llamadas de transición se delegan a ese objeto. El comportamiento depende del estado vigente: por ejemplo, `registrarRecepcion()` está permitido desde `BolsinEnviado`; desde un estado que no lo implementa, se rechaza.

### Archivos y responsabilidades

- [`server/src/domain/estados/EstadosDocumentacion.js`](server/src/domain/estados/EstadosDocumentacion.js): define la clase base `EstadoDocumentacion`, las clases concretas de cada estado y el método `estadoPorNombre()` para reconstruir la instancia a partir del nombre persistido.
- [`server/src/domain/entidades/Entidades.js`](server/src/domain/entidades/Entidades.js): la clase `documentacion` mantiene `actual`. Su método `registrarRecepcion(resultado)` delega en `this.actual.registrarRecepcion(resultado)` y reemplaza el estado actual por el que devuelve la transición. `aceptar(estado, responsableCE)` asigna el estado aceptado y el responsable al objeto de dominio.
- [`server/src/domain/gestores/GestorRecepcionBolsin.js`](server/src/domain/gestores/GestorRecepcionBolsin.js): `registrarRecepcion()` coordina el caso de uso, crea cada documentación con su estado actual, llama a la transición y persiste el resultado y el historial dentro de una transacción.
- [`server/src/persistence/database.js`](server/src/persistence/database.js): define los modelos Sequelize `Documentacion`, `Estado` y `CambioEstadoDocumentacion`, entre otros, y sus relaciones.

La clase `Estado` de `Entidades.js` es el registro de estado usado por el dominio y la base; las clases `EstadoDocumentacion`, `BolsinEnviado`, etc. son los objetos de comportamiento del patrón State. No son lo mismo.

### Clases concretas

En `EstadosDocumentacion.js` se implementan estas clases de estado:

- `Registrada`
- `EnRemito`
- `BolsinSaliente`
- `BolsinEnviado`
- `NoRecibida`
- `DeBaja`
- `RecibidaYRechazada`
- `ParaRedirigir`
- `RecibidaYAceptada`

Los nombres de las clases JavaScript no llevan espacios; cada constructor asigna a `nombre` el nombre del estado del dominio. `EstadoDocumentacion` define las operaciones de la máquina. Si un estado no permite una operación, el método base lanza un error con `_noPermitida()` en lugar de cambiar el estado indebidamente.

### Transiciones modeladas

| Método de la máquina | Estado actual / clase | Próximo estado / clase | Relación con CU 28 |
|---|---|---|---|
| `new()` | Inicial | `Registrada` | Inicio de documentación; no se ejecuta al recibir |
| `generarRemito()` | `Registrada` | `En remito` | Preparación previa; no se ejecuta al recibir |
| `cancelar()` | `En remito` | `Registrada` | Cancelación de remito, no cancelación de la recepción actual |
| `generarBolsin()` | `En remito` | `Bolsin Saliente` | Preparación previa |
| `modificarBolsin()` | `Bolsin Saliente` | `En remito` | Fuera del CU 28 |
| `eliminarBolsin()` | `Bolsin Saliente` | `En remito` | Fuera del CU 28 |
| `retirarBolsin()` | `Bolsin Saliente` | `Bolsin enviado` | Transición previa que permite luego recibir |
| `registrarRecepcion()` | `Bolsin enviado` / `BolsinEnviado` | `Recibida y aceptada`, `No recibida`, `Recibida y Rechazada` o `Para redirigir` | Transición central del CU 28; el destino depende de la opción elegida |
| `registrarRevision()` | `No recibida` o `Recibida y Rechazada` | `Registrada` si la revisión es relevante | CU posterior, fuera del CU 28 |
| `eliminar()` | `No recibida` | `De baja` | Fuera del CU 28 |

En el flujo principal, el gestor invoca `actual.registrarRecepcion('aceptada')` y la clase `BolsinEnviado` devuelve `new RecibidaYAceptada()`. Para cada documento marcado en una alternativa devuelve el estado correspondiente: `'noRecibida'` → `NoRecibida`, `'rechazada'` → `RecibidaYRechazada`, `'redirigir'` → `ParaRedirigir`. Los documentos no marcados quedan aceptados.

Después, el gestor busca el registro `Estado` cuyo nombre coincide con el estado devuelto, actualiza `Documentacion.estadoActualId` y `responsableId`, cierra el `CambioEstadoDocumentacion` anterior y crea uno nuevo con la hora, estado y responsable. Así, el objeto State decide la transición y la capa de persistencia guarda el estado actual y su historial.

### Ejemplo explicado

```text
documentacion.actual = instancia de BolsinEnviado
siguiente = documentacion.registrarRecepcion('aceptada')
```

La llamada pasa de `documentacion` a su objeto actual `BolsinEnviado`. Ese objeto devuelve una instancia de `RecibidaYAceptada`; luego el gestor persiste el estado que indica `siguiente.nombre` y su cambio histórico. No hay un `switch` central que decida todas las transiciones.

## Relación con el diagrama de secuencia

La secuencia describe **quién participa y en qué orden se envían las llamadas**; la máquina de estados describe **qué transición de Documentación es válida desde cada estado**. El diagrama de secuencia que compartió el grupo no dibuja explícitamente el patrón State ni muestra las clases concretas `BolsinEnviado` y `RecibidaYAceptada`. State se agregó siguiendo la máquina de estados acordada con el docente, dentro de la secuencia general del CU 28.

El flujo principal queda organizado así:

1. El Encargado inicia el registro en la pantalla.
2. La pantalla solicita al gestor el usuario de `Actual:Sesion` y muestra su comisión médica.
3. El gestor busca bolsines enviados cuyo destino sea esa comisión y prepara los datos de origen y precinto.
4. Al elegir un bolsín, el gestor obtiene los remitos y recorre sus `detalleRemito`, `documentacion` y `TipoDocumentacion` para mostrar número, asunto y tipo.
5. El encargado selecciona la opción de recepción y confirma en la pantalla.
6. La pantalla envía la confirmación al gestor. Éste vuelve a comprobar que el bolsín siga enviado al destino correcto.
7. Dentro de la transacción, el gestor cambia el bolsín a `Recibido en CM destino`, registra el empleado y crea el `CambioEstadoBolsin`.
8. Recorre los remitos y los actualiza a `Recibido y Aceptado` o `Recibido y Aceptado Parcial`, según el contenido.
9. Recorre cada documentación y delega la transición al State vigente; actualiza el responsable y guarda `CambioEstadoDocumentacion`.
10. Al terminar la transacción, invoca el adaptador de notificación del CU 29. En esta versión sólo se muestra el mensaje de demostración; no se envía correo.

La estructura conserva los nombres de participantes que indicó el grupo: `PantallaRecepccionBolsin`, `GestorRecepcionBolsin`, `Sesion` (instancia `Actual`), `Empleado` (instancia `logueado`), `Bolsin`, `CambioEstadoBolsin`, `Estado`, `Remito`, `detalleRemito`, `documentacion`, `TipoDocumentacion` y `CambioEstadoDocumentacion`. El modelo de dominio también nombra `TipoDocumento`; el código conserva ambos nombres sobre la misma entidad para no duplicar datos.

## Alternativos incluidos

- **A1:** no hay bolsines enviados para el destino.
- **A2:** el precinto buscado no tiene coincidencias.
- **A3:** se marca la documentación faltante; ésta pasa a `No recibida` y el remito afectado queda parcial.
- **A4:** se marca documentación que no corresponde; pasa a `Recibida y Rechazada` y el remito afectado queda parcial.
- **A5:** se marca documentación para redirigir; pasa a `Para redirigir`, se registra el área y el remito queda parcial. Sólo aplica a la CMC.
- **A6:** volver desde la confirmación no guarda cambios.
- **Cancelación:** cerrar o cancelar antes de confirmar no persiste cambios.

La ERS no precisa el estado del remito para A4/A5. Se usa el criterio acordado por el grupo: queda parcial si al menos una documentación no resulta aceptada.

## Arquitectura y estructura

```text
client/
  src/App.jsx                         interfaz React del CU 28
  src/styles.css                      estilos
  public/comision-medica.svg           ilustración local
server/
  src/boundary/PantallaRecepccionBolsin.js  rutas Express
  src/domain/entidades/Entidades.js         entidades y métodos del dominio
  src/domain/estados/EstadosDocumentacion.js clases State
  src/domain/gestores/GestorRecepcionBolsin.js coordinación del caso de uso
  src/persistence/database.js               modelos y asociaciones Sequelize
  src/integrations/NotificadorRecepcion.js   adaptador de notificación de demostración
  src/seed.js                                conjunto inicial ficticio
  src/seedExtra.js                           bolsines de muestra adicionales
  data/                                      SQLite local, se crea al sembrar
```

## Decisiones y limitaciones de la entrega

- El grupo eligió JavaScript, React, Node.js/Express, SQLite y Sequelize. La consigna menciona Python o Java con soporte de la cátedra; puede requerirse explicar JavaScript en la defensa.
- La ERS pide una base espejada en AWS; esta versión usa SQLite local por decisión del grupo.
- La ERS describe notificación con Microsoft Graph; esta versión no usa Graph ni envía correo.
- No se incluye CU 36 ni seguimiento GPS.
- La aplicación espera la API en puerto `3001` y Vite en `5173`. Si ya hay otra instancia ejecutándose, detenela con `Ctrl+C` antes de iniciar ésta. Si `5173` está ocupado, Vite podría elegir otro puerto, pero el CORS local está configurado para `5173`.

## Referencia rápida de scripts

| Comando | Función |
|---|---|
| `npm.cmd run dev` | Inicia frontend y backend |
| `npm.cmd --prefix server run db:seed` | Carga las muestras iniciales en una base vacía |
| `npm.cmd --prefix server run db:seed:extra` | Agrega bolsines de muestra sin duplicar los existentes |
| `npm.cmd --prefix client run build` | Genera el build de producción del frontend |
