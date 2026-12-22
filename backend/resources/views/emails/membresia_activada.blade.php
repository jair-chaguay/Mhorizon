@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $m->nombre])

    <p style="margin: 0 0 16px;">
        Le confirmamos que recibimos su pago. La Membresía MHORIZON de {{ $m->empresa }} (<span style="white-space: nowrap;">RUC {{ $m->ruc }}</span>)
        {{ $renovacion ? 'ha sido renovada' : 'ya está activa' }} con el siguiente detalle:
    </p>
    @include('emails.partials.datos', ['datos' => [
        'Membresía activa hasta' => $m->periodo_vence_at->locale('es')->translatedFormat('j \d\e F \d\e Y'),
        'Consultas incluidas' => $m->limite_consultas . ' tributarias o contables',
        'Respuesta' => 'Por escrito, con informe en PDF',
        'Aclaraciones' => 'Usted podrá solicitar aclaraciones a la respuesta obtenida',
    ]])

    <p style="margin: 0 0 16px;">Ya puede enviar sus consultas al equipo de especialistas:</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/consulta-tributaria', 'texto' => 'Hacer mi consulta'])

    <p style="margin: 0 0 16px;">
        Ingrese con su usuario y su contraseña de siempre. En su portal encontrará sus consultas, sus informes en PDF y la fecha de vencimiento de su membresía.
        Las consultas de cada período no se acumulan.
    </p>
    <p style="margin: 0;">
        {{ $renovacion ? 'Agradecemos que continúe confiando en MHORIZON.' : 'Agradecemos la confianza depositada en MHORIZON.' }}
        Será un gusto poner nuestra experiencia al servicio de las decisiones y el crecimiento de su empresa.
    </p>
@endsection
