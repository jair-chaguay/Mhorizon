@php
$dias = max(1, $m->diasDelPeriodo());
$fecha = $m->periodo_vence_at->locale('es')->translatedFormat('j \d\e F \d\e Y');
@endphp
@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $m->nombre])

    <p style="margin: 0 0 16px;">
        Le recordamos que su {{ $prueba ? 'prueba gratis de la Membresía MHORIZON' : 'Membresía MHORIZON' }} para {{ $m->empresa }} (<span style="white-space: nowrap;">RUC {{ $m->ruc }}</span>)
        {{ $prueba ? 'termina' : 'vence' }} en {{ $dias }} {{ $dias === 1 ? 'día' : 'días' }}.
    </p>

    @include('emails.partials.datos', ['datos' => [
        ($prueba ? 'La prueba termina el' : 'La membresía vence el') => $fecha,
        'Puede pagar hasta el' => ! $prueba && $m->gracia_hasta_at ? $m->gracia_hasta_at->locale('es')->translatedFormat('j \d\e F \d\e Y') : null,
        'Membresía' => 'Hasta 10 consultas al mes por USD 110 + IVA' . ($prueba ? ' (oferta por lanzamiento)' : ''),
    ]])

    <p style="margin: 0 0 16px;">
        Para seguir contando con el respaldo de nuestros especialistas, solicite la {{ $prueba ? 'activación' : 'renovación' }} desde su Portal Cliente{{ $prueba ? ':' : '. Un asesor le enviará la factura.' }}
    </p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => $prueba ? 'Activar mi membresía' : 'Renovar mi membresía'])

    <p style="margin: 0 0 16px;">Si tiene alguna pregunta, un asesor le atenderá por WhatsApp o por llamada al <span style="white-space: nowrap;">098 364 3310</span>:</p>
    @include('emails.partials.boton', [
        'url' => 'https://wa.me/593983643310?text=' . rawurlencode('Hola, quiero ' . ($prueba ? 'contratar' : 'renovar') . ' la Membresía MHORIZON. RUC ' . $m->ruc),
        'texto' => 'Hablar con un asesor',
        'secundario' => true,
    ])

    <p style="margin: 0;">Agradecemos la confianza depositada en MHORIZON.</p>
@endsection
