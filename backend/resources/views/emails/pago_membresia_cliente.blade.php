<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6; max-width: 600px;">
    <p>Estimado(a) {{ $pago->nombre }}:</p>
    <p>Gracias por confiar en MHORIZON. Hemos recibido el pago de su <strong>Membresía MHORIZON</strong>.</p>
    <table style="border-collapse: collapse; font-size: 13px; margin: 12px 0;">
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Empresa</td><td>{{ $pago->empresa }}</td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Monto</td><td>{{ $pago->montoTexto() }} (incluye IVA)</td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Referencia</td><td>{{ $pago->client_transaction_id }}</td></tr>
        @if ($pago->codigo_autorizacion)
            <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Autorización</td><td>{{ $pago->codigo_autorizacion }}</td></tr>
        @endif
    </table>
    <p>Un asesor se comunicará con usted en las próximas horas hábiles para activar su membresía y emitir su factura electrónica.</p>
    <p>Saludos cordiales,<br><strong style="color: #0A2C5E;">MHORIZON</strong></p>
</div>