@extends('emails.plantilla', ['firma' => 'aviso'])

@section('contenido')
    <p style="margin: 0 0 16px;">{{ $admin->exists ? 'Estimado(a) ' . trim($admin->nombre . ' ' . $admin->apellido) : 'Estimado equipo' }}:</p>
    <p style="margin: 0 0 16px;">Le recordamos que está <strong>pendiente de presentar</strong> la siguiente obligación tributaria:</p>
    @include('emails.partials.datos', ['datos' => [
        'Fecha límite' => \Carbon\Carbon::parse($obligacion->fecha_vencimiento_exacta)->locale('es')->translatedFormat('j \d\e F \d\e Y'),
        'Cliente' => $obligacion->cliente->razon_social_nombres,
        'RUC o cédula' => $obligacion->cliente->identificacion,
        'Obligación' => $obligacion->tipo_impuesto,
        'Período' => $obligacion->fecha_presentacion,
    ]])
    <p style="margin: 0 0 16px;">Suba el documento en la Biblioteca de la intranet y marque la obligación como “Presentada”. Recibirá este recordatorio hasta que quede registrada.</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => 'Ir a la intranet'])
@endsection
