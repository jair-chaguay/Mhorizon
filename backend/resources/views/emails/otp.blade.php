@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $nombre ?: 'usuario(a)'])

    <p style="margin: 0 0 16px;">Recibimos una solicitud para crear o restablecer la contraseña de su usuario en MHORIZON. Su código de verificación es:</p>
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 20px;">
        <tr>
            <td bgcolor="#f4f6f8" style="background-color: #f4f6f8; padding: 16px 28px; font-family: Arial, sans-serif; font-size: 32px; line-height: 38px; font-weight: bold; letter-spacing: 6px; color: #171e27;">{{ $codigo }}</td>
        </tr>
    </table>
    <p style="margin: 0 0 16px;">El código vence en 15 minutos. Por su seguridad, no lo comparta con nadie.</p>
    <p style="margin: 0;">Si usted no hizo esta solicitud, ignore este mensaje: su contraseña no cambiará.</p>
@endsection
