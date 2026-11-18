# Hackerland-Desk — Contexto del proyecto

> Archivo de memoria del proyecto. Resume **qué es, qué se decidió, bajo qué
> reglas y en qué punto vamos**, para dar contexto rápido al abrir una nueva
> sesión. Mantener breve y factual. Última actualización: 2026-11-18

## Qué es
Panel de administración para una empresa de **telecomunicaciones** (ISP en Honduras). Incluye
gestión de clientes, mesa de trabajo (helpdesk) y control de suscripciones/pagos
del servicio. Plataforma dedicada a revisión de problemas de internet de los clientes y de
los equipos propios (red basada en **MikroTik**; integración/reportería más adelante).
Pensado para crecer: a futuro aceptará imágenes/adjuntos y descargas (PDF). Se permiten
elementos alusivos a telecom (íconos de señal, etc.). Casi todo lo ingresa el admin.

## Stack (decidido)
- **Framework:** Next.js 16.4.5 (App Router), React 19.3. `next.config.ts` tiene **`cacheComponents: true`** y **`partialPrefetching: true`** → **no se cambian** (ver reglas abajo).
- **Lenguaje:** TypeScript
- **Estilos:** Tailwind CSS (v4 — se configura desde `globals.css`, no hay archivo `tailwind.config`)
- **Linter:** ESLint
- **Base de datos:** PostgreSQL en **Neon** (región AWS US East, conexión con `-pooler`)
- **ORM:** Drizzle — `drizzle-orm` 0.45 + `pg` (driver TCP estándar) + `drizzle-kit` 0.31
- **Validación:** Zod v4 (instalado) **en el servidor** (dentro de Server Actions); en el cliente solo HTML (`required`, `type="email"`). Esquemas generados desde Drizzle (`drizzle-zod` con Drizzle 0.x).
- **Mutaciones:** Server Actions. Lecturas: directo con Drizzle en componentes de servidor.
- **Autenticación:** Better Auth 1.7 ✅ funcionando (local y Vercel) + adaptador Drizzle + plugin `username` (usuario y contraseña al inicio; correo/verificación después) + plugin `admin` (roles: admin, técnico, soporte) + `nextCookies`.
- **Hosting app (inicial):** Vercel ✅ desplegado
- **Archivos (futuro):** object storage (ej. Cloudflare R2), NUNCA en la base
- **Tema claro/oscuro:** `next-themes` ✅ en uso
- **UI interactiva:** Headless UI (`@headlessui/react` 2.2: `Dialog`, `Menu`, `Popover`, `CloseButton`) + Heroicons (`@heroicons/react` 2.2, estilo `24/outline`) ✅ instalados (2026-11-18). Animaciones con la prop `transition` + variantes `data-closed:` / `data-enter:` / `data-leave:` de Tailwind v4 (sin configurar nada).
- **Scripts en terminal:** `tsx` (devDependency) para correr archivos `.ts` sueltos (seeds).

## Convenciones y restricciones
- **Idioma de la app:** español (`lang="es"`).
- **Estructura:** sin carpeta `src/`; el código vive en la raíz (`app/`, `components/`, `db/`, `lib/`).
- **Alias de imports:** `@/` apunta a la raíz (ej. `@/components/Logo`, `@/db`, `@/lib/auth`).
- **Componentes reutilizables** en `components/` (raíz). Regla: lo que se repite y es fijo (logo, barra) → `layout.tsx` o componente; lo único de una pantalla → su `page.tsx`. Los componentes del panel van en `components/dashboard/`.
- **Interactividad:** todo componente con estado/clics necesita `"use client"` al inicio (por defecto los componentes corren en el servidor).
- **Metadata solo en componentes de servidor:** `page.tsx`/`layout.tsx` sin `"use client"`; lo interactivo va en componentes aparte.
- **Un solo `<main>` por página:** lo pone el layout del grupo (`<main className="flex flex-1 flex-col">`; en el panel lo pone `DashboardPanel`); las páginas usan `<section className="flex flex-1 ...">`, no `min-h-screen`.
- **Imágenes:** fotos/raster en `public/images/` (nombres en minúsculas, sin espacios; Vercel distingue mayúsculas). Logos/íconos SVG → componentes en `components/`. Favicon → `app/icon.svg`.
- **Portabilidad (importante):** debe ser fácil migrar de Vercel/Neon a un VPS.
  - Config sensible en variables de entorno, nada hardcodeado. En Vercel se cargan en *Settings → Environment Variables* (aplican solo a despliegues nuevos → si se cambia una variable sin cambiar código: *Deployments → ⋯ → Redeploy*).
  - Usar el **driver TCP estándar de Postgres (`pg`)**, NO el driver serverless de Neon (evita lock-in).
  - Evitar funciones exclusivas de Vercel. Next corre con `next start` como server Node normal.
  - Deploy a VPS (futuro): vía Docker. **Kubernetes NO** (sobredimensionado).
