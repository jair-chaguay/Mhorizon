<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6; max-width: 600px;">
    <p>Estimado(a) {{ $m->nombre }}:</p>
    <p>
        Su <strong>prueba gratis de 30 días</strong> de la Membresía de Consultoría Tributaria MHORIZON ya está <strong>activa</strong>
        para {{ $m->empresa }} (RUC {{ $m->ruc }}).
    </p>

    <table style="border-collapse: collapse; font-size: 13px; margin: 12px 0;">
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Prueba hasta</td><td><strong>{{ $m->periodo_vence_at->locale('es')->translatedFormat('j \d\e F \d\e Y') }}</strong></td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Consultas incluidas</td><td>{{ $m->limite_consultas }} tributarias o contables</td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Respuesta</td><td>Por escrito, con informe en PDF, en 2 días hábiles</td></tr>
    </table>

    <p><strong>Cómo hacer su primera consulta</strong></p>
    <ol style="margin: 0 0 12px; padding-left: 18px;">
        <li>Ingrese a <a href="https://mhorizon.com.ec/soluciones/membresia#consultar">mhorizon.com.ec/soluciones/membresia</a>.</li>
        <li>En el chat elija <strong>“Ingresar mi RUC”</strong> y escriba <strong>{{ $m->ruc }}</strong>.</li>
        <li>Cuéntenos su caso y adjunte sus documentos en PDF. La respuesta llegará a este correo.</li>
    </ol>

    @if ($cuenta === 'creada')
        <div style="background: #fdf4ec; border-left: 4px solid #D4681C; padding: 12px 16px; margin: 16px 0;">
            <p style="margin: 0 0 8px;"><strong>Su acceso al Portal de Miembros</strong></p>
            <p style="margin: 0 0 8px;">Ahí verá todas sus consultas, sus respuestas y los informes en PDF. Creamos su usuario con el correo <strong>{{ $m->correo }}</strong>. Para crear su contraseña:</p>
            <ol style="margin: 0 0 8px; padding-left: 18px;">
                <li>Ingrese a <a href="https://mhorizon.com.ec/login/recover-credentials">mhorizon.com.ec/login/recover-credentials</a>.</li>
                <li>Escriba su correo y le enviaremos un código.</li>
                <li>Ingrese el código y cree su contraseña.</li>
            </ol>
            <p style="margin: 0;">Luego inicie sesión en <a href="https://mhorizon.com.ec/loginPage">mhorizon.com.ec/loginPage</a>.</p>
        </div>
    @elseif ($cuenta === 'existente')
        <p>Ya puede ingresar al Portal de Miembros en <a href="https://mhorizon.com.ec/loginPage">mhorizon.com.ec/loginPage</a> con su correo y su contraseña de siempre para ver sus consultas.</p>
    @endif

    <p style="color: #6b7280; font-size: 12px;">
        Al terminar los 30 días la prueba se desactiva sola. Si desea seguir, un asesor de MHORIZON le contactará para coordinar la membresía
        (USD 110 + IVA al mes). Las consultas de cada período no se acumulan.
    </p>
</div>
