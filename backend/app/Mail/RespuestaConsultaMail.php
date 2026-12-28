<?php

namespace App\Mail;

use App\Models\ConsultaTributaria;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Headers;
use Illuminate\Queue\SerializesModels;

class RespuestaConsultaMail extends Mailable
{
    use FirmaMilton, Queueable, SerializesModels;
    
    public function __construct(
        public ConsultaTributaria $consulta, private string $pdf
    ){}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: $this->remitente(),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: $this->consulta->asuntoRespuesta(),
        );
    }

    // Identificador fijo: las aclaraciones de esta consulta se envían como respuesta a este mismo correo
    public function headers(): Headers
    {
        return new Headers(messageId: $this->consulta->idCorreo());
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.respuesta_consulta',
            text: 'emails.respuesta_consulta_texto',
            with: [
                'consultante' => $this->consulta->consultante,
                'descripcion' => $this->consulta->descripcion(),
                'fecha' => $this->consulta->created_at->locale('es')->translatedFormat('j \d\e F \d\e Y'),
                'url'       => $this->consulta->urlSeguimiento(),
            ],
        );
    }

    public function attachments(): array
    {
        return [
            Attachment::fromData(fn () => $this->pdf, 'Informe_Consulta_CTC-' . $this->consulta->id . '.pdf')
                ->withMime('application/pdf'),
        ];
    }
}