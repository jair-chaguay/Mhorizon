<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6; max-width: 600px;">
    <p>Estimado(a) {{ $m->nombre }}:</p>

    <p>
        Su <strong>prueba gratis</strong> de la Membresía de Consultoría Tributaria MHORIZON para {{ $m->empresa }} (RUC {{ $m->ruc }}) ha terminado:
        @if ($porConsultas)
            ya utilizó sus {{ $m->limite() }} consultas.
        @else
            se cumplieron los {{ \App\Models\Membresia::DIAS_PRUEBA }} días.
        @endif
    </p>

    <p>Si desea contratar y continuar con los beneficios de la membresía, contáctenos al <strong>098 364 3310</strong> (llamada o WhatsApp):</p>

    <p>
        <a href="https://wa.me/593983643310?text={{ rawurlencode('Hola, terminó mi prueba gratis y quiero continuar con la Membresía MHORIZON. RUC ' . $m->ruc) }}"
           style="display: inline-block; background: #D4681C; color: #ffffff; padding: 10px 18px; border-radius: 6px; text-decoration: none; font-weight: bold;">Escribir por WhatsApp</a>
    </p>

    <p>Sus consultas e informes siguen disponibles en el Portal Cliente: <a href="https://mhorizon.com.ec/loginPage">mhorizon.com.ec/loginPage</a>.</p>

    <p>Saludos,<br>MHORIZON<br>www.mhorizon.com.ec</p>
</div>
