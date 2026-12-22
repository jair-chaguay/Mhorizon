{{-- Lista numerada o con guiones. Se arma con tablas porque Outlook clásico mueve los márgenes de <ol> y <ul>. --}}
<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 0 0 18px;">
    @foreach (array_values($items) as $i => $item)
    <tr>
        <td width="24" valign="top" style="width: 24px; padding: 3px 0; font-family: Arial, sans-serif; font-size: 15px; line-height: 24px; font-weight: bold; color: #b4560f;">{{ ($numerada ?? false) ? ($i + 1) . '.' : '•' }}</td>
        <td valign="top" style="padding: 3px 0; font-family: Arial, sans-serif; font-size: 15px; line-height: 24px; color: #27303c;">{{ $item }}</td>
    </tr>
    @endforeach
</table>
