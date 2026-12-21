<?php

namespace App\Mail;

use App\Models\ConsultaTributaria;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class RespuestaConsultaMail extends Mailable
{
    use Queueable, SerializesModels;
    
    public function __construct(
        public ConsultaTributaria $consulta, private string $pdf
    ){}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(config('mail.from.address'), 'MHORIZON'),
            replyTo: [new Address('consultores@mhorizon.com.ec', 'MHORIZON')],
            subject: 'Respuesta a su consulta ' . $this->consulta->tipoTexto() . ' N.º CTC-' . $this->consulta->id,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.respuesta_consulta',
            with: [
                'consultante' => $this->consulta->consultante,
                'tipoTexto' => $this->consulta->tipoTexto(),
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