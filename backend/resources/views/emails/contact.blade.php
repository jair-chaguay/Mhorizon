@extends('emails.plantilla', ['firma' => 'aviso'])

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado equipo:</p>
    <p style="margin: 0 0 16px;">Se recibió desde el sitio web una nueva <strong>solicitud de cupo</strong>:</p>
    @include('emails.partials.datos', ['datos' => [
        'Programa' => $data['programa'],
        'Nombre' => $data['nombre'] . ' ' . $data['apellido'],
        'Correo' => $data['email'],
        'Mensaje o teléfono' => $data['mensaje'] ?? 'No dejó un mensaje adicional',
    ]])
    <p style="margin: 0;">Puede responder directamente a este correo para contactar a la persona.</p>
@endsection
