# Finanzas en Pareja

Aplicación web para organizar las finanzas del hogar entre dos personas: primero lo común, después lo personal, con el detalle individual cifrado para su dueño.

Especificación: ver la *Especificación técnica v2* del proyecto.

## Stack

Next.js (App Router) + TypeScript + Tailwind · Supabase (Postgres con RLS, Auth con doble factor obligatorio) · libsodium para el cifrado por usuario · Vercel.

## Correr en local

```bash
cp .env.example .env.local   # completar la clave publicable de Supabase
npm install
npm run dev
```

## Qué incluye

- **Ingreso con doble factor obligatorio (TOTP).** Sin sesión `aal2` el middleware no deja pasar y la base no devuelve datos.
- **Claves de cifrado por usuario** (`src/lib/cifrado`): par X25519; la privada se guarda cifrada con una frase de resguardo (Argon2id + XSalsa20-Poly1305). Lo individual se cifra con *sealed box*: cualquiera puede escribirle al dueño, solo el dueño lee.
- **Diseño de la maqueta** "Finanzas en Pareja": menú lateral, tarjetas, colores neutros por persona.
- **Web instalable** en el celular (manifiesto e íconos): en iPhone, Compartir → "Agregar a inicio".
- **Puesta en marcha**: claves, hogar, cuentas, medios de pago, ingresos, gastos fijos, categorías y reglas.
- **Bandeja**: carga y confirmación de gastos (familiar o individual, reintegrable, spot/fijo/cuotas, fuente de fondos, proyecto, foto del ticket). En lo individual, comercio, motivo, categoría y ticket van cifrados.
- **Inicio**: ingresos del mes, "primero lo común" y el disponible individual total por persona.
- **Ajustes**: vinculación del bot de Telegram con un enlace de un solo uso.
- **Bot de Telegram** (`supabase/functions/telegram`): carga por texto ("45000 nafta ypf visa"), cada gasto nace privado y su dueño elige "Hogar" o "Mío"; comandos `/mes`, `/yo`, `/ayuda`.
- **Cotización MEP diaria** (`supabase/functions/cotizacion-mep`), con DolarApi como fuente por defecto.

## Puesta en producción

1. Aplicar `supabase/migrations/20261218000000_comprobantes_y_telegram.sql`.
2. Vercel: importar el repositorio y cargar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_TELEGRAM_BOT`.
3. Supabase Auth: URL del sitio = la de Vercel; redirección `https://<sitio>/auth/confirmar`.
4. Telegram: crear el bot con @BotFather y cargar los secretos de la función:
   ```bash
   supabase secrets set TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 24)
   supabase functions deploy telegram --no-verify-jwt
   supabase functions deploy cotizacion-mep
   curl "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     -d url=https://keggorihkxojmeklnoyp.supabase.co/functions/v1/telegram \
     -d secret_token=<TELEGRAM_WEBHOOK_SECRET> -d allowed_updates='["message","callback_query"]'
   ```
5. Programar la cotización con pg_cron (días hábiles, 18:00 de Buenos Aires).

## Privacidad

- Montos visibles para ambos; el detalle de lo individual solo en los dispositivos de su dueño.
- El bot puede escribir cifrado para el dueño, pero no leerlo. Un gasto cargado por Telegram nace individual y privado hasta que su dueño lo pasa al hogar.
- De las tarjetas solo se guardan los últimos 4 dígitos. La frase de resguardo nunca sale del navegador.
