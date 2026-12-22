@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $m->nombre])

    <p style="margin: 0 0 16px;">
        Nos complace darle la bienvenida como cliente de MHORIZON. Desde hoy, {{ $m->empresa }} (RUC {{ $m->ruc }}) dispone en su Portal Cliente
        del <strong>Panel</strong>, con sus obligaciones tributarias, y de la <strong>Biblioteca</strong> de documentos.
    </p>
    <p style="margin: 0 0 16px;">Su contraseña es la misma de siempre. Puede ingresar con su correo {{ $m->correo }} o con su RUC.</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => 'Ir al Portal Cliente'])

    <p style="margin: 0 0 16px;">Su membresía se mantiene con las mismas consultas y la misma fecha de vencimiento.</p>
    <p style="margin: 0;">Agradecemos la confianza depositada en MHORIZON y reiteramos nuestro compromiso de acompañar el crecimiento de su empresa.</p>
@endsection
