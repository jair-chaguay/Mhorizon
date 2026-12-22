@php
$prueba = $m->origen === 'prueba';
$porCrear = $cuenta === 'creada_por_equipo';
@endphp
@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $m->nombre])

    <p style="margin: 0 0 16px;">
        @if ($prueba)
        Le damos la bienvenida. {{ $cuenta === 'creada' || $porCrear ? 'Su usuario está creado y su' : 'Su' }} <strong>prueba gratis</strong> de la Membresía MHORIZON
        @else
        Le damos la bienvenida. {{ $cuenta === 'creada' || $porCrear ? 'Su usuario está creado y su' : 'Su' }} <strong>Membresía MHORIZON</strong>
        @endif
        para {{ $m->empresa }} (RUC {{ $m->ruc }}) está <strong>activa</strong>.
    </p>

    @include('emails.partials.datos', ['datos' => [
        ($prueba ? 'Prueba activa hasta' : 'Membresía activa hasta') => $m->periodo_vence_at->locale('es')->translatedFormat('j \d\e F \d\e Y'),
        'Consultas incluidas' => $m->limite_consultas . ' tributarias o contables',
        'Respuesta' => 'Por escrito, con informe en PDF',
        'Su usuario' => $cuenta === 'cliente' ? 'El mismo de siempre' : $m->correo,
    ]])

    @if ($porCrear)
    <p style="margin: 0 0 16px;"><strong style="color: #171e27;">Primero, cree su contraseña.</strong> Escriba su correo, ingrese el código que le enviaremos y defina su contraseña.</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/login/recover-credentials', 'texto' => 'Crear mi contraseña'])
    @endif

    <p style="margin: 0 0 8px;"><strong style="color: #171e27;">Cómo enviar su consulta</strong></p>
    @include('emails.partials.lista', ['numerada' => true, 'items' => [
        'Abra la página de consulta tributaria y elija “Ingresar”.',
        'Entre con su correo y su contraseña' . ($cuenta === 'existente' || $cuenta === 'cliente' ? ' de siempre.' : '.'),
        'Cuéntenos su caso y adjunte sus documentos en PDF. Recibirá la respuesta en este correo.',
    ]])
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/consulta-tributaria', 'texto' => 'Hacer mi consulta', 'secundario' => $porCrear])

    <p style="margin: 0 0 16px;">En el <a href="https://mhorizon.com.ec/loginPage" target="_blank" style="color: #b4560f; font-weight: bold;">Portal Cliente</a> encontrará todas sus consultas, sus informes en PDF y los informativos de MHORIZON.</p>

    <p style="margin: 0 0 16px;">
        @if ($prueba)
        La prueba finaliza de forma automática. Para continuar con la membresía, solicite su activación desde el Portal Cliente (USD 110 + IVA al mes).
        @else
        Antes de que termine su período, puede renovarla desde el Portal Cliente.
        @endif
        Las consultas de cada período no se acumulan.
    </p>

    <p style="margin: 0;">Agradecemos la confianza depositada en MHORIZON. Será un gusto acompañar a su empresa en sus decisiones tributarias y contables.</p>
@endsection
