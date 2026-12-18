/**
 * Cifrado por usuario (D9, opción A).
 *
 * - Cada persona tiene un par X25519. La clave pública se guarda en claro en su perfil:
 *   el servidor (y el bot) cifran con ella usando "sealed box" y pueden escribir pero no leer.
 * - La clave privada se guarda en el perfil cifrada con una clave derivada de la frase de
 *   resguardo del usuario (Argon2id + XSalsa20-Poly1305). El servidor nunca la ve en claro.
 * - En cada dispositivo, después de desbloquear con la frase, la clave privada queda en el
 *   almacenamiento local de ese navegador para no pedir la frase en cada uso.
 */
import sodium from "libsodium-wrappers-sumo";

/** Columnas de `perfiles`. Los bytea viajan por PostgREST como texto "\\x<hex>". */
export type ClavesGuardadas = {
  clave_publica: string;
  clave_privada_cif: string; // nonce || secretbox(privada)
  kdf_sal: string;
  kdf_params: { alg: "argon2id13"; ops: number; mem: number };
};

const B64 = () => sodium.base64_variants.ORIGINAL;
const LOCAL = (usuarioId: string) => `fp:clave-privada:${usuarioId}`;

async function listo() {
  await sodium.ready;
  return sodium;
}

export const aBytea = (b: Uint8Array) => "\\x" + sodium.to_hex(b);
export const deBytea = (t: string) => sodium.from_hex(t.startsWith("\\x") ? t.slice(2) : t);

async function derivar(frase: string, sal: Uint8Array, ops: number, mem: number) {
  const s = await listo();
  return s.crypto_pwhash(
    s.crypto_secretbox_KEYBYTES,
    frase,
    sal,
    ops,
    mem,
    s.crypto_pwhash_ALG_ARGON2ID13,
  );
}

/** Genera el par de claves y devuelve lo que se guarda en el perfil, más la privada en claro. */
export async function generarClaves(frase: string) {
  const s = await listo();
  const par = s.crypto_box_keypair();
  const sal = s.randombytes_buf(s.crypto_pwhash_SALTBYTES);
  const nonce = s.randombytes_buf(s.crypto_secretbox_NONCEBYTES);
  const ops = s.crypto_pwhash_OPSLIMIT_MODERATE;
  const mem = s.crypto_pwhash_MEMLIMIT_MODERATE;
  const clave = await derivar(frase, sal, ops, mem);
  const cif = s.crypto_secretbox_easy(par.privateKey, nonce, clave);
  const juntos = new Uint8Array(nonce.length + cif.length);
  juntos.set(nonce);
  juntos.set(cif, nonce.length);
  const guardadas: ClavesGuardadas = {
    clave_publica: aBytea(par.publicKey),
    clave_privada_cif: aBytea(juntos),
    kdf_sal: aBytea(sal),
    kdf_params: { alg: "argon2id13", ops, mem },
  };
  return { guardadas, privada: s.to_base64(par.privateKey, B64()) };
}

/** Descifra la clave privada con la frase. Lanza si la frase no es correcta. */
export async function abrirClavePrivada(frase: string, g: ClavesGuardadas) {
  const s = await listo();
  const clave = await derivar(frase, deBytea(g.kdf_sal), g.kdf_params.ops, g.kdf_params.mem);
  const juntos = deBytea(g.clave_privada_cif);
  const n = s.crypto_secretbox_NONCEBYTES;
  const privada = s.crypto_secretbox_open_easy(juntos.slice(n), juntos.slice(0, n), clave);
  return s.to_base64(privada, B64());
}

export function recordarEnDispositivo(usuarioId: string, privada: string) {
  localStorage.setItem(LOCAL(usuarioId), privada);
}

export function clavePrivadaDelDispositivo(usuarioId: string) {
  return typeof window === "undefined" ? null : localStorage.getItem(LOCAL(usuarioId));
}

export function olvidarEnDispositivo(usuarioId: string) {
  localStorage.removeItem(LOCAL(usuarioId));
}

/** Cifra un objeto para su dueño (devuelve bytea para `detalle_cif`) (cualquiera con la clave pública puede hacerlo). */
export async function cifrarPara(clavePublica: string, datos: unknown) {
  const s = await listo();
  const sellado = s.crypto_box_seal(
    s.from_string(JSON.stringify(datos)),
    deBytea(clavePublica),
  );
  return aBytea(sellado);
}

/** Descifra un objeto propio. */
export async function descifrar<T = unknown>(clavePublica: string, privada: string, cif: string) {
  const s = await listo();
  const abierto = s.crypto_box_seal_open(
    deBytea(cif),
    deBytea(clavePublica),
    s.from_base64(privada, B64()),
  );
  return JSON.parse(s.to_string(abierto)) as T;
}

/** Cifra un archivo (comprobante) para su dueño. */
export async function cifrarArchivoPara(clavePublica: string, datos: Uint8Array) {
  const s = await listo();
  return s.crypto_box_seal(datos, deBytea(clavePublica));
}

/** Descifra un archivo propio. */
export async function descifrarArchivo(clavePublica: string, privada: string, datos: Uint8Array) {
  const s = await listo();
  return s.crypto_box_seal_open(datos, deBytea(clavePublica), s.from_base64(privada, B64()));
}
