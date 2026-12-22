@php
$prueba = $m->origen === 'prueba';
$porCrear = $cuenta === 'creada_por_equipo';
@endphp
@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $m->nombre])

    <p style="margin: 0 0 16px;">
        @if ($prueba)
        Le damos la bienvenida. {{ $cuenta === 'creada' || $porCrear ? 'Su usuario está creado y su' : 'Su' }} prueba gratis de la Membresía MHORIZON
        @else
        Le damos la bienvenida. {{ $cuenta === 'creada' || $porCrear ? 'Su usuario está creado y su' : 'Su' }} Membresía MHORIZON
        @endif
        para {{ $m->empresa }} (RUC {{ $m->ruc }}) está activa.
    </p>

    @include('emails.partials.datos', ['datos' => [
        ($prueba ? 'Prueba activa hasta' : 'Membresía activa hasta') => $m->periodo_vence_at->locale('es')->translatedFormat('j \d\e F \d\e Y'),
        'Consultas incluidas' => $m->limite_consultas . ' tributarias o contables',
        'Respuesta' => 'Por escrito, con informe en PDF',
        'Su usuario' => $cuenta === 'cliente' ? 'El mismo de siempre' : $m->correo,
    ]])

    @if ($porCrear)
    <p style="margin: 0 0 16px;">Primero, cree su contraseña. Escriba su correo, ingrese el código que le enviaremos y defina su contraseña.</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/login/recover-credentials', 'texto' => 'Crear mi contraseña'])
    @endif

    <p style="margin: 0 0 8px;"><strong>Cómo enviar su consulta</strong></p>
    @include('emails.partials.lista', ['numerada' => true, 'items' => [
        'Abra la página de consulta tributaria y elija “Ingresar”.',
        'Entre con su correo y su contraseña' . ($cuenta === 'existente' || $cuenta === 'cliente' ? ' de siempre.' : '.'),
        'Cuéntenos su caso y adjunte sus documentos en PDF. Recibirá la respuesta en este correo.',
    ]])
    @if ($porCrear)
    <p style="margin: 0 0 16px;">La página es <a href="https://mhorizon.com.ec/consulta-tributaria" target="_blank" style="color: #0b57d0; text-decoration: underline;">mhorizon.com.ec/consulta-tributaria</a>.</p>
    @else
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/consulta-tributaria', 'texto' => 'Hacer mi consulta'])
    @endif

    <p style="margin: 0 0 16px;">En el <a href="https://mhorizon.com.ec/loginPage" target="_blank" style="color: #0b57d0; text-decoration: underline;">Portal Cliente</a> encontrará todas sus consultas, sus informes en PDF y los informativos de MHORIZON.</p>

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
