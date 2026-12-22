@extends('emails.plantilla', ['firma' => 'milton', 'enlace' => $url])

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $consultante->nombres])

    <p style="margin: 0 0 16px;">
        En atención a su {{ $descripcion }} del {{ $fecha }} (<span style="white-space: nowrap;">N.º CTC-{{ $consulta->id }}</span>), adjuntamos el informe que contiene el
        sustento normativo, el análisis y nuestra opinión profesional, elaborado por nuestros especialistas y revisado por un socio de la firma.
    </p>

    <p style="margin: 0 0 4px;"><strong style="color: #171e27;">¿Necesita alguna aclaración sobre nuestra respuesta?</strong></p>
    <p style="margin: 0 0 16px;">
        {{ $consulta->membresia_id ? 'Como parte de los beneficios de su membresía MHORIZON, podrá' : 'Podrá' }} solicitar aclaraciones relacionadas con
        esta consulta a través del siguiente enlace:
    </p>
    @include('emails.partials.boton', ['url' => $url, 'texto' => 'Solicitar una aclaración'])

    <p style="margin: 0;">
        Agradecemos la confianza depositada en MHORIZON y reiteramos nuestro compromiso de brindarle respaldo especializado para anticipar
        riesgos y tomar mejores decisiones empresariales.
    </p>
@endsection
