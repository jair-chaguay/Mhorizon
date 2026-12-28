<?php

namespace App\Mail;

use App\Models\ConsultaAclaracion;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

// Aviso al equipo: un cliente pidió una aclaración. Se responde desde la intranet, no contestando este correo.
class AclaracionRecibidaMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public ConsultaAclaracion $aclaracion) {}

    public function envelope(): Envelope
    {
        $consulta = $this->aclaracion->consulta;

        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            subject: "Aclaración solicitada: {$consulta->consultante->empresa} (CTC-{$consulta->id})",
        );
    }

    public function content(): Content
    {
        $consulta = $this->aclaracion->consulta;

        return new Content(
            view: 'emails.aclaracion_recibida',
            with: [
                'consulta' => $consulta,
                'cliente'  => $consulta->consultante,
                'url'      => $consulta::URL_SITIO . "/intranet?aclaracion={$consulta->id}-{$this->aclaracion->id}",
            ],
        );
    }
}
