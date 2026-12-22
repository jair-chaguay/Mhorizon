@extends('emails.plantilla', ['firma' => 'aviso'])

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado equipo:</p>
    <p style="margin: 0 0 16px;">Se registró una nueva empresa en la <strong>prueba gratis de {{ \App\Models\Membresia::DIAS_PRUEBA }} días</strong> de la Membresía MHORIZON.</p>
    @include('emails.partials.datos', ['datos' => [
        'Empresa' => $m->empresa,
        'RUC' => $m->ruc,
        'Contacto' => $m->nombre . ($m->perfil ? ' (' . $m->perfil . ')' : ''),
        'Correo' => $m->correo,
        'Celular' => $m->telefono,
        'Ciudad' => $m->ciudad,
        'Prueba activa hasta' => $m->periodo_vence_at->locale('es')->translatedFormat('j \d\e F \d\e Y'),
        'Usuario del portal' => match ($cuenta) {
            'creada' => 'Creado con la contraseña que eligió el cliente',
            'creada_por_equipo' => 'Creado por el equipo. El cliente recibió las instrucciones para crear su contraseña',
            'existente' => 'Ya tenía usuario',
            'cliente' => 'Es cliente con servicios: la membresía quedó vinculada a su usuario',
            default => 'No se creó',
        },
    ]])
    <p style="margin: 0;">Puede verla, activarla o desactivarla en la intranet, sección <strong>Membresías</strong>.</p>
@endsection
