<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6;">
    <p><strong>Nuevo registro en la Membresía MHORIZON (prueba gratis de 30 días)</strong></p>
    <p>
        <strong>Empresa:</strong> {{ $m->empresa }}<br>
        <strong>RUC:</strong> {{ $m->ruc }}<br>
        <strong>Nombre:</strong> {{ $m->nombre }} ({{ $m->perfil }})<br>
        <strong>Correo:</strong> {{ $m->correo }}<br>
        <strong>Teléfono:</strong> {{ $m->telefono }}<br>
        <strong>Ciudad:</strong> {{ $m->ciudad }}
    </p>
    <p>
        <strong>Prueba hasta:</strong> {{ $m->periodo_vence_at->locale('es')->translatedFormat('j \d\e F \d\e Y') }}<br>
        <strong>Cuenta del portal:</strong>
        @switch($cuenta)
            @case('creada') creada (rol miembro) con la contraseña que eligió el cliente. @break
            @case('creada_por_equipo') creada por el equipo (rol miembro). El cliente recibió las instrucciones para crear su contraseña. @break
            @case('existente') ya existía (rol miembro). @break
            @case('cliente') es un cliente con servicios: la membresía se vinculó a su cuenta del Portal Cliente. @break
            @default no se creó.
        @endswitch
    </p>
    <p>Puede verla, activarla o desactivarla en la intranet, sección <strong>Membresías</strong>.</p>
</div>
