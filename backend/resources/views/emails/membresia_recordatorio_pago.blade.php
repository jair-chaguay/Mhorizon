@php($dias = max(1, $m->diasDelPeriodo()))
@php($fecha = $m->periodo_vence_at->locale('es')->translatedFormat('j \d\e F \d\e Y'))
<div style="font-family: Arial, sans-serif; color: #1f2937; font-size: 14px; line-height: 1.6; max-width: 600px;">
    <p>Estimado(a) {{ $m->nombre }}:</p>

    @if ($prueba)
        <p>Su <strong>prueba gratis</strong> de la Membresía de Consultoría Tributaria MHORIZON para {{ $m->empresa }} (RUC {{ $m->ruc }}) termina en <strong>{{ $dias }} {{ $dias === 1 ? 'día' : 'días' }}</strong>, el <strong>{{ $fecha }}</strong>.</p>
        <p>Para seguir contando con nuestros especialistas, contrate la membresía: hasta 10 consultas al mes por <strong>USD 110 + IVA</strong>.</p>
    @else
        <p>Su <strong>Membresía de Consultoría Tributaria MHORIZON</strong> para {{ $m->empresa }} (RUC {{ $m->ruc }}) vence en <strong>{{ $dias }} {{ $dias === 1 ? 'día' : 'días' }}</strong>, el <strong>{{ $fecha }}</strong>.</p>
        <p>Para renovarla, realice el pago del siguiente período (<strong>USD 110 + IVA</strong>).
            @if ($m->gracia_hasta_at)
                Tiene plazo para pagar hasta el {{ $m->gracia_hasta_at->locale('es')->translatedFormat('j \d\e F \d\e Y') }}; después la membresía se desactiva.
            @endif
        </p>
    @endif

    <p>Puede pedir la {{ $prueba ? 'activación' : 'renovación' }} desde su Portal Cliente (<a href="https://mhorizon.com.ec/loginPage">mhorizon.com.ec/loginPage</a>) o escribirnos al <strong>098 364 3310</strong>. Un asesor le enviará la factura.</p>

    <p>
        <a href="https://wa.me/593983643310?text={{ rawurlencode('Hola, quiero ' . ($prueba ? 'contratar' : 'renovar') . ' la Membresía MHORIZON. RUC ' . $m->ruc) }}"
           style="display: inline-block; background: #D4681C; color: #ffffff; padding: 10px 18px; border-radius: 6px; text-decoration: none; font-weight: bold;">Escribir por WhatsApp</a>
    </p>

    <p>Saludos,<br>MHORIZON<br>www.mhorizon.com.ec</p>
</div>