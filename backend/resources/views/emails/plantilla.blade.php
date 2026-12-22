{{--
  Diseño único de todos los correos de MHORIZON: encabezado con el logotipo, mensaje, firma y pie.
  Está armado con tablas y estilos en línea para que se vea igual en Outlook clásico (que usa Word), Outlook nuevo,
  Gmail, Apple Mail y los celulares. El logotipo viaja dentro del correo: no depende de "descargar imágenes".

  Uso:
    @extends('emails.plantilla', ['firma' => 'milton'])     firma: 'milton' | 'mhorizon' (por defecto) | 'aviso'
    @section('contenido') ... @endsection

  'enlace' (opcional): dirección del botón principal, para mostrarla al pie por si el botón no abre.
--}}
<!DOCTYPE html>
<html lang="es" xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>MHORIZON</title>
    <!--[if mso]>
    <xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml>
    <style>table { border-collapse: collapse; } td, p, a, span, strong { font-family: Arial, sans-serif !important; }</style>
    <![endif]-->
    <style>
        @media only screen and (max-width: 620px) {
            .hoja { width: 100% !important; }
            .margen { padding-left: 22px !important; padding-right: 22px !important; }
            .boton, .boton td, .boton a { width: 100% !important; box-sizing: border-box !important; }
            .dato { display: block !important; width: auto !important; padding-right: 14px !important; }
            .dato-nombre { padding-bottom: 0 !important; border-bottom: 0 !important; }
            .dato-valor { padding-top: 2px !important; }
        }
    </style>
</head>
<body style="margin: 0; padding: 0; background-color: #eef0f3; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" bgcolor="#eef0f3" style="background-color: #eef0f3;">
    <tr>
        <td align="center" style="padding: 24px 12px;">
            <table role="presentation" class="hoja" width="600" border="0" cellpadding="0" cellspacing="0" style="width: 600px; max-width: 600px;">
                <tr>
                    <td class="margen" bgcolor="#171e27" style="background-color: #171e27; padding: 22px 40px; border-bottom: 4px solid #d4681c;">
                        <img src="{{ $message->embed(resource_path('images/logo-correo.png')) }}" width="220" height="44" alt="MHORIZON" style="display: block; border: 0; width: 220px; height: 44px; color: #ffffff; font-family: Arial, sans-serif; font-size: 22px; font-weight: bold;">
                    </td>
                </tr>
                <tr>
                    <td class="margen" bgcolor="#ffffff" align="left" style="background-color: #ffffff; padding: 34px 40px 36px; font-family: Arial, sans-serif; font-size: 15px; line-height: 24px; color: #27303c;">
                        @yield('contenido')
                        @include('emails.partials.firma', ['firma' => $firma ?? 'mhorizon'])
                    </td>
                </tr>
                <tr>
                    <td class="margen" align="left" style="padding: 18px 40px 6px; font-family: Arial, sans-serif; font-size: 12px; line-height: 18px; color: #5b6573;">
                        @isset($enlace)
                        Si el botón no abre, copie este enlace en su navegador:<br>
                        <a href="{{ $enlace }}" style="color: #5b6573; word-break: break-all;">{{ $enlace }}</a><br><br>
                        @endisset
                        MHORIZON ECUADOR S.A.<br>Guayaquil, Ecuador
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>
