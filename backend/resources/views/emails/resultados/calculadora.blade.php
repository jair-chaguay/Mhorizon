@extends('emails.plantilla')

@section('contenido')
    @include('emails.partials.saludo', ['nombre' => 'cliente'])

    <p style="margin: 0 0 16px;">Gracias por utilizar la calculadora tributaria de MHORIZON. Este es el resumen de su proyección:</p>
    @include('emails.partials.datos', ['datos' => [
        'Contribuyente' => $registro->tipo_contribuyente === 'Natural' ? 'Persona natural' : 'Persona jurídica',
        'Régimen' => $registro->regimen ? 'RIMPE' : 'General',
        'Base imponible' => '$' . number_format($resultados['base'] ?? 0, 2),
        'Impuesto causado' => '$' . number_format($resultados['causado'] ?? 0, 2),
        'Rebaja por gastos personales' => ($resultados['rebaja'] ?? 0) > 0 ? '- $' . number_format($resultados['rebaja'], 2) : null,
        'Créditos tributarios' => ($resultados['creditos'] ?? 0) > 0 ? '- $' . number_format($resultados['creditos'], 2) : null,
        (($resultados['pagar'] ?? 0) < 0 ? 'Saldo a favor' : 'Impuesto a pagar') => '$' . number_format(abs($resultados['pagar'] ?? 0), 2),
    ]])

    <p style="margin: 0 0 16px;">Este cálculo es referencial y depende de los datos ingresados. Para confirmar el valor y revisar cómo aplicarlo en su caso, converse con uno de nuestros asesores:</p>
    @include('emails.partials.boton', [
        'url' => 'https://wa.me/593983643310?text=' . rawurlencode('Hola, hice un cálculo en la calculadora tributaria de MHORIZON y quisiera hablar con un asesor.'),
        'texto' => 'Hablar con un asesor',
    ])

    <p style="margin: 0;">Agradecemos su interés en MHORIZON. Será un gusto acompañarle en sus decisiones tributarias.</p>
@endsection
