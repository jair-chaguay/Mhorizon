@extends('emails.plantilla', ['firma' => 'aviso'])

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado equipo:</p>
    <p style="margin: 0 0 16px;">Una persona se suscribió a los <strong>informativos de MHORIZON</strong> desde el sitio web:</p>
    @include('emails.partials.datos', ['datos' => [
        'Nombre' => $lead->nombres ?: 'No lo indicó',
        'Correo' => $lead->email,
        'Fecha de registro' => $lead->created_at->locale('es')->translatedFormat('j \d\e F \d\e Y, H:i'),
    ]])
    <p style="margin: 0;">El contacto quedó guardado en la base de suscriptores.</p>
@endsection
