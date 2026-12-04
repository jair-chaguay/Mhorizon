<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6; max-width: 600px;">
    <p>Estimado(a) {{ $consultante->nombres }}:</p>

    <p>Reciba un cordial saludo de parte de MHORIZON.</p>

    <p>
        En atención a la consulta {{ $tipoTexto }} que nos envió el {{ $consulta->created_at->format('d/m/Y') }}
        (N.º CT-{{ $consulta->id }}), adjunto encontrará el informe con la respuesta de nuestra consultoría
        y su fundamento normativo.
    </p>

    <p>Si tiene alguna inquietud sobre el contenido del informe, puede responder a este correo y con gusto le atenderemos.</p>

    <p>
        Saludos cordiales,<br>
        <strong style="color: #0A2C5E;">MHORIZON</strong><br>
        <span style="color: #6b7280; font-size: 12px;">Consultoría tributaria y contable · www.mhorizon.com.ec</span>
    </p>
</div>