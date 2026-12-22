Estimado(a) {!! $consulta->consultante->nombres !!}:

Reciba un cordial saludo de parte de MHORIZON.

En atención a su solicitud de aclaración sobre la consulta N.º CTC-{{ $consulta->id }}, le compartimos nuestra respuesta.

Su pregunta:
{!! $aclaracion->pregunta !!}

Nuestra respuesta:
{!! $respuesta !!}

@if ($restantes > 0)
Si necesita otra aclaración sobre esta consulta, puede solicitarla a través del siguiente enlace:
{{ $url }}

@endif
Agradecemos la confianza depositada en MHORIZON y quedamos a su disposición para acompañarle en sus decisiones empresariales.

@include('emails.partials.firma_texto')
