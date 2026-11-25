# Hackerland-Desk — Contexto del proyecto

> Archivo de memoria del proyecto. Resume **qué es, qué se decidió, bajo qué
> reglas y en qué punto vamos**, para dar contexto rápido al abrir una nueva
> sesión. Mantener breve y factual. Última actualización: 2026-11-24 (noche)

## Qué es
Panel de administración para una empresa de **telecomunicaciones** (ISP en Honduras). Incluye
gestión de clientes, mesa de trabajo (helpdesk) y control de suscripciones/pagos
del servicio. Plataforma dedicada a revisión de problemas de internet de los clientes y de
los equipos propios (red basada en **MikroTik**; integración/reportería más adelante).
Pensado para crecer: a futuro aceptará imágenes/adjuntos y descargas (PDF). Se permiten
elementos alusivos a telecom (íconos de señal, etc.). Casi todo lo ingresa el admin.

## Stack (decidido)
- **Framework:** Next.js 16.4.5 (App Router), React 19.3. `next.config.ts` tiene **`cacheComponents: true`**, **`partialPrefetching: true`**, `experimental.agentFeedback: true` y la regla de `turbopack` que procesa los `.css` con `@tailwindcss/turbopack` → **no se cambian** (ver reglas abajo).
- **Lenguaje:** TypeScript
- **Estilos:** Tailwind CSS (v4 — se configura desde `globals.css`; no hay `tailwind.config` ni `postcss.config`: los `.css` los procesa `@tailwindcss/turbopack` desde `next.config.ts`)
- **Linter:** ESLint
- **Base de datos:** PostgreSQL en **Neon** (región AWS US East, conexión con `-pooler`). Extensión **`unaccent`** activa (migración `0008`) para buscar sin tildes.
- **ORM:** Drizzle — `drizzle-orm` 0.45 + `pg` (driver TCP estándar) + `drizzle-kit` 0.31
- **Validación:** Zod v4 **en el servidor** (dentro de Server Actions); en el cliente solo HTML (`required`, `type="email"`, `min`…). Los esquemas de Zod se escriben **a mano** (funciona bien; `drizzle-zod` ya no es necesario).
- **Mutaciones:** Server Actions. Lecturas: directo con Drizzle en componentes de servidor.
- **Autenticación:** Better Auth 1.7 ✅ funcionando (local y Vercel) + adaptador Drizzle + plugin `username` (usuario y contraseña al inicio; correo/verificación después) + plugin `admin` + `nextCookies`. **Roles: solo los de Better Auth, `admin` y `user`** (no se crean roles propios en `user.role`).
- **Permisos por módulo (decidido, se implementa después de los módulos):** plugin **`organization`** de Better Auth con **`dynamicAccessControl`** (roles guardados en la base, tabla `organizationRole`, creados desde la app). Ver "Roles y permisos".
- **Hosting app (inicial):** Vercel ✅ desplegado
- **Archivos (futuro):** object storage (ej. Cloudflare R2), NUNCA en la base
- **Tema claro/oscuro:** `next-themes` ✅ en uso
- **UI interactiva:** Headless UI (`@headlessui/react` 2.2: `Dialog`, `Menu`, `Popover`, `CloseButton`) + Heroicons (`@heroicons/react` 2.2, estilo `24/outline`) ✅. Animaciones con la prop `transition` + variantes `data-closed:` / `data-enter:` / `data-leave:` de Tailwind v4.
- **Scripts en terminal:** `tsx` (devDependency) para correr archivos `.ts` sueltos (seeds).

## Convenciones y restricciones
- **Idioma:** ver sección "Idioma del código" (técnico en inglés, lo visible en español; `lang="es"`).
- **Estructura:** sin carpeta `src/`; el código vive en la raíz (`app/`, `components/`, `db/`, `lib/`).
- **Alias de imports:** `@/` apunta a la raíz (ej. `@/components/Logo`, `@/db`, `@/lib/auth`).
- **Componentes reutilizables** en `components/` (raíz). Regla: lo que se repite y es fijo (logo, barra) → `layout.tsx` o componente; lo único de una pantalla → su `page.tsx`. Los componentes del panel van en `components/dashboard/`.
- **Interactividad:** todo componente con estado/clics necesita `"use client"` al inicio (por defecto los componentes corren en el servidor).
- **Metadata solo en componentes de servidor:** `page.tsx`/`layout.tsx` sin `"use client"`; lo interactivo va en componentes aparte.
- **Un solo `<main>` por página:** lo pone el layout del grupo (`<main className="flex flex-1 flex-col">`; en el panel lo pone `DashboardPanel`); las páginas usan `<section className="flex flex-1 flex-col p-8">`, no `min-h-screen`.
- **Imágenes:** fotos/raster en `public/images/` (nombres en minúsculas, sin espacios; Vercel distingue mayúsculas). Logos/íconos SVG → componentes en `components/`. Favicon → `app/icon.svg`.
- **Portabilidad (importante):** debe ser fácil migrar de Vercel/Neon a un VPS.
  - Config sensible en variables de entorno, nada hardcodeado. En Vercel se cargan en *Settings → Environment Variables* (aplican solo a despliegues nuevos → si se cambia una variable sin cambiar código: *Deployments → ⋯ → Redeploy*).
  - Usar el **driver TCP estándar de Postgres (`pg`)**, NO el driver serverless de Neon (evita lock-in).
  - Evitar funciones exclusivas de Vercel. Next corre con `next start` como server Node normal.
  - Lo que se configura en la base (ej. extensiones) va **como migración** en `drizzle/`, no a mano en Neon, para que `db:migrate` lo recree en otro servidor.
  - Deploy a VPS (futuro): vía Docker. **Kubernetes NO** (sobredimensionado).
