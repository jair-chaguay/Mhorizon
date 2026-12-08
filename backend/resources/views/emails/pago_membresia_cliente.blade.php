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
        @if ($cuenta === 'creada')
        <div style="background: #fdf4ec; border-left: 4px solid #D4681C; padding: 12px 16px; margin: 16px 0;">
            <p style="margin: 0 0 8px;"><strong>Su acceso al Portal de Miembros MHORIZON</strong></p>
            <p style="margin: 0 0 8px;">Creamos su cuenta con el correo <strong>{{ $pago->correo }}</strong>. Para crear su contraseña:</p>
            <ol style="margin: 0 0 8px; padding-left: 18px;">
                <li>Ingrese a <a href="https://mhorizon.com.ec/login/recover-credentials">mhorizon.com.ec/login/recover-credentials</a>.</li>
                <li>Escriba su correo y le enviaremos un código.</li>
                <li>Ingrese el código y cree su contraseña.</li>
            </ol>
            <p style="margin: 0;">Luego inicie sesión en <a href="https://mhorizon.com.ec/loginPage">mhorizon.com.ec/loginPage</a> con su correo y su contraseña.</p>
        </div>
    @elseif ($cuenta === 'existente')
        <p>Ya puede ingresar al Portal de Miembros en <a href="https://mhorizon.com.ec/loginPage">mhorizon.com.ec/loginPage</a> con su correo y su contraseña de siempre.</p>
    @endif

    <p>Un asesor se comunicará con usted en las próximas horas hábiles para darle la bienvenida y emitir su factura electrónica.</p>
</div>