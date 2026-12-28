{{--
  Todos los correos de MHORIZON se leen como una carta escrita por una persona: texto sobre fondo blanco, alineado a la
  izquierda, y la firma. Sin encabezado con logotipo, sin fondo de color y sin pie de página, para que no parezcan publicidad.
  Los estilos van en línea para que se vean igual en Outlook clásico (que usa Word), Outlook nuevo, Gmail, Apple Mail y celulares.

  Uso:
    @extends('emails.plantilla', ['firma' => 'milton'])     firma: 'milton' | 'equipo' (por defecto)
    @section('contenido') ... @endsection
    @section('anteriores') ... @endsection                   opcional: mensajes anteriores citados, debajo de la firma
--}}
<!DOCTYPE html>
<html lang="es" xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
    <title>MHORIZON</title>
    <!--[if mso]>
    <xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml>
    <style>table { border-collapse: collapse; } td, p, a, span, strong { font-family: Arial, sans-serif !important; }</style>
    <![endif]-->
</head>
<body style="margin: 0; padding: 8px; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
<div style="max-width: 680px; font-family: Arial, sans-serif; font-size: 15px; line-height: 23px; color: #1f2933; text-align: left;">
    @yield('contenido')
    @include('emails.partials.firma', ['firma' => $firma ?? 'equipo'])
    @yield('anteriores')
</div>
</body>
</html>
