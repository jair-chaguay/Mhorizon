<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6;">
    <p><strong>
        @switch($tipo)
            @case('activacion') El cliente quiere activar su Membresía MHORIZON al terminar la prueba. @break
            @case('renovacion') El cliente quiere renovar su Membresía MHORIZON. @break
            @default El cliente usó sus consultas del período y pide más.
        @endswitch
    </strong></p>
    <p>
        <strong>Empresa:</strong> {{ $m->empresa }}<br>
        <strong>RUC:</strong> {{ $m->ruc }}<br>
        <strong>Contacto:</strong> {{ $m->nombre }} ({{ $m->perfil }})<br>
        <strong>Correo:</strong> {{ $m->correo }}<br>
        <strong>Celular:</strong> {{ $m->telefono }}<br>
        <strong>Ciudad:</strong> {{ $m->ciudad }}
    </p>
    <p>Lo pidió desde {{ $desde }}.</p>
    <p>
        Siguiente paso: enviarle la factura y coordinar el pago. Con el pago confirmado, active el período
        (o agregue las consultas) en la intranet, sección <strong>Membresías</strong>; la solicitud aparece en “Por atender”.
    </p>
</div>
