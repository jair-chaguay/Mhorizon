@extends('emails.plantilla', ['firma' => $paraCliente ? 'mhorizon' : 'aviso'])

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $nombre ?: ($paraCliente ? $obligacion->cliente->razon_social_nombres : 'colaborador(a)')])

    <p style="margin: 0 0 16px;">
        Le informamos que la siguiente obligación tributaria fue <strong>presentada</strong> y su documento de respaldo ya está disponible en la
        Biblioteca {{ $paraCliente ? 'de su Portal Cliente' : 'de la intranet' }}.
    </p>
    @include('emails.partials.datos', ['datos' => [
        'Cliente' => $obligacion->cliente->razon_social_nombres,
        'RUC o cédula' => $obligacion->cliente->identificacion,
        'Obligación' => $obligacion->tipo_impuesto,
        'Período' => $obligacion->fecha_presentacion,
        'Fecha de registro' => now()->locale('es')->translatedFormat('j \d\e F \d\e Y, H:i'),
    ]])
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => $paraCliente ? 'Ir al Portal Cliente' : 'Ir a la intranet'])

    @if ($paraCliente)
    <p style="margin: 0;">Agradecemos la confianza depositada en MHORIZON para el cumplimiento de sus obligaciones tributarias.</p>
    @else
    <p style="margin: 0;">Las alertas de vencimiento de esta obligación quedaron desactivadas.</p>
    @endif
@endsection
