Estimado(a) {!! $consultante->nombres !!}:

Reciba un cordial saludo de parte de MHORIZON.

En atención a su {{ $descripcion }} del {{ $fecha }} (N.º CTC-{{ $consulta->id }}), adjuntamos el informe que contiene el sustento normativo, el análisis y nuestra opinión profesional, elaborado por nuestros especialistas y revisado por un socio de la firma.

¿Necesita alguna aclaración sobre nuestra respuesta?
{{ $consulta->membresia_id ? 'Como parte de los beneficios de su membresía MHORIZON, podrá' : 'Podrá' }} solicitar aclaraciones relacionadas con esta consulta a través del siguiente enlace:
{{ $url }}

Agradecemos la confianza depositada en MHORIZON y reiteramos nuestro compromiso de brindarle respaldo especializado para anticipar riesgos y tomar mejores decisiones empresariales.

@include('emails.partials.firma_texto')
