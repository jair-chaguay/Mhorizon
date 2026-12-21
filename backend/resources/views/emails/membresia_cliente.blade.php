<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6; max-width: 600px;">
    <p>Estimado(a) {{ $m->nombre }}:</p>

    <p><strong>{{ $m->empresa }}</strong> (RUC {{ $m->ruc }}) ya es cliente de MHORIZON. Desde hoy, en su Portal Cliente verá también su <strong>Panel</strong>, con sus obligaciones tributarias, y su <strong>Biblioteca</strong> de documentos.</p>

    <p>Su usuario y su contraseña son los mismos de siempre. Inicie sesión con su correo <strong>{{ $m->correo }}</strong> o con su RUC.</p>
    @include('emails.partials.boton', ['url' => 'https://mhorizon.com.ec/loginPage', 'texto' => 'Ir al Portal Cliente'])

    <p>Su membresía sigue igual: conserva sus consultas y su fecha de vencimiento.</p>

    <p>Saludos,<br>MHORIZON<br>www.mhorizon.com.ec</p>
</div>