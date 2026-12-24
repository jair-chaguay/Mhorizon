@extends('emails.plantilla')

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado Milton:</p>
    <p style="margin: 0 0 16px;">Una empresa solicitó contratar la Membresía MHORIZON directamente, sin período de prueba. Su usuario todavía no está creado: se crea cuando alguien del equipo acepta la solicitud en la intranet.</p>
    @include('emails.partials.datos', ['datos' => [
        'Empresa' => $s->empresa,
        'RUC' => $s->ruc,
        'Contacto' => $s->nombre . ' (' . $s->perfil . ')',
        'Correo' => $s->correo,
        'Celular' => $s->telefono,
        'Ciudad' => $s->ciudad,
    ]])
    <p style="margin: 0 0 8px;"><strong>Lo que solicitó</strong></p>
    @include('emails.partials.datos', ['datos' => \App\Services\PrecioMembresia::detalle($s->precio)])
    <p style="margin: 0 0 8px;"><strong>Siguientes pasos</strong></p>
    @include('emails.partials.lista', ['numerada' => true, 'items' => [
        'Enviar la factura al cliente y coordinar el pago.',
        'Con el pago confirmado, aceptar la solicitud en la intranet. Al aceptarla se crea el usuario, se activa la membresía y el cliente recibe un correo para ingresar.',
    ]])
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/intranet?solicitud=' . $s->id, 'texto' => 'Revisar la solicitud'])
@endsection