- **Archivos binarios:** nunca en la base; solo URL + metadatos.
- **Cuentas de plataformas de desarrollo** (Vercel, Neon, etc.): entrar siempre con **GitHub**.

### Reglas por `cacheComponents` (IMPORTANTE para todo código nuevo)
- Con `cacheComponents`, Next arma cada página por adelantado ("static shell"). Todo lo que depende de la petición (`headers()`, `cookies()`, sesión, consultas a la DB) **va dentro de `<Suspense>`**.
- **Nunca** leer la sesión (`getSession`/`requireSession`) en el cuerpo de un `layout.tsx` o `page.tsx`. Patrón: layout/página **no async** + componente hijo `async` envuelto en `<Suspense fallback={...}>` (ej. `SessionGuard`, `UserInfo`, `RedirectIfSignedIn`). `redirect()` funciona dentro de `Suspense`.
- **No usar** `export const instant = false` (solo vuelve la ruta bloqueante; da error "Blocking Route" en `better-call … verifySignature`). `connection()` tampoco quita la necesidad de `Suspense`.
- Guía oficial incluida en el proyecto: `node_modules/next/dist/docs/01-app/02-guides/authentication-with-cache-components.md`.
- **`proxy.ts` ✅ (2026-11-18):** revisión rápida con `getSessionCookie` de `better-auth/cookies` (solo mira si existe la cookie, no consulta la base). Con cookie: `/` → `/dashboard`. Sin cookie: `/dashboard/*` → `/auth/login`. `matcher: ["/", "/dashboard/:path*"]`. **No** redirige `/auth/*` por cookie: con una cookie vencida haría un bucle `/dashboard` ↔ `/auth/login`; ahí decide `RedirectIfSignedIn` (verificación real). El proxy no reemplaza la verificación real (`SessionGuard`, `requireSession()` en cada Server Action).
- **`usePathname()` en componentes de cliente** puede suspender en rutas con parámetros dinámicos no prearmados (ej. `/dashboard/clientes/[id]`) y romper el build → envolver en `<Suspense>`. Por eso `DashboardNavigation` trae su propio `Suspense` (fallback: el mismo menú sin resaltar).
- **Piezas que leen la sesión dentro de un componente de cliente:** el layout (servidor) las arma dentro de `<Suspense>` y se las pasa como prop ya renderizadas (ej. `userMenu` de `DashboardPanel`).
- **Llamar una Server Action desde un menú de Headless UI:** desde `onClick` con `startTransition(() => accion())`, no con `<form>` (el menú se desmonta al hacer clic y el formulario podría no enviarse).
- Futuro opcional: `'use cache: private'` para la lectura de sesión.
- **Antes de subir:** correr `npm run build` en local. `npm run dev` no prearma páginas, así que estos errores solo aparecen en el build (y en Vercel).

## Variables de entorno (`.env` en la raíz, ignorado por `.gitignore`)
- `DATABASE_URL` → URL de Neon con `-pooler`, sin comillas. Local: termina en `?sslmode=verify-full&channel_binding=require` (se cambió de `require` a `verify-full` para quitar el aviso de `pg`). En Vercel: `?sslmode=require`. ⚠️ Cuidar que haya **un solo `?`**: el 2026-11-10 había `??` y `drizzle-kit migrate` falló **en silencio** (se quedaba en "Using 'pg' driver" sin el mensaje de éxito).
- `BETTER_AUTH_SECRET` → ⚠️ **de momento es un valor provisional** (`better-auth-secret`). Antes de producción: generar uno real con `openssl rand -base64 32` y usar otro distinto en Vercel.
- `BETTER_AUTH_URL` → `http://localhost:3000` en local; en Vercel `https://hackerland-desk.vercel.app` (sin barra final).
- ✅ Las tres cargadas en Vercel (*Settings → Environment Variables*, entorno Production).

