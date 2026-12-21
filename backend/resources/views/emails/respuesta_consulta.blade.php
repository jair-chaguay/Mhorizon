<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6; max-width: 600px;">
    <p>Estimado(a) {{ $consultante->nombres }}:</p>

    <p>Reciba un cordial saludo de parte de MHORIZON.</p>

    <p>
        En atención a la consulta {{ $tipoTexto }} que nos envió el {{ $consulta->created_at->format('d/m/Y') }}
        (N.º CTC-{{ $consulta->id }}), adjunto encontrará el informe con la respuesta de nuestra consultoría
        y su fundamento normativo.
    </p>

    <p>
        <strong>¿Tiene una duda puntual sobre esta respuesta?</strong> Puede hacernos hasta
        {{ \App\Models\ConsultaTributaria::MAX_ACLARACIONES }} preguntas de aclaración durante los próximos
        {{ \App\Models\ConsultaTributaria::DIAS_ACLARACION }} días, sin que se descuenten de sus consultas:
    </p>
    @include('emails.partials.boton', ['url' => $url, 'texto' => 'Hacer una pregunta de aclaración', 'ancho' => 320, 'enlace' => true])

    <p>
        Saludos cordiales,<br>
        <strong style="color: #0A2C5E;">MHORIZON</strong><br>
        <span style="color: #6b7280; font-size: 12px;">Consulta tributaria y contable · www.mhorizon.com.ec</span>
    </p>
</div>