{!! $mensaje !!}

Puede enviarnos esta información, junto con los documentos de respaldo, a través del siguiente enlace:
{{ $url }}

Con ella actualizaremos su consulta para entregarle una respuesta completa. Este proceso se contabiliza como una de sus consultas: al enviarla, le quedarán {{ $quedarian }} de {{ $limite }}.

Agradecemos su colaboración y la confianza depositada en MHORIZON.

@include('emails.partials.firma_texto')
