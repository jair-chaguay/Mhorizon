<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6;">
    @if ($pago->estado === 'revisar')
        <p style="color: #b91c1c;"><strong>⚠ PayPhone aprobó el pago, pero el monto o la referencia no coinciden con lo esperado. Revíselo en PayPhone Business antes de activar.</strong></p>
    @endif
    <p><strong>Nuevo pago de Membresía MHORIZON</strong></p>
    <p>
        <strong>Nombre:</strong> {{ $pago->nombre }}<br>
        <strong>Empresa:</strong> {{ $pago->empresa }}<br>
        <strong>Correo:</strong> {{ $pago->correo }}<br>
        <strong>Teléfono:</strong> {{ $pago->telefono }}<br>
        <strong>Ciudad:</strong> {{ $pago->ciudad }}<br>
        <strong>Perfil:</strong> {{ $pago->perfil }}<br>
        <strong>Mensaje:</strong> {{ $pago->mensaje ?: '—' }}
    </p>
    <p>
        <strong>Monto:</strong> {{ $pago->montoTexto() }} (base {{ $pago->montoTexto($pago->monto_base) }} + IVA {{ $pago->montoTexto($pago->iva) }})<br>
        <strong>Referencia:</strong> {{ $pago->client_transaction_id }}<br>
        <strong>Transacción PayPhone:</strong> {{ $pago->payphone_transaction_id }}<br>
        <strong>Autorización:</strong> {{ $pago->codigo_autorizacion ?: '—' }}<br>
        <strong>Tarjeta:</strong> {{ $pago->tarjeta ?: '—' }} {{ $pago->ultimos_digitos ? '•••• ' . $pago->ultimos_digitos : '' }}
    </p>
    <p>Pendiente: activar la membresía y emitir la factura electrónica.</p>
</div>