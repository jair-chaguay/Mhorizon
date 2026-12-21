{{--
  Botón que se ve bien en Gmail, Apple Mail, Outlook nuevo y Outlook 2007–2019 de Windows.
  Uso: @include('emails.partials.boton', ['url' => $url, 'texto' => 'Ir al portal'])
  Opcionales: 'ancho' (px), 'alto' (px), 'color', 'enlace' => true (muestra el link en texto pequeño debajo)
--}}
@php
$color = $color ?? '#D4681C';
$ancho = (int) ($ancho ?? 260);
$alto = (int) ($alto ?? 44);
$enlace = $enlace ?? false;

// Estilos armados aquí para no mezclar Blade dentro del CSS
$estiloVml = "height:{$alto}px;v-text-anchor:middle;width:{$ancho}px;";
$estiloTexto = 'color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;';
$estiloBoton = "display:inline-block;width:{$ancho}px;background-color:{$color};"
. "color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;"
. "line-height:{$alto}px;text-align:center;text-decoration:none;border-radius:6px;"
. "-webkit-text-size-adjust:none;mso-hide:all;";
$atributoBoton = 'style="' . e($estiloBoton) . '"';
@endphp
<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 16px 0; border-collapse: collapse;">
    <tr>
        <td align="center">
            <!--[if mso]>
            <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word"
                href="{{ $url }}" style="{{ $estiloVml }}" arcsize="14%" stroke="f" fillcolor="{{ $color }}">
                <w:anchorlock/>
                <center style="{{ $estiloTexto }}">{{ $texto }}</center>
            </v:roundrect>
            <![endif]-->
            <!--[if !mso]><!-- -->
            <a href="{{ $url }}" target="_blank" {!! $atributoBoton !!}>{{ $texto }}</a>
            <!--<![endif]-->
        </td>
    </tr>
    @if ($enlace)
    <tr>
        <td style="padding-top: 8px; font-family: Arial, sans-serif; font-size: 12px; color: #6b7280;">
            Si el botón no abre, copie este enlace en su navegador:<br>
            <a href="{{ $url }}" style="color: #6b7280; word-break: break-all;">{{ $url }}</a>
        </td>
    </tr>
    @endif
</table>