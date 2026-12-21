<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6; max-width: 600px;">
    <p>Estimado(a) {{ $m->nombre }}:</p>

    <p>
        Su <strong>prueba gratis</strong> de la Membresía de Consulta Tributaria MHORIZON para {{ $m->empresa }} (RUC {{ $m->ruc }}) ha terminado:
        @if ($porConsultas)
        ya utilizó sus {{ $m->limite() }} consultas.
        @else
        se cumplieron los {{ \App\Models\Membresia::DIAS_PRUEBA }} días.
        @endif
    </p>

    <p>Si desea contratar y continuar con los beneficios de la membresía, contáctenos al <strong>098 364 3310</strong> (llamada o WhatsApp):</p>

    @include('emails.partials.boton', [
    'url' => 'https://wa.me/593983643310?text=' . rawurlencode('Hola, terminó mi prueba gratis y quiero continuar con la Membresía MHORIZON. RUC ' . $m->ruc),
    'texto' => 'Escribir por WhatsApp',
    'color' => '#25A244',
    ])

    <p>Sus consultas e informes siguen disponibles en el Portal Cliente:</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => 'Ir al Portal Cliente', 'color' => '#0A2C5E'])

    <p>Sus consultas e informes siguen disponibles en el Portal Cliente: <a href="https://mhorizon.com.ec/loginPage">mhorizon.com.ec/loginPage</a>.</p>

    <p>Saludos,<br>MHORIZON<br>www.mhorizon.com.ec</p>
</div>