## Colores en uso (elegidos por el dueño)
- Fondo claro: `#FFFFFF` · texto `#171717` (`:root` en `globals.css`)
- Fondo oscuro: `#222222` · texto `#FFFFFF` (`.dark`)
- Barra (estilo GitHub): `--nav` claro `#f0f2f5` / oscuro `#161b22`; `--nav-border` claro `#59636e` / oscuro `#9198a1` (registradas en `@theme` como `bg-nav`, `border-nav-border`)
- Azul de marca ("-Desk", foco de inputs): `#11B6F0`
- Botón principal: `#005595` con texto blanco, hover `#004477`
- Inputs: fondo blanco, texto `neutral-900`, borde `neutral-300`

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
- **Route groups** `(nombre)`: agrupan rutas con su propio layout sin aparecer en la URL. Una carpeta **sin** paréntesis sí aparece en la URL (ej. `auth/login` → `/auth/login`).
- Archivos especiales en `app/`: `icon.svg` = favicon (Next lo detecta por su nombre).
- Providers de cliente (ThemeProvider) envuelven `children` en el layout raíz.
- Props con valor por defecto (`showLogin = true`) y render condicional (`{showLogin && (...)}`).

### Base de datos
- Dos "mundos": **la app** usa `db/index.ts` (en cada request); **drizzle-kit** usa `drizzle.config.ts` (solo al crear/cambiar tablas, desde la terminal).
- `Pool` de `pg` = conexiones reutilizables. El truco de `globalThis` evita abrir un pool nuevo en cada recarga de `npm run dev`.
- Flujo de cambios en tablas: editar `db/schema/*.ts` → `npm run db:generate` (crea `drizzle/000X_*.sql`) → `npm run db:migrate` (lo aplica en Neon). Ver datos: `npm run db:studio`. `db:migrate` debe terminar con mensaje de éxito; si no lo muestra, falló (revisar `DATABASE_URL`).
- Better Auth necesita sus tablas (`user`, `session`, `account`, `verification`); el aviso "Drizzle schema mismatch / Missing tables" significa que faltan en la base o que no se pasó `schema`.
- `route.ts` = ruta que devuelve datos (API), como `page.tsx` pero sin página. `[...all]` atrapa cualquier sub-ruta.
- La carpeta `drizzle/` (migraciones) es parte del proyecto: es el historial para recrear la base en otro servidor. Neon guarda qué migraciones se aplicaron en el esquema `drizzle`, tabla `__drizzle_migrations`.