- **Archivos binarios:** nunca en la base; solo URL + metadatos.
- **Cuentas de plataformas de desarrollo** (Vercel, Neon, etc.): entrar siempre con **GitHub**.

### Reglas por `cacheComponents` (IMPORTANTE para todo código nuevo)
- Con `cacheComponents`, Next arma cada página por adelantado ("static shell"). Todo lo que depende de la petición (`headers()`, `cookies()`, sesión, consultas a la DB, `params`, `searchParams`) **va dentro de `<Suspense>`**.
- **Nunca** leer la sesión (`getSession`/`requireSession`) en el cuerpo de un `layout.tsx` o `page.tsx`. Patrón: layout/página **no async** + componente hijo `async` envuelto en `<Suspense fallback={...}>`. `redirect()` y `notFound()` funcionan dentro de `Suspense`.
- `params` y `searchParams` son **promesas**: la página (no async) se las pasa al hijo async dentro de `Suspense`, y el hijo hace `await`.
- **No usar** `export const instant = false` (solo vuelve la ruta bloqueante; da error "Blocking Route" en `better-call … verifySignature`). `connection()` tampoco quita la necesidad de `Suspense`.
- Guía oficial incluida en el proyecto: `node_modules/next/dist/docs/01-app/02-guides/authentication-with-cache-components.md`.
- **`proxy.ts` ✅:** revisión rápida con `getSessionCookie` de `better-auth/cookies` (solo mira si existe la cookie, no consulta la base). Con cookie: `/` → `/dashboard`. Sin cookie: `/dashboard/*` → `/auth/login`. `matcher: ["/", "/dashboard/:path*"]`. **No** redirige `/auth/*` por cookie (con una cookie vencida haría un bucle); ahí decide `RedirectIfSignedIn`. El proxy no reemplaza la verificación real (`SessionGuard`, `requireSession()` en cada Server Action).
- **`usePathname()` / `useSearchParams()` en componentes de cliente** pueden suspender → envolver en `<Suspense>`. Por eso `DashboardNavigation` trae su propio `Suspense`, y `SearchBox`/`FilterSelect` van dentro de `<Suspense fallback={<SearchBoxFallback/>}>`.
- **Piezas que leen la sesión dentro de un componente de cliente:** el layout (servidor) las arma dentro de `<Suspense>` y se las pasa como prop ya renderizadas (ej. `userMenu` de `DashboardPanel`).
- **Llamar una Server Action desde un menú de Headless UI:** desde `onClick` con `startTransition(() => accion())`, no con `<form>`.
- **`new Date()` en el servidor** solo después de leer algo dinámico (sesión, `searchParams`), dentro de `Suspense` (ej. fecha de hoy en "Nuevo servicio").
- Futuro opcional: `'use cache: private'` para la lectura de sesión; `'use cache'` para catálogos (`getLocations`).
- **Antes de subir:** correr `npm run build` en local. `npm run dev` no prearma páginas, así que estos errores solo aparecen en el build (y en Vercel).

## Variables de entorno (`.env` en la raíz, ignorado por `.gitignore`)
- `DATABASE_URL` → URL de Neon con `-pooler`, sin comillas. Local: termina en `?sslmode=verify-full&channel_binding=require`. En Vercel: `?sslmode=require`. ⚠️ Cuidar que haya **un solo `?`**: con `??` `drizzle-kit migrate` falla **en silencio** (se queda en "Using 'pg' driver" sin el mensaje de éxito).
- `BETTER_AUTH_SECRET` → ⚠️ **de momento es un valor provisional** (`better-auth-secret`). Antes de producción: generar uno real con `openssl rand -base64 32` y usar otro distinto en Vercel.
- `BETTER_AUTH_URL` → `http://localhost:3000` en local; en Vercel `https://hackerland-desk.vercel.app` (sin barra final).
- ✅ Las tres cargadas en Vercel (*Settings → Environment Variables*, entorno Production).

## Colores en uso (elegidos por el dueño)
- Fondo claro: `#FFFFFF` · texto `#171717` (`:root` en `globals.css`)
- Fondo oscuro: `#222222` · texto `#FFFFFF` (`.dark`)
- Barra (estilo GitHub): `--nav` claro `#f0f2f5` / oscuro `#161b22`; `--nav-border` claro `#59636e` / oscuro `#9198a1` (registradas en `@theme` como `bg-nav`, `border-nav-border`; también `bg-background`, `text-foreground`)
- Azul de marca ("-Desk", foco de inputs, enlaces en modo oscuro): `#11B6F0`
- Botón principal: `#005595` con texto blanco, hover `#004477` (también color de enlaces en modo claro)
- Inputs: fondo blanco, texto `neutral-900`, borde `neutral-300`
- Estados (`Badge`): verde = activo/instalado, ámbar = suspendido, rojo = dañado, azul = en bodega, gris = cancelado/inactivo. Botones de eliminar en rojo (`red-600`).

## Deploy y Git
- Repo: `github.com/owensinuhe/hackerland-desk` (privado). Rama `main`.
- Vercel: workspace `owensinuhe` (plan Hobby). URL: https://hackerland-desk.vercel.app/
- La app de Vercel en GitHub tiene acceso solo a este repo.
- **Cada `git push` a `main` redespliega solo.** Si el build falla en Vercel, sigue en línea la última versión buena.
- Alias `git subir "mensaje"` (add + commit + push): ✅ funciona y es la forma habitual de guardar y subir.
- El dueño maneja Git por su cuenta: **no darle sugerencias de Git**.
- Avisos CRLF→LF de Git en Windows: normales, ignorar.
- Error `EPERM` al renombrar carpetas en VS Code: detener `npm run dev` (Ctrl + C) y reintentar.

