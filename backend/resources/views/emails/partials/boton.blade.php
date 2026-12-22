{{--
  Botón que se ve en cualquier correo, incluido Outlook clásico de Windows: el color y el tamaño los da la celda
  de una tabla (no una imagen ni VML), así que siempre aparece como botón. En Outlook clásico las esquinas salen rectas.

  Uso: @include('emails.partials.boton', ['url' => $url, 'texto' => 'Ir al Portal Cliente'])
  Va uno solo por correo: si hay una segunda acción, se escribe como enlace dentro del texto.
--}}
<table role="presentation" class="boton" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 20px; border-collapse: separate;">
    <tr>
        <td align="center" valign="middle" bgcolor="#d4681c" style="background-color: #d4681c; border-radius: 4px; mso-padding-alt: 11px 22px;">
            <a href="{{ $url }}" target="_blank" style="display: inline-block; padding: 11px 22px; background-color: #d4681c; border-radius: 4px; font-family: Arial, sans-serif; font-size: 14px; line-height: 20px; font-weight: bold; color: #ffffff; text-decoration: none; text-align: center; mso-padding-alt: 0;"><span style="color: #ffffff;">{{ mb_strtoupper($texto) }}</span></a>
        </td>
    </tr>
</table>