## Arquitectura de carpetas
```
hackerland-desk/
├─ app/
│  ├─ layout.tsx               ← raíz: <html suppressHydrationWarning>, ThemeProvider, metadata
│  ├─ (app)/                   ← panel protegido (requiere sesión)
│  │  ├─ layout.tsx            ← <DashboardPanel userMenu={<Suspense><CurrentUserMenu/></Suspense>}> + <Suspense><SessionGuard>
│  │  ├─ actions.ts            ← Server Actions del panel: `logout`
│  │  └─ dashboard/page.tsx    → /dashboard  ("Tablero": Hola, nombre · rol)
│  ├─ api/auth/[...all]/route.ts ← toNextJsHandler(auth): todas las rutas /api/auth/*
│  ├─ icon.svg                 ← favicon (copia del logo)
│  ├─ globals.css
│  ├─ (public)/
│  │  ├─ layout.tsx            ← <Suspense><RedirectIfSignedIn/> + NavigationGuest (con botón "Iniciar sesión")
│  │  └─ page.tsx              → /   (renderiza <Hero />)
│  ├─ auth/                    ← SIN paréntesis
│  │  ├─ layout.tsx            ← <Suspense><RedirectIfSignedIn/> + NavigationGuest showLogin={false}
│  │  ├─ login/page.tsx        → /auth/login
│  │  ├─ login/actions.ts      ← Server Action `login` (Zod + signInUsername)
│  │  └─ forgot-password/page.tsx → /auth/forgot-password
├─ components/                 ← Logo, NavigationGuest, Hero, ThemeProvider, ThemeToggle, LoginForm, RedirectIfSignedIn
│  └─ dashboard/               ← DashboardPanel, DashboardNavigation, MobileSidebar, UserMenu, NotificationPanel
├─ db/
│  ├─ index.ts                 ← conexión (Pool pg + drizzle) → `import { db } from "@/db"`
│  └─ schema/
│     ├─ auth.ts               ← user, session, account, verification (generado por el CLI de Better Auth)
│     └─ locations.ts          ← departments, municipalities
├─ drizzle/                    ← migraciones: 0000_lazy_psynapse.sql, 0001_slimy_proemial_gods.sql (auth) + meta/
├─ lib/
│  ├─ auth.ts                  ← configuración de Better Auth
│  └─ session.ts               ← getSession() / requireSession()
├─ scripts/
│  └─ seed-admin.ts            ← crea el usuario admin (npm run db:seed-admin)
├─ public/images/              ← hero.jpg
├─ proxy.ts                    ← redirección rápida por cookie (ver reglas de cacheComponents)
├─ drizzle.config.ts
└─ .env
```
- La barra NO va en el layout raíz: cada grupo decide su barra (público, auth, panel).
- **Los módulos del panel cuelgan de `/dashboard/...`** (ej. `/dashboard/clientes` → `app/(app)/dashboard/clientes/page.tsx`): así `proxy.ts` protege todo con un solo prefijo. El logo del panel lleva a `/dashboard` (el "home" con sesión). Con sesión no se puede ver nada público ni de `auth`; la única salida es **Cerrar sesión**, que lleva a `/`.
- Todo lo nuevo de autenticación (ej. `reset-password`) va dentro de `app/auth/` y hereda su layout.

