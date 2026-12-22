@extends('emails.plantilla', ['firma' => 'aviso'])

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado Milton:</p>
    <p style="margin: 0 0 16px;">Se recibió desde el sitio web una nueva solicitud de Membresía MHORIZON:</p>
    @include('emails.partials.datos', ['datos' => [
        'Nombre' => $datos['nombre'],
        'Empresa' => $datos['empresa'],
        'Cargo' => $datos['perfil'],
        'Correo' => $datos['correo'],
        'Celular' => $datos['telefono'],
        'Ciudad' => $datos['ciudad'],
        'Mensaje' => $datos['mensaje'] ?? null,
    ]])
    <p style="margin: 0;">Siguiente paso: contactar al solicitante para coordinar la activación. Puede responder directamente a este correo.</p>
@endsection
