@php($prueba = $m->origen === 'prueba')
<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6; max-width: 600px;">
    <p>Estimado(a) {{ $m->nombre }}:</p>
    <p>
        @if ($prueba)
            Su <strong>prueba gratis</strong> de la Membresía de Consultoría Tributaria MHORIZON ya está <strong>activa</strong>
        @else
            Su <strong>Membresía de Consultoría Tributaria MHORIZON</strong> ya está <strong>activa</strong>
        @endif
        para {{ $m->empresa }} (RUC {{ $m->ruc }}).
    </p>

    <table style="border-collapse: collapse; font-size: 13px; margin: 12px 0;">
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">{{ $prueba ? 'Prueba hasta' : 'Activa hasta' }}</td><td><strong>{{ $m->periodo_vence_at->locale('es')->translatedFormat('j \d\e F \d\e Y') }}</strong></td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Consultas incluidas</td><td>{{ $m->limite_consultas }} tributarias o contables</td></tr>
        <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Respuesta</td><td>Por escrito, con informe en PDF</td></tr>
    </table>

    <p><strong>Cómo hacer su consulta</strong></p>
    <ol style="margin: 0 0 12px; padding-left: 18px;">
        <li>Ingrese a <a href="https://mhorizon.com.ec/consulta-tributaria">mhorizon.com.ec/consulta-tributaria</a>.</li>
        <li>En el chat elija <strong>“Ingresar mi RUC”</strong> y escriba <strong>{{ $m->ruc }}</strong>.</li>
        <li>Cuéntenos su caso y adjunte sus documentos en PDF. La respuesta llegará a este correo.</li>
    </ol>

    <div style="background: #fdf4ec; border-left: 4px solid #D4681C; padding: 12px 16px; margin: 16px 0;">
        <p style="margin: 0 0 8px;"><strong>Su acceso al Portal Cliente</strong></p>
        <p style="margin: 0 0 8px;">Ahí verá todas sus consultas, sus informes en PDF y los informativos de MHORIZON.</p>
        @if ($cuenta === 'creada_por_equipo')
            <p style="margin: 0 0 8px;">Creamos su usuario con el correo <strong>{{ $m->correo }}</strong>. Para crear su contraseña:</p>
            <ol style="margin: 0 0 8px; padding-left: 18px;">
                <li>Ingrese a <a href="https://mhorizon.com.ec/login/recover-credentials">mhorizon.com.ec/login/recover-credentials</a>.</li>
                <li>Escriba su correo y le enviaremos un código.</li>
                <li>Ingrese el código y cree su contraseña.</li>
            </ol>
            <p style="margin: 0;">Luego inicie sesión en <a href="https://mhorizon.com.ec/loginPage">mhorizon.com.ec/loginPage</a>.</p>
        @elseif ($cuenta === 'creada')
            <p style="margin: 0;">Inicie sesión en <a href="https://mhorizon.com.ec/loginPage">mhorizon.com.ec/loginPage</a> con su correo <strong>{{ $m->correo }}</strong> y la contraseña que creó al registrarse.</p>
        @elseif ($cuenta === 'existente' || $cuenta === 'cliente')
            <p style="margin: 0;">Inicie sesión en <a href="https://mhorizon.com.ec/loginPage">mhorizon.com.ec/loginPage</a> con su correo y su contraseña de siempre.</p>
        @endif
    </div>

    <p style="color: #6b7280; font-size: 12px;">
        @if ($prueba)
            Al terminar la prueba se desactiva sola. Si desea seguir, puede activar la membresía desde el Portal Cliente o un asesor de MHORIZON le contactará
            (USD 110 + IVA al mes).
        @else
            Antes de que termine su período puede renovarla desde el Portal Cliente.
        @endif
        Las consultas de cada período no se acumulan.
    </p>
</div>