## Estado actual de los archivos
- `app/layout.tsx` → metadata `title: { template: "Hackerland - %s", default: "Hackerland" }`, `lang="es"`, `suppressHydrationWarning`, `<ThemeProvider>{children}</ThemeProvider>`.
- `app/globals.css` → `@custom-variant dark`, `:root` y `.dark` con `--background`, `--foreground`, `--nav`, `--nav-border`.
- `app/(public)/layout.tsx` y `app/auth/layout.tsx` → `<Suspense fallback={null}><RedirectIfSignedIn /></Suspense>` + `NavigationGuest` (en `auth` con `showLogin={false}`) + `<main>`. Con sesión → `/dashboard`.
- `app/(public)/page.tsx` → `return <Hero />`.
- `components/Hero.tsx` → `<section relative flex-1>` + `next/image` (`/images/hero.jpg`, `fill`, `object-cover`, `loading="eager"`, `fetchPriority="high"`) + capa `bg-black/50` + título y subtítulo. Imagen original muy pesada (18.8 MB, vertical) → pendiente optimizar a ~1920×1080 y renombrar a `hero.jpg`.
- `components/NavigationGuest.tsx` → `<header className="border-b border-nav-border bg-nav">`, `<nav>` `h-16` ancho completo `px-4 sm:px-6`. Logo + "Hackerland-Desk" → `/`; botón "Iniciar sesión" si `showLogin`; `<ThemeToggle />`.
- `app/auth/forgot-password` → formulario sin lógica.
- `app/auth/login/page.tsx` → **no async**; Logo + `<LoginForm />` + enlace a recuperar contraseña. La redirección si ya hay sesión la hace `app/auth/layout.tsx`.
- `app/auth/login/actions.ts` → `"use server"`; `login(_prev, formData)`: valida `username`/`password` con Zod, llama `auth.api.signInUsername` (la cookie la pone `nextCookies()`); `APIError` → "Usuario o contraseña incorrectos."; `redirect("/dashboard", RedirectType.replace)` **fuera** del try (`replace`: el login no queda en el historial y "Atrás" no regresa a él).
- `components/LoginForm.tsx` → `"use client"`, `useActionState(login, {})`; campos `username` (texto, "Usuario") y `password`; muestra error en rojo y "Entrando…" mientras envía.
- `app/api/auth/[...all]/route.ts` → `export const { GET, POST } = toNextJsHandler(auth)`. Prueba: `/api/auth/ok` → `{"ok":true}`.
- `lib/session.ts` → `getSession = cache(async () => auth.api.getSession({ headers: await headers() }))`; `requireSession()` redirige a `/auth/login` si no hay sesión. Usar en componentes hijos dentro de `Suspense` y en cada Server Action del panel.
- `app/(app)/layout.tsx` → **no async**; `<DashboardPanel userMenu={<Suspense fallback={<UserMenuSkeleton />}><CurrentUserMenu /></Suspense>}>` envolviendo `<Suspense><SessionGuard>{children}</SessionGuard></Suspense>`. `SessionGuard` y `CurrentUserMenu` (async) llaman `requireSession()`; gracias al `cache()` de `lib/session.ts` es una sola consulta por request. `UserMenuSkeleton` = círculo gris `size-8` mientras llega la sesión.
- `app/(app)/dashboard/page.tsx` → **no async**; título "Tablero" + `<Suspense><UserInfo /></Suspense>` ("Hola, {user.name} · rol: {user.role}").
- `app/(app)/actions.ts` → `"use server"`; `logout()`: `auth.api.signOut({ headers: await headers() })` (borra la sesión en la base y la cookie vía `nextCookies()`; no falla si no había sesión) → `redirect("/", RedirectType.replace)`.
- `proxy.ts` → ver reglas de `cacheComponents`.
- `components/RedirectIfSignedIn.tsx` → async; `if (await getSession()) redirect("/dashboard")`; devuelve `null`. Siempre dentro de `<Suspense>`.
- `components/dashboard/DashboardPanel.tsx` → `"use client"`; estado `sidebarOpen`; props `children` y `userMenu`. Escritorio: barra lateral fija (`lg:fixed lg:w-64`, `bg-nav`, logo → `/dashboard`) y contenido con `lg:pl-64`. Barra superior `h-16` sticky: ☰ y logo solo en celular; a la derecha `NotificationPanel`, `ThemeToggle`, `{userMenu}`. Pone el `<main>`.
- `components/dashboard/DashboardNavigation.tsx` → `"use client"`; arreglo `navigation` (nombre, ruta, ícono) con los 10 módulos; resalta el activo con `usePathname()` ("Inicio" solo en `/dashboard` exacto; los demás también en sus subrutas) dentro de su propio `Suspense`. Prop `onLinkClick` (la usa el menú móvil para cerrarse). Todavía sin filtro por rol.
- `components/dashboard/MobileSidebar.tsx` → `"use client"`; `Dialog` + `DialogBackdrop` + `DialogPanel` de Headless UI, `lg:hidden`, entra desde la izquierda; props `open`/`onClose`; cierra con ✕, Esc, tocando el fondo o al elegir un módulo.
- `components/dashboard/UserMenu.tsx` → `"use client"`; `Menu` de Headless UI; props `name`/`role`; avatar con iniciales (`#005595`), `roleLabels` (`admin` → Administrador, `tecnico`, `soporte`, `user`). **Cerrar sesión** → `startTransition(() => logout())` desde `onClick`; mientras tanto el botón se atenúa y dice "Cerrando sesión…".
- `components/dashboard/NotificationPanel.tsx` → `"use client"`; `Popover` con `anchor={{ to: "bottom end", gap: 8, padding: 8 }}` (no se sale de la pantalla en celular); prop `notifications?: AppNotification[]` (`id`, `title`, `description?`, `time` ya formateado en el servidor, `href?`, `read?`). Por ahora vacío → "No tienes notificaciones"; puntito `#11B6F0` si hay sin leer; las que llevan `href` usan `CloseButton as={Link}`.
- `db/index.ts` → Pool `pg` guardado en `globalThis` en desarrollo; `export const schema = { ...authSchema, ...locationsSchema }`; `export const db = drizzle(pool, { schema })`. No hay `db/schema/index.ts` a propósito (drizzle-kit lee toda la carpeta).
- `db/schema/auth.ts` → generado con `npx @better-auth/cli@latest generate --config lib/auth.ts --output db/schema/auth.ts --yes`. Incluye campos de `username` (`username`, `display_username`) y `admin` (`role`, `banned`, `ban_reason`, `ban_expires`, `impersonated_by`). ✅ Migrado a Neon (`0001`). Si se agregan plugins de Better Auth → regenerar + `db:generate` + `db:migrate`.
- `scripts/seed-admin.ts` → idempotente (si el correo existe no hace nada); pide la contraseña por terminal; `auth.api.createUser` con `role: "admin"` y `data: { username, displayUsername }`. ✅ Admin creado: usuario `owensinuhe`, correo del dueño, nombre "Administrador".
- `db/schema/locations.ts` → `departments` (PK `code` char(2), `name`) y `municipalities` (PK `code` char(4), `department_code` FK → departments, `name`). ✅ Migradas a Neon (vacías).
- `drizzle.config.ts` → `loadEnvConfig` de `@next/env` (carga `.env` sin instalar dotenv); `schema: "./db/schema"`, `out: "./drizzle"`, `dialect: "postgresql"`.
- `package.json` → scripts `db:generate`, `db:migrate`, `db:studio`, `db:seed-admin` (`tsx --env-file=.env scripts/seed-admin.ts`).
- `lib/auth.ts` → `betterAuth({ database: drizzleAdapter(db, { provider: "pg", schema }), emailAndPassword: { enabled: true, disableSignUp: true }, plugins: [username(), admin(), nextCookies()] })`. `nextCookies()` siempre al final. ✅ Funciona.

