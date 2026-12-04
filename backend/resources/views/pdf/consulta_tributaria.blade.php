<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<style>
    @page { margin: 110px 60px 80px 60px; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 10pt; color: #1f2937; line-height: 1.5; }

    header { position: fixed; top: -85px; left: 0; right: 0; height: 60px; border-bottom: 2px solid #D4681C; }
    header .marca { font-size: 20pt; font-weight: bold; color: #0A2C5E; letter-spacing: 2px; }
    header .marca span { color: #D4681C; }
    header .lema { font-size: 8pt; color: #6b7280; }
    footer { position: fixed; bottom: -55px; left: 0; right: 0; font-size: 7.5pt; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 6px; }

    h1 { font-size: 14pt; color: #0A2C5E; text-align: center; margin: 0 0 4px; }
    .sub { text-align: center; font-size: 8.5pt; color: #6b7280; margin-bottom: 16px; }
    .seccion { font-size: 10.5pt; font-weight: bold; color: #0A2C5E; text-transform: uppercase; border-bottom: 1px solid #D4681C; padding-bottom: 3px; margin: 18px 0 8px; }

    table.datos { width: 100%; border-collapse: collapse; font-size: 9pt; }
    table.datos td { border: 1px solid #e5e7eb; padding: 5px 8px; vertical-align: top; }
    table.datos td.etq { width: 32%; background: #f4f5f7; font-weight: bold; color: #0A2C5E; }

    .consulta { background: #fdf4ec; border-left: 3px solid #D4681C; padding: 8px 12px; }

    .cuerpo h2 { font-size: 10.5pt; color: #0A2C5E; margin: 16px 0 6px; }
    .cuerpo h3, .cuerpo h4 { font-size: 10pt; color: #D4681C; margin: 12px 0 4px; }
    .cuerpo p { margin: 0 0 8px; text-align: justify; }
    .cuerpo ul, .cuerpo ol { margin: 0 0 8px 18px; padding: 0; }
    .cuerpo li { margin-bottom: 4px; text-align: justify; }
    .cuerpo li p, .cuerpo td p, .cuerpo th p { margin: 0; }
    .cuerpo table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 8.5pt; }
    .cuerpo th, .cuerpo td { border: 1px solid #d1d5db; padding: 4px 6px; }
    .cuerpo th { background: #0A2C5E; color: #ffffff; }
    .cuerpo blockquote { border-left: 3px solid #d1d5db; margin: 8px 0; padding-left: 10px; color: #4b5563; }

    .nota { margin-top: 22px; font-size: 7.5pt; color: #6b7280; font-style: italic; border-top: 1px solid #e5e7eb; padding-top: 8px; text-align: justify; }
    .firma { margin-top: 24px; font-weight: bold; color: #0A2C5E; }
</style>
</head>
<body>
    <header>
        <div class="marca">MH<span>O</span>RIZON</div>
        <div class="lema">Consultoría tributaria y contable · www.mhorizon.com.ec</div>
    </header>

    <footer>
        MHORIZON-ECUADOR S.A. · Informe confidencial preparado para {{ $consultante->empresa }}
    </footer>

    <h1>
        @if ($consulta->tipo === 'fuera_de_alcance')
            INFORME DE CONSULTA
        @else
            INFORME DE CONSULTA {{ mb_strtoupper($consulta->tipoTexto()) }}
        @endif
    </h1>
    <div class="sub">N.º CT-{{ $consulta->id }} · Emitido el {{ now()->format('d/m/Y') }}</div>

    <div class="seccion">1. Datos del consultante</div>
    <table class="datos">
        <tr><td class="etq">Nombres y apellidos</td><td>{{ $consultante->nombres }}</td></tr>
        <tr><td class="etq">Cargo</td><td>{{ $consultante->cargo }}</td></tr>
        <tr><td class="etq">Empresa</td><td>{{ $consultante->empresa }}</td></tr>
        <tr><td class="etq">Actividad económica</td><td>{{ $consultante->actividad_economica ?: 'No indicada' }}</td></tr>
        <tr><td class="etq">Ingresos anuales</td><td>{{ $consultante->ingresos ?: 'No indicados' }}</td></tr>
        <tr><td class="etq">Fecha de la consulta</td><td>{{ $consulta->created_at->format('d/m/Y') }}</td></tr>
    </table>

    <div class="seccion">2. Consulta</div>
    <div class="consulta">{!! nl2br(e($consulta->consulta)) !!}</div>

    <div class="seccion">3. Respuesta</div>
    <div class="cuerpo">{!! $cuerpo !!}</div>

    <div class="nota">
        Este informe es orientativo y se basa en la información proporcionada por el consultante y en la normativa
        vigente a la fecha de su emisión. No sustituye un análisis integral de la situación particular de la empresa.
        Para un acompañamiento de su caso, el equipo de MHORIZON está a su disposición.
    </div>

    <div class="firma">MHORIZON-ECUADOR</div>
</body>
</html>


