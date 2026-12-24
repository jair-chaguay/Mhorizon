// Firma con el archivo .p12 dentro del navegador: ni el archivo ni la contraseña salen de esta computadora.
// node-forge se carga solo cuando alguien va a firmar.
import type * as forgeTipos from 'node-forge';

export type Firmante = {
  certificados: string[]; // en base64; el primero es el del firmante
  firmar: (atributosBase64: string) => string;
};

export async function abrirFirma(archivo: File, clave: string): Promise<Firmante> {
  const modulo = await import('node-forge');
  const forge = modulo.default ?? modulo;
  const { pki, pkcs12, asn1, util, md } = forge;

  let p12: ReturnType<typeof pkcs12.pkcs12FromAsn1>;
  try {
    const bytes = util.createBuffer(await archivo.arrayBuffer()).getBytes();
    const contenido = asn1.fromDer(bytes);
    try {
      p12 = pkcs12.pkcs12FromAsn1(contenido, clave);
    } catch (e) {
      // Archivos recientes con tildes o ñ en la contraseña: la contraseña ya se comprobó, pero el contenido
      // se descifra con ella en UTF-8
      const comprobada = !(e instanceof Error && /password|MAC/i.test(e.message));
      if (!comprobada || util.encodeUtf8(clave) === clave || !Array.isArray(contenido.value)) throw e;
      contenido.value = contenido.value.slice(0, 2) as typeof contenido.value;
      p12 = pkcs12.pkcs12FromAsn1(contenido, util.encodeUtf8(clave));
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

  return {
    certificados: [enBase64(elegido.cert), ...certificados.filter((c) => c !== elegido.cert).map(enBase64)].slice(0, 6),
    firmar: (atributos) => {
      const huella = md.sha256.create();
      huella.update(util.decode64(atributos));
      return util.encode64(elegido.clave.sign(huella));
    },
  };
}