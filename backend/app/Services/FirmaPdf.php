<?php

namespace App\Services;

use Illuminate\Support\Str;
use RuntimeException;
use BaconQrCode\Common\ErrorCorrectionLevel;
use BaconQrCode\Encoder\Encoder;
/**
 * Firma electrónica de un PDF (PAdES básica, RSA con SHA-256), en dos pasos:
 *   1. preparar(): agrega al PDF el campo de firma vacío y calcula qué hay que firmar.
 *   2. completar(): recibe la firma hecha en el navegador, la verifica y la coloca en el PDF.
 * El archivo .p12 y su contraseña nunca llegan al servidor: aquí solo se usa el certificado, que es público.
 */
class FirmaPdf
{
    /** Revisa el certificado del firmante (en DER). Devuelve sus datos o lanza un error para mostrar. */
    public static function leerCertificado(string $der): array
    {
        $pem = self::pem($der);
        $info = @openssl_x509_parse($pem);
        $clave = $info ? openssl_pkey_get_public($pem) : false;
        if (!$info || !$clave || openssl_pkey_get_details($clave)['type'] !== OPENSSL_KEYTYPE_RSA) {
            throw new RuntimeException('El certificado de la firma no es válido.');
        }
        if (now()->timestamp < $info['validFrom_time_t'] || now()->timestamp > $info['validTo_time_t']) {
            throw new RuntimeException('La firma electrónica está caducada o todavía no es válida.');
        }

        $nombre = $info['subject']['CN'] ?? '';
        $nombre = trim(is_array($nombre) ? end($nombre) : $nombre);

        // El informe sale a nombre de Milton Montecé: no se acepta la firma de otra persona
        $palabras = preg_split('/[^A-Z]+/', Str::upper(Str::ascii($nombre)));
        foreach (preg_split('/\s+/', Str::upper(Str::ascii(config('services.firma.titular')))) as $p) {
            if (!in_array($p, $palabras, true)) {
                throw new RuntimeException("La firma es de {$nombre}, y este informe lo firma Milton Montecé.");
            }
        }

        return ['nombre' => $nombre];
    }

