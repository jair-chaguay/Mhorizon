@extends('emails.plantilla', ['firma' => 'milton'])

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $consulta->consultante->nombres])

    <p style="margin: 0 0 16px;">
        En atención a su solicitud de aclaración sobre la consulta <span style="white-space: nowrap;">N.º CTC-{{ $consulta->id }}</span>,
        relacionada con “{{ $consulta->extracto() }}”, le compartimos nuestra respuesta:
    </p>
    @include('emails.partials.recuadro', ['titulo' => 'Su pregunta', 'texto' => $aclaracion->pregunta])
    @include('emails.partials.redactado', ['texto' => $respuesta])

    <p style="margin: 0 0 16px;">Si necesita otra aclaración sobre esta consulta, puede solicitarla a través del siguiente enlace:</p>
    @include('emails.partials.boton', ['url' => $url, 'texto' => 'Solicitar otra aclaración'])
@endsection
