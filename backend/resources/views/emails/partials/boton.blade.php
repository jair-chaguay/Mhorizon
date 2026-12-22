{{--
  Botón redondeado que se ve igual en cualquier correo.
  - Outlook clásico de Windows (que usa Word) no redondea las celdas: ahí el botón se dibuja con VML (roundrect),
    que es su formato propio. Solo lo lee ese programa y necesita un ancho fijo, que se calcula según el texto.
  - Los demás (Outlook nuevo y web, Gmail, Apple Mail, celulares) usan la celda con color y esquinas redondeadas.

  Uso: @include('emails.partials.boton', ['url' => $url, 'texto' => 'Ir al Portal Cliente'])
  Opcional: 'secundario' => true (azul marino, para la segunda acción)
--}}
@php
$fondo = ($secundario ?? false) ? '#171e27' : '#d4681c';
$rotulo = mb_strtoupper($texto);
$ancho = (int) round(mb_strlen($rotulo) * 9.2 + 48);
@endphp
<!--[if mso]>
<table role="presentation" border="0" cellpadding="0" cellspacing="0"><tr><td style="padding: 0 0 20px;">
<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{{ $url }}" style="height: 42px; v-text-anchor: middle; width: {{ $ancho }}px;" arcsize="19%" stroked="f" fillcolor="{{ $fondo }}"><w:anchorlock/><center style="color: #ffffff; font-family: Arial, sans-serif; font-size: 14px; font-weight: bold; text-decoration: none;">{{ $rotulo }}</center></v:roundrect>
</td></tr></table>
<![endif]-->
<!--[if !mso]><!-->
<table role="presentation" class="boton" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 20px; border-collapse: separate;">
    <tr>
        <td align="center" valign="middle" bgcolor="{{ $fondo }}" style="background-color: {{ $fondo }}; border-radius: 8px;">
            <a href="{{ $url }}" target="_blank" style="display: inline-block; padding: 11px 22px; background-color: {{ $fondo }}; border-radius: 8px; font-family: Arial, sans-serif; font-size: 14px; line-height: 20px; font-weight: bold; color: #ffffff; text-decoration: none; text-align: center;"><span style="color: #ffffff; text-decoration: none;">{{ $rotulo }}</span></a>
        </td>
    </tr>
</table>
<!--<![endif]-->
