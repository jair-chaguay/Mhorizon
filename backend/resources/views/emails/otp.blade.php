@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $nombre ?: 'usuario(a)'])

    <p style="margin: 0 0 16px;">Recibimos una solicitud para crear o restablecer la contraseña de su usuario en MHORIZON. Su código de verificación es:</p>
    <p style="margin: 0 0 16px; font-size: 26px; line-height: 34px; letter-spacing: 4px;"><strong>{{ $codigo }}</strong></p>
    <p style="margin: 0 0 16px;">El código vence en 15 minutos. Por su seguridad, no lo comparta con nadie.</p>
    <p style="margin: 0;">Si usted no hizo esta solicitud, ignore este mensaje: su contraseña no cambiará.</p>
@endsection
