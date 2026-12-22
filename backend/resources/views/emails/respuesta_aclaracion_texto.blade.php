Estimado(a) {!! $consulta->consultante->nombres !!}:

En atención a su solicitud de aclaración sobre la consulta N.º CTC-{{ $consulta->id }}, relacionada con “{!! $consulta->extracto() !!}”, le compartimos nuestra respuesta:

Su pregunta:
{!! $aclaracion->pregunta !!}

Nuestra respuesta:
{!! $respuesta !!}

Si necesita otra aclaración sobre esta consulta, puede solicitarla a través del siguiente enlace:
{{ $url }}

@include('emails.partials.firma_texto')