## Base de datos — modelo ✅ aprobado por el dueño (2026-11-09)
**Auth (Better Auth crea):** `user` (personal del panel, con rol), `session`, `account` (credenciales), `verification`.
→ Por eso los clientes del ISP se llaman **`customers`**, no `accounts`. Los clientes NO inician sesión.
→ Better Auth **exige email en cada usuario** aunque se entre con username. Admin = correo del dueño; técnicos sin correo → uno interno (ej. `tecnico1@hackerland.local`) hasta activar verificación por correo.

**Catálogos fijos (seed desde Excel del dueño — se verá después):**
- `departments` — PK = código oficial de 2 dígitos (ej. `05` Cortés), nombre. 18 registros. ✅ tabla creada
- `municipalities` — PK = código de 4 dígitos (ej. `0501` San Pedro Sula = depto `05` + municipio `01`), department_code FK, nombre. 298 registros. ✅ tabla creada
- Seed inicial también del usuario admin (correo del dueño, fijo).

**Clientes:**
- `customers` — first_name, last_name, phone, phone2, email, (DNI opcional). Sin IP (la IP es de la conexión, no de la persona).
- `addresses` — customer_id, municipality_code, sector, neighborhood, referencia, (lat/lng opcional). Un cliente puede tener varias.

**Red e infraestructura:**
- `sites` (nodos/torres/puntos de enlace propios) — nombre, municipio, ubicación. Los equipos WAN cuelgan de aquí. Permite saber qué clientes se afectan si cae un nodo.
- `equipment_models` — type (`lan` = equipo del cliente en su casa, `tv` = caja de TV, `wan` = infraestructura propia: Starlink, antenas, etc.), marca, modelo.
- `devices` (aparato físico, **una sola tabla** para lan/tv/wan) — model_id, **código interno** (identificador que el dueño ya usa en su Excel), **MAC (`macaddr`, única)** para vincular con MikroTik y sacar reportería, status (bodega/instalado/dañado), y ubicación: `service_id` (si es LAN/TV de cliente) **o** `site_id` (si es WAN).
- Los datos de telecom (MAC, IP) ya están validados en el MikroTik principal y en Excel del dueño.

