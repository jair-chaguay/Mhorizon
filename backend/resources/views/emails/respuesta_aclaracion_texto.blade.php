Estimado(a) {!! $consulta->consultante->nombres !!}:

En atención a su solicitud de aclaración sobre la consulta N.º CTC-{{ $consulta->id }}, relacionada con “{!! $consulta->extracto() !!}”, le compartimos nuestra respuesta:

Su pregunta:
{!! $aclaracion->pregunta !!}

Nuestra respuesta:
{!! $respuesta !!}

Si necesita otra aclaración sobre esta consulta, puede solicitarla a través del siguiente enlace:
{{ $url }}

@include('emails.partials.firma_texto')

@foreach ($anteriores as $a)
{!! $a['fecha'] !!}Milton Montecé escribió:
Su pregunta: {!! trim($a['pregunta']) !!}

{!! trim($a['respuesta']) !!}

@endforeach
{!! $enviada !!}Milton Montecé escribió:
Estimado(a) {!! $consulta->consultante->nombres !!}:

En atención a su {{ $descripcion }} del {{ $fecha }} (N.º CTC-{{ $consulta->id }}), adjuntamos el informe que contiene el sustento normativo, el análisis y nuestra opinión profesional, elaborado por nuestros especialistas y revisado por un socio de la firma.
