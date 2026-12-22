{{-- Firma: misma composición en todos los correos. Cambia solo quién firma. --}}
@php
[$firmante, $cargo] = match ($firma) {
    'milton' => ['Milton Montecé', 'Partner Manager'],
    'aviso'  => ['MHORIZON', 'Aviso automático del sistema'],
    default  => ['MHORIZON', 'Consulta tributaria y contable'],
};
@endphp
<p style="margin: 28px 0 14px;">Saludos cordiales,</p>
<table role="presentation" border="0" cellpadding="0" cellspacing="0">
    <tr>
        <td width="4" bgcolor="#d4681c" style="width: 4px; background-color: #d4681c; font-size: 0; line-height: 0;">&nbsp;</td>
        <td style="padding: 2px 0 2px 16px; font-family: Arial, sans-serif; font-size: 14px; line-height: 21px; color: #4b5563;">
            <strong style="font-size: 17px; line-height: 24px; color: #171e27;">{{ $firmante }}</strong><br>
            {{ $cargo }}@if ($firma === 'milton')<br><strong style="color: #171e27;">MHORIZON</strong>@endif<br>
            <a href="tel:+593983643310" style="color: #4b5563; text-decoration: none;">098 364 3310</a><br>
            <a href="https://mhorizon.com.ec" target="_blank" style="color: #b4560f; text-decoration: none;">www.mhorizon.com.ec</a>
        </td>
    </tr>
</table>