**Planes y servicios:**
- `plans` — nombre, precio, megas_bajada, megas_subida, activo.
- `plan_equipment` — plan_id, type, cantidad incluida.
- `services` (contrato/enlace, centro del modelo) — customer_id, plan_id, address_id, **site_id** (de qué nodo se alimenta), **ip (`inet`)**, status (activo/suspendido/cancelado), precio_pactado (para que cambiar el precio del plan no altere contratos viejos), fecha_instalación.
- Cardinalidad: un cliente → varios servicios/enlaces (2, 3…); un servicio → varios equipos (ej. 5 cajas TV). Pagos se colgarán de `services`.

**Helpdesk:**
- `tickets` (incidencia = ticket, **una sola tabla**; no separar WAN/LAN en tablas distintas) — código visible (HD-00123), category (wan/lan/tv/otro), service_id (opcional, falla de un cliente), site_id (opcional, falla de infraestructura que afecta a muchos), device_id (opcional), priority, status, assigned_to → user, created_by, fechas.
- `ticket_events` (registro de etapas, solo inserción) — ticket_id, user_id, tipo (comentario/cambio de estado/reasignación/visita), estado_anterior, estado_nuevo, nota, fecha.
- Futuro: `ticket_attachments` (URL a R2).

**Orden de implementación:** 1) Drizzle + conexión Neon ✅ → 2) Better Auth (username + admin) + seed admin ✅ → 3) seed departamentos/municipios → 4) customers + addresses → 5) sites + equipos + planes → 6) services → 7) tickets + eventos.

## Hecho
- 2026-11-04: barra superior, modo oscuro, favicon, grupo `auth` con login y recuperar contraseña.
- 2026-11-09: Hero en la home; barra estilo GitHub; modelo de datos aprobado; Neon creado; Drizzle instalado y conectado (`db/index.ts`, `drizzle.config.ts`, scripts); primera migración aplicada (`departments`, `municipalities`); Better Auth instalado y `lib/auth.ts` creado.
- 2026-11-10: esquema de Better Auth generado y migrado (`0001`); `schema` pasado a Drizzle y al adaptador; ruta `/api/auth/[...all]`; seed del admin; login con Server Action + Zod + `LoginForm`; `lib/session.ts`; grupo `(app)` protegido con `/dashboard` movido ahí; variables cargadas en Vercel. **Problema resuelto:** el build fallaba por `cacheComponents` (sesión leída fuera de `<Suspense>`) → se pasó la lectura de sesión a componentes hijos dentro de `Suspense` (commit `8cd7695` "arreglo de login"). Login probado y funcionando en local y en Vercel.
- 2026-11-18: con sesión ya no se ve lo público (`proxy.ts` + `RedirectIfSignedIn` en los layouts `(public)` y `auth`); login con `RedirectType.replace`; Server Action `logout`; Headless UI + Heroicons instalados; panel armado con `DashboardPanel`, `DashboardNavigation`, `MobileSidebar`, `UserMenu` (con **Cerrar sesión**) y `NotificationPanel`; rutas de los módulos definidas bajo `/dashboard/...`.

## Próximo paso (retomar aquí)
**Páginas de los módulos:** crear `app/(app)/dashboard/<módulo>/page.tsx` con "Próximamente" para cada módulo del menú (hoy dan 404) y renovar el tablero `/dashboard`. Ya están hechos la barra lateral, el menú móvil, el menú de usuario con Cerrar sesión y la campana (ver Hecho 2026-11-18). Respetar las reglas de `cacheComponents`.

Módulos propuestos (según el modelo de datos aprobado):
| Módulo | Ruta | Qué se registra/edita | Tablas |
|---|---|---|---|
| Inicio (Tablero) | `/dashboard` | Resumen: tickets abiertos, servicios activos/suspendidos, nodos con fallas | lectura |
| Clientes | `/dashboard/clientes` | Clientes y sus direcciones | `customers`, `addresses` |
| Servicios | `/dashboard/servicios` | Contrato/enlace: plan, dirección, nodo, IP, estado, precio pactado, equipos | `services` |
| Tickets (Mesa de ayuda) | `/dashboard/tickets` | Abrir, asignar, cambiar estado, comentar, historial | `tickets`, `ticket_events` |
| Red / Nodos | `/dashboard/red` | Torres y puntos de enlace + equipos WAN | `sites` |
| Equipos (inventario) | `/dashboard/equipos` | Modelos LAN/TV/WAN y aparatos (código, MAC, estado, ubicación) | `equipment_models`, `devices` |
| Planes | `/dashboard/planes` | Nombre, precio, velocidades, equipos incluidos | `plans`, `plan_equipment` |
| Reportería | `/dashboard/reportes` | Solo consulta (futuro, MikroTik) | — |
| Pagos | `/dashboard/pagos` | Futuro | — |
| Usuarios (personal) | `/dashboard/usuarios` | Solo admin: crear técnicos/soporte, roles, bloquear | `user` |

