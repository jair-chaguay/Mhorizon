{{--
  Botón que se ve en cualquier correo, incluido Outlook clásico de Windows: el color y el tamaño los da la celda
  de una tabla (no una imagen ni VML), así que siempre aparece como botón. En Outlook clásico las esquinas salen rectas.

  Uso: @include('emails.partials.boton', ['url' => $url, 'texto' => 'Ir al Portal Cliente'])
  Opcional: 'secundario' => true (azul marino, para la segunda acción)
--}}
@php
$fondo = ($secundario ?? false) ? '#171e27' : '#d4681c';
@endphp
<table role="presentation" class="boton" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 20px; border-collapse: separate;">
    <tr>
        <td align="center" valign="middle" bgcolor="{{ $fondo }}" style="background-color: {{ $fondo }}; border-radius: 6px; mso-padding-alt: 14px 28px;">
            <a href="{{ $url }}" target="_blank" style="display: inline-block; padding: 14px 28px; background-color: {{ $fondo }}; border-radius: 6px; font-family: Arial, sans-serif; font-size: 15px; line-height: 20px; font-weight: bold; color: #ffffff; text-decoration: none; text-align: center; mso-padding-alt: 0;"><span style="color: #ffffff;">{{ mb_strtoupper($texto) }}</span></a>
        </td>
    </tr>
</table>
