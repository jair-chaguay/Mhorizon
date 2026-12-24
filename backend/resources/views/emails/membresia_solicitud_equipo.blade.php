@extends('emails.plantilla')

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado Milton:</p>
    <p style="margin: 0 0 16px;">
        @switch($tipo)
            @case('activacion') El cliente solicitó activar su Membresía MHORIZON al terminar la prueba. @break
            @case('renovacion') El cliente solicitó renovar su Membresía MHORIZON. @break
            @default El cliente utilizó las consultas de su período y solicitó más consultas.
        @endswitch
    </p>
    @include('emails.partials.datos', ['datos' => [
        'Empresa' => $m->empresa,
        'RUC' => $m->ruc,
        'Contacto' => $m->nombre . ($m->perfil ? ' (' . $m->perfil . ')' : ''),
        'Correo' => $m->correo,
        'Celular' => $m->telefono,
        'Ciudad' => $m->ciudad,
        'Solicitado desde' => ucfirst($desde),
    ] + ($m->solicitud_meses ? \App\Services\PrecioMembresia::detalle(\App\Services\PrecioMembresia::calcular($m->solicitud_meses)) : [])])
    <p style="margin: 0 0 8px;"><strong>Siguientes pasos</strong></p>
    @include('emails.partials.lista', ['numerada' => true, 'items' => [
        'Enviar la factura al cliente y coordinar el pago.',
        'Con el pago confirmado, ' . ($tipo === 'consultas' ? 'agregar las consultas' : 'activar el período') . ' en la intranet, sección Membresías. La solicitud aparece en “Por atender”.',
    ]])
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => 'Ir a la intranet'])
@endsection
