@extends('emails.plantilla', ['firma' => 'aviso'])

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado equipo:</p>
    <p style="margin: 0 0 16px;">Se recibió desde el sitio web una nueva solicitud de sesión con un asesor:</p>
    @include('emails.partials.datos', ['datos' => [
        'Nombre' => $mensajeContacto->nombre . ' ' . $mensajeContacto->apellido,
        'Correo' => $mensajeContacto->correo,
        'Mensaje' => $mensajeContacto->mensaje ?: 'No dejó un mensaje adicional',
    ]])
    <p style="margin: 0;">Puede responder directamente a este correo para contactar a la persona.</p>
@endsection