## Modelo mental ya entendido
### Next (App Router)
- Carpeta dentro de `app/` = ruta/URL. Archivo `page.tsx` = página visible de esa ruta.
- `layout.tsx` = plantilla que envuelve su página y todo lo anidado debajo; recibe la página en la prop `children`.
- El nombre de la función es libre; obligatorio: `export default` y que el archivo se llame `page.tsx`/`layout.tsx`.
- React da las piezas (componentes, props, children); Next da las reglas (rutas por carpeta, page/layout).
- `npm run build` genera la versión de producción en `.next` (no se sube a Git; Vercel hace su propio build).
- **Route groups** `(nombre)`: agrupan rutas con su propio layout sin aparecer en la URL. Una carpeta **sin** paréntesis sí aparece en la URL.
- `[id]` = segmento dinámico (`/dashboard/customers/15`). `?q=…&page=2` = `searchParams` (búsqueda, filtros, paginación).
- Archivos especiales en `app/`: `icon.svg` = favicon.
- Providers de cliente (ThemeProvider) envuelven `children` en el layout raíz.
- Props con valor por defecto y render condicional.
- **Server Action con `.bind(null, id)`:** la página del servidor "pega" el id a la acción (ej. `updatePlan.bind(null, plan.id)`) y se la pasa al formulario de cliente.
- **`useActionState(action, {})`:** el formulario recibe lo que devuelve la acción (errores, valores escritos, `ok`). React reinicia los campos no controlados a su `defaultValue` al terminar, por eso la acción devuelve `values` y el formulario usa `values = state.values ?? initialValues`.
- **`refresh()` de `next/cache`** (solo en Server Actions): vuelve a cargar la página actual; se usa en las acciones de los modales en vez de `redirect`.

### Base de datos
- Dos "mundos": **la app** usa `db/index.ts` (en cada request); **drizzle-kit** usa `drizzle.config.ts` (solo al crear/cambiar tablas, desde la terminal).
- `Pool` de `pg` = conexiones reutilizables. El truco de `globalThis` evita abrir un pool nuevo en cada recarga de `npm run dev`.
- Flujo de cambios en tablas: editar `db/schema/*.ts` → `npm run db:generate` (crea `drizzle/000X_*.sql`) → `npm run db:migrate` (lo aplica en Neon). Ver datos: `npm run db:studio`. `db:migrate` debe terminar con mensaje de éxito; si no lo muestra, falló (revisar `DATABASE_URL`).
- **Migración personalizada** (algo que drizzle-kit no detecta, ej. una extensión): `npx drizzle-kit generate --custom --name=<nombre>` crea el `.sql` vacío → escribir el SQL → `npm run db:migrate`.
- **Relaciones (`relations`) no son migración:** solo existen en TypeScript para consultar con `with`; no se corre `db:generate`.
- Cada archivo nuevo de `db/schema/` se agrega también al objeto `schema` de `db/index.ts`.
- Better Auth necesita sus tablas (`user`, `session`, `account`, `verification`).
- `route.ts` = ruta que devuelve datos (API). `[...all]` atrapa cualquier sub-ruta.
- La carpeta `drizzle/` (migraciones) es parte del proyecto: es el historial para recrear la base en otro servidor. Neon guarda qué migraciones se aplicaron en el esquema `drizzle`, tabla `__drizzle_migrations`.
- **Conceptos usados en el esquema:** `generatedAlwaysAsIdentity()`; `pgEnum`; `numeric(10,2)` para dinero (Drizzle lo devuelve como **texto**, ej. `"650.00"`); columnas `date` llegan como texto `"2026-11-24"`; `inet`/`macaddr` llegan como texto; `onDelete` `restrict` / `cascade` / `set null`; índice único parcial; `check`; `relations` + `relationName`.
- **Errores de Postgres que se atrapan:** `23505` = valor repetido (restricción o índice único; `err.constraint` trae el nombre). Drizzle envuelve el error de `pg` → revisar `err.cause`.
- **Ciclos de imports en `db/schema/`:** `plans.ts` usa `equipmentType` de `network.ts` al cargar, así que `network.ts` **no puede importar** `services.ts` ni `devices.ts`. Las relaciones de `sites` y `equipment_models` viven en `devices.ts` (último eslabón). Cuando una relación inversa crearía ciclo, se consulta aparte (ej. servicios de un cliente: `db.query.services.findMany({ where: customerId })`).
- **Seeds = upsert:** `insert … onConflictDoUpdate(...)` dentro de `db.transaction`.

