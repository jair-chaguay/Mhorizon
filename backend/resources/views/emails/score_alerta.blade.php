@extends('emails.plantilla', ['firma' => 'aviso'])

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado equipo:</p>
    <p style="margin: 0 0 16px;">El cliente <strong>{{ $cliente->razon_social_nombres }}</strong> completó la encuesta de satisfacción del servicio.</p>
    @include('emails.partials.datos', ['datos' => [
        'RUC o cédula' => $cliente->identificacion,
        'Calificación' => round($scoreTotal, 1) . ' de 100',
    ]])
    <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 22px;">
        <tr>
            @foreach (['Pregunta' => 'left', 'Respuesta' => 'center', 'Puntos' => 'center'] as $titulo => $lado)
            <td align="{{ $lado }}" bgcolor="#f4f6f8" style="background-color: #f4f6f8; padding: 10px 12px; font-family: Arial, sans-serif; font-size: 13px; line-height: 18px; font-weight: bold; color: #171e27;">{{ $titulo }}</td>
            @endforeach
        </tr>
        @foreach ($detalleRespuestas as $detalle)
        <tr>
            <td valign="top" style="padding: 10px 12px; border-bottom: 1px solid #dfe3e8; font-family: Arial, sans-serif; font-size: 14px; line-height: 20px; color: #27303c;">{{ $detalle['enunciado'] }}</td>
            <td align="center" valign="top" style="padding: 10px 12px; border-bottom: 1px solid #dfe3e8; font-family: Arial, sans-serif; font-size: 14px; line-height: 20px; color: #27303c;">{{ $detalle['valor_seleccionado'] }} de 5</td>
            <td align="center" valign="top" style="padding: 10px 12px; border-bottom: 1px solid #dfe3e8; font-family: Arial, sans-serif; font-size: 14px; line-height: 20px; color: #27303c;">{{ round($detalle['puntos_obtenidos'], 1) }} de {{ $detalle['peso_maximo'] }}</td>
        </tr>
        @endforeach
    </table>
    @if ($comentario)
    @include('emails.partials.recuadro', ['titulo' => 'Comentario del cliente', 'texto' => $comentario])
    @endif
@endsection
