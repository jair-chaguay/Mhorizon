{{-- Lista numerada o con guiones. Se arma con tablas porque Outlook clásico mueve los márgenes de <ol> y <ul>. --}}
<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 18px;">
    @foreach (array_values($items) as $i => $item)
    <tr>
        <td width="24" valign="top" style="width: 24px; padding: 2px 0; font-family: Arial, sans-serif; font-size: 15px; line-height: 23px; color: #1f2933;">{{ ($numerada ?? false) ? ($i + 1) . '.' : '•' }}</td>
        <td valign="top" style="padding: 2px 0; font-family: Arial, sans-serif; font-size: 15px; line-height: 23px; color: #1f2933;">{{ $item }}</td>
    </tr>
    @endforeach
</table>