## Arquitectura de carpetas
```
hackerland-desk/
├─ app/
│  ├─ layout.tsx               ← raíz: <html suppressHydrationWarning>, ThemeProvider, metadata
│  ├─ (app)/                   ← panel protegido (requiere sesión)
│  │  ├─ layout.tsx            ← <DashboardPanel userMenu={…}> + <Suspense><SessionGuard>
│  │  ├─ actions.ts            ← `logout`
│  │  └─ dashboard/
│  │     ├─ page.tsx           → /dashboard ("Tablero") — reservado para reportería, NO se toca
│  │     ├─ plans/             ✅ page (lista) · actions · new · [id]/edit
│  │     ├─ customers/         ✅ page (lista+buscador) · actions · new · [id] (ficha) · [id]/edit
│  │     ├─ network/           ✅ page (lista) · actions · new · [id] (ficha) · [id]/edit
│  │     ├─ equipment/         ✅ page (aparatos+buscador+filtros) · actions · new · [id]/edit · models/page
│  │     └─ services/          ✅ page (lista+buscador+filtro) · actions · new (?customer=ID) · [id] (ficha) · [id]/edit
│  ├─ api/auth/[...all]/route.ts
│  ├─ icon.svg · globals.css
│  ├─ (public)/                ← layout (RedirectIfSignedIn + NavigationGuest) · page (Hero)
│  └─ auth/                    ← layout · login (page + actions) · forgot-password
├─ components/                 ← Logo, NavigationGuest, Hero, ThemeProvider, ThemeToggle, LoginForm, RedirectIfSignedIn
│  └─ dashboard/
│     ├─ (panel)   DashboardPanel, DashboardNavigation, MobileSidebar, UserMenu, NotificationPanel
│     ├─ (compartidos) FormControls, FormDialog, DeleteButton, MunicipalitySelect, AddressFields,
│     │                SearchBox, FilterSelect, Pagination, Badge, DetailCard, EquipmentTabs
│     └─ (por módulo) PlanForm, CustomerForm, AddressDialog, SiteForm, DeviceForm,
│                     EquipmentModelDialog, ServiceForm, AssignDeviceDialog
├─ db/
│  ├─ index.ts                 ← Pool pg + drizzle + objeto `schema`
│  └─ schema/                  ← auth, locations, customers, network, plans, services, tickets, devices
├─ drizzle/                    ← migraciones 0000 … 0008 + meta/
├─ lib/
│  ├─ auth.ts · session.ts     ← Better Auth · getSession()/requireSession()
│  ├─ form-utils.ts            ← FormState, readFields, optionalText, isUniqueViolation
│  ├─ format.ts                ← formatLempiras, formatDate, formatDay, textos y colores de enums
│  ├─ coordinates.ts           ← coordinatesField (Zod), formatCoordinates, mapsUrl
│  ├─ locations.ts             ← tipos Department/Municipality/Locations + getLocations()
│  └─ search.ts                ← SearchParams, PAGE_SIZE, first, searchTerm, pageNumber, oneOf, linkParams, escapeLike, onlyDigits
├─ scripts/                    ← seed-admin.ts, seed-locations.ts, data/locations.json
├─ public/images/              ← hero.jpg
├─ proxy.ts · drizzle.config.ts · .env
```
- La barra NO va en el layout raíz: cada grupo decide su barra (público, auth, panel).
- **Los módulos del panel cuelgan de `/dashboard/...`**: así `proxy.ts` protege todo con un solo prefijo. Con sesión no se puede ver nada público ni de `auth`; la única salida es **Cerrar sesión**, que lleva a `/`.
- Todo lo nuevo de autenticación (ej. `reset-password`) va dentro de `app/auth/`.
- Archivos fuera del proyecto (en `Documents/Proyectos/Hackerland/`): `SAT15-JUN-2023.pdf` y `Departramentos Municipios.xlsx`, usados para armar `locations.json`.

## Estado actual de los archivos
### Base (sin cambios de fondo)
- `app/layout.tsx`, `app/globals.css`, layouts `(public)` y `auth`, `Hero`, `NavigationGuest`, login (`page`, `actions`, `LoginForm`), `forgot-password` (sin lógica), `api/auth/[...all]`, `lib/session.ts`, `(app)/layout.tsx`, `(app)/actions.ts` (`logout`), `proxy.ts`, `RedirectIfSignedIn`, `DashboardPanel`, `DashboardNavigation`, `MobileSidebar`, `UserMenu`, `NotificationPanel`, `db/index.ts`, `drizzle.config.ts`, `package.json`, seeds y `lib/auth.ts` → igual que en la sesión del 2026-11-23 (detalle en el historial de "Hecho").
- `UserMenu` → opciones **Cambiar contraseña** (`/dashboard/change-password`) y **Administrar roles** (`/dashboard/roles`, solo admin): **todavía 404**.

### Piezas compartidas (2026-11-24)
- `lib/form-utils.ts` → `FormState<F>` (`ok`, `error`, `fieldErrors`, `values`), `readFields(formData, FIELDS)`, `optionalText(max)` (Zod: "" → null), `isUniqueViolation(err, "constraint")`.
- `lib/format.ts` → `formatLempiras`, `formatDate` (timestamp, hora de Honduras), `formatDay` (columna `date`, leída en UTC para no correrse un día), etiquetas en español de todos los enums (`equipmentTypeLabels`, `serviceStatusLabels`, `deviceStatusLabels`, `ticketCategoryLabels`, `ticketPriorityLabels`, `ticketStatusLabels`) y colores (`serviceStatusTones`, `deviceStatusTones`).
- `lib/coordinates.ts` → `coordinatesField`: un solo campo donde se **pega lo que copia Google Maps** (`15.50417, -88.02500`) → `{ latitude, longitude }`; vacío → null; valida que caiga dentro de Honduras (detecta coordenadas invertidas). `formatCoordinates(lat, lng)` (para editar) y `mapsUrl(lat, lng)` (enlace "Ver en el mapa").
- `lib/locations.ts` → `getLocations()` trae departamentos y municipios ordenados con `localeCompare("es")` (solo servidor, dentro de `Suspense`).
- `lib/search.ts` → ayudas para listas: `SearchParams`, `PAGE_SIZE = 25`, `searchTerm`, `pageNumber`, `oneOf` (filtro válido o se ignora), `linkParams`, `escapeLike`, `onlyDigits(column)`.
- `components/dashboard/FormControls.tsx` → `inputClass`, `labelClass`, `submitClass`, `cancelClass`, `FieldError`.
- `FormDialog.tsx` → marco de modal (Headless UI `Dialog`): fondo, título, ✕. Desmonta el contenido al cerrar → el formulario empieza limpio cada vez.
- `DeleteButton.tsx` → botón rojo (o solo ícono 🗑 con `iconOnly`) + modal de confirmación. La acción no recibe nada (`deleteX.bind(null, id)`): si redirige se va; si devuelve `{}` cierra el modal; si devuelve `{ error }` lo muestra.
- `MunicipalitySelect.tsx` → departamento → municipio; al editar deduce el departamento del código del municipio (`0501` → `05`). Devuelve dos celdas para la cuadrícula del formulario.
- `AddressFields.tsx` → campos de dirección (municipio, colonia, sector, referencia, coordenadas); los usan `CustomerForm` (al crear) y `AddressDialog`.
- `SearchBox.tsx` (+ `SearchBoxFallback`) → busca mientras se escribe (300 ms), guarda `?q=` en la URL con `router.replace`, conserva otros filtros, vuelve a página 1.
- `FilterSelect.tsx` → filtro desplegable (`?status=`, `?type=`), mismo mecanismo que `SearchBox`.
- `Pagination.tsx` → "Mostrando 1–25 de N" + Anterior / Siguiente conservando búsqueda y filtros.
- `Badge.tsx` → etiqueta de estado con color (`green`, `amber`, `red`, `blue`, `gray`).
- `DetailCard.tsx` → recuadro de ficha (título + botón opcional) y `DetailItem` (fila etiqueta/valor, "—" si vacío).

