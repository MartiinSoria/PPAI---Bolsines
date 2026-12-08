# Confluens

<p align="center">
  <strong>Gestión integral de eventos, desde la primera consulta hasta el cobro.</strong>
</p>

<p align="center">
  Plataforma para organizar la operación de eventos de <strong>Los Abuelos Servicios Gastronómicos SRL</strong> — Hotel Dr. César Carman.
</p>

<p align="center">
  <a href="https://confluens.vercel.app">Ver sitio</a> ·
  <a href="docs/README.md">Documentación del proyecto</a>
</p>

---

## El proyecto

Confluens centraliza el ciclo de gestión de un evento en un solo lugar. El equipo puede recibir y dar seguimiento a consultas, preparar presupuestos, coordinar reservas y pagos, organizar la operación y consultar información para la gestión.

Además, ofrece un sitio público para conocer los salones y servicios, y enviar solicitudes de presupuesto.

Es un proyecto académico de tesis para la carrera de **Analista en Sistemas (UTN)**, desarrollado junto a Los Abuelos Servicios Gastronómicos SRL.

## Funcionalidades

- **Sitio público:** presentación de salones y servicios, consulta y solicitud de presupuesto.
- **Seguimiento comercial:** gestión de consultas, clientes y presupuestos.
- **Eventos y agenda:** coordinación de eventos, fechas, salones y disponibilidad.
- **Operación del evento:** servicios, personal, pagos y seguimiento de la actividad.
- **Administración:** configuración de salones, servicios, precios y contenido público.
- **Reportes y trazabilidad:** consulta de ingresos y registro de actividad relevante.
- **Acceso seguro:** sesiones, permisos por rol y flujos de recuperación de contraseña y verificación del cliente.

## Cómo funciona

```text
Sitio público / Panel de gestión
              │
              ▼
      API REST (Express)
              │
              ▼
      PostgreSQL (Prisma)
```

El sistema está organizado como un monorepo npm:

| Ruta | Responsabilidad |
| --- | --- |
| `apps/web` | Aplicación web en React y Vite. Incluye el sitio público y el panel de gestión. |
| `apps/api` | API REST en Express; contiene las reglas del servidor y es el único workspace que accede a la base de datos. |
| `packages/shared` | Esquemas de validación y tipos compartidos entre la web y la API. |
| `docs` | Documentación de dominio, arquitectura, modelo de datos y decisiones del proyecto. |

### Tecnologías

**Web:** React, TypeScript, Vite, Tailwind CSS, React Router y TanStack Query.

**API:** Node.js, Express, TypeScript, Zod y Swagger.

**Datos:** PostgreSQL y Prisma ORM.

**Calidad:** ESLint, Prettier y Vitest.

## Empezar en local

### Requisitos

- Node.js **20.19 o superior** (versión del proyecto: `.nvmrc`).
- npm, incluido con Node.js.
- Docker Desktop o Docker Engine con Docker Compose.

### Instalación

```bash
git clone https://github.com/Confluens-team/Confluens.git
cd Confluens
cp .env.example .env
npm install
npm run db:up
npm run prisma:deploy -w @confluens/api
npm run prisma:seed -w @confluens/api
npm run dev
```

La aplicación queda disponible en:

| Servicio | Dirección |
| --- | --- |
| Sitio y panel web | [http://localhost:5173](http://localhost:5173) |
| Estado de la API | [http://localhost:3000/api/salud](http://localhost:3000/api/salud) |
| Documentación interactiva de la API | [http://localhost:3000/api/docs](http://localhost:3000/api/docs) |

El archivo `.env.example` contiene los valores necesarios para desarrollo local. Copialo como `.env` y no subas ese archivo al repositorio.

### Comandos útiles

```bash
npm run dev           # Web, API y paquete compartido en modo desarrollo
npm run build         # Compila todos los workspaces
npm run lint          # Ejecuta ESLint
npm run typecheck     # Verifica los tipos de TypeScript
npm run test          # Ejecuta las pruebas automatizadas
npm run db:down       # Detiene la base local
```

## Despliegue

La configuración del repositorio contempla **Neon** para PostgreSQL, **Render** para la API y **Vercel** para la web. La base local de Docker y las credenciales de producción se configuran por separado.

### 1. Base de datos en Neon

Crear una base PostgreSQL 16 en la región `sa-east-1` y configurar estas variables:

| Variable | Conexión | Uso |
| --- | --- | --- |
| `DATABASE_URL` | Pooled (el host incluye `-pooler`) | Conexión de la API en ejecución |
| `DIRECT_URL` | Directa (sin `-pooler`) | Migraciones de Prisma |

Para desplegar migraciones y cargar el catálogo inicial desde una terminal Bash:

```bash
DIRECT_URL="<url-directa>" npm run prisma:deploy -w @confluens/api
DATABASE_URL="<url-pooled>" npm run prisma:seed -w @confluens/api
```

El seed de una base remota carga el catálogo inicial. Para crear usuarios del personal, usar el comando interactivo; la contraseña se solicita en la terminal y se almacena como hash:

```bash
DATABASE_URL="<url-pooled>" npm run usuario:crear -w @confluens/api
```

### 2. API en Render

Crear un servicio desde el Blueprint del repositorio (`render.yaml`). Configurar `DATABASE_URL`, `DIRECT_URL` y `FRONTEND_URL` con la URL pública de Vercel. El Blueprint genera `JWT_SECRET` y define el health check en `/api/salud`.

El plan gratuito de Render puede suspender el servicio después de un período sin actividad; la primera solicitud posterior puede tardar en responder.

### 3. Web en Vercel

Importar el repositorio en Vercel y definir `VITE_API_URL` con la URL base de Render, sin `/api` al final. La configuración de build y las rutas de la SPA ya están declaradas en `vercel.json`.

Como ambas aplicaciones necesitan conocer la URL pública de la otra, el orden de configuración es:

1. Desplegar la web en Vercel para obtener su URL.
2. Configurar esa URL como `FRONTEND_URL` en Render y desplegar la API.
3. Configurar la URL de Render en `VITE_API_URL` en Vercel y volver a desplegar la web.

Las variables `VITE_*` se incorporan durante el build. Si cambiás `VITE_API_URL`, es necesario generar un nuevo despliegue.

## Documentación y contribución

- [Guía de documentación](docs/README.md): dónde encontrar cada tema del proyecto.
- [Dominio del negocio](docs/producto/dominio.md): entidades, estados y reglas de negocio.
- [Arquitectura](docs/tecnico/arquitectura.md): capas y límites entre módulos.
- [Modelo de datos](docs/tecnico/modelo-datos.md): esquema y relaciones principales.
- [Guía para contribuir](AGENTS.md): ramas, commits, convenciones y validaciones antes de abrir un PR.

Antes de proponer un cambio, revisá las convenciones y reglas de dominio vigentes. Los aportes se integran mediante pull request hacia `develop`.

## Equipo

Desarrollado por el equipo de **Confluens** como proyecto de tesis de **Analista en Sistemas (UTN)**, en colaboración con **Los Abuelos Servicios Gastronómicos SRL**.

---

<p align="center"><sub>Confluens · Organización clara para cada evento.</sub></p>
