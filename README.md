# ♠️ Casino Royale — Blackjack 21 Multijugador

Plataforma modular de casino privado para jugar **Blackjack 21 multijugador con amigos**, diseñada para **Vercel + Next.js + Tailwind CSS + Supabase**, y preparada para escalar fácilmente a futuros minijuegos (Ruleta Europea, Texas Hold'em, Rocket Crash).

## ✨ Características implementadas

- **Hub de Minijuegos Modular (`src/games/registry.ts`)**: Arquitectura lista para añadir nuevos juegos reutilizando salas, perfiles y estilo visual.
- **Blackjack 21 Reglas Completas de Las Vegas**:
  - Zapato de 6 mazos con rebarajado automático al 75% de penetración.
  - **Pedir (Hit)**, **Plantarse (Stand)**, **Doblar (Double Down)**, **Dividir (Split)** y **Seguro (Insurance 2:1)**.
  - Pago **3:2** en Blackjack natural.
  - Apuesta lateral **Perfect Pairs** (Par Mixto 6:1, Par de Color 12:1, Par Perfecto 25:1).
  - Atajos de teclado en tu turno: `H` (Pedir), `S` (Plantarse), `D` (Doblar), `P` (Dividir).
- **Motor Autoritativo Anti-Trampa**:
  - El zapato y la carta oculta del crupier se almacenan en `casino_room_secrets` (sin acceso para `anon` ni `authenticated` vía RLS).
  - Toda validación de turnos, cartas y pagos ocurre en los Route Handlers de Next.js.
- **Experiencia Social para Amigos**:
  - Salas privadas con código de 6 letras y botón de **Copiar enlace de invitación**.
  - Hasta **5 asientos** por mesa + opción de añadir **Bots con estrategia básica** para practicar o rellenar la mesa.
  - **Reacciones flotantes en vivo** (🔥, 🤑, 🍀, 😱, 💀, 👏) vía Supabase Realtime Broadcast.
  - **Ranking de la mesa** (ganancia neta de la sesión, victorias y Blackjacks).
  - **Efectos de sonido sintetizados** con Web Audio API (sin archivos externos, con botón de silencio).
- **Modo Cero-Configuración**: Si aún no configuras Supabase, la app funciona automáticamente en **Modo Local** para probarla y jugar de inmediato.

## 🚀 Desarrollo local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## 🗄️ Configuración de Supabase (Multijugador en Tiempo Real)

1. Crea un proyecto en [Supabase](https://supabase.com).
2. Abre **SQL Editor** y ejecuta el archivo [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql).
3. Copia `.env.example` a `.env.local` y pega tus credenciales:

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
```

## ▲ Despliegue en Vercel

1. Sube este repositorio a GitHub.
2. Importa el repositorio en [Vercel](https://vercel.com).
3. Añade las 3 variables de entorno (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
4. Haz clic en **Deploy** y comparte el enlace con tus amigos.