### Módulos terminados (2026-11-24)
- **Planes** → lista (activos primero, por precio), `new`, `[id]/edit` con `PlanForm` (nombre, precio, bajada/subida, cantidad LAN y TV, casilla Activo). `createPlan`/`updatePlan` guardan plan + `plan_equipment` en transacción (al editar se borran y reinsertan los equipos). Nombre repetido → `plans_name_unique`. **No se borran**: se desactivan. **Desactivar no se bloquea** aunque haya servicios: desactivar = ya no se vende a clientes nuevos; los servicios existentes conservan su plan y su `agreed_price`. La lista aún tiene su propio formato de lempiras y etiquetas Activo/Inactivo (funciona; se puede pasar a `lib/format` + `Badge`).
- **Clientes** → lista con **buscador** (nombre sin tildes palabra por palabra con `unaccent` + `ILIKE`; DNI y teléfonos comparando solo dígitos si se escriben 4 o más), paginación y columna Ver/Editar. `new` (cliente + primera dirección con coordenadas) → redirige a la **ficha**. `[id]/edit` (solo datos del cliente). **Ficha** `[id]`: datos de contacto, direcciones (agregar/editar en modal `AddressDialog`, "Ver en el mapa"), **servicios del cliente** con botón "Nuevo servicio", Editar y Eliminar (solo si nunca tuvo servicios; las direcciones se borran en cascada). Acciones: `createCustomer`, `updateCustomer`, `deleteCustomer`, `createAddress`, `updateAddress`. DNI repetido → `customers_dni_unique`.
- **Red / Nodos** (`/dashboard/network`) → lista (por nombre, con servicios vigentes y enlace al mapa; sin buscador porque son pocos), `new`, `[id]/edit` con `SiteForm` (nombre, municipio, descripción, coordenadas). **Ficha**: datos + mapa, equipos del nodo, servicios conectados. Eliminar solo sin servicios, equipos ni tickets. Nombre repetido → `sites_name_unique`.
- **Equipos** (`/dashboard/equipment`) → pestañas **Aparatos** / **Modelos** (`EquipmentTabs`).
  - **Modelos** (`/models`): tipo, marca, modelo; crear/editar en modal (`EquipmentModelDialog`), eliminar solo sin aparatos; no se puede cambiar el tipo si ya tiene aparatos. Repetido → `equipment_models_brand_model_unique`.
  - **Aparatos**: lista con buscador (código, serie, MAC sin importar separadores, IP), filtros Tipo y Estado, paginación. `new` y `[id]/edit` con `DeviceForm`. MAC en cualquier formato → se guarda `aa:bb:cc:dd:ee:ff`. Código/MAC repetidos → `devices_code_unique` / `devices_mac_unique`. **No se borran**: estado Dañado.
  - **Reglas de ubicación** (en `resolvePlacement`): WAN instalado → nodo obligatorio; LAN/TV instalado → solo se asigna desde Servicios (aquí se conserva o se retira); En bodega/Dañado → sin ubicación.
- **Servicios** (`/dashboard/services`) → lista con buscador (nombre del cliente, IP, N.º) y filtro Estado. **Se crean desde la ficha del cliente** (`/new?customer=ID`; sin cliente muestra cómo hacerlo). `ServiceForm`: dirección (solo las del cliente), plan (al elegirlo llena el precio pactado, editable), nodo, IP, fecha de instalación; estado solo al editar (todo servicio nace Activo). Al crear solo planes activos; al editar también el actual. **Al cancelar**: los equipos vuelven a bodega y la IP queda libre. IP repetida entre servicios vigentes → índice `services_ip_unique`. **Ficha**: contrato (plan, precio pactado vs. precio del plan, equipos incluidos, fecha), conexión (nodo, IP, dirección + mapa), **equipos asignados** (modal `AssignDeviceDialog` con LAN/TV en bodega; 🗑 retira y devuelve a bodega). **No se borran**: estado Cancelado.

## Base de datos — modelo implementado ✅
Todas las tablas propias usan `id` = `integer` identity (salvo los catálogos con código oficial), `created_at` y `updated_at` (`$onUpdate`). Nombres de tablas, columnas y valores de enums en **inglés**.

**Auth (Better Auth):** `user` (personal del panel; `role` = `admin` | `user`), `session`, `account`, `verification`.
→ Los clientes del ISP se llaman **`customers`**. Los clientes NO inician sesión.
→ Better Auth **exige email en cada usuario** aunque se entre con username. Empleados sin correo → uno interno (ej. `tecnico1@hackerland.local`).

**Catálogos (`locations.ts`)** — ✅ cargados: `departments` (18, `code` char(2)), `municipalities` (298, `code` char(4), `department_code`).

**Clientes (`customers.ts`)** — `customers` (`first_name`, `last_name`, `dni` único opcional, `phone`, `phone2`, `email`); `addresses` (`customer_id` cascade, `municipality_code`, `sector`, `neighborhood`, `reference`, `latitude`, `longitude`). Relaciones: customer ↔ addresses, address → municipality.

