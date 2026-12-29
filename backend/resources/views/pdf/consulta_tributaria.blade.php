@php
    $rutaLogo = resource_path('pdf/LOGOTIPO.svg');
    $logo = is_file($rutaLogo) ? 'data:image/svg+xml;base64,' . base64_encode(file_get_contents($rutaLogo)) : null;
    $fecha = \Illuminate\Support\Str::ucfirst(now()->locale('es')->translatedFormat('F j, Y'));
    $destinatario = trim(($consultante->titulo ?? '') . ' ' . $consultante->nombres);
@endphp

<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<style>
    @page { margin: 105pt 72pt 80pt 72pt; }
    body { font-family: 'Times New Roman', Times, serif; font-size: 11.5pt; color: #000; line-height: 1.2; }

    header { position: fixed; top: -80pt; left: 0; right: 0; height: 50pt; border-bottom: 1.5pt solid #ED7D31; text-align: right; }
    header img { width: 190pt; height: 26pt; margin-top: 12pt; }
    header .marca { font-family: Helvetica, Arial, sans-serif; font-size: 22pt; font-weight: bold; color: #1f2937; letter-spacing: 1pt; padding-top: 12pt; }
    header .marca span { color: #ED7D31; }

    footer { position: fixed; bottom: -48pt; left: 0; right: 0; height: 22pt; border-top: 1.5pt solid #ED7D31; padding-top: 4pt; font-size: 9.5pt; }
    footer table { width: 100%; border-collapse: collapse; }
    footer td { padding: 0; }
    footer .pagina:after { content: counter(page); }

    p { margin: 0 0 10pt; text-align: justify; }
    .encabezado { width: 100%; border-collapse: collapse; margin: 0 0 30pt; }
    .encabezado td { padding: 0; vertical-align: baseline; }
    .encabezado .numero { text-align: right; font-weight: bold; }

    .destinatario { margin: 0 0 14pt; line-height: 1.15; }

    .cuerpo h2 { font-size: 11.5pt; font-weight: bold; text-transform: uppercase; margin: 14pt 0 10pt; }
    .cuerpo h3 { font-size: 11.5pt; font-weight: bold; text-decoration: underline; margin: 12pt 0 10pt; }
    .cuerpo h4 { font-size: 11.5pt; font-weight: bold; margin: 12pt 0 8pt; }
    .cuerpo ul, .cuerpo ol { margin: 0 0 10pt 0; padding-left: 22pt; }
    .cuerpo li { margin-bottom: 8pt; text-align: justify; }
    .cuerpo li p { margin: 0 0 6pt; }
    .cuerpo blockquote { margin: 0 0 10pt 36pt; font-style: italic; }
    .cuerpo table { border-collapse: collapse; margin: 6pt auto 10pt; font-size: 10.5pt; }
    .cuerpo th, .cuerpo td { border: 0.75pt solid #000; padding: 2pt 5pt; }
    .cuerpo th { background: #d9d9d9; text-align: center; }
    .cuerpo td p, .cuerpo th p { margin: 0; }
    .cuerpo { word-wrap: break-word; }
    .cuerpo a { color: #1f4e79; text-decoration: underline; }

    .cierre { page-break-inside: avoid; }
    .firma { margin-top: 36pt; line-height: 1.15; }
    .sello { width: 260pt; margin: -20pt 0 8pt; border-collapse: collapse; }
    .sello td { padding: 0; vertical-align: middle; font-family: Helvetica, Arial, sans-serif; font-size: 7pt; line-height: 1.3; color: #444; }
    .sello .qr { width: 66pt; }
    .sello .qr img { width: 60pt; height: 60pt; }
    .sello .nombre { font-size: 11.5pt; font-weight: bold; line-height: 1.1; color: #000; margin-bottom: 4pt; }

</style>
</head>
<body>
    <header>
        @if ($logo)
            <img src="{{ $logo }}" alt="MHORIZON">
        @else
            <div class="marca">MH<span>O</span>RIZON</div>
        @endif
    </header>

    <footer>
        <table>
            <tr>
                <td style="width: 12%;"></td>
                <td style="text-align: center;">Guayaquil, Ecuador | news@mhorizon.com.ec | www.mhorizon.com.ec</td>
                <td style="width: 12%; text-align: right;" class="pagina"></td>
            </tr>
        </table>
    </footer>

    <table class="encabezado">
        <tr>
            <td>{{ $fecha }}</td>
            <td class="numero">CTC-{{ $consulta->id }}</td>
        </tr>
    </table>

    <div class="destinatario">
        <strong>{{ $destinatario }}</strong><br>
        @if ($consultante->cargo){{ $consultante->cargo }}<br>@endif
        {{ $consultante->empresa }}
        @if ($consultante->ciudad)<br>{{ $consultante->ciudad }}@endif
    </div>

    <div class="cuerpo">{!! $cuerpo !!}</div>

    <div class="cierre">
        <p>Cualquier inquietud al respecto quedamos a su disposición para ampliar el contenido del presente cuando ustedes lo consideren oportuno.</p>
        <p>Atentamente,</p>
        <div class="firma">
            @if (!empty($firma))
                <table class="sello" id="sello-firma">
                    <tr>
                        <td class="qr"><img src="{{ $firma['qr'] }}" alt=""></td>
                        <td>
                            {{-- Nombres arriba y apellidos abajo --}}
                            <div class="nombre">
                                @foreach (collect(explode(' ', mb_convert_case($firma['nombre'], MB_CASE_TITLE, 'UTF-8')))->split(2) as $linea)
                                    {{ $linea->implode(' ') }}<br>
                                @endforeach
                            </div>
                            Firmado electrónicamente<br>
                            {{ $firma['fecha'] }}
                        </td>
                    </tr>
                </table>
            @endif
            <strong>Milton Montecé</strong><br>
            SOCIO
        </div>
    </div>
</body>
</html>
