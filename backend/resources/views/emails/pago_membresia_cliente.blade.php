@extends('emails.plantilla', ['firma' => 'membresia'])

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => $pago->nombre])

    <p style="margin: 0 0 16px;">Le confirmamos que hemos recibido el pago de su Membresía MHORIZON, con el siguiente detalle:</p>
    @include('emails.partials.datos', ['datos' => [
        'Empresa' => $pago->empresa,
        'Monto' => $pago->montoTexto() . ' (incluye IVA)',
        'Referencia' => $pago->client_transaction_id,
        'Autorización' => $pago->codigo_autorizacion,
    ]])

    <p style="margin: 0 0 16px;">Un asesor se comunicará con usted en las próximas horas hábiles para darle la bienvenida y emitir su factura electrónica.</p>

    @if ($cuenta === 'creada')
    <p style="margin: 0 0 16px;">
        Creamos su usuario del Portal Cliente con el correo {{ $pago->correo }}. Para ingresar, primero cree su contraseña:
        escriba su correo, ingrese el código que le enviaremos y defina su contraseña.
    </p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/login/recover-credentials', 'texto' => 'Crear mi contraseña'])
    <p style="margin: 0 0 16px;">Después podrá ingresar con su correo y esa contraseña:</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => 'Ir al Portal Cliente', 'secundario' => true])
    @elseif ($cuenta === 'existente')
    <p style="margin: 0 0 16px;">Puede ingresar al Portal Cliente con su correo y su contraseña de siempre.</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => 'Ir al Portal Cliente'])
    @endif

    <p style="margin: 0;">Agradecemos la confianza depositada en MHORIZON y reiteramos nuestro compromiso de brindarle respaldo especializado en sus decisiones empresariales.</p>
@endsection