**Red (`network.ts`)** — enum `equipment_type` (`lan`, `tv`, `wan`); `sites` (`name` único, `municipality_code`, `description`, coordenadas); `equipment_models` (`type`, `brand`, `model`; único marca+modelo). **Sus relaciones están en `devices.ts`** (`sitesRelations`: municipio, servicios, equipos; `equipmentModelsRelations`: aparatos) para evitar el ciclo de imports.

**Planes (`plans.ts`)** — `plans` (`name` único, `price`, `download_mbps`, `upload_mbps`, `active`); `plan_equipment` (`plan_id` cascade, `type`, `quantity`; único plan+tipo).

**Servicios (`services.ts`)** — enum `service_status` (`active`, `suspended`, `cancelled`); `services` (`customer_id`, `plan_id`, `address_id` restrict, `site_id` opcional restrict, `ip` inet, `status`, `agreed_price`, `installed_at` date). Índice único parcial `services_ip_unique` (IP no repetida entre no cancelados). La app valida que la dirección sea del mismo cliente.

**Helpdesk (`tickets.ts`)** — enums `ticket_category`, `ticket_priority`, `ticket_status`, `ticket_event_type`; `tickets` (`title`, `description`, `category`, `priority`, `status`, `service_id`/`site_id` restrict, `device_id` set null, `assigned_to`, `created_by`, `resolved_at`, `closed_at`); `ticket_events` (solo inserción). Código visible `HD-00123` se arma con el id. Futuro: `ticket_attachments`.

**Equipos (`devices.ts`)** — enum `device_status` (`in_stock`, `installed`, `damaged`); `devices` (`model_id` restrict, `code` único, `mac` macaddr única, `serial_number`, `ip`, `status`, `service_id` set null **o** `site_id` set null). `check`: no ambos a la vez; si `installed` debe tener uno.

**Migraciones:** `0000` … `0007` tablas; **`0008_unaccent`** = `CREATE EXTENSION IF NOT EXISTS unaccent;` ✅ aplicada.

**Cardinalidad:** un cliente → varias direcciones y varios servicios; un servicio → varios equipos y varios tickets; un nodo → varios servicios, equipos WAN y tickets. **Pagos se colgarán de `services`** (futuro, sin diseñar).

**MikroTik (supuesto de trabajo):** enlace **por MAC** (`devices.mac`); por ahora la IP se llena a mano. Falta confirmar cómo controla el MikroTik velocidad y cortes (PPPoE, colas por IP, leases DHCP por MAC, Hotspot).

**Geolocalización:** coordenadas en la **dirección** y en el **nodo**; el servicio toma su ubicación de su `address_id`. Se piden pegando lo que copia Google Maps. Mapa general: al final.

**Flujo de llenado (probado 2026-11-24):** Planes → Nodos → Equipos (modelos → aparatos: WAN instalados en su nodo, LAN/TV en bodega) → Cliente + dirección → desde su ficha **Nuevo servicio** (plan, nodo, IP) → en la ficha del servicio **Asignar equipo** → todo se ve cruzado en las fichas de cliente, servicio y nodo, y en la lista de Equipos.

## Roles y permisos (decidido 2026-11-23, se implementa después de los módulos)
- **`user.role` (plugin `admin`)**: solo `admin` y `user`.
- **Permisos por módulo**: plugin **`organization`** con `dynamicAccessControl: { enabled: true }`. Una sola organización ("Hackerland"); el admin crea roles desde la app y marca por módulo ver/crear/editar/eliminar (y acciones propias: asignar, cerrar, suspender…). Roles en `organizationRole`; en código solo la lista de módulos y acciones (`createAccessControl` en `lib/permissions.ts`).
- Requisito del dueño: al asignar o cambiar el rol de un usuario, poder **personalizar por módulo** si puede **ver**, **crear**, **editar** o **eliminar**.
- Se hace **al final**. Por verificar: si `hasPermission` requiere membresía y organización activa en la sesión.
- Filtrar `DashboardNavigation` **y** verificar en el servidor en cada página y Server Action: `requireSession()` se reemplaza por algo como `requirePermission("<m>", "create")` en los mismos puntos.

## Hecho
- 2026-11-04: barra superior, modo oscuro, favicon, grupo `auth` con login y recuperar contraseña.
- 2026-11-09: Hero; barra estilo GitHub; modelo de datos aprobado; Neon; Drizzle conectado; primera migración; Better Auth instalado.
- 2026-11-10: esquema de Better Auth migrado; `/api/auth/[...all]`; seed del admin; login con Server Action + Zod; `lib/session.ts`; grupo `(app)` protegido; variables en Vercel; arreglo del build con `cacheComponents` (sesión dentro de `Suspense`).
- 2026-11-18: `proxy.ts` + `RedirectIfSignedIn`; `logout`; Headless UI + Heroicons; panel (`DashboardPanel`, `DashboardNavigation`, `MobileSidebar`, `UserMenu`, `NotificationPanel`).
- 2026-11-23: regla "Idioma del código"; rutas del menú en inglés; decidido el camino de permisos; `locations.json` + seed.
- 2026-11-24 (mañana/tarde): modelo de datos completo migrado (`0002` … `0007`); Clientes primera versión; lista de Planes; plantilla única de módulos.
- **2026-11-24 (noche):** piezas compartidas (`form-utils`, `format`, `coordinates`, `locations`, `search`, `FormControls`, `FormDialog`, `DeleteButton`, `MunicipalitySelect`, `AddressFields`, `SearchBox`, `FilterSelect`, `Pagination`, `Badge`, `DetailCard`); **Planes**, **Clientes** (estandarizado + buscador + direcciones con coordenadas + ficha con servicios), **Red / Nodos**, **Equipos** (modelos + aparatos) y **Servicios** terminados; extensión `unaccent` (`0008`); relaciones de `sites`/`equipment_models` en `devices.ts`. **Ejercicio completo de carga de datos probado y aprobado por el dueño.**

