@extends('emails.plantilla', ['firma' => 'aviso'])

@section('contenido')
    <p style="margin: 0 0 16px;">Estimado Milton:</p>
    @if ($pago->estado === 'revisar')
    @include('emails.partials.recuadro', [
        'titulo' => 'Revise este pago antes de activar la membresía',
        'texto' => 'PayPhone lo aprobó, pero el monto o la referencia no coinciden con lo esperado. Confírmelo en PayPhone Business.',
    ])
    @endif
    <p style="margin: 0 0 16px;">Se recibió un <strong>pago de la Membresía MHORIZON</strong> con el siguiente detalle:</p>
    @include('emails.partials.datos', ['datos' => [
        'Empresa' => $pago->empresa,
        'Contacto' => $pago->nombre . ($pago->perfil ? ' (' . $pago->perfil . ')' : ''),
        'Correo' => $pago->correo,
        'Celular' => $pago->telefono,
        'Ciudad' => $pago->ciudad,
        'Mensaje' => $pago->mensaje,
        'Monto' => $pago->montoTexto() . ' (base ' . $pago->montoTexto($pago->monto_base) . ' + IVA ' . $pago->montoTexto($pago->iva) . ')',
        'Referencia' => $pago->client_transaction_id,
        'Transacción PayPhone' => $pago->payphone_transaction_id,
        'Autorización' => $pago->codigo_autorizacion,
        'Tarjeta' => trim($pago->tarjeta . ($pago->ultimos_digitos ? ' terminada en ' . $pago->ultimos_digitos : '')),
        'Usuario del portal' => match ($cuenta) {
            'creada' => 'Creado. El cliente recibió las instrucciones para crear su contraseña',
            'existente' => 'Ya tenía usuario; se reactivó',
            'conflicto' => 'No se creó: ese correo pertenece a un usuario interno o a un cliente',
            'error' => 'No se pudo crear. Revise el registro de errores del servidor',
            default => 'No se creó (pago en revisión)',
        },
    ]])
    <p style="margin: 0;"><strong style="color: #171e27;">Pendiente:</strong> activar la membresía en la intranet y emitir la factura electrónica.</p>
@endsection
