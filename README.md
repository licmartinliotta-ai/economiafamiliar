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

## Qué incluye esta etapa

- **Ingreso y alta** con email y contraseña.
- **Doble factor obligatorio (TOTP).** El middleware no deja pasar de `/doble-factor` sin sesión `aal2`; la base, además, no devuelve datos sin `aal2`.
- **Claves de cifrado por usuario** (`src/lib/cifrado`): par X25519; la privada se guarda en `perfiles` cifrada con una frase de resguardo (Argon2id + XSalsa20-Poly1305) y queda en el dispositivo después de desbloquearla. Lo individual se cifra con *sealed box*: cualquiera puede escribirle al dueño, solo el dueño puede leer.
- **Puesta en marcha** (`/puesta-en-marcha`): claves → hogar (crear o sumarse con código) → cuentas → medios de pago → ingresos fijos → acuerdos y umbrales.
- **Inicio** mínimo, que avisa si falta definir el ahorro común mensual objetivo.

## Privacidad

- El saldo inicial de una cuenta individual no compartida se guarda cifrado (`saldo_inicial_cif`).
- De las tarjetas solo se guardan los últimos 4 dígitos.
- La frase de resguardo nunca sale del navegador.
