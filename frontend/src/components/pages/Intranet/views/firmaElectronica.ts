import type * as forgeTipos from 'node-forge';

export type FirmaGuardada = {
  id: string;
  nombre: string;
  vence: Date;
  certificados: string[]; // en base64; el primero es el del firmante
  clave: CryptoKey; // no exportable
};

const ALGORITMO = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

// ------------------------------------------------------------------ Firmas guardadas

const almacen = async <T>(modo: IDBTransactionMode, accion: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const bd = await new Promise<IDBDatabase>((ok, falla) => {
    const r = indexedDB.open('mhorizon-firmas', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('firmas', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => falla(r.error);
  });
  try {
    return await new Promise<T>((ok, falla) => {
      const t = bd.transaction('firmas', modo);
      const r = accion(t.objectStore('firmas'));
      t.oncomplete = () => ok(r.result);
      t.onerror = () => falla(t.error);
      t.onabort = () => falla(t.error);
    });
  } finally {
    bd.close();
  }
};

export const listarFirmas = () => almacen<FirmaGuardada[]>('readonly', (s) => s.getAll());

export const borrarFirma = (id: string) => almacen('readwrite', (s) => s.delete(id));

export async function firmar(firma: FirmaGuardada, atributosBase64: string): Promise<string> {
  const datos = Uint8Array.from(atob(atributosBase64), (c) => c.charCodeAt(0));
  const resultado = new Uint8Array(await crypto.subtle.sign(ALGORITMO, firma.clave, datos));
  return btoa(String.fromCharCode(...resultado));
}

// ------------------------------------------------------------------ Agregar una firma

export async function agregarFirma(archivo: File, contrasena: string): Promise<FirmaGuardada> {
  const firma = await abrirP12(archivo, contrasena);
  try {
    await almacen('readwrite', (s) => s.put(firma));
  } catch {
    throw new Error('Este navegador no permitió guardar la firma. No use una ventana de incógnito.');
  }
  // Pide al navegador que no la borre por falta de espacio
  await navigator.storage?.persist?.().catch(() => false);
  return firma;
}

async function abrirP12(archivo: File, contrasena: string): Promise<FirmaGuardada> {
  const modulo = await import('node-forge');
  const forge = modulo.default ?? modulo;
  const { pki, pkcs12, asn1, util } = forge;

  let p12: ReturnType<typeof pkcs12.pkcs12FromAsn1>;
  try {
    const bytes = util.createBuffer(await archivo.arrayBuffer()).getBytes();
    const contenido = asn1.fromDer(bytes);
    try {
      p12 = pkcs12.pkcs12FromAsn1(contenido, contrasena);
    } catch (e) {
      // Archivos recientes con tildes o ñ en la contraseña: la contraseña ya se comprobó, pero el contenido
      // se descifra con ella en UTF-8
      const comprobada = !(e instanceof Error && /password|MAC/i.test(e.message));
      if (!comprobada || util.encodeUtf8(contrasena) === contrasena || !Array.isArray(contenido.value)) throw e;
      contenido.value = contenido.value.slice(0, 2) as typeof contenido.value;
      p12 = pkcs12.pkcs12FromAsn1(contenido, util.encodeUtf8(contrasena));
    }
  } catch (e) {
    const detalle = e instanceof Error ? e.message : '';
    throw new Error(
      /password|MAC/i.test(detalle)
        ? 'La contraseña de la firma no es correcta.'
        : 'No se pudo leer el archivo. Verifique que sea su firma electrónica (.p12 o .pfx).'
    );
  }

  const bolsas = p12.safeContents.flatMap((s) => s.safeBags);
  const claves = bolsas.flatMap((b) => (b.key ? [b.key as forgeTipos.pki.rsa.PrivateKey] : []));
  const certificados = bolsas.flatMap((b) => (b.cert ? [b.cert] : []));

  // El archivo puede traer varios certificados: sirve el que corresponde a una clave, permite firmar y está vigente
  const ahora = new Date();
  const pares = claves.flatMap((k) =>
    certificados
      .filter((c) => (c.publicKey as forgeTipos.pki.rsa.PublicKey).n?.equals(k.n))
      .map((cert) => ({ clave: k, cert }))
  );
  const deFirma = pares.filter(({ cert }) => {
    const uso = cert.getExtension('keyUsage') as { digitalSignature?: boolean; nonRepudiation?: boolean } | null;
    return !uso || uso.digitalSignature || uso.nonRepudiation;
  });
  if (!deFirma.length) throw new Error('El archivo no contiene un certificado para firmar.');
  const elegido = deFirma.find(({ cert }) => cert.validity.notBefore <= ahora && ahora <= cert.validity.notAfter);
  if (!elegido) throw new Error('Su firma electrónica está caducada.');

  const enBase64 = (c: forgeTipos.pki.Certificate) => util.encode64(asn1.toDer(pki.certificateToAsn1(c)).getBytes());

  // La clave pasa al navegador como "no exportable"
  const pkcs8 = asn1.toDer(pki.wrapRsaPrivateKey(pki.privateKeyToAsn1(elegido.clave))).getBytes();
  const clave = await crypto.subtle.importKey('pkcs8', Uint8Array.from(pkcs8, (c) => c.charCodeAt(0)), ALGORITMO, false, ['sign']);

  let nombre = String(elegido.cert.subject.getField('CN')?.value ?? 'Firma electrónica');
  try {
    nombre = util.decodeUtf8(nombre);
  } catch {
    /* ya estaba en texto normal */
  }

  return {
    id: elegido.cert.serialNumber,
    nombre,
    vence: elegido.cert.validity.notAfter,
    certificados: [enBase64(elegido.cert), ...certificados.filter((c) => c !== elegido.cert).map(enBase64)].slice(0, 6),
    clave,
  };
}