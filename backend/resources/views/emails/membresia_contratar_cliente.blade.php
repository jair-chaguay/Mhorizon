@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $s->nombre])

    <p style="margin: 0 0 16px;">
        Recibimos su solicitud para activar la Membresía MHORIZON de {{ $s->empresa }} (<span style="white-space: nowrap;">RUC {{ $s->ruc }}</span>). Este es el detalle:
    </p>
    @include('emails.partials.datos', ['datos' => ['Consultas incluidas' => \App\Models\Membresia::LIMITE . ' tributarias o contables al mes'] + \App\Services\PrecioMembresia::detalle($s->precio)])

    <p style="margin: 0 0 8px;"><strong>Qué sigue</strong></p>
    @include('emails.partials.lista', ['numerada' => true, 'items' => [
        'Un asesor revisará sus datos y le enviará la factura a este correo.',
        'Con el pago confirmado, crearemos su usuario y activaremos su membresía.',
        'Le avisaremos por correo cuando pueda ingresar. Su usuario será ' . $s->correo . ', con la contraseña que usted eligió.',
    ]])

    <p style="margin: 0 0 16px;">Si tiene alguna pregunta, un asesor le atenderá por WhatsApp o por llamada al <span style="white-space: nowrap;">098 364 3310</span>:</p>
    @include('emails.partials.boton', [
        'url' => 'https://wa.me/593983643310?text=' . rawurlencode('Hola, solicité activar la Membresía MHORIZON. RUC ' . $s->ruc),
        'texto' => 'Hablar con un asesor',
    ])

    <p style="margin: 0;">Agradecemos la confianza depositada en MHORIZON.</p>
@endsection
