@extends('emails.plantilla', ['firma' => 'aviso'])

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado equipo:</p>
    <p style="margin: 0 0 16px;">El cliente {{ $cliente->razon_social_nombres }} completó la encuesta de satisfacción del servicio.</p>
    @include('emails.partials.datos', ['datos' => [
        'RUC o cédula' => $cliente->identificacion,
        'Calificación' => round($scoreTotal, 1) . ' de 100',
    ]])
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 22px;">
        <tr>
            @foreach (['Pregunta' => 'left', 'Respuesta' => 'center', 'Puntos' => 'center'] as $titulo => $lado)
            <td align="{{ $lado }}" style="padding: 6px 14px 6px 0; border-bottom: 1px solid #c3c9d1; font-family: Arial, sans-serif; font-size: 15px; line-height: 21px; font-weight: bold; color: #1f2933;">{{ $titulo }}</td>
            @endforeach
        </tr>
        @foreach ($detalleRespuestas as $detalle)
        <tr>
            <td valign="top" style="padding: 6px 14px 6px 0; border-bottom: 1px solid #dfe3e8; font-family: Arial, sans-serif; font-size: 15px; line-height: 21px; color: #1f2933;">{{ $detalle['enunciado'] }}</td>
            <td align="center" valign="top" style="padding: 6px 14px 6px 0; border-bottom: 1px solid #dfe3e8; font-family: Arial, sans-serif; font-size: 15px; line-height: 21px; color: #1f2933;">{{ $detalle['valor_seleccionado'] }} de 5</td>
            <td align="center" valign="top" style="padding: 6px 14px 6px 0; border-bottom: 1px solid #dfe3e8; font-family: Arial, sans-serif; font-size: 15px; line-height: 21px; color: #1f2933;">{{ round($detalle['puntos_obtenidos'], 1) }} de {{ $detalle['peso_maximo'] }}</td>
        </tr>
        @endforeach
    </table>
    @if ($comentario)
    @include('emails.partials.recuadro', ['titulo' => 'Comentario del cliente', 'texto' => $comentario])
    @endif
@endsection
