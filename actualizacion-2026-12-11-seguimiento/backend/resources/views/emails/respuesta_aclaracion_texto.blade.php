{!! $aclaracion->respuesta !!}

@if ($restantes > 0)
Si tiene otra duda puntual sobre esta respuesta, puede escribirnos aquí: {{ $url }}

@endif
Saludos,
Milton Montecé
Socio | MHORIZON
www.mhorizon.com.ec

-----
Su pregunta sobre la consulta CT-{{ $consulta->id }}:
{!! $aclaracion->pregunta !!}
