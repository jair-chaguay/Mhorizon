@extends('emails.plantilla', $restantes > 0 ? ['firma' => 'milton', 'enlace' => $url] : ['firma' => 'milton'])

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $consulta->consultante->nombres])

    <p style="margin: 0 0 16px;">En atención a su solicitud de aclaración sobre la consulta <span style="white-space: nowrap;">N.º CTC-{{ $consulta->id }}</span>, le compartimos nuestra respuesta.</p>
    @include('emails.partials.recuadro', ['titulo' => 'Su pregunta', 'texto' => $aclaracion->pregunta])
    @include('emails.partials.redactado', ['texto' => $respuesta])

    @if ($restantes > 0)
    <p style="margin: 0 0 16px;">Si necesita otra aclaración sobre esta consulta, puede solicitarla a través del siguiente enlace:</p>
    @include('emails.partials.boton', ['url' => $url, 'texto' => 'Solicitar otra aclaración'])
    @endif

    <p style="margin: 0;">Agradecemos la confianza depositada en MHORIZON y quedamos a su disposición para acompañarle en sus decisiones empresariales.</p>
@endsection
