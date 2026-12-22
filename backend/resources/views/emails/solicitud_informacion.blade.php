@extends('emails.plantilla', ['firma' => 'milton', 'enlace' => $url])

@section('contenido')
    {{-- El saludo y la lista de lo que falta los redacta el especialista en la intranet --}}
    @include('emails.partials.redactado', ['texto' => $mensaje])

    <p style="margin: 0 0 16px;">Puede enviarnos esta información, junto con los documentos de respaldo, a través del siguiente enlace:</p>
    @include('emails.partials.boton', ['url' => $url, 'texto' => 'Enviar información'])

    <p style="margin: 0 0 16px;">
        Con ella actualizaremos su consulta para entregarle una respuesta completa. Este proceso se contabiliza como una de sus consultas:
        al enviarla, le quedarán {{ $quedarian }} de {{ $limite }}.
    </p>
    <p style="margin: 0;">Agradecemos su colaboración y la confianza depositada en MHORIZON.</p>
@endsection