    /**
     * @param array      $certificados en DER; el primero es el del firmante
     * @param array|null $lugar        ['pagina' => 1, 'x1', 'y1', 'x2', 'y2'] en puntos, desde abajo a la izquierda
     * @return array ['pdf' => PDF con el espacio de la firma, 'atributos' => bytes que firma el navegador]
     */
    public static function preparar(string $pdf, array $certificados, string $nombre, string $motivo, ?array $lugar = null): array
    {
        // Objetos del PDF que hay que ampliar: el catálogo y la página donde va la firma
        if (!preg_match('/startxref\s+(\d+)\s+%%EOF\s*$/', $pdf, $x)
            || !preg_match('/trailer\s*<<(.*?)>>\s*startxref/s', substr($pdf, (int) $x[1]), $t)
            || !preg_match('/\/Size\s+(\d+)/', $t[1], $size)
            || !preg_match('/\/Root\s+(\d+) 0 R/', $t[1], $root)) {
            throw new RuntimeException('No se pudo preparar el PDF para la firma.');
        }
        $catalogo = self::objeto($pdf, (int) $root[1]);
        preg_match('/\/Pages\s+(\d+) 0 R/', $catalogo, $pages);
        preg_match('/\/Kids\s*\[(.*?)\]/s', self::objeto($pdf, (int) ($pages[1] ?? 0)), $kids);
        preg_match_all('/(\d+) 0 R/', $kids[1] ?? '', $hojas);
        $hoja = (int) ($hojas[1][($lugar['pagina'] ?? 1) - 1] ?? 0);
        $pagina = self::objeto($pdf, $hoja);

        $firma = (int) $size[1];
        $campo = $firma + 1;
        $aspecto = $firma + 2;
        $rect = $lugar
            ? sprintf('%.2F %.2F %.2F %.2F', $lugar['x1'], $lugar['y1'], $lugar['x2'], $lugar['y2'])
            : '0 0 0 0';
        $caja = $lugar ? sprintf('0 0 %.2F %.2F', $lugar['x2'] - $lugar['x1'], $lugar['y2'] - $lugar['y1']) : '0 0 0 0';

        $pagina = preg_match('/\/Annots\s*\[/', $pagina)
            ? preg_replace('/\/Annots\s*\[/', "/Annots [{$campo} 0 R ", $pagina, 1)
            : self::agregar($pagina, "/Annots [{$campo} 0 R]");

        $espacio = 2 * (array_sum(array_map('strlen', $certificados)) + 3000);
        $objetos = [
            (int) $root[1] => self::agregar($catalogo, "/AcroForm << /Fields [{$campo} 0 R] /SigFlags 3 >>"),
            $hoja          => $pagina,
            $firma         => '<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached'
                . ' /ByteRange [0 ********** ********** **********] /Contents <' . str_repeat('0', $espacio) . '>'
                . ' /M (D:' . now()->format('YmdHis') . str_replace(':', "'", now()->format('P')) . "')"
                . ' /Name ' . self::texto($nombre) . ' /Reason ' . self::texto($motivo) . ' /Location ' . self::texto('Guayaquil, Ecuador') . ' >>',
            $campo         => "<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma) /V {$firma} 0 R /F 132 /P {$hoja} 0 R /Rect [{$rect}] /AP << /N {$aspecto} 0 R >> >>",
            // El sello ya está dibujado en la página: el campo queda transparente encima
            $aspecto       => "<< /Type /XObject /Subtype /Form /BBox [{$caja}] /Resources << >> /Length 0 >>\nstream\n\nendstream",
        ];
        ksort($objetos);

        // Actualización incremental: lo nuevo va al final, sin tocar el PDF original
        $salida = rtrim($pdf) . "\n";
        $tabla = "xref\n";
        foreach ($objetos as $n => $contenido) {
            $tabla .= "{$n} 1\n" . sprintf("%010d 00000 n \n", strlen($salida));
            $salida .= "{$n} 0 obj\n{$contenido}\nendobj\n";
        }
        $inicio = strlen($salida);
        $resto = trim(preg_replace('/\/(Size|Prev)\s+\d+/', '', $t[1]));
        $salida .= $tabla . "trailer\n<< /Size " . ($aspecto + 1) . " /Prev {$x[1]} {$resto} >>\nstartxref\n{$inicio}\n%%EOF\n";

        // Se firma todo el archivo, menos el espacio donde va la propia firma
        [$a, $b] = self::espacio($salida);
        $rango = sprintf('[0 %010d %010d %010d]', $a, $b, strlen($salida) - $b);
        $salida = str_replace('[0 ********** ********** **********]', $rango, $salida);

        return ['pdf' => $salida, 'atributos' => self::atributos($salida, $certificados[0])];
    }

    /** Verifica la firma hecha en el navegador y la coloca en el PDF preparado. */
    public static function completar(string $pdf, array $certificados, string $firma): string
    {
        $atributos = self::atributos($pdf, $certificados[0]);
        if (openssl_verify($atributos, $firma, self::pem($certificados[0]), OPENSSL_ALGO_SHA256) !== 1) {
            throw new RuntimeException('La firma no corresponde al certificado. Vuelva a intentarlo.');
        }

        $sha256 = self::der(0x30, self::oid('608648016503040201') . "\x05\x00");
        $firmante = self::der(0x30,
            "\x02\x01\x01"
            . self::emisorYSerie($certificados[0])
            . $sha256
            . "\xA0" . substr($atributos, 1)                                        // los mismos atributos, con la etiqueta [0]
            . self::der(0x30, self::oid('2A864886F70D010101') . "\x05\x00")         // RSA
            . self::der(0x04, $firma)
        );
        $datos = self::der(0x30,
            "\x02\x01\x01"
            . self::der(0x31, $sha256)
            . self::der(0x30, self::oid('2A864886F70D010701'))
            . self::der(0xA0, implode('', $certificados))
            . self::der(0x31, $firmante)
        );
        $cms = bin2hex(self::der(0x30, self::oid('2A864886F70D010702') . self::der(0xA0, $datos)));

        [$a, $b] = self::espacio($pdf);
        if (strlen($cms) > $b - $a - 2) {
            throw new RuntimeException('La firma no cabe en el documento.');
        }

        return substr_replace($pdf, $cms, $a + 1, strlen($cms));
    }

