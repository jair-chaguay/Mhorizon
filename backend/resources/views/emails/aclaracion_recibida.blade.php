@extends('emails.plantilla')

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado equipo:</p>
    <p style="margin: 0 0 16px;">
        {{ trim($cliente->nombres) }}, de {{ $cliente->empresa }}, solicitó una aclaración sobre la respuesta a su consulta
        <span style="white-space: nowrap;">N.º CTC-{{ $consulta->id }}</span>, relacionada con “{{ $consulta->extracto() }}”.
    </p>
    @include('emails.partials.recuadro', ['titulo' => 'Pregunta del cliente', 'texto' => $aclaracion->pregunta])
    <p style="margin: 0 0 16px;">Revise el borrador de la respuesta en la intranet y envíelo cuando esté listo. El cliente no recibe nada hasta entonces.</p>
    @include('emails.partials.boton', ['url' => $url, 'texto' => 'Revisar la aclaración'])
@endsection