Departamentos/municipios no son módulo: catálogo para listas desplegables.
Propuesta de visibilidad por rol (**por confirmar**): admin → todo; técnico → Tickets, Equipos, Red; soporte → Clientes, Servicios, Tickets.

Después: seed de departamentos/municipios → customers + addresses → … (ver orden de implementación); optimizar imagen del hero; (opcional) componentes `Input` y `Button`.

## Pendientes por decidir / hacer
- [ ] Reemplazar `BETTER_AUTH_SECRET` provisional (local y Vercel) por uno real: `openssl rand -base64 32` (al cambiarlo se cierran las sesiones abiertas)
- [ ] Cambiar la contraseña del admin (quedó escrita en un chat) cuando exista el módulo de Usuarios
- [ ] Confirmar qué módulos ve cada rol → luego filtrar `DashboardNavigation` por rol (ej. Usuarios solo admin) **y** proteger cada página/acción en el servidor (ocultar el enlace no basta)
- [ ] Crear los roles `tecnico` y `soporte` en Better Auth (el plugin `admin` por defecto solo trae `admin` y `user`); sus nombres visibles ya están en `roleLabels` de `UserMenu`
- [ ] Notificaciones reales (ej. ticket asignado): pasarle `AppNotification[]` a `NotificationPanel` desde el servidor, dentro de `<Suspense>` (mismo patrón que `userMenu`)
- [ ] Borrar archivo sobrante `.git/stale-index-lock-claude`
- [x] Cargar `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` en Vercel
- [ ] Seed de departamentos y municipios desde el Excel del dueño
- [ ] Integración con MikroTik (lectura de MAC/IP, reportería)
- [ ] Modelo multi-cliente / multitenancy
- [ ] Librería de componentes UI (por ahora: Headless UI + Heroicons para menús/diálogos; Tailwind para lo demás)
- [ ] Manejo de pagos / suscripciones
- [ ] Storage concreto para adjuntos
- [ ] Dónde vive Postgres en desarrollo (de momento: Neon directo; opción futura: rama de Neon o Docker local)
- [ ] Favicon simplificado — opcional
- [ ] Activar verificación en dos pasos en GitHub
- [ ] Reescribir `README.md` en español
- [ ] Más adelante: aprender ramas de Git

## Archivos de instrucciones (AGENTS.md / CLAUDE.md)
- Claude Code lee `AGENTS.md` de forma nativa (desde v2.1.277).
- Si existen `AGENTS.md` y `CLAUDE.md`, por defecto gana CLAUDE.md e ignora AGENTS.md.
- **Decisión:** mantener todo en `AGENTS.md` y NO crear `CLAUDE.md`. Si se necesita, que `CLAUDE.md` sea solo la línea `@AGENTS.md`.
- `AGENTS.md` debería referenciar este `STACK.md` como contexto de decisiones.

## Modo de trabajo
- El asistente **orienta, da código y sugerencias**; el dueño hace los cambios de código a mano.
- **Un paso a la vez:** dar un paso, esperar "sigamos" y continuar. No soltar varios pasos juntos.
- Cuando se arregla algo, dar la solución correcta y completa de una vez (sin idas y vueltas).
- Terminal: **Git Bash** (MINGW64).
- Explicaciones cortas (~5 líneas), salvo que se pida profundizar (el dueño a veces pide explicación más extensa de qué hace cada archivo).
- No dar recomendaciones de colores salvo que se pidan. No dar sugerencias de Git.
- VS Code: los avisos en `globals.css` sobre `@custom-variant`/`@theme` no son errores (se quitan con la extensión Tailwind CSS IntelliSense).