    public static function qr(string $nombre, string $motivo): string {
        $datos = "FIRMADO POR: {$nombre}\nRAZON: {$motivo}\nLOCALIZACION: Guayaquil, Ecuador\nFECHA: " . now()->toIso8601String()
            . "\nVALIDAR CON: https://www.firmadigital.gob.ec";
        $matriz = Encoder::encode(Str::ascii($datos), ErrorCorrectionLevel::L())->getMatrix();
        $n = $matriz->getWidth();

        $cuadros = '';
        for ($y = 0; $y < $n; $y++) {
            for ($x = 0; $x < $n; $x++){
                $ini = $x;
                while ($x < $n && $matriz->get($x, $y) === 1) {
                    $x++;
                }
                if ($x > $ini){
                    $cuadros .= '<rect x="' . $ini . '" y="' . $y . '" width="' . ($x - $ini) . '" height="1.02" fill="#000"/>';
                }
            }
        }

         return 'data:image/svg+xml;base64,' . base64_encode(
            "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{$n}\" height=\"{$n}\" viewBox=\"0 0 {$n} {$n}\">{$cuadros}</svg>"
        );
    }

    // ---------------------------------------------------------------- PDF

    private static function objeto(string $pdf, int $n): string
    {
        if (!$n || !preg_match("/(?:^|\n){$n} 0 obj\s*(<<.*?>>)\s*endobj/s", $pdf, $m)) {
            throw new RuntimeException('No se pudo preparar el PDF para la firma.');
        }
        return $m[1];
    }

    private static function agregar(string $diccionario, string $entrada): string
    {
        return substr(rtrim($diccionario), 0, -2) . "\n{$entrada}\n>>";
    }

    // Dónde empieza y termina "<0000...>" del último /Contents (el de la firma)
    private static function espacio(string $pdf): array
    {
        $a = strrpos($pdf, '/Contents <') + strlen('/Contents ');
        return [$a, strpos($pdf, '>', $a) + 1];
    }

    private static function texto(string $t): string
    {
        return '<' . bin2hex("\xFE\xFF" . mb_convert_encoding($t, 'UTF-16BE', 'UTF-8')) . '>';
    }

    // ---------------------------------------------------------------- Firma (CMS / ASN.1)

    // Atributos firmados: tipo de contenido, huella del documento y huella del certificado
    private static function atributos(string $pdf, string $certificado): string
    {
        [$a, $b] = self::espacio($pdf);
        $huella = hash('sha256', substr($pdf, 0, $a) . substr($pdf, $b), true);
        $lista = [
            self::der(0x30, self::oid('2A864886F70D010903') . self::der(0x31, self::oid('2A864886F70D010701'))),
            self::der(0x30, self::oid('2A864886F70D010904') . self::der(0x31, self::der(0x04, $huella))),
            self::der(0x30, self::oid('2A864886F70D010910022F') . self::der(0x31,
                self::der(0x30, self::der(0x30, self::der(0x30, self::der(0x04, hash('sha256', $certificado, true))))))),
        ];
        sort($lista, SORT_STRING); // el orden que exige DER
        return self::der(0x31, implode('', $lista));
    }

    private static function emisorYSerie(string $certificado): string
    {
        [$ini] = self::leer($certificado, 0);        // Certificate
        [$p] = self::leer($certificado, $ini);       // TBSCertificate
        if (ord($certificado[$p]) === 0xA0) {        // versión
            $p = self::leer($certificado, $p)[1];
        }
        $finSerie = self::leer($certificado, $p)[1];
        $finAlgoritmo = self::leer($certificado, $finSerie)[1];
        $finEmisor = self::leer($certificado, $finAlgoritmo)[1];

        return self::der(0x30, substr($certificado, $finAlgoritmo, $finEmisor - $finAlgoritmo) . substr($certificado, $p, $finSerie - $p));
    }

    // [inicio del contenido, fin] del elemento que empieza en $p
    private static function leer(string $d, int $p): array
    {
        $largo = ord($d[$p + 1]);
        $ini = $p + 2;
        if ($largo & 0x80) {
            $n = $largo & 0x7F;
            $largo = hexdec(bin2hex(substr($d, $ini, $n)));
            $ini += $n;
        }
        return [$ini, $ini + $largo];
    }

    private static function der(int $etiqueta, string $contenido): string
    {
        $n = strlen($contenido);
        if ($n < 128) {
            return chr($etiqueta) . chr($n) . $contenido;
        }
        $largo = ltrim(pack('N', $n), "\x00");
        return chr($etiqueta) . chr(0x80 | strlen($largo)) . $largo . $contenido;
    }

    private static function oid(string $hex): string
    {
        return self::der(0x06, hex2bin($hex));
    }

    private static function pem(string $der): string
    {
        return "-----BEGIN CERTIFICATE-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END CERTIFICATE-----\n";
    }
}