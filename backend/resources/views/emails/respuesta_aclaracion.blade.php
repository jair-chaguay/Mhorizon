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

{{-- Los mensajes anteriores de la consulta, del más reciente al más antiguo, como en cualquier respuesta de correo --}}
@section('anteriores')
    @foreach ($anteriores as $a)
        @component('emails.partials.citado', ['autor' => $a['fecha'] . 'Milton Montecé'])
            <strong>Su pregunta:</strong> {!! nl2br(e(trim($a['pregunta']))) !!}<br><br>
            {!! nl2br(e(trim($a['respuesta']))) !!}
        @endcomponent
    @endforeach
    @component('emails.partials.citado', ['autor' => $enviada . 'Milton Montecé'])
        Estimado(a) {{ trim($consulta->consultante->nombres) }}:<br><br>
        @include('emails.partials.informe_adjunto')
    @endcomponent
@endsection
