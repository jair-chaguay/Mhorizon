@php
$prueba = $m->origen === 'prueba';
$porCrear = $cuenta === 'creada_por_equipo';
@endphp
@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $m->nombre])

    <p style="margin: 0 0 16px;">
        Le damos la bienvenida a la Membresía MHORIZON.
        @if ($porCrear)
        Su usuario ya está creado; solo falta que cree su contraseña.
        @elseif ($cuenta === 'creada')
        Su usuario y su contraseña ya están creados.
        @else
        Puede ingresar con su usuario y su contraseña de siempre.
        @endif
    </p>

    <p style="margin: 0 0 8px;">{{ $prueba ? 'La membresía gratuita' : 'Su membresía' }} le ofrece lo siguiente:</p>
    @include('emails.partials.datos', ['datos' => [
        ($prueba ? 'Prueba activa hasta' : 'Membresía activa hasta') => $m->periodo_vence_at->locale('es')->translatedFormat('j \d\e F \d\e Y'),
        'Consultas incluidas' => $m->limite_consultas . ' tributarias o contables',
        'Respuesta' => 'Por escrito, con informe en PDF',
        'Aclaraciones' => 'Usted podrá solicitar aclaraciones a la respuesta obtenida',
        'Su usuario' => $cuenta === 'cliente' ? 'El mismo de siempre' : $m->correo,
    ]])

    @if ($porCrear)
    <p style="margin: 0 0 16px;">Primero, cree su contraseña. Escriba su correo, ingrese el código que le enviaremos y defina su contraseña.</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/login/recover-credentials', 'texto' => 'Crear mi contraseña'])
    @endif

    <p style="margin: 0 0 8px;"><strong>Cómo enviar su consulta</strong></p>
    <p style="margin: 0 0 16px;">Ingrese al portal de consultas haciendo clic en el siguiente botón:</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/consulta-tributaria', 'texto' => 'Hacer mi consulta', 'secundario' => $porCrear])

    <p style="margin: 0 0 16px;">En su portal encontrará todas sus consultas, sus informes en PDF y los informativos de MHORIZON.</p>

    <p style="margin: 0 0 16px;">
        @if ($prueba)
        La prueba finaliza de forma automática. Si usted desea continuar con nuestra membresía, solicite su activación a través de su portal.
        @else
        Antes de que termine su período, puede solicitar la renovación a través de su portal. Las consultas de cada período no se acumulan.
        @endif
    </p>

    <p style="margin: 0;">
        @if ($prueba)
        Esperamos tener la oportunidad de ganarnos su confianza y poner nuestra experiencia al servicio de las decisiones y el crecimiento de su empresa.
        @else
        Agradecemos la confianza depositada en MHORIZON. Será un gusto poner nuestra experiencia al servicio de las decisiones y el crecimiento de su empresa.
        @endif
    </p>
@endsection
