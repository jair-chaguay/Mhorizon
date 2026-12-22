{{-- Aviso a quien ya tiene membresía cuando el equipo le habilita el portal completo. No es una bienvenida: ya era cliente. --}}
@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $m->nombre])

    <p style="margin: 0 0 16px;">
        Le informamos que, desde hoy, {{ $m->empresa }} (<span style="white-space: nowrap;">RUC {{ $m->ruc }}</span>) dispone de nuevas funciones en su Portal Cliente:
    </p>
    @include('emails.partials.lista', ['items' => [
        'Panel de Control: el estado y las fechas de sus obligaciones tributarias.',
        'Biblioteca: los documentos de su empresa, organizados en carpetas.',
    ]])

    <p style="margin: 0 0 16px;">Ingrese como siempre, con su correo {{ $m->correo }} o con su RUC, y su misma contraseña:</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => 'Ir al Portal Cliente'])

    <p style="margin: 0 0 16px;">Su membresía se mantiene con las mismas consultas y la misma fecha de vencimiento.</p>
    <p style="margin: 0;">Agradecemos la confianza depositada en MHORIZON.</p>
@endsection