## Plantilla de módulos (DEFINITIVA — seguirla en todos los módulos)
**Regla principal:** cada módulo se construye **completo en una sola pasada** (lista + crear + editar + ficha y modales si los lleva). Lo transversal queda para el final: roles/permisos, mapa y reportería.

### Archivos de cada módulo `<m>` (ej. `plans`, entidad `Plan`)
```
app/(app)/dashboard/<m>/
├─ page.tsx          → LISTA. No async; <Suspense><XList searchParams/></Suspense>; botón "Nuevo …".
│                      Si hay muchos registros: SearchBox + FilterSelect (en un <Suspense fallback={<SearchBoxFallback/>}>),
│                      count() + findMany con limit/offset (PAGE_SIZE) y <Pagination/>. Columna de acciones 👁 / ✏️.
├─ actions.ts        → "use server". Zod schema + FIELDS + `export type XFormState = FormState<Field>`.
│                      createX(_prev, formData) · updateX(id, _prev, formData) · deleteX(id) si aplica.
│                      Todas empiezan con requireSession(). Página propia → redirect(…, RedirectType.replace)
│                      (crear → normalmente a la ficha). Modal → refresh() + return { ok: true }.
│                      Borrar → revisar dependencias antes y devolver { error } con un mensaje claro.
├─ new/page.tsx      → <XForm action={createX} initialValues={…} submitLabel="Guardar …"/>
│                      (Suspense solo si carga catálogos o lee searchParams)
└─ [id]/
   ├─ page.tsx       → FICHA (si el módulo la lleva): params dentro de <Suspense>; id /^\d{1,9}$/ → notFound();
   │                   DetailCard + DetailItem; Editar + DeleteButton en el encabezado; consultas en Promise.all.
   └─ edit/page.tsx  → <XForm action={updateX.bind(null, id)} initialValues={datos actuales como texto} submitLabel="Guardar cambios"/>
components/dashboard/XForm.tsx   → "use client"; UN solo formulario para crear Y editar.
                                   Props: action, initialValues, submitLabel (+ cancelHref, catálogos).
                                   useActionState(action, {}); values = state.values ?? initialValues.
components/dashboard/XDialog.tsx → formularios cortos: botón + FormDialog + formulario interno que
                                   envuelve la acción y llama onClose() cuando devuelve ok.
```
- **Página propia** para formularios grandes (cliente, servicio, ticket nuevo, nodo, aparato); **modal** para cortos (dirección, modelo, asignar equipo, comentar / cambiar estado / reasignar ticket).
- Valores iniciales siempre **como texto** (`null` → `""`, números con `String()`, casilla marcada = `"on"`).
- Restricciones únicas → `isUniqueViolation(err, "<nombre>")`; el error va debajo del campo. Nombre real: revisar `drizzle/000X_*.sql`.
- Textos de enums, fechas y lempiras → `lib/format.ts`. Estados → `Badge`.
- Enlaces a rutas de módulos que aún no existen se dejan puestos (dan 404 hasta construir el módulo); así no se vuelve a tocar el archivo.

### Qué lleva cada módulo
| Módulo | Estado | Pantallas | Borrar |
|---|---|---|---|
| **Planes** | ✅ | lista, `new`, `[id]/edit` | No: `active = false` |
| **Clientes** | ✅ | lista+buscador, `new`, ficha, `[id]/edit`, modal Dirección | Solo sin servicios |
| **Red / Nodos** | ✅ | lista, `new`, ficha, `[id]/edit` | Solo sin servicios, equipos ni tickets |
| **Equipos** | ✅ | aparatos (buscador+filtros), `new`, `[id]/edit`; `/models` con modal | Aparato: Dañado; modelo: solo sin aparatos |
| **Servicios** | ✅ | lista+buscador+filtro, `new?customer=ID`, ficha, `[id]/edit`, modal Asignar equipo | No: Cancelado |
| **Tickets** | ⏳ | lista (filtros estado/prioridad/asignado), `new`, ficha con historial (`ticket_events`), `[id]/edit`; modales comentar, cambiar estado, reasignar (cada uno inserta un `ticket_event`) | No: Cerrado |
| **Usuarios** (admin) | ⏳ | lista, `new`, `[id]/edit` (`auth.api.createUser` / plugin admin) | Bloquear (`banned`) |
| **Cambiar contraseña** | ⏳ | `/dashboard/change-password` | — |
| **Pagos** | 🔲 sin diseñar | se cuelgan de `services` | — |

## Próximo paso (retomar aquí)
1. **Tickets** (completo según la plantilla). Al terminarlo: sección **Tickets** en las fichas de cliente, servicio y nodo (botón "Abrir ticket" con el servicio/nodo ya elegido).
2. **Usuarios** y **Cambiar contraseña** (y entonces cambiar la contraseña del admin).
3. **Pagos**: primero diseñar el modelo (cobros mensuales por servicio, pagos, saldo) antes de programar.
4. Al final: **Roles y permisos**, **mapa** (servicios y nodos), **reportería** en `/dashboard`.

