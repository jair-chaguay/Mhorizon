@extends('emails.plantilla', ['firma' => 'membresia'])

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $m->nombre])

    <p style="margin: 0 0 16px;">
        Le informamos que la prueba gratis de la Membresía MHORIZON para {{ $m->empresa }} (RUC {{ $m->ruc }}) ha finalizado:
        @if ($porConsultas)
        ya utilizó sus {{ $m->limite() }} consultas.
        @else
        se cumplieron los {{ \App\Models\Membresia::DIAS_PRUEBA }} días.
        @endif
        Gracias por permitirnos acompañarle durante este tiempo.
    </p>
    <p style="margin: 0 0 16px;">Para seguir contando con el respaldo de nuestros especialistas, solicite la activación de su membresía desde el Portal Cliente:</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => 'Activar mi membresía'])

    <p style="margin: 0 0 16px;">Si prefiere conversarlo antes, un asesor le atenderá por WhatsApp o por llamada al <span style="white-space: nowrap;">098 364 3310</span>:</p>
    @include('emails.partials.boton', [
        'url' => 'https://wa.me/593983643310?text=' . rawurlencode('Hola, terminó mi prueba gratis y quiero continuar con la Membresía MHORIZON. RUC ' . $m->ruc),
        'texto' => 'Hablar con un asesor',
        'secundario' => true,
    ])

    <p style="margin: 0;">Sus consultas e informes siguen disponibles en el Portal Cliente. Agradecemos la confianza depositada en MHORIZON.</p>
@endsection
