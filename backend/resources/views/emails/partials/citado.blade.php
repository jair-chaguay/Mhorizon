{{-- Mensaje anterior citado debajo de la firma. Uso: @component('emails.partials.citado', ['autor' => 'El …, Milton Montecé']) texto @endcomponent --}}
<p style="margin: 24px 0 8px; font-size: 14px; line-height: 21px; color: #6b7280;">{{ $autor }} escribió:</p>
<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0;">
    <tr>
        <td style="border-left: 2px solid #c3c9d1; padding: 0 0 0 14px; font-family: Arial, sans-serif; font-size: 14px; line-height: 21px; color: #6b7280;">{{ $slot }}</td>
    </tr>
</table>