Módulos (rutas en inglés, nombres visibles en español):
| Módulo | Ruta | Tablas |
|---|---|---|
| Inicio (Tablero) | `/dashboard` | lectura (reportería, más adelante) |
| Clientes | `/dashboard/customers` | `customers`, `addresses` |
| Servicios | `/dashboard/services` | `services`, `devices` |
| Tickets (Mesa de ayuda) | `/dashboard/tickets` | `tickets`, `ticket_events` |
| Red / Nodos | `/dashboard/network` | `sites`, `devices` |
| Equipos (inventario) | `/dashboard/equipment` (+ `/models`) | `equipment_models`, `devices` |
| Planes | `/dashboard/plans` | `plans`, `plan_equipment` |
| Reportería | `/dashboard/reports` | — |
| Pagos | `/dashboard/payments` | futuro |
| Usuarios (personal) | `/dashboard/users` | `user` |
| Cambiar contraseña | `/dashboard/change-password` | `account` |
| Administrar roles | `/dashboard/roles` | `organizationRole` (futuro) |

Departamentos/municipios no son módulo: catálogo para listas desplegables.

## Pendientes por decidir / hacer
- [ ] `DashboardNavigation`: corregir `shrñink-0` → `shrink-0` en el ícono (revisar si sigue)
- [ ] `UserMenu`: dejar `roleLabels` solo con `admin` y `user`
- [ ] `db/schema/tickets.ts`: mover el comentario `// falla de un nodo` a la línea de `siteId` (cosmético)
- [ ] Lista de Planes: pasar a `formatLempiras`/`equipmentTypeLabels` de `lib/format` y `Badge` (cosmético, funciona)
- [ ] Buscadores: si crecen mucho los datos, índices `pg_trgm` para `ILIKE` (hoy no hace falta)
- [ ] Selects largos (equipos en bodega al asignar, servicios al abrir ticket): si crecen, cambiar por un buscador dentro del modal
- [ ] Mapa de servicios/nodos (al final, junto con reportería); más adelante elegir el punto en un mapa en vez de pegar coordenadas
- [ ] Confirmar cómo controla el MikroTik la velocidad/cortes → definir la llave real del enlace
- [ ] Seed/importación de equipos, MAC e IP desde el Excel del dueño (el módulo Equipos ya está listo)
- [ ] Reemplazar `BETTER_AUTH_SECRET` provisional (local y Vercel) por uno real: `openssl rand -base64 32`
- [ ] Cambiar la contraseña del admin cuando exista **Cambiar contraseña**
- [ ] **Roles y permisos** con el plugin `organization`; filtrar menú + verificar en servidor
- [ ] Igualar `DATABASE_URL` de Vercel a la local (`?sslmode=verify-full&channel_binding=require`) → *Redeploy*
- [ ] Notificaciones reales (ej. ticket asignado) → `AppNotification[]` a `NotificationPanel` desde el servidor, dentro de `<Suspense>`
- [ ] Diseñar **Pagos / suscripciones**
- [ ] Borrar archivo sobrante `.git/stale-index-lock-claude`
- [ ] Integración con MikroTik (lectura de MAC/IP, reportería)
- [ ] Modelo multi-cliente / multitenancy (el plugin `organization` ya deja la base)
- [ ] Storage concreto para adjuntos
- [ ] Dónde vive Postgres en desarrollo (de momento: Neon directo; opción futura: rama de Neon o Docker local)
- [ ] Optimizar imagen del hero (~1920 px de ancho)
- [ ] Favicon simplificado — opcional
- [ ] Activar verificación en dos pasos en GitHub
- [ ] Reescribir `README.md` en español
- [ ] Más adelante: aprender ramas de Git
- [x] Variables en Vercel · seed de ubicaciones · modelo de datos completo
- [x] Planes, Clientes, Red / Nodos, Equipos, Servicios (2026-11-24)
- [x] `drizzle-zod`: descartado por ahora (los esquemas a mano funcionan bien)

## Archivos de instrucciones (AGENTS.md / CLAUDE.md)
- `AGENTS.md` solo tiene el bloque que genera `next dev`. **No se toca**: el desarrollo es a mano, no con agentes.
- No hay `CLAUDE.md`.

## Modo de trabajo
- El asistente **orienta, da código y sugerencias**; el dueño hace los cambios de código a mano.
- **Por módulo, en bloque:** el dueño prefiere recibir **todos los archivos de un módulo juntos** (numerados, con ruta exacta y si son nuevos o reemplazan) para ir viendo cómo queda, y al final una lista corta de **prueba**. Para piezas delicadas o decisiones, ir paso a paso y esperar "sigamos".
- Cuando se arregla algo, dar la solución correcta y completa de una vez (sin idas y vueltas).
- **Seguir la "Plantilla de módulos"**: cada archivo nuevo sale ya en su forma final. **No** pedir cambios en archivos ya creados salvo que sea indispensable; si lo es, avisarlo antes y explicar por qué.
- **Mismo estándar en todos los módulos:** si un módulo viejo quedó distinto (formularios, estilos, búsqueda), se estandariza.
- Al cambiar un archivo existente, **entregar el archivo completo** para reemplazar e indicar la ruta exacta.
- Antes de dar código, **revisar el código real** de la carpeta del proyecto (desde la app de escritorio de Claude) y no suponer que se aplicó lo que se mandó. **Pocos comandos** y sin procesos en segundo plano: una revisión rápida por paso basta.
- **`STACK.md` solo se actualiza al terminar la sesión:** el asistente entrega el `.md` completo y el dueño lo copia a mano.
- Terminal: **Git Bash** (MINGW64).
- Explicaciones cortas, salvo que se pida profundizar.
- No dar recomendaciones de colores salvo que se pidan. No dar sugerencias de Git.
- VS Code: los avisos en `globals.css` sobre `@custom-variant`/`@theme` no son errores.

## Idioma del código (regla, 2026-11-23)
- **Todo lo técnico va en inglés**: rutas/links, carpetas, archivos, componentes, variables, funciones, tablas, columnas y valores de enums.
- **Lo que ve el usuario sigue en español** (textos, títulos, botones, mensajes de error; `lang="es"`).
- Excepción: los valores de `user.role` son los de Better Auth (`admin`, `user`).